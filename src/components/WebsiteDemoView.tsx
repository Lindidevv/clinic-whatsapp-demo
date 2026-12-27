"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { type DemoConfig, type DemoService, type Lang, formatMoney } from "@/config/clinics";

interface ClinicSummary {
  slug: string;
  name: string;
  shortName: string;
  city: string;
}

interface WebsiteDemoViewProps {
  demo: DemoConfig;
  clinics: ClinicSummary[];
}

function buildWhatsAppHref(demo: DemoConfig, text: string): string {
  const digits = (demo.whatsappNumber ?? demo.phoneDisplay).replace(/[^\d]/g, "");
  if (!digits) return "#contact";
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function WebsiteDemoView({ demo, clinics }: WebsiteDemoViewProps) {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>(demo.defaultLang);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedServiceId, setSelectedServiceId] = useState<string>(demo.services[0]?.id ?? "");
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientNote, setClientNote] = useState("");
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const s of demo.services) {
      if (s.category) set.add(s.category);
    }
    return Array.from(set);
  }, [demo.services]);

  const visibleServices = useMemo(
    () =>
      activeCategory === "all"
        ? demo.services
        : demo.services.filter((s) => s.category === activeCategory),
    [demo.services, activeCategory],
  );

  const selectedService: DemoService | undefined =
    demo.services.find((s) => s.id === selectedServiceId) ?? demo.services[0];

  const openBookingDrawer = (serviceId?: string) => {
    if (serviceId) setSelectedServiceId(serviceId);
    setSubmittedRef(null);
    setDrawerOpen(true);
  };

  const handleSubmitInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) return;
    setSubmittedRef(`REQ-${Math.floor(1000 + Math.random() * 9000)}`);
  };

  const waInquiryText =
    lang === "sq"
      ? `Përshëndetje ${demo.name}, jam i interesuar për ${selectedService?.name.sq ?? demo.services[0]?.name.sq ?? "shërbimet tuaja"}.`
      : `Hello ${demo.name}, I would like to inquire about ${selectedService?.name.en ?? demo.services[0]?.name.en ?? "your services"}.`;

  const aboutCopy =
    demo.about?.[lang] ??
    (lang === "sq"
      ? `${demo.name} ofron shërbime të verifikuara në ${demo.city} me përgjigje të shpejtë dhe rezervim online 24/7.`
      : `${demo.name} delivers trusted ${demo.sector} services in ${demo.city} with instant online booking and direct WhatsApp support.`);

  const highlights =
    demo.highlights && demo.highlights.length > 0
      ? demo.highlights
      : [
          { sq: `Lokacion në ${demo.city}`, en: `Serving ${demo.city}` },
          { sq: "Rezervim i menjëhershëm 24/7", en: "Instant 24/7 online booking" },
          { sq: "Përgjigje direkte në WhatsApp", en: "Direct WhatsApp support" },
        ];

  return (
    <div className="stage-backdrop min-h-screen w-full text-[#F6F4EE]">
      {/* Sticky Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#ECF5F1]/10 bg-[#070C0B]/88 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 font-semibold text-emerald-200">
              {demo.shortName.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <p className="text-[15px] font-semibold tracking-tight text-[#F6F4EE]">{demo.name}</p>
              <p className="text-[11px] text-[#8FA59D]">
                {demo.city}, {demo.country}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {clinics.length > 1 ? (
              <div className="flex items-center rounded-xl border border-[#ECF5F1]/10 bg-[#0F1715] p-1">
                {clinics.map((c) => (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() => {
                      if (c.slug !== demo.slug) router.push(`/demo/${c.slug}`);
                    }}
                    className={[
                      "cursor-pointer rounded-lg px-2.5 py-1 text-[12px] font-medium transition",
                      c.slug === demo.slug
                        ? "bg-emerald-500/20 text-emerald-100"
                        : "text-[#8FA59D] hover:text-[#E6EEEB]",
                    ].join(" ")}
                  >
                    {c.shortName}
                  </button>
                ))}
              </div>
            ) : null}

            <div className="flex items-center rounded-xl border border-[#ECF5F1]/10 bg-[#0F1715] p-1">
              {(["sq", "en"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={[
                    "cursor-pointer rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold uppercase transition",
                    lang === code
                      ? "bg-[#F6F4EE] text-[#070C0B]"
                      : "text-[#9BB0A8] hover:text-[#F6F4EE]",
                  ].join(" ")}
                >
                  {code}
                </button>
              ))}
            </div>

            <a
              href={`tel:${demo.phoneDisplay.replace(/\s+/g, "")}`}
              className="hidden items-center gap-1.5 rounded-xl border border-[#ECF5F1]/14 bg-[#0F1715] px-3 py-2 text-[12px] font-medium text-[#DCE6E2] transition hover:border-emerald-400/40 sm:inline-flex"
            >
              <Phone className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              <span>{demo.phoneDisplay}</span>
            </a>

            <button
              type="button"
              onClick={() => openBookingDrawer()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-[12px] font-semibold text-[#06130E] transition hover:bg-emerald-400"
            >
              <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === "sq" ? "Rezervo tani" : "Book Now"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        {/* Hero */}
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D9B97E]/35 bg-[#D9B97E]/12 px-3 py-1 font-mono text-[11px] uppercase tracking-wide text-[#F5DFB0]">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {demo.sector} · {demo.city}
            </span>

            <h1 className="mt-4 text-[32px] leading-[1.08] font-semibold tracking-[-0.03em] text-[#F6F4EE] sm:text-[44px]">
              {demo.name}
            </h1>

            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#B6C7C0] sm:text-[16px]">
              {aboutCopy}
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              {highlights.map((h, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#ECF5F1]/12 bg-[#0F1715] px-3 py-1 text-[12px] text-[#DCE6E2]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  {h[lang]}
                </span>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openBookingDrawer()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3 text-[14px] font-semibold text-[#06130E] transition hover:bg-emerald-400"
              >
                <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {lang === "sq"
                    ? `Rezervo ${demo.terminology.bookingNoun.sq}`
                    : `Schedule ${demo.terminology.bookingNoun.en}`}
                </span>
              </button>

              <a
                href={demo.ctaUrl ?? buildWhatsAppHref(demo, waInquiryText)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/35 bg-[#0F1715] px-5 py-3 text-[14px] font-medium text-emerald-100 transition hover:bg-emerald-500/18"
              >
                <MessageCircle className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>{lang === "sq" ? "Shkruaj në WhatsApp" : "Chat on WhatsApp"}</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Verified Business Info Card */}
          <div className="rounded-[26px] border border-[#ECF5F1]/12 bg-[#0F1715] p-6 shadow-[0_32px_70px_-28px_rgba(0,0,0,0.85)]">
            <h2 className="text-[14px] font-semibold text-[#F6F4EE]">
              {lang === "sq" ? "Informacione të verifikuara" : "Verified Business Details"}
            </h2>
            <div className="mt-4 space-y-3.5 text-[13px] text-[#C5D5CE]">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <div>
                  <p className="text-[11px] text-[#8FA59D]">{lang === "sq" ? "Adresa" : "Address"}</p>
                  <p className="font-medium text-[#F6F4EE]">{demo.address}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-[#D9B97E]" aria-hidden="true" />
                <div>
                  <p className="text-[11px] text-[#8FA59D]">{lang === "sq" ? "Orari" : "Hours"}</p>
                  <p className="font-medium text-[#F6F4EE]">{demo.hoursLabel[lang]}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <div>
                  <p className="text-[11px] text-[#8FA59D]">{lang === "sq" ? "Telefoni" : "Phone"}</p>
                  <p className="font-mono font-medium text-[#F6F4EE]">{demo.phoneDisplay}</p>
                </div>
              </div>
              {demo.email ? (
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#D9B97E]" aria-hidden="true" />
                  <div>
                    <p className="text-[11px] text-[#8FA59D]">Email</p>
                    <p className="font-medium text-[#F6F4EE]">{demo.email}</p>
                  </div>
                </div>
              ) : null}
              {demo.website ? (
                <div className="flex items-start gap-3">
                  <Globe className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  <div>
                    <p className="text-[11px] text-[#8FA59D]">Website</p>
                    <a
                      href={demo.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-emerald-300 hover:underline"
                    >
                      {demo.website.replace(/^https?:\/\//, "")}
                    </a>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </section>

        {/* Services / Offers Grid */}
        <section className="mt-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-[22px] font-semibold tracking-tight text-[#F6F4EE] sm:text-[26px]">
                {lang === "sq" ? "Shërbimet & Ofertat" : "Services & Offerings"}
              </h2>
              <p className="mt-1 text-[13px] text-[#9EB3AB]">
                {lang === "sq"
                  ? "Zgjidhni çdo shërbim për të dërguar kërkesë ose për të rezervuar direkt."
                  : "Select any offering below to request a booking or message directly on WhatsApp."}
              </p>
            </div>

            {categories.length > 1 ? (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveCategory("all")}
                  className={[
                    "cursor-pointer rounded-full px-3 py-1 text-[12px] font-medium transition",
                    activeCategory === "all"
                      ? "bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-400/40"
                      : "bg-[#0F1715] text-[#9BB0A8] hover:text-[#F6F4EE]",
                  ].join(" ")}
                >
                  {lang === "sq" ? "Të gjitha" : "All"}
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={[
                      "cursor-pointer rounded-full px-3 py-1 text-[12px] font-medium transition",
                      activeCategory === cat
                        ? "bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-400/40"
                        : "bg-[#0F1715] text-[#9BB0A8] hover:text-[#F6F4EE]",
                    ].join(" ")}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {visibleServices.map((svc) => (
              <article
                key={svc.id}
                className="flex flex-col justify-between rounded-2xl border border-[#ECF5F1]/10 bg-[#0F1715] p-5 transition hover:border-emerald-400/35"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[16px] font-semibold text-[#F6F4EE]">{svc.name[lang]}</h3>
                    <span className="shrink-0 rounded-full border border-[#D9B97E]/30 bg-[#D9B97E]/12 px-2.5 py-0.5 font-mono text-[12px] font-semibold text-[#F5DFB0]">
                      {formatMoney(svc.price, demo.currency, svc.priceLabel, lang)}
                    </span>
                  </div>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#9EB3AB]">
                    {svc.summary[lang]}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#ECF5F1]/8 pt-3.5">
                  <span className="font-mono text-[11px] text-[#8FA59D]">
                    {svc.durationMin} min
                  </span>
                  <button
                    type="button"
                    onClick={() => openBookingDrawer(svc.id)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-emerald-400/35 bg-emerald-500/14 px-3 py-1.5 text-[12px] font-semibold text-emerald-100 transition hover:bg-emerald-500/28"
                  >
                    <span>{lang === "sq" ? "Rezervo" : "Select"}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Team Strip */}
        {demo.staff.length > 0 ? (
          <section className="mt-14 rounded-[26px] border border-[#ECF5F1]/10 bg-[#0F1715]/85 p-6">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#F6F4EE]">
              <Users className="h-4 w-4 text-[#D9B97E]" aria-hidden="true" />
              <span>
                {lang === "sq" ? `Ekipi i ${demo.shortName}` : `Meet the ${demo.shortName} Team`}
              </span>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              {demo.staff.map((member) => (
                <div
                  key={member}
                  className="inline-flex items-center gap-2.5 rounded-2xl border border-[#ECF5F1]/10 bg-[#0B1210] px-4 py-2.5"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-500/14 text-[12px] font-semibold text-emerald-200">
                    {member.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <p className="text-[13px] font-semibold text-[#F6F4EE]">{member}</p>
                    <p className="text-[11px] text-[#8FA59D]">{demo.terminology.staff[lang]}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <footer className="mt-12 border-t border-[#ECF5F1]/8 pt-5 text-[12px] text-[#8FA59D]">
          {demo.demoDisclaimer[lang]}
        </footer>
      </main>

      {/* Interactive Inquiry / Booking Drawer */}
      {drawerOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === "sq" ? "Rezervim i shpejtë" : "Quick Booking Inquiry"}
          className="fixed inset-0 z-50 flex items-center justify-end bg-black/70 backdrop-blur-sm"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col justify-between border-l border-[#ECF5F1]/12 bg-[#0F1715] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between border-b border-[#ECF5F1]/10 pb-4">
                <div>
                  <h2 className="text-[17px] font-semibold text-[#F6F4EE]">
                    {lang === "sq" ? "Kërkesë & Rezervim" : "Book or Request Info"}
                  </h2>
                  <p className="text-[12px] text-[#8FA59D]">{demo.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close"
                  className="cursor-pointer rounded-lg border border-[#ECF5F1]/10 p-1.5 text-[#9BB0A8] hover:text-[#F6F4EE]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {submittedRef ? (
                <div className="mt-6 rounded-2xl border border-emerald-400/35 bg-emerald-500/14 p-5">
                  <div className="flex items-center gap-2 text-emerald-200">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    <span className="font-semibold">
                      {lang === "sq" ? "Kërkesa u regjistrua!" : "Request confirmed!"}
                    </span>
                  </div>
                  <p className="mt-2 text-[13px] text-[#DCE6E2]">
                    {lang === "sq"
                      ? `Faleminderit ${clientName}. Referenca juaj është ${submittedRef} për ${selectedService?.name.sq}.`
                      : `Thanks ${clientName}. Your reference is ${submittedRef} for ${selectedService?.name.en}.`}
                  </p>
                  <a
                    href={buildWhatsAppHref(
                      demo,
                      `${waInquiryText} (${submittedRef}, ${clientName}${clientNote ? ` - ${clientNote}` : ""})`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-[13px] font-semibold text-[#06130E]"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {lang === "sq" ? "Dërgo edhe në WhatsApp" : "Continue on WhatsApp"}
                    </span>
                  </a>
                </div>
              ) : (
                <form onSubmit={handleSubmitInquiry} className="mt-5 space-y-4">
                  <div>
                    <label className="block text-[12px] font-medium text-[#C5D5CE]">
                      {lang === "sq" ? "Shërbimi" : "Service / Offering"}
                    </label>
                    <select
                      value={selectedServiceId}
                      onChange={(e) => setSelectedServiceId(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#ECF5F1]/14 bg-[#0B1210] px-3.5 py-2.5 text-[13px] text-[#F6F4EE]"
                    >
                      {demo.services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name[lang]} ({formatMoney(s.price, demo.currency, s.priceLabel, lang)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[#C5D5CE]">
                      {lang === "sq" ? "Emri dhe mbiemri" : "Full name"}
                    </label>
                    <input
                      type="text"
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder={demo.sampleSeed?.customers?.[0]?.name ?? "Alex Krasniqi"}
                      className="mt-1.5 w-full rounded-xl border border-[#ECF5F1]/14 bg-[#0B1210] px-3.5 py-2.5 text-[13px] text-[#F6F4EE]"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[#C5D5CE]">
                      {lang === "sq" ? "Telefoni / WhatsApp" : "Phone / WhatsApp"}
                    </label>
                    <input
                      type="tel"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      placeholder={demo.sampleSeed?.customers?.[0]?.phone ?? demo.phoneDisplay}
                      className="mt-1.5 w-full rounded-xl border border-[#ECF5F1]/14 bg-[#0B1210] px-3.5 py-2.5 text-[13px] text-[#F6F4EE]"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[#C5D5CE]">
                      {lang === "sq" ? "Shënim ose orar i preferuar" : "Preferred time or notes"}
                    </label>
                    <textarea
                      rows={3}
                      value={clientNote}
                      onChange={(e) => setClientNote(e.target.value)}
                      placeholder={
                        lang === "sq"
                          ? "P.sh. Nesër pasdite pas orës 14:00"
                          : "e.g., Tomorrow afternoon after 2:00 PM"
                      }
                      className="mt-1.5 w-full rounded-xl border border-[#ECF5F1]/14 bg-[#0B1210] px-3.5 py-2.5 text-[13px] text-[#F6F4EE]"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full cursor-pointer rounded-xl bg-emerald-500 px-4 py-3 text-[13px] font-semibold text-[#06130E] transition hover:bg-emerald-400"
                  >
                    {lang === "sq" ? "Konfirmo kërkesën" : "Submit Request"}
                  </button>
                </form>
              )}
            </div>

            <p className="text-[11px] text-[#8FA59D]">{demo.demoDisclaimer[lang]}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
