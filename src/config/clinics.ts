import { GENERATED_DEMOS } from "./demos.generated";
import {
  type DemoConfig,
  type DemoCurrency,
  type DemoScenario,
  type DemoService,
  type DemoTerminology,
  type DemoType,
  type EscalationMode,
  type Lang,
  type LocalizedText,
  formatMoney,
  normalizeDemoLeadInput,
} from "./demo-schema";

export type {
  DemoConfig,
  DemoCurrency,
  DemoScenario,
  DemoService,
  DemoTerminology,
  DemoType,
  EscalationMode,
  Lang,
  LocalizedText,
};
export { formatMoney, normalizeDemoLeadInput };

// Backward-compatible aliases for existing clinic code & tests
export type ClinicConfig = DemoConfig;
export type ClinicService = DemoService;

const BUILTIN_CLINICS: Record<string, DemoConfig> = {
  eds: normalizeDemoLeadInput({
    slug: "eds",
    demoType: "whatsapp-booking",
    sector: "dental",
    listedInSwitcher: true,
    name: "EDS Dental Clinic",
    shortName: "EDS Dental",
    country: "XK",
    city: "Prishtinë",
    address: "Rr. Bulevardi i Dëshmorëve, Prishtinë",
    phoneDisplay: "+383 49 123 456",
    doctors: ["Dr. Arbër Hoxha", "Dr. Elira Gashi"],
    defaultLang: "sq",
    workingDays: [1, 2, 3, 4, 5, 6],
    openHour: 9,
    closeHour: 19,
    saturdayCloseHour: 14,
    slotStepMin: 30,
    escalationMode: "clinical-urgent",
    hoursLabel: {
      sq: "Hënë–Premte 09:00–19:00 · Shtunë 09:00–14:00 · Diel mbyllur",
      en: "Mon–Fri 09:00–19:00 · Sat 09:00–14:00 · Sun closed",
    },
    welcomeMessage: {
      sq: "Mirësevini në EDS Dental Clinic. Jam asistenti juaj 24/7 në WhatsApp. Mund të rezervoni, ndryshoni ose anuloni termin, ose të pyesni për çmimet dhe orarin. Si mund t'ju ndihmoj sot?",
      en: "Welcome to EDS Dental Clinic. I am your 24/7 WhatsApp assistant. I can book, reschedule, or cancel appointments, or share sample prices and clinic hours. How can I help today?",
    },
    demoDisclaimer: {
      sq: "Orari dhe çmimet janë shembuj demonstrues, personalizohen për klinikën tuaj brenda 15 minutash.",
      en: "Sample demo schedule & prices, customizable to your clinic in 15 minutes.",
    },
    scenarios: [
      {
        id: "book",
        label: { sq: "Rezervo pastrim", en: "Book cleaning" },
        message: {
          sq: "Dua termin për pastrim dhëmbësh",
          en: "I want to book teeth cleaning",
        },
        tone: "emerald",
      },
      {
        id: "conflict",
        label: { sq: "Provo orar të zënë (10:00)", en: "Test busy slot (10:00)" },
        message: {
          sq: "Dua pastrim dhëmbësh më {busyDateKey} në 10:00",
          en: "I want teeth cleaning on {busyDateKey} at 10:00",
        },
        tone: "neutral",
      },
      {
        id: "prices",
        label: { sq: "Çmimet & Orari", en: "Prices & Hours" },
        message: {
          sq: "Sa është çmimi dhe cili është orari?",
          en: "What are your prices and working hours?",
        },
        tone: "neutral",
      },
      {
        id: "urgent",
        label: { sq: "Dhimbje urgjente", en: "Urgent pain alert" },
        message: {
          sq: "Kam dhimbje të fortë dhëmbi dhe ënjtje",
          en: "I have severe tooth pain and swelling",
        },
        tone: "coral",
      },
    ],
    services: [
      {
        id: "cleaning",
        durationMin: 30,
        priceEur: 35,
        name: {
          sq: "Pastrim & Polirim",
          en: "Scaling & Polishing",
        },
        summary: {
          sq: "Pastrim profesional me ultrazë, heqje gurëzash dhe polirim smalti.",
          en: "Ultrasonic plaque & tartar removal with enamel polishing.",
        },
        keywords: [
          "pastrim",
          "polirim",
          "gureza",
          "gurëza",
          "cleaning",
          "polish",
          "scaling",
          "hygiene",
          "higjiene",
        ],
      },
      {
        id: "checkup",
        durationMin: 20,
        priceEur: 15,
        name: {
          sq: "Kontrollë Stomatologjike",
          en: "Dental Checkup",
        },
        summary: {
          sq: "Ekzaminim i plotë klinik dhe plan i qartë trajtimi.",
          en: "Full clinical examination with a clear treatment plan.",
        },
        keywords: [
          "kontroll",
          "kontrollë",
          "kontrolle",
          "checkup",
          "check-up",
          "check up",
          "exam",
          "vizite",
          "vizitë",
        ],
      },
      {
        id: "filling",
        durationMin: 45,
        priceEur: 45,
        name: {
          sq: "Mbushje Estetike",
          en: "Composite Filling",
        },
        summary: {
          sq: "Restaurim kompozit me ngjyrë natyrale të dhëmbit.",
          en: "Tooth-colored composite restoration with precision finish.",
        },
        keywords: [
          "mbushje",
          "plombe",
          "plombë",
          "karies",
          "filling",
          "cavity",
          "composite",
        ],
      },
      {
        id: "whitening",
        durationMin: 60,
        priceEur: 120,
        name: {
          sq: "Zbardhim Dhëmbësh",
          en: "Teeth Whitening",
        },
        summary: {
          sq: "Zbardhim klinik në karrige me mbrojtje të mishrave të dhëmbëve.",
          en: "In-chair clinical whitening with gingival protection.",
        },
        keywords: ["zbardhim", "bardh", "whitening", "bleaching", "white"],
      },
      {
        id: "implant-consult",
        durationMin: 30,
        priceEur: 25,
        name: {
          sq: "Konsultë Implantologjike",
          en: "Implant Consultation",
        },
        summary: {
          sq: "Vlerësim 3D dhe plan i personalizuar për implante dentare.",
          en: "3D bone assessment and tailored dental implant plan.",
        },
        keywords: ["implant", "implante", "implantologji", "kuror", "crown"],
      },
    ],
  }),
  "vita-smile": normalizeDemoLeadInput({
    slug: "vita-smile",
    demoType: "whatsapp-booking",
    sector: "dental",
    listedInSwitcher: true,
    name: "Vita Smile Dental Studio",
    shortName: "Vita Smile",
    country: "XK",
    city: "Prishtinë",
    address: "Lagjja Pejton, Rr. Pashko Vasa, Prishtinë",
    phoneDisplay: "+383 44 987 654",
    doctors: ["Dr. Drenusha Kelmendi", "Dr. Besnik Berisha"],
    defaultLang: "sq",
    workingDays: [1, 2, 3, 4, 5, 6],
    openHour: 9,
    closeHour: 18,
    saturdayCloseHour: 14,
    slotStepMin: 30,
    escalationMode: "clinical-urgent",
    hoursLabel: {
      sq: "Hënë–Premte 09:00–18:00 · Shtunë 09:00–14:00 · Diel mbyllur",
      en: "Mon–Fri 09:00–18:00 · Sat 09:00–14:00 · Sun closed",
    },
    welcomeMessage: {
      sq: "Përshëndetje nga Vita Smile Dental Studio. Mund të caktoni terminin tuaj në WhatsApp brenda pak sekondash ose të pyesni për shërbimet tona.",
      en: "Hello from Vita Smile Dental Studio. You can book your visit right here on WhatsApp in seconds or ask about our services.",
    },
    demoDisclaimer: {
      sq: "Shembull i konfigurimit për një klinikë të dytë, orari dhe çmimet përshtaten sipas klinikës.",
      en: "Second clinic preset, schedule & pricing adapt to each clinic in minutes.",
    },
    scenarios: [
      {
        id: "book",
        label: { sq: "Rezervo pastrim", en: "Book cleaning" },
        message: {
          sq: "Dua termin për pastrim dhëmbësh",
          en: "I want to book teeth cleaning",
        },
        tone: "emerald",
      },
      {
        id: "conflict",
        label: { sq: "Provo orar të zënë (10:00)", en: "Test busy slot (10:00)" },
        message: {
          sq: "Dua pastrim dhëmbësh më {busyDateKey} në 10:00",
          en: "I want teeth cleaning on {busyDateKey} at 10:00",
        },
        tone: "neutral",
      },
      {
        id: "prices",
        label: { sq: "Çmimet & Orari", en: "Prices & Hours" },
        message: {
          sq: "Sa është çmimi dhe cili është orari?",
          en: "What are your prices and working hours?",
        },
        tone: "neutral",
      },
      {
        id: "urgent",
        label: { sq: "Dhimbje urgjente", en: "Urgent pain alert" },
        message: {
          sq: "Kam dhimbje të fortë dhëmbi dhe ënjtje",
          en: "I have severe tooth pain and swelling",
        },
        tone: "coral",
      },
    ],
    services: [
      {
        id: "cleaning",
        durationMin: 30,
        priceEur: 30,
        name: {
          sq: "Pastrim & AirFlow",
          en: "AirFlow Cleaning",
        },
        summary: {
          sq: "Pastrim i butë me AirFlow për njolla kafeje dhe pllakë.",
          en: "Gentle AirFlow stain and biofilm removal.",
        },
        keywords: ["pastrim", "airflow", "cleaning", "scaling", "polirim"],
      },
      {
        id: "checkup",
        durationMin: 20,
        priceEur: 15,
        name: {
          sq: "Kontrollë & Plan Estetik",
          en: "Checkup & Smile Plan",
        },
        summary: {
          sq: "Kontrollë rutinë dhe vlerësim estetik dixhital.",
          en: "Routine exam and digital smile evaluation.",
        },
        keywords: ["kontroll", "checkup", "exam", "vizit", "konsult"],
      },
      {
        id: "aligners",
        durationMin: 40,
        priceEur: 30,
        name: {
          sq: "Konsultë Ortodontike",
          en: "Orthodontic Consult",
        },
        summary: {
          sq: "Skanim për aparate transparente ose fikse.",
          en: "Assessment for clear aligners or braces.",
        },
        keywords: ["ortodon", "aparat", "aligner", "braces", "drejtim"],
      },
      {
        id: "whitening",
        durationMin: 60,
        priceEur: 110,
        name: {
          sq: "Zbardhim LED",
          en: "LED Whitening",
        },
        summary: {
          sq: "Zbardhim i sigurt klinik brenda një seance.",
          en: "Safe single-visit clinical LED whitening.",
        },
        keywords: ["zbardhim", "whitening", "led", "white"],
      },
    ],
  }),
};

