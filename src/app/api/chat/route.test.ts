import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { POST } from "./route";

describe("POST /api/chat", () => {
  it("rejects unknown clinicSlug with 404", async () => {
    const req = new NextRequest("http://localhost:3055/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        clinicSlug: "does-not-exist",
        sessionKey: "web:test-404",
        text: "Hello",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(404);
  });

  it("rejects empty or oversized (>600 chars) messages with 400", async () => {
    const emptyReq = new NextRequest("http://localhost:3055/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        clinicSlug: "eds",
        sessionKey: "web:test-empty",
        text: "   ",
      }),
    });
    expect((await POST(emptyReq)).status).toBe(400);

    const longReq = new NextRequest("http://localhost:3055/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        clinicSlug: "eds",
        sessionKey: "web:test-long",
        text: "a".repeat(605),
      }),
    });
    expect((await POST(longReq)).status).toBe(400);
  });

  it("processes a valid chat turn and returns reply, quickReplies, pipelineTrace, and state", async () => {
    const req = new NextRequest("http://localhost:3055/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        clinicSlug: "eds",
        sessionKey: "web:test-valid-turn",
        text: "Sa kushton pastrimi dhe cili është orari?",
        lang: "sq",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.reply).toContain("€35");
    expect(Array.isArray(json.quickReplies)).toBe(true);
    expect(Array.isArray(json.pipelineTrace)).toBe(true);
    expect(json.state.session.clinicSlug).toBe("eds");
  });
});
