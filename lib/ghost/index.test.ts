// lib/ghost — unit tests and fast-check properties (Properties 5, 6, 7).
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  buildAskMessages,
  buildSummonMessages,
  extractPageFacts,
  parseReply,
  parseSummon,
  sanitizeWord,
  type ChatTurn,
} from "./index";
import { computeLifespan, type Lifespan } from "../heartbeat";

const LIFE: Lifespan = computeLifespan(
  ["20090115000000", "20090615000000", "20100115000000", "20140415000000"],
  2026,
)!;

const FACTS = {
  title: "Orkut",
  description: "A social network",
  headings: ["Welcome"],
  text: "Login. Meet old and new friends.",
};

// ---------------------------------------------------------------------------
// extractPageFacts (4.1)
// ---------------------------------------------------------------------------

describe("extractPageFacts", () => {
  it("extracts title, meta description, headings and text", () => {
    const html = [
      "<html><head><title>My Dead Site</title>",
      '<meta name="description" content="A place for &amp; friends">',
      "</head><body>",
      "<h1>Welcome</h1><p>Hello world</p><h2>About us</h2>",
      "</body></html>",
    ].join("");
    const f = extractPageFacts(html);
    expect(f.title).toBe("My Dead Site");
    expect(f.description).toBe("A place for & friends");
    expect(f.headings).toEqual(["Welcome", "About us"]);
    expect(f.text).toContain("Hello world");
  });

  it("strips scripts, styles and comments including Wayback toolbar markup", () => {
    const html = [
      "<head><title>T</title>",
      "<script>alert('x')</script>",
      "<style>.a{color:red}</style>",
      "<!-- BEGIN WAYBACK TOOLBAR INSERT -->",
      '<div class="wb-toolbar">TIMEMACHINE</div>',
      "<!-- END WAYBACK TOOLBAR INSERT -->",
      "</head><body><h1>Real</h1><script>evil()</script><p>kept text</p></body>",
    ].join("");
    const f = extractPageFacts(html);
    expect(f.title).toBe("T");
    expect(f.headings).toEqual(["Real"]);
    expect(f.text).toContain("kept text");
    expect(f.text).not.toContain("TIMEMACHINE");
    expect(f.text).not.toContain("alert");
    expect(f.text).not.toContain("evil");
  });

  it("decodes numeric and named entities", () => {
    const f = extractPageFacts("<title>Caf&#233; &hellip;</title><body><p>&quot;hi&quot; &#x41;</p>");
    expect(f.title).toBe("Café …");
    expect(f.text).toBe('"hi" A');
  });

  it("caps title at 120, description at 300, headings at 8, text at 3000", () => {
    const long = "x".repeat(2000);
    const manyHeadings = Array.from({ length: 12 }, (_, i) => `<h2>h${i}</h2>`).join("");
    const html =
      `<html><head><title>${long}</title>` +
      `<meta name="description" content="${long}"></head>` +
      `<body>${manyHeadings}<p>${long}</p></body></html>`;
    const f = extractPageFacts(html);
    expect(f.title.length).toBeLessThanOrEqual(120);
    expect(f.description.length).toBeLessThanOrEqual(300);
    expect(f.headings).toHaveLength(8);
    expect(f.text.length).toBeLessThanOrEqual(3000);
  });

  it("returns empty facts for empty or non-string input and never throws on junk", () => {
    expect(extractPageFacts("")).toEqual({ title: "", description: "", headings: [], text: "" });
    expect(extractPageFacts("<<<<<<<>>>>>>>&&&&")).toBeTruthy();
  });

  it("handles pages with no title or body tags", () => {
    const f = extractPageFacts("just some bare text <b>bold</b> more");
    expect(f.text).toContain("bare text");
    expect(f.text).toContain("bold");
    expect(f.text).not.toContain("<");
  });
});

// ---------------------------------------------------------------------------
// buildSummonMessages / buildAskMessages (4.2)
// ---------------------------------------------------------------------------

describe("buildSummonMessages", () => {
  it("builds a system message with persona, lifespan and page facts, and asks for the 4-key JSON", () => {
    const msgs = buildSummonMessages("orkut.com", LIFE, FACTS);
    expect(msgs).toHaveLength(2);
    expect(msgs[0].role).toBe("system");
    expect(msgs[0].content).toContain("ghost of a dead website");
    expect(msgs[0].content).toContain("orkut.com");
    expect(msgs[0].content).toContain("2009-01-15");
    expect(msgs[0].content).toContain("Orkut");
    expect(msgs[0].content).toContain("Login. Meet old and new friends.");
    expect(msgs[0].content).not.toContain("fetch(");
    const user = msgs.find((m) => m.role === "user")!;
    expect(user.content).toContain('{"opening"');
    expect(user.content).toContain('"causeOfDeath"');
    expect(user.content).toContain('"epitaph"');
    expect(user.content).toContain('"word"');
  });

  it("never lets the ghost voice read like an AI disclaimer", () => {
    const msgs = buildSummonMessages("x.com", LIFE, FACTS);
    const all = msgs.map((m) => m.content).join(" ");
    expect(all).not.toContain("I am an AI");
    expect(all).not.toContain("I'm an AI");
  });
});

