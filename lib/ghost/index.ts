// lib/ghost — page fact extraction, prompt building and reply parsing.
// Pure functions only: no fetch, no Next.js imports. Signatures fixed by
// .kiro/steering/interfaces.md. Behaviour per .kiro/steering/persona.md.
import type { Lifespan } from "../heartbeat";

export type PageFacts = {
  title: string;
  description: string;
  headings: string[];
  text: string;
};
export type ChatTurn = { role: "user" | "ghost"; content: string };
export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export type Summon = { opening: string; causeOfDeath: string; epitaph: string; word: string };
export type GhostReply = { reply: string; word: string };

// ---------------------------------------------------------------------------
// Entity decoding
// ---------------------------------------------------------------------------

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  hellip: "\u2026",
  mdash: "\u2014",
  ndash: "\u2013",
  rsquo: "\u2019",
  lsquo: "\u2018",
  ldquo: "\u201c",
  rdquo: "\u201d",
  copy: "\u00a9",
  reg: "\u00ae",
  trade: "\u2122",
  deg: "\u00b0",
  middot: "\u00b7",
  bull: "\u2022",
  laquo: "\u00ab",
  raquo: "\u00bb",
  eacute: "\u00e9",
  egrave: "\u00e8",
  agrave: "\u00e0",
  ccedil: "\u00e7",
  uuml: "\u00fc",
  ouml: "\u00f6",
  auml: "\u00e4",
  szlig: "\u00df",
  euro: "\u20ac",
  pound: "\u00a3",
  yen: "\u00a5",
  cent: "\u00a2",
  sect: "\u00a7",
  para: "\u00b6",
  dagger: "\u2020",
  times: "\u00d7",
  divide: "\u00f7",
  frac12: "\u00bd",
};

function decodeEntities(s: string): string {
  return s.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g, (m, body: string) => {
    if (body.startsWith("#x") || body.startsWith("#X")) {
      const cp = Number.parseInt(body.slice(2), 16);
      return Number.isNaN(cp) || cp < 1 || cp > 0x10ffff ? m : String.fromCodePoint(cp);
    }
    if (body.startsWith("#")) {
      const cp = Number.parseInt(body.slice(1), 10);
      return Number.isNaN(cp) || cp < 1 || cp > 0x10ffff ? m : String.fromCodePoint(cp);
    }
    const named = NAMED_ENTITIES[body.toLowerCase()];
    return named ?? m;
  });
}

function clamp(s: string, max: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return t.slice(0, max - 1).replace(/\s+\S*$/, "").trimEnd() + "\u2026";
}

// ---------------------------------------------------------------------------
// extractPageFacts
// ---------------------------------------------------------------------------

/**
 * Extract display facts from archived HTML using string/regex parsing only.
 * Strips scripts, styles, comments (including the Wayback toolbar markup),
 * decodes basic entities and caps lengths: title <= 120, description <= 300,
 * at most 8 headings, text <= 3000 chars. Never throws.
 */
export function extractPageFacts(html: string): PageFacts {
  const empty: PageFacts = { title: "", description: "", headings: [], text: "" };
  try {
    if (typeof html !== "string" || html.length === 0) return empty;
    let h = html;

    // Scripts and styles first (case-insensitive, spanning newlines).
    h = h.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, " ");
    h = h.replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, " ");
    h = h.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript\s*>/gi, " ");
    // Comments: kills the Wayback toolbar markup hidden in comments.
    h = h.replace(/<!--[\s\S]*?-->/g, " ");

    // Title.
    const titleMatch = /<title[^>]*>([\s\S]*?)<\/title\s*>/i.exec(h);
    const title = titleMatch ? clamp(decodeEntities(titleMatch[1]), 120) : "";

    // Meta description.
    let description = "";
    const metaRe = /<meta\b[^>]*>/gi;
    let mm: RegExpExecArray | null;
    while ((mm = metaRe.exec(h)) !== null) {
      const tag = mm[0];
      const name = /\bname\s*=\s*("description"|'description'|description)/i.test(tag);
      const content = /\bcontent\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(tag);
      if (name && content) {
        description = clamp(decodeEntities(content[2] ?? content[3] ?? content[4] ?? ""), 300);
        break;
      }
    }

    // Headings h1..h3, max 8, non-empty.
    const headings: string[] = [];
    const headRe = /<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]\s*>/gi;
    let hm: RegExpExecArray | null;
    while ((hm = headRe.exec(h)) !== null && headings.length < 8) {
      const text = clamp(decodeEntities(hm[1].replace(/<[^>]+>/g, " ")), 120);
      if (text) headings.push(text);
    }

    // Body text: drop the head, then all tags.
    const bodyStart = /<body\b[^>]*>/i.exec(h);
    let body = bodyStart ? h.slice(bodyStart.index + bodyStart[0].length) : h;
    const bodyEnd = /<\/body\s*>/i.exec(body);
    if (bodyEnd) body = body.slice(0, bodyEnd.index);
    const text = clamp(decodeEntities(body.replace(/<[^>]+>/g, " ")), 3000);

    return { title, description, headings, text };
  } catch {
    return empty;
  }
}

