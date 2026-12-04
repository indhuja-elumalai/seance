"use client";
import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

type Spot = { key: string; label: string; x: number; y: number; size: number };

const W = 1000, H = 620;

function layout(): Spot[] {
  const spots: Spot[] = [];
  const arc = (letters: string, rx: number, ry: number, size: number, spread: number) => {
    const n = letters.length;
    [...letters].forEach((ch, i) => {
      const a = Math.PI * (0.5 + spread / 2 - (spread * i) / (n - 1));
      spots.push({ key: ch, label: ch, x: Math.round(500 + rx * Math.cos(a)), y: Math.round(600 - ry * Math.sin(a)), size });
    });
  };
  arc("ABCDEFGHIJKLM", 440, 470, 52, 0.76);
  arc("NOPQRSTUVWXYZ", 320, 330, 48, 0.66);
  [..."1234567890"].forEach((d, i) => spots.push({ key: d, label: d, x: 275 + i * 50, y: 520, size: 36 }));
  spots.push({ key: "YES", label: "YES", x: 120, y: 78, size: 40 });
  spots.push({ key: "NO", label: "NO", x: 880, y: 78, size: 40 });
  spots.push({ key: "GOODBYE", label: "GOODBYE", x: 500, y: 580, size: 30 });
  return spots;
}

// Ouija board. When `word` changes, the planchette glides to each letter in turn.
export default function Board({ word, onDone }: { word: string; onDone?: () => void }) {
  const spots = useMemo(layout, []);
  const reduce = useReducedMotion();
  const [target, setTarget] = useState<Spot>(spots.find((s) => s.key === "GOODBYE")!);
  const [lit, setLit] = useState<string | null>(null);
  const [spelled, setSpelled] = useState("");

  useEffect(() => {
    if (!word) return;
    const seq: string[] = word === "YES" || word === "NO" || word === "GOODBYE" ? [word] : [...word];
    let i = 0;
    setSpelled("");
    const step = () => {
      if (i >= seq.length) {
        setLit(null);
        const rest = spots.find((s) => s.key === "GOODBYE")!;
        setTimeout(() => { setTarget(rest); onDone?.(); }, 600);
        return;
      }
      const s = spots.find((x) => x.key === seq[i]);
      const ch = seq[i];
      if (s) { setTarget(s); setLit(s.key); setSpelled((p) => p + ch); }
      i += 1;
      timer = setTimeout(step, reduce ? 250 : 900);
    };
    let timer = setTimeout(step, 300);
    return () => clearTimeout(timer);
  }, [word, spots, reduce, onDone]);

  return (
    <div className="w-full">
    <div className="relative w-full select-none" style={{ aspectRatio: `${W} / ${H}` }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" role="img" aria-label={`Spirit board${spelled ? `, spelling ${spelled}` : ""}`}>
        <defs>
          <radialGradient id="wood" cx="50%" cy="45%" r="70%">
            <stop offset="0%" stopColor="#2a2034" />
            <stop offset="100%" stopColor="#120e1a" />
          </radialGradient>
          <filter id="glow"><feGaussianBlur stdDeviation="6" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <rect x="6" y="6" width={W - 12} height={H - 12} rx="60" fill="url(#wood)" stroke="#3a3150" strokeWidth="2" />
        <rect x="26" y="26" width={W - 52} height={H - 52} rx="46" fill="none" stroke="#f4b860" strokeOpacity=".18" />
        <g fill="#f4b860" opacity=".5">
          <circle cx="120" cy="140" r="22" fill="none" stroke="#f4b860" strokeOpacity=".4" />
          <path d="M880 118 a22 22 0 1 0 0 44 a16 16 0 1 1 0 -44 z" />
        </g>
        {spots.map((s) => {
          const on = lit === s.key;
          return (
            <text
              key={s.key}
              x={s.x}
              y={s.y}
              textAnchor="middle"
              dominantBaseline="middle"
              data-hover
              className="display transition-all duration-300 [&:hover]:fill-[#9fe8ff]"
              style={{ fontSize: s.size, fill: on ? "#9fe8ff" : "#e9dcc3", filter: on ? "url(#glow)" : undefined, letterSpacing: s.label.length > 1 ? "0.18em" : undefined }}
            >
              {s.label}
            </text>
          );
        })}
      </svg>
      <motion.div
        aria-hidden
        className="pointer-events-none absolute"
        animate={{ left: `${(target.x / W) * 100}%`, top: `${(target.y / H) * 100}%` }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 55, damping: 14, mass: 1.1 }}
        style={{ translateX: "-50%", translateY: "-38%" }}
      >
        <svg width="120" height="140" viewBox="0 0 120 140" className="drop-shadow-[0_10px_25px_rgba(0,0,0,.6)]">
          <path d="M60 6 C96 6 112 46 112 80 C112 114 88 134 60 134 C32 134 8 114 8 80 C8 46 24 6 60 6 Z" fill="rgba(236,230,218,0.14)" stroke="#ece6da" strokeOpacity=".7" strokeWidth="2.5" />
          <circle cx="60" cy="62" r="20" fill="rgba(159,232,255,0.08)" stroke="#9fe8ff" strokeWidth="2" />
          <circle cx="60" cy="62" r="3" fill="#9fe8ff" />
        </svg>
      </motion.div>
    </div>
      <p className="spirit-text display mt-12 h-10 text-center text-3xl tracking-[0.4em] text-spirit" aria-live="polite">{spelled}</p>
    </div>
  );
}
