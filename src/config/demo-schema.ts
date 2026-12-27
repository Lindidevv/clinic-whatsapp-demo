import { z } from "zod";

export const LangSchema = z.enum(["sq", "en"]);
export type Lang = z.infer<typeof LangSchema>;

export const DemoTypeSchema = z.enum([
  "whatsapp-booking",
  "whatsapp-order",
  "website",
  "automation",
]);
export type DemoType = z.infer<typeof DemoTypeSchema>;

export const EscalationModeSchema = z.enum(["clinical-urgent", "priority-human"]);
export type EscalationMode = z.infer<typeof EscalationModeSchema>;

export const LocalizedTextSchema = z.object({
  sq: z.string().trim().min(1),
  en: z.string().trim().min(1),
});
export type LocalizedText = z.infer<typeof LocalizedTextSchema>;

export const FlexibleLocalizedTextSchema = z.union([
  z.string().trim().min(1),
  z
    .object({
      sq: z.string().trim().optional(),
      en: z.string().trim().optional(),
    })
    .refine((v) => Boolean(v.sq || v.en), {
      message: "At least one of sq or en text must be provided",
    }),
]);

export const DemoCurrencySchema = z.object({
  code: z.string().trim().min(3).max(4).transform((s) => s.toUpperCase()),
  symbol: z.string().trim().min(1).max(4),
});
export type DemoCurrency = z.infer<typeof DemoCurrencySchema>;

export const DemoTerminologySchema = z.object({
  customer: LocalizedTextSchema,
  staff: LocalizedTextSchema,
  deskTitle: LocalizedTextSchema,
  bookingNoun: LocalizedTextSchema,
});
export type DemoTerminology = z.infer<typeof DemoTerminologySchema>;

export const DemoScenarioSchema = z.object({
  id: z.string().trim().min(1).max(48),
  label: LocalizedTextSchema,
  message: LocalizedTextSchema,
  tone: z.enum(["emerald", "neutral", "coral"]).default("neutral"),
});
export type DemoScenario = z.infer<typeof DemoScenarioSchema>;

export const DemoServiceSchema = z.object({
  id: z.string().trim().min(1).max(64),
  durationMin: z.number().int().min(5).max(480),
  price: z.number().min(0),
  priceEur: z.number().min(0),
  priceLabel: LocalizedTextSchema.optional(),
  category: z.string().trim().min(1).max(64).optional(),
  name: LocalizedTextSchema,
  summary: LocalizedTextSchema,
  keywords: z.array(z.string().trim().min(1)).min(1),
});
export type DemoService = z.infer<typeof DemoServiceSchema>;

export const DemoSeedCustomerSchema = z.object({
  name: z.string().trim().min(1).max(80),
  phone: z.string().trim().min(3).max(40),
});
export type DemoSeedCustomer = z.infer<typeof DemoSeedCustomerSchema>;

export const DemoSeedOrderSchema = z.object({
  customerName: z.string().trim().min(1).max(80),
  customerPhone: z.string().trim().min(3).max(40).optional(),
  channel: z.enum(["pickup", "delivery"]),
  etaMin: z.number().int().min(5).max(180),
  status: z.enum(["new", "preparing", "ready"]),
  items: z
    .array(
      z.object({
        serviceId: z.string().trim().min(1),
        qty: z.number().int().min(1).max(50),
      }),
    )
    .min(1),
});
export type DemoSeedOrder = z.infer<typeof DemoSeedOrderSchema>;

export const DemoSeedAutomationItemSchema = z.object({
  clientName: z.string().trim().min(1).max(80),
  clientContact: z.string().trim().min(3).max(80).optional(),
  topic: z.string().trim().min(1).max(120),
  stage: z.enum(["new", "collecting", "ready"]),
  collectedDocs: z.array(z.string().trim().min(1)),
  missingDocs: z.array(z.string().trim().min(1)),
  priority: z.enum(["urgent", "normal"]).default("normal"),
});
export type DemoSeedAutomationItem = z.infer<typeof DemoSeedAutomationItemSchema>;

export const DemoSampleSeedSchema = z.object({
  customers: z.array(DemoSeedCustomerSchema).optional(),
  orders: z.array(DemoSeedOrderSchema).optional(),
  automationItems: z.array(DemoSeedAutomationItemSchema).optional(),
});
export type DemoSampleSeed = z.infer<typeof DemoSampleSeedSchema>;

