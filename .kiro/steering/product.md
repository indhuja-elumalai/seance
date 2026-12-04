---
inclusion: always
---

# Product: Séance — talk to dead websites

Kiroween 2026 category: **Resurrection** (bring dead technology back to life).

The user types the address of a website that died (orkut.com, geocities.com, vine.co,
friendster.com). Séance reads its remains from the Internet Archive and brings it back:

1. **The heartbeat**: snapshots per year from the Wayback CDX API, drawn as a heart-monitor
   line that beats while the site was alive and flatlines when it died.
2. **The site rises**: the real archived homepage fades up through the fog in a ghostly frame.
3. **The ghost speaks**: an AI "spirit of the site" opens with who it was and when it went
   dark, then answers questions in character, grounded ONLY in real archived facts.
   A planchette on a Ouija board spells one word per answer (YES, NO, GONE, 2014…).
4. **The death certificate**: born, last seen, age, cause of death, last words (final
   archived title). Shareable as an image.

If a site was never archived: "This spirit cannot be reached."
If a site is still alive: "This one still breathes. Try a site that has passed on."

## Scope tonight (finish by ~10 PM IST, Dec 4 2026)
In: landing scroll story, summon flow, heartbeat, site rises (iframe + fallback card),
ghost chat with planchette, death certificate (download PNG), 6 suggested famous dead sites.
Out: accounts, database, saving séances, sound (unless time is left), mobile app.

## Rules
- No database. Everything is stateless; chat history lives in the browser.
- Every fact the ghost states must come from the Wayback data or archived page text.
  If unknown, the ghost says the archive is silent on it.
- Archived pages are shown in a sandboxed iframe (no scripts) via the Wayback `if_` URL.
