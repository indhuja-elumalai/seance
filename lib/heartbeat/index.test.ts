import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { computeLifespan, heartbeatPath, type YearBeat } from "./index";

// ---------- helpers ----------

/** A valid 14-digit timestamp for a given date/time. */
function ts(y: number, m: number, d: number, h = 0, min = 0, s = 0): string {
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(y, 4)}${p(m)}${p(d)}${p(h)}${p(min)}${p(s)}`;
}

function parsePath(d: string): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  const re = /([ML])\s*([\d.]+),([\d.]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(d))) {
    pts.push({ x: Number(m[2]), y: Number(m[3]) });
  }
  return pts;
}

// ---------- unit tests: computeLifespan ----------

describe("computeLifespan", () => {
  it("returns null for empty input", () => {
    expect(computeLifespan([], 2026)).toBeNull();
  });

  it("returns null when every timestamp is invalid", () => {
    expect(computeLifespan(["", "abc", "20090415", "2009041512300", "not-a-ts"], 2026)).toBeNull();
  });

  it("filters out invalid timestamps but keeps the valid ones", () => {
    const life = computeLifespan(["junk", ts(2004, 1, 15, 9, 31), "x", ts(2004, 3, 2)], 2008)!;
    expect(life).not.toBeNull();
    expect(life.totalCaptures).toBe(2);
    expect(life.firstSeen).toBe("2004-01-15");
    expect(life.lastSeen).toBe("2004-03-02");
    // 2004 has 2 distinct months; 2005..2008 zero-filled
    expect(life.years).toEqual([
      { year: 2004, months: 2 },
      { year: 2005, months: 0 },
      { year: 2006, months: 0 },
      { year: 2007, months: 0 },
      { year: 2008, months: 0 },
    ]);
    // last 2 full years (2006, 2007) empty -> dead
    expect(life.status).toBe("dead");
    expect(life.diedYear).toBe(2005);
  });

  it("single capture: one year, alive/fading per the last-full-year rule", () => {
    const life = computeLifespan([ts(2009, 4, 15, 12, 30)], 2009)!;
    expect(life.years).toEqual([{ year: 2009, months: 1 }]);
    expect(life.totalCaptures).toBe(1);
    expect(life.firstSeen).toBe("2009-04-15");
    expect(life.lastSeen).toBe("2009-04-15");
    expect(life.ageYears).toBe(0);
    expect(life.peakYear).toBe(2009);
    // no full years before nowYear -> not dead; not fading either
    expect(life.status).toBe("alive");
    expect(life.diedYear).toBeNull();
  });

  it("a long-dead site: dead status, diedYear = last capture year + 1", () => {
    const life = computeLifespan(
      [
        ts(2004, 1, 15), ts(2004, 6, 2), ts(2005, 2, 9),
        ts(2006, 3, 3), ts(2007, 11, 12), ts(2010, 5, 21),
      ],
      2026,
    )!;
    expect(life.status).toBe("dead");
    expect(life.diedYear).toBe(2011);
    expect(life.ageYears).toBe(6);
    expect(life.firstSeen).toBe("2004-01-15");
    expect(life.lastSeen).toBe("2010-05-21");
    expect(life.years[0]).toEqual({ year: 2004, months: 2 });
    expect(life.years.length).toBe(2026 - 2004 + 1);
    expect(life.years[life.years.length - 1]).toEqual({ year: 2026, months: 0 });
    expect(life.totalCaptures).toBe(6);
  });

  it("fading edge: last full year with 2 months is fading", () => {
    const life = computeLifespan(
      [ts(2024, 1, 5), ts(2024, 6, 10), ts(2025, 3, 1), ts(2025, 9, 9)],
      2026,
    )!;
    // 2025 has 2 distinct months -> fading
    expect(life.status).toBe("fading");
    expect(life.years).toEqual([
      { year: 2024, months: 2 },
      { year: 2025, months: 2 },
      { year: 2026, months: 0 },
    ]);
    expect(life.diedYear).toBeNull();
  });

  it("fading edge: last full year with 3 months is alive", () => {
    const life = computeLifespan(
      [
        ts(2025, 1, 5), ts(2025, 6, 10), ts(2025, 9, 9),
        ts(2024, 2, 1), ts(2024, 8, 8),
      ],
      2026,
    )!;
    expect(life.status).toBe("alive");
    expect(life.years.find((y) => y.year === 2025)!.months).toBe(3);
  });

  it("captures in the current (not full) year keep the site not dead", () => {
    const life = computeLifespan(
      [ts(2020, 5, 5), ts(2026, 2, 2), ts(2026, 7, 7), ts(2026, 11, 11)],
      2026,
    )!;
    // last full year (2025) has 0 months <= 2, but the last capture is in the
    // current year, so the site is not dead; the spec's fading threshold applies
    expect(life.status).toBe("fading");
    expect(life.diedYear).toBeNull();
  });

  it("a site with a healthy last full year is alive", () => {
    const life = computeLifespan(
      [
        ts(2024, 2, 1), ts(2024, 8, 8),
        ts(2025, 1, 5), ts(2025, 4, 2), ts(2025, 6, 10), ts(2025, 9, 9),
        ts(2026, 2, 2), ts(2026, 7, 7),
      ],
      2026,
    )!;
    expect(life.status).toBe("alive");
    expect(life.diedYear).toBeNull();
  });

  it("months counts distinct YYYYMM (collapses same month, 12 max)", () => {
    const stamps: string[] = [];
    for (let m = 1; m <= 12; m++) stamps.push(ts(2010, m, 15, 10));
    // extra captures in the same months don't raise the count
    stamps.push(ts(2010, 3, 20), ts(2010, 3, 25));
    const life = computeLifespan(stamps, 2010)!;
    expect(life.years).toEqual([{ year: 2010, months: 12 }]);
    expect(life.peakYear).toBe(2010);
    expect(life.totalCaptures).toBe(14);
  });

  it("12-month peak reaches the top and is the peakYear", () => {
    const stamps = [
      ts(2009, 4, 1), ts(2009, 8, 1), // 2 months
      ...Array.from({ length: 12 }, (_, i) => ts(2010, i + 1, 1)), // 12 months
      ts(2011, 1, 1), // 1 month
    ];
    const life = computeLifespan(stamps, 2012)!;
    expect(life.peakYear).toBe(2010);
  });

  it("peak-year tie resolves to the earliest year", () => {
    const stamps = [ts(2004, 1, 1), ts(2004, 5, 1), ts(2008, 2, 1), ts(2008, 9, 1)];
    const life = computeLifespan(stamps, 2009)!;
    expect(life.years.find((y) => y.year === 2004)!.months).toBe(2);
    expect(life.years.find((y) => y.year === 2008)!.months).toBe(2);
    expect(life.peakYear).toBe(2004);
  });

  it("ISO dates come from the earliest and latest valid timestamps", () => {
    const life = computeLifespan(
      [ts(2007, 12, 31), ts(1999, 1, 25, 9, 30), ts(2014, 7, 2, 23, 59, 59)],
      2015,
    )!;
    expect(life.firstSeen).toBe("1999-01-25");
    expect(life.lastSeen).toBe("2014-07-02");
    expect(life.ageYears).toBe(15);
  });
});

// ---------- unit tests: heartbeatPath ----------

describe("heartbeatPath", () => {
  it("all-zero months: a single flat segment on the baseline", () => {
    const years: YearBeat[] = [
      { year: 2004, months: 0 },
      { year: 2005, months: 0 },
    ];
    const d = heartbeatPath(years, 100, 50);
    expect(d).toMatch(/^M /);
    const pts = parsePath(d);
    // start and both year-ends on the baseline; no other points
    expect(pts[0].y).toBeCloseTo(30, 5);
    expect(pts.map((p) => p.y)).toEqual([30, 30, 30]);
    expect(pts[pts.length - 1].x).toBeCloseTo(100, 5);
  });

  it("empty years: path is just the baseline start", () => {
    const d = heartbeatPath([], 100, 50);
    expect(d).toBe("M 0.0,30.0");
  });

  it("a 12-month year spikes highest; a weaker year spikes less", () => {
    const years: YearBeat[] = [
      { year: 2004, months: 12 },
      { year: 2005, months: 3 },
    ];
    const d = heartbeatPath(years, 200, 100);
    const pts = parsePath(d);
    const minY = Math.min(...pts.map((p) => p.y));
    expect(minY).toBeCloseTo(8, 1); // height * 0.08 margin
    // the 12-month year occupies x in [0,100]; its peak is the global min
    const peak = pts.find((p) => p.y === minY)!;
    expect(peak.x).toBeLessThanOrEqual(100);
    // the 3-month peak (x in (100,200]) is much shallower
    const y2005 = pts.filter((p) => p.x > 100).map((p) => p.y);
    expect(Math.min(...y2005)).toBeGreaterThan(minY + 30);
  });

  it("single 12-month year: 6 points, all within bounds", () => {
    const d = heartbeatPath([{ year: 2010, months: 12 }], 120, 80);
    const pts = parsePath(d);
    expect(pts.length).toBe(6);
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(120);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(80);
    }
    expect(pts[pts.length - 1].x).toBeCloseTo(120, 5);
    expect(pts[pts.length - 1].y).toBeCloseTo(48, 5);
  });

  it("respects bounds for many years and tall amplitudes", () => {
    const years: YearBeat[] = Array.from({ length: 30 }, (_, i) => ({
      year: 1990 + i,
      months: (i % 13),
    }));
    const d = heartbeatPath(years, 600, 200);
    for (const p of parsePath(d)) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(600);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(200);
    }
  });
});

// ---------- fast-check properties ----------

// 14-digit timestamp generator with a valid date-ish shape.
const tsArb = fc
  .tuple(
    fc.integer({ min: 1995, max: 2026 }),
    fc.integer({ min: 1, max: 12 }),
    fc.integer({ min: 1, max: 28 }),
    fc.integer({ min: 0, max: 23 }),
    fc.integer({ min: 0, max: 59 }),
    fc.integer({ min: 0, max: 59 }),
  )
  .map(([y, mo, d, h, mi, s]) => {
    const p = (n: number, w = 2) => String(n).padStart(w, "0");
    return `${p(y, 4)}${p(mo)}${p(d)}${p(h)}${p(mi)}${p(s)}`;
  });

const junkArb = fc.constantFrom("", "abc", "20090415", "2009041512300", "x".repeat(14), "-", "20091315123000");

describe("computeLifespan properties", () => {
  // **Validates: Requirements 2.1, 2.2**
  it("property: years are contiguous, ascending, zero-filled, months 0..12, and peakYear is a year", () => {
    fc.assert(
      fc.property(fc.array(tsArb, { maxLength: 60 }), fc.integer({ min: 1995, max: 2026 }), (stamps, nowYear) => {
        const capped = stamps.filter((t) => Number(t.slice(0, 4)) <= nowYear);
        const life = computeLifespan(capped, nowYear);
        if (capped.length === 0) {
          expect(life).toBeNull();
          return;
        }
        expect(life).not.toBeNull();
        const years = life!.years;
        // contiguous ascending from firstYear to nowYear
        expect(years[0].year).toBe(Number(capped.slice().sort()[0].slice(0, 4)));
        expect(years[years.length - 1].year).toBe(
          Math.max(nowYear, years[0].year),
        );
        for (let i = 1; i < years.length; i++) {
          expect(years[i].year).toBe(years[i - 1].year + 1);
        }
        for (const y of years) expect(y.months).toBeGreaterThanOrEqual(0), expect(y.months).toBeLessThanOrEqual(12);
        expect(years.map((y) => y.year)).toContain(life!.peakYear);
        // totalCaptures counts the valid inputs
        expect(life!.totalCaptures).toBe(capped.length);
        // months per year equals the distinct YYYYMM count
        for (const y of years) {
          const distinct = new Set(capped.filter((t) => t.slice(0, 4) === String(y.year)).map((t) => t.slice(0, 6)));
          expect(y.months).toBe(Math.min(distinct.size, 12));
        }
      }),
      { numRuns: 500 },
    );
  });

  // **Validates: Requirements 2.1, 2.2**
  it("property: dead status and diedYear follow the thresholds (mixed valid/invalid timestamps)", () => {
    const cell = fc.oneof(tsArb, junkArb);
    fc.assert(
      fc.property(fc.array(cell, { maxLength: 60 }), fc.integer({ min: 1995, max: 2026 }), (cells, nowYear) => {
        // real CDX data never contains timestamps after nowYear
        const input = cells.filter((t) => /^\d{14}$/.test(t) && Number(t.slice(0, 4)) <= nowYear);
        const valid = input.slice().sort();
        const life = computeLifespan(input, nowYear);
        if (valid.length === 0) {
          expect(life).toBeNull();
          return;
        }
        expect(life).not.toBeNull();
        const lastCapYear = Number(valid[valid.length - 1].slice(0, 4));
        const monthsOf = (y: number) =>
          new Set(valid.filter((t) => t.slice(0, 4) === String(y)).map((t) => t.slice(0, 6))).size;
        const y1 = nowYear - 1;
        const y2 = nowYear - 2;
        const last2Empty =
          lastCapYear < nowYear && lastCapYear <= y2 && (y2 < 1 || (monthsOf(y1) === 0 && monthsOf(y2) === 0));
        if (last2Empty) {
          expect(life!.status).toBe("dead");
          expect(life!.diedYear).toBe(lastCapYear + 1);
        } else {
          expect(life!.status).not.toBe("dead");
          expect(life!.diedYear).toBeNull();
        }
      }),
      { numRuns: 500 },
    );
  });
});

describe("heartbeatPath properties", () => {
  // **Validates: Requirements 3.1, 3.3**
  it("property: all coordinates in bounds, path starts on the baseline, zero-month years flat", () => {
    const arb = fc.tuple(
      fc.array(fc.integer({ min: 0, max: 12 }), { minLength: 0, maxLength: 40 }),
      fc.integer({ min: 10, max: 1000 }),
      fc.integer({ min: 10, max: 1000 }),
    );
    fc.assert(
      fc.property(arb, ([monthsList, width, height]) => {
        const years: YearBeat[] = monthsList.map((m, i) => ({ year: 2000 + i, months: m }));
        const d = heartbeatPath(years, width, height);
        expect(d).toMatch(/^M /);
        const pts = parsePath(d);
        expect(pts.length).toBeGreaterThan(0);
        const base = height * 0.6;
        expect(pts[0].x).toBeCloseTo(0, 5);
        expect(pts[0].y).toBeCloseTo(base, 1);
        for (const p of pts) {
          expect(p.x).toBeGreaterThanOrEqual(-0.01);
          expect(p.x).toBeLessThanOrEqual(width + 0.01);
          expect(p.y).toBeGreaterThanOrEqual(-0.01);
          expect(p.y).toBeLessThanOrEqual(height + 0.01);
        }
        // zero-month years contribute only flat baseline points within their span
        const step = years.length > 0 ? width / years.length : width;
        for (let i = 0; i < years.length; i++) {
          if (years[i].months !== 0) continue;
          const x0 = i * step;
          const x1 = (i + 1) * step;
          for (const p of pts) {
            if (p.x >= x0 - 0.01 && p.x <= x1 + 0.01) {
              expect(p.y).toBeCloseTo(base, 1);
            }
          }
        }
      }),
      { numRuns: 500 },
    );
  });
});
