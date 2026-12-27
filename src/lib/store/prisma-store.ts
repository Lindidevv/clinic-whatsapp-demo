import { Prisma, PrismaClient } from "@prisma/client";
import type { ClinicConfig, Lang } from "@/config/clinics";
import { buildSeedData } from "./seed";
import type {
  AppendMessageInput,
  AppointmentStatus,
  ClinicStore,
  CreateAppointmentInput,
  CreateHandoffInput,
  PendingIntent,
  PipelineStep,
  QuickReply,
  RescheduleAppointmentInput,
  SessionSnapshot,
  StoredAppointment,
  StoredHandoff,
  StoredMessage,
  StoredSession,
} from "./types";

const globalForPrisma = globalThis as unknown as {
  __clinicPrisma?: PrismaClient;
};

function getPrismaClient(): PrismaClient {
  if (!globalForPrisma.__clinicPrisma) {
    globalForPrisma.__clinicPrisma = new PrismaClient();
  }
  return globalForPrisma.__clinicPrisma;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapSession(row: {
  id: string;
  clinicSlug: string;
  sessionKey: string;
  lang: string;
  patientName: string | null;
  pendingIntentJson: string | null;
  createdAt: Date;
  updatedAt: Date;
}): StoredSession {
  return {
    id: row.id,
    clinicSlug: row.clinicSlug,
    sessionKey: row.sessionKey,
    lang: row.lang === "en" ? "en" : "sq",
    patientName: row.patientName,
    pendingIntent: safeJsonParse<PendingIntent | null>(row.pendingIntentJson, null),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapMessage(row: {
  id: string;
  sessionId: string;
  role: string;
  channel: string;
  externalMessageId: string | null;
  text: string;
  quickRepliesJson: string;
  pipelineTraceJson: string;
  createdAt: Date;
}): StoredMessage {
  return {
    id: row.id,
    sessionId: row.sessionId,
    role: row.role === "patient" ? "patient" : "assistant",
    channel: row.channel === "whatsapp" ? "whatsapp" : "web",
    externalMessageId: row.externalMessageId,
    text: row.text,
    quickReplies: safeJsonParse<QuickReply[]>(row.quickRepliesJson, []),
    pipelineTrace: safeJsonParse<PipelineStep[]>(row.pipelineTraceJson, []),
    createdAt: row.createdAt.toISOString(),
  };
}

function mapAppointment(row: {
  id: string;
  sessionId: string;
  clinicSlug: string;
  patientName: string;
  patientPhone: string;
  serviceId: string;
  serviceLabel: string;
  doctorName: string;
  dateKey: string;
  timeSlot: string;
  durationMin: number;
  status: string;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}): StoredAppointment {
  const status: AppointmentStatus =
    row.status === "rescheduled" || row.status === "cancelled" ? row.status : "confirmed";
  return {
    id: row.id,
    sessionId: row.sessionId,
    clinicSlug: row.clinicSlug,
    patientName: row.patientName,
    patientPhone: row.patientPhone,
    serviceId: row.serviceId,
    serviceLabel: row.serviceLabel,
    doctorName: row.doctorName,
    dateKey: row.dateKey,
    timeSlot: row.timeSlot,
    durationMin: row.durationMin,
    status,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapHandoff(row: {
  id: string;
  sessionId: string;
  clinicSlug: string;
  patientName: string;
  patientPhone: string;
  reason: string;
  severity: string;
  status: string;
  createdAt: Date;
}): StoredHandoff {
  return {
    id: row.id,
    sessionId: row.sessionId,
    clinicSlug: row.clinicSlug,
    patientName: row.patientName,
    patientPhone: row.patientPhone,
    reason: row.reason,
    severity: row.severity === "normal" ? "normal" : "urgent",
    status: row.status === "acknowledged" ? "acknowledged" : "open",
    createdAt: row.createdAt.toISOString(),
  };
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

function isPrismaCode(err: unknown, code: string): boolean {
  return Boolean(
    err &&
      typeof err === "object" &&
      "code" in err &&
      (err as { code?: string }).code === code,
  );
}

export class PrismaClinicStore implements ClinicStore {
  private readonly prisma = getPrismaClient();

  private async seedSession(
    clinicSlug: string,
    sessionKey: string,
    lang: Lang,
    clinicOverride?: ClinicConfig,
  ): Promise<SessionSnapshot> {
    const seed = buildSeedData(clinicSlug, lang, new Date(), clinicOverride);
    const created = await this.prisma.clinicSession.create({
      data: {
        clinicSlug: seed.clinic.slug,
        sessionKey,
        lang,
        messages: {
          create: {
            role: "assistant",
            channel: sessionKey.startsWith("wa:") ? "whatsapp" : "web",
            text: seed.welcomeText,
            quickRepliesJson: JSON.stringify(seed.welcomeQuickReplies),
            pipelineTraceJson: "[]",
          },
        },
        appointments: {
          create: seed.appointments.map((apt) => ({
            clinicSlug: seed.clinic.slug,
            patientName: apt.patientName,
            patientPhone: apt.patientPhone,
            serviceId: apt.serviceId,
            serviceLabel: apt.serviceLabel,
            doctorName: apt.doctorName,
            dateKey: apt.dateKey,
            timeSlot: apt.timeSlot,
            durationMin: apt.durationMin,
            status: "confirmed",
            notes: apt.notes,
          })),
        },
      },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
        appointments: { orderBy: { createdAt: "asc" } },
        handoffs: { orderBy: { createdAt: "desc" } },
      },
    });

    return {
      session: mapSession(created),
      messages: created.messages.map(mapMessage),
      appointments: created.appointments.map(mapAppointment),
      handoffs: created.handoffs.map(mapHandoff),
    };
  }

  async getOrCreateSession(
    clinicSlug: string,
    sessionKey: string,
    defaultLang: Lang = "sq",
    clinicOverride?: ClinicConfig,
  ): Promise<SessionSnapshot> {
    const normalizedSlug = clinicSlug.trim().toLowerCase();
    const existing = await this.prisma.clinicSession.findUnique({
      where: {
        clinicSlug_sessionKey: {
          clinicSlug: normalizedSlug,
          sessionKey,
        },
      },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
        appointments: { orderBy: { createdAt: "asc" } },
        handoffs: { orderBy: { createdAt: "desc" } },
      },
    });

    if (existing) {
      return {
        session: mapSession(existing),
        messages: existing.messages.map(mapMessage),
        appointments: existing.appointments.map(mapAppointment),
        handoffs: existing.handoffs.map(mapHandoff),
      };
    }

    return this.seedSession(normalizedSlug, sessionKey, defaultLang, clinicOverride);
  }

  async resetSession(
    clinicSlug: string,
    sessionKey: string,
    defaultLang: Lang = "sq",
    clinicOverride?: ClinicConfig,
  ): Promise<SessionSnapshot> {
    const normalizedSlug = clinicSlug.trim().toLowerCase();
    await this.prisma.clinicSession.deleteMany({
      where: {
        clinicSlug: normalizedSlug,
        sessionKey,
      },
    });
    return this.seedSession(normalizedSlug, sessionKey, defaultLang, clinicOverride);
  }

  async updateSession(
    sessionId: string,
    patch: {
      lang?: Lang;
      patientName?: string | null;
      pendingIntent?: PendingIntent | null;
    },
  ): Promise<StoredSession> {
    const updated = await this.prisma.clinicSession.update({
      where: { id: sessionId },
      data: {
        ...(patch.lang !== undefined ? { lang: patch.lang } : {}),
        ...(patch.patientName !== undefined ? { patientName: patch.patientName } : {}),
        ...(patch.pendingIntent !== undefined
          ? {
              pendingIntentJson:
                patch.pendingIntent === null ? null : JSON.stringify(patch.pendingIntent),
            }
          : {}),
      },
    });
    return mapSession(updated);
  }

  async hasExternalMessage(externalMessageId: string): Promise<boolean> {
    const found = await this.prisma.message.findUnique({
      where: { externalMessageId },
      select: { id: true },
    });
    return Boolean(found);
  }

  async claimAndAppendInboundMessage(
    input: AppendMessageInput,
  ): Promise<{ duplicate: true } | { duplicate: false; message: StoredMessage }> {
    try {
      const message = await this.appendMessage(input);
      return { duplicate: false, message };
    } catch (err) {
      if (input.externalMessageId && isPrismaCode(err, "P2002")) {
        return { duplicate: true };
      }
      throw err;
    }
  }

  async appendMessage(input: AppendMessageInput): Promise<StoredMessage> {
    const created = await this.prisma.message.create({
      data: {
        sessionId: input.sessionId,
        role: input.role,
        channel: input.channel,
        externalMessageId: input.externalMessageId ?? null,
        text: input.text,
        quickRepliesJson: JSON.stringify(input.quickReplies ?? []),
        pipelineTraceJson: JSON.stringify(input.pipelineTrace ?? []),
      },
    });
    return mapMessage(created);
  }

  async listAppointments(sessionId: string): Promise<StoredAppointment[]> {
    const rows = await this.prisma.appointment.findMany({
      where: { sessionId },
      orderBy: { createdAt: "asc" },
    });
    return rows.map(mapAppointment);
  }

  async createAppointment(
    input: CreateAppointmentInput,
  ): Promise<{ ok: true; appointment: StoredAppointment } | { ok: false; reason: "slot_taken" }> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const existing = await tx.appointment.findMany({
              where: {
                sessionId: input.sessionId,
                dateKey: input.dateKey,
                status: { not: "cancelled" },
              },
              select: { timeSlot: true, durationMin: true },
            });

            const conflict = existing.some((apt) =>
              slotsOverlap(apt.timeSlot, apt.durationMin, input.timeSlot, input.durationMin),
            );

            if (conflict) {
              return { ok: false as const, reason: "slot_taken" as const };
            }

            const created = await tx.appointment.create({
              data: {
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
              },
            });
            return { ok: true as const, appointment: mapAppointment(created) };
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      } catch (err) {
        if (isPrismaCode(err, "P2034") && attempt < 2) {
          continue;
        }
        if (isPrismaCode(err, "P2002")) {
          return { ok: false, reason: "slot_taken" };
        }
        throw err;
      }
    }
    return { ok: false, reason: "slot_taken" };
  }

  async rescheduleAppointment(
    input: RescheduleAppointmentInput,
  ): Promise<
    { ok: true; appointment: StoredAppointment } | { ok: false; reason: "not_found" | "slot_taken" }
  > {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const rows = await tx.appointment.findMany({
              where: { sessionId: input.sessionId, status: { not: "cancelled" } },
              orderBy: { createdAt: "asc" },
            });

            const target = input.appointmentId
              ? rows.find((r) => r.id === input.appointmentId)
              : [...rows].reverse().find((r) => r.notes !== "Seeded demo booking") ??
                [...rows].reverse()[0];

            if (!target) {
              return { ok: false as const, reason: "not_found" as const };
            }

            const conflict = rows.some(
              (r) =>
                r.id !== target.id &&
                r.dateKey === input.newDateKey &&
                slotsOverlap(r.timeSlot, r.durationMin, input.newTimeSlot, target.durationMin),
            );
            if (conflict) {
              return { ok: false as const, reason: "slot_taken" as const };
            }

            const updated = await tx.appointment.update({
              where: { id: target.id },
              data: {
                dateKey: input.newDateKey,
                timeSlot: input.newTimeSlot,
                status: "rescheduled",
              },
            });
            return { ok: true as const, appointment: mapAppointment(updated) };
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      } catch (err) {
        if (isPrismaCode(err, "P2034") && attempt < 2) {
          continue;
        }
        if (isPrismaCode(err, "P2002")) {
          return { ok: false, reason: "slot_taken" };
        }
        throw err;
      }
    }
    return { ok: false, reason: "slot_taken" };
  }

  async cancelAppointment(
    sessionId: string,
    appointmentId?: string,
  ): Promise<StoredAppointment | null> {
    const rows = await this.prisma.appointment.findMany({
      where: { sessionId, status: { not: "cancelled" } },
      orderBy: { createdAt: "asc" },
    });

    const target = appointmentId
      ? rows.find((r) => r.id === appointmentId)
      : [...rows].reverse().find((r) => r.notes !== "Seeded demo booking") ??
        [...rows].reverse()[0];

    if (!target) {
      return null;
    }

    const updated = await this.prisma.appointment.update({
      where: { id: target.id },
      data: { status: "cancelled" },
    });
    return mapAppointment(updated);
  }

  async createHandoff(input: CreateHandoffInput): Promise<StoredHandoff> {
    const created = await this.prisma.handoffAlert.create({
      data: {
        sessionId: input.sessionId,
        clinicSlug: input.clinicSlug,
        patientName: input.patientName,
        patientPhone: input.patientPhone,
        reason: input.reason,
        severity: input.severity,
        status: "open",
      },
    });
    return mapHandoff(created);
  }

  async acknowledgeHandoff(
    handoffId: string,
    options?: { requireWebSession?: boolean },
  ): Promise<StoredHandoff | null> {
    const existing = await this.prisma.handoffAlert.findUnique({
      where: { id: handoffId },
      select: { id: true, session: { select: { sessionKey: true } } },
    });
    if (!existing) {
      return null;
    }
    if (options?.requireWebSession && !existing.session.sessionKey.startsWith("web:")) {
      return null;
    }
    const updated = await this.prisma.handoffAlert.update({
      where: { id: handoffId },
      data: { status: "acknowledged" },
    });
    return mapHandoff(updated);
  }

  async getSnapshot(sessionId: string): Promise<SessionSnapshot> {
    const row = await this.prisma.clinicSession.findUnique({
      where: { id: sessionId },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
        appointments: { orderBy: { createdAt: "asc" } },
        handoffs: { orderBy: { createdAt: "desc" } },
      },
    });
    if (!row) {
      throw new Error(`Session not found: ${sessionId}`);
    }
    return {
      session: mapSession(row),
      messages: row.messages.map(mapMessage),
      appointments: row.appointments.map(mapAppointment),
      handoffs: row.handoffs.map(mapHandoff),
    };
  }
}
