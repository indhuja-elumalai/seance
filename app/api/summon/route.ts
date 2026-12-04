import { z } from "zod";
import { normalizeSite, cdxUrl, rawSnapshotUrl, parseCdx } from "@/lib/wayback";
import { computeLifespan, type Lifespan } from "@/lib/heartbeat";
import { extractPageFacts, buildSummonMessages, parseSummon, type PageFacts, type Summon } from "@/lib/ghost";
import { chatJSON } from "@/lib/ai/openai";
import { getJSON, getHTML, ArchiveTimeout } from "@/lib/server/archive";
import { rateLimited, reply, oops } from "@/lib/server/guard";

export const maxDuration = 60;

export type SummonResult = {
  site: string;
  lifespan: Lifespan;
  goldenYear: number;
  timestamps: string[];
  golden: { timestamp: string; facts: PageFacts };
  last: { timestamp: string; title: string };
  facts: PageFacts; // combined facts the ghost speaks from (sent back on /api/ask)
  summon: Summon;
};

const cache = new Map<string, { at: number; data: SummonResult }>();
const TTL = 30 * 60_000;

// Golden age: the middle year among the busiest years (avoids early parking pages and
// late redirect pages when many years tie at 12/12 months).
function goldenYear(life: Lifespan): number {
  const first = life.years[0].year;
  const last = Number(life.lastSeen.slice(0, 4));
  const mid = first + Math.floor((last - first) / 2);
  const early = life.years.filter((y) => y.year <= mid);
  const max = Math.max(...early.map((y) => y.months));
  const busiest = early.filter((y) => y.months === max).map((y) => y.year);
  return busiest[Math.floor((busiest.length - 1) / 2)] ?? life.peakYear;
}
function goldenTimestamp(ts: string[], year: number) {
  return ts.find((t) => t.startsWith(String(year))) ?? ts[Math.floor(ts.length / 2)];
}

export async function POST(req: Request) {
  if (rateLimited(req, "summon", 8)) return oops("Too many séances at once. Breathe, then try again in a minute.", 429, "RATE");
  let site: string;
  try {
    const body = z.object({ site: z.string().min(3).max(200) }).parse(await req.json());
    site = normalizeSite(body.site);
  } catch {
    return oops("That doesn't look like a website address.", 400, "INVALID_URL");
  }

  const hit = cache.get(site);
  if (hit && Date.now() - hit.at < TTL) return reply(hit.data);

  try {
    const timestamps = parseCdx(await getJSON(cdxUrl(site)));
    const lifespan = computeLifespan(timestamps, new Date().getUTCFullYear());
    if (!lifespan) return oops("This spirit cannot be reached. The archive has no memory of it.", 404, "UNREACHABLE");

    const gYear = goldenYear(lifespan);
    const goldenTs = goldenTimestamp(timestamps, gYear);
    const lastTs = timestamps[timestamps.length - 1];
    const [goldenHtml, lastHtml] = await Promise.all([
      getHTML(rawSnapshotUrl(site, goldenTs)).catch(() => ""),
      lastTs !== goldenTs ? getHTML(rawSnapshotUrl(site, lastTs)).catch(() => "") : Promise.resolve(""),
    ]);
    const golden = extractPageFacts(goldenHtml);
    const last = lastHtml ? extractPageFacts(lastHtml) : golden;

    // The ghost speaks from its golden age AND its final archived words.
    const facts: PageFacts = {
      title: golden.title,
      description: golden.description,
      headings: golden.headings,
      text: `${golden.text.slice(0, 1800)} … AT THE END (${lifespan.lastSeen}) the page said: ${[last.title, ...last.headings].filter(Boolean).join(" | ")} ${last.text.slice(0, 900)}`,
    };

    let summon: Summon;
    try {
      summon = parseSummon(await chatJSON(buildSummonMessages(site, lifespan, facts)));
    } catch {
      summon = parseSummon("{}");
    }

    const data: SummonResult = {
      site,
      lifespan,
      goldenYear: gYear,
      timestamps,
      golden: { timestamp: goldenTs, facts: golden },
      last: { timestamp: lastTs, title: last.title || last.headings[0] || "" },
      facts,
      summon,
    };
    cache.set(site, { at: Date.now(), data });
    return reply(data);
  } catch (e) {
    if (e instanceof ArchiveTimeout) return oops("The spirits are slow tonight. Try again in a moment.", 504, "SLOW");
    console.error("[summon]", e instanceof Error ? e.message : "unknown");
    return oops("The séance was interrupted. Try again.", 502, "FAILED");
  }
}
