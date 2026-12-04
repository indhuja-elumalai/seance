# Design Document: Séance MVP — talk to dead websites

## Overview

Séance is a Next.js (App Router, TypeScript strict, Tailwind v4) web app for Kiroween 2026
(category: Resurrection). The user types the address of a dead website; the app reads its
remains from the Internet Archive Wayback Machine public APIs and stages a four-act séance:
the site's **heartbeat** (captures per year drawn as an EKG line that flatlines at death),
the **site rising** (the real archived homepage in a sandboxed frame), the **ghost speaking**
(an AI spirit grounded only in archived facts, with a Ouija planchette spelling one word
per answer), and a shareable **death certificate**. Everything is stateless: no database,
in-memory rate limiting, chat history lives in the browser. Deadline: a deployed demo on
Vercel by ~10 PM IST, Dec 4 2026, so the design is deliberately minimal.

The architecture splits into three pure, Kiro-built modules (`lib/wayback`,
`lib/heartbeat`, `lib/ghost` — fixed signatures in `.kiro/steering/interfaces.md`, never
changed here) and a developer-built shell (pages, components, API routes, `lib/ai`,
`lib/server`). The split is fixed by `interfaces.md`; the pure modules take strings in and
return data out, so they are fully covered by Vitest unit tests and fast-check
property-based tests.

## Architecture

Two Next.js API routes (server-only, timeout-guarded Wayback calls) mediate between the
client and the outside world. The client keeps all séance state in memory (React state +
the browser session), including chat history, which is resent with each `/api/ask` call.

```mermaid
graph TD
    subgraph Client["Browser (stateless client)"]
        UI["Landing + Séance page<br/>components/"]
        HIST["Chat history + séance data<br/>(React state)"]
    end
    subgraph Server["Next.js server (stateless)"]
        SUM["POST /api/summon"]
        ASK["POST /api/ask"]
        PULSE["GET /api/pulse?site="]
        ARCH["lib/server/archive.ts<br/>12s timeout fetch"]
        AI["lib/ai/openai.ts<br/>chatJSON"]
        RL["lib/server/guard.ts<br/>in-memory rate limit"]
    end
    subgraph Kiro["Pure modules (Kiro-built)"]
        WB["lib/wayback"]
        HB["lib/heartbeat"]
        GH["lib/ghost"]
    end
    subgraph External
        WBAPI["Wayback CDX / Availability / id_ / if_ APIs"]
        OAI["OpenAI chat completions"]
    end

    UI -->|site address| SUM
    UI -->|question + history| ASK
    UI -->|live check| PULSE
    SUM --> RL
    ASK --> RL
    SUM --> WB --> ARCH
    SUM --> HB
    SUM --> GH
    SUM --> AI
    ASK --> GH
    ASK --> AI
    ARCH --> WBAPI
    AI --> OAI
    SUM -->|summon result| HIST
    ASK -->|ghost reply| HIST
    UI -->|iframe: if_ URL| WBAPI
```

### Summon flow (main workflow)

```mermaid
sequenceDiagram
    participant U as User
    participant C as Client (app/s/[site])
    participant S as POST /api/summon
    participant W as lib/wayback + lib/server
    participant H as lib/heartbeat
    participant G as lib/ghost
    participant A as lib/ai

    U->>C: types "orkut.com", submits
    C->>S: { site } (zod, rate limited)
    S->>W: normalizeSite(site)
    S->>W: getJSON(cdxUrl(site)) — 12s timeout
    W-->>S: CDX JSON
    S->>W: parseCdx(json) → timestamps[]
    S->>H: computeLifespan(timestamps, nowYear)
    alt no timestamps
        S-->>C: 404 "This spirit cannot be reached."
    else status = alive
        S-->>C: 422 "This one still breathes."
    else archive slow (timeout)
        S-->>C: 504 "The spirits are slow tonight. Try again."
    end
    S->>W: getHTML(rawSnapshotUrl(site, goldenTs)) + last snapshot
    S->>G: extractPageFacts(html) → PageFacts
    S->>G: buildSummonMessages(site, life, facts)
    S->>A: chatJSON(messages)
    S->>G: parseSummon(raw) → Summon
    S-->>C: SummonResult (lifespan, facts, golden snapshot, summon)
    C->>C: draws heartbeat, rises site (iframe if_ URL), ghost speaks
```

