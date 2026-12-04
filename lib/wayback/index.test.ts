import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { availabilityUrl, cdxUrl, frameSnapshotUrl, normalizeSite, parseCdx, rawSnapshotUrl } from "./index";

describe("normalizeSite", () => {
  it("happy path: strips protocol, www. and trailing slash, lowercases host", () => {
    expect(normalizeSite("https://www.Orkut.com/")).toBe("orkut.com");
    expect(normalizeSite("http://WWW.Friendster.com")).toBe("friendster.com");
    expect(normalizeSite("  vine.co  ")).toBe("vine.co");
  });

  it("strips query and hash", () => {
    expect(normalizeSite("https://geocities.com/?ref=x")).toBe("geocities.com");
    expect(normalizeSite("https://geocities.com#top")).toBe("geocities.com");
    expect(normalizeSite("http://www.orkut.com/Home?invite=1#x")).toBe("orkut.com/Home");
    expect(normalizeSite("example.com/Path/?q=1#frag")).toBe("example.com/Path");
    expect(normalizeSite("example.com/Path#frag?fake")).toBe("example.com/Path");
  });

  it("strips trailing slashes (multiple)", () => {
    expect(normalizeSite("orkut.com///")).toBe("orkut.com");
    expect(normalizeSite("https://www.orkut.com/Home/")).toBe("orkut.com/Home");
  });

  it("strips a single trailing slash on a bare domain and on a path", () => {
    expect(normalizeSite("orkut.com/")).toBe("orkut.com");
    expect(normalizeSite("https://www.Site.com/Some/Path/")).toBe("site.com/Some/Path");
  });

  it("keeps the path with original case", () => {
    expect(normalizeSite("https://www.Geocities.com/SiliconValley/Zone")).toBe(
      "geocities.com/SiliconValley/Zone",
    );
    expect(normalizeSite("example.com/A/b")).toBe("example.com/A/b");
  });

  it("strips www. before a path, keeps the path", () => {
    expect(normalizeSite("www.Example.com/Path/Page")).toBe("example.com/Path/Page");
    expect(normalizeSite("https://www.orkut.com/Profile.aspx")).toBe("orkut.com/Profile.aspx");
  });

  it("accepts multi-label hosts like del.icio.us", () => {
    expect(normalizeSite("http://del.icio.us/")).toBe("del.icio.us");
    expect(normalizeSite("plus.google.com")).toBe("plus.google.com");
  });

  it("throws INVALID_URL for junk", () => {
    for (const junk of ["", "   ", "hello", "localhost", "no dot", "orkut", "http://", "www.", "?", "#", "a.b", "orkut .com", "https://??"]) {
      expect(() => normalizeSite(junk)).toThrowError("INVALID_URL");
    }
  });

  it("is idempotent on examples", () => {
    for (const x of ["https://www.Orkut.com/", "www.Example.com/Path", "del.icio.us", "plus.google.com/about"]) {
      const once = normalizeSite(x);
      expect(normalizeSite(once)).toBe(once);
    }
  });

  // **Validates: Requirements 2.1**
  it("property: idempotent for any input where it does not throw", () => {
    // random host-ish string: letters/digits/dots/hyphens labels, tld, mixed case
    const host = fc
      .tuple(
        fc.stringMatching(/^[a-zA-Z0-9]{1,10}/),
        fc.array(fc.stringMatching(/^[.-][a-zA-Z0-9]{1,10}/), { maxLength: 4 }),
        fc.constantFrom("com", "org", "net", "io", "co", "us", "COM", "Net"),
      )
      .map(([head, rest, tld]) => head + rest.join("") + "." + tld);
    const input = fc
      .tuple(
        fc.option(fc.constantFrom("http://", "https://", "HTTP://", "hTtPs://", "ftp://"), { nil: "" }),
        fc.option(fc.constantFrom("www.", "WWW.", "Www."), { nil: "" }),
        host,
        fc.option(fc.stringMatching(/^\/[a-zA-Z0-9]{0,8}([\/][a-zA-Z0-9]{0,8}){0,3}/), { nil: "" }),
        fc.option(fc.constantFrom("/", "//", "///"), { nil: "" }),
        fc.option(fc.constantFrom("?q=1", "#top", "?a=b#frag", "?", "#"), { nil: "" }),
      )
      .map(([scheme, www, h, path, slashes, suffix]) => `${scheme ?? ""}${www ?? ""}${h}${path ?? ""}${slashes ?? ""}${suffix ?? ""}`);
    fc.assert(
      fc.property(input, (x) => {
        let once: string;
        try {
          once = normalizeSite(x);
        } catch {
          return; // only holds where it does not throw
        }
        expect(normalizeSite(once)).toBe(once);
      }),
      { numRuns: 500 },
    );
  });
});

