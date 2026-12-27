"use client";

import {
  AlertTriangle,
  CalendarPlus,
  Play,
  ReceiptText,
  RotateCcw,
  ShieldAlert,
  Square,
} from "lucide-react";
import type { Lang } from "@/config/clinics";

interface ScenarioDockProps {
  lang: Lang;
  isBusy: boolean;
  isTourRunning: boolean;
  busyDateKey: string;
  onTriggerScenario: (message: string) => void;
  onToggleTour: () => void;
  onReset: () => void;
}

function RollText({ label }: { label: string }) {
  return (
    <span className="roll-btn-track">
      <span className="roll-btn-inner">
        <span>{label}</span>
        <span aria-hidden="true">{label}</span>
      </span>
    </span>
  );
}

export function ScenarioDock({
  lang,
  isBusy,
  isTourRunning,
  busyDateKey,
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
            id: "conflict",
            label: "Provo orar të zënë (10:00)",
            message: `Dua pastrim dhëmbësh më ${busyDateKey} në 10:00`,
            Icon: ShieldAlert,
            tone: "neutral",
          },
          {
            id: "prices",
            label: "Çmimet & Orari",
            message: "Sa është çmimi dhe cili është orari?",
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
            id: "conflict",
            label: "Test busy slot (10:00)",
            message: `I want teeth cleaning on ${busyDateKey} at 10:00`,
            Icon: ShieldAlert,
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
            label: "Urgent pain alert",
            message: "I have severe tooth pain and swelling",
            Icon: AlertTriangle,
            tone: "coral",
          },
        ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#ECF5F1]/10 bg-[#0F1715]/94 px-3.5 py-2.5 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.8)]">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleTour}
          className={[
            "roll-btn inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-[12px] font-semibold transition active:scale-[0.98]",
            isTourRunning
              ? "border-[#D9B97E]/65 bg-[#D9B97E] text-[#090E0D]"
              : "border-[#D9B97E]/45 bg-[#D9B97E]/16 text-[#F5DFB0] hover:bg-[#D9B97E] hover:text-[#090E0D]",
          ].join(" ")}
        >
          {isTourRunning ? (
            <>
              <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              <RollText label={lang === "sq" ? "Ndalo turin" : "Stop tour"} />
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <RollText label={lang === "sq" ? "Shiko turin 15s" : "Auto-play 15s demo"} />
            </>
          )}
        </button>

        <span
          aria-hidden="true"
          className="hidden h-5 w-px bg-[#ECF5F1]/10 sm:inline-block"
        />

        {scenarios.map(({ id, label, message, Icon, tone }) => (
          <button
            key={id}
            type="button"
            disabled={isBusy}
            onClick={() => onTriggerScenario(message)}
            className={[
              "roll-btn inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-[12px] font-medium transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
              tone === "emerald"
                ? "border-emerald-400/40 bg-emerald-500/16 text-emerald-100 hover:bg-emerald-500/28"
                : tone === "coral"
                  ? "border-rose-400/38 bg-rose-500/12 text-rose-100 hover:bg-rose-500/24"
                  : "border-[#ECF5F1]/12 bg-[#15201D] text-[#E6EEEB] hover:border-[#ECF5F1]/28 hover:bg-[#1B2A25]",
            ].join(" ")}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <RollText label={label} />
          </button>
        ))}
      </div>

      <button
        type="button"
        disabled={isBusy}
        onClick={onReset}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#ECF5F1]/12 bg-[#0A110F] px-3 py-2 text-[12px] font-medium text-[#B6C7C0] transition hover:border-[#ECF5F1]/28 hover:text-[#F6F4EE] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{lang === "sq" ? "Rifillo" : "Reset"}</span>
      </button>
    </div>
  );
}
