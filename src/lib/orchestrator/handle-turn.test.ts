import { describe, expect, it } from "vitest";
import { MemoryClinicStore } from "@/lib/store/memory-store";
import { handleInboundMessage } from "./handle-turn";

describe("handleInboundMessage (hybrid bilingual orchestrator)", () => {
  it("completes a full Albanian booking flow and persists the appointment", async () => {
    const store = new MemoryClinicStore();
    const sessionKey = "web:sq-book";

    const step1 = await handleInboundMessage(
      {
        clinicSlug: "eds",
        sessionKey,
        text: "Dua termin për pastrim dhëmbësh",
        channel: "web",
      },
      { store },
    );

    expect(step1.lang).toBe("sq");
    expect(step1.quickReplies.length).toBeGreaterThanOrEqual(2);
    expect(step1.pipelineTrace.map((s) => s.stage)).toContain("tool_exec");

    const chosenSlot = step1.quickReplies[0]!;
    const step2 = await handleInboundMessage(
      {
        clinicSlug: "eds",
        sessionKey,
        text: chosenSlot.payload,
        channel: "web",
      },
      { store },
    );
    expect(step2.reply.toLowerCase()).toMatch(/emr|emër|mbiem/);

    const step3 = await handleInboundMessage(
      {
        clinicSlug: "eds",
        sessionKey,
        text: "Lindi Sylqa",
        channel: "web",
      },
      { store },
    );

    expect(step3.lang).toBe("sq");
    expect(step3.reply).toContain("Lindi Sylqa");
    const booked = step3.snapshot.appointments.find((a) => a.patientName === "Lindi Sylqa");
    expect(booked).toBeDefined();
    expect(booked?.status).toBe("confirmed");
    expect(booked?.serviceId).toBe("cleaning");
    expect(step3.pipelineTrace.map((s) => s.stage)).toContain("calendar_sync");
  });

  it("completes a full English booking flow and persists the appointment", async () => {
    const store = new MemoryClinicStore();
    const sessionKey = "web:en-book";

    const step1 = await handleInboundMessage(
      {
        clinicSlug: "eds",
        sessionKey,
        text: "Book a dental checkup tomorrow",
        channel: "web",
      },
      { store },
    );
    expect(step1.lang).toBe("en");
    expect(step1.quickReplies.length).toBeGreaterThanOrEqual(2);

    const step2 = await handleInboundMessage(
      {
        clinicSlug: "eds",
        sessionKey,
        text: step1.quickReplies[0]!.payload,
        channel: "web",
      },
      { store },
    );
    expect(step2.reply.toLowerCase()).toContain("name");

    const step3 = await handleInboundMessage(
      {
        clinicSlug: "eds",
        sessionKey,
        text: "Elena Krasniqi",
        channel: "web",
      },
      { store },
    );
    expect(step3.lang).toBe("en");
    const booked = step3.snapshot.appointments.find((a) => a.patientName === "Elena Krasniqi");
    expect(booked).toBeDefined();
    expect(booked?.serviceId).toBe("checkup");
  });

  it("rejects an already-booked slot (10:00) and offers open alternatives without double-booking", async () => {
    const store = new MemoryClinicStore();
    const sessionKey = "web:conflict";
    const initial = await store.getOrCreateSession("eds", sessionKey, "sq");
    const busyDate = initial.appointments[0]!.dateKey;

    const result = await handleInboundMessage(
      {
        clinicSlug: "eds",
        sessionKey,
        text: `Dua pastrim dhëmbësh më ${busyDate} në 10:00, emri im është Gentian Berisha`,
        channel: "web",
      },
      { store },
    );

    expect(result.reply.toLowerCase()).toMatch(/zënë|zene|rezervuar|taken|booked/);
    expect(result.quickReplies.length).toBeGreaterThanOrEqual(2);
    expect(result.quickReplies.some((q) => q.payload.includes("10:00"))).toBe(false);
    expect(result.snapshot.appointments).toHaveLength(2);
  });

  it("reschedules and cancels an existing appointment and updates availability", async () => {
    const store = new MemoryClinicStore();
    const sessionKey = "web:resched-cancel";

    const s1 = await handleInboundMessage(
      { clinicSlug: "eds", sessionKey, text: "Dua pastrim dhëmbësh", channel: "web" },
      { store },
    );
    await handleInboundMessage(
      { clinicSlug: "eds", sessionKey, text: s1.quickReplies[0]!.payload, channel: "web" },
      { store },
    );
    const bookedRes = await handleInboundMessage(
      { clinicSlug: "eds", sessionKey, text: "Drenusha Aliu", channel: "web" },
      { store },
    );
    const created = bookedRes.snapshot.appointments.find((a) => a.patientName === "Drenusha Aliu");
    expect(created).toBeDefined();

    // Ask to reschedule
    const r1 = await handleInboundMessage(
      { clinicSlug: "eds", sessionKey, text: "Dua ta ndryshoj terminin", channel: "web" },
      { store },
    );
    expect(r1.quickReplies.length).toBeGreaterThanOrEqual(2);

    const newSlot = r1.quickReplies[0]!;
    const r2 = await handleInboundMessage(
      { clinicSlug: "eds", sessionKey, text: newSlot.payload, channel: "web" },
      { store },
    );
    const updated = r2.snapshot.appointments.find((a) => a.id === created?.id);
    expect(updated?.status).toBe("rescheduled");

    // Cancel appointment
    const c1 = await handleInboundMessage(
      { clinicSlug: "eds", sessionKey, text: "Dua ta anuloj terminin tim", channel: "web" },
      { store },
    );
    const cancelled = c1.snapshot.appointments.find((a) => a.id === created?.id);
    expect(cancelled?.status).toBe("cancelled");
  });

  it("answers prices and working hours FAQ from clinic catalog without inventing services", async () => {
    const store = new MemoryClinicStore();
    const res = await handleInboundMessage(
      {
        clinicSlug: "eds",
        sessionKey: "web:faq",
        text: "Sa kushton pastrimi dhe cili është orari?",
        channel: "web",
      },
      { store },
    );

    expect(res.reply).toContain("€35");
    expect(res.reply).toContain("09:00");
    expect(res.reply).toContain("Pastrim");
  });

  it("escalates urgent tooth pain in Albanian and English immediately without medical advice", async () => {
    const store = new MemoryClinicStore();

    const sqRes = await handleInboundMessage(
      {
        clinicSlug: "eds",
        sessionKey: "web:urgent-sq",
        text: "Kam dhimbje të fortë dhëmbi dhe ënjtje",
        channel: "web",
      },
      { store },
    );
    expect(sqRes.snapshot.handoffs).toHaveLength(1);
    expect(sqRes.snapshot.handoffs[0]?.severity).toBe("urgent");
    expect(sqRes.reply.toLowerCase()).not.toMatch(/ibuprofen|paracetamol|antibiotik|amoxicillin/);

    const enRes = await handleInboundMessage(
      {
        clinicSlug: "eds",
        sessionKey: "web:urgent-en",
        text: "Severe toothache and bleeding right now",
        channel: "web",
      },
      { store },
    );
    expect(enRes.snapshot.handoffs).toHaveLength(1);
    expect(enRes.snapshot.handoffs[0]?.severity).toBe("urgent");
    expect(enRes.reply.toLowerCase()).not.toMatch(/ibuprofen|tylenol|antibiotic|take\s+\d+mg/);
  });

  it("falls back seamlessly to deterministic engine when Gemini caller fails or times out", async () => {
    const store = new MemoryClinicStore();
    const failingGemini = async () => {
      throw new Error("Gemini timeout");
    };

    const res = await handleInboundMessage(
      {
        clinicSlug: "eds",
        sessionKey: "web:fallback",
        text: "What are your prices and working hours?",
        channel: "web",
      },
      { store, geminiCaller: failingGemini },
    );

    expect(res.engineUsed).toBe("deterministic");
    expect(res.lang).toBe("en");
    expect(res.reply).toContain("€35");
    expect(res.pipelineTrace.length).toBeGreaterThanOrEqual(3);
  });
});
