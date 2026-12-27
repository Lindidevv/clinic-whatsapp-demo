"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, MessageCircle, Radio } from "lucide-react";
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
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const tourCancelledRef = useRef(false);
  const sessionKeyRef = useRef("");
  const langRef = useRef<Lang>(lang);
  langRef.current = lang;

  const stopTour = useCallback(() => {
    tourCancelledRef.current = true;
    setIsTourRunning(false);
  }, []);

  const loadSession = useCallback(
    async (slug: string, sKey: string, preferredLang?: Lang) => {
      const qs = new URLSearchParams({
        clinicSlug: slug,
        sessionKey: sKey,
        ...(preferredLang ? { lang: preferredLang } : {}),
      });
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
    },
    [],
  );

  useEffect(() => {
    const key = getOrCreateBrowserSessionKey(initialClinic.slug);
    sessionKeyRef.current = key;
    setSessionKey(key);
    void loadSession(initialClinic.slug, key, initialClinic.defaultLang);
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
      const previousAptIds = new Set((snapshot?.appointments ?? []).map((a) => a.id));
      const previousHandoffIds = new Set((snapshot?.handoffs ?? []).map((h) => h.id));
      const optimisticId = `optimistic-${Date.now()}`;

      // Optimistically render patient bubble immediately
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

        // Highlight newly created or updated appointment and jump calendar to its day
        const newOrChangedApt =
          data.state.appointments.find((a) => !previousAptIds.has(a.id)) ??
          data.state.appointments.find((a) => a.status === "rescheduled");

        const newHandoff = data.state.handoffs.find((h) => !previousHandoffIds.has(h.id));
        setIsUrgentPulse(Boolean(newHandoff));

        if (newOrChangedApt) {
          setSelectedDate(newOrChangedApt.dateKey);
          setHighlightedAptId(newOrChangedApt.id);
          setUnreadDeskCount((n) => n + 1);
          window.setTimeout(() => setHighlightedAptId(null), 3500);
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
    },
    [clinic.slug, stopTour],
  );

  const handleToggleLanguage = async (nextLang: Lang) => {
    if (nextLang === lang) return;
    setLang(nextLang);
    langRef.current = nextLang;
    // If conversation is still only the initial welcome message, refresh welcome in the new language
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

    tourCancelledRef.current = false;
    setIsTourRunning(true);

    const wait = (ms: number) =>
      new Promise<boolean>((resolve) => {
        window.setTimeout(() => resolve(!tourCancelledRef.current), ms);
      });

    const activeLang = langRef.current;
    const step1Msg =
      activeLang === "sq"
        ? "Dua termin për pastrim dhëmbësh"
        : "I want to book teeth cleaning";

    const s1 = await sendMessage(step1Msg, false);
    if (!s1 || tourCancelledRef.current) {
      setIsTourRunning(false);
      return;
    }
    if (!(await wait(1400))) return;

    const latestAssistant = [...s1.messages].reverse().find((m) => m.role === "assistant");
    const firstSlotPayload = latestAssistant?.quickReplies[0]?.payload;
    if (!firstSlotPayload || tourCancelledRef.current) {
      setIsTourRunning(false);
      return;
    }

    const s2 = await sendMessage(firstSlotPayload, false);
    if (!s2 || tourCancelledRef.current) {
      setIsTourRunning(false);
      return;
    }
    if (!(await wait(1400))) return;

    await sendMessage(activeLang === "sq" ? "Lindi Sylqa" : "Elena Krasniqi", false);
    setIsTourRunning(false);
  };

  const handleQuickBookSlot = (dateKey: string, timeSlot: string) => {
    stopTour();
    setMobileTab("chat");
    const msg =
      lang === "sq"
        ? `Dua pastrim dhëmbësh më ${dateKey} në ${timeSlot}`
        : `Book teeth cleaning on ${dateKey} at ${timeSlot}`;
    void sendMessage(msg, true);
  };

  const openHandoffsCount = (snapshot?.handoffs ?? []).filter((h) => h.status === "open").length;

  return (
    <div className="stage-backdrop min-h-screen w-full">
      <div className="mx-auto flex min-h-screen max-w-[1440px] flex-col px-4 py-4 sm:px-6 lg:px-8">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15 font-semibold tracking-tight text-emerald-200">
                {clinic.shortName.slice(0, 2).toUpperCase()}
              </span>
              <div>
                <h1 className="text-[20px] font-semibold tracking-[-0.03em] text-[#F6F4EE] sm:text-[22px]">
                  {clinic.name}
                </h1>
                <p className="text-[12px] text-[#9BB0A8]">
                  {lang === "sq"
                    ? "Demo live 2-minutëshe · WhatsApp në kalendarin e klinikës"
                    : "2-minute live demo · WhatsApp messages straight to the clinic desk"}
                </p>
              </div>
            </div>

            {/* Multi-clinic preset switcher */}
            <div className="flex items-center rounded-xl border border-[#ECF5F1]/10 bg-[#111917] p-1">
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
                        ? "bg-emerald-500/18 text-emerald-100"
                        : "text-[#8FA59D] hover:text-[#E6EEEB]",
                    ].join(" ")}
                  >
                    {c.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Language Switcher SQ | EN */}
            <div
              className="flex items-center rounded-xl border border-[#ECF5F1]/10 bg-[#111917] p-1"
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
                      ? "bg-[#F6F4EE] text-[#090E0D]"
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
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-400/25 bg-[#111917] px-3 py-1.5 text-[12px] font-medium text-[#E6EEEB] transition hover:border-emerald-400/50 hover:bg-[#16211E]"
            >
              <Radio className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span className="hidden sm:inline">
                {metaStatus.configured ? "WhatsApp API Live" : "Meta Cloud API Ready"}
              </span>
              <span className="sm:hidden">API</span>
            </button>
          </div>
        </header>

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
        <div className="mb-3 grid grid-cols-2 gap-2 rounded-xl border border-[#ECF5F1]/10 bg-[#111917] p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab("chat")}
            className={[
              "flex cursor-pointer items-center justify-center gap-2 rounded-lg py-2 text-[13px] font-semibold transition",
              mobileTab === "chat"
                ? "bg-emerald-500/20 text-emerald-100"
                : "text-[#9BB0A8]",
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
              mobileTab === "desk"
                ? "bg-emerald-500/20 text-emerald-100"
                : "text-[#9BB0A8]",
            ].join(" ")}
          >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            <span>{lang === "sq" ? "Kalendari" : "Clinic Desk"}</span>
            {unreadDeskCount > 0 || openHandoffsCount > 0 ? (
              <span
                className={[
                  "rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums",
                  openHandoffsCount > 0
                    ? "bg-rose-500 text-white"
                    : "bg-emerald-400 text-[#06130E]",
                ].join(" ")}
              >
                {Math.max(unreadDeskCount, openHandoffsCount)}
              </span>
            ) : null}
          </button>
        </div>

        {/* Main 3-Zone Interactive Stage */}
        <main className="grid flex-1 grid-cols-1 items-stretch gap-4 lg:grid-cols-[380px_190px_minmax(0,1fr)] xl:grid-cols-[392px_210px_minmax(0,1fr)]">
          {/* Left: Interactive WhatsApp Phone */}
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

          {/* Center: Live Luminous Signal Fibre Bridge */}
          <div className="flex flex-col justify-center">
            <SignalFibreCanvas
              trace={lastTrace}
              pulseKey={pulseKey}
              isProcessing={isSending}
              isUrgent={isUrgentPulse}
            />
          </div>

          {/* Right: Morphing Live Reception Dashboard */}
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

        {/* Bottom 1-Click Scenario & Auto-Tour Dock */}
        <div className="mt-4">
          <ScenarioDock
            lang={lang}
            isBusy={isSending || !sessionKey}
            isTourRunning={isTourRunning}
            onTriggerScenario={(msg) => {
              setMobileTab("chat");
              void sendMessage(msg, true);
            }}
            onToggleTour={() => void handleToggleTour()}
            onReset={() => void handleReset()}
          />
        </div>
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
