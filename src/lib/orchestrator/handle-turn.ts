import { getClinicConfig } from "@/config/clinics";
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
  },
): Promise<HandleTurnResult> {
  const clinic = getClinicConfig(input.clinicSlug);
  if (!clinic) {
    throw new Error(`Unknown clinic slug: ${input.clinicSlug}`);
  }

  const store = deps?.store ?? getClinicStore();

  // Inbound deduplication for Meta WhatsApp webhook retries (wamid)
  if (input.externalMessageId) {
    const alreadyProcessed = await store.hasExternalMessage(input.externalMessageId);
    if (alreadyProcessed) {
      const existingSnap = await store.getOrCreateSession(
        clinic.slug,
        input.sessionKey,
        input.preferredLang ?? clinic.defaultLang,
      );
      return {
        duplicate: true,
        reply: "",
        lang: existingSnap.session.lang,
        quickReplies: [],
        pipelineTrace: [],
        engineUsed: "deterministic",
        snapshot: existingSnap,
      };
    }
  }

  const snapshot = await store.getOrCreateSession(
    clinic.slug,
    input.sessionKey,
    input.preferredLang ?? clinic.defaultLang,
  );

  const lang = detectLanguage(input.text, snapshot.session.lang, input.preferredLang);

  await store.appendMessage({
    sessionId: snapshot.session.id,
    role: "patient",
    channel: input.channel,
    externalMessageId: input.externalMessageId ?? null,
    text: input.text.trim(),
  });

  const defaultPhone =
    input.patientPhone?.trim() ||
    (input.sessionKey.startsWith("wa:")
      ? `+${input.sessionKey.slice(3)}`
      : "+383 49 555 019");

  const tools = new BookingToolExecutor(store, clinic, snapshot.session.id, defaultPhone);

  let output: OrchestratorOutput | null = null;

  // Hard clinical safety: urgent symptoms always route deterministically so medical advice is never generated
  const shouldUseGemini = !isUrgentSymptomText(input.text);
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