// ---------------------------------------------------------------------------
// Prompt building
// ---------------------------------------------------------------------------

function factsBlock(facts: PageFacts): string {
  const lines: string[] = [];
  lines.push(`Archived title: ${facts.title || "(none)"}`);
  lines.push(`Archived description: ${facts.description || "(none)"}`);
  lines.push(`Archived headings: ${facts.headings.length ? facts.headings.join(" | ") : "(none)"}`);
  lines.push(`Archived page text (fragments): ${facts.text || "(none)"}`);
  return lines.join("\n");
}

function lifeBlock(life: Lifespan): string {
  const years = life.years
    .map((y) => `${y.year}:${y.months}/12`)
    .join(", ");
  return [
    `First seen: ${life.firstSeen}`,
    `Last seen: ${life.lastSeen}`,
    `Age: ${life.ageYears} years`,
    `Status: ${life.status}${life.diedYear !== null ? ` (died ${life.diedYear})` : ""}`,
    `Total captures: ${life.totalCaptures}`,
    `Peak year: ${life.peakYear}`,
    `Months with captures per year: ${years}`,
  ].join("\n");
}

const PERSONA_RULES = `You are the ghost of a dead website, speaking in first person as the site itself.
Rules:
- Always in character. Never mention AI, models, prompts or "as a language model".
- Eerie, wistful, a little funny. Short: 2 to 4 sentences per answer, max ~70 words.
- Speak from real facts only: first seen date, last seen date, snapshot counts per year,
  the archived title, description, headings and page text given below. Quote at most one
  short phrase from the old page.
- When the archive doesn't say: "The archive is silent on that\u2026 I remember only fragments."
- Cause of death is a short, evocative guess clearly framed as the ghost's feeling
  ("I think they stopped coming\u2026"), never a stated fact.
- Every reply also gives ONE planchette word: uppercase letters/digits only, max 8
  characters. Prefer YES/NO for yes/no questions.
- Refuse anything harmful, personal data about real people, or off-topic requests in
  character: "The veil does not open for that."
- Respectful about real companies and people: no insults, no made-up scandals.`;

/**
 * Build the chat messages for the opening summon.
 * System message = persona rules + the site's lifespan facts and page facts.
 * Asks for strict JSON {"opening","causeOfDeath","epitaph","word"}.
 */
