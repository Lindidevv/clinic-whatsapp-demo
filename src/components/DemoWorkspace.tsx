"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  MessageCircle,
  Radio,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { ClinicConfig, Lang } from "@/config/clinics";
import type { PipelineStep, SessionSnapshot } from "@/lib/store/types";
import type { MetaStatus } from "@/lib/whatsapp/meta";
import { ReceptionDashboard } from "./ReceptionDashboard";
import { ScenarioDock } from "./ScenarioDock";
import { SignalFibreCanvas } from "./SignalFibreCanvas";
import { WhatsAppPhone } from "./WhatsAppPhone";
import { WhatsAppStatusModal } from "./WhatsAppStatusModal";

interface ClinicSummary {
  slug: string;
  name: string;
  shortName: string;
  city: string;
}

interface DemoWorkspaceProps {
  initialClinic: ClinicConfig;
  clinics: ClinicSummary[];
}

interface SessionApiPayload {
  clinic: ClinicConfig;
  dates: string[];
  slotsByDate: Record<string, string[]>;
  state: SessionSnapshot;
  metaStatus: MetaStatus;
  storageMode: string;
  llmMode: "gemini" | "deterministic";
}

function getOrCreateBrowserSessionKey(clinicSlug: string): string {
  const storageKey = `clinic-wa-demo-session:${clinicSlug}`;
  try {
    const existing = window.localStorage.getItem(storageKey);
    if (existing && existing.startsWith("web:")) return existing;
    const created = `web:${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    window.localStorage.setItem(storageKey, created);
    return created;
  } catch {
    return `web:${clinicSlug}-sandbox`;
  }
}

export function DemoWorkspace({ initialClinic, clinics }: DemoWorkspaceProps) {
  const router = useRouter();
  const [clinic, setClinic] = useState<ClinicConfig>(initialClinic);
  const [lang, setLang] = useState<Lang>(initialClinic.defaultLang);
  const [sessionKey, setSessionKey] = useState<string>("");
  const [dates, setDates] = useState<string[]>([]);
  const [slotsByDate, setSlotsByDate] = useState<Record<string, string[]>>({});
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [snapshot, setSnapshot] = useState<SessionSnapshot | null>(null);
  const [metaStatus, setMetaStatus] = useState<MetaStatus>({
    configured: false,
    webhookPath: "/api/webhooks/whatsapp",
    phoneNumberIdSet: false,
    verifyTokenSet: false,
    appSecretSet: false,
    accessTokenSet: false,
  });
  const [storageMode, setStorageMode] = useState<string>("memory");
  const [engineUsed, setEngineUsed] = useState<"gemini" | "deterministic">("deterministic");
  const [isSending, setIsSending] = useState(false);
  const [lastTrace, setLastTrace] = useState<PipelineStep[]>([]);
  const [pulseKey, setPulseKey] = useState(0);
  const [lastResponseMs, setLastResponseMs] = useState<number>(145);
  const [highlightedAptId, setHighlightedAptId] = useState<string | null>(null);
  const [isUrgentPulse, setIsUrgentPulse] = useState(false);
  const [mobileTab, setMobileTab] = useState<"chat" | "desk">("chat");
  const [unreadDeskCount, setUnreadDeskCount] = useState(0);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [isTourRunning, setIsTourRunning] = useState(false);
  const [tourCaption, setTourCaption] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const tourRunIdRef = useRef(0);
  const sessionKeyRef = useRef("");
  const langRef = useRef<Lang>(lang);
  langRef.current = lang;

  const stopTour = useCallback(() => {
    tourRunIdRef.current += 1;
    setIsTourRunning(false);
    setTourCaption(null);
  }, []);

  // Subtle pointer-reactive studio ambient light (no React state re-renders)
  const handleStagePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    stageRef.current.style.setProperty("--spot-x", `${x}px`);
    stageRef.current.style.setProperty("--spot-y", `${y}px`);
  }, []);

  const loadSession = useCallback(
    async (slug: string, sKey: string, preferredLang?: Lang) => {
      const qs = new URLSearchParams({
        clinicSlug: slug,
        sessionKey: sKey,
        ...(preferredLang ? { lang: preferredLang } : {}),
      });
      try {
        const res = await fetch(`/api/session?${qs.toString()}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as SessionApiPayload;
        setClinic(data.clinic);
        setDates(data.dates);
        setSlotsByDate(data.slotsByDate);
        setSelectedDate((prev) => (prev && data.dates.includes(prev) ? prev : data.dates[0] ?? ""));
        setSnapshot(data.state);
        setMetaStatus(data.metaStatus);
        setStorageMode(data.storageMode);
        setEngineUsed(data.llmMode);
        if (data.state.session.lang) {
          setLang(data.state.session.lang);
        }
      } catch {
        setErrorBanner(
          preferredLang === "en"
            ? "Could not load demo session. Refresh the page to try again."
            : "Nuk u ngarkua sesioni i demos. Rifreskoni faqen për të provuar përsëri.",
        );
      }
    },
    [],
  );

  useEffect(() => {
    const key = getOrCreateBrowserSessionKey(initialClinic.slug);
    sessionKeyRef.current = key;
    setSessionKey(key);
    void loadSession(initialClinic.slug, key, initialClinic.defaultLang);
    return () => {
      tourRunIdRef.current += 1;
    };
  }, [initialClinic.slug, initialClinic.defaultLang, loadSession]);

  const sendMessage = useCallback(
    async (text: string, isManual = false): Promise<SessionSnapshot | null> => {
      if (isManual) stopTour();
      const sKey = sessionKeyRef.current;
      if (!sKey || !text.trim()) return null;

      setIsSending(true);
      setErrorBanner(null);
      const startedAt = performance.now();
      const previousSnapshot = snapshot;
      const prevAptUpdatedMap = new Map(
        (snapshot?.appointments ?? []).map((a) => [a.id, `${a.status}:${a.updatedAt}`]),
      );
      const previousHandoffIds = new Set((snapshot?.handoffs ?? []).map((h) => h.id));
      const optimisticId = `optimistic-${Date.now()}`;

      setSnapshot((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          messages: [
            ...prev.messages,
            {
              id: optimisticId,
              sessionId: prev.session.id,
              role: "patient",
              channel: "web",
              externalMessageId: null,
              text: text.trim(),
              quickReplies: [],
              pipelineTrace: [],
              createdAt: new Date().toISOString(),
            },
          ],
        };
      });

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clinicSlug: clinic.slug,
            sessionKey: sKey,
            text: text.trim(),
            lang: langRef.current,
          }),
        });

        if (!res.ok) {
          let errMsg =
            langRef.current === "en"
              ? "Could not send message. Please try again."
              : "Mesazhi nuk u dërgua. Ju lutem provoni përsëri.";
          try {
            const body = (await res.json()) as { error?: string };
            if (body.error) errMsg = body.error;
          } catch {
            // ignore JSON parse errors
          }
          setSnapshot(previousSnapshot);
          setErrorBanner(errMsg);
          return null;
        }

        const data = (await res.json()) as {
          reply: string;
          lang: Lang;
          quickReplies: Array<{ id: string; title: string; payload: string }>;
          pipelineTrace: PipelineStep[];
          engineUsed: "gemini" | "deterministic";
          state: SessionSnapshot;
        };

        const elapsed = Math.max(95, Math.round(performance.now() - startedAt));
        setLastResponseMs(elapsed);
        setEngineUsed(data.engineUsed);
        setLang(data.lang);
        setLastTrace(data.pipelineTrace);
        setPulseKey((k) => k + 1);
        setSnapshot(data.state);

        // Highlight only an appointment that was created or modified on THIS turn
        const changedApt = data.state.appointments.find((a) => {
          const prevSig = prevAptUpdatedMap.get(a.id);
          return (
            a.status !== "cancelled" &&
            (!prevSig || prevSig !== `${a.status}:${a.updatedAt}`)
          );
        });

        const newHandoff = data.state.handoffs.find((h) => !previousHandoffIds.has(h.id));
        setIsUrgentPulse(Boolean(newHandoff));

        if (changedApt) {
          setSelectedDate(changedApt.dateKey);
          setHighlightedAptId(changedApt.id);
          setUnreadDeskCount((n) => n + 1);
          window.setTimeout(() => setHighlightedAptId(null), 4000);
        } else if (newHandoff) {
          setUnreadDeskCount((n) => n + 1);
        }

        return data.state;
      } catch {
        setSnapshot(previousSnapshot);
        setErrorBanner(
          langRef.current === "en"
            ? "Connection issue. Please check your network and try again."
            : "Problem me lidhjen. Ju lutem provoni përsëri.",
        );
        return null;
      } finally {
        setIsSending(false);
      }
    },
    [clinic.slug, snapshot, stopTour],
  );

  const handleReset = useCallback(
    async (overrideLang?: Lang) => {
      stopTour();
      const sKey = sessionKeyRef.current;
      if (!sKey) return;
      const targetLang = overrideLang ?? langRef.current;
      const qs = new URLSearchParams({
        clinicSlug: clinic.slug,
        sessionKey: sKey,
        lang: targetLang,
      });
      const res = await fetch(`/api/session?${qs.toString()}`, { method: "DELETE" });
      if (!res.ok) return;
      const data = (await res.json()) as SessionApiPayload;
      setClinic(data.clinic);
      setDates(data.dates);
      setSlotsByDate(data.slotsByDate);
      setSelectedDate(data.dates[0] ?? "");
      setSnapshot(data.state);
      setLastTrace([]);
      setIsUrgentPulse(false);
      setHighlightedAptId(null);
      setUnreadDeskCount(0);
      setErrorBanner(null);
    },
    [clinic.slug, stopTour],
  );

  const handleToggleLanguage = async (nextLang: Lang) => {
    if (nextLang === lang) return;
    setLang(nextLang);
    langRef.current = nextLang;
    if ((snapshot?.messages.length ?? 0) <= 1) {
      await handleReset(nextLang);
    }
  };

  const handleAcknowledgeHandoff = async (handoffId: string) => {
    const res = await fetch(`/api/handoffs/${encodeURIComponent(handoffId)}`, {
      method: "PATCH",
    });
    if (!res.ok) return;
    setSnapshot((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        handoffs: prev.handoffs.map((h) =>
          h.id === handoffId ? { ...h, status: "acknowledged" } : h,
        ),
      };
    });
  };

  const handleToggleTour = async () => {
    if (isTourRunning) {
      stopTour();
      return;
    }

    const myRunId = tourRunIdRef.current + 1;
    tourRunIdRef.current = myRunId;
    setIsTourRunning(true);

    const isStillActive = () => tourRunIdRef.current === myRunId;
    const wait = (ms: number) =>
      new Promise<boolean>((resolve) => {
        window.setTimeout(() => resolve(isStillActive()), ms);
      });

    const activeLang = langRef.current;
    const primaryService = clinic.services[0];
    const primaryServiceName = primaryService?.name[activeLang] ?? clinic.terminology.bookingNoun[activeLang];
    const customerLabel = clinic.terminology.customer[activeLang];
    const tourName =
      clinic.sampleSeed?.customers?.[0]?.name ??
      (activeLang === "sq" ? "Lindi Sylqa" : "Elena Krasniqi");

    setTourCaption(
      activeLang === "sq"
        ? `Hapi 1/3: ${customerLabel} shkruan në WhatsApp jashtë orarit për ${primaryServiceName}...`
        : `Step 1/3: ${customerLabel} texts on WhatsApp after hours asking for ${primaryServiceName}...`,
    );

    const step1Msg =
      clinic.sector === "dental"
        ? activeLang === "sq"
          ? "Dua termin për pastrim dhëmbësh"
          : "I want to book teeth cleaning"
        : activeLang === "sq"
          ? `Dua ${clinic.terminology.bookingNoun.sq} për ${primaryServiceName}`
          : `I want to book ${primaryServiceName}`;

    const s1 = await sendMessage(step1Msg, false);
    if (!s1 || !isStillActive()) {
      setIsTourRunning(false);
      setTourCaption(null);
      return;
    }
    if (!(await wait(1400))) return;

    const latestAssistant = [...s1.messages].reverse().find((m) => m.role === "assistant");
    const firstSlotPayload = latestAssistant?.quickReplies[0]?.payload;
    if (!firstSlotPayload || !isStillActive()) {
      setIsTourRunning(false);
      setTourCaption(null);
      return;
    }

    setTourCaption(
      activeLang === "sq"
        ? `Hapi 2/3: Asistenti kontrollon oraret e lira dhe ${customerLabel.toLowerCase()} zgjedh orën...`
        : `Step 2/3: Assistant checks live availability and ${customerLabel.toLowerCase()} picks a slot...`,
    );

    const s2 = await sendMessage(firstSlotPayload, false);
    if (!s2 || !isStillActive()) {
      setIsTourRunning(false);
      setTourCaption(null);
      return;
    }
    if (!(await wait(1400))) return;

    setTourCaption(
      activeLang === "sq"
        ? `Hapi 3/3: ${customerLabel} jep emrin dhe rezervimi bllokohet direkt në kalendar!`
        : `Step 3/3: ${customerLabel} confirms name and the booking locks live onto the desk!`,
    );

    await sendMessage(tourName, false);
    if (isStillActive()) {
      setIsTourRunning(false);
      window.setTimeout(() => {
        if (tourRunIdRef.current === myRunId) {
          setTourCaption(null);
        }
      }, 3200);
    }
  };

  const handleQuickBookSlot = (dateKey: string, timeSlot: string) => {
    stopTour();
    setMobileTab("chat");
    const primaryServiceName = clinic.services[0]?.name[lang] ?? clinic.terminology.bookingNoun[lang];
    const msg =
      lang === "sq"
        ? `Dua ${primaryServiceName} më ${dateKey} në ${timeSlot}`
        : `Book ${primaryServiceName} on ${dateKey} at ${timeSlot}`;
    void sendMessage(msg, true);
  };

  const openHandoffsCount = (snapshot?.handoffs ?? []).filter((h) => h.status === "open").length;
  const mobileBadgeTotal = unreadDeskCount + openHandoffsCount;
  const busyDateKey = dates[0] ?? "2026-12-28";

  return (
    <div
      ref={stageRef}
      onPointerMove={handleStagePointerMove}
      className="stage-backdrop relative min-h-screen w-full"
    >
      {/* Interactive pointer-reactive studio spotlight (CSS variable driven, zero rerenders) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 hidden lg:block"
        style={{
          background:
            "radial-gradient(620px circle at var(--spot-x, 50%) var(--spot-y, 24%), rgba(16, 185, 129, 0.065), transparent 65%)",
        }}
      />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-[1440px] flex-col px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Compact Editorial Top Bar + 3-Second Clear Value Headline */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-3">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 font-semibold tracking-tight text-emerald-200">
              {clinic.shortName.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0">
              <h1 className="text-[20px] leading-[1.12] font-semibold tracking-[-0.03em] text-[#F6F4EE] sm:text-[24px]">
                {lang === "sq"
                  ? `${clinic.name}: WhatsApp direkt në kalendarin live`
                  : `${clinic.name}: WhatsApp straight to your live desk`}
              </h1>
              <p className="mt-0.5 text-[12px] text-[#9EB3AB] sm:text-[13px]">
                {lang === "sq"
                  ? `${clinic.terminology.customer.sq} shkruan majtas, asistenti 24/7 bllokon orarin djathtas pa dublime.`
                  : `${clinic.terminology.customer.en} texts on the left, the 24/7 assistant locks the confirmed slot on the right.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Multi-preset switcher (only shown for publicly listed demos) */}
            {clinics.length > 1 ? (
              <div className="flex items-center rounded-xl border border-[#ECF5F1]/10 bg-[#0F1715] p-1">
                {clinics.map((c) => {
                  const active = c.slug === clinic.slug;
                  return (
                    <button
                      key={c.slug}
                      type="button"
                      onClick={() => {
                        if (!active) router.push(`/demo/${c.slug}`);
                      }}
                      className={[
                        "cursor-pointer rounded-lg px-2.5 py-1 text-[12px] font-medium transition",
                        active
                          ? "bg-emerald-500/20 text-emerald-100"
                          : "text-[#8FA59D] hover:text-[#E6EEEB]",
                      ].join(" ")}
                    >
                      {c.shortName}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {/* Language Switcher SQ | EN */}
            <div
              className="flex items-center rounded-xl border border-[#ECF5F1]/10 bg-[#0F1715] p-1"
              role="group"
              aria-label="Language switch"
            >
              {(["sq", "en"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => void handleToggleLanguage(code)}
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

            {/* Meta WhatsApp Cloud API Status Pill */}
            <button
              type="button"
              onClick={() => setStatusModalOpen(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-400/28 bg-[#0F1715] px-3 py-1.5 text-[12px] font-medium text-[#E6EEEB] transition hover:border-emerald-400/55 hover:bg-[#15201D]"
            >
              <Radio className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span className="hidden sm:inline">
                {metaStatus.configured ? "WhatsApp API Live" : "Meta Cloud API Ready"}
              </span>
              <span className="sm:hidden">API</span>
            </button>
          </div>
        </header>

        {/* Interactive 1-Click Scenario Bar right above the stage (immediate discoverability) */}
        <div className="mb-3">
          <ScenarioDock
            clinic={clinic}
            lang={lang}
            isBusy={isSending || !sessionKey}
            isTourRunning={isTourRunning}
            busyDateKey={busyDateKey}
            onTriggerScenario={(msg) => {
              setMobileTab("chat");
              void sendMessage(msg, true);
            }}
            onToggleTour={() => void handleToggleTour()}
            onReset={() => void handleReset()}
          />
        </div>

        {/* Live Tour Narrator Banner */}
        {tourCaption ? (
          <div
            role="status"
            aria-live="polite"
            className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-[#D9B97E]/40 bg-[#1B1912]/95 px-4 py-2 text-[12px] font-medium text-[#F5DFB0]"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#D9B97E]" aria-hidden="true" />
              <span>{tourCaption}</span>
            </div>
            <button
              type="button"
              onClick={stopTour}
              className="cursor-pointer rounded-lg border border-[#D9B97E]/35 px-2.5 py-0.5 text-[11px] hover:bg-[#D9B97E]/20"
            >
              {lang === "sq" ? "Merr kontrollin" : "Take control"}
            </button>
          </div>
        ) : null}

        {/* Error Banner */}
        {errorBanner ? (
          <div
            role="alert"
            className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-rose-400/35 bg-rose-500/12 px-4 py-2 text-[12px] text-rose-100"
          >
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="cursor-pointer rounded-md border border-rose-400/30 px-2 py-0.5 text-[11px] font-medium hover:bg-rose-500/20"
            >
              {lang === "sq" ? "Mbyll" : "Dismiss"}
            </button>
          </div>
        ) : null}

        {/* Mobile Tab Switcher (< 1024px) */}
        <div className="mb-3 grid grid-cols-2 gap-2 rounded-xl border border-[#ECF5F1]/10 bg-[#0F1715] p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab("chat")}
            className={[
              "flex cursor-pointer items-center justify-center gap-2 rounded-lg py-2 text-[13px] font-semibold transition",
              mobileTab === "chat" ? "bg-emerald-500/20 text-emerald-100" : "text-[#9BB0A8]",
            ].join(" ")}
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            WhatsApp
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileTab("desk");
              setUnreadDeskCount(0);
            }}
            className={[
              "flex cursor-pointer items-center justify-center gap-2 rounded-lg py-2 text-[13px] font-semibold transition",
              mobileTab === "desk" ? "bg-emerald-500/20 text-emerald-100" : "text-[#9BB0A8]",
            ].join(" ")}
          >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            <span>{clinic.terminology.deskTitle[lang]}</span>
            {mobileBadgeTotal > 0 ? (
              <span
                className={[
                  "rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                  openHandoffsCount > 0
                    ? "bg-rose-500 text-white"
                    : "bg-emerald-400 text-[#06130E]",
                ].join(" ")}
              >
                {mobileBadgeTotal}
              </span>
            ) : null}
          </button>
        </div>

        {/* Main 3-Zone Interactive Stage */}
        <main className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[392px_196px_minmax(0,1fr)] xl:grid-cols-[400px_216px_minmax(0,1fr)]">
          {/* Left: Sculpted Interactive WhatsApp Phone */}
          <div className={mobileTab === "chat" ? "block" : "hidden lg:block"}>
            <WhatsAppPhone
              clinic={clinic}
              lang={lang}
              messages={snapshot?.messages ?? []}
              isSending={isSending}
              onSendMessage={(text, manual) => void sendMessage(text, manual)}
              onUserInteract={stopTour}
            />
          </div>

          {/* Center: Luminous Optical Signal Fibre Bridge */}
          <div className="flex flex-col justify-center lg:pt-6">
            <SignalFibreCanvas
              lang={lang}
              trace={lastTrace}
              pulseKey={pulseKey}
              isProcessing={isSending}
              isUrgent={isUrgentPulse}
            />
          </div>

          {/* Right: Clear Confirmed-First Clinic Reception Desk */}
          <div className={mobileTab === "desk" ? "block" : "hidden lg:block"}>
            <ReceptionDashboard
              clinic={clinic}
              lang={lang}
              dates={dates}
              slotsByDate={slotsByDate}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              appointments={snapshot?.appointments ?? []}
              handoffs={snapshot?.handoffs ?? []}
              lastResponseMs={lastResponseMs}
              engineLabel={engineUsed === "gemini" ? "Gemini 2.5 Flash" : "Instant Engine"}
              highlightedAppointmentId={highlightedAptId}
              onAcknowledgeHandoff={(id) => void handleAcknowledgeHandoff(id)}
              onQuickBookSlot={handleQuickBookSlot}
            />
          </div>
        </main>

        {/* Below-the-Fold Pitch Strip */}
        <footer className="mt-10 border-t border-[#ECF5F1]/8 pt-7 pb-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/12 text-emerald-300">
                <Clock3 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[14px] font-semibold text-[#F6F4EE]">
                  {lang === "sq" ? "Përgjigje 24/7 jashtë orarit" : "24/7 after-hours capture"}
                </h2>
                <p className="mt-1 text-[13px] leading-relaxed text-[#9EB3AB]">
                  {lang === "sq"
                    ? "Mesazhet në mbrëmje ose në fundjavë kthehen në rezervime të konfirmuara pa pritur mëngjesin."
                    : "After-hours and weekend inquiries lock into verified calendar slots without waiting for morning staff."}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D9B97E]/30 bg-[#D9B97E]/12 text-[#EBD09B]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[14px] font-semibold text-[#F6F4EE]">
                  {clinic.escalationMode === "clinical-urgent"
                    ? lang === "sq"
                      ? "Zero dublime dhe siguri klinike"
                      : "Zero double-booking and triage safety"
                    : lang === "sq"
                      ? "Zero dublime dhe njoftim prioritar"
                      : "Zero double-booking and priority handoff"}
                </h2>
                <p className="mt-1 text-[13px] leading-relaxed text-[#9EB3AB]">
                  {clinic.escalationMode === "clinical-urgent"
                    ? lang === "sq"
                      ? "Oraret e zëna bllokohen automatikisht, kurse rastet me dhimbje urgjente njoftojnë menjëherë recepsionin."
                      : "Occupied and overlapping slots are blocked server-side, while acute pain escalates straight to your human team."
                    : lang === "sq"
                      ? "Oraret e zëna bllokohen automatikisht, kurse kërkesat urgjente kalojnë menjëherë te ekipi juaj."
                      : "Occupied slots are blocked server-side, while urgent or high-value requests escalate straight to your team."}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#ECF5F1]/14 bg-[#15201D] text-[#D5E1DC]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[14px] font-semibold text-[#F6F4EE]">
                  {lang === "sq" ? "Instalohet me numrin tuaj në WhatsApp" : "Connects to your real WhatsApp number"}
                </h2>
                <p className="mt-1 text-[13px] leading-relaxed text-[#9EB3AB]">
                  {lang === "sq"
                    ? `Shërbimet, ekipi dhe orari i ${clinic.shortName} lidhen direkt me Meta WhatsApp Cloud API brenda 15 minutash.`
                    : `${clinic.shortName}'s services, team, and hours plug directly into Meta's official WhatsApp Business Cloud API in minutes.`}
                </p>
              </div>
            </div>
          </div>
        </footer>
      </div>

      <WhatsAppStatusModal
        open={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        lang={lang}
        metaStatus={metaStatus}
        storageMode={storageMode}
      />
    </div>
  );
}
