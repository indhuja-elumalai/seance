"use client";
import { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import Fog from "@/components/Fog";
import Board from "@/components/Board";
import Heartbeat from "@/components/Heartbeat";
import SiteRises from "@/components/SiteRises";
import Chat from "@/components/Chat";
import Certificate from "@/components/Certificate";
import Candles from "@/components/Candles";
import { Reveal } from "@/components/Motion";
import type { SummonResult } from "@/app/api/summon/route";

const WHISPERS = ["Lighting the candles…", "Reading the archive…", "Listening for a heartbeat…", "Calling it back…"];

export default function SeancePage({ params }: { params: Promise<{ site: string }> }) {
  const { site: raw } = use(params);
  const site = decodeURIComponent(raw);
  const [data, setData] = useState<SummonResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [whisper, setWhisper] = useState(0);
  const [word, setWord] = useState("");
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    setData(null); setError(null);
    const id = setInterval(() => setWhisper((w) => (w + 1) % WHISPERS.length), 1800);
    fetch("/api/summon", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ site }) })
      .then(async (r) => {
        const j = await r.json();
        if (!alive) return;
        if (!r.ok) setError(j.error ?? "The séance was interrupted.");
        else { setData(j); setYear(j.goldenYear); setTimeout(() => setWord(j.summon.word), 1200); }
      })
      .catch(() => alive && setError("The séance was interrupted. Try again."))
      .finally(() => clearInterval(id));
    return () => { alive = false; clearInterval(id); };
  }, [site]);

  // Pick the capture closest to the chosen year for "the site rises".
  const frameTs = useMemo(() => {
    if (!data || year == null) return null;
    return data.timestamps.find((t) => t.startsWith(String(year))) ?? data.golden.timestamp;
  }, [data, year]);

  const onDone = useCallback(() => {}, []);
  const shortName = site.split(".")[0].toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);

  return (
    <>
      <Fog density={data ? 0.55 : 1.35} />
      <main className="relative z-10 mx-auto max-w-7xl px-5 py-8">
        <nav className="flex items-center justify-between">
          <Link href="/" className="display text-2xl"><span className="text-candle">✦</span> Séance</Link>
          <Link href="/" className="chip">Summon another</Link>
        </nav>

        <AnimatePresence mode="wait">
          {!data && !error && (
            <motion.section key="loading" className="flex min-h-[80vh] flex-col items-center justify-center gap-8 text-center" exit={{ opacity: 0, filter: "blur(10px)" }}>
              <h1 className="glow-text text-5xl md:text-7xl">Summoning <em className="text-candle">{site}</em></h1>
              <AnimatePresence mode="wait">
                <motion.p key={whisper} className="display text-2xl text-mute" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>{WHISPERS[whisper]}</motion.p>
              </AnimatePresence>
              <div className="w-full max-w-2xl opacity-80"><Board word={shortName} /></div>
              <Candles count={5} />
            </motion.section>
          )}

          {error && (
            <motion.section key="error" className="flex min-h-[80vh] flex-col items-center justify-center gap-6 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <h1 className="text-5xl md:text-6xl">{error}</h1>
              <p className="text-mute">{site}</p>
              <Link href="/" className="btn btn-candle">Try another spirit</Link>
            </motion.section>
          )}

          {data && (
            <motion.div key="room" className="space-y-16 pt-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2 }}>
              <header className="space-y-4 text-center">
                <p className="text-xs uppercase tracking-[0.4em] text-mute">
                  {data.lifespan.firstSeen.slice(0, 4)} — {data.lifespan.lastSeen.slice(0, 4)} · {data.lifespan.ageYears} years in the archive
                </p>
                <motion.h1 className="glow-text text-6xl md:text-8xl" initial={{ letterSpacing: "0.3em", opacity: 0 }} animate={{ letterSpacing: "0.01em", opacity: 1 }} transition={{ duration: 1.6 }}>
                  {data.site}
                </motion.h1>
                <p className="display text-2xl italic text-bone/80">&ldquo;{data.summon.epitaph}&rdquo;</p>
                {data.lifespan.status === "alive" && (
                  <p className="text-sm text-mute">This one still breathes. The séance continues.</p>
                )}
              </header>

              <Reveal><Heartbeat life={data.lifespan} selected={year ?? undefined} onPick={setYear} /></Reveal>

              <div className="grid gap-8 lg:grid-cols-2">
                <Reveal className="space-y-3">
                  <h2 className="text-3xl">It rises <span className="text-mute">· {year}</span></h2>
                  {frameTs && <SiteRises site={data.site} timestamp={frameTs} facts={data.golden.facts} />}
                  <p className="text-sm text-mute">Tap the heartbeat to see another year.</p>
                </Reveal>
                <Reveal delay={0.1} className="space-y-3">
                  <h2 className="text-3xl">It speaks</h2>
                  <Chat data={data} onWord={setWord} />
                </Reveal>
              </div>

              <Reveal className="mx-auto max-w-4xl">
                <Board word={word} onDone={onDone} />
              </Reveal>

              <Reveal className="mx-auto max-w-3xl space-y-4">
                <h2 className="text-center text-4xl">Certificate of death</h2>
                <Certificate data={data} />
              </Reveal>

              <p className="pb-6 text-center text-xs text-mute">Data from the Internet Archive Wayback Machine. The ghost speaks only from archived pages and dates; its cause of death is a feeling, not a fact.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </>
  );
}
