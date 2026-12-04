---
inclusion: always
---

# Fixed interfaces (do not rename or change signatures)

Pages, components and API routes are written against these exact exports. Kiro implements
the three modules below: **pure functions only** (no fetch, no Next.js imports), strict
TypeScript, Vitest unit tests AND fast-check property-based tests.

## 1. `lib/wayback/index.ts`
```ts
export function normalizeSite(input: string): string;
// trims, strips protocol, "www.", query, hash and trailing slash; lowercases host;
// keeps path. "https://www.Orkut.com/" -> "orkut.com". Throws Error("INVALID_URL") if no valid host.
export function cdxUrl(site: string): string;            // see tech.md CDX URL, site URL-encoded
export function availabilityUrl(site: string, timestamp?: string): string;
export function rawSnapshotUrl(site: string, timestamp: string): string;   // .../web/<ts>id_/<site>
export function frameSnapshotUrl(site: string, timestamp: string): string; // .../web/<ts>if_/<site>
export function parseCdx(json: unknown): string[];
// CDX JSON is [["timestamp"],["19990125..."],...]; return sorted unique 14-digit timestamps,
// skip header/invalid rows; [] for anything malformed.
export function parseAvailability(json: unknown): { timestamp: string; url: string } | null;
// from {archived_snapshots:{closest:{available:true,timestamp,url}}}; null otherwise
export function tsToISODate(ts: string): string;         // "20090415123000" -> "2009-04-15"
```
PBT: normalizeSite is idempotent; parseCdx output is always sorted, unique, 14 digits.

## 2. `lib/heartbeat/index.ts`
```ts
export type YearBeat = { year: number; months: number };   // months with >=1 capture (0..12)
export type Lifespan = {
  firstSeen: string; lastSeen: string;                      // ISO dates
  years: YearBeat[];                                        // every year firstYear..nowYear, zeros filled
  totalCaptures: number; peakYear: number;
  status: "alive" | "fading" | "dead";
  // dead: no captures in the last 2 full years; fading: last year has <= 2 months; else alive
  diedYear: number | null;                                  // year after last capture when dead
  ageYears: number;                                         // lastSeen year - firstSeen year
};
export function computeLifespan(timestamps: string[], nowYear: number): Lifespan | null; // null if empty
export function heartbeatPath(years: YearBeat[], width: number, height: number): string;
// SVG path "M..": flat baseline at height*0.6; for each year a heartbeat spike whose
// amplitude is proportional to months/12; flat segment when months = 0. Stays within bounds.
```
PBT: years are contiguous and ascending; months always 0..12; path coordinates stay in bounds.

## 3. `lib/ghost/index.ts`
```ts
export type PageFacts = { title: string; description: string; headings: string[]; text: string };
export function extractPageFacts(html: string): PageFacts;
// no DOM: regex/string parsing; strip scripts/styles/tags/Wayback toolbar comments;
// decode basic entities; title <= 120 chars, description <= 300, max 8 headings, text <= 3000 chars.

export type ChatTurn = { role: "user" | "ghost"; content: string };
export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export function buildSummonMessages(site: string, life: Lifespan, facts: PageFacts): ChatMessage[];
// system = persona.md rules + the facts; asks for JSON {"opening": "...", "causeOfDeath": "...", "epitaph": "...", "word": "..."}
export function buildAskMessages(site: string, life: Lifespan, facts: PageFacts, history: ChatTurn[], question: string): ChatMessage[];
// keeps only the last 8 turns; asks for JSON {"reply": "...", "word": "..."}
export type Summon = { opening: string; causeOfDeath: string; epitaph: string; word: string };
export type GhostReply = { reply: string; word: string };
export function parseSummon(json: string): Summon;       // safe fallbacks if JSON is bad
export function parseReply(json: string): GhostReply;    // safe fallback reply "The veil is thin tonight… ask again."
export function sanitizeWord(w: unknown): string;        // uppercase A-Z0-9 only, max 8 chars, fallback "GONE"
```
PBT: sanitizeWord always returns 1..8 chars of [A-Z0-9]; parseReply never throws for any string.

## Who builds what
- Kiro: the 3 modules above with tests.
- Developer: pages, components, animations, `/api/summon`, `/api/ask`, `lib/ai`, deploy.
