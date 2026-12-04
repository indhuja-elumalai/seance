"use client";
import { useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { heartbeatPath, type Lifespan } from "@/lib/heartbeat";

// EKG of the archive's visits per year. Scrub to pick a year.
export default function Heartbeat({ life, selected, onPick }: { life: Lifespan; selected?: number; onPick?: (year: number) => void }) {
  const W = 1000, H = 180;
  const reduce = useReducedMotion();
  const d = useMemo(() => heartbeatPath(life.years, W, H), [life]);
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const n = life.years.length;
  const step = W / Math.max(1, n);
  const yearAt = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    const i = Math.min(n - 1, Math.max(0, Math.floor(((clientX - r.left) / r.width) * n)));
    return life.years[i];
  };
  const shown = hover ?? selected ?? null;
  const shownBeat = life.years.find((y) => y.year === shown);
  const labelEvery = Math.ceil(n / 10);

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between text-sm text-mute">
        <span>Archive heartbeat · months captured per year</span>
        <span className="tabular text-bone">{shownBeat ? `${shownBeat.year}: ${shownBeat.months}/12 months` : "Hover or tap to scrub"}</span>
      </div>
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H + 28}`}
        className="w-full touch-none"
        role="img"
        aria-label={`Heartbeat from ${life.firstSeen.slice(0, 4)} to ${life.years[n - 1]?.year}. Peak in ${life.peakYear}.`}
        data-hover
        onPointerMove={(e) => setHover(yearAt(e.clientX).year)}
        onPointerLeave={() => setHover(null)}
        onPointerDown={(e) => onPick?.(yearAt(e.clientX).year)}
      >
        <defs>
          <linearGradient id="ekg" x1="0" x2="1">
            <stop offset="0%" stopColor="#9fe8ff" />
            <stop offset={`${Math.min(0.98, (life.years.findIndex((y) => y.year === life.peakYear) + 1) / n)}`} stopColor="#f4b860" />
            <stop offset="100%" stopColor="#5a5468" />
          </linearGradient>
          <filter id="ekgGlow"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {life.years.map((y, i) => (
          <rect key={y.year} x={i * step} y={0} width={step} height={H} fill={y.year === shown ? "rgba(159,232,255,0.07)" : "transparent"} />
        ))}
        <line x1="0" x2={W} y1={H * 0.6} y2={H * 0.6} stroke="#2a2540" strokeDasharray="4 6" />
        <motion.path
          d={d}
          fill="none"
          stroke="url(#ekg)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          filter="url(#ekgGlow)"
          initial={{ pathLength: reduce ? 1 : 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: reduce ? 0 : 2.6, ease: "easeInOut" }}
        />
        {life.years.map((y, i) =>
          i % labelEvery === 0 || (i === n - 1 && (n - 1) % labelEvery >= labelEvery / 2) ? (
            <text key={y.year} x={i * step + step / 2} y={H + 20} textAnchor="middle" fontSize="16" fill="#9a93a8" className="tabular">{y.year}</text>
          ) : null,
        )}
      </svg>
    </div>
  );
}
