import type { PipelineStep, QuickReply } from "@/lib/store/types";
import type { GeminiCallContext, OrchestratorOutput } from "./types";

interface GeminiFunctionCall {
  name: string;
  args?: Record<string, unknown>;
}

interface GeminiPart {
  text?: string;
  functionCall?: GeminiFunctionCall;
  functionResponse?: {
    name: string;
    response: Record<string, unknown>;
  };
}

interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

interface GeminiApiResponse {
  candidates?: Array<{
    content?: {
      parts?: GeminiPart[];
    };
  }>;
}

const TOOL_DECLARATIONS = [
  {
    name: "list_services",
    description: "Returns the business's service catalog, pricing in local currency, hours, and address.",
    parameters: {
      type: "OBJECT",
      properties: {
        lang: { type: "STRING", enum: ["sq", "en"] },
      },
    },
  },
  {
    name: "get_available_slots",
    description: "Lists open unbooked slots for upcoming working days.",
    parameters: {
      type: "OBJECT",
      properties: {
        dateKey: { type: "STRING", description: "Optional YYYY-MM-DD date" },
      },
    },
  },
  {
    name: "book_appointment",
    description: "Atomically books an appointment or consultation into a verified open slot.",
    parameters: {
      type: "OBJECT",
      properties: {
        serviceId: { type: "STRING" },
        dateKey: { type: "STRING", description: "YYYY-MM-DD" },
        timeSlot: { type: "STRING", description: "HH:mm" },
        patientName: { type: "STRING" },
      },
      required: ["serviceId", "dateKey", "timeSlot", "patientName"],
    },
  },
  {
    name: "reschedule_appointment",
    description: "Moves the customer's active booking to a verified open date and time.",
    parameters: {
      type: "OBJECT",
      properties: {
        newDateKey: { type: "STRING", description: "YYYY-MM-DD" },
        newTimeSlot: { type: "STRING", description: "HH:mm" },
      },
      required: ["newDateKey", "newTimeSlot"],
    },
  },
  {
    name: "cancel_appointment",
    description: "Cancels the customer's active booking and frees the slot.",
    parameters: {
      type: "OBJECT",
      properties: {
        appointmentId: { type: "STRING" },
      },
    },
  },
  {
    name: "escalate_to_receptionist",
    description:
      "Immediately alerts the human team desk for urgent issues or explicit requests to talk to a human.",
    parameters: {
      type: "OBJECT",
      properties: {
        reason: { type: "STRING" },
        severity: { type: "STRING", enum: ["urgent", "normal"] },
      },
      required: ["reason", "severity"],
    },
  },
];

function buildSystemInstruction(ctx: GeminiCallContext): string {
  const isClinical = ctx.clinic.escalationMode === "clinical-urgent";
  const safetyRule = isClinical
    ? `CRITICAL SAFETY: If the patient mentions tooth pain, swelling, bleeding, infection, or emergency, NEVER diagnose or recommend medication (no ibuprofen/paracetamol/antibiotics). Immediately call escalate_to_receptionist with severity="urgent" and reassure them reception was alerted.`
    : `PRIORITY ESCALATION: If the ${ctx.clinic.terminology.customer.en.toLowerCase()} has an urgent request or asks for a human ${ctx.clinic.terminology.staff.en.toLowerCase()}, immediately call escalate_to_receptionist with severity="urgent" and reassure them the team was alerted.`;

  return [
    `You are the 24/7 WhatsApp assistant for ${ctx.clinic.name} (${ctx.clinic.city}, sector: ${ctx.clinic.sector}).`,
    `Always reply in ${ctx.lang === "sq" ? "Albanian (Shqip)" : "English"} matching the customer's language.`,
    `Use ${ctx.clinic.currency.code} (${ctx.clinic.currency.symbol}) when mentioning prices — never switch currencies.`,
    `Keep replies concise and natural for WhatsApp (2 to 5 short lines, no markdown headers).`,
    `Never invent slots, staff names, or prices. Always call tools before confirming availability, booking, rescheduling, cancelling, or sharing prices.`,
    safetyRule,
    `Always collect a full name before calling book_appointment.`,
  ].join("\n");
}