### Ask flow

```mermaid
sequenceDiagram
    participant C as Client (Chat)
    participant S as POST /api/ask
    participant G as lib/ghost
    participant A as lib/ai

    C->>S: { site, facts, lifespan, history, question } (zod, ≤300 chars, rate limited)
    S->>G: buildAskMessages(site, life, facts, history, question)
    S->>A: chatJSON(messages)
    S->>G: parseReply(raw) → GhostReply
    alt AI fails / bad JSON
        S-->>C: fallback "The veil is thin tonight… ask again." + word GONE
    end
    S-->>C: { reply, word }
    C->>C: ghost text renders; planchette spells word on the board
```

## Components and Interfaces

### Pure module 1: `lib/wayback/index.ts` (Kiro)

**Purpose**: URL normalisation, Wayback URL builders, response parsers. No fetch, no
Next.js imports. Signatures are fixed by `interfaces.md`.

```typescript
export function normalizeSite(input: string): string;
export function cdxUrl(site: string): string;
export function availabilityUrl(site: string, timestamp?: string): string;
export function rawSnapshotUrl(site: string, timestamp: string): string;
export function frameSnapshotUrl(site: string, timestamp: string): string;
export function parseCdx(json: unknown): string[];
export function parseAvailability(json: unknown): { timestamp: string; url: string } | null;
export function tsToISODate(ts: string): string;
```

**Responsibilities**:
- `normalizeSite`: trim, strip protocol/`www.`/query/hash/trailing slash, lowercase host,
  keep path. `"https://www.Orkut.com/" → "orkut.com"`. Throw `Error("INVALID_URL")` when no
  valid host (must contain at least one dot and a non-empty TLD label, no spaces).
- `cdxUrl`: the exact CDX query from `tech.md` with the site URL-encoded
  (`encodeURIComponent`), `filter=statuscode:200`, `collapse=timestamp:6`.
- `parseCdx`: accept `[["timestamp"],["19990125123045"],…]`, skip the header row, keep only
  rows whose single element is a 14-digit timestamp, dedupe, sort ascending. `[]` for
  anything malformed (not an array, non-string cells, non-14-digit).
- `parseAvailability`: read
  `json.archived_snapshots.closest` when `available === true` and both `timestamp` and
  `url` are strings; otherwise `null`.
- `tsToISODate`: first 8 digits of a valid 14-digit timestamp to `YYYY-MM-DD`; returns
  `""` for invalid input (never throws).

### Pure module 2: `lib/heartbeat/index.ts` (Kiro)

**Purpose**: lifespan statistics from timestamps and the EKG SVG path. Types `YearBeat`,
`Lifespan` exactly as `interfaces.md` (not repeated signature changes).

```typescript
export type YearBeat = { year: number; months: number };
export type Lifespan = {
  firstSeen: string; lastSeen: string;
  years: YearBeat[]; totalCaptures: number; peakYear: number;
  status: "alive" | "fading" | "dead";
  diedYear: number | null; ageYears: number;
};
export function computeLifespan(timestamps: string[], nowYear: number): Lifespan | null;
export function heartbeatPath(years: YearBeat[], width: number, height: number): string;
```

**Responsibilities**:
- `computeLifespan`: filter to valid 14-digit timestamps; `null` when none remain.
  `months` = distinct `YYYYMM` prefixes per year, clamped 0..12. `years` covers every year
  `firstYear..nowYear` inclusive, zero-filled, ascending. `totalCaptures` = count of valid
  timestamps (before monthly collapse — the input array). `peakYear` = year with the most
  months (ties → earliest). Status: `dead` when zero captures in the last 2 full years
  (years strictly before `nowYear`); else `fading` when the last full year has ≤ 2 months;
  else `alive`. `diedYear` = `lastCaptureYear + 1` when dead, else `null`. `ageYears` =
  `lastSeenYear - firstSeenYear`. `firstSeen`/`lastSeen` are `YYYY-MM-DD` via the first/last
  timestamp.
