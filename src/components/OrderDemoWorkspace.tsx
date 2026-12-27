"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ChefHat,
  Clock3,
  MessageCircle,
  PackageCheck,
  ReceiptText,
  ShoppingBag,
  Sparkles,
  Truck,
  UserCheck,
  UtensilsCrossed,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type DemoConfig, type DemoService, type Lang, formatMoney } from "@/config/clinics";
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

interface OrderDemoWorkspaceProps {
  demo: DemoConfig;
  clinics: ClinicSummary[];
}

interface LiveOrderItem {
  serviceId: string;
  name: string;
  qty: number;
  unitPrice: number;
}

interface LiveOrder {
  id: string;
  code: string;
  customerName: string;
  customerPhone: string;
  channel: "pickup" | "delivery";
  etaMin: number;
  status: "new" | "preparing" | "ready";
  items: LiveOrderItem[];
  total: number;
  createdAt: string;
}

interface OrderAlert {
  id: string;
  customerName: string;
  reason: string;
  status: "open" | "acknowledged";
}

const ORDER_STAGES: SignalStageConfig[] = [
  {
    stage: "received",
    label: { sq: "Porosia hyn", en: "Order In" },
    idleHint: { sq: "Nga WhatsApp 24/7", en: "From WhatsApp 24/7" },
    Icon: MessageCircle,
  },
  {
    stage: "intent",
    label: { sq: "Leximi i menusë", en: "Menu Parse" },
    idleHint: { sq: "Artikuj & sasi", en: "Items & quantities" },
    Icon: ReceiptText,
  },
  {
    stage: "tool_exec",
    label: { sq: "Kuzhina & ETA", en: "Kitchen Check" },
    idleHint: { sq: "Marrje ose dërgesë", en: "Pickup or delivery" },
    Icon: ChefHat,
  },
  {
    stage: "calendar_sync",
    label: { sq: "Bileta live", en: "Ticket Live" },
    idleHint: { sq: "Sinkronizuar në bord", en: "Synced to live board" },
    Icon: PackageCheck,
  },
];

function buildInitialOrders(demo: DemoConfig, lang: Lang): LiveOrder[] {
  const byId = new Map(demo.services.map((s) => [s.id, s]));
  const first = demo.services[0]!;
  const second = demo.services[1] ?? first;
  const seedCustomers = demo.sampleSeed?.customers ?? [
    { name: "Driton Berisha", phone: demo.phoneDisplay },
    { name: "Elena Krasniqi", phone: demo.phoneDisplay },
  ];

  if (demo.sampleSeed?.orders && demo.sampleSeed.orders.length > 0) {
    return demo.sampleSeed.orders.map((spec, idx) => {
      const items: LiveOrderItem[] = spec.items.map((it) => {
        const svc = byId.get(it.serviceId) ?? first;
        return {
          serviceId: svc.id,
          name: svc.name[lang],
          qty: it.qty,
          unitPrice: svc.price,
        };
      });
      const total = items.reduce((sum, i) => sum + i.qty * i.unitPrice, 0);
      return {
        id: `ord-seed-${idx + 1}`,
        code: `#${101 + idx}`,
        customerName: spec.customerName,
        customerPhone: spec.customerPhone ?? seedCustomers[idx]?.phone ?? demo.phoneDisplay,
        channel: spec.channel,
        etaMin: spec.etaMin,
        status: spec.status,
        items,
        total,
        createdAt: new Date().toISOString(),
      };
    });
  }

  return [
    {
      id: "ord-seed-1",
      code: "#101",
      customerName: seedCustomers[0]?.name ?? "Arben Krasniqi",
      customerPhone: seedCustomers[0]?.phone ?? demo.phoneDisplay,
      channel: "pickup",
      etaMin: 15,
      status: "preparing",
      items: [{ serviceId: first.id, name: first.name[lang], qty: 2, unitPrice: first.price }],
      total: first.price * 2,
      createdAt: new Date().toISOString(),
    },
    {
      id: "ord-seed-2",
      code: "#102",
      customerName: seedCustomers[1]?.name ?? "Sarah Mitchell",
      customerPhone: seedCustomers[1]?.phone ?? demo.phoneDisplay,
      channel: "delivery",
      etaMin: 30,
      status: "ready",
      items: [
        { serviceId: first.id, name: first.name[lang], qty: 1, unitPrice: first.price },
        { serviceId: second.id, name: second.name[lang], qty: 1, unitPrice: second.price },
      ],
      total: first.price + second.price,
      createdAt: new Date().toISOString(),
    },
  ];
}

