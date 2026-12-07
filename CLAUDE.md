# Peptides (personal peptide tracker → health hub)

A React 18 + Vite PWA, installed on the owner's iPhone from GitHub Pages. All data lives on the phone in localStorage under `peptide:*` keys.

## Read first in a new chat

1. `docs/ROADMAP.md`: what's done, the next phase, decisions already made, open questions. **Start here.**
2. `PRODUCT.md`: who it's for and the product principles.
3. `DESIGN.md`: the visual system. Read before any UI change.
4. `reports/Health app reverse engineering.md`: research behind Phases 2–6 (read the section a phase needs, not the whole thing).
5. `peptide-tracker-project.md`: the original brief, v1 build log and the deploy runbook.

## Working with the owner

- Explain in plain language; the owner is not a professional developer. Say what a command does before running anything big.
- Check in after each phase. Ask before changing layouts; small polish is fine.
- Don't merge into `main` or push unless asked: pushing `main` deploys straight to the phone.
- The app never invents a dose. See "Dose policy" in `docs/ROADMAP.md`.
- When a phase or decision changes, update `docs/ROADMAP.md` in the same commit.

## Code map

- `src/App.jsx`: tabs, shared state (stack, doses, site dates, BAC water), toasts, migrations.
- `src/screens/`: Today, Progress, Library, My Stack, Sites.
- `src/components/`: cards, forms, `Sheet.jsx` (shared bottom sheet), Settings, weight / check-in / history sheets, Progress cards, `LineChart.jsx`, `TodaySummary.jsx`, `Icon.jsx`.
- `src/lib/`: pure logic: `doseCalc.js` (units to draw, dates), `scheduleCalc.js` (cycles, rest, due today), `sites.js` (default sites, most rested), `format.js` (date labels), `backup.js`, `dates.js`, `trend.js` (trend weight, rates, plateau), `protocol.js` (dose history, ladder checks), `pk.js` (level model), `outcomes.js` (symptom / check-in vocabulary), `settings.js`, `migrations.js` (schema versions). Tests sit next to them (`*.test.js`).
- `src/data/peptides.js`: the library (17 entries, with sources).
- `src/lib/wearables.js`: Withings / WHOOP data (API payloads and export files) → app records; shared with the Worker. `src/lib/sync.js`: talks to the Worker.
- `worker/`: the Cloudflare Worker backend (OAuth, tokens, webhooks, sync). Not deployed until the owner sets it up: `worker/README.md`.
- `src/hooks/useLocalStorageState.js`: state that saves to localStorage.
- Styles: one file, `src/index.css`; tokens at the top.

## Commands

- `npm run dev`: local preview at http://localhost:5173.
- `npm run build`: production build (run before committing UI work).
- `npm run preview`: serve the build, to check the service worker / offline.
- `npm test`: the math tests and the Worker tests (vitest).
- `cd worker; npm run check`: bundle the Worker without deploying.

## Environment notes

- Windows; long shell heredocs can be rejected. Write a script file and run it instead.
- Design checks: the Impeccable skill is installed and its design hook is on for this project.
