"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCheck, Lock, SendHorizontal, ShieldCheck, Smartphone } from "lucide-react";
import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import type { ClinicConfig, Lang } from "@/config/clinics";
import type { QuickReply, StoredMessage } from "@/lib/store/types";

interface WhatsAppPhoneProps {
  clinic: ClinicConfig;
  lang: Lang;
  messages: StoredMessage[];
  isSending: boolean;
  onSendMessage: (text: string, isManual?: boolean) => void;
  onUserInteract: () => void;
}

function formatMessageTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "now";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}

export function WhatsAppPhone({
  clinic,
  lang,
  messages,
  isSending,
  onSendMessage,
  onUserInteract,
}: WhatsAppPhoneProps) {
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canTilt, setCanTilt] = useState(false);
  const [glarePos, setGlarePos] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 20,
    active: false,
  });

  const rotateXRaw = useMotionValue(0);
  const rotateYRaw = useMotionValue(0);
  const rotateX = useSpring(rotateXRaw, { stiffness: 170, damping: 24 });
  const rotateY = useSpring(rotateYRaw, { stiffness: 170, damping: 24 });

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    setCanTilt(!reduced && finePointer);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length, isSending]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    const relX = px / 100 - 0.5;
    const relY = py / 100 - 0.5;
    rotateXRaw.set(-relY * 5);
    rotateYRaw.set(relX * 5);
    setGlarePos({ x: px, y: py, active: true });
  };

  const handlePointerLeave = () => {
    rotateXRaw.set(0);
    rotateYRaw.set(0);
    setGlarePos((prev) => ({ ...prev, active: false }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned || isSending) return;
    onUserInteract();
    setDraft("");
    onSendMessage(cleaned, true);
  };

  const handleQuickReplyClick = (qr: QuickReply) => {
    if (isSending) return;
    onUserInteract();
    onSendMessage(qr.payload, true);
  };

  const lastAssistantId = [...messages].reverse().find((m) => m.role === "assistant")?.id;

  const customerLower = clinic.terminology.customer[lang].toLowerCase();
  const phoneRoleTitle =
    lang === "sq"
      ? `1. WhatsApp i ${customerLower === "pacient" ? "pacientit" : "klientit"}`
      : `1. ${clinic.terminology.customer.en}'s WhatsApp`;

  return (
    <div
      className="flex w-full flex-col items-center"
      style={{ perspective: 1300 }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Clear Role Bar above the phone */}
      <div className="mb-2 flex w-full max-w-[392px] items-center justify-between px-1">
        <div className="flex items-center gap-2 text-[12px] font-semibold text-[#F6F4EE]">
          <span className="flex h-5 w-5 items-center justify-center rounded-md border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
            <Smartphone className="h-3 w-3" aria-hidden="true" />
          </span>
          <span>{phoneRoleTitle}</span>
        </div>
        <span className="text-[11px] text-[#8FA59D]">
          {lang === "sq" ? "Shkruaj ose kliko butonat" : "Type or tap quick buttons"}
        </span>
      </div>

      <motion.div
        style={canTilt ? { rotateX, rotateY, transformStyle: "preserve-3d" } : undefined}
        className="relative flex h-[565px] lg:h-[572px] w-full max-w-[392px] flex-col overflow-hidden rounded-[38px] border border-[#ECF5F1]/16 bg-[#0B1210] p-2.5 shadow-[0_34px_80px_-24px_rgba(0,0,0,0.9)]"
      >
        {/* Pointer-reactive ceramic glass specular sheen */}
        {canTilt ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[38px] transition-opacity duration-300"
            style={{
              opacity: glarePos.active ? 1 : 0,
              background: `radial-gradient(280px circle at ${glarePos.x}% ${glarePos.y}%, rgba(246, 244, 238, 0.11), transparent 65%)`,
            }}
          />
        ) : null}

        {/* Sculpted inner screen */}
        <div className="relative z-10 flex h-full flex-col overflow-hidden rounded-[29px] border border-[#ECF5F1]/10 bg-[#0B141A]">
          {/* Phone status bar with Dynamic Island */}
          <div className="flex items-center justify-between bg-[#101D19] px-5 pt-2 pb-1.5">
            <span className="font-mono text-[10px] font-medium tabular-nums text-[#C9D6D1]">
              22:15
            </span>
            <span
              aria-hidden="true"
              className="h-3.5 w-20 rounded-full bg-[#060A09] ring-1 ring-[#ECF5F1]/8"
            />
            <span className="font-mono text-[10px] text-emerald-300">24/7</span>
          </div>

          {/* WhatsApp Business Header */}
          <div className="flex items-center justify-between border-b border-[#ECF5F1]/8 bg-[#12201C] px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-400/35 bg-emerald-500/15 text-[13px] font-semibold tracking-tight text-emerald-200">
                {clinic.shortName.slice(0, 2).toUpperCase()}
                <span
                  className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#12201C] bg-emerald-400"
                  aria-hidden="true"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[14px] font-semibold text-[#F6F4EE]">
                    {clinic.name}
                  </span>
                  <ShieldCheck
                    className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                    aria-label="Verified Business"
                  />
                </div>
                <p className="truncate text-[11px] text-emerald-300/90">
                  {isSending
                    ? lang === "sq"
                      ? "duke shkruar..."
                      : "typing..."
                    : lang === "sq"
                      ? "online, përgjigjet brenda 1 sekonde"
                      : "online, replies in under 1 second"}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-[#ECF5F1]/12 bg-[#0B141A]/75 px-2 py-0.5 font-mono text-[10px] text-[#B6C7C0]">
              WhatsApp
            </span>
          </div>

          {/* Subtle After-Hours Context Pill */}
          <div className="wa-chat-surface flex justify-center pt-2.5 pb-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D9B97E]/22 bg-[#141E1B]/95 px-2.5 py-0.5 text-[10px] text-[#E6CE9A]">
              <Lock className="h-2.5 w-2.5" aria-hidden="true" />
              {lang === "sq"
                ? "Përgjigje automatike edhe jashtë orarit"
                : "Automatic replies even after business hours"}
            </span>
          </div>

          {/* Chat Messages Stream */}
          <div
            ref={scrollRef}
            className="wa-chat-surface clinical-scroll flex-1 space-y-2.5 overflow-y-auto px-3 py-2.5"
            role="log"
            aria-live="polite"
            aria-label="WhatsApp conversation"
          >
            <AnimatePresence initial={false}>
              {messages.map((msg) => {
                const isPatient = msg.role === "patient";
                const showQuickReplies =
                  !isPatient && msg.id === lastAssistantId && msg.quickReplies.length > 0;

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className={`flex flex-col ${isPatient ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={[
                        "max-w-[87%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-[1.48] whitespace-pre-line shadow-[0_8px_20px_-10px_rgba(0,0,0,0.65)]",
                        isPatient
                          ? "rounded-br-md border border-emerald-400/25 bg-[#0D4D3D] text-[#F6F4EE]"
                          : "rounded-bl-md border border-[#ECF5F1]/10 bg-[#15221E] text-[#EDF3F0]",
                      ].join(" ")}
                    >
                      <p>{msg.text}</p>
                      <div className="mt-1 flex items-center justify-end gap-1 font-mono text-[10px] tabular-nums text-[#9FB5AD]">
                        <span>{formatMessageTime(msg.createdAt)}</span>
                        {isPatient ? (
                          <CheckCheck
                            className="h-3.5 w-3.5 text-emerald-300"
                            aria-label="Read"
                          />
                        ) : null}
                      </div>
                    </div>

                    {showQuickReplies ? (
                      <div className="mt-2 flex max-w-[94%] flex-wrap gap-1.5">
                        {msg.quickReplies.map((qr) => (
                          <button
                            key={qr.id}
                            type="button"
                            disabled={isSending}
                            onClick={() => handleQuickReplyClick(qr)}
                            className="cursor-pointer rounded-full border border-emerald-400/40 bg-[#102921] px-3 py-1.5 text-[12px] font-medium text-emerald-100 transition duration-200 hover:-translate-y-0.5 hover:border-emerald-300/75 hover:bg-emerald-500/25 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {qr.title}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {isSending ? (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-start"
              >
                <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-[#ECF5F1]/10 bg-[#15221E] px-3.5 py-3">
                  <span className="typing-dot h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span className="typing-dot h-1.5 w-1.5 rounded-full bg-emerald-400 [animation-delay:160ms]" />
                  <span className="typing-dot h-1.5 w-1.5 rounded-full bg-emerald-400 [animation-delay:320ms]" />
                </div>
              </motion.div>
            ) : null}
          </div>

          {/* WhatsApp Composer */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-[#ECF5F1]/8 bg-[#12201C] px-3 py-2.5"
          >
            <input
              type="text"
              value={draft}
              onFocus={onUserInteract}
              onChange={(e) => {
                onUserInteract();
                setDraft(e.target.value);
              }}
              maxLength={600}
              placeholder={
                lang === "sq"
                  ? `Shkruani si ${customerLower} në WhatsApp...`
                  : `Type as a ${customerLower} on WhatsApp...`
              }
              aria-label={
                lang === "sq"
                  ? `Shkruani mesazhin e ${customerLower}`
                  : `Type ${customerLower} WhatsApp message`
              }
              className="flex-1 rounded-full border border-[#ECF5F1]/12 bg-[#0B141A] px-3.5 py-2 text-[13px] text-[#F6F4EE] placeholder:text-[#7F968E] focus:border-emerald-400/55 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSending || !draft.trim()}
              aria-label={lang === "sq" ? "Dërgo mesazhin" : "Send message"}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-emerald-500 text-[#06130E] transition hover:scale-105 hover:bg-emerald-400 active:scale-95 disabled:cursor-not-allowed disabled:bg-emerald-500/30 disabled:text-[#849991]"
            >
              <SendHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