export const DemoConfigSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case"),
  demoType: DemoTypeSchema,
  sector: z.string().trim().min(1).max(64),
  listedInSwitcher: z.boolean(),
  name: z.string().trim().min(1).max(120),
  shortName: z.string().trim().min(1).max(48),
  country: z.string().trim().min(2).max(4),
  city: z.string().trim().min(1).max(80),
  address: z.string().trim().min(1).max(160),
  phoneDisplay: z.string().trim().min(3).max(40),
  whatsappNumber: z.string().trim().min(3).max(40).optional(),
  email: z.string().trim().email().optional(),
  website: z.string().trim().url().optional(),
  ctaUrl: z.string().trim().url().optional(),
  currency: DemoCurrencySchema,
  staff: z.array(z.string().trim().min(1)).min(1),
  doctors: z.array(z.string().trim().min(1)).min(1),
  defaultLang: LangSchema,
  workingDays: z.array(z.number().int().min(0).max(6)).min(1),
  openHour: z.number().int().min(0).max(23),
  closeHour: z.number().int().min(1).max(24),
  saturdayCloseHour: z.number().int().min(1).max(24).optional(),
  slotStepMin: z.number().int().min(10).max(120),
  escalationMode: EscalationModeSchema,
  terminology: DemoTerminologySchema,
  services: z.array(DemoServiceSchema).min(1),
  scenarios: z.array(DemoScenarioSchema).min(1).max(6),
  hoursLabel: LocalizedTextSchema,
  welcomeMessage: LocalizedTextSchema,
  demoDisclaimer: LocalizedTextSchema,
  about: LocalizedTextSchema.optional(),
  highlights: z.array(LocalizedTextSchema).optional(),
  sampleSeed: DemoSampleSeedSchema.optional(),
});

export type DemoConfig = z.infer<typeof DemoConfigSchema>;

const RawServiceInputSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  durationMin: z.number().int().min(5).max(480).optional(),
  price: z.number().min(0).optional(),
  priceEur: z.number().min(0).optional(),
  priceLabel: FlexibleLocalizedTextSchema.optional(),
  category: z.string().trim().min(1).max(64).optional(),
  name: FlexibleLocalizedTextSchema,
  summary: FlexibleLocalizedTextSchema.optional(),
  keywords: z.array(z.string().trim().min(1)).optional(),
});

const RawScenarioInputSchema = z.object({
  id: z.string().trim().min(1).max(48),
  label: FlexibleLocalizedTextSchema,
  message: FlexibleLocalizedTextSchema,
  tone: z.enum(["emerald", "neutral", "coral"]).optional(),
});

const RawTerminologyInputSchema = z.object({
  customer: FlexibleLocalizedTextSchema.optional(),
  staff: FlexibleLocalizedTextSchema.optional(),
  deskTitle: FlexibleLocalizedTextSchema.optional(),
  bookingNoun: FlexibleLocalizedTextSchema.optional(),
});

export const DemoLeadInputSchema = z
  .object({
    slug: z.string().trim().min(1).max(80).optional(),
    demoType: DemoTypeSchema.optional(),
    sector: z.string().trim().min(1).max(64).optional(),
    listedInSwitcher: z.boolean().optional(),
    name: z.string().trim().min(1).max(120),
    shortName: z.string().trim().min(1).max(48).optional(),
    country: z.string().trim().min(2).max(40).optional(),
    city: z.string().trim().min(1).max(80),
    address: z.string().trim().min(1).max(160).optional(),
    phoneDisplay: z.string().trim().min(3).max(40),
    whatsappNumber: z.string().trim().min(3).max(40).optional(),
    email: z.string().trim().email().optional(),
    website: z.string().trim().url().optional(),
    ctaUrl: z.string().trim().url().optional(),
    currency: DemoCurrencySchema.optional(),
    staff: z.array(z.string().trim().min(1)).optional(),
    doctors: z.array(z.string().trim().min(1)).optional(),
    defaultLang: LangSchema.optional(),
    workingDays: z.array(z.number().int().min(0).max(6)).optional(),
    openHour: z.number().int().min(0).max(23).optional(),
    closeHour: z.number().int().min(1).max(24).optional(),
    saturdayCloseHour: z.number().int().min(1).max(24).optional(),
    slotStepMin: z.number().int().min(10).max(120).optional(),
    escalationMode: EscalationModeSchema.optional(),
    terminology: RawTerminologyInputSchema.optional(),
    services: z.array(RawServiceInputSchema).optional(),
    offers: z.array(RawServiceInputSchema).optional(),
    scenarios: z.array(RawScenarioInputSchema).optional(),
    hoursLabel: FlexibleLocalizedTextSchema.optional(),
    welcomeMessage: FlexibleLocalizedTextSchema.optional(),
    demoDisclaimer: FlexibleLocalizedTextSchema.optional(),
    about: FlexibleLocalizedTextSchema.optional(),
    highlights: z.array(FlexibleLocalizedTextSchema).optional(),
    sampleSeed: DemoSampleSeedSchema.optional(),
  })
  .refine((data) => (data.services?.length ?? 0) > 0 || (data.offers?.length ?? 0) > 0, {
    message: "At least one service or offer is required",
    path: ["services"],
  });

