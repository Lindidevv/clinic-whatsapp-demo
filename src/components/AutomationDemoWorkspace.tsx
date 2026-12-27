"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  FileCheck2,
  FileWarning,
  FolderKanban,
  MessageCircle,
  Send,
  Sparkles,
  UserCheck,
  Workflow,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type DemoConfig, type Lang, formatMoney } from "@/config/clinics";
import type { PipelineStep, QuickReply, StoredMessage } from "@/lib/store/types";
import { CountUpMetric } from "./CountUpMetric";
import { ScenarioDock } from "./ScenarioDock";
import { SignalFibreCanvas, type SignalStageConfig } from "./SignalFibreCanvas";
import { WhatsAppPhone } from "./WhatsAppPhone";

interface ClinicSummary {
  slug: string;
  name: string;
  shortName: string;
  city: string;
}

interface AutomationDemoWorkspaceProps {
  demo: DemoConfig;
  clinics: ClinicSummary[];
}

interface MatterCard {
  id: string;
  code: string;
  clientName: string;
  clientContact: string;
  topic: string;
  stage: "new" | "collecting" | "ready";
  collectedDocs: string[];
  missingDocs: string[];
  priority: "urgent" | "normal";
  reminderSent?: boolean;
}

interface AutomationAlert {
  id: string;
  clientName: string;
  reason: string;
  status: "open" | "acknowledged";
}

const AUTOMATION_STAGES: SignalStageConfig[] = [
  {
    stage: "received",
    label: { sq: "Kërkesa hyn", en: "Intake In" },
    idleHint: { sq: "WhatsApp / Portal", en: "WhatsApp / Portal" },
    Icon: MessageCircle,
  },
  {
    stage: "intent",
    label: { sq: "Nxjerrja AI", en: "AI Extract" },
    idleHint: { sq: "Fusha & dokumente", en: "Fields & documents" },
    Icon: Cpu,
  },
  {
    stage: "tool_exec",
    label: { sq: "Kontrolli i listës", en: "Doc Checklist" },
    idleHint: { sq: "Gjen çfarë mungon", en: "Flags missing items" },
    Icon: ClipboardCheck,
  },
  {
    stage: "calendar_sync",
    label: { sq: "CRM & Njoftime", en: "CRM & Alerts" },
    idleHint: { sq: "Përditësohet live", en: "Live pipeline sync" },
    Icon: FolderKanban,
  },
];

function buildInitialMatters(demo: DemoConfig, lang: Lang): MatterCard[] {
  const customers = demo.sampleSeed?.customers ?? [
    { name: "Driton Berisha", phone: demo.phoneDisplay },
    { name: "Sarah Mitchell", phone: demo.phoneDisplay },
  ];
  const first = demo.services[0]!;
  const second = demo.services[1] ?? first;

  if (demo.sampleSeed?.automationItems && demo.sampleSeed.automationItems.length > 0) {
    return demo.sampleSeed.automationItems.map((item, idx) => ({
      id: `mat-seed-${idx + 1}`,
      code: `M-${201 + idx}`,
      clientName: item.clientName,
      clientContact: item.clientContact ?? customers[idx]?.phone ?? demo.phoneDisplay,
      topic: item.topic,
      stage: item.stage,
      collectedDocs: [...item.collectedDocs],
      missingDocs: [...item.missingDocs],
      priority: item.priority,
    }));
  }

  return [
    {
      id: "mat-seed-1",
      code: "M-201",
      clientName: customers[0]?.name ?? "Driton Berisha",
      clientContact: customers[0]?.phone ?? demo.phoneDisplay,
      topic: first.name[lang],
      stage: "collecting",
      collectedDocs:
        lang === "sq" ? ["ID e biznesit", "Kontrata fillestare"] : ["Business ID", "Signed engagement"],
      missingDocs:
        lang === "sq"
          ? ["Faturat e tremujorit", "Pasqyra bankare"]
          : ["Quarterly invoices", "Bank statement export"],
      priority: "normal",
    },
    {
      id: "mat-seed-2",
      code: "M-202",
      clientName: customers[1]?.name ?? "Sarah Mitchell",
      clientContact: customers[1]?.phone ?? demo.phoneDisplay,
      topic: second.name[lang],
      stage: "ready",
      collectedDocs:
        lang === "sq"
          ? ["Regjistrimi", "Pasqyrat financiare", "Autorizimi"]
          : ["Registration", "Financial statements", "Authorization"],
      missingDocs: [],
      priority: "normal",
    },
  ];
}

