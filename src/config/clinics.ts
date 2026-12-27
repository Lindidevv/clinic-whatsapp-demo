export type Lang = "sq" | "en";

export interface ClinicService {
  id: string;
  durationMin: number;
  priceEur: number;
  name: Record<Lang, string>;
  summary: Record<Lang, string>;
  keywords: string[];
}

export interface ClinicConfig {
  slug: string;
  name: string;
  shortName: string;
  city: string;
  address: string;
  phoneDisplay: string;
  doctors: string[];
  defaultLang: Lang;
  workingDays: number[]; // 0 = Sun, 1 = Mon, ... 6 = Sat
  openHour: number;
  closeHour: number;
  saturdayCloseHour?: number;
  slotStepMin: number;
  services: ClinicService[];
  hoursLabel: Record<Lang, string>;
  welcomeMessage: Record<Lang, string>;
  demoDisclaimer: Record<Lang, string>;
}

export const CLINICS: Record<string, ClinicConfig> = {
  eds: {
    slug: "eds",
    name: "EDS Dental Clinic",
    shortName: "EDS Dental",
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
    hoursLabel: {
      sq: "Hënë–Premte 09:00–19:00 · Shtunë 09:00–14:00 · Diel mbyllur",
      en: "Mon–Fri 09:00–19:00 · Sat 09:00–14:00 · Sun closed",
    },
    welcomeMessage: {
      sq: "Mirësevini në EDS Dental Clinic. Jam asistenti juaj 24/7 në WhatsApp — mund të rezervoni, ndryshoni ose anuloni termin, ose të pyesni për çmimet dhe orarin. Si mund t'ju ndihmoj sot?",
      en: "Welcome to EDS Dental Clinic. I am your 24/7 WhatsApp assistant — I can book, reschedule, or cancel appointments, or share sample prices and clinic hours. How can I help today?",
    },
    demoDisclaimer: {
      sq: "Orari dhe çmimet janë shembuj demonstrues — personalizohen për klinikën tuaj brenda 15 minutash.",
      en: "Sample demo schedule & prices — customizable to your clinic in 15 minutes.",
    },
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
          "konsult",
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
  },
  "vita-smile": {
    slug: "vita-smile",
    name: "Vita Smile Dental Studio",
    shortName: "Vita Smile",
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
    hoursLabel: {
      sq: "Hënë–Premte 09:00–18:00 · Shtunë 09:00–14:00 · Diel mbyllur",
      en: "Mon–Fri 09:00–18:00 · Sat 09:00–14:00 · Sun closed",
    },
    welcomeMessage: {
      sq: "Përshëndetje nga Vita Smile Dental Studio. Mund të caktoni terminin tuaj në WhatsApp brenda pak sekondash ose të pyesni për shërbimet tona.",
      en: "Hello from Vita Smile Dental Studio. You can book your visit right here on WhatsApp in seconds or ask about our services.",
    },
    demoDisclaimer: {
      sq: "Shembull i konfigurimit për një klinikë të dytë — orari dhe çmimet përshtaten sipas klinikës.",
      en: "Second clinic preset — schedule & pricing adapt to each clinic in minutes.",
    },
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
  },
};

export function getClinicConfig(slug: string): ClinicConfig | null {
  return CLINICS[slug.trim().toLowerCase()] ?? null;
}

export function listClinics(): ClinicConfig[] {
  return Object.values(CLINICS);
}

export function formatDateKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getUpcomingWorkingDates(
  clinic: ClinicConfig,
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

export function getCandidateTimeSlots(clinic: ClinicConfig, dateKey: string): string[] {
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
