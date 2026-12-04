import { normalizeSite, cdxUrl, parseCdx } from "@/lib/wayback";
import { computeLifespan } from "@/lib/heartbeat";
import { getJSON } from "@/lib/server/archive";
import { rateLimited, reply, oops } from "@/lib/server/guard";

// Lightweight live heartbeat (no AI) for the landing page showcase.
const cache = new Map<string, { at: number; data: unknown }>();

export async function GET(req: Request) {
  if (rateLimited(req, "pulse", 30)) return oops("Slow down.", 429, "RATE");
  let site: string;
  try { site = normalizeSite(new URL(req.url).searchParams.get("site") ?? ""); } catch { return oops("Bad site", 400, "INVALID_URL"); }
  const hit = cache.get(site);
  if (hit && Date.now() - hit.at < 6 * 3600_000) return reply(hit.data);
  try {
    const lifespan = computeLifespan(parseCdx(await getJSON(cdxUrl(site))), new Date().getUTCFullYear());
    if (!lifespan) return oops("No memory of it.", 404, "UNREACHABLE");
    const data = { site, lifespan };
    cache.set(site, { at: Date.now(), data });
    return reply(data);
  } catch {
    return oops("The archive is slow.", 504, "SLOW");
  }
}
