"use client";
import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import type { SummonResult } from "@/app/api/summon/route";

// A shareable death certificate for a website.
export default function Certificate({ data }: { data: SummonResult }) {
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const { lifespan: l, summon, last, site } = data;

  async function download() {
    if (!ref.current) return;
    setBusy(true);
    try {
      const url = await toPng(ref.current, { pixelRatio: 2, backgroundColor: "#100e18" });
      const a = document.createElement("a");
      a.href = url; a.download = `death-certificate-${site.replace(/[^a-z0-9]+/gi, "-")}.png`; a.click();
    } finally { setBusy(false); }
  }

  const rows: [string, string][] = [
    ["Born (first seen)", l.firstSeen],
    ["Last seen", l.lastSeen],
    ["Age", `${l.ageYears} years`],
    ["Peak year", String(l.peakYear)],
    ["Archive captures", l.totalCaptures.toLocaleString()],
    ["Cause of death", summon.causeOfDeath],
  ];

  return (
    <div className="space-y-4">
      <div ref={ref} className="relative overflow-hidden rounded-2xl border border-[#f4b860]/30 bg-[#100e18] p-8 md:p-10">
        <div className="pointer-events-none absolute inset-3 rounded-xl border border-[#f4b860]/15" />
        <p className="text-center text-xs uppercase tracking-[0.5em] text-mute">Certificate of death</p>
        <h3 className="display glow-text mt-3 text-center text-4xl md:text-5xl">{site}</h3>
        <p className="display mt-2 text-center text-lg italic text-bone/80">&ldquo;{summon.epitaph}&rdquo;</p>
        <dl className="mx-auto mt-8 grid max-w-xl grid-cols-2 gap-x-8 gap-y-3 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="border-b border-line pb-2">
              <dt className="text-mute">{k}</dt>
              <dd className="tabular text-bone">{v}</dd>
            </div>
          ))}
        </dl>
        {last.title && (
          <p className="mt-6 text-center text-sm text-mute">
            Last words: <span className="display text-base italic text-bone">&ldquo;{last.title}&rdquo;</span>
          </p>
        )}
        <p className="mt-6 text-center text-[11px] text-mute">Recorded by Séance from Internet Archive Wayback Machine data</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-candle" onClick={download} disabled={busy}>{busy ? "Preparing…" : "Download certificate"}</button>
        <button className="btn btn-ghost" onClick={() => navigator.clipboard?.writeText(window.location.href)}>Copy séance link</button>
      </div>
    </div>
  );
}
