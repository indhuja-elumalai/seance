"use client";
import { useRef, useState } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import Fog from "@/components/Fog";
import Candles from "@/components/Candles";
import SummonForm from "@/components/SummonForm";
import LivePulse from "@/components/LivePulse";
import Board from "@/components/Board";
import { Reveal } from "@/components/Motion";

const STEPS = [
  { n: "I", title: "Name the departed", text: "Type the address of a site that died. orkut.com. geocities.com. The one you grew up on." },
  { n: "II", title: "Hear its heartbeat", text: "We read every capture the Internet Archive kept, and draw the years it lived, beat by beat." },
  { n: "III", title: "Watch it rise", text: "Its real homepage rises through the fog, exactly as it looked in its golden year." },
  { n: "IV", title: "Ask the ghost", text: "It answers in its own voice, only from what the archive remembers. The planchette spells the rest." },
];

export default function Home() {
  const stepsRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: stepsRef, offset: ["start 80%", "end 60%"] });
  const line = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: heroP } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const heroY = useTransform(heroP, [0, 1], [0, 160]);
  const heroO = useTransform(heroP, [0, 0.8], [1, 0]);
  const [boardWord, setBoardWord] = useState("");

  return (
    <>
      <Fog density={1} />
      <main className="relative z-10">
        {/* Hero */}
        <section ref={heroRef} className="relative flex min-h-[100svh] flex-col items-center justify-center px-6 pb-24 pt-20 text-center">
          <motion.div style={{ y: heroY, opacity: heroO }} className="flex flex-col items-center gap-8">
            <motion.p initial={{ opacity: 0, letterSpacing: "0.6em" }} animate={{ opacity: 1, letterSpacing: "0.35em" }} transition={{ duration: 1.6 }} className="text-xs uppercase text-mute">
              Séance · talk to dead websites
            </motion.p>
            <motion.h1 initial={{ opacity: 0, y: 24, filter: "blur(12px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 1.4, delay: 0.2 }} className="glow-text max-w-4xl text-6xl leading-[0.95] md:text-8xl">
              Some websites never <em className="text-candle">really</em> leave.
            </motion.h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2, delay: 0.7 }} className="max-w-xl text-lg text-mute">
              The places we grew up online are gone. Their remains are not. Summon one, hear its heartbeat, and ask its ghost what happened.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 1 }} className="flex w-full justify-center">
              <SummonForm autoFocus />
            </motion.div>
          </motion.div>
          <Candles count={7} className="pointer-events-none absolute bottom-10 left-0 right-0 opacity-90" />
          <a href="#pulse" className="nudge absolute bottom-3 text-mute" aria-label="Scroll to learn more">
            <svg width="22" height="34" viewBox="0 0 22 34"><path d="M11 2v26M3 21l8 9 8-9" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
          </a>
        </section>

        {/* Live heartbeat */}
        <section id="pulse" className="mx-auto max-w-6xl px-6 py-32">
          <Reveal>
            <p className="text-xs uppercase tracking-[0.35em] text-mute">The internet forgets</p>
            <h2 className="mt-3 max-w-3xl text-5xl md:text-6xl">This is GeoCities&apos; heartbeat, read live from the archive.</h2>
            <p className="mt-4 max-w-2xl text-mute">Each spike is a year the Internet Archive kept visiting. Watch where it peaks, and where it fades.</p>
          </Reveal>
          <Reveal delay={0.15} className="mt-12">
            <LivePulse site="geocities.com" />
          </Reveal>
        </section>

        {/* How it works */}
        <section ref={stepsRef} className="relative mx-auto max-w-6xl px-6 py-32">
          <Reveal>
            <p className="text-xs uppercase tracking-[0.35em] text-mute">The ritual</p>
            <h2 className="mt-3 text-5xl md:text-6xl">Four steps across the veil</h2>
          </Reveal>
          <div className="relative mt-16">
            <svg aria-hidden className="absolute left-[27px] top-0 hidden h-full w-4 md:block" viewBox="0 0 4 100" preserveAspectRatio="none">
              <motion.path d="M2 0 V100" stroke="#f4b860" strokeOpacity=".55" strokeWidth="2" vectorEffect="non-scaling-stroke" style={{ pathLength: line }} />
            </svg>
            <div className="space-y-10">
              {STEPS.map((s, i) => (
                <Reveal key={s.n} delay={i * 0.08}>
                  <div className="glass lift flex items-start gap-6 p-6 md:ml-0">
                    <span className="display grid h-14 w-14 shrink-0 place-items-center rounded-full border border-candle/40 text-2xl text-candle">{s.n}</span>
                    <div>
                      <h3 className="text-3xl">{s.title}</h3>
                      <p className="mt-1 text-mute">{s.text}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Board */}
        <section className="mx-auto max-w-5xl px-6 py-32 text-center">
          <Reveal>
            <h2 className="text-5xl md:text-6xl">Ask, and it answers.</h2>
            <p className="mx-auto mt-4 max-w-xl text-mute">Every answer is grounded in archived pages and dates. When the archive is silent, so is the ghost.</p>
          </Reveal>
          <motion.div className="mt-12" onViewportEnter={() => setBoardWord("HELLO")} viewport={{ once: true, margin: "-120px" }}>
            <Board word={boardWord} />
          </motion.div>
          <Reveal className="mt-14 flex justify-center">
            <SummonForm />
          </Reveal>
        </section>

        <footer className="mx-auto max-w-6xl px-6 pb-12 text-center text-xs text-mute">
          Built with Kiro for Kiroween 2026 · Data from the Internet Archive Wayback Machine (not affiliated) · The ghost speaks only from archived facts.
        </footer>
      </main>
    </>
  );
}