describe("cdxUrl", () => {
  it("builds the exact CDX URL for a bare domain", () => {
    expect(cdxUrl("orkut.com")).toBe(
      "https://web.archive.org/cdx/search/cdx?url=orkut.com&output=json&fl=timestamp&filter=statuscode:200&collapse=timestamp:6",
    );
  });

  it("keeps the path, URL-encoding it", () => {
    expect(cdxUrl("geocities.com/SiliconValley/Zone")).toBe(
      "https://web.archive.org/cdx/search/cdx?url=geocities.com%2FSiliconValley%2FZone&output=json&fl=timestamp&filter=statuscode:200&collapse=timestamp:6",
    );
  });

  it("encodes characters that need it", () => {
    expect(cdxUrl("example.com/a b&c")).toBe(
      "https://web.archive.org/cdx/search/cdx?url=example.com%2Fa%20b%26c&output=json&fl=timestamp&filter=statuscode:200&collapse=timestamp:6",
    );
  });
});

describe("availabilityUrl", () => {
  it("builds the URL without a timestamp", () => {
    expect(availabilityUrl("vine.co")).toBe(
      "https://archive.org/wayback/available?url=vine.co",
    );
  });

  it("appends the timestamp when given", () => {
    expect(availabilityUrl("vine.co", "20160401")).toBe(
      "https://archive.org/wayback/available?url=vine.co&timestamp=20160401",
    );
  });

  it("omits the timestamp when empty or undefined", () => {
    expect(availabilityUrl("vine.co", undefined)).toBe(
      "https://archive.org/wayback/available?url=vine.co",
    );
    expect(availabilityUrl("vine.co", "")).toBe(
      "https://archive.org/wayback/available?url=vine.co",
    );
  });

  it("encodes the site", () => {
    expect(availabilityUrl("example.com/a b")).toBe(
      "https://archive.org/wayback/available?url=example.com%2Fa%20b",
    );
  });
});

describe("rawSnapshotUrl", () => {
  it("builds the raw URL for a bare domain", () => {
    expect(rawSnapshotUrl("orkut.com", "20090415123000")).toBe(
      "https://web.archive.org/web/20090415123000id_/orkut.com",
    );
  });

  it("encodes the site path", () => {
    expect(rawSnapshotUrl("geocities.com/SiliconValley/Zone", "20010203")).toBe(
      "https://web.archive.org/web/20010203id_/geocities.com%2FSiliconValley%2FZone",
    );
  });

  it("encodes special characters", () => {
    expect(rawSnapshotUrl("example.com/a b&c", "20000101")).toBe(
      "https://web.archive.org/web/20000101id_/example.com%2Fa%20b%26c",
    );
  });
});

