# Developer files (UI + API) for Séance

Unzip into the root of the `seance` repo. This adds the app shell, API routes and the
animated UI. The three core modules (lib/wayback, lib/heartbeat, lib/ghost) are NOT included:
Kiro builds them from `.kiro/steering/interfaces.md` (tasks 2, 3, 4).

Then:
  npm install
  cp .env.example .env.local   # add OPENAI_API_KEY and OPENAI_MODEL
  npm test
  npm run dev                  # http://localhost:3000
