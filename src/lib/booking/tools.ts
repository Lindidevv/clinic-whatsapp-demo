import {
  type ClinicConfig,
  type ClinicService,
  type Lang,
  formatMoney,
  getCandidateTimeSlots,
  getUpcomingWorkingDates,
} from "@/config/clinics";
import type { ClinicStore, StoredAppointment, StoredHandoff } from "@/lib/store/types";

export interface AvailableSlot {
  dateKey: string;
  timeSlot: string;
}

export interface BookToolResult {
  ok: boolean;
  reason?: "slot_taken" | "invalid_slot" | "unknown_service";
  appointment?: StoredAppointment;
  alternatives?: AvailableSlot[];
}

export interface RescheduleToolResult {
  ok: boolean;
  reason?: "not_found" | "slot_taken" | "invalid_slot";
  appointment?: StoredAppointment;
  alternatives?: AvailableSlot[];
}

function toMinutes(timeSlot: string): number {
  const [h, m] = timeSlot.split(":").map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function overlaps(aTime: string, aDurationMin: number, bTime: string, bDurationMin: number): boolean {
  const aStart = toMinutes(aTime);
  const aEnd = aStart + Math.max(1, aDurationMin);
  const bStart = toMinutes(bTime);
  const bEnd = bStart + Math.max(1, bDurationMin);
  return aStart < bEnd && bStart < aEnd;
}

export class BookingToolExecutor {
  constructor(
    private readonly store: ClinicStore,
    private readonly clinic: ClinicConfig,
    private readonly sessionId: string,
    private readonly defaultPhone: string,
  ) {}

  findService(serviceIdOrQuery?: string): ClinicService | null {
    if (!serviceIdOrQuery) return null;
    const norm = serviceIdOrQuery.trim().toLowerCase();
    const byId = this.clinic.services.find((s) => s.id === norm);
    if (byId) return byId;

    let bestService: ClinicService | null = null;
    let bestScore = 0;

    for (const service of this.clinic.services) {
      if (
        service.name.sq.toLowerCase() === norm ||
        service.name.en.toLowerCase() === norm
      ) {
        return service;
      }

      for (const kw of service.keywords) {
        if (norm.includes(kw) && kw.length > bestScore) {
          bestScore = kw.length;
          bestService = service;
        }
      }
    }

    return bestService;
  }

  listServices(lang: Lang) {
    return {
      clinicName: this.clinic.name,
      businessName: this.clinic.name,
      city: this.clinic.city,
      address: this.clinic.address,
      phone: this.clinic.phoneDisplay,
      currency: this.clinic.currency,
      hours: this.clinic.hoursLabel[lang],
      disclaimer: this.clinic.demoDisclaimer[lang],
      services: this.clinic.services.map((s) => ({
        id: s.id,
        name: s.name[lang],
        durationMin: s.durationMin,
        price: s.price,
        priceEur: s.priceEur,
        priceFormatted: formatMoney(s.price, this.clinic.currency, s.priceLabel, lang),
        summary: s.summary[lang],
      })),
    };
  }

  async getAvailableSlots(
    dateKey?: string,
    limit = 6,
    options?: { durationMin?: number; nearTimeSlot?: string },
  ): Promise<{
    dates: string[];
    selectedDate: string;
    slots: AvailableSlot[];
  }> {
    const upcomingDates = getUpcomingWorkingDates(this.clinic, new Date(), 4);
    const appointments = (await this.store.listAppointments(this.sessionId)).filter(
      (a) => a.status !== "cancelled",
    );

    const orderedDates =
      dateKey && upcomingDates.includes(dateKey)
        ? [dateKey, ...upcomingDates.filter((d) => d !== dateKey)]
        : upcomingDates;

    const selectedDate = orderedDates[0] ?? upcomingDates[0]!;
    const durationMin = options?.durationMin ?? this.clinic.slotStepMin;
    const nearMin = options?.nearTimeSlot ? toMinutes(options.nearTimeSlot) : null;
    const slots: AvailableSlot[] = [];

    for (const day of orderedDates) {
      const dayBookings = appointments.filter((a) => a.dateKey === day);
      const candidates = getCandidateTimeSlots(this.clinic, day).filter(
        (timeSlot) => !dayBookings.some((b) => overlaps(b.timeSlot, b.durationMin, timeSlot, durationMin)),
      );

      const orderedCandidates =
        nearMin !== null && day === selectedDate
          ? [...candidates].sort(
              (a, b) => Math.abs(toMinutes(a) - nearMin) - Math.abs(toMinutes(b) - nearMin),
            )
          : candidates;

      for (const timeSlot of orderedCandidates) {
        slots.push({ dateKey: day, timeSlot });
        if (slots.length >= limit) {
          return { dates: upcomingDates, selectedDate, slots };
        }
      }
    }

    return { dates: upcomingDates, selectedDate, slots };
  }

  async isSlotFree(dateKey: string, timeSlot: string, durationMin = 30): Promise<boolean> {
    const validSlots = getCandidateTimeSlots(this.clinic, dateKey);
    if (!validSlots.includes(timeSlot)) {
      return false;
    }
    const appointments = await this.store.listAppointments(this.sessionId);
    return !appointments.some(
      (a) =>
        a.status !== "cancelled" &&
        a.dateKey === dateKey &&
        overlaps(a.timeSlot, a.durationMin, timeSlot, durationMin),
    );
  }

  async bookAppointment(input: {
    serviceId: string;
    dateKey: string;
    timeSlot: string;
    patientName: string;
    patientPhone?: string;
    lang?: Lang;
  }): Promise<BookToolResult> {
    const service = this.findService(input.serviceId);
    if (!service) {
      return { ok: false, reason: "unknown_service" };
    }

    const validSlots = getCandidateTimeSlots(this.clinic, input.dateKey);
    if (!validSlots.includes(input.timeSlot)) {
      const alt = await this.getAvailableSlots(input.dateKey, 4, {
        durationMin: service.durationMin,
        nearTimeSlot: input.timeSlot,
      });
      return { ok: false, reason: "invalid_slot", alternatives: alt.slots };
    }

    const lang = input.lang ?? this.clinic.defaultLang;
    const staffList = this.clinic.staff.length > 0 ? this.clinic.staff : this.clinic.doctors;
    const staffIndex =
      Math.abs(input.timeSlot.charCodeAt(0) + input.timeSlot.charCodeAt(3)) %
      Math.max(1, staffList.length);
    const doctorName = staffList[staffIndex] ?? staffList[0] ?? `${this.clinic.shortName} Team`;

    const created = await this.store.createAppointment({
      sessionId: this.sessionId,
      clinicSlug: this.clinic.slug,
      patientName: input.patientName.trim(),
      patientPhone: input.patientPhone?.trim() || this.defaultPhone,
      serviceId: service.id,
      serviceLabel: service.name[lang],
      doctorName,
      dateKey: input.dateKey,
      timeSlot: input.timeSlot,
      durationMin: service.durationMin,
    });

    if (!created.ok) {
      const alt = await this.getAvailableSlots(input.dateKey, 4, {
        durationMin: service.durationMin,
        nearTimeSlot: input.timeSlot,
      });
      return { ok: false, reason: "slot_taken", alternatives: alt.slots };
    }

    return { ok: true, appointment: created.appointment };
  }

  async rescheduleAppointment(input: {
    appointmentId?: string;
    newDateKey: string;
    newTimeSlot: string;
  }): Promise<RescheduleToolResult> {
    const validSlots = getCandidateTimeSlots(this.clinic, input.newDateKey);
    if (!validSlots.includes(input.newTimeSlot)) {
      const alt = await this.getAvailableSlots(input.newDateKey, 4, {
        nearTimeSlot: input.newTimeSlot,
      });
      return { ok: false, reason: "invalid_slot", alternatives: alt.slots };
    }

    const res = await this.store.rescheduleAppointment({
      sessionId: this.sessionId,
      appointmentId: input.appointmentId,
      newDateKey: input.newDateKey,
      newTimeSlot: input.newTimeSlot,
    });

    if (!res.ok) {
      if (res.reason === "slot_taken") {
        const alt = await this.getAvailableSlots(input.newDateKey, 4, {
          nearTimeSlot: input.newTimeSlot,
        });
        return { ok: false, reason: "slot_taken", alternatives: alt.slots };
      }
      return { ok: false, reason: "not_found" };
    }

    return { ok: true, appointment: res.appointment };
  }

  async cancelAppointment(appointmentId?: string): Promise<StoredAppointment | null> {
    return this.store.cancelAppointment(this.sessionId, appointmentId);
  }

  async escalateToReceptionist(input: {
    reason: string;
    severity: "urgent" | "normal";
    patientName?: string;
    patientPhone?: string;
  }): Promise<StoredHandoff> {
    const defaultCustomerLabel = `${this.clinic.terminology.customer[this.clinic.defaultLang]} WhatsApp`;
    return this.store.createHandoff({
      sessionId: this.sessionId,
      clinicSlug: this.clinic.slug,
      patientName: input.patientName?.trim() || defaultCustomerLabel,
      patientPhone: input.patientPhone?.trim() || this.defaultPhone,
      reason: input.reason.trim(),
      severity: input.severity,
    });
  }
}
