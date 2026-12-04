# Séance — talk to dead websites

**Live:** https://seance-rho.vercel.app/ · **Video:** _add YouTube link_ · **Category:** Resurrection

Type the address of a website that died. Séance reads its remains from the Internet Archive
and brings it back: its **heartbeat** (captures per year, flatlining when it died), its
**homepage rising through the fog**, and its **ghost**, who answers your questions in
character from real archived facts while a planchette spells the answer. Every séance ends
with a shareable **death certificate**.

## How I used Kiro

- **Spec-driven development.** The whole MVP was specced first in
  `.kiro/specs/seance-mvp/`: requirements in EARS form, a design with formal
  pre/postconditions, and seven tasks (three `[KIRO]` core modules, the rest `[DEV]`).
  Kiro implemented the spec inside the agent; I approved each phase.
- **Steering.** Five docs in `.kiro/steering/` (`product.md`, `persona.md`, `tech.md`,
  `design.md`, `interfaces.md`) constrained every Kiro action. `interfaces.md` is the
  fixed contract between Kiro-built modules and my UI: exact TypeScript signatures for
  `lib/wayback`, `lib/heartbeat` and `lib/ghost` that neither side was allowed to change.
- **MCP.** The `fetch` MCP server let Kiro call the live Wayback availability and CDX
  APIs and learn their real response shapes before writing the parsers, instead of
  guessing from docs.
- **Property-based testing.** Every module ships fast-check properties (idempotent URL
  normalising, sorted unique 14-digit CDX timestamps, contiguous bounded lifespans,
  path bounds, parse-never-throws). Two real bugs the properties caught:
  `computeLifespan` produced empty years when `nowYear < firstYear`, and
  `normalizeSite` was not idempotent for whitespace before `?` or a trailing slash.
- **Agent hooks.** Two hooks in `.kiro/hooks/`: run `npm test` when a file under
  `lib/` is saved, and refresh this section when the spec `tasks.md` changes.
- **Spec edits from live data.** When the live Wayback data contradicted the spec, I
  edited the spec rather than the code: a still-alive site became a notice on the
  séance instead of a hard block (Requirement 2.2).
- **Credit strategy.** With 50 free credits, Kiro built the spec and the three core
  modules (96 unit + property tests, all passing). The pages, components, animations
  and API routes were written outside the agent — disclosed here, not hidden.

## Architecture

- Next.js App Router + TypeScript strict + Tailwind CSS v4; `motion` for UI animation
  and one hand-written WebGL fog shader on a `<canvas>`.
- Pure modules (`lib/wayback`, `lib/heartbeat`, `lib/ghost`): no fetch, no Next.js
  imports, fully unit- and property-tested. `lib/server/` wraps them with 12s Wayback
  timeouts, an HTML cap and a per-IP rate limit; `lib/ai/` wraps the OpenAI-compatible
  chat API (swap-ready for Bedrock).
- Stateful only in the browser: chat history lives in the séance page, no database.
- API routes: `POST /api/summon`, `POST /api/ask`, `GET /api/pulse`.

## Run locally

```bash
cp .env.example .env.local   # set OPENAI_API_KEY, OPENAI_MODEL, and optionally OPENAI_BASE_URL
npm install
npm run dev
```

`OPENAI_BASE_URL` defaults to `https://api.openai.com/v1` and also works with
Gemini's OpenAI-compatible endpoint.

## Data

Internet Archive Wayback Machine public APIs. Archived pages are shown read-only in a
sandboxed frame. Séance is not affiliated with the Internet Archive.

## License

MIT
