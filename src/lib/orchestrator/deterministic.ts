import {
  type ClinicConfig,
  type ClinicService,
  type Lang,
  formatMoney,
  getUpcomingWorkingDates,
} from "@/config/clinics";
import { getCountryDefaults } from "@/config/demo-schema";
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
  /(?<![\p{L}\p{N}])(dua|du|termin|termine|pastrim|dhëmb|dhemb|dhimb|ënjt|enjt|fryrj|gjak|kontroll|mbushje|zbardhim|çmim|cmim|kushto|orar|ndrysho|ndryshoj|anulo|anuloj|nesër|neser|sot|faleminderit|përshëndetje|pershendetje|emri|recepsion|urgjent|emergjenc|mjek|shërbim|sherbim|adres|konsult|këshilltar|keshilltar|agjent|porosi|menu|vizit|pronë|prone)/iu;

const ENGLISH_MARKERS =
  /(?<![\p{L}\p{N}])(book|booking|appointment|consultation|viewing|session|cleaning|checkup|filling|whitening|implant|price|prices|pricing|cost|fee|fees|package|packages|hours|open|reschedule|cancel|tomorrow|today|severe|toothache|pain|swoll|swell|bleed|urgent|emergenc|infect|abscess|hurt|receptionist|advisor|agent|human|staff|hello|hi|please|want|need|what|when|my\s+name|no\s+thanks|never\s+mind)/iu;

const URGENT_SYMPTOM_REGEX =
  /(?<![\p{L}\p{N}])(dhimb|dhemb|ënjt|enjt|fryrj|gjak|urgjent|emergjenc|absces|infeksion|qelb|temperatur|thyer|toothache|pain|swoll|swell|bleed|urgent|emergenc|abscess|infect|hurt|broken\s+tooth|knocked\s+out)/iu;

const PRIORITY_URGENT_REGEX =
  /(?<![\p{L}\p{N}])(urgjent|emergjenc|menjëherë|menjehere|urgent|asap|right\s+away|immediately|deadline|emergency)/iu;

const HUMAN_HANDOFF_REGEX =
  /(?<![\p{L}\p{N}])(recepsion|njeri|operator|këshilltar|keshilltar|agjent|staf|fol\s+me|flas\s+me|receptionist|speak\s+(?:to|with)\s+(?:a\s+|an\s+)?(?:human|person|staff|doctor|advisor|agent|team)|real\s+person)/iu;

const FAQ_REGEX =
  /(?<![\p{L}\p{N}])(çmim|cmim|kushto|sa\s+është|sa\s+eshte|orar|kur\s+jeni|adres|ku\s+gjend|shërbim|sherbim|pako|menu|price|pricing|cost|fee|fees|package|packages|how\s+much|hours|schedule|address|location|where\s+are\s+you|services|offers|menu)/iu;

const CANCEL_REGEX = /(?<![\p{L}\p{N}])(anulo|fshij|cancel)/iu;
const RESCHEDULE_REGEX =
  /(?<![\p{L}\p{N}])(ndrysho|shtyj|ndërro|nderro|reschedule|move\s+(?:my\s+)?(?:appointment|booking|consultation|viewing)|change\s+(?:my\s+)?(?:time|appointment|booking|slot))/iu;
const BOOK_REGEX =
  /(?<![\p{L}\p{N}])(rezervo|rezervim|termin|cakto|konsult|dua\s+të|dua\s+nje|dua\s+një|book|booking|schedule|appointment|consultation|viewing|visit)/iu;

const DECLINE_OR_FILLER_REGEX =
  /^(?:no|no\s+thanks|nope|never\s*mind|skip|stop|cancel|ok|okay|jo|jo\s+faleminderit|hiç|hic|asgjë|asgje|faleminderit|thanks|thank\s+you|hello|hi|hey|përshëndetje|pershendetje|tung|bye)$/iu;

const NON_NAME_WORDS_REGEX =
  /(?<![\p{L}\p{N}])(book|booking|cleaning|checkup|filling|whitening|implant|tomorrow|today|appointment|pastrim|termin|nesër|neser|sot|rezervo|kontroll|mbushje|zbardhim|thanks|never|mind|skip|cancel|hello|pershendetje)/iu;

export function detectLanguage(
  text: string,
  currentLang: Lang,
  preferredLang?: Lang,
): Lang {
  const hasSq = ALBANIAN_MARKERS.test(text) || /[ëç]/i.test(text);
  const hasEn = ENGLISH_MARKERS.test(text);
  if (hasSq && !hasEn) return "sq";
  if (hasEn && !hasSq) return "en";
  if (hasSq && hasEn) {
    return /[ëç]|(?<![\p{L}\p{N}])(dua|dhimb|dhemb|ënjt|gjak|termin|pastrim|ndrysho|anulo|orar|çmim)/iu.test(
      text,
    )
      ? "sq"
      : "en";
  }
  return preferredLang ?? currentLang;
}

