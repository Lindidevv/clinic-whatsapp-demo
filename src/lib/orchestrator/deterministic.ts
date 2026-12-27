import {
  type ClinicConfig,
  type ClinicService,
  type Lang,
  getUpcomingWorkingDates,
} from "@/config/clinics";
import type { AvailableSlot, BookingToolExecutor } from "@/lib/booking/tools";
import type {
  ClinicStore,
  PendingIntent,
  PipelineStep,
  QuickReply,
  SessionSnapshot,
} from "@/lib/store/types";
import type { OrchestratorOutput } from "./types";

const ALBANIAN_MARKERS =
  /\b(dua|du|termin|termine|pastrim|dhëmb|dhemb|dhimbje|ënjtje|enjtje|gjak|kontroll|mbushje|zbardhim|çmim|cmim|kushton|orari|ndrysho|ndryshoj|anulo|anuloj|nesër|neser|sot|faleminderit|përshëndetje|pershendetje|emri|recepsion|urgjent|mjek)\b|[ëç]/i;

const ENGLISH_MARKERS =
  /\b(book|booking|appointment|cleaning|checkup|filling|whitening|implant|price|prices|cost|hours|open|reschedule|cancel|tomorrow|today|severe|toothache|pain|swelling|bleeding|urgent|emergency|receptionist|human|hello|hi|please|want|need|what|when|my name)\b/i;

const URGENT_SYMPTOM_REGEX =
  /\b(dhimbje|ënjtje|enjtje|gjak|gjakderdhje|urgjent|emergjenc|absces|thyer|toothache|severe\s+pain|pain|swelling|bleeding|urgent|emergency|abscess|broken\s+tooth|knocked\s+out)\b/i;

const HUMAN_HANDOFF_REGEX =
  /\b(recepsion|recepsionist|njeri|operator|fol\s+me|flas\s+me|receptionist|speak\s+to\s+(a\s+)?(human|person|staff|doctor)|real\s+person)\b/i;

const FAQ_REGEX =
  /\b(çmim|cmim|kushton|sa\s+është|sa\s+eshte|orari|kur\s+jeni|adres|ku\s+gjendeni|shërbim|sherbim|price|prices|pricing|cost|how\s+much|hours|schedule|address|location|where\s+are\s+you|services)\b/i;

const CANCEL_REGEX = /\b(anulo|anuloj|fshij|cancel|cancellation)\b/i;
const RESCHEDULE_REGEX =
  /\b(ndrysho|ndryshoj|shtyj|ndërro|nderro|reschedule|move\s+(my\s+)?appointment|change\s+(my\s+)?(time|appointment|slot))\b/i;
const BOOK_REGEX =
  /\b(rezervo|rezervim|termin|cakto|dua\s+të|dua\s+nje|dua\s+një|book|schedule|appointment|visit)\b/i;

export function detectLanguage(
  text: string,
  currentLang: Lang,
  preferredLang?: Lang,
): Lang {
  const hasSq = ALBANIAN_MARKERS.test(text);
  const hasEn = ENGLISH_MARKERS.test(text);
  if (hasSq && !hasEn) return "sq";
  if (hasEn && !hasSq) return "en";
  if (hasSq && hasEn) {
    // Prefer Albanian if diacritics or strong Albanian verbs exist
    return /[ëç]|\b(dua|dhimbje|termin|pastrim|ndrysho|anulo|orari)\b/i.test(text) ? "sq" : "en";
  }
  return preferredLang ?? currentLang;
}

export function isUrgentSymptomText(text: string): boolean {
  return URGENT_SYMPTOM_REGEX.test(text);
}

function formatSlotButtonTitle(dateKey: string, timeSlot: string, upcomingDates: string[], lang: Lang): string {
  const idx = upcomingDates.indexOf(dateKey);
  if (idx === 0) return `${lang === "sq" ? "Dita 1" : "Next"} · ${timeSlot}`;
  if (idx === 1) return `${dateKey.slice(5)} · ${timeSlot}`;
  return `${dateKey.slice(5)} · ${timeSlot}`;
}

