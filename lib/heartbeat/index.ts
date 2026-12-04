// lib/heartbeat — lifespan statistics from Wayback timestamps and the EKG SVG path.
// Pure functions only: no fetch, no Next.js imports. Signatures fixed by
// .kiro/steering/interfaces.md.

export type YearBeat = { year: number; months: number }; // months with >=1 capture (0..12)
export type Lifespan = {
  firstSeen: string; // ISO date
  lastSeen: string; // ISO date
  years: YearBeat[]; // every year firstYear..nowYear, zeros filled
  totalCaptures: number;
  peakYear: number;
  status: "alive" | "fading" | "dead";
  diedYear: number | null; // year after last capture when dead
  ageYears: number; // lastSeen year - firstSeen year
};

const TS14 = /^\d{14}$/;

function isoDate(ts: string): string {
  return `${ts.slice(0, 4)}-${ts.slice(4, 6)}-${ts.slice(6, 8)}`;
}

/**
 * Compute the lifespan of a site from its 14-digit capture timestamps.
 * - Invalid timestamps are filtered out; null when none remain.
 * - months per year = count of distinct YYYYMM prefixes (0..12).
 * - years is zero-filled and contiguous from the first capture year
 *   through nowYear inclusive.
 * - totalCaptures = number of valid timestamps.
 * - peakYear = year with the most months (ties -> earliest).
 * - status: "dead" when the last 2 full years (years strictly before
 *   nowYear) have zero captures and the last capture predates nowYear;
 *   "fading" when the last full year has <= 2 months; else "alive".
 * - diedYear = last capture year + 1 when dead, else null.
 */
export function computeLifespan(timestamps: string[], nowYear: number): Lifespan | null {
  const valid = timestamps.filter((t) => typeof t === "string" && TS14.test(t)).sort();
  if (valid.length === 0) return null;

  const firstYear = Number(valid[0].slice(0, 4));
  const lastTs = valid[valid.length - 1];
  const lastCapYear = Number(lastTs.slice(0, 4));
  // The years array covers firstYear..nowYear; when nowYear is below the first
  // capture (clock skew / bad caller), clamp it so the range is never empty.
  const endYear = Math.max(nowYear, firstYear);

  // months = distinct YYYYMM prefixes per year.
  const monthsByYear = new Map<number, Set<string>>();
  for (const t of valid) {
    const y = Number(t.slice(0, 4));
    let set = monthsByYear.get(y);
    if (!set) {
      set = new Set<string>();
      monthsByYear.set(y, set);
    }
    set.add(t.slice(0, 6));
  }

  // Zero-filled, contiguous firstYear..nowYear.
  const years: YearBeat[] = [];
  let peakYear = firstYear;
  let peakMonths = -1;
  for (let y = firstYear; y <= endYear; y++) {
    const months = Math.min(monthsByYear.get(y)?.size ?? 0, 12);
    years.push({ year: y, months });
    if (months > peakMonths) {
      peakMonths = months;
      peakYear = y;
    }
  }

  // Status thresholds.
  const fullYears = years.filter((y) => y.year < endYear);
  const last2 = fullYears.slice(-2);
  const lastFullYear = fullYears.length > 0 ? fullYears[fullYears.length - 1] : null;
  const dead =
    lastCapYear < endYear && last2.length === 2 && last2.every((y) => y.months === 0);
  const fading = !dead && lastFullYear !== null && lastFullYear.months <= 2;

  return {
    firstSeen: isoDate(valid[0]),
    lastSeen: isoDate(lastTs),
    years,
    totalCaptures: valid.length,
    peakYear,
    status: dead ? "dead" : fading ? "fading" : "alive",
    diedYear: dead ? lastCapYear + 1 : null,
    ageYears: lastCapYear - firstYear,
  };
}

/**
 * EKG-style SVG path for the heartbeat.
 * - Baseline at height * 0.6.
 * - Each year occupies width / years.length horizontally.
 * - A year with months > 0 gets a small dip, a sharp R-peak whose
 *   amplitude is proportional to months / 12, an S-dip and a return;
 *   a year with 0 months stays flat on the baseline.
 * - All coordinates are clamped to [0, width] x [0, height].
 */
export function heartbeatPath(years: YearBeat[], width: number, height: number): string {
  const base = height * 0.6;
  const step = years.length > 0 ? width / years.length : width;
  const top = height * 0.08; // margin above the tallest peak
  const maxAmp = Math.max(base - top, 0);

  const clampX = (x: number) => Math.min(Math.max(x, 0), width);
  const clampY = (y: number) => Math.min(Math.max(y, 0), height);
  const fx = (x: number) => clampX(x).toFixed(1);
  const fy = (y: number) => clampY(y).toFixed(1);

  let d = `M ${fx(0)},${fy(base)}`;
  for (let i = 0; i < years.length; i++) {
    const x = i * step;
    const y = years[i];
    if (y.months === 0) {
      d += ` L ${fx(x + step)},${fy(base)}`;
      continue;
    }
    const amp = maxAmp * (Math.min(Math.max(y.months, 0), 12) / 12);
    d +=
      ` L ${fx(x + step * 0.25)},${fy(base + amp * 0.15)}` + // small dip
      ` L ${fx(x + step * 0.45)},${fy(base - amp)}` + // R-peak
      ` L ${fx(x + step * 0.6)},${fy(base + amp * 0.25)}` + // S-dip
      ` L ${fx(x + step * 0.85)},${fy(base)}` + // return
      ` L ${fx(x + step)},${fy(base)}`;
  }
  return d;
}
