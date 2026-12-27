import { NextResponse } from "next/server";
import { getStorageMode } from "@/lib/store";
import { getMetaStatus } from "@/lib/whatsapp/meta";

export async function GET() {
  const meta = getMetaStatus();
  return NextResponse.json({
    ok: true,
    storage: getStorageMode(),
    llmMode: process.env.GEMINI_API_KEY?.trim() ? "gemini" : "deterministic",
    whatsappConfigured: meta.configured,
    webhookPath: meta.webhookPath,
  });
}
