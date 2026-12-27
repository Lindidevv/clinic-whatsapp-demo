import {
  type ClinicConfig,
  type Lang,
  getClinicConfig,
  getUpcomingWorkingDates,
} from "@/config/clinics";
import { getCountryDefaults } from "@/config/demo-schema";
import type { QuickReply } from "./types";

export function getWelcomeQuickReplies(lang: Lang, clinic?: ClinicConfig): QuickReply[] {
  const firstService = clinic?.services[0];
  const isClinical = !clinic || clinic.escalationMode === "clinical-urgent";

  if (!clinic || clinic.sector === "dental") {
    if (lang === "en") {
      return [
        { id: "qr-book-cleaning", title: "Book cleaning", payload: "I want to book teeth cleaning" },
        { id: "qr-prices", title: "Prices & hours", payload: "What are your prices and working hours?" },
        { id: "qr-urgent", title: "Urgent pain", payload: "I have severe tooth pain and swelling" },
      ];
    }
    return [
      { id: "qr-book-cleaning", title: "Rezervo pastrim", payload: "Dua termin për pastrim dhëmbësh" },
      { id: "qr-prices", title: "Çmimet & orari", payload: "Sa kushton pastrimi dhe cili është orari?" },
      { id: "qr-urgent", title: "Dhimbje urgjente", payload: "Kam dhimbje të fortë dhëmbi dhe ënjtje" },
    ];
  }

  const primaryName = firstService?.name[lang] ?? clinic.terminology.bookingNoun[lang];
  const staffLabel = clinic.terminology.staff[lang];

  if (lang === "en") {
    return [
      {
        id: "qr-book-primary",
        title: `Book ${primaryName}`.slice(0, 20),
        payload: `I want to book ${primaryName}`,
      },
      {
        id: "qr-prices",
        title: "Services & hours",
        payload: "What are your prices and working hours?",
      },
      {
        id: "qr-urgent",
        title: isClinical ? "Urgent help" : `Speak to ${staffLabel}`.slice(0, 20),
        payload: isClinical
          ? "I have an urgent symptom and need immediate help"
          : `I need to speak with a ${staffLabel.toLowerCase()} right away`,
      },
    ];
  }

  return [
    {
      id: "qr-book-primary",
      title: `Rezervo ${primaryName}`.slice(0, 20),
      payload: `Dua ${clinic.terminology.bookingNoun.sq} për ${primaryName}`,
    },
    {
      id: "qr-prices",
      title: "Çmimet & orari",
      payload: "Sa janë çmimet dhe cili është orari?",
    },
    {
      id: "qr-urgent",
      title: isClinical ? "Rast urgjent" : `Fol me ${staffLabel}`.slice(0, 20),
      payload: isClinical
        ? "Kam një shqetësim urgjent dhe kam nevojë për ndihmë"
        : `Dua të flas urgjentisht me ${staffLabel.toLowerCase()}`,
    },
  ];
}

export interface SeedAppointmentSpec {
  patientName: string;
  patientPhone: string;
  serviceId: string;
  serviceLabel: string;
  doctorName: string;
  dateKey: string;
  timeSlot: string;
  durationMin: number;
  notes: string;
}

export function buildSeedData(
  clinicSlug: string,
  lang: Lang,
  baseDate: Date = new Date(),
  clinicOverride?: ClinicConfig,
): {
  clinic: ClinicConfig;
  welcomeText: string;
  welcomeQuickReplies: QuickReply[];
  appointments: SeedAppointmentSpec[];
} {
  const clinic = clinicOverride ?? getClinicConfig(clinicSlug);
  if (!clinic) {
    throw new Error(`Unknown clinic slug: ${clinicSlug}`);
  }

  const upcomingDates = getUpcomingWorkingDates(clinic, baseDate, 4);
  const firstDay = upcomingDates[0] ?? "2026-12-28";
  const secondDay = upcomingDates[1] ?? firstDay;

  const firstService = clinic.services[0]!;
  const secondService = clinic.services[1] ?? firstService;
  const staffList = clinic.staff.length > 0 ? clinic.staff : clinic.doctors;
  const staffOne = staffList[0] ?? `${clinic.shortName} Team`;
  const staffTwo = staffList[1] ?? staffOne;

  const countryDefaults = getCountryDefaults(clinic.country);
  const seedCustomers =
    clinic.sampleSeed?.customers && clinic.sampleSeed.customers.length > 0
      ? clinic.sampleSeed.customers
      : countryDefaults.sampleCustomers;
  const customerOne = seedCustomers[0] ?? countryDefaults.sampleCustomers[0]!;
  const customerTwo = seedCustomers[1] ?? countryDefaults.sampleCustomers[1] ?? customerOne;

  const firstSlot = clinic.openHour <= 10 && clinic.closeHour > 10 ? "10:00" : `${String(clinic.openHour).padStart(2, "0")}:00`;
  const secondSlot = clinic.openHour <= 11 && clinic.closeHour > 11 ? "11:00" : `${String(Math.min(clinic.openHour + 1, clinic.closeHour - 1)).padStart(2, "0")}:00`;

  return {
    clinic,
    welcomeText: clinic.welcomeMessage[lang],
    welcomeQuickReplies: getWelcomeQuickReplies(lang, clinic),
    appointments: [
      {
        patientName: customerOne.name,
        patientPhone: customerOne.phone,
        serviceId: firstService.id,
        serviceLabel: firstService.name[lang],
        doctorName: staffOne,
        dateKey: firstDay,
        timeSlot: firstSlot,
        durationMin: firstService.durationMin,
        notes: "Seeded demo booking",
      },
      {
        patientName: customerTwo.name,
        patientPhone: customerTwo.phone,
        serviceId: secondService.id,
        serviceLabel: secondService.name[lang],
        doctorName: staffTwo,
        dateKey: secondDay,
        timeSlot: secondSlot,
        durationMin: secondService.durationMin,
        notes: "Seeded demo booking",
      },
    ],
  };
}