function buildWelcomeMessage(demo: DemoConfig, lang: Lang): StoredMessage {
  const first = demo.services[0]!;
  const second = demo.services[1] ?? first;
  const quickReplies: QuickReply[] =
    lang === "sq"
      ? [
          {
            id: "ord-qr-1",
            title: `Porosit ${first.name.sq}`.slice(0, 20),
            payload: `Dua të porosis 2x ${first.name.sq} për marrje`,
          },
          {
            id: "ord-qr-2",
            title: "Menuja & çmimet",
            payload: "Cilat janë çmimet e menusë dhe orari?",
          },
          {
            id: "ord-qr-3",
            title: `Dërgesë ${second.name.sq}`.slice(0, 20),
            payload: `Dua 1x ${first.name.sq} dhe 1x ${second.name.sq} me dërgesë`,
          },
        ]
      : [
          {
            id: "ord-qr-1",
            title: `Order ${first.name.en}`.slice(0, 20),
            payload: `I'd like to order 2x ${first.name.en} for pickup`,
          },
          {
            id: "ord-qr-2",
            title: "Menu & hours",
            payload: "What are your menu prices and opening hours?",
          },
          {
            id: "ord-qr-3",
            title: `Delivery ${second.name.en}`.slice(0, 20),
            payload: `Order 1x ${first.name.en} and 1x ${second.name.en} for delivery`,
          },
        ];

  return {
    id: `msg-welcome-${lang}`,
    sessionId: "order-sandbox",
    role: "assistant",
    channel: "web",
    externalMessageId: null,
    text: demo.welcomeMessage[lang],
    quickReplies,
    pipelineTrace: [],
    createdAt: new Date().toISOString(),
  };
}

function parseOrderItemsFromText(
  demo: DemoConfig,
  text: string,
  lang: Lang,
): LiveOrderItem[] {
  const lower = text.toLowerCase();
  const matched: LiveOrderItem[] = [];
  const used = new Set<string>();

  for (const svc of demo.services) {
    const names = [svc.name.sq.toLowerCase(), svc.name.en.toLowerCase(), ...svc.keywords];
    const hit = names.some((kw) => kw.length >= 3 && lower.includes(kw));
    if (hit && !used.has(svc.id)) {
      used.add(svc.id);
      const qtyRegex = new RegExp(`(\\d+)\\s*x?\\s*(?:${svc.keywords.slice(0, 4).join("|")})`, "i");
      const genericQty = lower.match(/\b([1-9])\s*x\b/);
      const qtyMatch = lower.match(qtyRegex) ?? genericQty;
      const qty = qtyMatch ? Math.min(20, Math.max(1, Number(qtyMatch[1]))) : 1;
      matched.push({
        serviceId: svc.id,
        name: svc.name[lang],
        qty,
        unitPrice: svc.price,
      });
    }
  }

  return matched;
}