function deriveQuickRepliesFromTool(
  lastToolName: string | null,
  lastToolResult: Record<string, unknown> | null,
  ctx: GeminiCallContext,
): QuickReply[] {
  const lang = ctx.lang;
  if (
    lastToolName === "get_available_slots" &&
    lastToolResult &&
    Array.isArray(lastToolResult.slots)
  ) {
    const slots = lastToolResult.slots as Array<{ dateKey: string; timeSlot: string }>;
    return slots.slice(0, 3).map((s, idx) => ({
      id: `slot-${idx}-${s.dateKey}-${s.timeSlot}`,
      title: `${s.dateKey.slice(5)} · ${s.timeSlot}`,
      payload: `${s.dateKey} ${s.timeSlot}`,
    }));
  }

  if (
    lastToolName === "book_appointment" &&
    lastToolResult &&
    lastToolResult.ok === false &&
    Array.isArray(lastToolResult.alternatives)
  ) {
    const alts = lastToolResult.alternatives as Array<{ dateKey: string; timeSlot: string }>;
    return alts.slice(0, 3).map((s, idx) => ({
      id: `slot-${idx}-${s.dateKey}-${s.timeSlot}`,
      title: `${s.dateKey.slice(5)} · ${s.timeSlot}`,
      payload: `${s.dateKey} ${s.timeSlot}`,
    }));
  }

  const first = ctx.clinic.services[0];
  const serviceName = first?.name[lang] ?? ctx.clinic.terminology.bookingNoun[lang];
  if (lang === "en") {
    return [
      {
        id: "gm-book",
        title: `Book ${serviceName}`.slice(0, 20),
        payload: `I want to book ${serviceName}`,
      },
      { id: "gm-prices", title: "Services & hours", payload: "What are your prices and working hours?" },
    ];
  }
  return [
    {
      id: "gm-book",
      title: `Rezervo ${serviceName}`.slice(0, 20),
      payload: `Dua ${ctx.clinic.terminology.bookingNoun.sq} për ${serviceName}`,
    },
    { id: "gm-prices", title: "Çmimet & orari", payload: "Sa janë çmimet dhe cili është orari?" },
  ];
}

