import type { ClinicConfig, Lang } from "@/config/clinics";
import type { BookingToolExecutor } from "@/lib/booking/tools";
import type {
  ClinicStore,
  PipelineStep,
  QuickReply,
  SessionSnapshot,
} from "@/lib/store/types";

export interface HandleTurnInput {
  clinicSlug: string;
  sessionKey: string;
  text: string;
  channel: "web" | "whatsapp";
  externalMessageId?: string;
  preferredLang?: Lang;
  patientPhone?: string;
}

export interface OrchestratorOutput {
  reply: string;
  lang: Lang;
  quickReplies: QuickReply[];
  pipelineTrace: PipelineStep[];
  engineUsed: "gemini" | "deterministic";
}

export interface HandleTurnResult extends OrchestratorOutput {
  duplicate?: boolean;
  snapshot: SessionSnapshot;
}

export interface GeminiCallContext {
  clinic: ClinicConfig;
  snapshot: SessionSnapshot;
  userText: string;
  lang: Lang;
  tools: BookingToolExecutor;
  store: ClinicStore;
}

export type GeminiCaller = (ctx: GeminiCallContext) => Promise<OrchestratorOutput | null>;