export const CLINICS: Record<string, DemoConfig> = {
  ...BUILTIN_CLINICS,
  ...GENERATED_DEMOS,
};

export function getClinicConfig(slug: string): DemoConfig | null {
  return CLINICS[slug.trim().toLowerCase()] ?? null;
}

export const getDemoConfig = getClinicConfig;

export function listClinics(): DemoConfig[] {
  return Object.values(CLINICS);
}

export const listDemos = listClinics;

export function listPublicClinics(): DemoConfig[] {
  return Object.values(CLINICS).filter((c) => c.listedInSwitcher);
}

export function formatDateKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getUpcomingWorkingDates(
  clinic: DemoConfig,
  baseDate: Date = new Date(),
  count = 4,
): string[] {
  const results: string[] = [];
  const cursor = new Date(
    Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth(), baseDate.getUTCDate()),
  );

  let guard = 0;
  while (results.length < count && guard < 21) {
    const dayOfWeek = cursor.getUTCDay();
    if (clinic.workingDays.includes(dayOfWeek)) {
      results.push(formatDateKey(cursor));
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    guard += 1;
  }

  return results;
}

export function getCandidateTimeSlots(clinic: DemoConfig, dateKey: string): string[] {
  const parsed = new Date(`${dateKey}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return [];
  }

  const dayOfWeek = parsed.getUTCDay();
  if (!clinic.workingDays.includes(dayOfWeek)) {
    return [];
  }

  const effectiveCloseHour =
    dayOfWeek === 6 && clinic.saturdayCloseHour ? clinic.saturdayCloseHour : clinic.closeHour;

  const slots: string[] = [];
  const startMin = clinic.openHour * 60;
  const endMin = effectiveCloseHour * 60;

  for (let mins = startMin; mins < endMin; mins += clinic.slotStepMin) {
    const hours = String(Math.floor(mins / 60)).padStart(2, "0");
    const minutes = String(mins % 60).padStart(2, "0");
    slots.push(`${hours}:${minutes}`);
  }

  return slots;
}