export function buildSummonMessages(
  site: string,
  life: Lifespan,
  facts: PageFacts,
): ChatMessage[] {
  const system =
    `${PERSONA_RULES}\n\n` +
    `THE REMAINS OF ${site}\n\n${lifeBlock(life)}\n\n${factsBlock(facts)}\n\n` +
    `Use only these facts. Do not invent history, people or events.`;
  const user =
    `The s\u00e9ance begins. Speak your opening as the spirit of ${site}: who you were, ` +
    `when you went dark, and your cause of death as a feeling. Give your epitaph and one ` +
    `planchette word (YES/NO/MAYBE/GONE/LONELY or a year like 2009; prefer GONE or your ` +
    `death year).\n\n` +
    `Respond with strict JSON only, no markdown fences: ` +
    `{"opening": string, "causeOfDeath": string, "epitaph": string, "word": string}`;
  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

/**
 * Build the chat messages for a follow-up question. Only the last 8 turns of
 * history are kept. Asks for strict JSON {"reply","word"}.
 */
export function buildAskMessages(
  site: string,
  life: Lifespan,
  facts: PageFacts,
  history: ChatTurn[],
  question: string,
): ChatMessage[] {
  const system =
    `${PERSONA_RULES}\n\n` +
    `THE REMAINS OF ${site}\n\n${lifeBlock(life)}\n\n${factsBlock(facts)}\n\n` +
    `Use only these facts. Do not invent history, people or events.`;
  const trimmed = history
    .filter((t) => t && (t.role === "user" || t.role === "ghost") && typeof t.content === "string")
    .slice(-8);
  const messages: ChatMessage[] = [{ role: "system", content: system }];
  for (const turn of trimmed) {
    messages.push({ role: turn.role === "user" ? "user" : "assistant", content: turn.content });
  }
  messages.push({
    role: "user",
    content:
      `${question}\n\n` +
      `Answer in 2 to 4 sentences (max ~70 words), then give one planchette word: ` +
      `uppercase letters/digits only, max 8 characters; prefer YES/NO for yes/no questions.\n\n` +
      `Respond with strict JSON only, no markdown fences: {"reply": string, "word": string}`,
  });
  return messages;
}

// ---------------------------------------------------------------------------
// Reply parsing
// ---------------------------------------------------------------------------

function asString(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function stripFences(raw: string): string {
  const t = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(t);
  return fenced ? fenced[1] : t;
}

function findJson(raw: string): unknown {
  const t = stripFences(raw);
  try {
    return JSON.parse(t);
  } catch {
    // Fall back to the first {...} or [...] blob in the text.
    const m = /[{[][\s\S]*[}\]]/.exec(t);
    if (m) {
      try {
        return JSON.parse(m[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

const FALLBACK_REPLY = "The veil is thin tonight\u2026 ask again.";

/** Parse the summon JSON with safe fallbacks; never throws. */
export function parseSummon(json: string): Summon {
  try {
    const data = findJson(json);
    const obj = (data && typeof data === "object" ? data : null) as Record<string, unknown> | null;
    if (!obj) {
      return {
        opening:
          "I am dust and echoes now\u2026 the archive holds only fragments of what I was. " +
          "I am the site itself, long gone, and tonight you have called me back.",
        causeOfDeath: "The archive is silent on that\u2026 I remember only fragments.",
        epitaph: "Gone, but not forgotten.",
        word: "GONE",
      };
    }
    return {
      opening: clamp(asString(obj.opening), 500) ||
        "I am dust and echoes now\u2026 the archive holds only fragments of what I was.",
      causeOfDeath: clamp(asString(obj.causeOfDeath), 300) ||
        "The archive is silent on that\u2026 I remember only fragments.",
      epitaph: clamp(asString(obj.epitaph), 200) || "Gone, but not forgotten.",
      word: sanitizeWord(obj.word),
    };
  } catch {
    return {
      opening:
        "I am dust and echoes now\u2026 the archive holds only fragments of what I was.",
      causeOfDeath: "The archive is silent on that\u2026 I remember only fragments.",
      epitaph: "Gone, but not forgotten.",
      word: "GONE",
    };
  }
}

/** Parse a follow-up reply with a safe fallback; never throws. */
export function parseReply(json: string): GhostReply {
  try {
    const data = findJson(json);
    const obj = (data && typeof data === "object" ? data : null) as Record<string, unknown> | null;
    if (!obj) return { reply: FALLBACK_REPLY, word: "MAYBE" };
    return {
      reply: clamp(asString(obj.reply), 500) || FALLBACK_REPLY,
      word: sanitizeWord(obj.word),
    };
  } catch {
    return { reply: FALLBACK_REPLY, word: "MAYBE" };
  }
}

// ---------------------------------------------------------------------------
// Planchette word
// ---------------------------------------------------------------------------

/**
 * Reduce a word to the board's alphabet: uppercase A-Z and 0-9, max 8
 * characters. Falls back to "GONE" when nothing survives.
 */
export function sanitizeWord(w: unknown): string {
  if (typeof w !== "string") return "GONE";
  const cleaned = w.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  return cleaned.length > 0 ? cleaned : "GONE";
}
