# Paste into Kiro

In Kiro chat choose **Spec** and paste everything below the dashed line.

-----------------------------------------------------------------------------

Create a spec named `seance-mvp` for Séance, a web app that lets people talk to dead
websites. Follow ALL steering docs strictly (product.md, persona.md, tech.md, design.md,
interfaces.md). Deadline: a deployed demo in about 4 hours, so keep it minimal.

## Requirements (EARS format)
1. Summon: when the user submits a site address, the system normalises it, fetches Wayback
   CDX captures and the closest snapshot, extracts page facts, computes the lifespan, and
   returns an opening speech from the ghost, cause of death, epitaph and one planchette word.
2. Not archived -> "This spirit cannot be reached." Still alive -> "This one still breathes."
   Archive slow (>12s) -> "The spirits are slow tonight. Try again."
3. Heartbeat: show captures per year as an EKG line that flatlines after the site died, with
   first seen, last seen, age and peak year.
4. The site rises: show the archived homepage in a sandboxed iframe (Wayback if_ URL) with a
   ghostly treatment; if it fails to load in 8s, show a ghost card with title, description, headings.
5. Ask: the user asks questions; the ghost answers in character from facts only (persona.md);
   the planchette spells the one-word answer on a Ouija board.
6. Death certificate: name, born, last seen, age, cause of death, last words (archived title),
   captures; downloadable as PNG.
7. Landing page: scroll story with counters, suggested dead sites (orkut.com, geocities.com,
   vine.co, friendster.com, del.icio.us, plus.google.com), and the summon input.
8. Abuse safety: zod validation, question max 300 chars, in-memory rate limit per IP.
9. Accessibility: keyboard usable, reduced-motion respected, AA contrast.

## Design
Keep the 3 pure modules exactly as interfaces.md defines. Include unit tests AND fast-check
property-based tests for each.

## Tasks
Write tasks.md with exactly 7 tasks. [KIRO] tasks are implemented by Kiro. [DEV] tasks are
implemented by the developer outside the agent to save credits; still list their sub-steps.

1. [DEV] Project setup: Next.js, Tailwind v4, motion, Vitest, fast-check, zod; dark shell.
2. [KIRO] `lib/wayback` per interfaces.md with unit + property-based tests.
3. [KIRO] `lib/heartbeat` per interfaces.md with unit + property-based tests.
4. [KIRO] `lib/ghost` per interfaces.md with unit + property-based tests.
5. [DEV] API routes `/api/summon` and `/api/ask`, `lib/ai`, rate limit, timeouts.
6. [DEV] UI: landing scroll story, fog shader, cursor, candles, board + planchette,
   heartbeat, site rises, chat, death certificate.
7. [DEV] README "How I used Kiro", deploy to Vercel, live smoke test with 3 dead sites.
