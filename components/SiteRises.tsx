"use client";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { frameSnapshotUrl, tsToISODate } from "@/lib/wayback";
import type { PageFacts } from "@/lib/ghost";

// The archived homepage rises through the fog. Sandboxed (no scripts). Falls back to a ghost card.
export default function SiteRises({ site, timestamp, facts }: { site: string; timestamp: string; facts: PageFacts }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const src = frameSnapshotUrl(site, timestamp);

  const loadedRef = useRef(false);
  useEffect(() => {
    loadedRef.current = false;
    setLoaded(false); setFailed(false);
    const t = setTimeout(() => { if (!loadedRef.current) setFailed(true); }, 9000);
    return () => clearTimeout(t);
  }, [src]);

  return (
    <div className="glass relative aspect-[4/3] w-full overflow-hidden">
      <div className="absolute left-4 top-3 z-20 flex items-center gap-2 text-xs text-mute">
        <span className="h-2 w-2 animate-pulse rounded-full bg-spirit" /> {site} · as it was on {tsToISODate(timestamp)}
      </div>
      {!failed && (
        <motion.iframe
          key={src}
          src={src}
          title={`Archived homepage of ${site}`}
          sandbox=""
          referrerPolicy="no-referrer"
          loading="lazy"
          className="risen absolute inset-0 h-[125%] w-[125%] origin-top-left scale-[0.8] border-0 bg-white"
          initial={{ opacity: 0, filter: "blur(16px)" }}
          animate={{ opacity: loaded ? 0.88 : 0, filter: loaded ? "blur(0px)" : "blur(16px)" }}
          transition={{ duration: 2.4, ease: "easeOut" }}
          onLoad={() => { loadedRef.current = true; setLoaded(true); }}
        />
      )}
      <AnimatePresence>
        {(failed || !loaded) && (
          <motion.div
            className="absolute inset-0 grid place-items-center p-8 text-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {failed ? (
              <div className="max-w-md space-y-3">
                <p className="text-xs uppercase tracking-[0.3em] text-mute">A fragment remains</p>
                <h3 className="display text-3xl">{facts.title || site}</h3>
                {facts.description && <p className="text-mute">{facts.description}</p>}
                <ul className="space-y-1 text-sm text-bone/80">{facts.headings.slice(0, 5).map((h) => <li key={h}>· {h}</li>)}</ul>
                <a href={src} target="_blank" rel="noreferrer" className="chip inline-block">Open the archive ↗</a>
              </div>
            ) : (
              <p className="display animate-pulse text-2xl text-mute">The page is rising…</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      {!failed && loaded && (
        <button className="chip absolute bottom-3 right-3 z-20 bg-void/70" onClick={() => setFailed(true)}>Frame blank? Show the fragment</button>
      )}
      <div className="pointer-events-none absolute inset-0 z-10 vignette" />
      <div className="scanline pointer-events-none absolute inset-x-0 top-0 z-10" />
    </div>
  );
}