- `heartbeatPath`: baseline `y = height * 0.6`; each year occupies `width / years.length`
  horizontally; a year with `months > 0` gets an EKG-style spike (small dip, sharp peak,
  dip, return) with peak amplitude proportional to `months / 12`, capped inside
  `0 ≤ y ≤ height`; a year with `months === 0` stays flat. Output is a single
  `"M x,y L x2,y2 …"` path string.

### Pure module 3: `lib/ghost/index.ts` (Kiro)

**Purpose**: page fact extraction from raw HTML (regex, no DOM), prompt construction and
safe JSON reply parsing. Types `PageFacts`, `ChatTurn`, `ChatMessage`, `Summon`,
`GhostReply` and all function signatures fixed by `interfaces.md`.

```typescript
export function extractPageFacts(html: string): PageFacts;
export function buildSummonMessages(site: string, life: Lifespan, facts: PageFacts): ChatMessage[];
export function buildAskMessages(site: string, life: Lifespan, facts: PageFacts, history: ChatTurn[], question: string): ChatMessage[];
export function parseSummon(json: string): Summon;
export function parseReply(json: string): GhostReply;
export function sanitizeWord(w: unknown): string;
```

**Responsibilities**:
- `extractPageFacts`: strip `<script>…</script>`, `<style>…</style>`, HTML comments
  (Wayback toolbar lives in comments), tags; decode basic entities (`&amp; &lt; &gt;
  &quot; &#39; &nbsp;`); collapse whitespace. `title` from `<title>`, ≤ 120 chars;
  `description` from `<meta name="description">`, ≤ 300 chars; `headings` from `<h1>–<h3>`
  (first 8); `text` ≤ 3000 chars. Never throws, even on empty/garbage input.
- `buildSummonMessages`: system message = the persona rules from `.kiro/steering/persona.md`
  (in-character, 2–4 sentences, ≤ ~70 words, facts only, cause of death as a feeling,
  one planchette word) + the site's lifespan numbers and page facts; instructs the model to
  answer with JSON `{"opening","causeOfDeath","epitaph","word"}` and nothing else.
- `buildAskMessages`: same grounding, plus only the **last 8** turns of history, plus the
  question; asks for JSON `{"reply","word"}`.
- `parseSummon` / `parseReply`: `JSON.parse` inside try/catch; coerce expected fields to
  trimmed strings with safe fallbacks (summon: generic opening naming the site and
  `lastSeen`; reply: `"The veil is thin tonight… ask again."`). `word` always goes through
  `sanitizeWord`.
- `sanitizeWord`: `String(w).toUpperCase()`, strip everything outside `[A-Z0-9]`, truncate
  to 8, fallback `"GONE"` when empty.

### Server wrapper: `lib/server/archive.ts` (developer)

12-second `AbortController` timeout on every Wayback call; throws `ArchiveTimeout`;
caps raw HTML reads at ~600 KB. `lib/server/guard.ts` holds the in-memory per-IP rate
limit (fixed window) and the JSON error responses.

### Provider wrapper: `lib/ai/openai.ts` (developer)

`chatJSON(messages: ChatMessage[]): Promise<string>` with `response_format:
{"type":"json_object"}`, model from `OPENAI_MODEL`, 20s abort, swap-friendly for Bedrock.

### API routes (developer)

- `POST /api/summon` — zod `{site: string(3..200)}`; normalise, CDX, lifespan, golden-age
  snapshot + last snapshot HTML, extract facts, AI summon, in-memory 30-min cache keyed by
  site. Error envelope `{error, code}` with the exact friendly strings from the
  requirements.
- `POST /api/ask` — zod `{site, facts, lifespan, history, question ≤ 300}`; builds
  messages, AI, parseReply, fallback on failure.
