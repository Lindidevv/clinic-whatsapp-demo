import crypto from "node:crypto";
import type { ClinicConfig, Lang } from "@/config/clinics";
import { buildSeedData } from "./seed";
import type {
  AppendMessageInput,
  ClinicStore,
  CreateAppointmentInput,
  CreateHandoffInput,
  PendingIntent,
  RescheduleAppointmentInput,
  SessionSnapshot,
  StoredAppointment,
  StoredHandoff,
  StoredMessage,
  StoredSession,
} from "./types";

interface InternalBucket {
  session: StoredSession;
  messages: StoredMessage[];
  appointments: StoredAppointment[];
  handoffs: StoredHandoff[];
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
}

function cloneSnapshot(bucket: InternalBucket): SessionSnapshot {
  return structuredClone({
    session: bucket.session,
    messages: bucket.messages,
    appointments: bucket.appointments,
    handoffs: bucket.handoffs,
  });
}

function toMinutes(timeSlot: string): number {
  const [h, m] = timeSlot.split(":").map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function slotsOverlap(
  aTime: string,
  aDurationMin: number,
  bTime: string,
  bDurationMin: number,
): boolean {
  const aStart = toMinutes(aTime);
  const aEnd = aStart + Math.max(1, aDurationMin);
  const bStart = toMinutes(bTime);
  const bEnd = bStart + Math.max(1, bDurationMin);
  return aStart < bEnd && bStart < aEnd;
}

const MAX_MEMORY_SESSIONS = 500;

export class MemoryClinicStore implements ClinicStore {
  private readonly bucketsById = new Map<string, InternalBucket>();
  private readonly idByCompositeKey = new Map<string, string>();
  private readonly externalMessageIds = new Set<string>();

  private compositeKey(clinicSlug: string, sessionKey: string): string {
    return `${clinicSlug.trim().toLowerCase()}::${sessionKey.trim()}`;
  }

  private createFreshBucket(
    clinicSlug: string,
    sessionKey: string,
    lang: Lang,
    clinicOverride?: ClinicConfig,
  ): InternalBucket {
    const seed = buildSeedData(clinicSlug, lang, new Date(), clinicOverride);
    const now = new Date().toISOString();
    const sessionId = makeId("sess");

    const session: StoredSession = {
      id: sessionId,
      clinicSlug: seed.clinic.slug,
      sessionKey,
      lang,
      patientName: null,
      pendingIntent: null,
      createdAt: now,
      updatedAt: now,
    };

    const welcomeMessage: StoredMessage = {
      id: makeId("msg"),
      sessionId,
      role: "assistant",
      channel: sessionKey.startsWith("wa:") ? "whatsapp" : "web",
      externalMessageId: null,
      text: seed.welcomeText,
      quickReplies: seed.welcomeQuickReplies,
      pipelineTrace: [],
      createdAt: now,
    };

    const appointments: StoredAppointment[] = seed.appointments.map((spec) => ({
      id: makeId("apt"),
      sessionId,
      clinicSlug: seed.clinic.slug,
      patientName: spec.patientName,
      patientPhone: spec.patientPhone,
      serviceId: spec.serviceId,
      serviceLabel: spec.serviceLabel,
      doctorName: spec.doctorName,
      dateKey: spec.dateKey,
      timeSlot: spec.timeSlot,
      durationMin: spec.durationMin,
      status: "confirmed",
      notes: spec.notes,
      createdAt: now,
      updatedAt: now,
    }));

    return {
      session,
      messages: [welcomeMessage],
      appointments,
      handoffs: [],
    };
  }

  async getOrCreateSession(
    clinicSlug: string,
    sessionKey: string,
    defaultLang: Lang = "sq",
    clinicOverride?: ClinicConfig,
  ): Promise<SessionSnapshot> {
    const key = this.compositeKey(clinicSlug, sessionKey);
    const existingId = this.idByCompositeKey.get(key);
    if (existingId) {
      const bucket = this.bucketsById.get(existingId);
      if (bucket) {
        return cloneSnapshot(bucket);
      }
    }

    const bucket = this.createFreshBucket(clinicSlug, sessionKey, defaultLang, clinicOverride);
    if (this.bucketsById.size >= MAX_MEMORY_SESSIONS) {
      const oldestId = this.bucketsById.keys().next().value;
      if (oldestId) {
        const oldest = this.bucketsById.get(oldestId);
        if (oldest) {
          this.idByCompositeKey.delete(
            this.compositeKey(oldest.session.clinicSlug, oldest.session.sessionKey),
          );
          for (const msg of oldest.messages) {
            if (msg.externalMessageId) {
              this.externalMessageIds.delete(msg.externalMessageId);
            }
          }
        }
        this.bucketsById.delete(oldestId);
      }
    }
    this.bucketsById.set(bucket.session.id, bucket);
    this.idByCompositeKey.set(key, bucket.session.id);
    return cloneSnapshot(bucket);
  }

  async resetSession(
    clinicSlug: string,
    sessionKey: string,
    defaultLang: Lang = "sq",
    clinicOverride?: ClinicConfig,
  ): Promise<SessionSnapshot> {
    const key = this.compositeKey(clinicSlug, sessionKey);
    const existingId = this.idByCompositeKey.get(key);
    if (existingId) {
      const existing = this.bucketsById.get(existingId);
      if (existing) {
        for (const msg of existing.messages) {
          if (msg.externalMessageId) {
            this.externalMessageIds.delete(msg.externalMessageId);
          }
        }
      }
      this.bucketsById.delete(existingId);
      this.idByCompositeKey.delete(key);
    }

    const fresh = this.createFreshBucket(clinicSlug, sessionKey, defaultLang, clinicOverride);
    this.bucketsById.set(fresh.session.id, fresh);
    this.idByCompositeKey.set(key, fresh.session.id);
    return cloneSnapshot(fresh);
  }

  async updateSession(
    sessionId: string,
    patch: {
      lang?: Lang;
      patientName?: string | null;
      pendingIntent?: PendingIntent | null;
    },
  ): Promise<StoredSession> {
    const bucket = this.bucketsById.get(sessionId);
    if (!bucket) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    if (patch.lang !== undefined) {
      bucket.session.lang = patch.lang;
    }
    if (patch.patientName !== undefined) {
      bucket.session.patientName = patch.patientName;
    }
    if (patch.pendingIntent !== undefined) {
      bucket.session.pendingIntent = patch.pendingIntent;
    }
    bucket.session.updatedAt = new Date().toISOString();
    return structuredClone(bucket.session);
  }

  async hasExternalMessage(externalMessageId: string): Promise<boolean> {
    return this.externalMessageIds.has(externalMessageId);
  }

  async claimAndAppendInboundMessage(
    input: AppendMessageInput,
  ): Promise<{ duplicate: true } | { duplicate: false; message: StoredMessage }> {
    if (input.externalMessageId) {
      if (this.externalMessageIds.has(input.externalMessageId)) {
        return { duplicate: true };
      }
      this.externalMessageIds.add(input.externalMessageId);
    }
    const message = await this.appendMessage(input);
    return { duplicate: false, message };
  }

  async appendMessage(input: AppendMessageInput): Promise<StoredMessage> {
    const bucket = this.bucketsById.get(input.sessionId);
    if (!bucket) {
      throw new Error(`Session not found: ${input.sessionId}`);
    }

    const msg: StoredMessage = {
      id: makeId("msg"),
      sessionId: input.sessionId,
      role: input.role,
      channel: input.channel,
      externalMessageId: input.externalMessageId ?? null,
      text: input.text,
      quickReplies: input.quickReplies ?? [],
      pipelineTrace: input.pipelineTrace ?? [],
      createdAt: new Date().toISOString(),
    };

    if (msg.externalMessageId) {
      this.externalMessageIds.add(msg.externalMessageId);
    }
    bucket.messages.push(msg);
    bucket.session.updatedAt = msg.createdAt;
    return structuredClone(msg);
  }

  async listAppointments(sessionId: string): Promise<StoredAppointment[]> {
    const bucket = this.bucketsById.get(sessionId);
    if (!bucket) {
      throw new Error(`Session not found: ${sessionId}`);
    }
    return structuredClone(bucket.appointments);
  }

  async createAppointment(
    input: CreateAppointmentInput,
  ): Promise<{ ok: true; appointment: StoredAppointment } | { ok: false; reason: "slot_taken" }> {
    const bucket = this.bucketsById.get(input.sessionId);
    if (!bucket) {
      throw new Error(`Session not found: ${input.sessionId}`);
    }

    const conflict = bucket.appointments.some(
      (apt) =>
        apt.status !== "cancelled" &&
        apt.dateKey === input.dateKey &&
        slotsOverlap(apt.timeSlot, apt.durationMin, input.timeSlot, input.durationMin),
    );
    if (conflict) {
      return { ok: false, reason: "slot_taken" };
    }

    const now = new Date().toISOString();
    const appointment: StoredAppointment = {
      id: makeId("apt"),
      sessionId: input.sessionId,
      clinicSlug: input.clinicSlug,
      patientName: input.patientName,
      patientPhone: input.patientPhone,
      serviceId: input.serviceId,
      serviceLabel: input.serviceLabel,
      doctorName: input.doctorName,
      dateKey: input.dateKey,
      timeSlot: input.timeSlot,
      durationMin: input.durationMin,
      status: "confirmed",
      notes: input.notes ?? null,
      createdAt: now,
      updatedAt: now,
    };

    bucket.appointments.push(appointment);
    bucket.session.updatedAt = now;
    return { ok: true, appointment: structuredClone(appointment) };
  }

  async rescheduleAppointment(
    input: RescheduleAppointmentInput,
  ): Promise<
    { ok: true; appointment: StoredAppointment } | { ok: false; reason: "not_found" | "slot_taken" }
  > {
    const bucket = this.bucketsById.get(input.sessionId);
    if (!bucket) {
      throw new Error(`Session not found: ${input.sessionId}`);
    }

    const target = input.appointmentId
      ? bucket.appointments.find(
          (apt) => apt.id === input.appointmentId && apt.status !== "cancelled",
        )
      : [...bucket.appointments]
          .reverse()
          .find((apt) => apt.status !== "cancelled" && apt.notes !== "Seeded demo booking") ??
        [...bucket.appointments].reverse().find((apt) => apt.status !== "cancelled");

    if (!target) {
      return { ok: false, reason: "not_found" };
    }

    const conflict = bucket.appointments.some(
      (apt) =>
        apt.id !== target.id &&
        apt.status !== "cancelled" &&
        apt.dateKey === input.newDateKey &&
        slotsOverlap(apt.timeSlot, apt.durationMin, input.newTimeSlot, target.durationMin),
    );
    if (conflict) {
      return { ok: false, reason: "slot_taken" };
    }

    const now = new Date().toISOString();
    target.dateKey = input.newDateKey;
    target.timeSlot = input.newTimeSlot;
    target.status = "rescheduled";
    target.updatedAt = now;
    bucket.session.updatedAt = now;

    return { ok: true, appointment: structuredClone(target) };
  }

  async cancelAppointment(
    sessionId: string,
    appointmentId?: string,
  ): Promise<StoredAppointment | null> {
    const bucket = this.bucketsById.get(sessionId);
    if (!bucket) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    const target = appointmentId
      ? bucket.appointments.find((apt) => apt.id === appointmentId && apt.status !== "cancelled")
      : [...bucket.appointments]
          .reverse()
          .find((apt) => apt.status !== "cancelled" && apt.notes !== "Seeded demo booking") ??
        [...bucket.appointments].reverse().find((apt) => apt.status !== "cancelled");

    if (!target) {
      return null;
    }

    const now = new Date().toISOString();
    target.status = "cancelled";
    target.updatedAt = now;
    bucket.session.updatedAt = now;
    return structuredClone(target);
  }

  async createHandoff(input: CreateHandoffInput): Promise<StoredHandoff> {
    const bucket = this.bucketsById.get(input.sessionId);
    if (!bucket) {
      throw new Error(`Session not found: ${input.sessionId}`);
    }

    const handoff: StoredHandoff = {
      id: makeId("hnd"),
      sessionId: input.sessionId,
      clinicSlug: input.clinicSlug,
      patientName: input.patientName,
      patientPhone: input.patientPhone,
      reason: input.reason,
      severity: input.severity,
      status: "open",
      createdAt: new Date().toISOString(),
    };

    bucket.handoffs.unshift(handoff);
    bucket.session.updatedAt = handoff.createdAt;
    return structuredClone(handoff);
  }

  async acknowledgeHandoff(
    handoffId: string,
    options?: { requireWebSession?: boolean },
  ): Promise<StoredHandoff | null> {
    for (const bucket of this.bucketsById.values()) {
      const target = bucket.handoffs.find((h) => h.id === handoffId);
      if (target) {
        if (options?.requireWebSession && !bucket.session.sessionKey.startsWith("web:")) {
          return null;
        }
        target.status = "acknowledged";
        bucket.session.updatedAt = new Date().toISOString();
        return structuredClone(target);
      }
    }
    return null;
  }

  async getSnapshot(sessionId: string): Promise<SessionSnapshot> {
    const bucket = this.bucketsById.get(sessionId);
    if (!bucket) {
      throw new Error(`Session not found: ${sessionId}`);
    }
    return cloneSnapshot(bucket);
  }
}
