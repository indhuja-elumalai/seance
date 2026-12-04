# Implementation Plan: Séance MVP

## Overview

Seven tasks build the Séance MVP: setup, three Kiro-built pure modules with unit and
property-based tests, server wiring, the UI, and deploy. [KIRO] tasks are implemented
inside the agent; [DEV] tasks are implemented by the developer outside the agent to
save credits, with sub-steps listed here. The three Kiro module tasks depend only on
Task 1 (a folder to live in); Tasks 5 and 6 depend on the modules; Task 7 depends on
everything.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "3.1", "3.2", "3.3", "3.4", "4.1", "4.2", "4.3", "4.4", "4.5", "4.6"] },
    { "id": 2, "tasks": ["5.1", "5.2", "5.3"] },
    { "id": 3, "tasks": ["5.4", "5.5", "5.6"] },
    { "id": 4, "tasks": ["6.1", "6.2"] },
    { "id": 5, "tasks": ["6.3", "6.4", "6.5"] },
    { "id": 6, "tasks": ["6.6", "6.7", "6.8", "6.9"] },
    { "id": 7, "tasks": ["6.10"] },
    { "id": 8, "tasks": ["7.1", "7.2"] },
    { "id": 9, "tasks": ["7.3", "7.4"] }
  ]
}
```

```mermaid
graph TD
    T1["Task 1 [DEV] Project setup"] --> T2["Task 2 [KIRO] lib/wayback"]
    T1 --> T3["Task 3 [KIRO] lib/heartbeat"]
    T1 --> T4["Task 4 [KIRO] lib/ghost"]
    T2 --> T5["Task 5 [DEV] API routes, AI, rate limit"]
    T3 --> T5
    T4 --> T5
    T5 --> T6["Task 6 [DEV] UI"]
    T2 --> T6
    T3 --> T6
    T6 --> T7["Task 7 [DEV] README, deploy, smoke test"]
    T5 --> T7
```

## Tasks

## [DEV] Task 1: Project setup and dark shell

Set up the Next.js App Router project with the full stack so the Kiro modules have a
home.

- [x] 1.1 Scaffold Next.js (App Router) with TypeScript strict, Tailwind CSS v4,
  `motion`, `zod`, `html-to-image`, `@fontsource/cormorant-garamond`.
- [x] 1.2 Add Vitest + fast-check with `vitest.config.ts` and `npm run test`
  (`vitest run`).
- [x] 1.3 Create the folder layout from `tech.md`: `app/`, `components/`, `lib/wayback/`,
  `lib/heartbeat/`, `lib/ghost/`, `lib/ai/`, `lib/server/`.
- [x] 1.4 Dark shell: `app/layout.tsx` with palette tokens from `design.md`
  (background `#07060b`, surfaces `#100e18`, lines `#2a2540`, amber `#f4b860`,
  cyan `#9fe8ff`, bone `#ece6da`, muted `#9a93a8`), serif display font, tabular
  numbers, visible focus rings.
- [x] 1.5 `.env.example` with `OPENAI_API_KEY`, `OPENAI_MODEL`; `.env.local` gitignored.

**Acceptance**: `npm run build` passes; the app renders a dark page; `npm run test`
runs with zero tests, zero failures.

## [KIRO] Task 2: `lib/wayback` module with unit and property tests

Implement `lib/wayback/index.ts` exactly per `.kiro/steering/interfaces.md` (signatures
unchanged), plus `lib/wayback/index.test.ts`.

- [x] 2.1 `normalizeSite`: trim, strip protocol, `www.`, query, hash, trailing slash;
  lowercase host, keep path; throw `Error("INVALID_URL")` when no valid host.
- [x] 2.2 URL builders: `cdxUrl` (exact CDX query from `tech.md`, site
  URL-encoded), `availabilityUrl`, `rawSnapshotUrl` (`.../web/<ts>id_/<site>`),
  `frameSnapshotUrl` (`.../web/<ts>if_/<site>`).
