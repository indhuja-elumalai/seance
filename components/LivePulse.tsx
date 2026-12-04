"use client";
import { useEffect, useState } from "react";
import Heartbeat from "@/components/Heartbeat";
import { Counter } from "@/components/Motion";
import type { Lifespan } from "@/lib/heartbeat";

// Real heartbeat of one dead site, read live from the archive (no AI).
export default function LivePulse({ site }: { site: string }) {
  const [life, setLife] = useState<Lifespan | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    fetch(`/api/pulse?site=${encodeURIComponent(site)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setLife(d.lifespan))
      .catch(() => setErr(true));
  }, [site]);

  if (err) return <p className="text-mute">The archive is quiet right now. Its heartbeat will return.</p>;
  if (!life) return <div className="h-56 animate-pulse rounded-2xl bg-crypt-2/60" />;
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-3 gap-4">
        <Stat label="First seen" value={Number(life.firstSeen.slice(0, 4))} plain />
        <Stat label="Archive captures" value={life.totalCaptures} />
        <Stat label="Busiest year" value={life.peakYear} plain />
      </div>
      <Heartbeat life={life} />
    </div>
  );
}

function Stat({ label, value, plain }: { label: string; value: number; plain?: boolean }) {
  return (
    <div className="glass lift p-5">
      <p className="text-xs uppercase tracking-[0.25em] text-mute">{label}</p>
      <p className="display mt-2 text-4xl text-bone md:text-5xl">{plain ? <span className="tabular">{value}</span> : <Counter to={value} />}</p>
    </div>
  );
}