export function OrderDemoWorkspace({ demo, clinics }: OrderDemoWorkspaceProps) {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>(demo.defaultLang);
  const [messages, setMessages] = useState<StoredMessage[]>(() => [
    buildWelcomeMessage(demo, demo.defaultLang),
  ]);
  const [orders, setOrders] = useState<LiveOrder[]>(() =>
    buildInitialOrders(demo, demo.defaultLang),
  );
  const [alerts, setAlerts] = useState<OrderAlert[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [lastTrace, setLastTrace] = useState<PipelineStep[]>([]);
  const [pulseKey, setPulseKey] = useState(0);
  const [lastResponseMs, setLastResponseMs] = useState(118);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);
  const [isUrgentPulse, setIsUrgentPulse] = useState(false);
  const [mobileTab, setMobileTab] = useState<"chat" | "desk">("chat");
  const [unreadDeskCount, setUnreadDeskCount] = useState(0);
  const [isTourRunning, setIsTourRunning] = useState(false);
  const [tourCaption, setTourCaption] = useState<string | null>(null);

  const nextCodeRef = useRef(103);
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
      nextCodeRef.current = 103;
      setMessages([buildWelcomeMessage(demo, targetLang)]);
      setOrders(buildInitialOrders(demo, targetLang));
      setAlerts([]);
      setLastTrace([]);
      setIsUrgentPulse(false);
      setHighlightedOrderId(null);
      setUnreadDeskCount(0);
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
      const started = performance.now();

      const customerMsg: StoredMessage = {
        id: `msg-u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sessionId: "order-sandbox",
        role: "patient",
        channel: "web",
        externalMessageId: null,
        text: trimmed,
        quickReplies: [],
        pipelineTrace: [],
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, customerMsg]);

      await new Promise((r) => window.setTimeout(r, 240));

      const lower = trimmed.toLowerCase();
      const isUrgent = /(urgjent|urgent|catering|group|staf|staff|human|event|large\s+order|porosi\s+e\s+madhe)/i.test(
        lower,
      );
      const isMenuFaq =
        /(menu|çmim|cmim|price|hours|orar|open|address|adres|kushto)/i.test(lower) &&
        !/(order|porosit|dua\s+\d|x\s)/i.test(lower);

      let replyText = "";
      let quickReplies: QuickReply[] = [];
      let trace: PipelineStep[] = [];
      let urgentNow = false;

      if (isUrgent) {
        urgentNow = true;
        const alertId = `alert-${Date.now()}`;
        const customerName = demo.sampleSeed?.customers?.[0]?.name ?? "WhatsApp Guest";
        setAlerts((prev) => [
          { id: alertId, customerName, reason: trimmed.slice(0, 120), status: "open" },
          ...prev,
        ]);
        setUnreadDeskCount((n) => n + 1);
        replyText =
          activeLang === "sq"
            ? `Sapo e njoftova menaxherin e ${demo.name} me prioritet për kërkesën tuaj. Dikush nga ekipi do t'ju kontaktojë menjëherë ose telefononi në ${demo.phoneDisplay}.`
            : `I have flagged ${demo.name}'s team right away for your priority/group order request. A manager will reach out shortly, or call ${demo.phoneDisplay}.`;
        quickReplies = [
          {
            id: "ord-after-urg",
            title: activeLang === "sq" ? "Shiko menunë" : "View menu",
            payload: activeLang === "sq" ? "Cilat janë çmimet e menusë?" : "What are your menu prices?",
          },
        ];
        trace = [
          { stage: "received", label: "Order In", detail: trimmed.slice(0, 42), ms: 14 },
          { stage: "intent", label: "Priority Escalation", detail: "catering_or_staff", ms: 44 },
          { stage: "tool_exec", label: "alert_manager", detail: "Priority ticket raised", ms: 86 },
          { stage: "calendar_sync", label: "Desk Alert Live", detail: "Team notified", ms: 112 },
        ];
      } else if (isMenuFaq) {
        const lines = demo.services
          .map(
            (s) =>
              `• ${s.name[activeLang]}: ${formatMoney(s.price, demo.currency, s.priceLabel, activeLang)}`,
          )
          .join("\n");
        replyText =
          activeLang === "sq"
            ? `Menuja dhe çmimet në ${demo.name}:\n${lines}\n\nOrari: ${demo.hoursLabel.sq}\nAdresa: ${demo.address}\n\nÇfarë dëshironi të porosisni?`
            : `Menu & pricing at ${demo.name}:\n${lines}\n\nHours: ${demo.hoursLabel.en}\nAddress: ${demo.address}\n\nWhat would you like to order?`;
        const first = demo.services[0]!;
        quickReplies = [
          {
            id: "ord-faq-1",
            title: activeLang === "sq" ? `Porosit ${first.name.sq}`.slice(0, 20) : `Order ${first.name.en}`.slice(0, 20),
            payload:
              activeLang === "sq"
                ? `Dua të porosis 2x ${first.name.sq} për marrje`
                : `I'd like to order 2x ${first.name.en} for pickup`,
          },
        ];
        trace = [
          { stage: "received", label: "Order In", detail: trimmed.slice(0, 42), ms: 12 },
          { stage: "intent", label: "Menu FAQ", detail: "list_menu_items", ms: 38 },
          { stage: "tool_exec", label: "catalog_lookup", detail: `${demo.services.length} items`, ms: 68 },
          { stage: "calendar_sync", label: "Menu Sent", detail: demo.shortName, ms: 94 },
        ];
      } else {
        const parsedItems = parseOrderItemsFromText(demo, trimmed, activeLang);
        const items: LiveOrderItem[] =
          parsedItems.length > 0
            ? parsedItems
            : [
                {
                  serviceId: demo.services[0]!.id,
                  name: demo.services[0]!.name[activeLang],
                  qty: 1,
                  unitPrice: demo.services[0]!.price,
                },
              ];

        const channel: "pickup" | "delivery" = /(deliver|dërges|derges|address|adres|home)/i.test(
          lower,
        )
          ? "delivery"
          : "pickup";
        const etaMin = channel === "delivery" ? 30 : 15;
        const total = items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
        const orderCode = `#${nextCodeRef.current++}`;
        const orderId = `ord-${Date.now()}`;
        const sampleCust =
          demo.sampleSeed?.customers?.[nextCodeRef.current % Math.max(1, demo.sampleSeed?.customers?.length ?? 1)];

        const newOrder: LiveOrder = {
          id: orderId,
          code: orderCode,
          customerName: sampleCust?.name ?? (activeLang === "sq" ? "Lindi Sylqa" : "Alex Krasniqi"),
          customerPhone: sampleCust?.phone ?? demo.phoneDisplay,
          channel,
          etaMin,
          status: "new",
          items,
          total,
          createdAt: new Date().toISOString(),
        };

        setOrders((prev) => [newOrder, ...prev]);
        setHighlightedOrderId(orderId);
        setUnreadDeskCount((n) => n + 1);
        window.setTimeout(() => setHighlightedOrderId(null), 4000);

        const summaryLines = items
          .map((it) => `• ${it.qty}x ${it.name} (${formatMoney(it.qty * it.unitPrice, demo.currency, undefined, activeLang)})`)
          .join("\n");
        const formattedTotal = formatMoney(total, demo.currency, undefined, activeLang);

        replyText =
          activeLang === "sq"
            ? `Porosia ${orderCode} u konfirmua dhe u dërgua në kuzhinë!\n${summaryLines}\n• Totali: ${formattedTotal}\n• Mënyra: ${channel === "delivery" ? "Dërgesë" : "Marrje në lokal"} (~${etaMin} min)`
            : `Order ${orderCode} is confirmed and live on the kitchen board!\n${summaryLines}\n• Total: ${formattedTotal}\n• Fulfillment: ${channel === "delivery" ? "Delivery" : "Pickup"} (~${etaMin} min)`;

        const second = demo.services[1] ?? demo.services[0]!;
        quickReplies = [
          {
            id: "ord-more",
            title: activeLang === "sq" ? `Shto ${second.name.sq}`.slice(0, 20) : `Add ${second.name.en}`.slice(0, 20),
            payload:
              activeLang === "sq"
                ? `Dua edhe 1x ${second.name.sq} për marrje`
                : `Add 1x ${second.name.en} for pickup`,
          },
          {
            id: "ord-menu",
            title: activeLang === "sq" ? "Menuja & orari" : "Menu & hours",
            payload: activeLang === "sq" ? "Cilat janë çmimet e menusë?" : "What are your menu prices?",
          },
        ];
        trace = [
          { stage: "received", label: "Order In", detail: trimmed.slice(0, 42), ms: 14 },
          { stage: "intent", label: "Order Parsed", detail: `${items.length} item(s) · ${channel}`, ms: 46 },
          { stage: "tool_exec", label: "create_order_ticket", detail: `${orderCode} · ${formattedTotal}`, ms: 88 },
          { stage: "calendar_sync", label: "Ticket Live", detail: `ETA ~${etaMin} min`, ms: 118 },
        ];
      }

      const elapsed = Math.max(92, Math.round(performance.now() - started));
      setLastResponseMs(elapsed);
      setIsUrgentPulse(urgentNow);
      setLastTrace(trace);
      setPulseKey((k) => k + 1);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sessionId: "order-sandbox",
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
    const second = demo.services[1] ?? first;

    setTourCaption(
      l === "sq"
        ? `Hapi 1/2: Klienti dërgon porosinë në WhatsApp për ${first.name.sq}...`
        : `Step 1/2: Customer texts an order on WhatsApp for ${first.name.en}...`,
    );
    await sendMessage(
      l === "sq"
        ? `Dua të porosis 2x ${first.name.sq} për marrje`
        : `I'd like to order 2x ${first.name.en} for pickup`,
      false,
    );
    if (!(await wait(1600))) return;

    setTourCaption(
      l === "sq"
        ? `Hapi 2/2: Porosi e dytë me dërgesë konfirmohet automatikisht në bord!`
        : `Step 2/2: Second delivery order lands live with auto-calculated ETA & revenue!`,
    );
    await sendMessage(
      l === "sq"
        ? `Dua 1x ${first.name.sq} dhe 1x ${second.name.sq} me dërgesë`
        : `Order 1x ${first.name.en} and 1x ${second.name.en} for delivery`,
      false,
    );

    if (active()) {
      setIsTourRunning(false);
      window.setTimeout(() => {
        if (tourRunIdRef.current === myRunId) setTourCaption(null);
      }, 3000);
    }
  };

  const advanceOrderStatus = (orderId: string) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        const nextStatus =
          o.status === "new" ? "preparing" : o.status === "preparing" ? "ready" : "new";
        return { ...o, status: nextStatus };
      }),
    );
  };

  const handleQuickOrderItem = (svc: DemoService) => {
    setMobileTab("chat");
    const msg =
      lang === "sq"
        ? `Dua të porosis 1x ${svc.name.sq} për marrje`
        : `I'd like to order 1x ${svc.name.en} for pickup`;
    void sendMessage(msg, true);
  };

  const totalRevenue = useMemo(
    () => orders.reduce((sum, o) => sum + o.total, 0),
    [orders],
  );
  const avgEta = useMemo(
    () =>
      orders.length > 0
        ? Math.round(orders.reduce((sum, o) => sum + o.etaMin, 0) / orders.length)
        : 15,
    [orders],
  );
  const openAlerts = alerts.filter((a) => a.status === "open");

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
                  ? `${demo.name}: Porosi në WhatsApp direkt në bord`
                  : `${demo.name}: WhatsApp orders straight to your live board`}
              </h1>
              <p className="mt-0.5 text-[12px] text-[#9EB3AB] sm:text-[13px]">
                {lang === "sq"
                  ? "Klienti porosit majtas në WhatsApp, bileta e konfirmuar shfaqet djathtas me total dhe ETA."
                  : "Guests order on the left via WhatsApp, confirmed tickets land live on the right with ETA & total."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {clinics.length > 1 ? (
              <div className="flex items-center rounded-xl border border-[#ECF5F1]/10 bg-[#0F1715] p-1">
                {clinics.map((c) => {
                  const active = c.slug === demo.slug;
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

            <div
              className="flex items-center rounded-xl border border-[#ECF5F1]/10 bg-[#0F1715] p-1"
              role="group"
              aria-label="Language switch"
            >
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

        {/* Scenario Dock */}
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
              className="cursor-pointer rounded-lg border border-[#D9B97E]/35 px-2.5 py-0.5 text-[11px] hover:bg-[#D9B97E]/20"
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
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>{demo.terminology.deskTitle[lang]}</span>
            {unreadDeskCount + openAlerts.length > 0 ? (
              <span className="rounded-full bg-emerald-400 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#06130E]">
                {unreadDeskCount + openAlerts.length}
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
              stages={ORDER_STAGES}
              flowFromLabel="WhatsApp"
              flowToLabel={{ sq: "Porositë", en: "Orders" }}
            />
          </div>

          <div className={mobileTab === "desk" ? "block" : "hidden lg:block"}>
            <div className="flex w-full flex-col">
              <div className="mb-2 flex items-center justify-between px-1">
                <div className="flex items-center gap-2 text-[12px] font-semibold text-[#F6F4EE]">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md border border-[#D9B97E]/35 bg-[#D9B97E]/15 text-[#EBD09B]">
                    <UtensilsCrossed className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <span>2. {demo.terminology.deskTitle[lang]}</span>
                </div>
                <span className="text-[11px] text-[#8FA59D]">
                  {lang === "sq" ? "Kliko statusin për ta përditësuar" : "Click status to advance ticket"}
                </span>
              </div>

              <section className="flex h-[565px] lg:h-[572px] flex-col overflow-hidden rounded-[28px] border border-[#ECF5F1]/12 bg-[#0F1715] shadow-[0_32px_74px_-24px_rgba(0,0,0,0.82)]">
                {/* Desk Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECF5F1]/8 px-5 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/12 text-emerald-300">
                      <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="text-[15px] font-semibold tracking-tight text-[#F6F4EE]">
                        {demo.terminology.deskTitle[lang]} · {demo.shortName}
                      </h2>
                      <p className="text-[12px] text-[#9BB0A8]">
                        {lang === "sq"
                          ? "Bileta live me artikuj, dërgesë/marrje dhe të hyra"
                          : "Live tickets with items, pickup/delivery ETA, and revenue"}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ECF5F1]/12 bg-[#15201D] px-2.5 py-1 font-mono text-[11px] text-[#D5E1DC]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                    Order Engine
                  </span>
                </div>

                {/* KPI Strip */}
                <div className="grid grid-cols-2 divide-x divide-y divide-[#ECF5F1]/8 border-b border-[#ECF5F1]/8 bg-[#0B1210]/75 sm:grid-cols-4 sm:divide-y-0">
                  <div className="px-4 py-2.5">
                    <p className="text-[11px] font-medium text-[#8FA59D]">
                      {lang === "sq" ? "Porosi aktive" : "Active Orders"}
                    </p>
                    <p className="mt-0.5 text-[18px] font-semibold text-emerald-300">
                      <CountUpMetric value={orders.length} />
                    </p>
                  </div>
                  <div className="px-4 py-2.5">
                    <p className="text-[11px] font-medium text-[#8FA59D]">
                      {lang === "sq" ? "Të hyra live" : "Live Revenue"}
                    </p>
                    <p className="mt-0.5 text-[18px] font-semibold text-[#EBD09B]">
                      <CountUpMetric value={Math.round(totalRevenue)} prefix={demo.currency.symbol} />
                    </p>
                  </div>
                  <div className="px-4 py-2.5">
                    <p className="text-[11px] font-medium text-[#8FA59D]">
                      {lang === "sq" ? "Koha mesatare" : "Avg ETA"}
                    </p>
                    <p className="mt-0.5 text-[18px] font-semibold text-[#F6F4EE]">
                      <CountUpMetric value={avgEta} suffix="m" />
                    </p>
                  </div>
                  <div className="px-4 py-2.5">
                    <p className="text-[11px] font-medium text-[#8FA59D]">
                      {lang === "sq" ? "Përgjigjja" : "Reply Speed"}
                    </p>
                    <p className="mt-0.5 text-[18px] font-semibold text-[#C9D6D1]">
                      <CountUpMetric value={lastResponseMs} suffix="ms" />
                    </p>
                  </div>
                </div>

                {/* Alerts */}
                {alerts.length > 0 ? (
                  <div className="border-b border-rose-400/28 bg-rose-500/[0.08] px-5 py-2.5">
                    <div className="mb-1.5 flex items-center gap-2 text-[12px] font-semibold text-rose-200">
                      <AlertTriangle className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                      <span>
                        {lang === "sq"
                          ? `Kërkesë prioritare (${openAlerts.length} aktive)`
                          : `Priority Staff Alerts (${openAlerts.length} open)`}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {alerts.slice(0, 2).map((a) => (
                        <div
                          key={a.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-rose-400/35 bg-[#1F1216]/90 px-3 py-1.5 text-[12px]"
                        >
                          <span className="truncate text-[#F6F4EE]">
                            <strong>{a.customerName}:</strong> {a.reason}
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
                              {lang === "sq" ? "Merr përsipër" : "Acknowledge"}
                            </button>
                          ) : (
                            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-emerald-300">
                              <UserCheck className="h-3 w-3" aria-hidden="true" />
                              {lang === "sq" ? "OK" : "Handled"}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Orders & Quick Menu */}
                <div className="clinical-scroll flex-1 space-y-4 overflow-y-auto px-5 py-4">
                  <div className="space-y-2.5">
                    <AnimatePresence initial={false}>
                      {orders.map((ord) => {
                        const isHighlighted = ord.id === highlightedOrderId;
                        return (
                          <motion.div
                            key={ord.id}
                            layout
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={[
                              "rounded-2xl border px-4 py-3 transition-colors",
                              isHighlighted
                                ? "border-emerald-300/80 bg-emerald-500/20"
                                : "border-[#ECF5F1]/12 bg-[#12221D]/75",
                            ].join(" ")}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <span className="rounded-lg border border-emerald-400/30 bg-[#0A1512] px-2 py-1 font-mono text-[12px] font-semibold text-emerald-200">
                                  {ord.code}
                                </span>
                                <div>
                                  <p className="text-[13px] font-semibold text-[#F6F4EE]">
                                    {ord.customerName}
                                  </p>
                                  <div className="flex items-center gap-2 text-[11px] text-[#9BB0A8]">
                                    <span className="inline-flex items-center gap-1">
                                      {ord.channel === "delivery" ? (
                                        <Truck className="h-3 w-3 text-[#D9B97E]" aria-hidden="true" />
                                      ) : (
                                        <ShoppingBag className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                                      )}
                                      {ord.channel === "delivery"
                                        ? lang === "sq"
                                          ? "Dërgesë"
                                          : "Delivery"
                                        : lang === "sq"
                                          ? "Marrje"
                                          : "Pickup"}
                                    </span>
                                    <span>·</span>
                                    <span className="inline-flex items-center gap-1 font-mono">
                                      <Clock3 className="h-3 w-3" aria-hidden="true" />
                                      ~{ord.etaMin}m
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[14px] font-semibold text-[#EBD09B]">
                                  {formatMoney(ord.total, demo.currency, undefined, lang)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => advanceOrderStatus(ord.id)}
                                  className={[
                                    "cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition",
                                    ord.status === "ready"
                                      ? "bg-emerald-400/25 text-emerald-200"
                                      : ord.status === "preparing"
                                        ? "bg-[#D9B97E]/25 text-[#F5DFB0]"
                                        : "bg-sky-400/20 text-sky-200",
                                  ].join(" ")}
                                >
                                  {ord.status === "ready"
                                    ? lang === "sq"
                                      ? "Gati"
                                      : "Ready"
                                    : ord.status === "preparing"
                                      ? lang === "sq"
                                        ? "Në përgatitje"
                                        : "Preparing"
                                      : lang === "sq"
                                        ? "E re"
                                        : "New"}
                                </button>
                              </div>
                            </div>

                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {ord.items.map((it, idx) => (
                                <span
                                  key={`${ord.id}-${it.serviceId}-${idx}`}
                                  className="rounded-lg border border-[#ECF5F1]/10 bg-[#0B1210]/85 px-2.5 py-1 text-[11px] text-[#DCE6E2]"
                                >
                                  <strong className="font-mono text-emerald-300">{it.qty}x</strong>{" "}
                                  {it.name}
                                </span>
                              ))}
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>

                  {/* Quick-tap Menu */}
                  <div>
                    <p className="mb-2 text-[12px] font-semibold text-[#D5E1DC]">
                      {lang === "sq"
                        ? "Kliko një artikull për të simuluar porosinë"
                        : "Tap any menu item to simulate a WhatsApp order"}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {demo.services.map((svc) => (
                        <button
                          key={svc.id}
                          type="button"
                          onClick={() => handleQuickOrderItem(svc)}
                          className="cursor-pointer rounded-xl border border-[#ECF5F1]/10 bg-[#0B1210] px-3 py-1.5 text-[12px] text-[#DCE6E2] transition hover:border-emerald-400/45 hover:bg-emerald-500/15"
                        >
                          {svc.name[lang]} ·{" "}
                          <span className="font-mono text-[#EBD09B]">
                            {formatMoney(svc.price, demo.currency, svc.priceLabel, lang)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="border-t border-[#ECF5F1]/8 bg-[#0B1210] px-5 py-2.5 text-[11px] text-[#8FA59D]">
                  {demo.demoDisclaimer[lang]}
                </div>
              </section>
            </div>
          </div>
        </main>

        {/* Value strip */}
        <footer className="mt-10 border-t border-[#ECF5F1]/8 pt-7 pb-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/12 text-emerald-300">
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[14px] font-semibold text-[#F6F4EE]">
                  {lang === "sq" ? "Zero komisione nga platformat" : "Zero third-party delivery commissions"}
                </h2>
                <p className="mt-1 text-[13px] text-[#9EB3AB]">
                  {lang === "sq"
                    ? "Klientët porosisin direkt në WhatsApp-in e biznesit tuaj pa humbur 25–30% komision."
                    : "Regulars order directly on your own WhatsApp number without giving up 25–30% marketplace fees."}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D9B97E]/30 bg-[#D9B97E]/12 text-[#EBD09B]">
                <ChefHat className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[14px] font-semibold text-[#F6F4EE]">
                  {lang === "sq" ? "Bileta të sakta pa gabime" : "Structured kitchen tickets instantly"}
                </h2>
                <p className="mt-1 text-[13px] text-[#9EB3AB]">
                  {lang === "sq"
                    ? "Artikujt, sasitë dhe marrja/dërgesa konfirmohen me çmimin e saktë automatikisht."
                    : "Items, quantities, pickup/delivery mode, and totals sync cleanly to your desk board."}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#ECF5F1]/14 bg-[#15201D] text-[#D5E1DC]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[14px] font-semibold text-[#F6F4EE]">
                  {lang === "sq" ? "Gati për numrin tuaj real" : "Connects to your real WhatsApp number"}
                </h2>
                <p className="mt-1 text-[13px] text-[#9EB3AB]">
                  {lang === "sq"
                    ? `Menuja dhe orari i ${demo.shortName} lidhen me Meta WhatsApp Cloud API brenda pak minutash.`
                    : `${demo.shortName}'s full menu and hours connect to Meta WhatsApp Cloud API in minutes.`}
                </p>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
