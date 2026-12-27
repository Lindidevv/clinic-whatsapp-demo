import { describe, expect, it } from "vitest";
import { generateMetadata } from "@/app/demo/[slug]/page";
import { normalizeDemoLeadInput } from "@/config/demo-schema";
import { MemoryClinicStore } from "@/lib/store/memory-store";
import { handleInboundMessage } from "./handle-turn";

describe("multi-sector orchestration & personalized metadata", () => {
  const accountingLead = normalizeDemoLeadInput({
    slug: "alba-tax-bronx",
    demoType: "whatsapp-booking",
    sector: "accounting",
    name: "Alba Tax & Accounting LLC",
    shortName: "Alba Tax",
    city: "Bronx, NY",
    country: "US",
    address: "2345 Arthur Ave, Bronx, NY 10458",
    phoneDisplay: "+1 (718) 555-0142",
    staff: ["Arben Kelmendi, CPA", "Besa Morina, EA"],
    services: [
      {
        id: "tax-consult",
        name: "Business Tax Consultation",
        price: 0,
        priceLabel: "Free 30-min",
        durationMin: 30,
      },
      {
        id: "llc-filing",
        name: "LLC Annual Filing",
        price: 250,
        durationMin: 45,
      },
    ],
  });

  it("answers pricing FAQ in USD with custom priceLabel and zero dental/EUR leakage", async () => {
    const store = new MemoryClinicStore();
    const res = await handleInboundMessage(
      {
        clinicSlug: accountingLead.slug,
        sessionKey: "web:us-acct-faq",
        text: "What are your prices and working hours?",
        channel: "web",
      },
      { store, clinic: accountingLead },
    );

    expect(res.lang).toBe("en");
    expect(res.reply).toContain("Alba Tax & Accounting LLC");
    expect(res.reply).toContain("Free 30-min");
    expect(res.reply).toContain("$250");
    expect(res.reply).not.toContain("€");
    expect(res.reply.toLowerCase()).not.toContain("dental");
    expect(res.reply.toLowerCase()).not.toContain("cleaning");
  });

  it("completes a full US accounting booking using Advisor terminology and US phone defaults", async () => {
    const store = new MemoryClinicStore();
    const sessionKey = "web:us-acct-book";

    const s1 = await handleInboundMessage(
      {
        clinicSlug: accountingLead.slug,
        sessionKey,
        text: "I want to book Business Tax Consultation",
        channel: "web",
      },
      { store, clinic: accountingLead },
    );
    expect(s1.reply).toContain("Free 30-min");
    expect(s1.quickReplies.length).toBeGreaterThanOrEqual(2);

    const s2 = await handleInboundMessage(
      {
        clinicSlug: accountingLead.slug,
        sessionKey,
        text: s1.quickReplies[0]!.payload,
        channel: "web",
      },
      { store, clinic: accountingLead },
    );
    expect(s2.reply.toLowerCase()).toContain("name");

    const s3 = await handleInboundMessage(
      {
        clinicSlug: accountingLead.slug,
        sessionKey,
        text: "Mark Gashi",
        channel: "web",
      },
      { store, clinic: accountingLead },
    );
    expect(s3.reply).toContain("Advisor:");
    expect(s3.reply).not.toContain("Doctor:");
    expect(s3.reply).not.toContain("€");

    const booked = s3.snapshot.appointments.find((a) => a.patientName === "Mark Gashi");
    expect(booked).toBeDefined();
    expect(booked?.patientPhone).toMatch(/^\+1 /);
  });

  it("routes urgent non-clinical requests to priority-human escalation without medical disclaimers", async () => {
    const store = new MemoryClinicStore();
    const res = await handleInboundMessage(
      {
        clinicSlug: accountingLead.slug,
        sessionKey: "web:us-acct-urgent",
        text: "I have an urgent IRS filing deadline today and need to speak with an advisor",
        channel: "web",
      },
      { store, clinic: accountingLead },
    );

    expect(res.snapshot.handoffs).toHaveLength(1);
    expect(res.snapshot.handoffs[0]?.severity).toBe("urgent");
    expect(res.reply.toLowerCase()).not.toContain("medical diagnosis");
    expect(res.reply.toLowerCase()).not.toContain("dental");
    expect(res.reply).toContain("+1 (718) 555-0142");
  });

  it("generates business-specific page metadata for /demo/[slug]", async () => {
    const edsMeta = await generateMetadata({ params: Promise.resolve({ slug: "eds" }) });
    expect(edsMeta.title).toBe("EDS Dental Clinic | 24/7 WhatsApp Booking Live Demo");

    const vitaMeta = await generateMetadata({ params: Promise.resolve({ slug: "vita-smile" }) });
    expect(vitaMeta.title).toBe("Vita Smile Dental Studio | 24/7 WhatsApp Booking Live Demo");

    const missingMeta = await generateMetadata({ params: Promise.resolve({ slug: "nonexistent" }) });
    expect(missingMeta.title).toBe("Demo Not Found");
  });
});