export async function callGeminiOrchestrator(
  ctx: GeminiCallContext,
): Promise<OrchestratorOutput | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const startedAt = Date.now();
  const totalDeadlineMs = startedAt + 5800;
  const trace: PipelineStep[] = [
    {
      stage: "received",
      label: "WhatsApp In",
      detail: ctx.userText.slice(0, 48),
      ms: 15,
    },
  ];

  const recentHistory: GeminiContent[] = ctx.snapshot.messages.slice(-8).map((m) => ({
    role: m.role === "patient" ? "user" : "model",
    parts: [{ text: m.text }],
  }));

  const contents: GeminiContent[] = [
    ...recentHistory,
    { role: "user", parts: [{ text: ctx.userText }] },
  ];

  let lastToolName: string | null = null;
  let lastToolResult: Record<string, unknown> | null = null;
  let mutationFallbackReply: string | null = null;

  const buildMutationRecovery = (): OrchestratorOutput | null => {
    if (!mutationFallbackReply) return null;
    trace.push({
      stage: "calendar_sync",
      label: "Synced Live",
      detail: lastToolName ?? "mutation_confirmed",
      ms: Math.max(120, Date.now() - startedAt),
    });
    return {
      reply: mutationFallbackReply,
      lang: ctx.lang,
      quickReplies: deriveQuickRepliesFromTool(lastToolName, lastToolResult, ctx),
      pipelineTrace: trace,
      engineUsed: "gemini",
    };
  };

  for (let round = 0; round < 3; round += 1) {
    const remainingMs = totalDeadlineMs - Date.now();
    if (remainingMs <= 300) {
      return buildMutationRecovery();
    }

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(remainingMs),
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: buildSystemInstruction(ctx) }],
          },
          contents,
          tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
          generationConfig: {
            temperature: 0.25,
            maxOutputTokens: 512,
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      });
    } catch (err) {
      const recovered = buildMutationRecovery();
      if (recovered) return recovered;
      throw err;
    }

    if (!response.ok) {
      const recovered = buildMutationRecovery();
      if (recovered) return recovered;
      throw new Error(`Gemini HTTP ${response.status}`);
    }

    const data = (await response.json()) as GeminiApiResponse;
    const parts = data.candidates?.[0]?.content?.parts ?? [];
    const fnCall = parts.find((p) => p.functionCall)?.functionCall;

    if (!fnCall) {
      const replyText = parts
        .map((p) => p.text ?? "")
        .join("")
        .trim();
      if (!replyText) {
        return buildMutationRecovery();
      }

      if (trace.length === 1) {
        trace.push({
          stage: "intent",
          label: "Gemini 2.5 Flash",
          detail: "direct_response",
          ms: Math.max(80, Date.now() - startedAt),
        });
      }
      trace.push({
        stage: "calendar_sync",
        label: "Synced Live",
        detail: lastToolName ?? "conversation_updated",
        ms: Math.max(120, Date.now() - startedAt),
      });

      await ctx.store.updateSession(ctx.snapshot.session.id, { lang: ctx.lang });

      return {
        reply: replyText,
        lang: ctx.lang,
        quickReplies: deriveQuickRepliesFromTool(lastToolName, lastToolResult, ctx),
        pipelineTrace: trace,
        engineUsed: "gemini",
      };
    }

    if (round === 0) {
      trace.push({
        stage: "intent",
        label: "Gemini 2.5 Flash",
        detail: fnCall.name,
        ms: Math.max(60, Date.now() - startedAt),
      });
    }

    const args = fnCall.args ?? {};
    let toolResult: Record<string, unknown>;

    switch (fnCall.name) {
      case "list_services": {
        const langArg = args.lang === "en" || args.lang === "sq" ? args.lang : ctx.lang;
        toolResult = ctx.tools.listServices(langArg) as unknown as Record<string, unknown>;
        break;
      }
      case "get_available_slots": {
        const dateArg = typeof args.dateKey === "string" ? args.dateKey : undefined;
        toolResult = (await ctx.tools.getAvailableSlots(dateArg, 6)) as unknown as Record<
          string,
          unknown
        >;
        break;
      }
      case "book_appointment": {
        const patientName = typeof args.patientName === "string" ? args.patientName.trim() : "";
        if (!patientName) {
          toolResult = { ok: false, reason: "missing_patient_name" };
          break;
        }
        const booked = await ctx.tools.bookAppointment({
          serviceId: String(args.serviceId ?? ""),
          dateKey: String(args.dateKey ?? ""),
          timeSlot: String(args.timeSlot ?? ""),
          patientName,
          lang: ctx.lang,
        });
        if (booked.ok && booked.appointment) {
          await ctx.store.updateSession(ctx.snapshot.session.id, {
            patientName: booked.appointment.patientName,
            pendingIntent: null,
          });
          mutationFallbackReply =
            ctx.lang === "sq"
              ? `Termini u konfirmua për ${booked.appointment.patientName} më ${booked.appointment.dateKey} në ${booked.appointment.timeSlot} (${booked.appointment.serviceLabel}, ${booked.appointment.doctorName}).`
              : `Appointment confirmed for ${booked.appointment.patientName} on ${booked.appointment.dateKey} at ${booked.appointment.timeSlot} (${booked.appointment.serviceLabel}, ${booked.appointment.doctorName}).`;
        }
        toolResult = booked as unknown as Record<string, unknown>;
        break;
      }
      case "reschedule_appointment": {
        const moved = await ctx.tools.rescheduleAppointment({
          newDateKey: String(args.newDateKey ?? ""),
          newTimeSlot: String(args.newTimeSlot ?? ""),
        });
        if (moved.ok && moved.appointment) {
          mutationFallbackReply =
            ctx.lang === "sq"
              ? `Termini u zhvendos në ${moved.appointment.dateKey} në ${moved.appointment.timeSlot}.`
              : `Your appointment has been rescheduled to ${moved.appointment.dateKey} at ${moved.appointment.timeSlot}.`;
        }
        toolResult = moved as unknown as Record<string, unknown>;
        break;
      }
      case "cancel_appointment": {
        const cancelled = await ctx.tools.cancelAppointment(
          typeof args.appointmentId === "string" ? args.appointmentId : undefined,
        );
        if (cancelled) {
          mutationFallbackReply =
            ctx.lang === "sq"
              ? `Termini më ${cancelled.dateKey} në ${cancelled.timeSlot} u anulua.`
              : `Your appointment on ${cancelled.dateKey} at ${cancelled.timeSlot} has been cancelled.`;
        }
        toolResult = { ok: Boolean(cancelled), appointment: cancelled };
        break;
      }
      case "escalate_to_receptionist": {
        const handoff = await ctx.tools.escalateToReceptionist({
          reason: String(args.reason ?? ctx.userText),
          severity: args.severity === "normal" ? "normal" : "urgent",
          patientName: ctx.snapshot.session.patientName ?? undefined,
        });
        mutationFallbackReply =
          ctx.lang === "sq"
            ? `Sapo njoftova recepsionin e ${ctx.clinic.name}. Ekipi do t'ju kontaktojë së shpejti.`
            : `I have alerted the ${ctx.clinic.name} reception desk. Our team will reach out shortly.`;
        toolResult = { ok: true, handoff };
        break;
      }
      default: {
        toolResult = { ok: false, error: `Unknown tool: ${fnCall.name}` };
      }
    }

    lastToolName = fnCall.name;
    lastToolResult = toolResult;

    trace.push({
      stage: "tool_exec",
      label: fnCall.name,
      detail: toolResult.ok === false ? "conflict_handled" : "verified",
      ms: Math.max(95, Date.now() - startedAt),
    });

    contents.push({ role: "model", parts: [{ functionCall: fnCall }] });
    contents.push({
      role: "user",
      parts: [{ functionResponse: { name: fnCall.name, response: toolResult } }],
    });
  }

  return buildMutationRecovery();
}