export type DemoLeadInput = z.input<typeof DemoLeadInputSchema>;

export function slugify(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function normalizeCountryCode(raw?: string): string {
  const cleaned = (raw ?? "XK").trim().toUpperCase();
  if (cleaned === "KS" || cleaned === "KOSOVO" || cleaned === "KOSOVA") return "XK";
  if (cleaned === "USA" || cleaned === "UNITED STATES" || cleaned === "US") return "US";
  if (cleaned === "UK" || cleaned === "UNITED KINGDOM" || cleaned === "GREAT BRITAIN" || cleaned === "GB") {
    return "GB";
  }
  if (cleaned === "ALBANIA" || cleaned === "SHQIPERI" || cleaned === "AL") return "AL";
  if (cleaned === "GERMANY" || cleaned === "DE") return "DE";
  if (cleaned === "SWITZERLAND" || cleaned === "CH") return "CH";
  return cleaned.slice(0, 2);
}

export function getCountryDefaults(countryCode: string): {
  currency: DemoCurrency;
  defaultLang: Lang;
  defaultPhonePrefix: string;
  sampleCustomers: DemoSeedCustomer[];
} {
  switch (countryCode) {
    case "US":
      return {
        currency: { code: "USD", symbol: "$" },
        defaultLang: "en",
        defaultPhonePrefix: "+1 (646) 555-0192",
        sampleCustomers: [
          { name: "Driton Berisha", phone: "+1 (718) 555-0148" },
          { name: "Sarah Mitchell", phone: "+1 (917) 555-0183" },
        ],
      };
    case "GB":
      return {
        currency: { code: "GBP", symbol: "£" },
        defaultLang: "en",
        defaultPhonePrefix: "+44 20 7946 0821",
        sampleCustomers: [
          { name: "Luan Krasniqi", phone: "+44 7700 900412" },
          { name: "Hannah Patel", phone: "+44 7700 900738" },
        ],
      };
    case "CH":
      return {
        currency: { code: "CHF", symbol: "CHF " },
        defaultLang: "sq",
        defaultPhonePrefix: "+41 44 555 01 90",
        sampleCustomers: [
          { name: "Blerim Gashi", phone: "+41 79 555 01 42" },
          { name: "Nina Keller", phone: "+41 78 555 01 77" },
        ],
      };
    default:
      return {
        currency: { code: "EUR", symbol: "€" },
        defaultLang: "sq",
        defaultPhonePrefix: "+383 49 555 019",
        sampleCustomers: [
          { name: "Arben Krasniqi", phone: "+383 49 310 204" },
          { name: "Fjolla Berisha", phone: "+383 44 512 889" },
        ],
      };
  }
}

export function isClinicalSector(sector: string): boolean {
  return /(dental|dentist|stomatolog|clinic|klinik|medical|doctor|mjek|aesthetic|estetik|dermat|physio|health)/i.test(
    sector,
  );
}

export function getSectorTerminology(sector: string, demoType: DemoType): DemoTerminology {
  const s = sector.toLowerCase();

  if (demoType === "whatsapp-order" || /(restaurant|restorant|bakery|furr|cafe|kafe|pizza|grill|food|shop|store|butik)/i.test(s)) {
    return {
      customer: { sq: "Klient", en: "Guest" },
      staff: { sq: "Ekipi", en: "Kitchen & Desk" },
      deskTitle: { sq: "Bordi Live i Porosive", en: "Live Order Board" },
      bookingNoun: { sq: "porosi", en: "order" },
    };
  }

  if (demoType === "automation" || /(account|kontabil|tax|tatim|legal|law|avokat|finance|audit|b2b)/i.test(s)) {
    return {
      customer: { sq: "Klient", en: "Client" },
      staff: { sq: "Këshilltar", en: "Advisor" },
      deskTitle: { sq: "Paneli Live i Klientëve", en: "Live Client Desk" },
      bookingNoun: { sq: "konsultë", en: "consultation" },
    };
  }

  if (/(real[- ]?estate|patundshm|property|broker|imobil)/i.test(s)) {
    return {
      customer: { sq: "Klient", en: "Client" },
      staff: { sq: "Agjent", en: "Agent" },
      deskTitle: { sq: "Kalendari i Vizitave", en: "Live Viewing Desk" },
      bookingNoun: { sq: "vizitë prone", en: "viewing" },
    };
  }

  if (/(salon|barber|beauty|hair|spa|nail|estetik|aesthetic)/i.test(s)) {
    return {
      customer: { sq: "Klient", en: "Client" },
      staff: { sq: "Specialist", en: "Specialist" },
      deskTitle: { sq: "Recepsioni Live", en: "Live Studio Desk" },
      bookingNoun: { sq: "termin", en: "session" },
    };
  }

  if (isClinicalSector(s)) {
    return {
      customer: { sq: "Pacient", en: "Patient" },
      staff: { sq: "Mjeku", en: "Doctor" },
      deskTitle: { sq: "Recepsioni Live", en: "Live Reception Desk" },
      bookingNoun: { sq: "termin", en: "appointment" },
    };
  }

  return {
    customer: { sq: "Klient", en: "Client" },
    staff: { sq: "Specialist", en: "Team Member" },
    deskTitle: { sq: "Kalendari Live", en: "Live Booking Desk" },
    bookingNoun: { sq: "termin", en: "booking" },
  };
}

function toLocalized(
  raw: z.infer<typeof FlexibleLocalizedTextSchema> | undefined,
  fallback: LocalizedText,
): LocalizedText {
  if (!raw) return fallback;
  if (typeof raw === "string") {
    return { sq: raw, en: raw };
  }
  const sq = raw.sq?.trim() || raw.en?.trim() || fallback.sq;
  const en = raw.en?.trim() || raw.sq?.trim() || fallback.en;
  return { sq, en };
}

function deriveKeywords(name: LocalizedText, id: string, category?: string): string[] {
  const tokens = new Set<string>();
  const raw = `${id} ${name.sq} ${name.en} ${category ?? ""}`
    .toLowerCase()
    .split(/[^a-z0-9ëç]+/i)
    .filter((t) => t.length >= 3);
  for (const t of raw) {
    tokens.add(t);
    const ascii = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (ascii.length >= 3) tokens.add(ascii);
  }
  if (tokens.size === 0) {
    tokens.add(id.toLowerCase());
  }
  return Array.from(tokens).slice(0, 14);
}

function buildDefaultHoursLabel(
  workingDays: number[],
  openHour: number,
  closeHour: number,
  saturdayCloseHour?: number,
): LocalizedText {
  const openStr = `${String(openHour).padStart(2, "0")}:00`;
  const closeStr = `${String(closeHour).padStart(2, "0")}:00`;
  const hasSat = workingDays.includes(6);
  const hasSun = workingDays.includes(0);
  const satClose = `${String(saturdayCloseHour ?? closeHour).padStart(2, "0")}:00`;

  const sqParts = [`Hënë–Premte ${openStr}–${closeStr}`];
  const enParts = [`Mon–Fri ${openStr}–${closeStr}`];

  if (hasSat) {
    sqParts.push(`Shtunë ${openStr}–${satClose}`);
    enParts.push(`Sat ${openStr}–${satClose}`);
  }
  if (hasSun) {
    sqParts.push(`Diel ${openStr}–${satClose}`);
    enParts.push(`Sun ${openStr}–${satClose}`);
  } else {
    sqParts.push(hasSat ? "Diel mbyllur" : "Shtunë–Diel mbyllur");
    enParts.push(hasSat ? "Sun closed" : "Sat–Sun closed");
  }

  return { sq: sqParts.join(" · "), en: enParts.join(" · ") };
}

export function buildDefaultScenarios(params: {
  demoType: DemoType;
  escalationMode: EscalationMode;
  primaryService: DemoService;
  secondaryService?: DemoService;
  terminology: DemoTerminology;
}): DemoScenario[] {
  const { demoType, escalationMode, primaryService, secondaryService, terminology } = params;
  const second = secondaryService ?? primaryService;

  if (demoType === "whatsapp-order") {
    return [
      {
        id: "order-primary",
        label: {
          sq: `Porosit ${primaryService.name.sq}`.slice(0, 26),
          en: `Order ${primaryService.name.en}`.slice(0, 26),
        },
        message: {
          sq: `Dua të porosis 2x ${primaryService.name.sq} për marrje`,
          en: `I'd like to order 2x ${primaryService.name.en} for pickup`,
        },
        tone: "emerald",
      },
      {
        id: "order-combo",
        label: {
          sq: `Dërgesë · ${second.name.sq}`.slice(0, 26),
          en: `Delivery · ${second.name.en}`.slice(0, 26),
        },
        message: {
          sq: `Dua 1x ${primaryService.name.sq} dhe 1x ${second.name.sq} me dërgesë`,
          en: `Order 1x ${primaryService.name.en} and 1x ${second.name.en} for delivery`,
        },
        tone: "neutral",
      },
      {
        id: "menu-prices",
        label: { sq: "Menuja & Orari", en: "Menu & Hours" },
        message: {
          sq: "Cilat janë çmimet e menusë dhe orari?",
          en: "What are your menu prices and opening hours?",
        },
        tone: "neutral",
      },
      {
        id: "human",
        label: { sq: "Porosi e madhe / Ekipi", en: "Catering / Staff" },
        message: {
          sq: "Dua të flas me stafin për një porosi urgjente",
          en: "I need to speak with staff about an urgent group order",
        },
        tone: "coral",
      },
    ];
  }

  if (demoType === "automation") {
    return [
      {
        id: "intake-new",
        label: {
          sq: `Kërkesë: ${primaryService.name.sq}`.slice(0, 26),
          en: `Intake: ${primaryService.name.en}`.slice(0, 26),
        },
        message: {
          sq: `Dua të filloj ${primaryService.name.sq} dhe të dërgoj dokumentet`,
          en: `I want to start ${primaryService.name.en} and submit my documents`,
        },
        tone: "emerald",
      },
      {
        id: "doc-upload",
        label: { sq: "Dërgo dokumentet e munguara", en: "Submit missing docs" },
        message: {
          sq: "Po dërgoj faturat e tremujorit dhe pasqyrën bankare",
          en: "Sending the quarterly statements and bank export now",
        },
        tone: "neutral",
      },
      {
        id: "pricing-faq",
        label: { sq: "Pakot & Orari", en: "Packages & Hours" },
        message: {
          sq: "Cilat janë shërbimet, çmimet dhe orari juaj?",
          en: "What are your services, fees, and office hours?",
        },
        tone: "neutral",
      },
      {
        id: "urgent-deadline",
        label: { sq: "Afat urgjent / Këshilltar", en: "Urgent deadline" },
        message: {
          sq: "Kam një afat urgjent këtë javë dhe dua të flas me këshilltar",
          en: "I have an urgent filing deadline this week and need an advisor",
        },
        tone: "coral",
      },
    ];
  }

  const isClinical = escalationMode === "clinical-urgent";
  return [
    {
      id: "book",
      label: {
        sq: `Rezervo ${primaryService.name.sq}`.slice(0, 26),
        en: `Book ${primaryService.name.en}`.slice(0, 26),
      },
      message: {
        sq: `Dua ${terminology.bookingNoun.sq} për ${primaryService.name.sq}`,
        en: `I want to book ${primaryService.name.en}`,
      },
      tone: "emerald",
    },
    {
      id: "conflict",
      label: { sq: "Provo orar të zënë (10:00)", en: "Test busy slot (10:00)" },
      message: {
        sq: `Dua ${primaryService.name.sq} në 10:00`,
        en: `I want ${primaryService.name.en} at 10:00`,
      },
      tone: "neutral",
    },
    {
      id: "prices",
      label: { sq: "Çmimet & Orari", en: "Prices & Hours" },
      message: {
        sq: "Sa janë çmimet dhe cili është orari?",
        en: "What are your prices and working hours?",
      },
      tone: "neutral",
    },
    isClinical
      ? {
          id: "urgent",
          label: { sq: "Dhimbje urgjente", en: "Urgent pain alert" },
          message: {
            sq: "Kam dhimbje të fortë dhëmbi dhe ënjtje",
            en: "I have severe tooth pain and swelling",
          },
          tone: "coral",
        }
      : {
          id: "urgent",
          label: {
            sq: `Kontakto ${terminology.staff.sq}`,
            en: `Priority ${terminology.staff.en}`,
          },
          message: {
            sq: `Dua të flas urgjentisht me ${terminology.staff.sq.toLowerCase()}`,
            en: `I need to speak with a ${terminology.staff.en.toLowerCase()} right away`,
          },
          tone: "coral",
        },
  ];
}

export function formatMoney(
  amount: number,
  currency: DemoCurrency,
  priceLabel?: LocalizedText,
  lang: Lang = "en",
): string {
  if (priceLabel) {
    return priceLabel[lang];
  }
  const formatted = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
  return `${currency.symbol}${formatted}`;
}

export function normalizeDemoLeadInput(rawInput: DemoLeadInput): DemoConfig {
  const parsed = DemoLeadInputSchema.parse(rawInput);

  const country = normalizeCountryCode(parsed.country);
  const countryDefaults = getCountryDefaults(country);
  const sector = parsed.sector?.trim().toLowerCase() || "services";
  const demoType: DemoType = parsed.demoType ?? "whatsapp-booking";
  const defaultLang: Lang = parsed.defaultLang ?? countryDefaults.defaultLang;
  const currency: DemoCurrency = parsed.currency ?? countryDefaults.currency;
  const escalationMode: EscalationMode =
    parsed.escalationMode ?? (isClinicalSector(sector) ? "clinical-urgent" : "priority-human");

  const slug = slugify(parsed.slug ?? `${parsed.name}-${parsed.city}`);
  const shortName =
    parsed.shortName?.trim() ||
    parsed.name
      .split(/\s+/)
      .slice(0, 2)
      .join(" ")
      .slice(0, 32);

  const defaultTerm = getSectorTerminology(sector, demoType);
  const terminology: DemoTerminology = {
    customer: toLocalized(parsed.terminology?.customer, defaultTerm.customer),
    staff: toLocalized(parsed.terminology?.staff, defaultTerm.staff),
    deskTitle: toLocalized(parsed.terminology?.deskTitle, defaultTerm.deskTitle),
    bookingNoun: toLocalized(parsed.terminology?.bookingNoun, defaultTerm.bookingNoun),
  };

  const staffList =
    parsed.staff && parsed.staff.length > 0
      ? parsed.staff
      : parsed.doctors && parsed.doctors.length > 0
        ? parsed.doctors
        : [`${shortName} Team`];

  const workingDays = parsed.workingDays && parsed.workingDays.length > 0
    ? parsed.workingDays
    : [1, 2, 3, 4, 5];
  const openHour = parsed.openHour ?? 9;
  const closeHour = parsed.closeHour ?? 18;
  const slotStepMin = parsed.slotStepMin ?? 30;

  const rawItems = (parsed.services && parsed.services.length > 0 ? parsed.services : parsed.offers) ?? [];
  const seenIds = new Set<string>();
  const services: DemoService[] = rawItems.map((item, idx) => {
    const fallbackName = `Service ${idx + 1}`;
    const name = toLocalized(item.name, { sq: fallbackName, en: fallbackName });
    const baseId = slugify(item.id ?? name.en) || `service-${idx + 1}`;
    let id = baseId;
    let suffix = 2;
    while (seenIds.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    seenIds.add(id);

    const price = item.price ?? item.priceEur ?? 0;
    const summary = toLocalized(item.summary, {
      sq: `${name.sq} — shërbim profesional nga ${shortName}.`,
      en: `${name.en} — tailored service by ${shortName}.`,
    });
    const priceLabel = item.priceLabel
      ? toLocalized(item.priceLabel, { sq: `${currency.symbol}${price}`, en: `${currency.symbol}${price}` })
      : undefined;
    const keywords =
      item.keywords && item.keywords.length > 0
        ? item.keywords.map((k) => k.toLowerCase())
        : deriveKeywords(name, id, item.category);

    return {
      id,
      durationMin: item.durationMin ?? 30,
      price,
      priceEur: price,
      ...(priceLabel ? { priceLabel } : {}),
      ...(item.category ? { category: item.category } : {}),
      name,
      summary,
      keywords,
    };
  });

  const hoursLabel = toLocalized(
    parsed.hoursLabel,
    buildDefaultHoursLabel(workingDays, openHour, closeHour, parsed.saturdayCloseHour),
  );

  const welcomeMessage = toLocalized(parsed.welcomeMessage, {
    sq: `Mirësevini në ${parsed.name}. Jam asistenti juaj 24/7 në WhatsApp — mund të rezervoni ${terminology.bookingNoun.sq}, të shihni çmimet dhe orarin, ose të lidheni me ekipin tonë. Si mund t'ju ndihmoj sot?`,
    en: `Welcome to ${parsed.name}. I am your 24/7 WhatsApp assistant — I can schedule a ${terminology.bookingNoun.en}, share services and hours, or connect you with our team. How can I help today?`,
  });

  const demoDisclaimer = toLocalized(parsed.demoDisclaimer, {
    sq: `Demo e personalizuar për ${parsed.name} (${parsed.city}) — përshtatet plotësisht me numrin dhe orarin tuaj brenda 15 minutash.`,
    en: `Personalized demo built for ${parsed.name} (${parsed.city}) — adapts to your real WhatsApp number and live schedule in 15 minutes.`,
  });

  const scenarios: DemoScenario[] =
    parsed.scenarios && parsed.scenarios.length > 0
      ? parsed.scenarios.map((s) => ({
          id: s.id,
          label: toLocalized(s.label, { sq: s.id, en: s.id }),
          message: toLocalized(s.message, { sq: s.id, en: s.id }),
          tone: s.tone ?? "neutral",
        }))
      : buildDefaultScenarios({
          demoType,
          escalationMode,
          primaryService: services[0]!,
          secondaryService: services[1],
          terminology,
        });

  const normalized: DemoConfig = {
    slug,
    demoType,
    sector,
    listedInSwitcher: parsed.listedInSwitcher ?? false,
    name: parsed.name,
    shortName,
    country,
    city: parsed.city,
    address: parsed.address?.trim() || `${parsed.city}, ${country}`,
    phoneDisplay: parsed.phoneDisplay,
    ...(parsed.whatsappNumber ? { whatsappNumber: parsed.whatsappNumber } : {}),
    ...(parsed.email ? { email: parsed.email } : {}),
    ...(parsed.website ? { website: parsed.website } : {}),
    ...(parsed.ctaUrl ? { ctaUrl: parsed.ctaUrl } : {}),
    currency,
    staff: staffList,
    doctors: staffList,
    defaultLang,
    workingDays,
    openHour,
    closeHour,
    ...(parsed.saturdayCloseHour !== undefined
      ? { saturdayCloseHour: parsed.saturdayCloseHour }
      : {}),
    slotStepMin,
    escalationMode,
    terminology,
    services,
    scenarios,
    hoursLabel,
    welcomeMessage,
    demoDisclaimer,
    ...(parsed.about
      ? {
          about: toLocalized(parsed.about, {
            sq: `${parsed.name} në ${parsed.city}.`,
            en: `${parsed.name} in ${parsed.city}.`,
          }),
        }
      : {}),
    ...(parsed.highlights && parsed.highlights.length > 0
      ? {
          highlights: parsed.highlights.map((h) => toLocalized(h, { sq: "", en: "" })),
        }
      : {}),
    sampleSeed: {
      customers: parsed.sampleSeed?.customers ?? countryDefaults.sampleCustomers,
      ...(parsed.sampleSeed?.orders ? { orders: parsed.sampleSeed.orders } : {}),
      ...(parsed.sampleSeed?.automationItems
        ? { automationItems: parsed.sampleSeed.automationItems }
        : {}),
    },
  };

  return DemoConfigSchema.parse(normalized);
}
