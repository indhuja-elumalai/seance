"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { normalizeSite } from "@/lib/wayback";

export const SUGGESTED = ["orkut.com", "geocities.com", "vine.co", "friendster.com", "del.icio.us", "plus.google.com"];

export default function SummonForm({ autoFocus = false }: { autoFocus?: boolean }) {
  const [value, setValue] = useState("");
  const [err, setErr] = useState("");
  const router = useRouter();

  function go(raw: string) {
    try {
      const site = normalizeSite(raw);
      router.push(`/s/${encodeURIComponent(site)}`);
    } catch {
      setErr("That doesn't look like a website address. Try orkut.com");
    }
  }

  return (
    <div className="w-full max-w-xl space-y-4">
      <form className="relative" onSubmit={(e) => { e.preventDefault(); go(value); }}>
        <label htmlFor="site" className="sr-only">Address of a dead website</label>
        <input
          id="site"
          className="field pr-44"
          placeholder="Type a website that died…"
          value={value}
          onChange={(e) => { setValue(e.target.value); setErr(""); }}
          autoFocus={autoFocus}
          autoComplete="off"
          spellCheck={false}
        />
        <button className="btn btn-candle absolute right-1.5 top-1/2 -translate-y-1/2" disabled={!value.trim()}>Begin the séance</button>
      </form>
      {err && <p role="alert" className="text-sm text-[#f4a0a0]">{err}</p>}
      <div className="flex flex-wrap gap-2">
        <span className="py-1 text-sm text-mute">Or summon:</span>
        {SUGGESTED.map((s) => (
          <button key={s} className="chip" onClick={() => go(s)}>{s}</button>
        ))}
      </div>
    </div>
  );
}