function slotsToQuickReplies(
  slots: AvailableSlot[],
  upcomingDates: string[],
  lang: Lang,
): QuickReply[] {
  return slots.slice(0, 3).map((slot, i) => ({
    id: `slot-${i}-${slot.dateKey}-${slot.timeSlot}`,
    title: formatSlotButtonTitle(slot.dateKey, slot.timeSlot, upcomingDates, lang),
    payload: `${slot.dateKey} ${slot.timeSlot}`,
  }));
}

function extractDateKey(text: string, upcomingDates: string[]): string | undefined {
  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];

  const lower = text.toLowerCase();
  if (/\b(nesër|neser|tomorrow)\b/.test(lower)) {
    return upcomingDates[1] ?? upcomingDates[0];
  }
  if (/\b(sot|today)\b/.test(lower)) {
    return upcomingDates[0];
  }
  return undefined;
}

function extractTimeSlot(text: string): string | undefined {
  const match = text.match(/\b([01]?\d|2[0-3])[:.]([03]0)\b/);
  if (!match) return undefined;
  const hh = match[1]!.padStart(2, "0");
  const mm = match[2]!;
  return `${hh}:${mm}`;
}

function extractInlineName(text: string): string | undefined {
  const match = text.match(
    /(?:emri\s+im\s+(?:është|eshte)|quhem|my\s+name\s+is|i\s+am|name\s*:)\s+([A-ZËÇ][a-zëç]+(?:\s+[A-ZËÇ][a-zëç]+){0,2})/i,
  );
  if (match?.[1]) {
    return match[1].trim();
  }
  return undefined;
}

