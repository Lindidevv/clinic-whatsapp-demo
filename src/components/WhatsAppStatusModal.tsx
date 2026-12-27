"use client";

import { useState } from "react";
import { Check, CheckCircle2, Copy, Radio, X } from "lucide-react";
import type { Lang } from "@/config/clinics";
import type { MetaStatus } from "@/lib/whatsapp/meta";

interface WhatsAppStatusModalProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  metaStatus: MetaStatus;
  storageMode: string;
}

export function WhatsAppStatusModal({
  open,
  onClose,
  lang,
  metaStatus,
  storageMode,
}: WhatsAppStatusModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${metaStatus.webhookPath}`
      : metaStatus.webhookPath;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const checks = [
    { label: "META_VERIFY_TOKEN", ok: metaStatus.verifyTokenSet },
    { label: "META_APP_SECRET (HMAC)", ok: metaStatus.appSecretSet },
    { label: "META_ACCESS_TOKEN", ok: metaStatus.accessTokenSet },
    { label: "META_PHONE_NUMBER_ID", ok: metaStatus.phoneNumberIdSet },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Meta WhatsApp Cloud API Status"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#ECF5F1]/14 bg-[#111917] p-5 shadow-[0_32px_80px_-24px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
              <Radio className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-[16px] font-semibold text-[#F6F4EE]">
                Meta WhatsApp Cloud API
              </h3>
              <p className="text-[12px] text-[#9BB0A8]">
                {metaStatus.configured
                  ? lang === "sq"
                    ? "I lidhur dhe aktiv për mesazhe reale"
                    : "Connected and active for real WhatsApp messages"
                  : lang === "sq"
                    ? "Webhook gati — lidhet me numrin e klinikës brenda 10 minutash"
                    : "Webhook ready — connects to any clinic's WhatsApp number in 10 minutes"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="cursor-pointer rounded-lg border border-[#ECF5F1]/10 p-1.5 text-[#9BB0A8] transition hover:text-[#F6F4EE]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="rounded-xl border border-[#ECF5F1]/10 bg-[#0B1210] p-3">
            <p className="text-[11px] font-medium text-[#8FA59D]">Webhook Callback URL</p>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <code className="truncate font-mono text-[12px] text-emerald-300">{webhookUrl}</code>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#ECF5F1]/12 bg-[#16211E] px-2.5 py-1 text-[11px] font-medium text-[#E6EEEB] hover:border-emerald-400/35"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {checks.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-xl border border-[#ECF5F1]/8 bg-[#0E1513] px-3 py-2 font-mono text-[11px]"
              >
                <span className="truncate text-[#C9D6D1]">{item.label}</span>
                <span className={item.ok ? "text-emerald-300" : "text-[#7E948C]"}>
                  {item.ok ? "SET" : "ENV"}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-[#ECF5F1]/8 bg-[#0E1513] px-3.5 py-3 text-[12px] text-[#B7C6C0]">
            <p className="font-semibold text-[#F6F4EE]">
              {lang === "sq"
                ? "Si lidhet me numrin real të klinikës (€0/muaj):"
                : "Connect a real clinic number in 3 steps (€0/mo):"}
            </p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[12px]">
              <li>
                {lang === "sq"
                  ? "Krijoni aplikacion falas në developers.facebook.com me WhatsApp Cloud API."
                  : "Create a free Meta Developers app with the WhatsApp Cloud API product."}
              </li>
              <li>
                {lang === "sq"
                  ? "Vendosni Webhook URL më sipër dhe abonohuni në eventin messages."
                  : "Paste the Webhook URL above and subscribe to the messages field."}
              </li>
              <li>
                {lang === "sq"
                  ? "Shtoni 4 variablat ENV në Vercel — mesazhet reale në WhatsApp përpunohen nga i njëjti motor rezervimi dhe databazë (gati për t'u lidhur me kalendarin e përbashkët të klinikës)."
                  : "Add the 4 env vars in Vercel — real patient WhatsApp messages run through the same booking engine and database (isolated from this web sandbox until connected to your clinic's shared calendar)."}
              </li>
            </ol>
            <div className="mt-2.5 flex items-center gap-2 font-mono text-[11px] text-[#8FA59D]">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>Storage: {storageMode === "postgres" ? "Neon Postgres" : "Local Sandbox Store"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