describe("buildAskMessages", () => {
  it("keeps only the last 8 turns and maps roles correctly", () => {
    const history: ChatTurn[] = Array.from({ length: 12 }, (_, i) => ({
      role: i % 2 === 0 ? ("user" as const) : ("ghost" as const),
      content: `turn ${i}`,
    }));
    const msgs = buildAskMessages("vine.co", LIFE, FACTS, history, "Are you there?");
    // system + last 8 turns + question
    expect(msgs).toHaveLength(10);
    expect(msgs[0].role).toBe("system");
    const turns = msgs.slice(1, 9);
    expect(turns[0].content).toBe("turn 4");
    expect(turns[7].content).toBe("turn 11");
    expect(turns.find((m) => m.role === "assistant")).toBeTruthy();
    const last = msgs[msgs.length - 1];
    expect(last.role).toBe("user");
    expect(last.content).toContain("Are you there?");
  });

  it("asks for strict JSON with reply and word, and prefers YES/NO for yes/no questions", () => {
    const msgs = buildAskMessages("vine.co", LIFE, FACTS, [], "Did people love you?");
    const last = msgs[msgs.length - 1];
    expect(last.content).toContain('{"reply"');
    expect(last.content).toContain('"word"');
    expect(last.content).toMatch(/YES\/NO/);
    expect(last.content).toContain("2 to 4 sentences");
  });

  it("system message carries the lifespan and facts", () => {
    const msgs = buildAskMessages("friendster.com", LIFE, FACTS, [], "q");
    expect(msgs[0].content).toContain("friendster.com");
    expect(msgs[0].content).toContain("Total captures: 4");
  });
});

// ---------------------------------------------------------------------------
// parseSummon / parseReply / sanitizeWord (4.3, 4.4)
// ---------------------------------------------------------------------------

describe("parseSummon", () => {
  it("parses a good summon payload", () => {
    const s = parseSummon(
      JSON.stringify({
        opening: "I was Orkut…",
        causeOfDeath: "I think they stopped coming…",
        epitaph: "R.I.P.",
        word: "  gone! ",
      }),
    );
    expect(s.opening).toBe("I was Orkut…");
    expect(s.causeOfDeath).toBe("I think they stopped coming…");
    expect(s.epitaph).toBe("R.I.P.");
    expect(s.word).toBe("GONE");
  });

  it("parses JSON wrapped in markdown fences", () => {
    const s = parseSummon('```json\n{"opening":"o","causeOfDeath":"c","epitaph":"e","word":"2014"}\n```');
    expect(s.opening).toBe("o");
    expect(s.word).toBe("2014");
  });

  it("falls back deterministically on malformed JSON", () => {
    const s1 = parseSummon("not json at all");
    const s2 = parseSummon("not json at all");
    expect(s1).toEqual(s2);
    expect(s1.word).toBe("GONE");
    expect(s1.causeOfDeath).toContain("archive is silent");
    expect(s1.epitaph).toBe("Gone, but not forgotten.");
  });

  it("fills missing fields with fallbacks", () => {
    const s = parseSummon('{"opening":""}');
    expect(s.opening).toContain("dust and echoes");
    expect(s.word).toBe("GONE");
  });
});

describe("parseReply", () => {
  it("parses a good reply", () => {
    const r = parseReply('{"reply":"Yes… once.","word":"yes"}');
    expect(r.reply).toBe("Yes… once.");
    expect(r.word).toBe("YES");
  });

  it("falls back on malformed JSON with the exact veil line", () => {
    const r = parseReply("}}garbage");
    expect(r.reply).toBe("The veil is thin tonight… ask again.");
    expect(sanitizeWord(r.word)).toBe(r.word);
  });

  it("falls back on empty reply", () => {
    const r = parseReply('{"reply":"","word":"LOST"}');
    expect(r.reply).toBe("The veil is thin tonight… ask again.");
  });
});

