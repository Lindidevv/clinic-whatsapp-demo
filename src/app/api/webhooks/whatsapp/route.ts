import { NextRequest, NextResponse } from "next/server";
import { handleInboundMessage } from "@/lib/orchestrator/handle-turn";
import {
  extractMetaInboundMessages,
  sendMetaWhatsAppReply,
  verifyMetaSignature,
} from "@/lib/whatsapp/meta";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");
  const expectedToken = process.env.META_VERIFY_TOKEN?.trim();

  if (mode === "subscribe" && expectedToken && token === expectedToken && challenge) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { "content-type": "text/plain" },
    });
  }

  return NextResponse.json({ error: "Webhook verification failed" }, { status: 403 });
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256");
  const isProd = process.env.NODE_ENV === "production";

  if (!verifyMetaSignature(rawBody, signature, process.env.META_APP_SECRET, isProd)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const inboundMessages = extractMetaInboundMessages(payload);
  if (inboundMessages.length === 0) {
    // Status updates (sent/delivered/read) or non-text events: ack 200 without processing
    return NextResponse.json({ ok: true, processed: 0, duplicates: 0 });
  }

  const defaultClinicSlug = process.env.META_DEFAULT_CLINIC_SLUG?.trim() || "eds";
  let processed = 0;
  let duplicates = 0;

  for (const inbound of inboundMessages) {
    const turn = await handleInboundMessage({
      clinicSlug: defaultClinicSlug,
      sessionKey: `wa:${inbound.from}`,
      text: inbound.text,
      channel: "whatsapp",
      externalMessageId: inbound.externalMessageId,
      patientPhone: `+${inbound.from}`,
    });

    if (turn.duplicate) {
      duplicates += 1;
      continue;
    }

    processed += 1;
    try {
      const sendRes = await sendMetaWhatsAppReply({
        to: inbound.from,
        text: turn.reply,
        quickReplies: turn.quickReplies,
      });
      if (!sendRes.sent && sendRes.skipped && sendRes.skipped !== "meta_credentials_not_configured") {
        console.warn("[whatsapp-webhook] outbound send skipped:", sendRes.skipped);
      }
    } catch (err) {
      console.warn("[whatsapp-webhook] outbound send failed:", err);
    }
  }

  return NextResponse.json({ ok: true, processed, duplicates });
}