function buildWelcomeMessage(demo: DemoConfig, lang: Lang): StoredMessage {
  const first = demo.services[0]!;
  const quickReplies: QuickReply[] =
    lang === "sq"
      ? [
          {
            id: "auto-qr-1",
            title: `Fillo ${first.name.sq}`.slice(0, 20),
            payload: `Dua të filloj ${first.name.sq} dhe të dërgoj dokumentet`,
          },
          {
            id: "auto-qr-2",
            title: "Dërgo dokumentet",
            payload: "Po dërgoj faturat e tremujorit dhe pasqyrën bankare",
          },
          {
            id: "auto-qr-3",
            title: "Afat urgjent",
            payload: "Kam një afat urgjent këtë javë dhe dua të flas me këshilltar",
          },
        ]
      : [
          {
            id: "auto-qr-1",
            title: `Start ${first.name.en}`.slice(0, 20),
            payload: `I want to start ${first.name.en} and submit my documents`,
          },
          {
            id: "auto-qr-2",
            title: "Submit missing docs",
            payload: "Sending the quarterly statements and bank export now",
          },
          {
            id: "auto-qr-3",
            title: "Urgent deadline",
            payload: "I have an urgent filing deadline this week and need an advisor",
          },
        ];

  return {
    id: `auto-welcome-${lang}`,
    sessionId: "automation-sandbox",
    role: "assistant",
    channel: "web",
    externalMessageId: null,
    text: demo.welcomeMessage[lang],
    quickReplies,
    pipelineTrace: [],
    createdAt: new Date().toISOString(),
  };
}