- `GET /api/pulse?site=` — availability check for the "still breathes" test on the client.

### UI components (developer, `components/`)

Fog (WebGL shader canvas, no three.js), Cursor (planchette pointer + trail), Candles,
Board + planchette spelling, Heartbeat (draws `heartbeatPath` left-to-right), SiteRises
(sandboxed iframe with 8s load watchdog → ghost card fallback), Chat, Certificate
(html-to-image PNG download), SummonForm, LivePulse, Motion helpers. All animation
respects `prefers-reduced-motion`; palette and type per `.kiro/steering/design.md`.

## Data Models

### Wayback CDX response (external)

```json
[["timestamp"],["20040115093122"],["20040203181200"]]
```
Parsed by `parseCdx` into `string[]` of 14-digit timestamps, sorted, unique.

### Lifespan (computed, `lib/heartbeat`)

```typescript
interface Lifespan {
  firstSeen: string;        // "YYYY-MM-DD"
  lastSeen: string;         // "YYYY-MM-DD"
  years: YearBeat[];        // contiguous firstYear..nowYear, zero-filled
  totalCaptures: number;
  peakYear: number;
  status: "alive" | "fading" | "dead";
  diedYear: number | null;  // last capture year + 1, when dead
  ageYears: number;
}
```
**Validation rules**: `months ∈ 0..12`; years ascending and contiguous; `status` and
`diedYear` follow the exact thresholds in `interfaces.md`.

### SummonResult (API contract, `/api/summon` → client)

```typescript
interface SummonResult {
  site: string;
  lifespan: Lifespan;
  goldenYear: number;
  timestamps: string[];
  golden: { timestamp: string; facts: PageFacts };
  last: { timestamp: string; title: string };
  facts: PageFacts;          // golden + last combined; resent by the client on /api/ask
  summon: { opening: string; causeOfDeath: string; epitaph: string; word: string };
}
```
**Validation rules**: produced server-side; `site` is already normalised; `summon.word`
always passes `sanitizeWord` (1–8 chars of `[A-Z0-9]`).

### AskRequest / GhostReply

```typescript
interface AskRequest {
  site: string;             // normalised
  facts: PageFacts;         // from the summon result, kept client-side
  lifespan: Lifespan;
  history: ChatTurn[];      // capped to last 8 in buildAskMessages
  question: string;         // 1..300 chars (zod)
}
type GhostReply = { reply: string; word: string };
```

## Key Functions with Formal Specifications (Low-Level)

Notation: TypeScript (explicit in steering: TypeScript strict, Next.js).

### `normalizeSite(input: string): string`

**Preconditions**: `input` is a string (possibly empty, any junk).
**Postconditions**: result contains no protocol, no `www.`, no query/hash, no trailing
slash; host part is lowercase; path (if any) is preserved; or `Error("INVALID_URL")`
thrown. Idempotent: `normalizeSite(normalizeSite(x)) === normalizeSite(x)` for all `x`
where it does not throw.

```typescript
function normalizeSite(input: string): string {
  let s = input.trim();
  s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");      // protocol
  s = s.split(/[/?#]/, 1)[0] === s ? s : s.replace(/[?#].*$/, "");
  s = s.replace(/\/+$/, "");                          // trailing slashes
  const q = s.indexOf("?");
  if (q >= 0) s = s.slice(0, q);
  s = s.replace(/^www\./i, "");                        // leading www.
  const host = s.split("/")[0].toLowerCase();
  if (!/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(host)) throw new Error("INVALID_URL");
  // keep original case of any path
  return host + s.slice(host.length ? s.indexOf("/") : 0);
}
```

### `parseCdx(json: unknown): string[]`

**Preconditions**: `json` is anything (parsed JSON value).
**Postconditions**: every element matches `/^\d{14}$/`; strictly ascending; unique;
invalid rows skipped; never throws; non-array or malformed → `[]`.

