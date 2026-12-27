import type { ClinicConfig, Lang } from "@/config/clinics";

export type PipelineStage = "received" | "intent" | "tool_exec" | "calendar_sync";

export interface PipelineStep {
  stage: PipelineStage;
  label: string;
  detail: string;
  ms: number;
}

export interface QuickReply {
  id: string;
  title: string;
  payload: string;
}

export interface PendingIntent {
  action?: "book" | "reschedule";
  serviceId?: string;
  dateKey?: string;
  timeSlot?: string;
  awaitField?: "service" | "slot" | "name";
}

export interface StoredSession {
  id: string;
  clinicSlug: string;
  sessionKey: string;
  lang: Lang;
  patientName: string | null;
  pendingIntent: PendingIntent | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoredMessage {
  id: string;
  sessionId: string;
  role: "patient" | "assistant";
  channel: "web" | "whatsapp";
  externalMessageId: string | null;
  text: string;
  quickReplies: QuickReply[];
  pipelineTrace: PipelineStep[];
  createdAt: string;
}

export type AppointmentStatus = "confirmed" | "rescheduled" | "cancelled";

export interface StoredAppointment {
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
  status: AppointmentStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoredHandoff {
  id: string;
  sessionId: string;
  clinicSlug: string;
  patientName: string;
  patientPhone: string;
  reason: string;
  severity: "urgent" | "normal";
  status: "open" | "acknowledged";
  createdAt: string;
}

export interface SessionSnapshot {
  session: StoredSession;
  messages: StoredMessage[];
  appointments: StoredAppointment[];
  handoffs: StoredHandoff[];
}

export interface AppendMessageInput {
  sessionId: string;
  role: "patient" | "assistant";
  channel: "web" | "whatsapp";
  externalMessageId?: string | null;
  text: string;
  quickReplies?: QuickReply[];
  pipelineTrace?: PipelineStep[];
}

export interface CreateAppointmentInput {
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
  notes?: string | null;
}

export interface RescheduleAppointmentInput {
  sessionId: string;
  appointmentId?: string;
  newDateKey: string;
  newTimeSlot: string;
}

export interface CreateHandoffInput {
  sessionId: string;
  clinicSlug: string;
  patientName: string;
  patientPhone: string;
  reason: string;
  severity: "urgent" | "normal";
}

export interface ClinicStore {
  getOrCreateSession(
    clinicSlug: string,
    sessionKey: string,
    defaultLang?: Lang,
    clinicOverride?: ClinicConfig,
  ): Promise<SessionSnapshot>;
  resetSession(
    clinicSlug: string,
    sessionKey: string,
    defaultLang?: Lang,
    clinicOverride?: ClinicConfig,
  ): Promise<SessionSnapshot>;
  updateSession(
    sessionId: string,
    patch: {
      lang?: Lang;
      patientName?: string | null;
      pendingIntent?: PendingIntent | null;
    },
  ): Promise<StoredSession>;
  hasExternalMessage(externalMessageId: string): Promise<boolean>;
  claimAndAppendInboundMessage(
    input: AppendMessageInput,
  ): Promise<{ duplicate: true } | { duplicate: false; message: StoredMessage }>;
  appendMessage(input: AppendMessageInput): Promise<StoredMessage>;
  listAppointments(sessionId: string): Promise<StoredAppointment[]>;
  createAppointment(
    input: CreateAppointmentInput,
  ): Promise<{ ok: true; appointment: StoredAppointment } | { ok: false; reason: "slot_taken" }>;
  rescheduleAppointment(
    input: RescheduleAppointmentInput,
  ): Promise<
    { ok: true; appointment: StoredAppointment } | { ok: false; reason: "not_found" | "slot_taken" }
  >;
  cancelAppointment(sessionId: string, appointmentId?: string): Promise<StoredAppointment | null>;
  createHandoff(input: CreateHandoffInput): Promise<StoredHandoff>;
  acknowledgeHandoff(
    handoffId: string,
    options?: { requireWebSession?: boolean },
  ): Promise<StoredHandoff | null>;
  getSnapshot(sessionId: string): Promise<SessionSnapshot>;
}
