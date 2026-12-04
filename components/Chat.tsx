"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import type { ChatTurn, GhostReply } from "@/lib/ghost";
import type { SummonResult } from "@/app/api/summon/route";

function Typewriter({ text, onDone }: { text: string; onDone?: () => void }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(text.length); onDone?.(); return; }
    setN(0);
    let i = 0;
    const id = setInterval(() => { i += 2; setN(i); if (i >= text.length) { clearInterval(id); onDone?.(); } }, 22);
    return () => clearInterval(id);
  }, [text, onDone]);
  return <>{text.slice(0, n)}</>;
}

const STARTERS = ["What were you?", "Who loved you most?", "Why did you die?", "Do you miss us?"];

export default function Chat({ data, onWord }: { data: SummonResult; onWord: (w: string) => void }) {
  const [turns, setTurns] = useState<ChatTurn[]>([{ role: "ghost", content: data.summon.opening }]);
  const [q, setQ] = useState("");
  const [waiting, setWaiting] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [turns, waiting]);

  async function ask(question: string) {
    const text = question.trim();
    if (!text || waiting) return;
    const history = turns;
    setTurns([...history, { role: "user", content: text }]);
    setQ(""); setWaiting(true);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ site: data.site, question: text, lifespan: data.lifespan, facts: data.facts, history }),
      });
      const r: GhostReply & { error?: string } = await res.json();
      const reply = res.ok ? r.reply : r.error ?? "The veil is thin tonight… ask again.";
      setTurns((t) => [...t, { role: "ghost", content: reply }]);
      if (res.ok) onWord(r.word);
    } catch {
      setTurns((t) => [...t, { role: "ghost", content: "The connection to the other side broke. Ask again." }]);
    } finally { setWaiting(false); }
  }

  return (
    <div className="glass flex h-full min-h-[420px] flex-col p-5">
      <div className="flex-1 space-y-4 overflow-y-auto pr-1" aria-live="polite">
        {turns.map((t, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={t.role === "ghost" ? "max-w-[92%]" : "ml-auto max-w-[85%] text-right"}>
            <p className="mb-1 text-[11px] uppercase tracking-[0.25em] text-mute">{t.role === "ghost" ? `The ghost of ${data.site}` : "You"}</p>
            <p className={t.role === "ghost" ? "display text-xl leading-snug text-bone" : "inline-block rounded-2xl bg-crypt-2 px-4 py-2 text-bone/90"}>
              {t.role === "ghost" && i === turns.length - 1 ? <Typewriter text={t.content} /> : t.content}
            </p>
          </motion.div>
        ))}
        {waiting && <p className="display animate-pulse text-xl text-spirit">The planchette stirs…</p>}
        <div ref={end} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {STARTERS.map((s) => <button key={s} className="chip" disabled={waiting} onClick={() => ask(s)}>{s}</button>)}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <label htmlFor="ask" className="sr-only">Ask the ghost</label>
        <input id="ask" className="field !rounded-2xl !py-3" placeholder="Ask the ghost…" maxLength={300} value={q} onChange={(e) => setQ(e.target.value)} disabled={waiting} autoComplete="off" />
        <button className="btn btn-candle" disabled={waiting || !q.trim()}>Ask</button>
      </form>
    </div>
  );
}
