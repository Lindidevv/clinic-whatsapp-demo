"use client";

import {
  AlertTriangle,
  CalendarPlus,
  CalendarSync,
  Play,
  ReceiptText,
  RotateCcw,
  Square,
} from "lucide-react";
import type { Lang } from "@/config/clinics";

interface ScenarioDockProps {
  lang: Lang;
  isBusy: boolean;
  isTourRunning: boolean;
  onTriggerScenario: (message: string) => void;
  onToggleTour: () => void;
  onReset: () => void;
}

export function ScenarioDock({
  lang,
  isBusy,
  isTourRunning,
  onTriggerScenario,
  onToggleTour,
  onReset,
}: ScenarioDockProps) {
  const scenarios =
    lang === "sq"
      ? [
          {
            id: "book",
            label: "Rezervo pastrim",
            message: "Dua termin për pastrim dhëmbësh",
            Icon: CalendarPlus,
            tone: "emerald",
          },
          {
            id: "reschedule",
            label: "Ndrysho terminin",
            message: "Dua ta ndryshoj terminin",
            Icon: CalendarSync,
            tone: "neutral",
          },
          {
            id: "prices",
            label: "Çmimet & Orari",
            message: "Sa kushton pastrimi dhe cili është orari?",
            Icon: ReceiptText,
            tone: "neutral",
          },
          {
            id: "urgent",
            label: "Dhimbje urgjente",
            message: "Kam dhimbje të fortë dhëmbi dhe ënjtje",
            Icon: AlertTriangle,
            tone: "coral",
          },
        ]
      : [
          {
            id: "book",
            label: "Book cleaning",
            message: "I want to book teeth cleaning",
            Icon: CalendarPlus,
            tone: "emerald",
          },
          {
            id: "reschedule",
            label: "Reschedule",
            message: "I want to reschedule my appointment",
            Icon: CalendarSync,
            tone: "neutral",
          },
          {
            id: "prices",
            label: "Prices & Hours",
            message: "What are your prices and working hours?",
            Icon: ReceiptText,
            tone: "neutral",
          },
          {
            id: "urgent",
            label: "Urgent pain",
            message: "I have severe tooth pain and swelling",
            Icon: AlertTriangle,
            tone: "coral",
          },
        ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#ECF5F1]/10 bg-[#111917]/92 px-3.5 py-3 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.8)]">
      <div className="flex flex-wrap items-center gap-2">
        {scenarios.map(({ id, label, message, Icon, tone }) => (
          <button
            key={id}
            type="button"
            disabled={isBusy}
            onClick={() => onTriggerScenario(message)}
            className={[
              "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-[12px] font-medium transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
              tone === "emerald"
                ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25"
                : tone === "coral"
                  ? "border-rose-400/35 bg-rose-500/12 text-rose-100 hover:bg-rose-500/22"
                  : "border-[#ECF5F1]/12 bg-[#16211E] text-[#E6EEEB] hover:border-[#ECF5F1]/25 hover:bg-[#1C2A26]",
            ].join(" ")}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleTour}
          className={[
            "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-[12px] font-semibold transition active:scale-[0.98]",
            isTourRunning
              ? "border-[#D9B97E]/50 bg-[#D9B97E]/20 text-[#F6E4BE]"
              : "border-[#D9B97E]/35 bg-[#1B1A15] text-[#EBD09B] hover:border-[#D9B97E]/55 hover:bg-[#242118]",
          ].join(" ")}
        >
          {isTourRunning ? (
            <>
              <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              <span>{lang === "sq" ? "Ndalo turin" : "Stop Tour"}</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>{lang === "sq" ? "Turi 30s Auto" : "Auto-Play 30s Tour"}</span>
            </>
          )}
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={onReset}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#ECF5F1]/12 bg-[#0E1513] px-3 py-2 text-[12px] font-medium text-[#B7C6C0] transition hover:border-[#ECF5F1]/25 hover:text-[#F6F4EE] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{lang === "sq" ? "Rifillo" : "Reset"}</span>
        </button>
      </div>
    </div>
  );
}