```typescript
function parseCdx(json: unknown): string[] {
  if (!Array.isArray(json)) return [];
  const ts = new Set<string>();
  for (const row of json) {
    const cell = Array.isArray(row) ? row[0] : row;
    if (typeof cell === "string" && /^\d{14}$/.test(cell)) ts.add(cell);
  }
  return [...ts].sort();
}
```

### `computeLifespan(timestamps: string[], nowYear: number): Lifespan | null`

**Preconditions**: `timestamps` may contain invalid strings; `nowYear` is a 4-digit year.
**Postconditions**: `null` iff no valid 14-digit timestamps. Otherwise every year
`firstYear..nowYear` appears exactly once in ascending order; `months(y) ∈ 0..12` (distinct
`YYYYMM` prefixes); status thresholds exactly as specified; path data derived from it stays
in bounds.

```typescript
function computeLifespan(timestamps: string[], nowYear: number): Lifespan | null {
  const valid = timestamps.filter((t) => /^\d{14}$/.test(t)).sort();
  if (valid.length === 0) return null;
  const firstYear = Number(valid[0].slice(0, 4));
  const lastTs = valid[valid.length - 1];
  const monthsByYear = new Map<number, Set<string>>();
  let peakYear = firstYear, peakMonths = -1;
  for (const t of valid) {
    const y = Number(t.slice(0, 4));
    if (!monthsByYear.has(y)) monthsByYear.set(y, new Set());
    monthsByYear.get(y)!.add(t.slice(0, 6));
  }
  const years: YearBeat[] = [];
  for (let y = firstYear; y <= nowYear; y++) {
    const months = monthsByYear.get(y)?.size ?? 0;
    years.push({ year: y, months });
    if (months > peakMonths) { peakMonths = months; peakYear = y; }
  }
  // status: dead = no captures in the last 2 FULL years (years < nowYear)
  const lastCapYear = Number(lastTs.slice(0, 4));
  const fullYears = years.filter((y) => y.year < nowYear);
  const last2 = fullYears.slice(-2);
  const dead = last2.every((y) => y.months === 0);
  const lastFullYear = fullYears[fullYears.length - 1];
  const fading = !dead && (lastFullYear?.months ?? 12) <= 2 && lastCapYear < nowYear
    ? true : !dead && (lastFullYear?.months ?? 12) <= 2;
  return {
    firstSeen: tsToISO(valid[0]), lastSeen: tsToISO(lastTs),
    years, totalCaptures: valid.length, peakYear,
    status: dead ? "dead" : fading ? "fading" : "alive",
    diedYear: dead ? lastCapYear + 1 : null,
    ageYears: Number(lastTs.slice(0, 4)) - firstYear,
  };
}
```

### `heartbeatPath(years: YearBeat[], width: number, height: number): string`

**Preconditions**: `years` is the array produced by `computeLifespan` (or any
`YearBeat[]`); `width > 0`, `height > 0`.
**Postconditions**: a valid SVG path starting `M`; every coordinate satisfies
`0 ≤ x ≤ width` and `0 ≤ y ≤ height`; baseline at `height * 0.6`; spike amplitude ∝
`months/12`; `months === 0` years are flat.

```typescript
function heartbeatPath(years: YearBeat[], width: number, height: number): string {
  const base = height * 0.6;
  const step = years.length ? width / years.length : width;
  const top = height * 0.08;                 // keep a margin
  const maxAmp = base - top;                  // peak reaches up
  let d = `M 0,${base.toFixed(1)}`;
  years.forEach((y, i) => {
    const x = i * step;
    if (y.months === 0) { d += ` L ${(x + step).toFixed(1)},${base.toFixed(1)}`; return; }
    const amp = maxAmp * (y.months / 12);
    d += ` L ${(x + step * 0.25).toFixed(1)},${(base + amp * 0.15).toFixed(1)}`   // small dip
       + ` L ${(x + step * 0.45).toFixed(1)},${(base - amp).toFixed(1)}`          // R-peak
       + ` L ${(x + step * 0.60).toFixed(1)},${(base + amp * 0.25).toFixed(1)}`   // S-dip
       + ` L ${(x + step * 0.85).toFixed(1)},${base.toFixed(1)}`                 // return
       + ` L ${(x + step).toFixed(1)},${base.toFixed(1)}`;
  });
  return d;
}
```
(The `months > 0` S-dip below baseline must stay `≤ height`; clamp `base + amp * 0.25` to
`height` when `base > height * 0.75` — final implementation clamps all y to
`[0, height]`.)

