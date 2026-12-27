"use client";

import { useMemo } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Stethoscope,
  UserCheck,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { ClinicConfig, Lang } from "@/config/clinics";
import type { StoredAppointment, StoredHandoff } from "@/lib/store/types";
import { CountUpMetric } from "./CountUpMetric";

interface ReceptionDashboardProps {
  clinic: ClinicConfig;
  lang: Lang;
  dates: string[];
  slotsByDate: Record<string, string[]>;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  appointments: StoredAppointment[];
  handoffs: StoredHandoff[];
  lastResponseMs: number;
  engineLabel: string;
  highlightedAppointmentId: string | null;
  onAcknowledgeHandoff: (handoffId: string) => void;
  onQuickBookSlot: (dateKey: string, timeSlot: string) => void;
}

const WEEKDAYS: Record<Lang, string[]> = {
  sq: ["Diel", "Hën", "Mar", "Mër", "Enj", "Pre", "Sht"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

function formatDayTab(dateKey: string, idx: number, lang: Lang): { top: string; bottom: string } {
  const d = new Date(`${dateKey}T12:00:00Z`);
  const weekday = Number.isNaN(d.getTime())
    ? dateKey.slice(5)
    : WEEKDAYS[lang][d.getUTCDay()] ?? dateKey.slice(5);
  const dayNum = dateKey.slice(8, 10);
  const monthNum = dateKey.slice(5, 7);
  if (idx === 0) {
    return {
      top: lang === "sq" ? "Radhës" : "Next Open",
      bottom: `${dayNum}.${monthNum}`,
    };
  }
  return { top: weekday, bottom: `${dayNum}.${monthNum}` };
}

export function ReceptionDashboard({
  clinic,
  lang,
  dates,
  slotsByDate,
  selectedDate,
  onSelectDate,
  appointments,
  handoffs,
  lastResponseMs,
  engineLabel,
  highlightedAppointmentId,
  onAcknowledgeHandoff,
  onQuickBookSlot,
}: ReceptionDashboardProps) {
  const activeAppointments = useMemo(
    () => appointments.filter((a) => a.status !== "cancelled"),
    [appointments],
  );

  const daySlots = slotsByDate[selectedDate] ?? [];

  const appointmentBySlot = useMemo(() => {
    const map = new Map<string, StoredAppointment>();
    for (const apt of activeAppointments) {
      if (apt.dateKey === selectedDate) {
        map.set(apt.timeSlot, apt);
      }
    }
    return map;
  }, [activeAppointments, selectedDate]);

  const openCountForDay = Math.max(0, daySlots.length - appointmentBySlot.size);
  const openHandoffs = handoffs.filter((h) => h.status === "open");

  return (
    <section
      aria-label={lang === "sq" ? "Kalendari live i recepsionit" : "Live Clinic Reception Desk"}
      className="flex h-[585px] lg:h-[600px] flex-col overflow-hidden rounded-[28px] border border-[#ECF5F1]/10 bg-[#111917] shadow-[0_28px_68px_-24px_rgba(0,0,0,0.75)]"
    >
      {/* Top KPI Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECF5F1]/8 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/12 text-emerald-300">
            <CalendarClock className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-[#F6F4EE]">
              {lang === "sq" ? "Recepsioni Live" : "Live Reception Desk"} · {clinic.shortName}
            </h2>
            <p className="text-[12px] text-[#9BB0A8]">
              {lang === "sq"
                ? "Çdo rezervim nga WhatsApp sinkronizohet automatikisht"
                : "Every WhatsApp booking locks directly onto the chair schedule"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ECF5F1]/12 bg-[#16211E] px-2.5 py-1 font-mono text-[11px] text-[#D5E1DC]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            {engineLabel}
          </span>
        </div>
      </div>

      {/* Metrics Strip — hairline separated (no nested cards) */}
      <div className="grid grid-cols-3 divide-x divide-[#ECF5F1]/8 border-b border-[#ECF5F1]/8 bg-[#0E1513]/70">
        <div className="px-4 py-3">
          <p className="text-[11px] font-medium text-[#8FA59D]">
            {lang === "sq" ? "Përgjigjja" : "Response"}
          </p>
          <p className="mt-0.5 text-[18px] font-semibold text-[#F6F4EE]">
            <CountUpMetric value={lastResponseMs} suffix="ms" />
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="text-[11px] font-medium text-[#8FA59D]">
            {lang === "sq" ? "Termine aktive" : "Active Bookings"}
          </p>
          <p className="mt-0.5 text-[18px] font-semibold text-emerald-300">
            <CountUpMetric value={activeAppointments.length} />
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="text-[11px] font-medium text-[#8FA59D]">
            {lang === "sq" ? "Orare të lira" : "Open Slots"}
          </p>
          <p className="mt-0.5 text-[18px] font-semibold text-[#D9B97E]">
            <CountUpMetric value={openCountForDay} />
          </p>
        </div>
      </div>

      {/* Urgent Receptionist Handoff Queue */}
      <AnimatePresence initial={false}>
        {handoffs.length > 0 ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="border-b border-rose-400/25 bg-rose-500/[0.08] px-5 py-3"
          >
            <div className="flex items-center justify-between gap-2 pb-2">
              <div className="flex items-center gap-2 text-[12px] font-semibold text-rose-200">
                <AlertTriangle className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                <span>
                  {lang === "sq"
                    ? `Njoftim urgjent për recepsionin (${openHandoffs.length} aktiv)`
                    : `Receptionist Escalation Queue (${openHandoffs.length} open)`}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              {handoffs.slice(0, 2).map((h) => {
                const isOpen = h.status === "open";
                return (
                  <div
                    key={h.id}
                    className={[
                      "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[12px]",
                      isOpen
                        ? "border-rose-400/35 bg-[#1D1216]/90 text-[#F6F4EE]"
                        : "border-[#ECF5F1]/10 bg-[#121A18]/80 text-[#9BB0A8]",
                    ].join(" ")}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{h.patientName}</span>
                        <span className="font-mono text-[11px] text-[#9BB0A8]">
                          {h.patientPhone}
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-[#D5E1DC]/90">{h.reason}</p>
                    </div>
                    {isOpen ? (
                      <button
                        type="button"
                        onClick={() => onAcknowledgeHandoff(h.id)}
                        className="cursor-pointer rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-100 transition hover:bg-rose-500/35 active:scale-95"
                      >
                        {lang === "sq" ? "Konfirmo marrjen" : "Acknowledge"}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/25 bg-emerald-500/12 px-2 py-0.5 text-[11px] text-emerald-300">
                        <UserCheck className="h-3 w-3" aria-hidden="true" />
                        {lang === "sq" ? "U mor përsipër" : "Acknowledged"}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Multi-day Tab Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#ECF5F1]/8 px-5 py-3">
        {dates.map((dateKey, idx) => {
          const active = dateKey === selectedDate;
          const bookedOnDay = activeAppointments.filter((a) => a.dateKey === dateKey).length;
          const label = formatDayTab(dateKey, idx, lang);

          return (
            <button
              key={dateKey}
              type="button"
              onClick={() => onSelectDate(dateKey)}
              className={[
                "relative flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5 text-left transition",
                active ? "text-[#F6F4EE]" : "text-[#93A8A0] hover:text-[#D5E1DC]",
              ].join(" ")}
            >
              {active ? (
                <motion.span
                  layoutId="active-day-pill"
                  transition={{ type: "spring", stiffness: 360, damping: 30 }}
                  className="absolute inset-0 rounded-xl border border-emerald-400/35 bg-emerald-500/15"
                />
              ) : null}
              <span className="relative z-10 text-[12px] font-semibold">{label.top}</span>
              <span className="relative z-10 font-mono text-[11px] tabular-nums opacity-80">
                {label.bottom}
              </span>
              {bookedOnDay > 0 ? (
                <span className="relative z-10 rounded-full bg-emerald-400/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-emerald-200">
                  {bookedOnDay}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Live Slot Matrix */}
      <div className="clinical-scroll flex-1 overflow-y-auto px-5 py-3.5">
        <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-2">
          {daySlots.map((slot) => {
            const apt = appointmentBySlot.get(slot);
            const isHighlighted = Boolean(apt && apt.id === highlightedAppointmentId);

            if (apt) {
              const isRescheduled = apt.status === "rescheduled";
              return (
                <motion.div
                  key={`${selectedDate}-${slot}`}
                  layout
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className={[
                    "relative overflow-hidden rounded-xl border px-3.5 py-2.5 transition-colors",
                    isHighlighted
                      ? "border-emerald-300/75 bg-emerald-500/18 shadow-[0_12px_28px_-14px_rgba(16,185,129,0.7)]"
                      : isRescheduled
                        ? "border-[#D9B97E]/40 bg-[#D9B97E]/[0.09]"
                        : "border-emerald-400/28 bg-emerald-500/[0.08]",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-semibold tabular-nums text-emerald-200">
                      {slot}
                    </span>
                    <span
                      className={[
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                        isRescheduled
                          ? "bg-[#D9B97E]/20 text-[#F2DCAD]"
                          : "bg-emerald-400/20 text-emerald-200",
                      ].join(" ")}
                    >
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      {isRescheduled
                        ? lang === "sq"
                          ? "Zhvendosur"
                          : "Rescheduled"
                        : lang === "sq"
                          ? "Konfirmuar"
                          : "Confirmed"}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[13px] font-semibold text-[#F6F4EE]">
                    {apt.patientName}
                  </p>
                  <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-[#B7C6C0]">
                    <span className="truncate">{apt.serviceLabel}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-[#D9B97E]">
                      <Stethoscope className="h-3 w-3" aria-hidden="true" />
                      {apt.doctorName.replace("Dr. ", "")}
                    </span>
                  </div>
                </motion.div>
              );
            }

            return (
              <button
                key={`${selectedDate}-${slot}`}
                type="button"
                onClick={() => onQuickBookSlot(selectedDate, slot)}
                className="group flex cursor-pointer items-center justify-between rounded-xl border border-[#ECF5F1]/8 bg-[#0D1412]/80 px-3.5 py-2.5 text-left transition hover:border-emerald-400/35 hover:bg-[#13201C]"
              >
                <div className="flex items-center gap-2">
                  <Clock3
                    className="h-3.5 w-3.5 text-[#758B83] transition group-hover:text-emerald-300"
                    aria-hidden="true"
                  />
                  <span className="font-mono text-[12px] font-medium tabular-nums text-[#C9D6D1]">
                    {slot}
                  </span>
                </div>
                <span className="text-[11px] text-[#7E948C] transition group-hover:text-emerald-300">
                  {lang === "sq" ? "I lirë · Rezervo" : "Open · Book"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Honest Demo Disclaimer Strip */}
      <div className="border-t border-[#ECF5F1]/8 bg-[#0D1412] px-5 py-2.5 text-[11px] text-[#8FA59D]">
        {clinic.demoDisclaimer[lang]}
      </div>
    </section>
  );
}
