import { type ClinicConfig, getClinicConfig } from "@/config/clinics";
import { getCountryDefaults } from "@/config/demo-schema";
import { BookingToolExecutor } from "@/lib/booking/tools";
import { getClinicStore } from "@/lib/store";
import type { ClinicStore } from "@/lib/store/types";
import {
  detectLanguage,
  isUrgentSymptomText,
  runDeterministicTurn,
} from "./deterministic";
import { callGeminiOrchestrator } from "./gemini";
import type { GeminiCaller, HandleTurnInput, HandleTurnResult, OrchestratorOutput } from "./types";

export async function handleInboundMessage(
  input: HandleTurnInput,
  deps?: {
    store?: ClinicStore;
    geminiCaller?: GeminiCaller;
    clinic?: ClinicConfig;
  },
): Promise<HandleTurnResult> {
  const clinic = deps?.clinic ?? getClinicConfig(input.clinicSlug);
  if (!clinic) {
    throw new Error(`Unknown clinic slug: ${input.clinicSlug}`);
  }

  const store = deps?.store ?? getClinicStore();
  const snapshot = await store.getOrCreateSession(
    clinic.slug,
    input.sessionKey,
    input.preferredLang ?? clinic.defaultLang,
    deps?.clinic,
  );

  // Atomic inbound deduplication for Meta WhatsApp webhook retries (wamid)
  const claimed = await store.claimAndAppendInboundMessage({
    sessionId: snapshot.session.id,
    role: "patient",
    channel: input.channel,
    externalMessageId: input.externalMessageId ?? null,
    text: input.text.trim(),
  });

  if (claimed.duplicate) {
    return {
      duplicate: true,
      reply: "",
      lang: snapshot.session.lang,
      quickReplies: [],
      pipelineTrace: [],
      engineUsed: "deterministic",
      snapshot,
    };
  }

  const lang = detectLanguage(input.text, snapshot.session.lang, input.preferredLang);

  const countryDefaults = getCountryDefaults(clinic.country);
  const defaultPhone =
    input.patientPhone?.trim() ||
    (input.sessionKey.startsWith("wa:")
      ? `+${input.sessionKey.slice(3)}`
      : countryDefaults.defaultPhonePrefix);

  const tools = new BookingToolExecutor(store, clinic, snapshot.session.id, defaultPhone);

  let output: OrchestratorOutput | null = null;

  // Hard clinical safety: urgent symptoms always route deterministically for clinical businesses
  const shouldUseGemini =
    clinic.escalationMode !== "clinical-urgent" || !isUrgentSymptomText(input.text);
  const geminiFn = deps?.geminiCaller ?? callGeminiOrchestrator;

  if (shouldUseGemini) {
    try {
      output = await geminiFn({
        clinic,
        snapshot,
        userText: input.text.trim(),
        lang,
        tools,
        store,
      });
    } catch {
      output = null;
    }
  }

  if (!output) {
    output = await runDeterministicTurn({
      clinic,
      snapshot,
      userText: input.text.trim(),
      lang,
      tools,
      store,
      patientPhone: defaultPhone,
    });
  }

  await store.appendMessage({
    sessionId: snapshot.session.id,
    role: "assistant",
    channel: input.channel,
    text: output.reply,
    quickReplies: output.quickReplies,
    pipelineTrace: output.pipelineTrace,
  });

  const updatedSnapshot = await store.getSnapshot(snapshot.session.id);

  return {
    ...output,
    snapshot: updatedSnapshot,
  };
}
