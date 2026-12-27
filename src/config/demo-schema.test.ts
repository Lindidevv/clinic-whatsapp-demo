import { describe, expect, it } from "vitest";
import { listClinics, listPublicClinics } from "./clinics";
import {
  DemoConfigSchema,
  formatMoney,
  normalizeDemoLeadInput,
} from "./demo-schema";

describe("demo-schema & multi-sector normalization", () => {
  it("keeps built-in eds & vita-smile public in switcher while defaulting new leads to private", () => {
    const publicSlugs = listPublicClinics().map((c) => c.slug);
    expect(publicSlugs).toContain("eds");
    expect(publicSlugs).toContain("vita-smile");
    expect(listClinics().length).toBeGreaterThanOrEqual(2);

    const lead = normalizeDemoLeadInput({
      name: "Alba Tax & Accounting LLC",
      city: "Bronx, NY",
      country: "USA",
      sector: "accounting",
      phoneDisplay: "+1 (718) 555-0142",
      offers: [{ name: "Business Tax Consultation", price: 0, priceLabel: "Free 30-min" }],
    });

    expect(lead.listedInSwitcher).toBe(false);
    expect(lead.slug).toBe("alba-tax-accounting-llc-bronx-ny");
    expect(lead.country).toBe("US");
    expect(lead.currency).toEqual({ code: "USD", symbol: "$" });
    expect(lead.defaultLang).toBe("en");
    expect(lead.escalationMode).toBe("priority-human");
    expect(lead.terminology.staff.en).toBe("Advisor");
    expect(lead.services[0]?.keywords.length).toBeGreaterThanOrEqual(2);
    expect(lead.scenarios).toHaveLength(4);
    expect(DemoConfigSchema.safeParse(lead).success).toBe(true);
  });

  it("applies smart country & sector defaults for UK restaurants and Kosovo clinics", () => {
    const ukRestaurant = normalizeDemoLeadInput({
      name: "Besa Grill House",
      city: "London",
      country: "UK",
      sector: "restaurant",
      demoType: "whatsapp-order",
      phoneDisplay: "+44 20 7946 0199",
      offers: [
        { name: "Qebapa Platter", price: 14.5 },
        { name: "Byrek me Spinaq", price: 6.5 },
      ],
    });

    expect(ukRestaurant.country).toBe("GB");
    expect(ukRestaurant.currency).toEqual({ code: "GBP", symbol: "£" });
    expect(ukRestaurant.defaultLang).toBe("en");
    expect(ukRestaurant.demoType).toBe("whatsapp-order");
    expect(ukRestaurant.escalationMode).toBe("priority-human");
    expect(formatMoney(14.5, ukRestaurant.currency)).toBe("£14.50");

    const ksClinic = normalizeDemoLeadInput({
      name: "Aura Aesthetic Clinic",
      city: "Prishtinë",
      country: "Kosovo",
      sector: "aesthetic clinic",
      phoneDisplay: "+383 49 222 111",
      services: [{ name: { sq: "Konsultë Estetike", en: "Aesthetic Consult" }, price: 25 }],
    });

    expect(ksClinic.country).toBe("XK");
    expect(ksClinic.currency).toEqual({ code: "EUR", symbol: "€" });
    expect(ksClinic.defaultLang).toBe("sq");
    expect(ksClinic.escalationMode).toBe("clinical-urgent");
    expect(formatMoney(25, ksClinic.currency)).toBe("€25");
  });

  it("supports website and automation demoTypes with highlights, about, and ctaUrl", () => {
    const site = normalizeDemoLeadInput({
      slug: "illyria-homes",
      demoType: "website",
      sector: "real-estate",
      name: "Illyria Real Estate",
      city: "Prishtinë",
      country: "XK",
      phoneDisplay: "+383 44 100 200",
      ctaUrl: "https://wa.me/38344100200",
      about: "Verified apartments and commercial spaces across Prishtinë.",
      highlights: ["Zero hidden fees", "Same-day private viewings"],
      services: [{ name: "Private Property Viewing", price: 0, priceLabel: "Free" }],
    });

    expect(site.demoType).toBe("website");
    expect(site.highlights).toHaveLength(2);
    expect(site.about?.en).toContain("Verified apartments");
    expect(formatMoney(0, site.currency, site.services[0]?.priceLabel, "en")).toBe("Free");

    const auto = normalizeDemoLeadInput({
      slug: "prime-books-nyc",
      demoType: "automation",
      sector: "accounting",
      name: "Prime Books Advisory",
      city: "New York",
      country: "US",
      phoneDisplay: "+1 212 555 0110",
      services: [{ name: "Quarterly Tax Filing", price: 350 }],
    });

    expect(auto.demoType).toBe("automation");
    expect(auto.scenarios[0]?.id).toBe("intake-new");
  });

  it("rejects payloads missing both services and offers", () => {
    expect(() =>
      normalizeDemoLeadInput({
        name: "Empty Biz",
        city: "London",
        phoneDisplay: "+44 20 7946 0000",
      }),
    ).toThrow(/At least one service or offer is required/);
  });
});
