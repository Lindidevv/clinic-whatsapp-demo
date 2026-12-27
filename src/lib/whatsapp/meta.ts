import crypto from "node:crypto";
import type { QuickReply } from "@/lib/store/types";

export interface MetaInboundMessage {
  externalMessageId: string;
  from: string;
  text: string;
  profileName?: string;
}

export interface MetaStatus {
  configured: boolean;
  webhookPath: string;
  phoneNumberIdSet: boolean;
  verifyTokenSet: boolean;
  appSecretSet: boolean;
  accessTokenSet: boolean;
}

export function getMetaStatus(): MetaStatus {
  const phoneNumberIdSet = Boolean(process.env.META_PHONE_NUMBER_ID?.trim());
  const verifyTokenSet = Boolean(process.env.META_VERIFY_TOKEN?.trim());
  const appSecretSet = Boolean(process.env.META_APP_SECRET?.trim());
  const accessTokenSet = Boolean(process.env.META_ACCESS_TOKEN?.trim());
  return {
    configured: phoneNumberIdSet && verifyTokenSet && appSecretSet && accessTokenSet,
    webhookPath: "/api/webhooks/whatsapp",
    phoneNumberIdSet,
    verifyTokenSet,
    appSecretSet,
    accessTokenSet,
  };
}

export function verifyMetaSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string | undefined,
  isProd: boolean,
): boolean {
  const secret = appSecret?.trim();
  if (!secret) {
    return !isProd;
  }

  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }

  const expectedHex = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const receivedHex = signatureHeader.slice("sha256=".length).trim();

  const expectedBuf = Buffer.from(expectedHex, "utf8");
  const receivedBuf = Buffer.from(receivedHex, "utf8");
  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export function extractMetaInboundMessages(payload: unknown): MetaInboundMessage[] {
  if (!payload || typeof payload !== "object") return [];
  const root = payload as { entry?: Array<{ changes?: Array<{ value?: unknown }> }> };
  const results: MetaInboundMessage[] = [];

  for (const entry of root.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value as
        | {
            contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
            messages?: Array<{
              id?: string;
              from?: string;
              type?: string;
              text?: { body?: string };
              interactive?: {
                button_reply?: { id?: string; title?: string };
                list_reply?: { id?: string; title?: string };
              };
            }>;
          }
        | undefined;

      if (!value || !Array.isArray(value.messages)) {
        continue;
      }

      const contactNames = new Map<string, string>();
      for (const contact of value.contacts ?? []) {
        if (contact.wa_id && contact.profile?.name) {
          contactNames.set(contact.wa_id, contact.profile.name);
        }
      }

      for (const msg of value.messages) {
        if (!msg.id || !msg.from) continue;

        let text = "";
        if (msg.type === "text" && msg.text?.body) {
          text = msg.text.body.trim();
        } else if (msg.type === "interactive") {
          const btnId = msg.interactive?.button_reply?.id?.trim() || "";
          const slotIdMatch = btnId.match(/(20\d{2}-\d{2}-\d{2})-(\d{2}:\d{2})$/);
          if (slotIdMatch) {
            text = `${slotIdMatch[1]} ${slotIdMatch[2]}`;
          } else {
            text =
              msg.interactive?.button_reply?.title?.trim() ||
              msg.interactive?.list_reply?.title?.trim() ||
              "";
          }
        }

        if (!text) continue;
        results.push({
          externalMessageId: msg.id,
          from: msg.from,
          text,
          profileName: contactNames.get(msg.from),
        });
      }
    }
  }

  return results;
}

export async function sendMetaWhatsAppReply(input: {
  to: string;
  text: string;
  quickReplies?: QuickReply[];
}): Promise<{ sent: boolean; skipped?: string }> {
  const token = process.env.META_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.META_PHONE_NUMBER_ID?.trim();
  if (!token || !phoneNumberId) {
    return { sent: false, skipped: "meta_credentials_not_configured" };
  }

  const endpoint = `https://graph.facebook.com/v22.0/${encodeURIComponent(phoneNumberId)}/messages`;
  const buttons = (input.quickReplies ?? []).slice(0, 3);

  const body =
    buttons.length > 0
      ? {
          messaging_product: "whatsapp",
          to: input.to,
          type: "interactive",
          interactive: {
            type: "button",
            body: { text: input.text.slice(0, 1024) },
            action: {
              buttons: buttons.map((b, idx) => ({
                type: "reply",
                reply: {
                  id: b.id.slice(0, 64) || `btn_${idx}`,
                  title: b.title.slice(0, 20),
                },
              })),
            },
          },
        }
      : {
          messaging_product: "whatsapp",
          to: input.to,
          type: "text",
          text: { body: input.text.slice(0, 4096) },
        };

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(6000),
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    return { sent: false, skipped: `meta_http_${response.status}` };
  }

  return { sent: true };
}