export function AutomationDemoWorkspace({ demo, clinics }: AutomationDemoWorkspaceProps) {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>(demo.defaultLang);
  const [messages, setMessages] = useState<StoredMessage[]>(() => [
    buildWelcomeMessage(demo, demo.defaultLang),
  ]);
  const [matters, setMatters] = useState<MatterCard[]>(() =>
    buildInitialMatters(demo, demo.defaultLang),
  );
  const [alerts, setAlerts] = useState<AutomationAlert[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [lastTrace, setLastTrace] = useState<PipelineStep[]>([]);
  const [pulseKey, setPulseKey] = useState(0);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [isUrgentPulse, setIsUrgentPulse] = useState(false);
  const [mobileTab, setMobileTab] = useState<"chat" | "desk">("chat");
  const [unreadCount, setUnreadCount] = useState(0);
  const [isTourRunning, setIsTourRunning] = useState(false);
  const [tourCaption, setTourCaption] = useState<string | null>(null);

  const nextCodeRef = useRef(203);
  const tourRunIdRef = useRef(0);
  const langRef = useRef<Lang>(lang);
  langRef.current = lang;

  const stopTour = useCallback(() => {
    tourRunIdRef.current += 1;
    setIsTourRunning(false);
    setTourCaption(null);
  }, []);

  const handleReset = useCallback(
    (overrideLang?: Lang) => {
      stopTour();
      const targetLang = overrideLang ?? langRef.current;
      nextCodeRef.current = 203;
      setMessages([buildWelcomeMessage(demo, targetLang)]);
      setMatters(buildInitialMatters(demo, targetLang));
      setAlerts([]);
      setLastTrace([]);
      setIsUrgentPulse(false);
      setHighlightedId(null);
      setUnreadCount(0);
    },
    [demo, stopTour],
  );

  const handleToggleLanguage = (nextLang: Lang) => {
    if (nextLang === lang) return;
    setLang(nextLang);
    langRef.current = nextLang;
    if (messages.length <= 1) {
      handleReset(nextLang);
    }
  };

  const sendMessage = useCallback(
    async (text: string, isManual = false) => {
      if (isManual) stopTour();
      const trimmed = text.trim();
      if (!trimmed) return;

      const activeLang = langRef.current;
      setIsSending(true);
      setMessages((prev) => [
        ...prev,
        {
          id: `auto-u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sessionId: "automation-sandbox",
          role: "patient",
          channel: "web",
          externalMessageId: null,
          text: trimmed,
          quickReplies: [],
          pipelineTrace: [],
          createdAt: new Date().toISOString(),
        },
      ]);

      await new Promise((r) => window.setTimeout(r, 240));

      const lower = trimmed.toLowerCase();
      const isUrgent = /(urgjent|urgent|deadline|afat|këshilltar|keshilltar|advisor|human|asap)/i.test(
        lower,
      );
      const isDocSubmission = /(fatur|pasqyr|bank|statement|invoice|export|upload|sending|dërgoj|dergoj|doc)/i.test(
        lower,
      );
      const isPricingFaq = /(çmim|cmim|price|fee|package|pako|hours|orar)/i.test(lower);

      let replyText = "";
      let quickReplies: QuickReply[] = [];
      let trace: PipelineStep[] = [];
      let urgentNow = false;

      if (isUrgent) {
        urgentNow = true;
        const clientName = demo.sampleSeed?.customers?.[0]?.name ?? "Priority Client";
        setAlerts((prev) => [
          {
            id: `al-${Date.now()}`,
            clientName,
            reason: trimmed.slice(0, 120),
            status: "open",
          },
          ...prev,
        ]);
        setUnreadCount((n) => n + 1);
        replyText =
          activeLang === "sq"
            ? `Sapo e shënova kërkesën me prioritet të lartë te ${demo.name}. Një ${demo.terminology.staff.sq.toLowerCase()} u njoftua menjëherë me të dhënat e dosjes.`
            : `Flagged as high priority for ${demo.name}. A ${demo.terminology.staff.en.toLowerCase()} was alerted immediately with your file summary.`;
        quickReplies = [
          {
            id: "auto-u-docs",
            title: activeLang === "sq" ? "Dërgo dokumentet" : "Submit missing docs",
            payload:
              activeLang === "sq"
                ? "Po dërgoj faturat e tremujorit dhe pasqyrën bankare"
                : "Sending the quarterly statements and bank export now",
          },
        ];
        trace = [
          { stage: "received", label: "Intake In", detail: trimmed.slice(0, 42), ms: 15 },
          { stage: "intent", label: "Urgent Triage", detail: "deadline_escalation", ms: 44 },
          { stage: "tool_exec", label: "notify_advisor", detail: "Priority alert raised", ms: 82 },
          { stage: "calendar_sync", label: "Board Alerted", detail: "Advisor queue live", ms: 112 },
        ];
      } else if (isPricingFaq) {
        const lines = demo.services
          .map(
            (s) =>
              `• ${s.name[activeLang]}: ${formatMoney(s.price, demo.currency, s.priceLabel, activeLang)}`,
          )
          .join("\n");
        replyText =
          activeLang === "sq"
            ? `Shërbimet dhe pakot në ${demo.name}:\n${lines}\n\nOrari: ${demo.hoursLabel.sq}`
            : `Services & packages at ${demo.name}:\n${lines}\n\nHours: ${demo.hoursLabel.en}`;
        trace = [
          { stage: "received", label: "Intake In", detail: trimmed.slice(0, 42), ms: 13 },
          { stage: "intent", label: "Catalog FAQ", detail: "list_packages", ms: 38 },
          { stage: "tool_exec", label: "package_lookup", detail: `${demo.services.length} offers`, ms: 64 },
          { stage: "calendar_sync", label: "Answered", detail: demo.shortName, ms: 90 },
        ];
      } else if (isDocSubmission) {
        let updatedCode = "M-201";
        let updatedId = "";
        setMatters((prev) => {
          const targetIdx = prev.findIndex((m) => m.missingDocs.length > 0);
          if (targetIdx === -1) return prev;
          const target = prev[targetIdx]!;
          updatedCode = target.code;
          updatedId = target.id;
          const next = [...prev];
          next[targetIdx] = {
            ...target,
            collectedDocs: [...target.collectedDocs, ...target.missingDocs],
            missingDocs: [],
            stage: "ready",
          };
          return next;
        });
        if (updatedId) {
          setHighlightedId(updatedId);
          window.setTimeout(() => setHighlightedId(null), 4000);
        }
        setUnreadCount((n) => n + 1);
        replyText =
          activeLang === "sq"
            ? `Dokumentet u verifikuan dhe u bashkëngjitën në dosjen ${updatedCode}. Të gjitha pikat e listës janë 100% të plotësuara — dosja kaloi në "Gati për shqyrtim".`
            : `Documents verified and attached to file ${updatedCode}. Checklist is now 100% complete — moved automatically to "Ready for Review".`;
        trace = [
          { stage: "received", label: "Intake In", detail: "Attachments received", ms: 16 },
          { stage: "intent", label: "AI Extract", detail: "2 documents matched", ms: 52 },
          { stage: "tool_exec", label: "verify_checklist", detail: `${updatedCode} → 100%`, ms: 94 },
          { stage: "calendar_sync", label: "CRM Updated", detail: "Moved to Ready", ms: 128 },
        ];
      } else {
        const matchedSvc =
          demo.services.find((s) =>
            s.keywords.some((kw) => lower.includes(kw)) ||
            lower.includes(s.name.en.toLowerCase()) ||
            lower.includes(s.name.sq.toLowerCase()),
          ) ?? demo.services[0]!;
        const code = `M-${nextCodeRef.current++}`;
        const id = `mat-${Date.now()}`;
        const clientName =
          activeLang === "sq" ? "Gentian Hoxha" : "Besnik Krasniqi";
        const newCard: MatterCard = {
          id,
          code,
          clientName,
          clientContact: demo.phoneDisplay,
          topic: matchedSvc.name[activeLang],
          stage: "collecting",
          collectedDocs: [activeLang === "sq" ? "Kërkesa fillestare" : "Initial intake brief"],
          missingDocs:
            activeLang === "sq"
              ? ["ID e biznesit", "Pasqyra e fundit"]
              : ["Entity ID / Tax EIN", "Latest financial export"],
          priority: "normal",
        };
        setMatters((prev) => [newCard, ...prev]);
        setHighlightedId(id);
        setUnreadCount((n) => n + 1);
        window.setTimeout(() => setHighlightedId(null), 4000);

        replyText =
          activeLang === "sq"
            ? `Dosja ${code} u hap automatikisht për ${matchedSvc.name.sq}.\nPër të vazhduar, na dërgoni këtu:\n• ${newCard.missingDocs.join("\n• ")}`
            : `File ${code} opened automatically for ${matchedSvc.name.en}.\nTo complete onboarding, reply here with:\n• ${newCard.missingDocs.join("\n• ")}`;
        quickReplies = [
          {
            id: "auto-send-docs",
            title: activeLang === "sq" ? "Dërgo dokumentet" : "Send missing docs",
            payload:
              activeLang === "sq"
                ? "Po dërgoj faturat e tremujorit dhe pasqyrën bankare"
                : "Sending the quarterly statements and bank export now",
          },
        ];
        trace = [
          { stage: "received", label: "Intake In", detail: trimmed.slice(0, 42), ms: 14 },
          { stage: "intent", label: "AI Extract", detail: matchedSvc.id, ms: 48 },
          { stage: "tool_exec", label: "create_matter", detail: `${code} · 2 docs needed`, ms: 88 },
          { stage: "calendar_sync", label: "CRM Synced", detail: "Checklist active", ms: 122 },
        ];
      }

      setIsUrgentPulse(urgentNow);
      setLastTrace(trace);
      setPulseKey((k) => k + 1);
      setMessages((prev) => [
        ...prev,
        {
          id: `auto-a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sessionId: "automation-sandbox",
          role: "assistant",
          channel: "web",
          externalMessageId: null,
          text: replyText,
          quickReplies,
          pipelineTrace: trace,
          createdAt: new Date().toISOString(),
        },
      ]);
      setIsSending(false);
    },
    [demo, stopTour],
  );

  const handleSendReminder = (matter: MatterCard) => {
    setMatters((prev) =>
      prev.map((m) => (m.id === matter.id ? { ...m, reminderSent: true } : m)),
    );
    setMessages((prev) => [
      ...prev,
      {
        id: `auto-rem-${Date.now()}`,
        sessionId: "automation-sandbox",
        role: "assistant",
        channel: "web",
        externalMessageId: null,
        text:
          lang === "sq"
            ? `Kujtesë automatike për ${matter.clientName} (${matter.code}): Na mungojnë ende ${matter.missingDocs.join(", ")}. Mund t'i dërgoni direkt këtu.`
            : `Automated reminder for ${matter.clientName} (${matter.code}): Still awaiting ${matter.missingDocs.join(", ")}. Reply here to upload.`,
        quickReplies: [
          {
            id: `rem-reply-${matter.id}`,
            title: lang === "sq" ? "Dërgo tani" : "Upload docs now",
            payload:
              lang === "sq"
                ? "Po dërgoj faturat e tremujorit dhe pasqyrën bankare"
                : "Sending the quarterly statements and bank export now",
          },
        ],
        pipelineTrace: [],
        createdAt: new Date().toISOString(),
      },
    ]);
  };

  const handleToggleTour = async () => {
    if (isTourRunning) {
      stopTour();
      return;
    }
    const myRunId = tourRunIdRef.current + 1;
    tourRunIdRef.current = myRunId;
    setIsTourRunning(true);
    const active = () => tourRunIdRef.current === myRunId;
    const wait = (ms: number) =>
      new Promise<boolean>((resolve) => window.setTimeout(() => resolve(active()), ms));

    const l = langRef.current;
    const first = demo.services[0]!;
    setTourCaption(
      l === "sq"
        ? `Hapi 1/2: Klienti fillon kërkesën për ${first.name.sq} dhe AI gjeneron listën e dokumenteve...`
        : `Step 1/2: Client starts ${first.name.en} intake and AI opens a tracked checklist...`,
    );
    await sendMessage(
      l === "sq"
        ? `Dua të filloj ${first.name.sq} dhe të dërgoj dokumentet`
        : `I want to start ${first.name.en} and submit my documents`,
      false,
    );
    if (!(await wait(1600))) return;

    setTourCaption(
      l === "sq"
        ? "Hapi 2/2: Klienti dërgon dokumentet dhe dosja kalon automatikisht në Gati!"
        : "Step 2/2: Client submits missing documents and the file advances automatically to Ready!",
    );
    await sendMessage(
      l === "sq"
        ? "Po dërgoj faturat e tremujorit dhe pasqyrën bankare"
        : "Sending the quarterly statements and bank export now",
      false,
    );

    if (active()) {
      setIsTourRunning(false);
      window.setTimeout(() => {
        if (tourRunIdRef.current === myRunId) setTourCaption(null);
      }, 3000);
    }
  };

  const completionPct = useMemo(() => {
    const collected = matters.reduce((s, m) => s + m.collectedDocs.length, 0);
    const missing = matters.reduce((s, m) => s + m.missingDocs.length, 0);
    const total = collected + missing;
    return total > 0 ? Math.round((collected / total) * 100) : 100;
  }, [matters]);

  const missingAlertCount = useMemo(
    () => matters.filter((m) => m.missingDocs.length > 0).length,
    [matters],
  );

  return (
    <div className="stage-backdrop relative min-h-screen w-full">
      <div className="relative z-10 mx-auto flex min-h-screen max-w-[1440px] flex-col px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-3">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 font-semibold tracking-tight text-emerald-200">
              {demo.shortName.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0">
              <h1 className="text-[20px] leading-[1.12] font-semibold tracking-[-0.03em] text-[#F6F4EE] sm:text-[24px]">
                {lang === "sq"
                  ? `${demo.name}: Automatizim i klientëve & dokumenteve`
                  : `${demo.name}: Automated Client Intake & Document Tracking`}
              </h1>
              <p className="mt-0.5 text-[12px] text-[#9EB3AB] sm:text-[13px]">
                {lang === "sq"
                  ? "Klienti dërgon kërkesën majtas, AI nxjerr fushat, gjurmon dokumentet e munguara dhe përditëson bordin."
                  : "Client messages on the left, AI extracts fields, flags missing docs, and updates your live pipeline."}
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
                  onClick={() => handleToggleLanguage(code)}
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
          </div>
        </header>

        <div className="mb-3">
          <ScenarioDock
            clinic={demo}
            lang={lang}
            isBusy={isSending}
            isTourRunning={isTourRunning}
            busyDateKey=""
            onTriggerScenario={(msg) => {
              setMobileTab("chat");
              void sendMessage(msg, true);
            }}
            onToggleTour={() => void handleToggleTour()}
            onReset={() => handleReset()}
          />
        </div>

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
              className="cursor-pointer rounded-lg border border-[#D9B97E]/35 px-2.5 py-0.5 text-[11px]"
            >
              {lang === "sq" ? "Merr kontrollin" : "Take control"}
            </button>
          </div>
        ) : null}

        {/* Mobile Tab Switcher */}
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
            Intake Chat
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileTab("desk");
              setUnreadCount(0);
            }}
            className={[
              "flex cursor-pointer items-center justify-center gap-2 rounded-lg py-2 text-[13px] font-semibold transition",
              mobileTab === "desk" ? "bg-emerald-500/20 text-emerald-100" : "text-[#9BB0A8]",
            ].join(" ")}
          >
            <FolderKanban className="h-4 w-4" aria-hidden="true" />
            <span>{demo.terminology.deskTitle[lang]}</span>
            {unreadCount > 0 ? (
              <span className="rounded-full bg-emerald-400 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#06130E]">
                {unreadCount}
              </span>
            ) : null}
          </button>
        </div>

        {/* 3-Zone Stage */}
        <main className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[392px_196px_minmax(0,1fr)] xl:grid-cols-[400px_216px_minmax(0,1fr)]">
          <div className={mobileTab === "chat" ? "block" : "hidden lg:block"}>
            <WhatsAppPhone
              clinic={demo}
              lang={lang}
              messages={messages}
              isSending={isSending}
              onSendMessage={(text, manual) => void sendMessage(text, manual)}
              onUserInteract={stopTour}
            />
          </div>

          <div className="flex flex-col justify-center lg:pt-6">
            <SignalFibreCanvas
              lang={lang}
              trace={lastTrace}
              pulseKey={pulseKey}
              isProcessing={isSending}
              isUrgent={isUrgentPulse}
              stages={AUTOMATION_STAGES}
              flowFromLabel="Intake"
              flowToLabel={{ sq: "Pipeline", en: "Pipeline" }}
            />
          </div>

          <div className={mobileTab === "desk" ? "block" : "hidden lg:block"}>
            <div className="flex w-full flex-col">
              <div className="mb-2 flex items-center justify-between px-1">
                <div className="flex items-center gap-2 text-[12px] font-semibold text-[#F6F4EE]">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md border border-[#D9B97E]/35 bg-[#D9B97E]/15 text-[#EBD09B]">
                    <Workflow className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <span>2. {demo.terminology.deskTitle[lang]}</span>
                </div>
                <span className="text-[11px] text-[#8FA59D]">
                  {lang === "sq" ? "Gjurmim automatik i dosjeve" : "Automated file & doc tracking"}
                </span>
              </div>

              <section className="flex h-[565px] lg:h-[572px] flex-col overflow-hidden rounded-[28px] border border-[#ECF5F1]/12 bg-[#0F1715] shadow-[0_32px_74px_-24px_rgba(0,0,0,0.82)]">
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECF5F1]/8 px-5 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/12 text-emerald-300">
                      <FolderKanban className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="text-[15px] font-semibold tracking-tight text-[#F6F4EE]">
                        {demo.terminology.deskTitle[lang]} · {demo.shortName}
                      </h2>
                      <p className="text-[12px] text-[#9BB0A8]">
                        {lang === "sq"
                          ? "Dosje aktive, dokumente të munguara dhe kujtesa automatike"
                          : "Active client files, missing document alerts, and auto follow-ups"}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ECF5F1]/12 bg-[#15201D] px-2.5 py-1 font-mono text-[11px] text-[#D5E1DC]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                    Ops Engine
                  </span>
                </div>

                {/* KPI Strip */}
                <div className="grid grid-cols-2 divide-x divide-y divide-[#ECF5F1]/8 border-b border-[#ECF5F1]/8 bg-[#0B1210]/75 sm:grid-cols-4 sm:divide-y-0">
                  <div className="px-4 py-2.5">
                    <p className="text-[11px] font-medium text-[#8FA59D]">
                      {lang === "sq" ? "Dosje aktive" : "Active Files"}
                    </p>
                    <p className="mt-0.5 text-[18px] font-semibold text-emerald-300">
                      <CountUpMetric value={matters.length} />
                    </p>
                  </div>
                  <div className="px-4 py-2.5">
                    <p className="text-[11px] font-medium text-[#8FA59D]">
                      {lang === "sq" ? "Dokumente OK" : "Docs Complete"}
                    </p>
                    <p className="mt-0.5 text-[18px] font-semibold text-[#EBD09B]">
                      <CountUpMetric value={completionPct} suffix="%" />
                    </p>
                  </div>
                  <div className="px-4 py-2.5">
                    <p className="text-[11px] font-medium text-[#8FA59D]">
                      {lang === "sq" ? "Me mungesa" : "Missing Alerts"}
                    </p>
                    <p className="mt-0.5 text-[18px] font-semibold text-rose-300">
                      <CountUpMetric value={missingAlertCount} />
                    </p>
                  </div>
                  <div className="px-4 py-2.5">
                    <p className="text-[11px] font-medium text-[#8FA59D]">
                      {lang === "sq" ? "Orë të kursyera" : "Hrs Saved / Wk"}
                    </p>
                    <p className="mt-0.5 text-[18px] font-semibold text-[#C9D6D1]">
                      <CountUpMetric value={12} suffix="h" />
                    </p>
                  </div>
                </div>

                {/* Urgent Advisor Alerts */}
                {alerts.length > 0 ? (
                  <div className="border-b border-rose-400/28 bg-rose-500/[0.08] px-5 py-2.5">
                    <div className="mb-1.5 flex items-center gap-2 text-[12px] font-semibold text-rose-200">
                      <AlertTriangle className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                      <span>
                        {lang === "sq" ? "Njoftime prioritare për ekipin" : "Priority Advisor Alerts"}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {alerts.slice(0, 2).map((a) => (
                        <div
                          key={a.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-rose-400/35 bg-[#1F1216]/90 px-3 py-1.5 text-[12px]"
                        >
                          <span className="truncate text-[#F6F4EE]">
                            <strong>{a.clientName}:</strong> {a.reason}
                          </span>
                          {a.status === "open" ? (
                            <button
                              type="button"
                              onClick={() =>
                                setAlerts((prev) =>
                                  prev.map((x) =>
                                    x.id === a.id ? { ...x, status: "acknowledged" } : x,
                                  ),
                                )
                              }
                              className="shrink-0 cursor-pointer rounded-lg border border-rose-400/45 bg-rose-500/25 px-2 py-0.5 text-[11px] font-semibold text-rose-50"
                            >
                              {lang === "sq" ? "Konfirmo" : "Acknowledge"}
                            </button>
                          ) : (
                            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-emerald-300">
                              <UserCheck className="h-3 w-3" aria-hidden="true" />
                              OK
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Matters Pipeline */}
                <div className="clinical-scroll flex-1 space-y-3 overflow-y-auto px-5 py-4">
                  <AnimatePresence initial={false}>
                    {matters.map((m) => {
                      const totalDocs = m.collectedDocs.length + m.missingDocs.length;
                      const pct = totalDocs > 0 ? Math.round((m.collectedDocs.length / totalDocs) * 100) : 100;
                      const isHighlighted = m.id === highlightedId;

                      return (
                        <motion.div
                          key={m.id}
                          layout
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={[
                            "rounded-2xl border px-4 py-3.5 transition-colors",
                            isHighlighted
                              ? "border-emerald-300/80 bg-emerald-500/18"
                              : m.missingDocs.length > 0
                                ? "border-[#D9B97E]/35 bg-[#141E1B]"
                                : "border-emerald-400/28 bg-[#12221D]",
                          ].join(" ")}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className="rounded-lg border border-emerald-400/30 bg-[#0A1512] px-2 py-1 font-mono text-[11px] font-semibold text-emerald-200">
                                {m.code}
                              </span>
                              <div>
                                <p className="text-[14px] font-semibold text-[#F6F4EE]">{m.clientName}</p>
                                <p className="text-[12px] text-[#9EB3AB]">{m.topic}</p>
                              </div>
                            </div>

                            <span
                              className={[
                                "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                                m.stage === "ready"
                                  ? "bg-emerald-400/20 text-emerald-200"
                                  : "bg-[#D9B97E]/22 text-[#F5DFB0]",
                              ].join(" ")}
                            >
                              {m.stage === "ready" ? (
                                <>
                                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                  {lang === "sq" ? "Gati për shqyrtim" : "Ready for review"}
                                </>
                              ) : (
                                <>
                                  <BellRing className="h-3 w-3" aria-hidden="true" />
                                  {lang === "sq" ? "Duke mbledhur" : "Collecting docs"}
                                </>
                              )}
                            </span>
                          </div>

                          {/* Progress bar */}
                          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#0A110F]">
                            <div
                              className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>

                          {/* Document pills */}
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {m.collectedDocs.map((doc) => (
                              <span
                                key={`ok-${m.id}-${doc}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/25 bg-emerald-500/12 px-2 py-0.5 text-[11px] text-emerald-100"
                              >
                                <FileCheck2 className="h-3 w-3" aria-hidden="true" />
                                {doc}
                              </span>
                            ))}
                            {m.missingDocs.map((doc) => (
                              <span
                                key={`miss-${m.id}-${doc}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/12 px-2 py-0.5 text-[11px] text-rose-100"
                              >
                                <FileWarning className="h-3 w-3" aria-hidden="true" />
                                {lang === "sq" ? "Mungon:" : "Missing:"} {doc}
                              </span>
                            ))}
                          </div>

                          {m.missingDocs.length > 0 ? (
                            <div className="mt-3 flex items-center justify-end">
                              <button
                                type="button"
                                onClick={() => handleSendReminder(m)}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D9B97E]/40 bg-[#D9B97E]/14 px-3 py-1 text-[11px] font-semibold text-[#F5DFB0] transition hover:bg-[#D9B97E]/25"
                              >
                                <Send className="h-3 w-3" aria-hidden="true" />
                                <span>
                                  {m.reminderSent
                                    ? lang === "sq"
                                      ? "Kujtesa u dërgua"
                                      : "Reminder sent"
                                    : lang === "sq"
                                      ? "Dërgo kujtesë automatike"
                                      : "Send auto-reminder"}
                                </span>
                              </button>
                            </div>
                          ) : null}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>

                <div className="border-t border-[#ECF5F1]/8 bg-[#0B1210] px-5 py-2.5 text-[11px] text-[#8FA59D]">
                  {demo.demoDisclaimer[lang]}
                </div>
              </section>
            </div>
          </div>
        </main>

        {/* Pitch strip */}
        <footer className="mt-10 border-t border-[#ECF5F1]/8 pt-7 pb-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/12 text-emerald-300">
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[14px] font-semibold text-[#F6F4EE]">
                  {lang === "sq" ? "Zero ndjekje manuale e dokumenteve" : "Eliminate manual document chasing"}
                </h2>
                <p className="mt-1 text-[13px] text-[#9EB3AB]">
                  {lang === "sq"
                    ? "Sistemi ndjek automatikisht çfarë mungon dhe dërgon kujtesa te klientët pa harxhuar kohën e stafit."
                    : "Automatically tracks missing files and sends polite WhatsApp/email nudges until every checklist is 100% complete."}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D9B97E]/30 bg-[#D9B97E]/12 text-[#EBD09B]">
                <Workflow className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[14px] font-semibold text-[#F6F4EE]">
                  {lang === "sq" ? "Ekstraktim dhe kategorizim në sekonda" : "Instant intake triage & routing"}
                </h2>
                <p className="mt-1 text-[13px] text-[#9EB3AB]">
                  {lang === "sq"
                    ? "Çdo kërkesë e re kthehet në dosje të strukturuar me afate dhe prioritet të qartë."
                    : "Every new inquiry lands as a structured matter with assigned advisor, checklist, and urgent deadline flags."}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#ECF5F1]/14 bg-[#15201D] text-[#D5E1DC]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[14px] font-semibold text-[#F6F4EE]">
                  {lang === "sq" ? "Përshtatet me procesin tuaj" : "Adapts to your exact workflow"}
                </h2>
                <p className="mt-1 text-[13px] text-[#9EB3AB]">
                  {lang === "sq"
                    ? `Listat e dokumenteve dhe shërbimet e ${demo.shortName} integrohen me CRM ose Drive-in tuaj.`
                    : `${demo.shortName}'s checklists and services plug cleanly into your existing email, Drive, or CRM.`}
                </p>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