### `extractPageFacts(html: string): PageFacts`

**Preconditions**: `html` is any string (possibly empty, possibly truncated markup).
**Postconditions**: never throws; `title.length ≤ 120`, `description.length ≤ 300`,
`headings.length ≤ 8`, `text.length ≤ 3000`; no `<` tags or Wayback toolbar comments
survive in outputs.

```typescript
function extractPageFacts(html: string): PageFacts {
  let h = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");            // kills the Wayback toolbar
  const title = decodeEntities(match(h, /<title[^>]*>([\s\S]*?)<\/title>/i)).trim().slice(0, 120);
  const description = decodeEntities(match(h, /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i)).trim().slice(0, 300);
  const headings = [...h.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)]
    .map((m) => decodeEntities(stripTags(m[1])).trim())
    .filter(Boolean).slice(0, 8);
  const text = decodeEntities(stripTags(h)).replace(/\s+/g, " ").trim().slice(0, 3000);
  return { title, description, headings, text };
}
```

### `sanitizeWord(w: unknown): string`

**Preconditions**: `w` is anything.
**Postconditions**: result matches `/^[A-Z0-9]{1,8}$/`, or `"GONE"` when the cleaned
string is empty.

```typescript
function sanitizeWord(w: unknown): string {
  const s = String(w ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  return s || "GONE";
}
```

### `parseReply(json: string): GhostReply`

**Preconditions**: `json` is any string.
**Postconditions**: never throws; on any failure returns
`{ reply: "The veil is thin tonight… ask again.", word: "GONE" }`; `word` always passes
`sanitizeWord`.

```typescript
function parseReply(json: string): GhostReply {
  try {
    const o = JSON.parse(json) as { reply?: unknown; word?: unknown };
    const reply = typeof o.reply === "string" ? o.reply.trim() : "";
    if (reply) return { reply, word: sanitizeWord(o.word) };
  } catch { /* fall through */ }
  return { reply: "The veil is thin tonight… ask again.", word: "GONE" };
}
```
`parseSummon` follows the same pattern with four fields and a generic fallback opening
built from `site` and `lastSeen` where those are available (fallback is produced by the
route when JSON is empty: a deterministic line naming the site and its dates).

## Correctness Properties

Fast-check properties, run by `vitest run`:

### Property 1: normalizeSite is idempotent

For any string where it doesn't throw, `f(f(x)) = f(x)`; and the output never contains
`://`, `?`, `#`, a leading `www.`, or a trailing `/`.

**Validates: Requirements 1.1, 2.5**

### Property 2: parseCdx output is sorted, unique and 14 digits

For any `unknown` JSON value, the output is sorted ascending, unique, and every
element is 14 digits; a non-array yields `[]`.

**Validates: Requirements 1.2**

### Property 3: computeLifespan years are contiguous and status thresholds hold

For any list of 14-digit timestamps, `years` is ascending and contiguous
`firstYear..nowYear`, `months ∈ 0..12`, `peakYear` is one of the years, and when there
are no timestamps in the last two full years the status is `"dead"` and
`diedYear = lastCaptureYear + 1`.

**Validates: Requirements 1.2, 2.1, 2.2**

### Property 4: heartbeatPath coordinates stay in bounds

For any `YearBeat[]` (months 0..12) and positive width/height, every parsed
coordinate satisfies `0 ≤ x ≤ width`, `0 ≤ y ≤ height`, and the path starts at
`y = height * 0.6`; years with 0 months are flat.

**Validates: Requirements 3.1, 3.3**

### Property 5: sanitizeWord returns only A-Z0-9, 1 to 8 chars

