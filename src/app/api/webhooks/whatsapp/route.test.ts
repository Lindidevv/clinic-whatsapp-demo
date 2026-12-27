import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verifyMetaSignature } from "@/lib/whatsapp/meta";
import { GET, POST } from "./route";

function signBody(body: string, secret: string): string {
  const digest = crypto.createHmac("sha256", secret).update(body).digest("hex");
  return `sha256=${digest}`;
}

describe("Meta WhatsApp webhook route", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.META_VERIFY_TOKEN = "clinic-verify-secret";
    process.env.META_APP_SECRET = "clinic-app-secret";
    delete process.env.META_ACCESS_TOKEN;
    delete process.env.META_PHONE_NUMBER_ID;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("verifies GET hub.challenge when token matches and rejects wrong token with 403", async () => {
    const validReq = new NextRequest(
      "http://localhost:3055/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=clinic-verify-secret&hub.challenge=CHALLENGE_999",
    );
    const okRes = await GET(validReq);
    expect(okRes.status).toBe(200);
    expect(await okRes.text()).toBe("CHALLENGE_999");

    const invalidReq = new NextRequest(
      "http://localhost:3055/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=CHALLENGE_999",
    );
    const badRes = await GET(invalidReq);
    expect(badRes.status).toBe(403);
  });

  it("rejects invalid X-Hub-Signature-256 with 401 and fails closed in production when secret is missing", async () => {
    expect(verifyMetaSignature("{}", null, undefined, true)).toBe(false);

    const payload = JSON.stringify({ object: "whatsapp_business_account", entry: [] });
    const req = new NextRequest("http://localhost:3055/api/webhooks/whatsapp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-hub-signature-256": "sha256=deadbeef",
      },
      body: payload,
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("ignores status-only delivery receipt callbacks with 200 without processing turns", async () => {
    const body = JSON.stringify({
      object: "whatsapp_business_account",
      entry: [
        {
          changes: [
            {
              value: {
                statuses: [{ id: "wamid.status.1", status: "delivered", recipient_id: "38349111222" }],
              },
            },
          ],
        },
      ],
    });

    const req = new NextRequest("http://localhost:3055/api/webhooks/whatsapp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-hub-signature-256": signBody(body, "clinic-app-secret"),
      },
      body,
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.processed).toBe(0);
  });

  it("processes a signed inbound message once and deduplicates retries with the same wamid", async () => {
    const wamid = `wamid.test.${Date.now()}`;
    const body = JSON.stringify({
      object: "whatsapp_business_account",
      entry: [
        {
          changes: [
            {
              value: {
                messages: [
                  {
                    id: wamid,
                    from: "38349123456",
                    type: "text",
                    text: { body: "Dua termin për pastrim dhëmbësh" },
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    const makeReq = () =>
      new NextRequest("http://localhost:3055/api/webhooks/whatsapp", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-hub-signature-256": signBody(body, "clinic-app-secret"),
        },
        body,
      });

    const first = await POST(makeReq());
    expect(first.status).toBe(200);
    const firstJson = await first.json();
    expect(firstJson.processed).toBe(1);
    expect(firstJson.duplicates).toBe(0);

    const retry = await POST(makeReq());
    expect(retry.status).toBe(200);
    const retryJson = await retry.json();
    expect(retryJson.processed).toBe(0);
    expect(retryJson.duplicates).toBe(1);
  });
});