export function isUrgentSymptomText(text: string): boolean {
  return URGENT_SYMPTOM_REGEX.test(text);
}

function formatSlotButtonTitle(
  dateKey: string,
  timeSlot: string,
  upcomingDates: string[],
  lang: Lang,
): string {
  const idx = upcomingDates.indexOf(dateKey);
  if (idx === 0) return `${lang === "sq" ? "Dita 1" : "Next"} · ${timeSlot}`;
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
  if (/(?<![\p{L}\p{N}])(nesër|neser|tomorrow)(?![\p{L}\p{N}])/iu.test(lower)) {
    return upcomingDates[1] ?? upcomingDates[0];
  }
  if (/(?<![\p{L}\p{N}])(sot|today)(?![\p{L}\p{N}])/iu.test(lower)) {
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
    /(?:emri\s+im\s+(?:është|eshte)|quhem|my\s+name\s+is|name\s*:)\s+([\p{L}]+(?:\s+[\p{L}]+){0,2})/iu,
  );
  const candidate = match?.[1]?.trim();
  if (!candidate) return undefined;
  if (NON_NAME_WORDS_REGEX.test(candidate) || DECLINE_OR_FILLER_REGEX.test(candidate)) {
    return undefined;
  }
  return candidate;
}

function looksLikePlainName(text: string): boolean {
  const cleaned = text.trim();
  if (cleaned.length < 2 || cleaned.length > 48) return false;
  if (/\d/.test(cleaned)) return false;
  if (
    DECLINE_OR_FILLER_REGEX.test(cleaned) ||
    NON_NAME_WORDS_REGEX.test(cleaned) ||
    FAQ_REGEX.test(cleaned) ||
    CANCEL_REGEX.test(cleaned) ||
    RESCHEDULE_REGEX.test(cleaned)
  ) {
    return false;
  }
  const words = cleaned.split(/\s+/);
  return words.length >= 1 && words.length <= 4 && /^[\p{L}'\-\s]+$/u.test(cleaned);
}

function matchServiceFromText(clinic: ClinicConfig, text: string): ClinicService | null {
  const lower = text.toLowerCase();
  let bestService: ClinicService | null = null;
  let bestLen = 0;

  for (const service of clinic.services) {
    for (const kw of service.keywords) {
      if (lower.includes(kw) && kw.length > bestLen) {
        bestLen = kw.length;
        bestService = service;
      }
    }
  }
  return bestService;
}

function defaultActionQuickReplies(clinic: ClinicConfig, lang: Lang): QuickReply[] {
  const first = clinic.services[0];
  if (clinic.sector === "dental") {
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

  const serviceName = first?.name[lang] ?? clinic.terminology.bookingNoun[lang];
  if (lang === "en") {
    return [
      {
        id: "qr-book",
        title: `Book ${serviceName}`.slice(0, 20),
        payload: `I want to book ${serviceName}`,
      },
      { id: "qr-prices", title: "Services & hours", payload: "What are your prices and working hours?" },
      { id: "qr-resched", title: "Reschedule", payload: "I want to reschedule my booking" },
    ];
  }
  return [
    {
      id: "qr-book",
      title: `Rezervo ${serviceName}`.slice(0, 20),
      payload: `Dua ${clinic.terminology.bookingNoun.sq} për ${serviceName}`,
    },
    { id: "qr-prices", title: "Çmimet & orari", payload: "Sa janë çmimet dhe cili është orari?" },
    { id: "qr-resched", title: "Ndrysho orarin", payload: "Dua ta ndryshoj terminin" },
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
      label: "WhatsApp In",
      detail: userText.slice(0, 48),
      ms: 14,
    },
  ];

  const upcomingDates = getUpcomingWorkingDates(clinic, new Date(), 4);
  const pending: PendingIntent | null = snapshot.session.pendingIntent;

  // 1. SAFETY / PRIORITY ESCALATION: Clinical urgent symptoms (clinical sectors) or priority human handoff
  const isClinical = clinic.escalationMode === "clinical-urgent";
  const clinicalUrgent = isClinical && URGENT_SYMPTOM_REGEX.test(userText);
  const priorityUrgent = !isClinical && PRIORITY_URGENT_REGEX.test(userText);
  const wantsHuman = HUMAN_HANDOFF_REGEX.test(userText);

  if (clinicalUrgent || priorityUrgent || wantsHuman) {
    const urgent = clinicalUrgent || priorityUrgent;
    trace.push({
      stage: "intent",
      label: "AI Intent",
      detail: clinicalUrgent
        ? "urgent_clinical_handoff"
        : urgent
          ? "priority_team_handoff"
          : "team_handoff",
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
      detail: lang === "sq" ? "Ekipi u njoftua menjëherë" : "Team desk alerted immediately",
      ms: Math.max(120, Date.now() - startedAt + 115),
    });

    let reply: string;
    if (clinicalUrgent) {
      reply =
        lang === "sq"
          ? `E kuptoj që keni shqetësim urgjent — nuk jap këshilla mjekësore në chat, por sapo e njoftova recepsionin e ${clinic.name} me prioritet urgjent. Një anëtar i ekipit do t'ju kontaktojë menjëherë ose mund të telefononi direkt në ${clinic.phoneDisplay}.`
          : `I hear that you are experiencing urgent dental symptoms — I cannot provide medical diagnosis or advice over chat, so I have flagged ${clinic.name} reception immediately as urgent. Our team will reach out right away, or you can call ${clinic.phoneDisplay}.`;
    } else if (urgent) {
      reply =
        lang === "sq"
          ? `Sapo e shënova kërkesën tuaj me prioritet të lartë te ekipi i ${clinic.name}. Një ${clinic.terminology.staff.sq.toLowerCase()} do t'ju kontaktojë menjëherë, ose mund të telefononi në ${clinic.phoneDisplay}.`
          : `I have flagged your request as high priority for the ${clinic.name} team. A ${clinic.terminology.staff.en.toLowerCase()} will reach out right away, or you can call ${clinic.phoneDisplay}.`;
    } else {
      reply =
        lang === "sq"
          ? `Sapo e kalova bisedën te ekipi i ${clinic.name}. Një koleg do t'ju përgjigjet së shpejti, ose mund të telefononi në ${clinic.phoneDisplay}.`
          : `I have routed your conversation to the ${clinic.name} team. A team member will reply shortly, or you can call ${clinic.phoneDisplay}.`;
    }

    const followUpService = clinic.services[1] ?? clinic.services[0]!;
    return {
      reply,
      lang,
      quickReplies: [
        {
          id: "qr-after-urgent-book",
          title: lang === "sq" ? "Shiko oraret e lira" : "View open slots",
          payload:
            lang === "sq"
              ? `Dua ${clinic.terminology.bookingNoun.sq} për ${followUpService.name.sq}`
              : `Book ${followUpService.name.en}`,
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
      quickReplies: defaultActionQuickReplies(clinic, lang),
      pipelineTrace: trace,
      engineUsed: "deterministic",
    };
  }

  // Handle polite decline while waiting for name/slot so we never book under "no thanks"
  if (pending && DECLINE_OR_FILLER_REGEX.test(userText.trim())) {
    await store.updateSession(snapshot.session.id, { pendingIntent: null, lang });
    trace.push({ stage: "intent", label: "AI Intent", detail: "booking_paused", ms: 32 });
    trace.push({ stage: "tool_exec", label: "clear_pending", detail: "No slot locked", ms: 60 });
    trace.push({ stage: "calendar_sync", label: "Standby", detail: "Calendar unchanged", ms: 85 });

    const reply =
      lang === "sq"
        ? "Në rregull, nuk u rezervua asnjë termin. Shkruani kurdo që dëshironi të caktoni ose të shihni oraret."
        : "No problem — nothing was booked. Message anytime if you would like to check open slots later.";

    return {
      reply,
      lang,
      quickReplies: defaultActionQuickReplies(clinic, lang),
      pipelineTrace: trace,
      engineUsed: "deterministic",
    };
  }

  // 3. FAQ: PRICES, SERVICES, HOURS, ADDRESS
  const explicitTime = extractTimeSlot(userText);
  const explicitDate = extractDateKey(userText, upcomingDates);
  if (FAQ_REGEX.test(userText) && !explicitTime && !RESCHEDULE_REGEX.test(userText)) {
    trace.push({ stage: "intent", label: "AI Intent", detail: "business_faq_prices_hours", ms: 34 });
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
      .map((s) => `• ${s.name}: ${s.priceFormatted} (${s.durationMin} min)`)
      .join("\n");

    const reply =
      lang === "sq"
        ? `Shërbimet dhe çmimet në ${clinic.name}:\n${lines}\n\nOrari: ${catalog.hours}\nAdresa: ${catalog.address}\n\nDëshironi të rezervoni një ${clinic.terminology.bookingNoun.sq}?`
        : `Services & pricing at ${clinic.name}:\n${lines}\n\nHours: ${catalog.hours}\nAddress: ${catalog.address}\n\nWould you like to book a ${clinic.terminology.bookingNoun.en}?`;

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
          quickReplies: defaultActionQuickReplies(clinic, lang),
          pipelineTrace: trace,
          engineUsed: "deterministic",
        };
      }

      const alternatives =
        moved.alternatives ??
        (await tools.getAvailableSlots(targetDate, 3, { nearTimeSlot: explicitTime })).slots;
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
  const isNewBooking = Boolean(matchedService) || BOOK_REGEX.test(userText) || Boolean(explicitTime);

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

    if (timeSlot) {
      const slotFree = await tools.isSlotFree(dateKey, timeSlot, service.durationMin);
      if (!slotFree) {
        const alt = await tools.getAvailableSlots(dateKey, 4, {
          durationMin: service.durationMin,
          nearTimeSlot: timeSlot,
        });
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

          const priceFormatted = formatMoney(service.price, clinic.currency, service.priceLabel, lang);
          const staffHeading = clinic.terminology.staff[lang];
          const reply =
            lang === "sq"
              ? `Termini u konfirmua për ${booked.appointment.patientName}.\n• Shërbimi: ${booked.appointment.serviceLabel} (${priceFormatted})\n• Data & ora: ${booked.appointment.dateKey} në ${booked.appointment.timeSlot}\n• ${staffHeading}: ${booked.appointment.doctorName}\n\nNëse keni nevojë ta ndryshoni ose anuloni, mjafton të shkruani këtu.`
              : `Confirmed for ${booked.appointment.patientName}.\n• Service: ${booked.appointment.serviceLabel} (${priceFormatted})\n• Date & time: ${booked.appointment.dateKey} at ${booked.appointment.timeSlot}\n• ${staffHeading}: ${booked.appointment.doctorName}\n\nReply anytime here if you need to reschedule or cancel.`;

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

        // Lost race between isSlotFree and createAppointment
        const alt =
          booked.alternatives ??
          (await tools.getAvailableSlots(dateKey, 4, {
            durationMin: service.durationMin,
            nearTimeSlot: timeSlot,
          })).slots;
        await store.updateSession(snapshot.session.id, {
          lang,
          pendingIntent: { action: "book", serviceId: service.id, dateKey, awaitField: "slot" },
        });
        const conflictReply =
          lang === "sq"
            ? `Orari ${timeSlot} më ${dateKey} sapo u zu. Zgjidhni një nga këto orare të lira:`
            : `The ${timeSlot} slot on ${dateKey} was just taken. Pick one of these open times:`;
        return {
          reply: conflictReply,
          lang,
          quickReplies: slotsToQuickReplies(alt, upcomingDates, lang),
          pipelineTrace: trace,
          engineUsed: "deterministic",
        };
      }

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

      const countryDefaults = getCountryDefaults(clinic.country);
      const suggestedNames =
        clinic.country === "XK"
          ? ["Lindi Sylqa", "Elira Krasniqi"]
          : (clinic.sampleSeed?.customers?.map((c) => c.name) ??
              countryDefaults.sampleCustomers.map((c) => c.name));

      return {
        reply,
        lang,
        quickReplies: suggestedNames.slice(0, 2).map((name, idx) => ({
          id: `qr-name-${idx + 1}`,
          title: name.slice(0, 20),
          payload: name,
        })),
        pipelineTrace: trace,
        engineUsed: "deterministic",
      };
    }

    const avail = await tools.getAvailableSlots(explicitDate, 4, {
      durationMin: service.durationMin,
    });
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
    const servicePriceFormatted = formatMoney(service.price, clinic.currency, service.priceLabel, lang);

    const reply =
      lang === "sq"
        ? `Për ${service.name.sq} (${service.durationMin} min, ${servicePriceFormatted}) kemi këto orare të lira: ${slotListText}. Cilin preferoni?`
        : `For ${service.name.en} (${service.durationMin} min, ${servicePriceFormatted}), these slots are open: ${slotListEn}. Which one works best?`;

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
  trace.push({ stage: "tool_exec", label: "business_info", detail: clinic.shortName, ms: 58 });
  trace.push({ stage: "calendar_sync", label: "Ready", detail: "24/7 desk active", ms: 82 });

  const reply =
    lang === "sq"
      ? `Përshëndetje nga ${clinic.name}. Mund të rezervoni ${clinic.terminology.bookingNoun.sq} brenda 30 sekondash, të ndryshoni një orar ekzistues, ose të shihni çmimet dhe orarin. Çfarë dëshironi të bëni?`
      : `Hello from ${clinic.name}. You can schedule a ${clinic.terminology.bookingNoun.en} in 30 seconds, reschedule an existing booking, or check services and hours. How can I help?`;

  return {
    reply,
    lang,
    quickReplies: defaultActionQuickReplies(clinic, lang),
    pipelineTrace: trace,
    engineUsed: "deterministic",
  };
}
