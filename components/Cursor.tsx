"use client";
import { useEffect, useRef } from "react";

// Planchette cursor with a soft trail of light. Fine pointers only; respects reduced motion.
const TRAIL = 10;

export default function Cursor() {
  const head = useRef<HTMLDivElement>(null);
  const dots = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine) return;
    document.documentElement.classList.add("has-ghost-cursor");
    const pos = { x: -100, y: -100 };
    const pts = Array.from({ length: TRAIL }, () => ({ x: -100, y: -100 }));
    let hover = false; let down = false; let raf = 0;
    const move = (e: PointerEvent) => {
      pos.x = e.clientX; pos.y = e.clientY;
      const t = e.target as HTMLElement | null;
      hover = !!t?.closest("a,button,input,textarea,select,label,[data-hover]");
    };
    const dn = () => (down = true), up = () => (down = false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerdown", dn);
    window.addEventListener("pointerup", up);
    const loop = () => {
      const h = head.current;
      if (h) {
        const s = (hover ? 1.6 : 1) * (down ? 0.85 : 1);
        h.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%) scale(${s})`;
        h.style.opacity = hover ? "1" : "0.9";
      }
      let px = pos.x, py = pos.y;
      pts.forEach((p, i) => {
        const k = reduce ? 1 : 0.35;
        p.x += (px - p.x) * k; p.y += (py - p.y) * k;
        px = p.x; py = p.y;
        const d = dots.current[i];
        if (d) d.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -50%) scale(${1 - i / TRAIL})`;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove("has-ghost-cursor");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", dn);
      window.removeEventListener("pointerup", up);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[100] hidden [@media(pointer:fine)]:block">
      {Array.from({ length: TRAIL }).map((_, i) => (
        <div
          key={i}
          ref={(el) => { dots.current[i] = el; }}
          className="absolute left-0 top-0 h-2 w-2 rounded-full"
          style={{ background: "rgba(159,232,255,0.5)", filter: "blur(2px)", opacity: 0.6 - i * 0.05 }}
        />
      ))}
      <div ref={head} className="absolute left-0 top-0 transition-[opacity] duration-200">
        <svg width="34" height="40" viewBox="0 0 34 40">
          <defs>
            <radialGradient id="pg" cx="50%" cy="40%" r="60%"><stop offset="0%" stopColor="#f4b860" stopOpacity=".35" /><stop offset="100%" stopColor="#f4b860" stopOpacity="0" /></radialGradient>
          </defs>
          <circle cx="17" cy="17" r="17" fill="url(#pg)" />
          <path d="M17 3 C27 3 31 14 31 22 C31 31 24 37 17 37 C10 37 3 31 3 22 C3 14 7 3 17 3 Z" fill="rgba(236,230,218,0.08)" stroke="#ece6da" strokeOpacity=".85" strokeWidth="1.3" />
          <circle cx="17" cy="19" r="5" fill="none" stroke="#9fe8ff" strokeWidth="1.3" />
          <circle cx="17" cy="19" r="1.4" fill="#9fe8ff" />
        </svg>
      </div>
    </div>
  );
}
