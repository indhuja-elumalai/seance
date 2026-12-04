# Requirements Document

## Introduction

Séance is a web app where the user enters the address of a dead website and the app
stages a séance using real Internet Archive Wayback data: the site's heartbeat
(captures per year), its archived homepage rising in a ghostly frame, a ghost that
answers questions in character from archived facts only, and a shareable death
certificate. The MVP must be deployed on Vercel by ~10 PM IST, Dec 4 2026. No
database, no accounts; state lives in the browser. This document derives the
requirements from the product brief (`.kiro/steering/product.md`) in EARS style.

## Requirements

### 1. Summon flow

**Requirement 1.1: Address normalisation.**
The system shall normalise the submitted site address by trimming, stripping protocol,
`www.`, query, hash and trailing slash, and lowercasing the host, and shall reject
submission when no valid host remains.

**Requirement 1.2: Lifespan computation.**
When the user submits a valid site address, the system shall fetch Wayback CDX captures
(status 200, one per month), compute first seen, last seen, per-year month counts, peak
year, status and age, and use them for the heartbeat and the ghost.

**Requirement 1.3: Snapshot selection and fact extraction.**
When the CDX returns captures, the system shall fetch the golden-age snapshot (busiest
year) and the last snapshot as raw archived HTML, extract title, description, headings
and text from them, and combine them into the facts the ghost speaks from.

**Requirement 1.4: Opening speech.**
When the facts are extracted, the system shall request a JSON summon from the AI
containing an opening speech, a cause of death framed as the ghost's feeling, an
epitaph and one planchette word, and shall return them with the lifespan, timestamps
and snapshot info to the client.

**Requirement 1.5: Ghost grounding.**
The system shall ground every ghost statement exclusively in Wayback timestamps and
the extracted page facts, and the ghost shall state that the archive is silent when a
fact is unknown.

### 2. Failure and edge responses

**Requirement 2.1: Never archived.**
When the CDX query returns no captures, the system shall respond with the message
"This spirit cannot be reached."

**Requirement 2.2: Still alive.**
When the site's computed status is alive, the system shall show the notice
"This one still breathes." alongside the séance instead of blocking it, because the
archive keeps visiting many dead domains (redirect and placeholder pages).

**Requirement 2.3: Archive slow.**
When any Wayback call exceeds 12 seconds, the system shall respond with the message
"The spirits are slow tonight. Try again."

**Requirement 2.4: AI failure fallback.**
When the AI call fails or returns malformed JSON, the system shall still return a
séance with a deterministic fallback opening, cause, epitaph and word GONE.

**Requirement 2.5: Invalid address.**
When the submitted address has no valid host, the system shall respond with a
friendly invalid-address error and not call any external API.

### 3. Heartbeat

**Requirement 3.1: EKG rendering.**
The system shall render captures per year as an EKG-style line that draws itself left
to right, with spike amplitude proportional to months captured per year and a flat
line for years with no captures.

**Requirement 3.2: Vital statistics.**
The system shall display first seen date, last seen date, age in years, peak year and
total captures next to the heartbeat.

**Requirement 3.3: Path bounds.**
The heartbeat SVG path shall stay within the drawing bounds and begin at the baseline
for any input years array.

### 4. The site rises

**Requirement 4.1: Ghostly frame.**
The system shall show the archived golden-age homepage in a sandboxed iframe (Wayback
`if_` URL, no scripts) with a desaturated, ghostly treatment.

**Requirement 4.2: Ghost card fallback.**
When the iframe fails to load within 8 seconds, the system shall show a ghost card
with the archived title, description and headings.

### 5. Ask flow

**Requirement 5.1: Question validation.**
The system shall validate that a question is between 1 and 300 characters before
submitting it to `/api/ask`.

**Requirement 5.2: In-character reply.**
When the user asks a question, the ghost shall answer in 2 to 4 sentences, at most
about 70 words, in character per the persona rules, from facts only, and refuse
harmful, personal-data or off-topic requests with "The veil does not open for that."

**Requirement 5.3: Planchette word.**
Every ghost reply shall carry exactly one planchette word of 1 to 8 uppercase
alphanumeric characters, preferring YES or NO for yes/no questions, and the client
shall animate the planchette to spell it on the Ouija board.

**Requirement 5.4: History.**
The system shall send only the last 8 chat turns with each ask request, and shall
never persist history server-side.

**Requirement 5.5: Reply fallback.**
When the AI fails during an ask, the system shall return the reply "The veil is thin
tonight… ask again." with word GONE, and the client shall keep the séance usable.

### 6. Death certificate

**Requirement 6.1: Certificate contents.**
The system shall display a death certificate with the site name, born (first seen),
last seen, age, cause of death, last words (final archived title) and total captures.

**Requirement 6.2: PNG download.**
The system shall let the user download the certificate as a PNG image.

### 7. Landing page

**Requirement 7.1: Scroll story.**
The landing page shall present a scroll story with sections that reveal on scroll and
counters that count up, plus the summon input.

**Requirement 7.2: Suggested dead sites.**
The landing page shall offer six suggested dead sites: orkut.com, geocities.com,
vine.co, friendster.com, del.icio.us, plus.google.com, each summonable in one action.

### 8. Abuse safety

**Requirement 8.1: Input validation.**
The system shall validate every API input with zod, capping the question at 300
characters and the site address at 200 characters.

**Requirement 8.2: Rate limiting.**
The system shall rate limit API calls per IP in memory, limiting summons and asks per
minute, and shall return a friendly rate-limit message with status 429.

### 9. Accessibility and motion

**Requirement 9.1: Keyboard usable.**
The system shall let the user complete a full séance (summon, ask, download
certificate) using only the keyboard, with visible focus rings.

**Requirement 9.2: Reduced motion.**
When the user prefers reduced motion, the system shall disable fog motion, the cursor
trail and reveal animations, and show content instantly.

**Requirement 9.3: Contrast.**
The system shall meet WCAG AA contrast for all body text.

## Constraints

- Fixed module signatures in `.kiro/steering/interfaces.md` must not be renamed or
  changed.
- The three Kiro-built modules (`lib/wayback`, `lib/heartbeat`, `lib/ghost`) are pure
  functions with Vitest unit tests AND fast-check property-based tests.
- No database; stateless routes; chat history lives in the browser only.
- Archived pages are shown read-only in a sandboxed iframe via the Wayback `if_` URL.
- Deployed on Vercel free tier by the deadline.

## Glossary

- **Wayback Machine**: the Internet Archive's public web archive and its APIs (CDX,
  availability, raw `id_` snapshots, framed `if_` snapshots).
- **Golden-age snapshot**: the archived capture from the site's busiest year, chosen so
  the ghost speaks from the site at its height rather than a parking page.
- **Lifespan**: the computed set of vital statistics (first seen, last seen, per-year
  month counts, peak year, status, age) derived from CDX timestamps.
- **Planchette word**: the single uppercase alphanumeric word (max 8 chars) the Ouija
  planchette spells after each ghost reply.
- **Ghost card**: the fallback card shown when the archived homepage fails to load in
  the iframe, listing the archived title, description and headings.
