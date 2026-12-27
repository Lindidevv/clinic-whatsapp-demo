"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, CalendarCheck2, Cpu, MessageSquareText, ShieldCheck } from "lucide-react";
import type { Lang } from "@/config/clinics";
import type { PipelineStage, PipelineStep } from "@/lib/store/types";

export interface SignalStageConfig {
  stage: PipelineStage;
  label: Record<Lang, string>;
  idleHint: Record<Lang, string>;
  Icon: typeof MessageSquareText;
}

interface SignalFibreCanvasProps {
  lang: Lang;
  trace: PipelineStep[];
  pulseKey: number;
  isProcessing: boolean;
  isUrgent?: boolean;
  stages?: SignalStageConfig[];
  flowFromLabel?: string;
  flowToLabel?: Record<Lang, string>;
}

const DEFAULT_STAGES: SignalStageConfig[] = [
  {
    stage: "received",
    label: { sq: "Mesazhi hyn", en: "Message In" },
    idleHint: { sq: "Nga WhatsApp 24/7", en: "From WhatsApp 24/7" },
    Icon: MessageSquareText,
  },
  {
    stage: "intent",
    label: { sq: "Kuptimi AI", en: "AI Intent" },
    idleHint: { sq: "Shqip ose English", en: "Albanian or English" },
    Icon: Cpu,
  },
  {
    stage: "tool_exec",
    label: { sq: "Kontrolli i orarit", en: "Slot Guard" },
    idleHint: { sq: "Zero dublime", en: "Zero double-books" },
    Icon: ShieldCheck,
  },
  {
    stage: "calendar_sync",
    label: { sq: "Kalendari live", en: "Desk Sync" },
    idleHint: { sq: "Bllokohet direkt", en: "Locks live on desk" },
    Icon: CalendarCheck2,
  },
];

