"use client";
import { useEffect, useRef } from "react";

// Candles that brighten as the cursor comes near.
export default function Candles({ count = 5, className = "" }: { count?: number; className?: string }) {
  const refs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      refs.current.forEach((el) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - r.top);
        const k = Math.max(0, 1 - d / 420);
        el.style.setProperty("--glow", String(0.35 + 0.65 * k));
      });
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  const heights = [64, 92, 76, 104, 70, 88, 60];
  return (
    <div aria-hidden className={`flex items-end justify-center gap-6 ${className}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} ref={(el) => { refs.current[i] = el; }} className="relative flex flex-col items-center" style={{ ["--glow" as string]: 0.4 }}>
          <div className="absolute -top-16 h-28 w-28 rounded-full" style={{ background: "radial-gradient(circle, rgba(244,184,96,calc(var(--glow)*0.45)), transparent 65%)", transition: "background .4s" }} />
          <svg className="flame relative" style={{ animationDelay: `${i * 0.23}s`, opacity: "calc(0.55 + var(--glow) * 0.45)" }} width="18" height="30" viewBox="0 0 18 30">
            <defs><linearGradient id={`f${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#fff6d6" /><stop offset="55%" stopColor="#f4b860" /><stop offset="100%" stopColor="#c55a2a" /></linearGradient></defs>
            <path d="M9 0 C15 9 16 17 9 29 C2 17 3 9 9 0 Z" fill={`url(#f${i})`} />
          </svg>
          <div className="w-[2px] bg-neutral-800" style={{ height: 6 }} />
          <div className="w-5 rounded-t-sm bg-gradient-to-b from-[#efe7d4] to-[#bfb39a]" style={{ height: heights[i % heights.length] }} />
        </div>
      ))}
    </div>
  );
}
