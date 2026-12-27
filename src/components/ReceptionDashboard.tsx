"use client";

import { useMemo } from "react";
import {
  AlertTriangle,
  Briefcase,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Sparkles,
  Stethoscope,
  UserCheck,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type ClinicConfig, type ClinicService, type Lang, formatMoney } from "@/config/clinics";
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
      top: lang === "sq" ? "Radhës" : "Next",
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
  const serviceMap = useMemo(() => {
    const map = new Map<string, ClinicService>();
    for (const s of clinic.services) {
      map.set(s.id, s);
    }
    return map;
  }, [clinic.services]);

  const activeAppointments = useMemo(
    () => appointments.filter((a) => a.status !== "cancelled"),
    [appointments],
  );

  const defaultServicePrice = clinic.services[0]?.price ?? 0;

  const totalBookedValue = useMemo(
    () =>
      activeAppointments.reduce(
        (sum, apt) => sum + (serviceMap.get(apt.serviceId)?.price ?? defaultServicePrice),
        0,
      ),
    [activeAppointments, serviceMap, defaultServicePrice],
  );

  const isClinical = clinic.escalationMode === "clinical-urgent";
  const StaffIcon = isClinical ? Stethoscope : Briefcase;

  const daySlots = slotsByDate[selectedDate] ?? [];

  const dayAppointments = useMemo(
    () =>
      activeAppointments
        .filter((a) => a.dateKey === selectedDate)
        .sort((a, b) => a.timeSlot.localeCompare(b.timeSlot)),
    [activeAppointments, selectedDate],
  );

  const occupiedSlots = useMemo(
    () => new Set(dayAppointments.map((a) => a.timeSlot)),
    [dayAppointments],
  );

  const openSlots = useMemo(
    () => daySlots.filter((slot) => !occupiedSlots.has(slot)),
    [daySlots, occupiedSlots],
  );

  const openHandoffs = handoffs.filter((h) => h.status === "open");

  return (
    <div className="flex w-full flex-col">
      {/* Clear Role Bar matching the Phone on the left */}
      <div className="mb-2 flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-[12px] font-semibold text-[#F6F4EE]">
          <span className="flex h-5 w-5 items-center justify-center rounded-md border border-[#D9B97E]/35 bg-[#D9B97E]/15 text-[#EBD09B]">
            <CalendarCheck2 className="h-3 w-3" aria-hidden="true" />
          </span>
          <span>2. {clinic.terminology.deskTitle[lang]}</span>
        </div>
        <span className="text-[11px] text-[#8FA59D]">
          {lang === "sq" ? "Përditësohet automatikisht" : "Updates automatically"}
        </span>
      </div>

      <section
        aria-label={clinic.terminology.deskTitle[lang]}
        className="flex h-[565px] lg:h-[572px] flex-col overflow-hidden rounded-[28px] border border-[#ECF5F1]/12 bg-[#0F1715] shadow-[0_32px_74px_-24px_rgba(0,0,0,0.82)]"
      >
        {/* Top Desk Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECF5F1]/8 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/12 text-emerald-300">
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-[#F6F4EE]">
                {clinic.terminology.deskTitle[lang]} · {clinic.shortName}
              </h2>
              <p className="text-[12px] text-[#9BB0A8]">
                {lang === "sq"
                  ? "Rezervime të konfirmuara dhe orare të lira në kohë reale"
                  : "Confirmed bookings and open times updated in real time"}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ECF5F1]/12 bg-[#15201D] px-2.5 py-1 font-mono text-[11px] text-[#D5E1DC]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            {engineLabel}
          </span>
        </div>

        {/* Metrics Strip (hairline separated, zero nested cards) */}
        <div className="grid grid-cols-2 divide-x divide-y divide-[#ECF5F1]/8 border-b border-[#ECF5F1]/8 bg-[#0B1210]/75 sm:grid-cols-4 sm:divide-y-0">
          <div className="px-4 py-2.5">
            <p className="text-[11px] font-medium text-[#8FA59D]">
              {lang === "sq" ? "Termine aktive" : "Confirmed"}
            </p>
            <p className="mt-0.5 text-[18px] font-semibold text-emerald-300">
              <CountUpMetric value={activeAppointments.length} />
            </p>
          </div>
          <div className="px-4 py-2.5">
            <p className="text-[11px] font-medium text-[#8FA59D]">
              {lang === "sq" ? "Vlera shembull" : "Booked Value"}
            </p>
            <p className="mt-0.5 text-[18px] font-semibold text-[#EBD09B]">
              <CountUpMetric value={Math.round(totalBookedValue)} prefix={clinic.currency.symbol} />
            </p>
          </div>
          <div className="px-4 py-2.5">
            <p className="text-[11px] font-medium text-[#8FA59D]">
              {lang === "sq" ? "Përgjigjja" : "Response"}
            </p>
            <p className="mt-0.5 text-[18px] font-semibold text-[#F6F4EE]">
              <CountUpMetric value={lastResponseMs} suffix="ms" />
            </p>
          </div>
          <div className="px-4 py-2.5">
            <p className="text-[11px] font-medium text-[#8FA59D]">
              {lang === "sq" ? "Orare të lira" : "Open Slots"}
            </p>
            <p className="mt-0.5 text-[18px] font-semibold text-[#C9D6D1]">
              <CountUpMetric value={openSlots.length} />
            </p>
          </div>
        </div>

        {/* Urgent Receptionist Handoff Queue (scrollable if 3+) */}
        <AnimatePresence initial={false}>
          {handoffs.length > 0 ? (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="border-b border-rose-400/28 bg-rose-500/[0.08] px-5 py-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2">
                <div className="flex items-center gap-2 text-[12px] font-semibold text-rose-200">
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                  <span>
                    {lang === "sq"
                      ? `Njoftim urgjent për ekipin (${openHandoffs.length} aktiv)`
                      : `Priority Team Escalations (${openHandoffs.length} open)`}
                  </span>
                </div>
              </div>

              <div className="clinical-scroll max-h-28 space-y-2 overflow-y-auto pr-1">
                {handoffs.map((h) => {
                  const isOpen = h.status === "open";
                  return (
                    <div
                      key={h.id}
                      className={[
                        "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[12px]",
                        isOpen
                          ? "border-rose-400/40 bg-[#1F1216]/95 text-[#F6F4EE]"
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
                          className="cursor-pointer rounded-lg border border-rose-400/45 bg-rose-500/25 px-2.5 py-1 text-[11px] font-semibold text-rose-50 transition hover:bg-rose-500/40 active:scale-95"
                        >
                          {lang === "sq" ? "Konfirmo marrjen" : "Acknowledge"}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-200">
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

        {/* Multi-day Interactive Tab Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#ECF5F1]/8 px-5 py-2.5">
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
                    className="absolute inset-0 rounded-xl border border-emerald-400/40 bg-emerald-500/16"
                  />
                ) : null}
                <span className="relative z-10 text-[12px] font-semibold">{label.top}</span>
                <span className="relative z-10 font-mono text-[11px] tabular-nums opacity-85">
                  {label.bottom}
                </span>
                {bookedOnDay > 0 ? (
                  <span className="relative z-10 rounded-full bg-emerald-400/22 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-emerald-200">
                    {bookedOnDay}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Two-Part Clear Clinical Schedule */}
        <div className="clinical-scroll flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Part A: Confirmed Appointments Hero List */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-[12px] font-semibold text-[#D5E1DC]">
                {lang === "sq"
                  ? `Termine të rezervuara (${dayAppointments.length})`
                  : `Confirmed appointments (${dayAppointments.length})`}
              </h3>
              <span className="text-[11px] text-[#7F968E]">
                {lang === "sq" ? "Të mbrojtura nga dublimi" : "Protected from double-booking"}
              </span>
            </div>

            {dayAppointments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#ECF5F1]/14 bg-[#0B1210]/70 px-4 py-4 text-[12px] text-[#9BB0A8]">
                {lang === "sq"
                  ? "Nuk ka termine ende për këtë ditë. Klikoni një orar të lirë më poshtë për të provuar rezervimin."
                  : "No bookings on this day yet. Click any open time chip below to simulate a booking."}
              </div>
            ) : (
              <div className="space-y-2">
                <AnimatePresence initial={false}>
                  {dayAppointments.map((apt) => {
                    const isHighlighted = apt.id === highlightedAppointmentId;
                    const isRescheduled = apt.status === "rescheduled";
                    const matchedService = serviceMap.get(apt.serviceId);
                    const formattedPrice = matchedService
                      ? formatMoney(
                          matchedService.price,
                          clinic.currency,
                          matchedService.priceLabel,
                          lang,
                        )
                      : formatMoney(defaultServicePrice, clinic.currency, undefined, lang);

                    return (
                      <motion.div
                        key={apt.id}
                        layout
                        initial={{ opacity: 0, y: 10, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                        className={[
                          "relative overflow-hidden rounded-2xl border px-4 py-3 transition-colors",
                          isHighlighted
                            ? "border-emerald-300/80 bg-emerald-500/20 shadow-[0_14px_34px_-16px_rgba(16,185,129,0.75)]"
                            : isRescheduled
                              ? "border-[#D9B97E]/45 bg-[#D9B97E]/[0.09]"
                              : "border-emerald-400/28 bg-[#12221D]",
                        ].join(" ")}
                      >
                        {isHighlighted ? (
                          <div
                            aria-hidden="true"
                            className="animate-lock-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-emerald-200/30 to-transparent"
                          />
                        ) : null}

                        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex flex-col items-center justify-center rounded-xl border border-emerald-400/30 bg-[#0A1512] px-2.5 py-1.5">
                              <span className="font-mono text-[13px] font-semibold tabular-nums text-emerald-200">
                                {apt.timeSlot}
                              </span>
                              <span className="font-mono text-[10px] tabular-nums text-[#8FA59D]">
                                {apt.durationMin}m
                              </span>
                            </div>

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="truncate text-[14px] font-semibold text-[#F6F4EE]">
                                  {apt.patientName}
                                </p>
                                {isHighlighted ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2 py-0.5 text-[10px] font-semibold text-[#06130E]">
                                    <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                                    {lang === "sq" ? "Sapo u rezervua" : "Just booked"}
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-0.5 truncate text-[12px] text-[#B6C7C0]">
                                {apt.serviceLabel} ·{" "}
                                <span className="font-mono text-[#EBD09B]">{formattedPrice}</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1">
                            <span
                              className={[
                                "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                                isRescheduled
                                  ? "bg-[#D9B97E]/22 text-[#F5DFB0]"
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
                            <span className="inline-flex items-center gap-1 text-[11px] text-[#D9B97E]">
                              <StaffIcon className="h-3 w-3" aria-hidden="true" />
                              {apt.doctorName}
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Part B: Interactive Compact Open-Slots Pill Grid */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[12px] font-semibold text-[#D5E1DC]">
                {lang === "sq"
                  ? `Oraret e lira (${openSlots.length})`
                  : `Open times (${openSlots.length})`}
              </h3>
              <span className="text-[11px] text-[#8FA59D]">
                {lang === "sq"
                  ? "Kliko një orë për ta rezervuar menjëherë"
                  : "Click any hour to book it via WhatsApp"}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {openSlots.map((slot) => (
                <button
                  key={`${selectedDate}-${slot}`}
                  type="button"
                  onClick={() => onQuickBookSlot(selectedDate, slot)}
                  className="group inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#ECF5F1]/10 bg-[#0B1210] px-3 py-1.5 font-mono text-[12px] font-medium tabular-nums text-[#C9D6D1] transition duration-200 hover:-translate-y-0.5 hover:border-emerald-400/45 hover:bg-emerald-500/15 hover:text-emerald-100 active:scale-95"
                >
                  <Clock3
                    className="h-3 w-3 text-[#728981] transition group-hover:text-emerald-300"
                    aria-hidden="true"
                  />
                  <span>{slot}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Honest Demo Disclaimer Footer */}
        <div className="border-t border-[#ECF5F1]/8 bg-[#0B1210] px-5 py-2.5 text-[11px] text-[#8FA59D]">
          {clinic.demoDisclaimer[lang]}
        </div>
      </section>
    </div>
  );
}