For any unknown input, the result matches `/^[A-Z0-9]{1,8}$/` or equals `"GONE"`.

**Validates: Requirements 1.4, 5.3**

### Property 6: parseReply and parseSummon never throw

For any string (including arbitrary Unicode), neither throws; the reply is a
non-empty string; the word passes `sanitizeWord`; the fallback text appears on
malformed JSON.

**Validates: Requirements 2.4, 5.5**

### Property 7: extractPageFacts never throws and caps hold

For any string, never throws; `title ≤ 120`, `description ≤ 300`, `headings ≤ 8`,
`text ≤ 3000`; no tags or Wayback toolbar comments survive in the output.

**Validates: Requirements 1.3, 1.5**

## Error Handling

| Scenario | Condition | Response | Recovery |
|---|---|---|---|
| Invalid address | no valid host after normalising | 400 `INVALID_URL`, "That doesn't look like a website address." | user retypes |
| Never archived | CDX returns no timestamps | 404 `UNREACHABLE`, "This spirit cannot be reached." | suggest a famous dead site |
| Still alive | availability shows a recent snapshot / status `alive` | notice shown in the séance header; séance continues | user picks a dead site |
| Archive slow | any Wayback call exceeds 12s | 504 `SLOW`, "The spirits are slow tonight. Try again." | retry button |
| AI failure | OpenAI error, timeout, or malformed JSON | `parseSummon("{}")`/`parseReply` fallback text; séance continues | ghost still appears with deterministic opening |
| Snapshot HTML fails | `getHTML` returns `""` | SiteRises shows ghost card (title/description/headings) after 8s | iframe retried once |
| Rate limited | > 8 summons/min or > 15 asks/min per IP | 429 `RATE`, "Too many séances at once. Breathe, then try again in a minute." | wait |
| Question too long | > 300 chars | 400 zod error | client truncates input at 300 |

## Testing Strategy

- **Unit tests (Vitest)**: every exported function, happy path + edge cases (empty
  strings, malformed JSON, single timestamp, all-dead years, Wayback toolbar HTML,
  entity decoding, `www.`-stripping with paths).
- **Property-based (fast-check)**: the seven properties above; generous arbitrary inputs
  (unicode strings, junk JSON, mixed timestamps).
- **Integration (manual, final task)**: deployed smoke test with three suggested dead
  sites (orkut.com, vine.co, friendster.com): full summon → heartbeat → rise → 3
  questions → certificate PNG download.
- **Accessibility checks**: keyboard-only walk of summon → chat → download; reduce-motion
  media query verified in devtools.

## Performance Considerations

- Wayback calls are the bottleneck (up to 3 per summon, 12s timeout each); golden + last
  snapshots fetched in parallel; 30-minute in-memory cache per site (fine on a single
  Vercel instance for a demo).
- Raw HTML capped at 600 KB before parsing; `extractPageFacts` runs on ≤ 3000-char output.
- Heartbeat and fog render on the client; the EKG path is computed once per summon.
- `prefers-reduced-motion` removes fog drift, trail and reveal animations.

## Security Considerations

- Sandboxed iframe only (`sandbox` attribute, no scripts) for archived pages; Wayback
  `if_` URL is built server-side from a normalised host, never from raw user input.
- zod on every API input; question capped at 300 chars; site string capped at 200 chars.
- In-memory per-IP fixed-window rate limit on both routes.
- No secrets in client bundles: `OPENAI_API_KEY`/`OPENAI_MODEL` are server env only
  (`lib/ai` is `server-only`).
- Ghost refuses harmful/personal-data/off-topic requests in character ("The veil does not
  open for that."), reinforced in the system prompt.

## Dependencies

- `next` (App Router), `react` 19, TypeScript strict, Tailwind CSS v4, `motion`.
- `zod`, `fast-check`, `vitest`, `html-to-image` (certificate PNG), `@fontsource/cormorant-garamond`.
- Internet Archive Wayback public APIs (no key), OpenAI chat completions (env-configured
  model). No database.
