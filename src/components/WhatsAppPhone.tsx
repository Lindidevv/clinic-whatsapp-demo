"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCheck, Lock, SendHorizontal, ShieldCheck } from "lucide-react";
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

  const rotateXRaw = useMotionValue(0);
  const rotateYRaw = useMotionValue(0);
  const rotateX = useSpring(rotateXRaw, { stiffness: 180, damping: 24 });
  const rotateY = useSpring(rotateYRaw, { stiffness: 180, damping: 24 });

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
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    rotateXRaw.set(-relY * 5.5);
    rotateYRaw.set(relX * 5.5);
  };

  const handlePointerLeave = () => {
    rotateXRaw.set(0);
    rotateYRaw.set(0);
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

  return (
    <div
      className="w-full"
      style={{ perspective: 1200 }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <motion.div
        style={canTilt ? { rotateX, rotateY, transformStyle: "preserve-3d" } : undefined}
        className="relative mx-auto flex h-[585px] lg:h-[600px] w-full max-w-[390px] flex-col overflow-hidden rounded-[34px] border border-[#ECF5F1]/14 bg-[#0D1412] p-2.5 shadow-[0_30px_70px_-24px_rgba(0,0,0,0.85)]"
      >
        {/* Sculpted inner phone glass frame */}
        <div className="flex h-full flex-col overflow-hidden rounded-[26px] border border-[#ECF5F1]/10 bg-[#0B141A]">
          {/* WhatsApp Business Header */}
          <div className="flex items-center justify-between border-b border-[#ECF5F1]/8 bg-[#12201C] px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-400/35 bg-emerald-500/15 font-semibold tracking-tight text-emerald-200">
                {clinic.shortName.slice(0, 2).toUpperCase()}
                <span
                  className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-[#12201C] bg-emerald-400"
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
                      ? "online · përgjigjet në ~1s"
                      : "online · replies in ~1s"}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-[#ECF5F1]/12 bg-[#0B141A]/70 px-2 py-0.5 font-mono text-[10px] text-[#B7C6C0]">
              WhatsApp
            </span>
          </div>

          {/* Encryption pill */}
          <div className="wa-chat-surface flex justify-center pt-2.5 pb-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D9B97E]/20 bg-[#131E1B]/90 px-2.5 py-0.5 text-[10px] text-[#D9B97E]">
              <Lock className="h-2.5 w-2.5" aria-hidden="true" />
              {lang === "sq" ? "Asistent klinik 24/7 · Demo interaktive" : "24/7 Clinic Assistant · Live Sandbox"}
            </span>
          </div>

          {/* Chat messages stream */}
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
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className={`flex flex-col ${isPatient ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={[
                        "max-w-[86%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-[1.45] whitespace-pre-line shadow-[0_6px_18px_-10px_rgba(0,0,0,0.6)]",
                        isPatient
                          ? "rounded-br-md border border-emerald-400/20 bg-[#0D4A3B] text-[#F6F4EE]"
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
                      <div className="mt-2 flex flex-wrap gap-1.5 max-w-[92%]">
                        {msg.quickReplies.map((qr) => (
                          <button
                            key={qr.id}
                            type="button"
                            disabled={isSending}
                            onClick={() => handleQuickReplyClick(qr)}
                            className="cursor-pointer rounded-full border border-emerald-400/35 bg-[#10261F] px-3 py-1.5 text-[12px] font-medium text-emerald-200 transition hover:border-emerald-300/65 hover:bg-emerald-500/20 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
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
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-400 [animation-delay:-0.2s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-400 [animation-delay:-0.1s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-emerald-400" />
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
                  ? "Shkruani mesazhin në WhatsApp..."
                  : "Type a WhatsApp message..."
              }
              aria-label={
                lang === "sq" ? "Shkruani mesazhin e pacientit" : "Type patient WhatsApp message"
              }
              className="flex-1 rounded-full border border-[#ECF5F1]/12 bg-[#0B141A] px-3.5 py-2 text-[13px] text-[#F6F4EE] placeholder:text-[#7E948C] focus:border-emerald-400/50 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSending || !draft.trim()}
              aria-label={lang === "sq" ? "Dërgo mesazhin" : "Send message"}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-emerald-500 text-[#06130E] transition hover:bg-emerald-400 active:scale-95 disabled:cursor-not-allowed disabled:bg-emerald-500/30 disabled:text-[#849991]"
            >
              <SendHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