describe("frameSnapshotUrl", () => {
  it("builds the frame URL for a bare domain", () => {
    expect(frameSnapshotUrl("friendster.com", "20090101")).toBe(
      "https://web.archive.org/web/20090101if_/friendster.com",
    );
  });

  it("encodes the site path", () => {
    expect(frameSnapshotUrl("example.com/A b", "20100505")).toBe(
      "https://web.archive.org/web/20100505if_/example.com%2FA%20b",
    );
  });
});
describe("parseCdx", () => {
  it("typical payload with header row: sorted unique 14-digit timestamps", () => {
    const payload = [
      ["timestamp"],
      ["20090415123000"],
      ["19990125093011"],
      ["20140702000000"],
    ];
    expect(parseCdx(payload)).toEqual([
      "19990125093011",
      "20090415123000",
      "20140702000000",
    ]);
  });

  it("dedupes duplicate timestamps and sorts out-of-order input", () => {
    const payload = [
      ["20100602030405"],
      ["20010102030405"],
      ["20100602030405"],
      ["20050102030405"],
      ["20010102030405"],
    ];
    expect(parseCdx(payload)).toEqual([
      "20010102030405",
      "20050102030405",
      "20100602030405",
    ]);
  });

  it("skips rows with invalid cells (13 digits, letters, empty, numbers)", () => {
    const payload = [
      ["timestamp"],
      ["2009041512300"],
      ["notatimestamp"],
      [""],
      [20090415123000],
      ["20090415123000"],
      [null],
      [undefined],
    ];
    expect(parseCdx(payload)).toEqual(["20090415123000"]);
  });

  it("returns [] for malformed inputs", () => {
    expect(parseCdx({})).toEqual([]);
    expect(parseCdx(null)).toEqual([]);
    expect(parseCdx("[]")).toEqual([]);
    expect(parseCdx(42)).toEqual([]);
    expect(parseCdx([["timestamp"]])).toEqual([]);
    expect(parseCdx([[]])).toEqual([]);
    expect(parseCdx([["20090415123000", "extra"]])).toEqual(["20090415123000"]);
    expect(parseCdx([["timestamp"], ["garbage"]])).toEqual([]);
    expect(parseCdx(undefined)).toEqual([]);
    expect(parseCdx(true)).toEqual([]);
  });

  it("returns [] for nested wrong shapes", () => {
    expect(parseCdx([[["20090415123000"]]])).toEqual([]);
    expect(parseCdx([{ timestamp: "20090415123000" }])).toEqual([]);
    expect(parseCdx(["20090415123000"])).toEqual([]);
  });

  it("never throws for junk", () => {
    const junk: unknown[] = [
      {},
      null,
      42,
      "",
      "[]",
      Symbol("x"),
      [["timestamp"], [123], [{}], [[]]],
      new Date(),
      [[NaN]],
    ];
    for (const j of junk) {
      expect(() => parseCdx(j)).not.toThrow();
    }
  });

  // **Validates: Requirements 2.6**
  it("property: never throws and output is [] for deeply arbitrary JSON junk", () => {
    const junk = fc.anything({ withNullPrototype: true });
    fc.assert(
      fc.property(junk, (j) => {
        let out: string[];
        expect(() => (out = parseCdx(j))).not.toThrow();
        // anything not an array of string-row arrays yields [], or valid cells only
        for (const ts of out!) {
          expect(ts).toMatch(/^\d{14}$/);
        }
      }),
      { numRuns: 500 },
    );
  });

  // **Validates: Requirements 2.6**
  it("property: output is sorted ascending, unique, all 14 digits, and only valid cells survive (mixed valid/invalid rows, duplicates, out of order)", () => {
    const validCell = fc.integer({ min: 0, max: 9999 }).map((n) => String(n).padStart(4, "0"));
    const cell = fc.oneof(
      // valid 14-digit timestamp
      fc.tuple(fc.integer({ min: 1900, max: 2100 }), validCell, validCell, validCell).map(
        ([y, a, b, c]) => `${y}${a}${b}${c}`.slice(0, 14).padEnd(14, "0"),
      ),
      // invalid: wrong length, letters, empty, junk
      fc.string({ minLength: 0, maxLength: 20 }),
      fc.integer({ min: 0, max: 20000000000000 }),
      fc.constant("timestamp"),
      fc.option(fc.constant("2009041512300"), { nil: undefined }),
      fc.option(fc.constant("200904151230000"), { nil: null }),
    );
    const row = fc.array(cell, { maxLength: 3 });
    const payload = fc.array(row, { maxLength: 20 });
    fc.assert(
      fc.property(payload, (rows) => {
        const out = parseCdx(rows as unknown);
        // sorted ascending
        for (let i = 1; i < out.length; i++) expect(out[i] > out[i - 1]).toBe(true);
        // unique (sorted + strictly greater)
        // 14 digits
        for (const ts of out) expect(ts).toMatch(/^\d{14}$/);
        // every output cell appeared as a valid first-column string cell in some row
        const inputCells = new Set(
          rows
            .filter((r) => Array.isArray(r) && typeof r[0] === "string" && /^\d{14}$/.test(r[0]))
            .map((r) => (r as unknown[])[0] as string),
        );
        for (const ts of out) expect(inputCells.has(ts)).toBe(true);
      }),
      { numRuns: 500 },
    );
  });
});