function looksLikePlainName(text: string): boolean {
  const cleaned = text.trim();
  if (cleaned.length < 2 || cleaned.length > 48) return false;
  if (/\d/.test(cleaned)) return false;
  if (FAQ_REGEX.test(cleaned) || CANCEL_REGEX.test(cleaned) || RESCHEDULE_REGEX.test(cleaned)) {
    return false;
  }
  const words = cleaned.split(/\s+/);
  return words.length >= 1 && words.length <= 4 && /^[A-Za-zËëÇç'\-\s]+$/.test(cleaned);
}

function matchServiceFromText(clinic: ClinicConfig, text: string): ClinicService | null {
  const lower = text.toLowerCase();
  for (const service of clinic.services) {
    if (service.keywords.some((kw) => lower.includes(kw))) {
      return service;
    }
  }
  return null;
}

function defaultActionQuickReplies(lang: Lang): QuickReply[] {
  if (lang === "en") {
    return [
      { id: "qr-book", title: "Book cleaning", payload: "I want to book teeth cleaning" },
      { id: "qr-prices", title: "Prices & hours", payload: "What are your prices and working hours?" },
      { id: "qr-resched", title: "Reschedule", payload: "I want to reschedule my appointment" },
    ];
  }
  return [
    { id: "qr-book", title: "Rezervo pastrim", payload: "Dua termin për pastrim dhëmbësh" },
    { id: "qr-prices", title: "Çmimet & orari", payload: "Sa kushton pastrimi dhe cili është orari?" },
    { id: "qr-resched", title: "Ndrysho terminin", payload: "Dua ta ndryshoj terminin" },
  ];
}

export async function runDeterministicTurn(params: {
  clinic: ClinicConfig;
  snapshot: SessionSnapshot;
  userText: string;
  lang: Lang;
  tools: BookingToolExecutor;
  store: ClinicStore;
  patientPhone?: string;
}): Promise<OrchestratorOutput> {
  const { clinic, snapshot, userText, lang, tools, store, patientPhone } = params;
  const startedAt = Date.now();
  const trace: PipelineStep[] = [
    {
      stage: "received",
      label: lang === "sq" ? "WhatsApp In" : "WhatsApp In",
      detail: userText.slice(0, 48),
      ms: 14,
    },
  ];

  const upcomingDates = getUpcomingWorkingDates(clinic, new Date(), 4);
  const pending: PendingIntent | null = snapshot.session.pendingIntent;

  // 1. SAFETY FIRST: Urgent clinical symptoms or explicit human handoff
  if (URGENT_SYMPTOM_REGEX.test(userText) || HUMAN_HANDOFF_REGEX.test(userText)) {
    const urgent = URGENT_SYMPTOM_REGEX.test(userText);
    trace.push({
      stage: "intent",
      label: "AI Intent",
      detail: urgent ? "urgent_clinical_handoff" : "receptionist_handoff",
      ms: 42,
    });

    const handoff = await tools.escalateToReceptionist({
      reason: userText.slice(0, 160),
      severity: urgent ? "urgent" : "normal",
      patientName: snapshot.session.patientName ?? undefined,
      patientPhone,
    });
    await store.updateSession(snapshot.session.id, { pendingIntent: null, lang });

    trace.push({
      stage: "tool_exec",
      label: "escalate_to_receptionist",
      detail: `${handoff.severity.toUpperCase()} alert #${handoff.id.slice(-4)}`,
      ms: 95,
    });
    trace.push({
      stage: "calendar_sync",
      label: "Desk Alert Live",
      detail: lang === "sq" ? "Recepsioni u njoftua menjëherë" : "Reception desk alerted immediately",
      ms: Math.max(120, Date.now() - startedAt + 115),
    });

    const reply =
      lang === "sq"
        ? urgent
          ? `E kuptoj që keni shqetësim urgjent — nuk jap këshilla mjekësore në chat, por sapo e njoftova recepsionin e ${clinic.name} me prioritet urgjent. Një anëtar i ekipit do t'ju kontaktojë menjëherë ose mund të telefononi direkt në ${clinic.phoneDisplay}.`
          : `Sapo e kalova bisedën te recepsioni i ${clinic.name}. Një koleg do t'ju përgjigjet së shpejti, ose mund të telefononi në ${clinic.phoneDisplay}.`
        : urgent
          ? `I hear that you are experiencing urgent dental symptoms — I cannot provide medical diagnosis or advice over chat, so I have flagged ${clinic.name} reception immediately as urgent. Our team will reach out right away, or you can call ${clinic.phoneDisplay}.`
          : `I have routed your conversation to the ${clinic.name} reception desk. A team member will reply shortly, or you can call ${clinic.phoneDisplay}.`;

    return {
      reply,
      lang,
      quickReplies: [
        {
          id: "qr-after-urgent-book",
          title: lang === "sq" ? "Shiko oraret e lira" : "View open slots",
          payload: lang === "sq" ? "Dua kontrollë stomatologjike" : "Book a dental checkup",
        },
        {
          id: "qr-after-urgent-hours",
          title: lang === "sq" ? "Adresa & orari" : "Address & hours",
          payload: lang === "sq" ? "Cili është orari dhe adresa?" : "What are your hours and address?",
        },
      ],
      pipelineTrace: trace,
      engineUsed: "deterministic",
    };
  }

  // 2. CANCEL APPOINTMENT
  if (CANCEL_REGEX.test(userText)) {
    trace.push({ stage: "intent", label: "AI Intent", detail: "cancel_appointment", ms: 38 });
    const cancelled = await tools.cancelAppointment();
    await store.updateSession(snapshot.session.id, { pendingIntent: null, lang });

    trace.push({
      stage: "tool_exec",
      label: "cancel_appointment",
      detail: cancelled ? `Freed ${cancelled.dateKey} ${cancelled.timeSlot}` : "No active booking",
      ms: 88,
    });
    trace.push({
      stage: "calendar_sync",
      label: "Calendar Sync",
      detail: cancelled ? "Slot reopened on desk" : "No change needed",
      ms: 124,
    });

    const reply = cancelled
      ? lang === "sq"
        ? `Termini për ${cancelled.serviceLabel} më ${cancelled.dateKey} në ${cancelled.timeSlot} u anulua me sukses dhe orari u lirua në kalendar. Dëshironi të rezervoni një ditë tjetër?`
        : `Your ${cancelled.serviceLabel} appointment on ${cancelled.dateKey} at ${cancelled.timeSlot} has been cancelled and the slot is now open again. Would you like to book another time?`
      : lang === "sq"
        ? "Nuk gjeta ndonjë termin aktiv për ta anuluar. Dëshironi të caktoni një termin të ri?"
        : "I could not find an active appointment to cancel. Would you like to book a new visit?";

    return {
      reply,
      lang,
      quickReplies: defaultActionQuickReplies(lang),
      pipelineTrace: trace,
      engineUsed: "deterministic",
    };
  }

  // 3. FAQ: PRICES, SERVICES, HOURS, ADDRESS (unless explicitly supplying a slot/name mid-booking)
  const explicitTime = extractTimeSlot(userText);
  const explicitDate = extractDateKey(userText, upcomingDates);
  if (FAQ_REGEX.test(userText) && !explicitTime && !RESCHEDULE_REGEX.test(userText)) {
    trace.push({ stage: "intent", label: "AI Intent", detail: "clinic_faq_prices_hours", ms: 34 });
    const catalog = tools.listServices(lang);
    await store.updateSession(snapshot.session.id, { lang });

    trace.push({
      stage: "tool_exec",
      label: "list_services",
      detail: `${catalog.services.length} services + hours`,
      ms: 72,
    });
    trace.push({
      stage: "calendar_sync",
      label: "Catalog Ready",
      detail: clinic.shortName,
      ms: 98,
    });

    const lines = catalog.services
      .map((s) => `• ${s.name}: €${s.priceEur} (${s.durationMin} min)`)
      .join("\n");

    const reply =
      lang === "sq"
        ? `Shërbimet dhe çmimet shembull në ${clinic.name}:\n${lines}\n\nOrari: ${catalog.hours}\nAdresa: ${catalog.address}\n\nDëshironi të rezervoni një termin?`
        : `Sample services & pricing at ${clinic.name}:\n${lines}\n\nHours: ${catalog.hours}\nAddress: ${catalog.address}\n\nWould you like to book a slot?`;

    return {
      reply,
      lang,
      quickReplies: [
        {
          id: "qr-faq-cleaning",
          title: clinic.services[0]!.name[lang].slice(0, 20),
          payload:
            lang === "sq"
              ? `Dua termin për ${clinic.services[0]!.name.sq}`
              : `Book ${clinic.services[0]!.name.en}`,
        },
        {
          id: "qr-faq-checkup",
          title: (clinic.services[1] ?? clinic.services[0]!).name[lang].slice(0, 20),
          payload:
            lang === "sq"
              ? `Dua termin për ${(clinic.services[1] ?? clinic.services[0]!).name.sq}`
              : `Book ${(clinic.services[1] ?? clinic.services[0]!).name.en}`,
        },
      ],
      pipelineTrace: trace,
      engineUsed: "deterministic",
    };
  }

  // 4. RESCHEDULE FLOW
  if (RESCHEDULE_REGEX.test(userText) || pending?.action === "reschedule") {
    trace.push({ stage: "intent", label: "AI Intent", detail: "reschedule_appointment", ms: 41 });

    if (explicitTime) {
      const targetDate = explicitDate ?? pending?.dateKey ?? upcomingDates[0]!;
      const moved = await tools.rescheduleAppointment({
        newDateKey: targetDate,
        newTimeSlot: explicitTime,
      });

      trace.push({
        stage: "tool_exec",
        label: "reschedule_appointment",
        detail: moved.ok ? `Moved to ${targetDate} ${explicitTime}` : `Rejected (${moved.reason})`,
        ms: 94,
      });

      if (moved.ok && moved.appointment) {
        await store.updateSession(snapshot.session.id, { pendingIntent: null, lang });
        trace.push({
          stage: "calendar_sync",
          label: "Calendar Updated",
          detail: `${moved.appointment.dateKey} · ${moved.appointment.timeSlot}`,
          ms: 132,
        });

        const reply =
          lang === "sq"
            ? `Termini u zhvendos me sukses. Orari i ri për ${moved.appointment.patientName} (${moved.appointment.serviceLabel}) është ${moved.appointment.dateKey} në ${moved.appointment.timeSlot} me ${moved.appointment.doctorName}.`
            : `Your appointment has been rescheduled. New slot for ${moved.appointment.patientName} (${moved.appointment.serviceLabel}): ${moved.appointment.dateKey} at ${moved.appointment.timeSlot} with ${moved.appointment.doctorName}.`;

        return {
          reply,
          lang,
          quickReplies: defaultActionQuickReplies(lang),
          pipelineTrace: trace,
          engineUsed: "deterministic",
        };
      }

      const alternatives = moved.alternatives ?? (await tools.getAvailableSlots(targetDate, 3)).slots;
      await store.updateSession(snapshot.session.id, {
        lang,
        pendingIntent: { action: "reschedule", awaitField: "slot" },
      });
      trace.push({
        stage: "calendar_sync",
        label: "Conflict Guard",
        detail: `${explicitTime} unavailable`,
        ms: 120,
      });

      const reply =
        moved.reason === "not_found"
          ? lang === "sq"
            ? "Nuk gjeta një termin aktiv për ta ndryshuar. Dëshironi të rezervoni një termin të ri?"
            : "I could not find an active appointment to reschedule. Would you like to book a new visit?"
          : lang === "sq"
            ? `Orari ${explicitTime} më ${targetDate} është i zënë. Zgjidhni një nga këto orare të lira:`
            : `The ${explicitTime} slot on ${targetDate} is already taken. Pick one of these open times:`;

      return {
        reply,
        lang,
        quickReplies: slotsToQuickReplies(alternatives, upcomingDates, lang),
        pipelineTrace: trace,
        engineUsed: "deterministic",
      };
    }

    // Ask for the new slot
    const avail = await tools.getAvailableSlots(explicitDate, 4);
    await store.updateSession(snapshot.session.id, {
      lang,
      pendingIntent: { action: "reschedule", awaitField: "slot" },
    });
    trace.push({
      stage: "tool_exec",
      label: "get_available_slots",
      detail: `${avail.slots.length} open options`,
      ms: 82,
    });
    trace.push({
      stage: "calendar_sync",
      label: "Awaiting Slot",
      detail: "Ready to move booking",
      ms: 108,
    });

    const reply =
      lang === "sq"
        ? "Patjetër — zgjidhni një nga oraret e lira më poshtë për ta zhvendosur terminin tuaj:"
        : "Of course — choose one of these open slots to move your appointment:";

    return {
      reply,
      lang,
      quickReplies: slotsToQuickReplies(avail.slots, upcomingDates, lang),
      pipelineTrace: trace,
      engineUsed: "deterministic",
    };
  }

  // 5. BOOKING FLOW (multi-turn or one-shot)
  const matchedService = matchServiceFromText(clinic, userText);
  const inlineName = extractInlineName(userText);

  const isContinuingBooking = pending?.action === "book";
  const isNewBooking =
    Boolean(matchedService) ||
    BOOK_REGEX.test(userText) ||
    Boolean(explicitTime);

  if (isContinuingBooking || isNewBooking) {
    trace.push({ stage: "intent", label: "AI Intent", detail: "book_appointment", ms: 39 });

    const serviceId = matchedService?.id ?? pending?.serviceId ?? clinic.services[0]!.id;
    const service = tools.findService(serviceId) ?? clinic.services[0]!;
    const dateKey = explicitDate ?? pending?.dateKey ?? upcomingDates[0]!;
    const timeSlot = explicitTime ?? pending?.timeSlot;
    const resolvedName =
      inlineName ??
      (pending?.awaitField === "name" && looksLikePlainName(userText)
        ? userText.trim()
        : snapshot.session.patientName ?? undefined);

    // If user gave a timeSlot (either now or previously), verify availability before asking for name!
    if (timeSlot) {
      const slotFree = await tools.isSlotFree(dateKey, timeSlot);
      if (!slotFree) {
        const alt = await tools.getAvailableSlots(dateKey, 4);
        await store.updateSession(snapshot.session.id, {
          lang,
          pendingIntent: {
            action: "book",
            serviceId: service.id,
            dateKey,
            awaitField: "slot",
          },
        });
        trace.push({
          stage: "tool_exec",
          label: "get_available_slots",
          detail: `${dateKey} ${timeSlot} already booked`,
          ms: 88,
        });
        trace.push({
          stage: "calendar_sync",
          label: "Conflict Blocked",
          detail: `Returned ${alt.slots.length} alternatives`,
          ms: 118,
        });

        const reply =
          lang === "sq"
            ? `Orari ${timeSlot} më ${dateKey} është i zënë. Këto janë oraret e lira më të afërta për ${service.name.sq}:`
            : `The ${timeSlot} slot on ${dateKey} is already booked. Here are the nearest open times for ${service.name.en}:`;

        return {
          reply,
          lang,
          quickReplies: slotsToQuickReplies(alt.slots, upcomingDates, lang),
          pipelineTrace: trace,
          engineUsed: "deterministic",
        };
      }

      // Slot is open — if we have patient name, lock the booking now!
      if (resolvedName) {
        const booked = await tools.bookAppointment({
          serviceId: service.id,
          dateKey,
          timeSlot,
          patientName: resolvedName,
          patientPhone,
          lang,
        });

        if (booked.ok && booked.appointment) {
          await store.updateSession(snapshot.session.id, {
            lang,
            patientName: resolvedName,
            pendingIntent: null,
          });
          trace.push({
            stage: "tool_exec",
            label: "book_appointment",
            detail: `Locked ${booked.appointment.dateKey} ${booked.appointment.timeSlot}`,
            ms: 96,
          });
          trace.push({
            stage: "calendar_sync",
            label: "Calendar Locked",
            detail: `${booked.appointment.patientName} · ${booked.appointment.doctorName}`,
            ms: Math.max(135, Date.now() - startedAt + 125),
          });

          const reply =
            lang === "sq"
              ? `Termini u konfirmua për ${booked.appointment.patientName}.\n• Shërbimi: ${booked.appointment.serviceLabel} (€${service.priceEur})\n• Data & ora: ${booked.appointment.dateKey} në ${booked.appointment.timeSlot}\n• Mjeku: ${booked.appointment.doctorName}\n\nNëse keni nevojë ta ndryshoni ose anuloni, mjafton të shkruani këtu.`
              : `Appointment confirmed for ${booked.appointment.patientName}.\n• Service: ${booked.appointment.serviceLabel} (€${service.priceEur})\n• Date & time: ${booked.appointment.dateKey} at ${booked.appointment.timeSlot}\n• Doctor: ${booked.appointment.doctorName}\n\nReply anytime here if you need to reschedule or cancel.`;

          return {
            reply,
            lang,
            quickReplies: [
              {
                id: "qr-post-resched",
                title: lang === "sq" ? "Ndrysho terminin" : "Reschedule",
                payload: lang === "sq" ? "Dua ta ndryshoj terminin" : "I want to reschedule my appointment",
              },
              {
                id: "qr-post-cancel",
                title: lang === "sq" ? "Anulo terminin" : "Cancel booking",
                payload: lang === "sq" ? "Dua ta anuloj terminin tim" : "Cancel my appointment",
              },
            ],
            pipelineTrace: trace,
            engineUsed: "deterministic",
          };
        }
      }

      // Slot is free, now ask for the patient's full name
      await store.updateSession(snapshot.session.id, {
        lang,
        pendingIntent: {
          action: "book",
          serviceId: service.id,
          dateKey,
          timeSlot,
          awaitField: "name",
        },
      });
      trace.push({
        stage: "tool_exec",
        label: "slot_verified",
        detail: `${dateKey} ${timeSlot} open`,
        ms: 78,
      });
      trace.push({
        stage: "calendar_sync",
        label: "Awaiting Name",
        detail: "Holding slot check",
        ms: 102,
      });

      const reply =
        lang === "sq"
          ? `Shkëlqyeshëm — orari ${timeSlot} më ${dateKey} për ${service.name.sq} është i lirë. Si është emri dhe mbiemri juaj për ta konfirmuar?`
          : `Great — ${timeSlot} on ${dateKey} for ${service.name.en} is available. What is your full name so I can confirm it?`;

      return {
        reply,
        lang,
        quickReplies: [
          { id: "qr-name-1", title: "Lindi Sylqa", payload: "Lindi Sylqa" },
          { id: "qr-name-2", title: "Elira Krasniqi", payload: "Elira Krasniqi" },
        ],
        pipelineTrace: trace,
        engineUsed: "deterministic",
      };
    }

    // No time slot yet -> fetch available slots and offer quick replies
    const avail = await tools.getAvailableSlots(explicitDate, 4);
    await store.updateSession(snapshot.session.id, {
      lang,
      pendingIntent: {
        action: "book",
        serviceId: service.id,
        dateKey: avail.selectedDate,
        awaitField: "slot",
      },
    });
    trace.push({
      stage: "tool_exec",
      label: "get_available_slots",
      detail: `${avail.slots.length} open slots (${service.id})`,
      ms: 84,
    });
    trace.push({
      stage: "calendar_sync",
      label: "Slots Checked",
      detail: `${avail.selectedDate} live schedule`,
      ms: 110,
    });

    const slotListText = avail.slots
      .slice(0, 3)
      .map((s) => `${s.dateKey} në ${s.timeSlot}`)
      .join(", ");
    const slotListEn = avail.slots
      .slice(0, 3)
      .map((s) => `${s.dateKey} at ${s.timeSlot}`)
      .join(", ");

    const reply =
      lang === "sq"
        ? `Për ${service.name.sq} (${service.durationMin} min, €${service.priceEur}) kemi këto orare të lira: ${slotListText}. Cilin preferoni?`
        : `For ${service.name.en} (${service.durationMin} min, €${service.priceEur}), these slots are open: ${slotListEn}. Which one works best?`;

    return {
      reply,
      lang,
      quickReplies: slotsToQuickReplies(avail.slots, upcomingDates, lang),
      pipelineTrace: trace,
      engineUsed: "deterministic",
    };
  }

  // 6. GENERAL GREETING / FALLBACK
  await store.updateSession(snapshot.session.id, { lang });
  trace.push({ stage: "intent", label: "AI Intent", detail: "general_greeting", ms: 32 });
  trace.push({ stage: "tool_exec", label: "clinic_info", detail: clinic.shortName, ms: 58 });
  trace.push({ stage: "calendar_sync", label: "Ready", detail: "24/7 desk active", ms: 82 });

  const reply =
    lang === "sq"
      ? `Përshëndetje nga ${clinic.name}. Mund të rezervoni termin brenda 30 sekondash, të ndryshoni një termin ekzistues, ose të shihni çmimet dhe orarin. Çfarë dëshironi të bëni?`
      : `Hello from ${clinic.name}. You can book an appointment in 30 seconds, reschedule an existing visit, or check sample prices and hours. How can I help?`;

  return {
    reply,
    lang,
    quickReplies: defaultActionQuickReplies(lang),
    pipelineTrace: trace,
    engineUsed: "deterministic",
  };
}
