import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as chatPost } from "@/app/api/chat/route";
import { GET as sessionGet } from "@/app/api/session/route";
import { POST as webhookPost } from "@/app/api/webhooks/whatsapp/route";
import { getClinicConfig } from "@/config/clinics";
import { BookingToolExecutor } from "@/lib/booking/tools";
import { callGeminiOrchestrator } from "@/lib/orchestrator/gemini";
import { handleInboundMessage } from "@/lib/orchestrator/handle-turn";
import { MemoryClinicStore } from "@/lib/store/memory-store";
import { extractMetaInboundMessages } from "@/lib/whatsapp/meta";

function signBody(body: string, secret: string): string {
  return `sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`;
}

describe("Whole-branch review fixes (Critical & Important)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.META_VERIFY_TOKEN = "verify-sec";
    process.env.META_APP_SECRET = "app-sec";
    delete process.env.META_ACCESS_TOKEN;
    delete process.env.META_PHONE_NUMBER_ID;
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("Critical #1: catches standalone Albanian & English urgent symptoms (ënjtje, gjaku, dhemb, swollen)", async () => {
    const cases = [
      "Kam ënjtje në faqe",
      "Po më del gjaku",
      "Më dhemb shumë dhëmbi",
      "My face is swollen and I have an infection",
    ];

    for (const [idx, text] of cases.entries()) {
      const store = new MemoryClinicStore();
      const res = await handleInboundMessage(
        { clinicSlug: "eds", sessionKey: `web:urg-${idx}`, text, channel: "web" },
        { store },
      );
      expect(res.snapshot.handoffs, `Expected urgent handoff for: ${text}`).toHaveLength(1);
      expect(res.snapshot.handoffs[0]?.severity).toBe("urgent");
    }
  });

  it("Critical #2: Gemini sends role='user' for functionResponse and sets thinkingBudget: 0", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const store = new MemoryClinicStore();
    const snap = await store.getOrCreateSession("eds", "web:gem-schema", "sq");
    const clinic = getClinicConfig("eds")!;
    const tools = new BookingToolExecutor(store, clinic, snap.session.id, "+38349000111");

    const capturedBodies: Array<Record<string, unknown>> = [];
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      capturedBodies.push(body);

      if (capturedBodies.length === 1) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ functionCall: { name: "list_services", args: { lang: "sq" } } }],
                },
              },
            ],
          }),
          { status: 200 },
        );
      }

      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: "Pastrimi kushton €35." }],
              },
            },
          ],
        }),
        { status: 200 },
      );
    });

    const out = await callGeminiOrchestrator({
      clinic,
      snapshot: snap,
      userText: "Sa kushton?",
      lang: "sq",
      tools,
      store,
    });

    expect(out?.reply).toContain("€35");
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    const firstGenCfg = capturedBodies[0]?.generationConfig as Record<string, unknown>;
    expect((firstGenCfg?.thinkingConfig as Record<string, unknown>)?.thinkingBudget).toBe(0);

    const secondContents = capturedBodies[1]?.contents as Array<{ role: string; parts: unknown[] }>;
    const fnRespTurn = secondContents.find(
      (c) => Array.isArray(c.parts) && Boolean((c.parts[0] as Record<string, unknown>)?.functionResponse),
    );
    expect(fnRespTurn?.role).toBe("user");
  });

  it("Critical #3: concurrent webhook retries with the same wamid process exactly once", async () => {
    const store = new MemoryClinicStore();
    const wamid = `wamid.race.${Date.now()}`;

    const [a, b] = await Promise.all([
      handleInboundMessage(
        {
          clinicSlug: "eds",
          sessionKey: "wa:38349123000",
          text: "Kam dhimbje të fortë",
          channel: "whatsapp",
          externalMessageId: wamid,
        },
        { store },
      ),
      handleInboundMessage(
        {
          clinicSlug: "eds",
          sessionKey: "wa:38349123000",
          text: "Kam dhimbje të fortë",
          channel: "whatsapp",
          externalMessageId: wamid,
        },
        { store },
      ),
    ]);

    const dupCount = [a, b].filter((r) => r.duplicate).length;
    expect(dupCount).toBe(1);
    const snap = await store.getOrCreateSession("eds", "wa:38349123000", "sq");
    expect(snap.handoffs).toHaveLength(1);
  });

  it("Critical #5: blocks unauthenticated access to wa:* sessions on /api/session and /api/chat", async () => {
    const getReq = new NextRequest(
      "http://localhost:3055/api/session?clinicSlug=eds&sessionKey=wa:38349123456",
    );
    expect((await sessionGet(getReq)).status).toBe(403);

    const postReq = new NextRequest("http://localhost:3055/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        clinicSlug: "eds",
        sessionKey: "wa:38349123456",
        text: "Cancel my appointment",
      }),
    });
    expect((await chatPost(postReq)).status).toBe(403);
  });

  it("Critical #6: preserves YYYY-MM-DD date from Meta interactive button_reply.id", () => {
    const msgs = extractMetaInboundMessages({
      entry: [
        {
          changes: [
            {
              value: {
                messages: [
                  {
                    id: "wamid.btn.1",
                    from: "38349111222",
                    type: "interactive",
                    interactive: {
                      button_reply: {
                        id: "slot-0-2026-12-29-09:00",
                        title: "12-29 · 09:00",
                      },
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    expect(msgs).toHaveLength(1);
    expect(msgs[0]?.text).toBe("2026-12-29 09:00");
  });

  it("Important #7: rejects unknown serviceId instead of silently booking cleaning", async () => {
    const store = new MemoryClinicStore();
    const snap = await store.getOrCreateSession("eds", "web:unknown-svc", "en");
    const clinic = getClinicConfig("eds")!;
    const tools = new BookingToolExecutor(store, clinic, snap.session.id, "+38349000111");

    const res = await tools.bookAppointment({
      serviceId: "root-canal-surgery",
      dateKey: snap.appointments[0]!.dateKey,
      timeSlot: "11:00",
      patientName: "Test Patient",
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("unknown_service");
  });

  it("Important #8: IP rate limit cannot be bypassed by rotating sessionKey", async () => {
    let hit429 = false;
    for (let i = 0; i < 34; i += 1) {
      const req = new NextRequest("http://localhost:3055/api/chat", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "203.0.113.77",
        },
        body: JSON.stringify({
          clinicSlug: "eds",
          sessionKey: `web:rotate-${i}`,
          text: "Hi",
        }),
      });
      const res = await chatPost(req);
      if (res.status === 429) {
        hit429 = true;
        break;
      }
    }
    expect(hit429).toBe(true);
  });

  it("Important #9: Meta webhook returns 200 even if outbound Meta Graph API fetch throws", async () => {
    process.env.META_ACCESS_TOKEN = "token";
    process.env.META_PHONE_NUMBER_ID = "123456";
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Meta network timeout"));

    const body = JSON.stringify({
      object: "whatsapp_business_account",
      entry: [
        {
          changes: [
            {
              value: {
                messages: [
                  {
                    id: `wamid.neterr.${Date.now()}`,
                    from: "38349999888",
                    type: "text",
                    text: { body: "Sa kushton pastrimi?" },
                  },
                ],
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
        "x-hub-signature-256": signBody(body, "app-sec"),
      },
      body,
    });
    const res = await webhookPost(req);
    expect(res.status).toBe(200);
  });

  it("Important #10: matches 'Dua konsultë implantologjike' to implant-consult (€25), not checkup (€15)", async () => {
    const store = new MemoryClinicStore();
    const res = await handleInboundMessage(
      {
        clinicSlug: "eds",
        sessionKey: "web:implant-kw",
        text: "Dua konsultë implantologjike",
        channel: "web",
      },
      { store },
    );
    expect(res.reply).toContain("Implant");
    expect(res.reply).toContain("€25");
  });

  it("Important #11: does not treat 'I am booking cleaning tomorrow' or 'no thanks' as a patient name", async () => {
    const store = new MemoryClinicStore();
    const s1 = await handleInboundMessage(
      {
        clinicSlug: "eds",
        sessionKey: "web:name-guard",
        text: "I am booking cleaning tomorrow at 11:30",
        channel: "web",
      },
      { store },
    );
    expect(s1.snapshot.appointments.some((a) => a.patientName.toLowerCase().includes("booking"))).toBe(
      false,
    );
    expect(s1.reply.toLowerCase()).toContain("name");

    const s2 = await handleInboundMessage(
      {
        clinicSlug: "eds",
        sessionKey: "web:name-guard",
        text: "no thanks",
        channel: "web",
      },
      { store },
    );
    expect(s2.snapshot.appointments.some((a) => a.patientName.toLowerCase().includes("no thanks"))).toBe(
      false,
    );
  });

  it("Important #12: blocks duration-overlapping bookings (45-min filling at 09:30 overlaps 10:00) and sorts nearest alternatives", async () => {
    const store = new MemoryClinicStore();
    const snap = await store.getOrCreateSession("eds", "web:overlap", "en");
    const day1 = snap.appointments[0]!.dateKey; // 10:00 (30 min) is seeded
    const clinic = getClinicConfig("eds")!;
    const tools = new BookingToolExecutor(store, clinic, snap.session.id, "+38349000111");

    const overlap = await tools.bookAppointment({
      serviceId: "filling", // 45 min -> 09:30..10:15 overlaps 10:00..10:30
      dateKey: day1,
      timeSlot: "09:30",
      patientName: "Overlap Check",
    });
    expect(overlap.ok).toBe(false);
    expect(overlap.reason).toBe("slot_taken");

    // Book 16:00, then request 16:00 again -> nearest alternatives should include 15:30 or 16:30 first, not 09:00
    await tools.bookAppointment({
      serviceId: "cleaning",
      dateKey: day1,
      timeSlot: "16:00",
      patientName: "First Patient",
    });
    const taken16 = await tools.bookAppointment({
      serviceId: "cleaning",
      dateKey: day1,
      timeSlot: "16:00",
      patientName: "Second Patient",
    });
    expect(taken16.ok).toBe(false);
    expect(["15:30", "16:30"]).toContain(taken16.alternatives?.[0]?.timeSlot);
  });

  it("Important #14: handles Albanian Unicode FAQ queries ('Sa është çmimi?', 'Cila është adresa?', 'Çfarë shërbimesh keni?')", async () => {
    const queries = ["Sa është çmimi?", "Cila është adresa?", "Çfarë shërbimesh keni?"];
    for (const [idx, text] of queries.entries()) {
      const store = new MemoryClinicStore();
      const res = await handleInboundMessage(
        { clinicSlug: "eds", sessionKey: `web:faq-sq-${idx}`, text, channel: "web" },
        { store },
      );
      expect(res.reply, `Expected FAQ price/hours response for: ${text}`).toContain("€35");
    }
  });
});
