import { NextRequest, NextResponse } from "next/server";
import {
  type Lang,
  getCandidateTimeSlots,
  getClinicConfig,
  getUpcomingWorkingDates,
} from "@/config/clinics";
import { getClinicStore, getStorageMode } from "@/lib/store";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getMetaStatus } from "@/lib/whatsapp/meta";

function parseLang(raw: string | null): Lang | undefined {
  if (raw === "en" || raw === "sq") return raw;
  return undefined;
}

function buildScheduleMeta(clinicSlug: string) {
  const clinic = getClinicConfig(clinicSlug)!;
  const dates = getUpcomingWorkingDates(clinic, new Date(), 4);
  const slotsByDate: Record<string, string[]> = {};
  for (const dateKey of dates) {
    slotsByDate[dateKey] = getCandidateTimeSlots(clinic, dateKey);
  }
  return { clinic, dates, slotsByDate };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const clinicSlug = searchParams.get("clinicSlug")?.trim() || "eds";
  const sessionKey = searchParams.get("sessionKey")?.trim() || "web:default";
  const lang = parseLang(searchParams.get("lang"));

  const clinic = getClinicConfig(clinicSlug);
  if (!clinic) {
    return NextResponse.json({ error: "Unknown clinicSlug" }, { status: 404 });
  }

  if (sessionKey.length > 120) {
    return NextResponse.json({ error: "Invalid sessionKey" }, { status: 400 });
  }

  if (!sessionKey.startsWith("web:")) {
    return NextResponse.json(
      { error: "Public session access is restricted to web sandbox sessions (web:*)" },
      { status: 403 },
    );
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";
  const rate = checkRateLimit(`session:${ip}`, 60, 5 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many session requests", retryAfterSec: rate.retryAfterSec },
      { status: 429 },
    );
  }

  const store = getClinicStore();
  const state = await store.getOrCreateSession(clinic.slug, sessionKey, lang ?? clinic.defaultLang);
  const schedule = buildScheduleMeta(clinic.slug);

  return NextResponse.json({
    clinic: schedule.clinic,
    dates: schedule.dates,
    slotsByDate: schedule.slotsByDate,
    state,
    metaStatus: getMetaStatus(),
    storageMode: getStorageMode(),
    llmMode: process.env.GEMINI_API_KEY?.trim() ? "gemini" : "deterministic",
  });
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const clinicSlug = searchParams.get("clinicSlug")?.trim() || "eds";
  const sessionKey = searchParams.get("sessionKey")?.trim() || "";
  const lang = parseLang(searchParams.get("lang"));

  const clinic = getClinicConfig(clinicSlug);
  if (!clinic) {
    return NextResponse.json({ error: "Unknown clinicSlug" }, { status: 404 });
  }

  if (!sessionKey.startsWith("web:")) {
    return NextResponse.json(
      { error: "Only web sandbox sessions (web:*) can be reset" },
      { status: 403 },
    );
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";
  const rate = checkRateLimit(`session-reset:${ip}`, 30, 5 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many reset requests", retryAfterSec: rate.retryAfterSec },
      { status: 429 },
    );
  }

  const store = getClinicStore();
  const state = await store.resetSession(clinic.slug, sessionKey, lang ?? clinic.defaultLang);
  const schedule = buildScheduleMeta(clinic.slug);

  return NextResponse.json({
    clinic: schedule.clinic,
    dates: schedule.dates,
    slotsByDate: schedule.slotsByDate,
    state,
    metaStatus: getMetaStatus(),
    storageMode: getStorageMode(),
    llmMode: process.env.GEMINI_API_KEY?.trim() ? "gemini" : "deterministic",
  });
}
