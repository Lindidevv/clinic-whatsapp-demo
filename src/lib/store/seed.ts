import {
  type ClinicConfig,
  type Lang,
  getClinicConfig,
  getUpcomingWorkingDates,
} from "@/config/clinics";
import type { QuickReply } from "./types";

export function getWelcomeQuickReplies(lang: Lang): QuickReply[] {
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
): {
  clinic: ClinicConfig;
  welcomeText: string;
  welcomeQuickReplies: QuickReply[];
  appointments: SeedAppointmentSpec[];
} {
  const clinic = getClinicConfig(clinicSlug);
  if (!clinic) {
    throw new Error(`Unknown clinic slug: ${clinicSlug}`);
  }

  const upcomingDates = getUpcomingWorkingDates(clinic, baseDate, 4);
  const firstDay = upcomingDates[0] ?? "2026-12-28";
  const secondDay = upcomingDates[1] ?? firstDay;

  const firstService = clinic.services[0]!;
  const secondService = clinic.services[1] ?? firstService;
  const doctorOne = clinic.doctors[0] ?? "Dr. Arbër Hoxha";
  const doctorTwo = clinic.doctors[1] ?? doctorOne;

  return {
    clinic,
    welcomeText: clinic.welcomeMessage[lang],
    welcomeQuickReplies: getWelcomeQuickReplies(lang),
    appointments: [
      {
        patientName: "Arben Krasniqi",
        patientPhone: "+383 49 310 204",
        serviceId: firstService.id,
        serviceLabel: firstService.name[lang],
        doctorName: doctorOne,
        dateKey: firstDay,
        timeSlot: "10:00",
        durationMin: firstService.durationMin,
        notes: "Seeded demo booking",
      },
      {
        patientName: "Fjolla Berisha",
        patientPhone: "+383 44 512 889",
        serviceId: secondService.id,
        serviceLabel: secondService.name[lang],
        doctorName: doctorTwo,
        dateKey: secondDay,
        timeSlot: "11:00",
        durationMin: secondService.durationMin,
        notes: "Seeded demo booking",
      },
    ],
  };
}