import { parseAvailability, tsToISODate } from "./index";

describe("parseAvailability", () => {
  it("happy path: available true returns timestamp and url", () => {
    const payload = {
      archived_snapshots: {
        closest: {
          available: true,
          timestamp: "20161026231545",
          url: "http://web.archive.org/web/20161026231545/https://vine.co/",
        },
      },
    };
    expect(parseAvailability(payload)).toEqual({
      timestamp: "20161026231545",
      url: "http://web.archive.org/web/20161026231545/https://vine.co/",
    });
  });

  it("returns null when available is false", () => {
    const payload = {
      archived_snapshots: { closest: { available: false, timestamp: "20161026231545", url: "http://x" } },
    };
    expect(parseAvailability(payload)).toBeNull();
  });

  it("returns null when archived_snapshots or closest is missing", () => {
    expect(parseAvailability({})).toBeNull();
    expect(parseAvailability({ archived_snapshots: {} })).toBeNull();
    expect(parseAvailability({ archived_snapshots: null })).toBeNull();
    expect(parseAvailability({ archived_snapshots: { closest: null } })).toBeNull();
  });

  it("returns null when fields have wrong types", () => {
    expect(
      parseAvailability({ archived_snapshots: { closest: { available: true, timestamp: 20161026, url: "http://x" } } }),
    ).toBeNull();
    expect(
      parseAvailability({ archived_snapshots: { closest: { available: true, timestamp: "20161026", url: 42 } } }),
    ).toBeNull();
    expect(
      parseAvailability({ archived_snapshots: { closest: { available: "true", timestamp: "20161026", url: "http://x" } } }),
    ).toBeNull();
  });

  it("returns null for junk input and never throws", () => {
    const junk: unknown[] = [null, "x", 42, [], [1, 2], true, () => {}, Symbol("x"), new Date()];
    for (const j of junk) {
      expect(() => parseAvailability(j)).not.toThrow();
      expect(parseAvailability(j)).toBeNull();
    }
  });
});

describe("tsToISODate", () => {
  it("converts a 14-digit timestamp", () => {
    expect(tsToISODate("20090415123000")).toBe("2009-04-15");
    expect(tsToISODate("20161026231545")).toBe("2016-10-26");
  });

  it("accepts an 8-digit timestamp", () => {
    expect(tsToISODate("20000101")).toBe("2000-01-01");
    expect(tsToISODate("19991231")).toBe("1999-12-31");
  });

  it("returns the fallback for malformed or out-of-range input", () => {
    expect(tsToISODate("")).toBe("");
    expect(tsToISODate("abc")).toBe("");
    expect(tsToISODate("2009")).toBe("");
    expect(tsToISODate("20091301")).toBe("");
    expect(tsToISODate("20090132")).toBe("");
    expect(tsToISODate("20090100")).toBe("");
    expect(tsToISODate("2009-04-15")).toBe("");
  });

  it("never throws for junk", () => {
    const junk: unknown[] = ["", "x", 42 as unknown as string, null as unknown as string];
    for (const j of junk) {
      expect(() => tsToISODate(j as string)).not.toThrow();
    }
  });
});
