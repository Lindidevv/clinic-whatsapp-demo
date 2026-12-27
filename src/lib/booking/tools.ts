import {
  type ClinicConfig,
  type ClinicService,
  type Lang,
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

    for (const service of this.clinic.services) {
      if (
        service.name.sq.toLowerCase().includes(norm) ||
        service.name.en.toLowerCase().includes(norm) ||
        service.keywords.some((kw) => norm.includes(kw))
      ) {
        return service;
      }
    }
    return null;
  }

  listServices(lang: Lang) {
    return {
      clinicName: this.clinic.name,
      city: this.clinic.city,
      address: this.clinic.address,
      phone: this.clinic.phoneDisplay,
      hours: this.clinic.hoursLabel[lang],
      disclaimer: this.clinic.demoDisclaimer[lang],
      services: this.clinic.services.map((s) => ({
        id: s.id,
        name: s.name[lang],
        durationMin: s.durationMin,
        priceEur: s.priceEur,
        summary: s.summary[lang],
      })),
    };
  }

  async getAvailableSlots(dateKey?: string, limit = 6): Promise<{
    dates: string[];
    selectedDate: string;
    slots: AvailableSlot[];
  }> {
    const upcomingDates = getUpcomingWorkingDates(this.clinic, new Date(), 4);
    const appointments = await this.store.listAppointments(this.sessionId);
    const occupied = new Set(
      appointments
        .filter((a) => a.status !== "cancelled")
        .map((a) => `${a.dateKey}::${a.timeSlot}`),
    );

    const orderedDates =
      dateKey && upcomingDates.includes(dateKey)
        ? [dateKey, ...upcomingDates.filter((d) => d !== dateKey)]
        : upcomingDates;

    const selectedDate = orderedDates[0] ?? upcomingDates[0]!;
    const slots: AvailableSlot[] = [];

    for (const day of orderedDates) {
      const candidates = getCandidateTimeSlots(this.clinic, day);
      for (const timeSlot of candidates) {
        if (!occupied.has(`${day}::${timeSlot}`)) {
          slots.push({ dateKey: day, timeSlot });
          if (slots.length >= limit) {
            return { dates: upcomingDates, selectedDate, slots };
          }
        }
      }
    }

    return { dates: upcomingDates, selectedDate, slots };
  }

  async isSlotFree(dateKey: string, timeSlot: string): Promise<boolean> {
    const validSlots = getCandidateTimeSlots(this.clinic, dateKey);
    if (!validSlots.includes(timeSlot)) {
      return false;
    }
    const appointments = await this.store.listAppointments(this.sessionId);
    return !appointments.some(
      (a) => a.status !== "cancelled" && a.dateKey === dateKey && a.timeSlot === timeSlot,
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
    const service = this.findService(input.serviceId) ?? this.clinic.services[0];
    if (!service) {
      return { ok: false, reason: "unknown_service" };
    }

    const validSlots = getCandidateTimeSlots(this.clinic, input.dateKey);
    if (!validSlots.includes(input.timeSlot)) {
      const alt = await this.getAvailableSlots(input.dateKey, 4);
      return { ok: false, reason: "invalid_slot", alternatives: alt.slots };
    }

    const lang = input.lang ?? this.clinic.defaultLang;
    const doctorIndex = Math.abs(input.timeSlot.charCodeAt(0) + input.timeSlot.charCodeAt(3)) %
      this.clinic.doctors.length;
    const doctorName = this.clinic.doctors[doctorIndex] ?? this.clinic.doctors[0] ?? "Dr. Arbër Hoxha";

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
      const alt = await this.getAvailableSlots(input.dateKey, 4);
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
      const alt = await this.getAvailableSlots(input.newDateKey, 4);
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
        const alt = await this.getAvailableSlots(input.newDateKey, 4);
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
    return this.store.createHandoff({
      sessionId: this.sessionId,
      clinicSlug: this.clinic.slug,
      patientName: input.patientName?.trim() || "Pacient WhatsApp",
      patientPhone: input.patientPhone?.trim() || this.defaultPhone,
      reason: input.reason.trim(),
      severity: input.severity,
    });
  }
}