- [x] 2.3 `parseCdx`: header/invalid row skipping, 14-digit filter, dedupe, sort;
  `[]` for malformed.
- [x] 2.4 `parseAvailability` and `tsToISODate` with the specified fallbacks.
- [x] 2.5 Unit tests: happy paths, junk inputs, paths with `www.`, query/hash
  stripping.
- [x] 2.6 fast-check properties: idempotency of `normalizeSite`; `parseCdx` output
  always sorted, unique, 14 digits (design Properties 1 and 2).

**Acceptance**: all unit + property tests pass; no signature deviations from
`interfaces.md`.

## [KIRO] Task 3: `lib/heartbeat` module with unit and property tests

Implement `lib/heartbeat/index.ts` per `interfaces.md`, plus its test file.

- [x] 3.1 `computeLifespan`: valid-timestamp filter, per-year distinct `YYYYMM`
  counts (0..12), zero-filled contiguous `years` through `nowYear`, `totalCaptures`,
  `peakYear` (ties → earliest), status thresholds (dead: no captures in the last 2
  full years; fading: last full year ≤ 2 months; else alive), `diedYear`,
  `ageYears`, ISO first/last seen.
- [x] 3.2 `heartbeatPath`: baseline at `height*0.6`, EKG spike with amplitude ∝
  `months/12`, flat for 0 months, all coordinates within bounds.
- [x] 3.3 Unit tests: empty input → `null`, single capture, all-dead tail years,
  fading edge case (2 vs 3 months), 12-month peak.
- [x] 3.4 fast-check properties: years contiguous and ascending; months 0..12; path
  coordinates in bounds and baseline start (design Properties 3 and 4).

**Acceptance**: all unit + property tests pass; statuses match the thresholds exactly.

## [KIRO] Task 4: `lib/ghost` module with unit and property tests

Implement `lib/ghost/index.ts` per `interfaces.md`, plus its test file.

- [x] 4.1 `extractPageFacts`: strip scripts/styles/comments (Wayback toolbar),
  tags, decode basic entities; title ≤ 120, description ≤ 300, ≤ 8 headings, text
  ≤ 3000; never throws.
- [x] 4.2 `buildSummonMessages` and `buildAskMessages` (last 8 turns only): system
  message = persona rules + lifespan facts + page facts; request strict JSON
  `{"opening","causeOfDeath","epitaph","word"}` / `{"reply","word"}`.
