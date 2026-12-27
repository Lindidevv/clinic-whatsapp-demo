import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClinicConfig } from "@/config/clinics";
import { handleInboundMessage } from "@/lib/orchestrator/handle-turn";
import { checkRateLimit } from "@/lib/security/rate-limit";

const ChatBodySchema = z.object({
  clinicSlug: z.string().trim().min(1).max(64),
  sessionKey: z.string().trim().min(1).max(120),
  text: z.string().trim().min(1, "Message cannot be empty").max(600, "Message too long"),
  lang: z.enum(["sq", "en"]).optional(),
});

export async function POST(request: NextRequest) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = ChatBodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid request payload",
        details: parsed.error.issues.map((i) => i.message),
      },
      { status: 400 },
    );
  }

  const { clinicSlug, sessionKey, text, lang } = parsed.data;
  if (!sessionKey.startsWith("web:")) {
    return NextResponse.json(
      { error: "Public chat endpoint only accepts web sandbox sessions (web:*)" },
      { status: 403 },
    );
  }

  const clinic = getClinicConfig(clinicSlug);
  if (!clinic) {
    return NextResponse.json({ error: "Unknown clinicSlug" }, { status: 404 });
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";
  const rate = checkRateLimit(`chat:${ip}`, 30, 5 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error:
          lang === "en"
            ? "Too many demo messages. Please wait a minute or reset the demo."
            : "Shumë mesazhe demonstruese. Ju lutem prisni një minutë ose rifilloni demon.",
        retryAfterSec: rate.retryAfterSec,
      },
      { status: 429 },
    );
  }

  const result = await handleInboundMessage({
    clinicSlug: clinic.slug,
    sessionKey,
    text,
    channel: "web",
    preferredLang: lang,
  });

  return NextResponse.json({
    reply: result.reply,
    lang: result.lang,
    quickReplies: result.quickReplies,
    pipelineTrace: result.pipelineTrace,
    engineUsed: result.engineUsed,
    state: result.snapshot,
  });
}
