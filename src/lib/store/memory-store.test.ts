import { describe, expect, it } from "vitest";
import { MemoryClinicStore } from "./memory-store";

describe("MemoryClinicStore", () => {
  it("seeds 2 realistic appointments and a welcome message idempotently", async () => {
    const store = new MemoryClinicStore();
    const first = await store.getOrCreateSession("eds", "web:test-seed", "sq");
    expect(first.appointments).toHaveLength(2);
    expect(first.messages).toHaveLength(1);
    expect(first.messages[0]?.role).toBe("assistant");
    expect(first.messages[0]?.quickReplies.length).toBeGreaterThanOrEqual(2);

    const second = await store.getOrCreateSession("eds", "web:test-seed", "sq");
    expect(second.session.id).toBe(first.session.id);
    expect(second.appointments).toHaveLength(2);
    expect(second.messages).toHaveLength(1);
  });

  it("rejects duplicate (dateKey, timeSlot) booking atomically without mutating existing rows", async () => {
    const store = new MemoryClinicStore();
    const snap = await store.getOrCreateSession("eds", "web:test-conflict", "sq");
    const seeded = snap.appointments[0]!;

    const attempt = await store.createAppointment({
      sessionId: snap.session.id,
      clinicSlug: "eds",
      patientName: "Arta Gashi",
      patientPhone: "+383 49 000 111",
      serviceId: "cleaning",
      serviceLabel: "Pastrim & Polirim",
      doctorName: "Dr. Arbër Hoxha",
      dateKey: seeded.dateKey,
      timeSlot: seeded.timeSlot,
      durationMin: 30,
    });

    expect(attempt).toEqual({ ok: false, reason: "slot_taken" });
    const after = await store.listAppointments(snap.session.id);
    expect(after).toHaveLength(2);
  });

  it("reschedules an active appointment, freeing the old slot and locking the new slot", async () => {
    const store = new MemoryClinicStore();
    const snap = await store.getOrCreateSession("eds", "web:test-resched", "sq");
    const targetDay = snap.appointments[0]!.dateKey;

    const created = await store.createAppointment({
      sessionId: snap.session.id,
      clinicSlug: "eds",
      patientName: "Lindi Sylqa",
      patientPhone: "+383 49 222 333",
      serviceId: "cleaning",
      serviceLabel: "Pastrim & Polirim",
      doctorName: "Dr. Arbër Hoxha",
      dateKey: targetDay,
      timeSlot: "11:00",
      durationMin: 30,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const moved = await store.rescheduleAppointment({
      sessionId: snap.session.id,
      appointmentId: created.appointment.id,
      newDateKey: targetDay,
      newTimeSlot: "15:00",
    });

    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    expect(moved.appointment.status).toBe("rescheduled");
    expect(moved.appointment.timeSlot).toBe("15:00");

    // Old slot 11:00 is now free to book again
    const rebookOld = await store.createAppointment({
      sessionId: snap.session.id,
      clinicSlug: "eds",
      patientName: "Blerta Morina",
      patientPhone: "+383 49 444 555",
      serviceId: "checkup",
      serviceLabel: "Kontrollë Stomatologjike",
      doctorName: "Dr. Elira Gashi",
      dateKey: targetDay,
      timeSlot: "11:00",
      durationMin: 20,
    });
    expect(rebookOld.ok).toBe(true);
  });

  it("cancels an appointment and frees the slot for a new booking", async () => {
    const store = new MemoryClinicStore();
    const snap = await store.getOrCreateSession("eds", "web:test-cancel", "sq");
    const targetDay = snap.appointments[0]!.dateKey;

    const created = await store.createAppointment({
      sessionId: snap.session.id,
      clinicSlug: "eds",
      patientName: "Lindi Sylqa",
      patientPhone: "+383 49 222 333",
      serviceId: "cleaning",
      serviceLabel: "Pastrim & Polirim",
      doctorName: "Dr. Arbër Hoxha",
      dateKey: targetDay,
      timeSlot: "11:30",
      durationMin: 30,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const cancelled = await store.cancelAppointment(snap.session.id, created.appointment.id);
    expect(cancelled?.status).toBe("cancelled");

    const reused = await store.createAppointment({
      sessionId: snap.session.id,
      clinicSlug: "eds",
      patientName: "Drita Kastrati",
      patientPhone: "+383 49 666 777",
      serviceId: "checkup",
      serviceLabel: "Kontrollë Stomatologjike",
      doctorName: "Dr. Elira Gashi",
      dateKey: targetDay,
      timeSlot: "11:30",
      durationMin: 20,
    });
    expect(reused.ok).toBe(true);
  });

  it("deduplicates inbound messages by externalMessageId (wamid)", async () => {
    const store = new MemoryClinicStore();
    const snap = await store.getOrCreateSession("eds", "wa:38349111222", "sq");

    expect(await store.hasExternalMessage("wamid.HBgM12345")).toBe(false);
    await store.appendMessage({
      sessionId: snap.session.id,
      role: "patient",
      channel: "whatsapp",
      externalMessageId: "wamid.HBgM12345",
      text: "Pershendetje",
    });
    expect(await store.hasExternalMessage("wamid.HBgM12345")).toBe(true);
  });

  it("resets a session cleanly back to initial seeded state", async () => {
    const store = new MemoryClinicStore();
    const snap = await store.getOrCreateSession("eds", "web:test-reset", "sq");
    await store.appendMessage({
      sessionId: snap.session.id,
      role: "patient",
      channel: "web",
      text: "Kam dhimbje",
    });
    await store.createHandoff({
      sessionId: snap.session.id,
      clinicSlug: "eds",
      patientName: "Pacient Demo",
      patientPhone: "+383 49 000 000",
      reason: "Dhimbje akute",
      severity: "urgent",
    });

    const reset = await store.resetSession("eds", "web:test-reset");
    expect(reset.messages).toHaveLength(1);
    expect(reset.appointments).toHaveLength(2);
    expect(reset.handoffs).toHaveLength(0);
  });

  it("creates and acknowledges receptionist handoff alerts", async () => {
    const store = new MemoryClinicStore();
    const snap = await store.getOrCreateSession("eds", "web:test-handoff", "sq");

    const created = await store.createHandoff({
      sessionId: snap.session.id,
      clinicSlug: "eds",
      patientName: "Blerim Rexha",
      patientPhone: "+383 49 888 999",
      reason: "Severe toothache and swelling",
      severity: "urgent",
    });
    expect(created.status).toBe("open");

    const acked = await store.acknowledgeHandoff(created.id);
    expect(acked?.status).toBe("acknowledged");
    expect(await store.acknowledgeHandoff("missing-id")).toBeNull();
  });
});
