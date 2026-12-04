// lib/wayback — pure URL helpers for the Internet Archive Wayback Machine.
// No fetch, no Next.js imports. Signatures fixed by .kiro/steering/interfaces.md.

const PROTOCOL = /^[a-z][a-z0-9+.-]*:\/\//i;
const HOST = /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/;

/**
 * "https://www.Orkut.com/" -> "orkut.com"
 * Trims; strips any "scheme://", a leading "www.", query, hash and trailing
 * slashes; lowercases the host; keeps any path (original case). Throws
 * Error("INVALID_URL") when no valid host remains.
 */
export function normalizeSite(input: string): string {
  let s = input.trim();
  s = s.replace(PROTOCOL, "");

  // Strip query and hash (first ? or # wins).
  const cut = s.search(/[?#]/);
  if (cut >= 0) s = s.slice(0, cut);
  // Whitespace that preceded the query/hash, or that sits around trailing
  // slashes, is all trailing junk; strip the whole tail so the result is
  // idempotent.
  s = s.replace(/[\s/]+$/, "");

  // Leading www.
  s = s.replace(/^www\./i, "");

  const slash = s.indexOf("/");
  const host = (slash >= 0 ? s.slice(0, slash) : s).toLowerCase();
  if (!HOST.test(host)) throw new Error("INVALID_URL");

  const path = slash >= 0 ? s.slice(slash) : "";
  return host + path;
}

/** CDX search URL: one 200-OK capture per month for the site. */
export function cdxUrl(site: string): string {
  return (
    `https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(site)}` +
    `&output=json&fl=timestamp&filter=statuscode:200&collapse=timestamp:6`
  );
}

/** Wayback Availability API URL (timestamp appended only when truthy). */
export function availabilityUrl(site: string, timestamp?: string): string {
  let u = `https://archive.org/wayback/available?url=${encodeURIComponent(site)}`;
  if (timestamp) u += `&timestamp=${timestamp}`;
  return u;
}

/** Raw archived HTML: .../web/<ts>id_/<site> (no Wayback toolbar, no scripts rewritten out). */
export function rawSnapshotUrl(site: string, timestamp: string): string {
  return `https://web.archive.org/web/${timestamp}id_/${encodeURIComponent(site)}`;
}

/** Frame view of the archived page: .../web/<ts>if_/<site>. */
export function frameSnapshotUrl(site: string, timestamp: string): string {
  return `https://web.archive.org/web/${timestamp}if_/${encodeURIComponent(site)}`;
}

const TS14 = /^\d{14}$/;

/**
 * Parse CDX JSON: [["timestamp"],["19990125..."],...].
 * Skips the header row, keeps only 14-digit timestamps, dedupes and sorts
 * ascending. Returns [] for any malformed input; never throws.
 */
export function parseCdx(json: unknown): string[] {
  if (!Array.isArray(json)) return [];
  const seen = new Set<string>();
  for (const row of json) {
    if (!Array.isArray(row)) continue;
    const cell = row[0];
    if (typeof cell !== "string" || !TS14.test(cell)) continue;
    seen.add(cell);
  }
  return [...seen].sort();
}

/**
 * Parse the Wayback Availability API response.
 * Returns { timestamp, url } only when json.archived_snapshots.closest exists,
 * has available === true, and both timestamp and url are strings; otherwise
 * null. Never throws.
 */
export function parseAvailability(json: unknown): { timestamp: string; url: string } | null {
  if (typeof json !== "object" || json === null) return null;
  const snapshots = (json as { archived_snapshots?: unknown }).archived_snapshots;
  if (typeof snapshots !== "object" || snapshots === null) return null;
  const closest = (snapshots as { closest?: unknown }).closest;
  if (typeof closest !== "object" || closest === null) return null;
  const c = closest as { available?: unknown; timestamp?: unknown; url?: unknown };
  if (c.available !== true) return null;
  if (typeof c.timestamp !== "string" || typeof c.url !== "string") return null;
  return { timestamp: c.timestamp, url: c.url };
}

/**
 * "20090415123000" -> "2009-04-15" (first 8 digits).
 * Returns "" for malformed, short or out-of-range input; never throws.
 */
export function tsToISODate(ts: string): string {
  if (typeof ts !== "string" || !/^\d{8}/.test(ts)) return "";
  const year = Number(ts.slice(0, 4));
  const month = Number(ts.slice(4, 6));
  const day = Number(ts.slice(6, 8));
  if (month < 1 || month > 12 || day < 1 || day > 31) return "";
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${String(year).padStart(4, "0")}-${mm}-${dd}`;
}