export function SignalFibreCanvas({
  lang,
  trace,
  pulseKey,
  isProcessing,
  isUrgent = false,
  stages = DEFAULT_STAGES,
  flowFromLabel = "WhatsApp",
  flowToLabel = { sq: "Kalendari", en: "Calendar" },
}: SignalFibreCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activeStageIdx, setActiveStageIdx] = useState<number>(-1);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  const pulseProgressRef = useRef(2);
  const shockwaveRef = useRef(2);
  const isProcessingRef = useRef(isProcessing);
  const isUrgentRef = useRef(isUrgent);
  const hoveredRef = useRef<number | null>(null);

  isProcessingRef.current = isProcessing;
  isUrgentRef.current = isUrgent;
  hoveredRef.current = hoveredIdx;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Trigger directional light burst & shockwave when a real turn completes
  useEffect(() => {
    if (isProcessing) {
      pulseProgressRef.current = 0;
      setActiveStageIdx(0);
      const t1 = window.setTimeout(() => setActiveStageIdx(1), 190);
      const t2 = window.setTimeout(() => setActiveStageIdx(2), 420);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }

    if (pulseKey === 0) return;

    pulseProgressRef.current = 0;
    shockwaveRef.current = 0;
    setActiveStageIdx(0);
    const timers = [
      window.setTimeout(() => setActiveStageIdx(1), 140),
      window.setTimeout(() => setActiveStageIdx(2), 300),
      window.setTimeout(() => setActiveStageIdx(3), 460),
    ];
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [pulseKey, isProcessing]);

  // Persistent 60 fps Ambrel-inspired optical fibre & shockwave loop
  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const strands = Array.from({ length: 9 }, (_, i) => ({
      offset: (i - 4) * 16,
      speed: 0.42 + (i % 4) * 0.12,
      amp: 8 + (i % 3) * 5,
      phase: i * 0.78,
      accent: i === 2 || i === 6 ? "champagne" : "emerald",
    }));

    const startTime = performance.now();

    const draw = (now: number) => {
      const t = (now - startTime) * 0.001;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === 0 || h === 0) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      ctx.clearRect(0, 0, w, h);

      const midY = h * 0.5;
      const processing = isProcessingRef.current;
      const urgent = isUrgentRef.current;
      const boost = hoveredRef.current !== null ? 0.14 : 0;

      if (processing) {
        pulseProgressRef.current = (t * 1.35) % 1.2;
      } else if (pulseProgressRef.current < 1.35) {
        pulseProgressRef.current += 0.022;
      }

      if (shockwaveRef.current < 1.2) {
        shockwaveRef.current += 0.024;
      }

      const primaryRgb = urgent ? "244, 63, 94" : "16, 185, 129";
      const secondaryRgb = "217, 185, 126";

      // Expanding surgical confirmation shockwave ring on calendar lock
      if (shockwaveRef.current < 1) {
        const sr = shockwaveRef.current;
        const radius = 16 + sr * Math.min(w, h) * 0.48;
        const alpha = (1 - sr) * 0.45;
        ctx.beginPath();
        ctx.arc(w * 0.5, midY, radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${primaryRgb}, ${alpha})`;
        ctx.lineWidth = 2 * (1 - sr) + 0.5;
        ctx.stroke();
      }

      for (const strand of strands) {
        const yStart = midY + strand.offset * 1.7;
        const yEnd = midY + strand.offset * 1.25;
        const c1y =
          midY +
          strand.offset * 0.45 +
          Math.sin(t * strand.speed + strand.phase) * strand.amp;
        const c2y =
          midY +
          strand.offset * 0.65 +
          Math.cos(t * strand.speed * 0.88 + strand.phase) * strand.amp;

        const rgb = strand.accent === "champagne" && !urgent ? secondaryRgb : primaryRgb;
        const baseAlpha = processing ? 0.36 : 0.2 + boost;

        const grad = ctx.createLinearGradient(0, yStart, w, yEnd);
        grad.addColorStop(0, `rgba(${rgb}, 0.04)`);
        grad.addColorStop(0.5, `rgba(${rgb}, ${baseAlpha})`);
        grad.addColorStop(1, `rgba(${rgb}, 0.08)`);

        ctx.beginPath();
        ctx.moveTo(0, yStart);
        ctx.bezierCurveTo(w * 0.34, c1y, w * 0.66, c2y, w, yEnd);
        ctx.strokeStyle = grad;
        ctx.lineWidth = strand.offset === 0 ? 1.85 : 1.05;
        ctx.stroke();

        // Traveling signal photon left -> right
        const activeP = Math.min(
          Math.max(pulseProgressRef.current - Math.abs(strand.offset) * 0.0022, 0),
          1,
        );
        const burstActive =
          processing || (pulseProgressRef.current < 1.2 && activeP > 0.01 && activeP < 0.99);
        const ambientP = (((t * 0.24 * strand.speed + strand.phase * 0.19) % 1) + 1) % 1;
        const u = burstActive ? activeP : ambientP;

        const inv = 1 - u;
        const px =
          3 * inv * inv * u * (w * 0.34) +
          3 * inv * u * u * (w * 0.66) +
          u * u * u * w;
        const py =
          inv * inv * inv * yStart +
          3 * inv * inv * u * c1y +
          3 * inv * u * u * c2y +
          u * u * u * yEnd;

        const radius = burstActive ? 4.6 : 2.3;
        const glow = ctx.createRadialGradient(px, py, 0, px, py, radius * 3.4);
        glow.addColorStop(0, `rgba(246, 244, 238, ${burstActive ? 0.98 : 0.55})`);
        glow.addColorStop(0.35, `rgba(${rgb}, ${burstActive ? 0.88 : 0.42})`);
        glow.addColorStop(1, `rgba(${rgb}, 0)`);

        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, radius * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [reducedMotion]);

  const traceByStage = new Map(trace.map((s) => [s.stage, s]));

  return (
    <div
      className="relative flex flex-col justify-center"
      aria-label={lang === "sq" ? "Rrjedha live nga WhatsApp te kalendari" : "Live WhatsApp to Calendar Flow"}
    >
      {/* Desktop optical signal bridge */}
      <div className="relative hidden lg:flex lg:h-[600px] lg:w-full lg:flex-col lg:items-center lg:justify-center">
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        />

        {/* Subtle directional flow header */}
        <div className="relative z-10 mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#ECF5F1]/12 bg-[#0C1412]/90 px-3 py-1 text-[11px] font-medium text-[#C5D5CE] backdrop-blur-md">
          <span>{flowFromLabel}</span>
          <ArrowRight className="h-3 w-3 text-emerald-400" aria-hidden="true" />
          <span>{flowToLabel[lang]}</span>
        </div>

        <div className="relative z-10 flex w-full flex-col gap-2.5 px-1">
          {stages.map(({ stage, label, idleHint, Icon }, idx) => {
            const step = traceByStage.get(stage);
            const lit = activeStageIdx >= idx || Boolean(step);
            const isCurrent = activeStageIdx === idx && (isProcessing || pulseKey > 0);
            const urgentTone = isUrgent && idx >= 2 && lit;

            return (
              <div
                key={stage}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className={[
                  "rounded-2xl border px-3 py-2.5 backdrop-blur-md transition duration-300",
                  hoveredIdx === idx ? "-translate-y-0.5 border-emerald-400/45" : "",
                  lit
                    ? urgentTone
                      ? "border-rose-400/45 bg-[#1E1216]/92"
                      : "border-emerald-400/40 bg-[#0F1E1A]/94"
                    : "border-[#ECF5F1]/10 bg-[#0C1412]/88",
                  isCurrent
                    ? urgentTone
                      ? "shadow-[0_12px_28px_-12px_rgba(244,63,94,0.65)]"
                      : "shadow-[0_12px_28px_-12px_rgba(16,185,129,0.65)]"
                    : "",
                ].join(" ")}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={[
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors",
                        lit
                          ? urgentTone
                            ? "border-rose-400/45 bg-rose-500/18 text-rose-200"
                            : "border-emerald-400/40 bg-emerald-500/18 text-emerald-200"
                          : "border-[#ECF5F1]/10 bg-[#15201D] text-[#8EA39B]",
                      ].join(" ")}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="truncate text-[12px] font-semibold text-[#F6F4EE]">
                      {label[lang]}
                    </span>
                  </div>
                  {step ? (
                    <span
                      className={[
                        "font-mono text-[10px] font-medium tabular-nums",
                        urgentTone ? "text-rose-300" : "text-emerald-300",
                      ].join(" ")}
                    >
                      {step.ms}ms
                    </span>
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/35" />
                  )}
                </div>
                <p className="mt-1 truncate text-[11px] text-[#9BB0A8]">
                  {step?.detail ??
                    (isProcessing && idx === activeStageIdx
                      ? lang === "sq"
                        ? "duke analizuar..."
                        : "processing..."
                      : idleHint[lang])}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile compact horizontal flow pill */}
      <div className="flex items-center justify-between gap-1.5 rounded-2xl border border-[#ECF5F1]/10 bg-[#0F1715]/92 px-3 py-2 lg:hidden">
        {stages.map(({ stage, label, Icon }, idx) => {
          const step = traceByStage.get(stage);
          const lit = activeStageIdx >= idx || Boolean(step);
          const urgentTone = isUrgent && idx >= 2 && lit;
          return (
            <div key={stage} className="flex min-w-0 items-center gap-1.5">
              <span
                className={[
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
                  lit
                    ? urgentTone
                      ? "border-rose-400/45 bg-rose-500/18 text-rose-200"
                      : "border-emerald-400/40 bg-emerald-500/18 text-emerald-200"
                    : "border-[#ECF5F1]/10 bg-[#15201D] text-[#8EA39B]",
                ].join(" ")}
              >
                <Icon className="h-3 w-3" aria-hidden="true" />
              </span>
              <span className="truncate text-[11px] font-medium text-[#DCE6E2]">
                {label[lang].split(" ")[0]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