- [x] 4.3 `parseSummon`, `parseReply` with safe fallbacks (reply: "The veil is thin
  tonight… ask again."; summon: deterministic site/dates line).
- [x] 4.4 `sanitizeWord`: uppercase A-Z0-9 only, max 8 chars, fallback "GONE".
- [x] 4.5 Unit tests: entity decoding, toolbar stripping, length caps, malformed
  JSON, yes/no word preference in prompts.
- [x] 4.6 fast-check properties: `sanitizeWord` always 1–8 chars of A-Z0-9 or GONE;
  `parseReply`/`parseSummon` never throw on any string; `extractPageFacts` never
  throws and caps hold (design Properties 5, 6, 7).

**Acceptance**: all unit + property tests pass; ghost facts limited to the supplied
inputs.

## [DEV] Task 5: API routes, AI wrapper, rate limit, timeouts

Wire the modules into server routes and the AI provider.

- [x] 5.1 `lib/ai/openai.ts`: `chatJSON(messages)` with JSON response format, model
  from `OPENAI_MODEL`, 20s abort, swap-ready for Bedrock.
- [x] 5.2 `lib/server/archive.ts`: 12s AbortController timeout on every Wayback
  call, `ArchiveTimeout`, ~600 KB HTML cap, friendly UA string.
- [x] 5.3 `lib/server/guard.ts`: in-memory per-IP fixed-window rate limit + JSON
  error envelope.
- [x] 5.4 `POST /api/summon`: zod `{site 3..200}`, normalise, CDX, lifespan,
  golden-age + last snapshot fetch (parallel), fact extraction, AI summon,
  fallback opening on AI failure, 30-min cache; exact error strings
  ("This spirit cannot be reached.", "This one still breathes…" per edited
  Requirement 2.2 the séance continues with a notice, "The spirits are slow
  tonight. Try again.").
- [x] 5.5 `POST /api/ask`: zod `{site, facts, lifespan, history, question ≤ 300}`,
  build messages, AI, `parseReply` fallback on failure.
- [x] 5.6 `GET /api/pulse?site=` availability probe.

**Acceptance**: curl against the dev server returns a summon for `vine.co` with the
friendly errors for a live site, an unknown site and a timeout.

## [DEV] Task 6: UI — landing, séance, and all effects

Build the client the modules and routes feed.

- [x] 6.1 Landing page (`app/page.tsx`): scroll story with reveal-on-scroll,
  count-up counters, animated scroll arrow, board parallax, summon input, six
  suggested dead sites (orkut.com, geocities.com, vine.co, friendster.com,
  del.icio.us, plus.google.com).
- [x] 6.2 Séance page (`app/s/[site]/page.tsx`): orchestrates heartbeat → site
  rises → chat → certificate from the summon result.
- [x] 6.3 `Fog`: WebGL noise shader canvas (no three.js), parts around cursor;
  static under reduced motion.
- [x] 6.4 `Cursor`: planchette cursor + light trail, grows over interactive
  elements, hidden on touch.
- [x] 6.5 `Candles`: flicker, brighten near cursor.
- [x] 6.6 `Heartbeat`: draws `heartbeatPath` left-to-right; vital stats (first seen,
  last seen, age, peak year, captures) with tabular numbers.
- [x] 6.7 `SiteRises`: sandboxed iframe of the `if_` URL, desaturated ghostly
  treatment; 8s watchdog → ghost card (title, description, headings).
- [x] 6.8 `Board` + `Chat`: Ouija board, letters glow on hover, planchette glides
  to spell the reply word; ghost chat with 2–4 sentence replies.
- [x] 6.9 `Certificate`: name, born, last seen, age, cause of death, last words,
  captures; PNG download via `html-to-image`.
- [x] 6.10 Accessibility pass: keyboard-only flow, focus rings, reduced-motion
  variants, AA contrast.

**Acceptance**: a full séance for `vine.co` works end-to-end in the browser;
certificate PNG downloads; keyboard-only run succeeds; reduced motion disables
fog, trail and reveals.

## [DEV] Task 7: README, deploy, live smoke test

- [x] 7.1 README "How I used Kiro" section (spec-driven development, steering,
  MCP fetch for Wayback response shapes, property-based testing, agent hooks,
  credit strategy).
- [ ] 7.2 Deploy to Vercel free tier with env vars set.
- [ ] 7.3 Live smoke test with 3 dead sites (orkut.com, vine.co, friendster.com):
  summon, heartbeat, site rises, 3 questions each, certificate download.
- [x] 7.4 Add live URL to the README (placeholder `https://YOUR-LIVE-URL` until 7.2 lands).

**Acceptance**: the deployed URL performs the full flow for all three smoke-test
sites; README documents Kiro usage honestly.

## Notes

- Signatures in `lib/wayback`, `lib/heartbeat` and `lib/ghost` are fixed by
  `.kiro/steering/interfaces.md`; never rename or change them.
- The three modules are pure: no fetch, no Next.js imports; unit tests AND fast-check
  property tests are part of each module's definition of done.
- Run tests with `npm run test` (vitest run, never watch mode) before marking a
  module task complete.
- Friendly error strings are contractual: "This spirit cannot be reached.",
  "This one still breathes. Try a site that has passed on.", "The spirits are slow
  tonight. Try again.", "The veil is thin tonight… ask again.", "The veil does not
  open for that."
- Deadline ~10 PM IST, Dec 4 2026: cut scope in Task 6 (sound, extra polish) rather
  than the three module tests.
