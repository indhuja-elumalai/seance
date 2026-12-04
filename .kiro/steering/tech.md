---
inclusion: always
---

# Tech stack and constraints

- **App:** Next.js (latest stable, App Router), TypeScript strict, Tailwind CSS v4.
- **Animation:** `motion` (Framer Motion) for UI motion; one small WebGL fog shader on a
  `<canvas>` (no three.js). Respect `prefers-reduced-motion` everywhere.
- **Data:** Internet Archive Wayback APIs (free, no key), called only from server routes:
  - Availability: `https://archive.org/wayback/available?url=<site>&timestamp=<ts>`
  - CDX: `https://web.archive.org/cdx/search/cdx?url=<site>&output=json&fl=timestamp&filter=statuscode:200&collapse=timestamp:6`
    (one capture per month -> "months alive per year")
  - Raw archived HTML: `https://web.archive.org/web/<ts>id_/<site>`
  - Frame view: `https://web.archive.org/web/<ts>if_/<site>`
  - 12 second timeout on every archive call; friendly error if the archive is slow.
- **AI:** OpenAI chat completions, model from `OPENAI_MODEL`, JSON responses.
  Wrapped in `lib/ai/` so it can be swapped for Amazon Bedrock.
- **No database.** Stateless API routes. Simple in-memory rate limit per IP.
- **Validation:** zod on every API input. Question length max 300 chars.
- **Tests:** Vitest + fast-check (property-based tests) for the pure modules.
- **Hosting:** Vercel free tier.

## Folder layout
```
app/              pages + API routes (/api/summon, /api/ask)
components/       UI (Fog, Cursor, Board, Heartbeat, Certificate, ...)
lib/wayback/      [Kiro] URL normalising, Wayback URL builders, response parsers
lib/heartbeat/    [Kiro] lifespan stats + heartbeat SVG path
lib/ghost/        [Kiro] page fact extraction, prompts, reply parsing
lib/ai/           provider wrapper
```
