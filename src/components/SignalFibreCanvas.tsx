"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarCheck2, Cpu, MessageSquareText, ShieldCheck } from "lucide-react";
import type { PipelineStage, PipelineStep } from "@/lib/store/types";

interface SignalFibreCanvasProps {
  trace: PipelineStep[];
  pulseKey: number;
  isProcessing: boolean;
  isUrgent?: boolean;
}

const STAGES: Array<{
  stage: PipelineStage;
  shortLabel: string;
  Icon: typeof MessageSquareText;
}> = [
  { stage: "received", shortLabel: "WhatsApp In", Icon: MessageSquareText },
  { stage: "intent", shortLabel: "AI Intent", Icon: Cpu },
  { stage: "tool_exec", shortLabel: "Slot Check", Icon: ShieldCheck },
  { stage: "calendar_sync", shortLabel: "Calendar Lock", Icon: CalendarCheck2 },
];

export function SignalFibreCanvas({
  trace,
  pulseKey,
  isProcessing,
  isUrgent = false,
}: SignalFibreCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activeStageIdx, setActiveStageIdx] = useState<number>(-1);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Sequentially light up pipeline nodes when a turn arrives or while processing
  useEffect(() => {
    if (isProcessing) {
      setActiveStageIdx(0);
      const t1 = window.setTimeout(() => setActiveStageIdx(1), 220);
      const t2 = window.setTimeout(() => setActiveStageIdx(2), 480);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }

    if (pulseKey === 0) return;

    setActiveStageIdx(0);
    const timers = [
      window.setTimeout(() => setActiveStageIdx(1), 170),
      window.setTimeout(() => setActiveStageIdx(2), 360),
      window.setTimeout(() => setActiveStageIdx(3), 560),
      window.setTimeout(() => setActiveStageIdx(3), 900),
    ];
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [pulseKey, isProcessing]);

  // 60 fps Ambrel-inspired luminous fibre canvas
  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let pulseProgress = pulseKey > 0 ? 0 : 1.5;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const strands = Array.from({ length: 7 }, (_, i) => ({
      offset: (i - 3) * 18,
      speed: 0.45 + (i % 3) * 0.14,
      amp: 9 + (i % 4) * 4,
      phase: i * 0.9,
      accent: i === 2 || i === 4 ? "champagne" : "emerald",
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
      if (isProcessing) {
        pulseProgress = (t * 1.15) % 1.25;
      } else if (pulseProgress < 1.35) {
        pulseProgress += 0.018;
      }

      const primaryRgb = isUrgent ? "244, 63, 94" : "16, 185, 129";
      const secondaryRgb = "217, 185, 126";

      for (const strand of strands) {
        const yStart = midY + strand.offset * 1.55;
        const yEnd = midY + strand.offset * 1.15;
        const c1y =
          midY +
          strand.offset * 0.45 +
          Math.sin(t * strand.speed + strand.phase) * strand.amp;
        const c2y =
          midY +
          strand.offset * 0.65 +
          Math.cos(t * strand.speed * 0.9 + strand.phase) * strand.amp;

        const rgb = strand.accent === "champagne" && !isUrgent ? secondaryRgb : primaryRgb;

        // Base glowing fibre
        const grad = ctx.createLinearGradient(0, yStart, w, yEnd);
        grad.addColorStop(0, `rgba(${rgb}, 0.05)`);
        grad.addColorStop(0.5, `rgba(${rgb}, ${isProcessing ? 0.34 : 0.2})`);
        grad.addColorStop(1, `rgba(${rgb}, 0.06)`);

        ctx.beginPath();
        ctx.moveTo(0, yStart);
        ctx.bezierCurveTo(w * 0.35, c1y, w * 0.65, c2y, w, yEnd);
        ctx.strokeStyle = grad;
        ctx.lineWidth = strand.offset === 0 ? 1.7 : 1.05;
        ctx.stroke();

        // Traveling signal photon along each strand
        const p = Math.min(Math.max(pulseProgress - Math.abs(strand.offset) * 0.002, 0), 1);
        const showPhoton = isProcessing || (pulseProgress < 1.2 && p > 0.01 && p < 0.99);
        const ambientP = ((t * 0.22 * strand.speed + strand.phase * 0.17) % 1 + 1) % 1;
        const u = showPhoton ? p : ambientP;

        const inv = 1 - u;
        const px =
          inv * inv * inv * 0 +
          3 * inv * inv * u * (w * 0.35) +
          3 * inv * u * u * (w * 0.65) +
          u * u * u * w;
        const py =
          inv * inv * inv * yStart +
          3 * inv * inv * u * c1y +
          3 * inv * u * u * c2y +
          u * u * u * yEnd;

        const radius = showPhoton ? 4.2 : 2.1;
        const glow = ctx.createRadialGradient(px, py, 0, px, py, radius * 3.2);
        glow.addColorStop(0, `rgba(246, 244, 238, ${showPhoton ? 0.95 : 0.45})`);
        glow.addColorStop(0.35, `rgba(${rgb}, ${showPhoton ? 0.85 : 0.35})`);
        glow.addColorStop(1, `rgba(${rgb}, 0)`);

        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, radius * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [pulseKey, isProcessing, isUrgent, reducedMotion]);

  const traceByStage = new Map(trace.map((s) => [s.stage, s]));

  return (
    <div
      className="relative flex flex-col justify-center"
      aria-label="Live Message to Calendar Signal Pipeline"
    >
      {/* Desktop vertical signal bridge */}
      <div className="relative hidden lg:flex lg:h-[600px] lg:w-full lg:flex-col lg:items-center lg:justify-center">
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        />

        <div className="relative z-10 flex w-full flex-col gap-3 px-1">
          {STAGES.map(({ stage, shortLabel, Icon }, idx) => {
            const step = traceByStage.get(stage);
            const lit = activeStageIdx >= idx || Boolean(step);
            const isCurrent = activeStageIdx === idx && (isProcessing || pulseKey > 0);

            return (
              <div
                key={stage}
                className={[
                  "rounded-xl border px-3 py-2.5 backdrop-blur-md transition-colors duration-300",
                  lit
                    ? isUrgent && idx >= 2
                      ? "border-rose-400/40 bg-[#1B1215]/90"
                      : "border-emerald-400/35 bg-[#101C18]/92"
                    : "border-[#ECF5F1]/10 bg-[#0E1513]/85",
                  isCurrent ? "shadow-[0_10px_28px_-12px_rgba(16,185,129,0.55)]" : "",
                ].join(" ")}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={[
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border",
                        lit
                          ? isUrgent && idx >= 2
                            ? "border-rose-400/40 bg-rose-500/15 text-rose-300"
                            : "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                          : "border-[#ECF5F1]/10 bg-[#16211E] text-[#849991]",
                      ].join(" ")}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="truncate text-[12px] font-medium text-[#F6F4EE]">
                      {shortLabel}
                    </span>
                  </div>
                  {step ? (
                    <span className="font-mono text-[10px] tabular-nums text-emerald-300">
                      {step.ms}ms
                    </span>
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#849991]/40" />
                  )}
                </div>
                <p className="mt-1 truncate font-mono text-[10px] text-[#9BB0A8]">
                  {step?.detail ?? (isProcessing && idx === activeStageIdx ? "processing..." : "standby")}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Compact mobile horizontal signal strip */}
      <div className="flex items-center justify-between gap-1.5 rounded-xl border border-[#ECF5F1]/10 bg-[#111917]/90 px-3 py-2 lg:hidden">
        {STAGES.map(({ stage, shortLabel, Icon }, idx) => {
          const step = traceByStage.get(stage);
          const lit = activeStageIdx >= idx || Boolean(step);
          return (
            <div key={stage} className="flex min-w-0 items-center gap-1.5">
              <span
                className={[
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
                  lit
                    ? isUrgent && idx >= 2
                      ? "border-rose-400/40 bg-rose-500/15 text-rose-300"
                      : "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                    : "border-[#ECF5F1]/10 bg-[#16211E] text-[#849991]",
                ].join(" ")}
              >
                <Icon className="h-3 w-3" aria-hidden="true" />
              </span>
              <span className="truncate text-[11px] font-medium text-[#D5E1DC]">
                {shortLabel.split(" ")[0]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