describe("sanitizeWord", () => {
  it.each([
    ["yes", "YES"],
    ["  gone! ", "GONE"],
    ["maybe?", "MAYBE"],
    ["2009", "2009"],
    ["LONELY-ghost", "LONELYGH"],
    ["hello world!!", "HELLOWOR"],
    ["", "GONE"],
    ["—…", "GONE"],
    [42, "GONE"],
    [null, "GONE"],
  ])("sanitizeWord(%p) -> %s", (input, expected) => {
    expect(sanitizeWord(input)).toBe(expected);
  });

  it("keeps at most 8 characters", () => {
    expect(sanitizeWord("ABCDEFGHIJ123")).toHaveLength(8);
    expect(sanitizeWord("ABCDEFGHIJ123")).toBe("ABCDEFGH");
  });
});

// ---------------------------------------------------------------------------
// fast-check properties (4.6)
// ---------------------------------------------------------------------------

describe("properties", () => {
  it("Property 5: sanitizeWord always returns 1..8 chars of [A-Z0-9] or the GONE fallback", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 60 }), (s) => {
        const w = sanitizeWord(s);
        expect(w.length).toBeGreaterThanOrEqual(1);
        expect(w.length).toBeLessThanOrEqual(8);
        expect(w).toMatch(/^[A-Z0-9]+$/);
      }),
    );
  });

  it("sanitizeWord is idempotent and preserves A-Z0-9 words", () => {
    fc.assert(
      fc.property(
        fc.option(fc.stringMatching(/^[A-Z0-9]{1,8}$/), { nil: undefined }),
        (w) => {
          if (w === undefined) return; // covered elsewhere
          const once = sanitizeWord(w);
          expect(sanitizeWord(once)).toBe(once);
          expect(once).toBe(w);
        },
      ),
    );
  });

  it("Property 6: parseReply and parseSummon never throw for any string", () => {
    fc.assert(
      fc.property(
        fc.string({ maxLength: 200, unit: "grapheme" }),
        (s) => {
          const r = parseReply(s);
          const sum = parseSummon(s);
          expect(typeof r.reply).toBe("string");
          expect(typeof r.word).toBe("string");
          expect(typeof sum.opening).toBe("string");
          expect(typeof sum.word).toBe("string");
          expect(sum.word).toMatch(/^[A-Z0-9]{1,8}$/);
        },
      ),
    );
  });

  it("parseReply returns valid JSON-shaped output for random JSON objects", () => {
    fc.assert(
      fc.property(
        fc.record({
          reply: fc.option(fc.string({ maxLength: 100 }), { nil: null }),
          word: fc.option(fc.string({ maxLength: 20 }), { nil: null }),
        }),
        (o) => {
          const r = parseReply(JSON.stringify(o));
          expect(r.reply.length).toBeGreaterThan(0);
          expect(r.word).toMatch(/^[A-Z0-9]{1,8}$/);
        },
      ),
    );
  });

  it("Property 7: extractPageFacts never throws and caps always hold", () => {
    fc.assert(
      fc.property(
        fc.option(fc.string({ minLength: 0, maxLength: 5000 }), { nil: undefined }),
        fc.webUrl(),
        (maybeHtml, url) => {
          const html =
            maybeHtml ??
            `<html><head><title>${url}</title></head><body><h1>${url}</h1></body></html>`;
          const f = extractPageFacts(html);
          expect(f.title.length).toBeLessThanOrEqual(120);
          expect(f.description.length).toBeLessThanOrEqual(300);
          expect(f.headings.length).toBeLessThanOrEqual(8);
          expect(f.text.length).toBeLessThanOrEqual(3000);
        },
      ),
    );
  });

  it("extractPageFacts output contains no tags, scripts or comments", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            fc.constant("<script>bad()</script>"),
            fc.constant("<!-- comment -->"),
            fc.constant("<style>a{}</style>"),
            fc.string({ maxLength: 20 }),
            fc.constant("<h1>x</h1>"),
            fc.constant("<p>y</p>"),
          ),
          { minLength: 0, maxLength: 30 },
        ),
        (parts) => {
          const f = extractPageFacts(parts.join(""));
          const all = [f.title, f.description, ...f.headings, f.text].join("\u0000");
          expect(all).not.toContain("<script");
          expect(all).not.toContain("<!--");
          expect(all).not.toContain("<style");
        },
      ),
    );
  });

  it("buildAskMessages always keeps at most 8 history turns and ends with a user message", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            role: fc.constantFrom("user" as const, "ghost" as const),
            content: fc.string({ maxLength: 40 }),
          }),
          { maxLength: 40 },
        ),
        fc.string({ minLength: 1, maxLength: 100 }),
        (history, question) => {
          const msgs = buildAskMessages("site.com", LIFE, FACTS, history, question);
          expect(msgs.length).toBeLessThanOrEqual(10);
          expect(msgs[0].role).toBe("system");
          expect(msgs[msgs.length - 1].role).toBe("user");
          expect(msgs[msgs.length - 1].content).toContain(question);
        },
      ),
    );
  });
});
