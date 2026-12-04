# Séance — talk to dead websites

**Live:** _add Vercel URL_ · **Video:** _add YouTube link_ · **Category:** Resurrection

Type the address of a website that died. Séance reads its remains from the Internet Archive
and brings it back: its **heartbeat** (captures per year, flatlining when it died), its
**homepage rising through the fog**, and its **ghost**, who answers your questions in
character from real archived facts while a planchette spells the answer. Every séance ends
with a shareable **death certificate**.

## How I used Kiro
_(kept up to date by an agent hook)_

- **Spec-driven development:** `.kiro/specs/seance-mvp/` (requirements in EARS, design, tasks).
- **Steering:** `.kiro/steering/` — `product.md`, `persona.md` (the ghost's voice),
  `tech.md`, `design.md`, `interfaces.md` (fixed contracts between Kiro-built modules and the UI).
- **MCP:** the `fetch` server let Kiro call the live Wayback APIs to learn their real response
  shapes before writing the parsers.
- **Property-based testing:** fast-check properties for URL normalising, CDX parsing,
  lifespan maths, heartbeat path bounds and ghost reply parsing.
- **Agent hooks:** run tests when `lib/` changes; update this section when tasks change.
- **Credit strategy:** with 50 free credits, Kiro built the spec, steering and the three core
  modules; the animated UI was finished outside the agent and is disclosed here.

## Run locally
```bash
cp .env.example .env.local   # add OPENAI_API_KEY and OPENAI_MODEL
npm install
npm run dev
```

## Data
Internet Archive Wayback Machine public APIs. Archived pages are shown read-only in a
sandboxed frame. Séance is not affiliated with the Internet Archive.

## License
MIT
