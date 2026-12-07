# Project: Personal Peptide Tracker (mobile app)

## About me and how I want to work

This is my first time ever using Claude Code, so please walk me through *everything* step by step. Assume I don't know the terminology. Whenever you run a command, tell me what it does and why. Before any big change, briefly explain what you're about to do and check in with me. If I have to install something or make a choice (a framework, a tool, etc.), explain the options in plain language and recommend one. Teach me as we go — I'd rather understand it than just have it work.

## What this is

A peptide-tracking app for my own personal use. I am **not** selling this and not publishing it commercially. It only needs to work for me, on my **iPhone**. I do not want to deal with the App Store unless it's truly the only option — a web app I can "Add to Home Screen" so it looks and feels like a real app is totally fine and preferred. Recommend the simplest path that gets a real app-like experience on my iPhone without a Mac, Xcode, or developer fees. Note that I'm on iOS, so keep iOS limitations in mind (especially around notifications) and tell me what works and what doesn't.

## Core features (in priority order)

### 1. Peptide library (searchable)

A reference database of peptides. I want to search via a search bar and pick from a dropdown. Each peptide entry should hold reference info: what it is / general purpose, common reconstitution and storage practices, typical dosing *ranges*, common timing, frequency, and typical cycle-length ranges — all clearly labeled as general reference information with sources where possible, not prescriptive medical advice. Start with a curated starter set (including the ones I currently run — retatrutide, CJC-1295/Ipamorelin, MOTS-c, BPC-157/TB-500), and make it easy to add new peptides later, either by hand or by having you research one on request and add it.

### 2. My Stack

Let me add a peptide from the library into a saved list called my "Stack." When I add it, I enter *my* actual protocol — my dose, timing, frequency, and cycle length. The library ranges can pre-fill as a starting point, but my entered values are what the app tracks. The Stack should clearly show, for each peptide, when I'm supposed to take it and how far into the cycle I am.

### 3. Schedule / reminders

Based on my Stack, show me what to take and when, and tell me how many days I have left on each cycle (e.g., "Day 18 of a 30-day cycle"). Reminders/notifications would be a bonus if feasible on iPhone — since iOS limits web-app notifications, if full notifications aren't reliable, a clear in-app "today" dashboard is fine.

### 4. Reconstitution tracker

This is important. When I reconstitute a vial, I log the date. The app then shows how many days it's been since reconstitution and warns me as it approaches or passes its beyond-use window, so I know if a vial may have gone bad. Let me set the shelf-life per peptide (with a sensible default and a reference note) since it varies by compound and by storage (fridge vs. freezer).

### 5. Injection-site rotation (body panel)

I want a visual body panel where I log where I last injected so I don't reuse a spot too soon. The rule: **the same site should not be reused for at least 5 days, ideally 7.** When I log an injection, I tap the site on the panel; the app records the date and then visually flags that site as "resting" until enough days have passed (color-code it — e.g., red = too soon, yellow = getting close, green = clear to use). It should also suggest which site is "most rested" next.

The sites are subcutaneous spots on my abdomen/flank, arranged as **left and right pairs across four rows**:

- **Row 1 – Lower abdomen:** left and right
- **Row 2 – Mid (between lower abdomen and love handles):** left and right
- **Row 3 – Love handles:** left and right
- **Row 4 – Upper (above the mid zone):** left and right

So eight sites total (4 rows × left/right). Show them on a simple front-of-body diagram I can tap, each with its own "last injected" date and rest-timer.

**Frequency check:** With only 8 sites and a 7-day rest rule, daily injections cycle through every site in about 8 days — and adding a second daily injection will outpace the available rested sites. The app should warn me when my injection frequency is too high for the number of rested sites available, so I'm not forced to reuse a site too soon.

### 6. Data persistence

All my data saves on my device and survives closing/reopening the app. Keep my health data private and local — no accounts or cloud unless I ask.

## Constraints / notes

- Personal use only, not for distribution.
- iPhone / iOS is the only target device.
- Include a clear disclaimer that the app is a personal tracking tool and reference info is general, not medical advice.
- Build it iteratively: get a basic working version on my iPhone first, then add features. Explain each milestone.

---

# Build log & decisions (kept up to date)

_Last updated: September 16, 2026 (added ARA-290 to the library)_

## Decisions locked in

- **Tech stack:** React + Vite. (Chosen over a single-file app so the six features stay organized and maintainable.)
- **How it gets on the iPhone:** deploy to **GitHub Pages** (free, I already have a GitHub account), open in Safari, "Add to Home Screen." Public code is fine; only my health *data* must stay local on the device.
- **Data persistence:** must request **persistent storage** and run as an installed Home Screen app, because iOS Safari otherwise wipes local web-app data after ~7 days of non-use.
- **Syringes:** U-100 insulin syringes (100 units = 1 mL).
- **Dose calculator:** the app does the math — I enter vial mg + bacteriostatic water mL + target dose, and it tells me the units to draw. (The reference data is structured with numeric vial/dose fields to support this.)
- **Blends:** multi-ingredient blends (GLOW, KLOW, Tesamorelin/Ipamorelin, GHK-Cu/KPV) are flagged `isBlend: true` so the calculator can handle them by volume instead of treating them as a single compound.

## How I'm working

- I drive **Claude Code** in the VS Code terminal (hands-on practice); Claude in **Cowork** acts as coach/planner/reviewer and hands me copy-paste prompts.
- Default model: **Sonnet** (both Cowork and Claude Code). Use Opus only for genuinely hard problems (stubborn bugs, tricky design, big refactors), then switch back.

## Progress

- [x] **Environment:** Node v24 / npm 11 installed.
- [x] **Project scaffolded:** React + Vite app created, runs locally via `npm run dev` (http://localhost:5173).
- [x] **Feature 1 — Searchable peptide library:** built and the reference data accuracy-reviewed. Components in `src/components/` (SearchBar, PeptideList, PeptideDetail), screen in `src/screens/LibraryScreen.jsx`, data in `src/data/peptides.js`. Search matches name/category/aliases; detail view shows reference fields, sources, and a "not medical advice" banner.
  - Library contents (~14 entries): Retatrutide, CJC-1295/Ipamorelin, MOTS-c, BPC-157/TB-500, Tesamorelin, Semaglutide, GHK-Cu, plus blends GLOW, KLOW, Tesamorelin/Ipamorelin, GHK-Cu/KPV, and Glutathione, Epithalon, NAD+.
  - Data corrections made during review: MOTS-c dose clarified as a weekly total (~5 mg/injection), Tesamorelin reconstituted shelf-life softened to match label guidance.
- [x] **Feature 2 — My Stack + reconstitution-to-units calculator:** built. Bottom tab nav (Library / My Stack) added in `App.jsx`. Stack screen in `src/screens/StackScreen.jsx`; add flow in `src/components/AddToStackForm.jsx` (picks a peptide, pre-fills from library, edit to your own protocol, with a live dose calculator); saved items shown by `src/components/StackItemCard.jsx` with a cycle-progress bar ("Day X of N").
  - Dose math lives in `src/lib/doseCalc.js` (pure functions): concentration = vial mg ÷ water mL; draw volume = dose ÷ concentration; units = volume × 100 (U-100 syringe). Converts mcg→mg. Cycle helpers (`dayOfCycle`, `daysRemaining`) parse dates in local time to avoid timezone day-shift.
  - Persistence: `src/hooks/useLocalStorageState.js` saves the stack to localStorage under the `peptide:` namespace, so it survives closing/reopening.
- [x] **Feature 3 — Reconstitution tracker:** built as a section on each stack item card (`src/components/StackItemCard.jsx`). "Log recon date" button stamps today; thereafter shows date, days elapsed, and a color-coded badge (green = fresh, yellow = expiring soon ≥80% of window, red = expired). "Change date" reveals an inline date picker. Shelf-life window stored on each stack item (`shelfLifeDays`) pulled from library data at add-time. New helpers `daysSinceRecon` and `reconStatus` added to `src/lib/doseCalc.js`.
- [x] **Feature 4 — Injection-site rotation body panel:** built as a new **Sites** tab (`src/screens/SitesScreen.jsx`). Default 12 sites across a **Front/Back view toggle** — front: Upper, Love handles, Mid, Lower abdomen (× left/right); back: Glutes and Upper thighs (× left/right) — rendered as color-coded circles overlaid on the body illustration. Green = clear (7+ days or never used), yellow = almost (5–6 days), red = rest (<5 days). Day count shown inside each circle. Tap to log; re-tapping an already-logged site shows a confirmation card before updating. Banner shows the most-rested site. Warning appears automatically when ≤2 sites are clear. Color legend below the diagram.
  - **SVG body:** separate front and back body illustrations, viewBox `0 0 200 480`. Circles use a small visible radius with a larger invisible tap target so the diagram doesn't feel cluttered.
  - **Edit mode** (Edit / Done button in top-right): circles get dashed borders to signal they're moveable. Drag any circle to reposition it on the body. Tap a circle (short tap, no drag movement) to open an edit popover for that site — shows a live-editable name field and a "Delete this site" button (with inline confirm step before deleting). Red × badge on each circle resets that site's date to null (turns it green/clear). Touch-action disabled during edit so dragging doesn't scroll the page.
  - **+ New site** button appears in edit mode toolbar — drops a new circle at the center of the body and immediately opens its popover for naming, then the user drags it into position.
  - **Data model:** site configuration (id, label, x/y position, and front/back `view`) all stored together in one array in `peptide:site-list`. Injection dates stored separately in `peptide:sites` as `{ [id]: "yyyy-mm-dd" }`. A one-time migration tags older saved sites with `view:"front"` and adds the back-view sites so existing data upgrades cleanly. Everything else is in site-list so add/rename/delete/move all touch one place.

- [x] **Feature 5 — Daily "Today" dashboard:** built as the default landing tab (`src/screens/TodayScreen.jsx`). Sorts the stack into Due Today, Not Due Today, Cycle Complete, and Upcoming. Each due dose is a card showing dose + units to draw (U-100), timing, schedule label, Day X of N with days remaining, and a color-coded reconstitution status/warning. Schedule logic in `src/lib/scheduleCalc.js` (`isDueToday`, `cycleStatusOf`, `scheduleLabel`) supports schedule types daily / everyOtherDay / weeklyDays / timesPerWeek. Stack items gained a structured `schedule` field with a one-time migration defaulting old items to daily. Notifications intentionally deferred (iOS limits) — the dashboard is the reliable "today" view.

- [x] **Enhancement — Dose logging:** a "Log dose" button on each due Today card starts a logging flow. App.jsx owns an ephemeral `logTarget` and switches to the Sites tab in logging mode; a banner ("Logging {name} — tap the site where you injected") appears, and tapping a site stamps that site with today's date AND appends an entry to a new `peptide:doses` store, then returns to Today. Once logged, the Today card shows a green "Logged today" badge with an Undo. Doses live in a `peptide:doses` array of `{ id, stackItemId, date, siteId }`.
  - **Bug fixed during this step:** site "last injected" dates (`peptide:sites`) used to live inside SitesScreen, so logging-then-navigating unmounted the screen before its save ran and the site never turned red. Fixed by lifting the `sites` dates store up to App.jsx (always mounted), passed into SitesScreen as props — matching how `doses` is handled.
- [x] **Enhancement — In-place protocol editing:** each Stack card has an Edit button opening an inline form pre-filled with current values (dose, vial mg, water mL, timing, schedule, cycle, shelf-life, notes). Saving applies only changed fields via the existing `updateItem(id, changes)`; the item id, reconstitution date, and logged history are preserved. Lets you bump a dose mid-cycle (e.g. 2 mg → 4 mg) with draw-units recomputing automatically.

- [x] **Polish — installable PWA:** wired up with `vite-plugin-pwa` (`vite.config.js`, `registerType: 'autoUpdate'`, manifest with name/short_name/theme, icon set in `public/icons/`). iOS `<head>` tags in `index.html` (apple-touch-icon, apple-mobile-web-app-capable, status-bar style, title). `main.jsx` requests persistent storage on startup. App shell precached for offline. Disclaimer stays in the footer.
- [x] **Deployed & live:** shipped to GitHub Pages. **Live URL: https://allenkoto583.github.io/peptide-tracker/** — installed on iPhone via Safari → Share → Add to Home Screen (persistent storage granted on install).

### Round 2 (September 14, 2026) — three additions

- [x] **Library — KPV and Ipamorelin as standalone entries.** Both previously existed only inside blends (`ghk-cu-kpv`, `cjc1295-ipamorelin`) so they couldn't be added to the stack alone. Now searchable on their own. All three citations verified against the NCBI E-utilities API (not just hand-written PMIDs): KPV = Dalmasso 2008 *Gastroenterology* + Kannengiesser 2008 *Inflamm Bowel Dis*; Ipamorelin = Raun 1998 *Eur J Endocrinol*. The KPV entry carries an explicit **route caveat** — KPV is commonly taken orally/topically, and the U-100 draw calculator assumes subcutaneous injection, so the dose range doesn't apply to those routes.
- [x] **Structured cycle data on all 16 library entries.** `cycleLength` was prose ("blocks of about 8–12 weeks") that no code could read. Added a parallel numeric `cycle: { onDays, offDays, continuous, note }` block to every entry, **derived from the already-accuracy-reviewed prose** — midpoints where the prose gives a range, with the reasoning recorded in `note`. Both `cycleLength` and `cycle` coexist. Shown in `PeptideDetail` as "Cycle used as the default" so it's visible where the form's pre-filled numbers come from.
  - Why per-peptide data mattered: Epithalon's real pattern is ~20 days on / ~150 off, so the flat 30-day default would have been off by 5×. Retatrutide and semaglutide are marked `continuous: true` because they aren't cycled at all. Tesamorelin/Ipamorelin's prose already stated 8 weeks on / 8 weeks off explicitly (56/56, no midpoint needed).
- [x] **BAC water tracker.** One punctured bottle at a time, stored in `peptide:bacwater` as `{ punctureDate, expiryDays }`, owned by `App.jsx`. New `src/components/BacWaterCard.jsx` pinned at the top of My Stack (visible whether or not the stack is empty — the bottle ages either way), plus a banner on Today that stays silent unless the bottle is close to or past its window. Default **28 days**, the commonly cited post-puncture beyond-use date for a preserved multi-dose vial — deliberately not 30. Editable, with a "New bottle (reset to today)" button.
  - **Reuses `daysSinceRecon` and `reconStatus` from `doseCalc.js` — no new date math was written.** Those two were already generic ("days since a date", "status against a window"); the 80%-of-window warn threshold means a 28-day bottle flips to "Expiring soon" on day 23 for free.
  - Decided *against* making BAC water a library entry (the original idea): the library is peptide reference data and `AddToStackForm` requires vial mg / dose range / schedule for the calculator, so an entry would pollute peptide search and carry meaningless dose and cycle fields.
- [x] **Off-cycle rest tracking.** `cycleStatusOf` in `scheduleCalc.js` gained a fourth state, **`"resting"`**, between `active` and `complete`, plus helpers `restDayOf` / `restDaysRemaining` / `nextCycleDate`. Stack items gained `restDays`, `continuous`, `cycleNumber`, and `cycleHistory`.
  - **Rest never auto-restarts.** When rest ends the item becomes `complete` — read as "ready to start" — with an explicit **Start next cycle** button (also available *during* rest as "Start next cycle early", because real life doesn't always match the plan). Tapping it rolls `cycleStart` to today, increments `cycleNumber`, and archives the finished cycle to `cycleHistory`. It **deliberately leaves `reconDate` alone** — you may be resuming on the same vial, and the recon card has its own date control.
  - Both forms gained a "Cycle & rest" section: a **continuous** checkbox (which hides the cycle-length and rest-days inputs entirely) and a rest-days input. `defaultsFor` now pre-fills cycle length from `cycle.onDays` instead of the old hardcoded 30.
  - Display: `StackItemCard` has a **two-phase progress bar** (the track spans the whole on+off block; on and rest segments fill independently) and Today gained a **Resting** section. Resting items are excluded from the due list so "Log dose" never appears for something you're off.
  - **Backward compatible:** an item with no `restDays` or `restDays: 0` skips `resting` entirely and behaves exactly as before.
- [x] **Prerequisite refactor — `stack` lifted into `App.jsx`.** `TodayScreen` and `StackScreen` each called `useLocalStorageState("stack")`, i.e. two independent React states writing one localStorage key. It only worked because tab switching unmounted one screen and remounted the other. Putting "Start next cycle" on Today made Today a *writer*, which would have hit the same class of bug already fixed for `siteDates`. `stack`, `bacWater`, `addItem`/`removeItem`/`updateItem`/`startNextCycle`, and both migrations now live in `App.jsx` (always mounted); the screens take props.
- **Migration:** one consolidated one-shot effect in `App.jsx` fills only *missing* fields (`== null` checks, never clobbering saved values) — `schedule` defaults to daily, and `restDays`/`continuous` are seeded per-peptide from `peptides.find(p => p.id === item.peptideId)?.cycle`, falling back to 30/false.
- **Verified in the browser** with seeded data covering every state (active / resting / rest-complete / continuous / legacy-item-with-no-new-fields), plus a 10-case node test of the state machine including the on→rest→complete boundary walk (day 60 active → day 61 rest 1 → day 90 rest 30 → day 91 complete, exactly adjacent). Migration confirmed to preserve `reconDate`, notes, and cycle length. Dose-logging flow re-verified end-to-end after the refactor. No console errors.

### Round 3 (September 16, 2026) — library addition

- [x] **Library — ARA-290 (cibinetide).** 17th entry. Dose range 1–4 mg per injection (the Phase 2 trials used 4 mg SC daily; 8 mg was the studied ceiling), default cycle 28 on / 28 off (28 days on = the trial course length; no break length has been studied, so the off period is a placeholder). Vial 10 mg + 2 mL default. Five PubMed citations verified via the NCBI E-utilities API (Dahan 2013, Culver 2017, Brines 2015, Heij 2012, Brines 2008 PNAS) plus the NCT02039687 trial record. Verified in the browser: alias search ("cibinetide"), detail view, and add-to-stack pre-fill (1 mg → 20 units on a U-100).

### Round 4 (December 2026): health-hub expansion, in progress

Work on branch `feature/health-hub` (not yet merged to `main`): research for nutrition, WHOOP, Withings and an AI coach; Phase 0 (backup/restore); and three design rounds (soft rounded look, accessibility fixes, brighter navy palette, Today summary). The current plan, decisions and next steps live in **`docs/ROADMAP.md`**; start there.

## Status: SHIPPED

All six core features plus dose logging and in-place editing are built, and the app is live and installed on the iPhone. Data is stored locally per-device (localStorage) — no cloud, no accounts. Each user (e.g. a friend who installs from the same URL) gets their own private local data; installs never share or overwrite each other. Trade-off: no cross-device sync, and clearing Safari storage / deleting the app loses that device's data.

## Deploy & update runbook

- **Repo:** https://github.com/allenkoto583/peptide-tracker (public). Git is rooted in the project folder itself (`git init` was run here), so only the peptide app is published — the other projects under `C:/Users/allen/claude` were NOT included. Git user/email already configured for this repo.
- **Auto-deploy:** a GitHub Actions workflow at `.github/workflows/deploy.yml` rebuilds and publishes to Pages on every push to `main` (~40 seconds). Pages source is "GitHub Actions".
- **To publish an update** — make + test changes locally, then from the project folder:

  ```
  git add -A
  git commit -m "describe your change"
  git push
  ```

  The workflow redeploys automatically. On the phone the PWA auto-updates (`registerType: 'autoUpdate'`) — may take reopening the app once or twice. Updating code does NOT erase saved data (storage is tied to the URL, not the app version).
- **Local PWA check before pushing:** run `npm run preview` (NOT `npm run dev` — the service worker only registers on a served build), open the printed URL (~`http://localhost:4173`) in Chrome, press F12 → **Application** tab → confirm the Manifest is populated and Service Worker `sw.js` is activated. Toggle Network → Offline and reload to confirm the shell loads. "Persistent storage denied" on the desktop preview is EXPECTED; iOS grants it automatically once the app is added to the Home Screen.
- **If a deploy fails:** first check whether it's a real build error or a transient GitHub Pages error. Run `gh run view --log-failed`. If the build + artifact upload succeeded and it only failed at the `actions/deploy-pages` publish step with "Deployment failed, try again later," that's a transient Pages hiccup — just re-run: `gh workflow run deploy.yml` then `gh run watch`. (This happened on 2026-06-30 and a plain re-run fixed it.) Only debug the code if `npm ci` / `vite build` actually failed.
- **After a successful deploy, to refresh the installed iPhone app:** fully close it (swipe it away in the App Switcher) and reopen — twice. The service worker (`autoUpdate`) picks up the new version on the second relaunch. A private/incognito browser tab shows the true latest version if you want to confirm the deploy landed before wrestling with the phone cache. Saved data is preserved across updates.
- **Known minor notes (non-blocking):** GitHub Actions warns about Node 20 deprecation on runners (builds still pass); `npm audit` flags 2 dev-only vulnerabilities from the PWA plugin's build tooling (not shipped to users). Both can be addressed later.

## How to resume a session

1. Open the "Peptide App" folder in VS Code.
2. To preview locally: open a terminal and run `npm run dev`, then open the localhost link.
3. To build: open a second terminal and run `claude`.
4. In a new Cowork chat (Sonnet), say "continue the peptide app — it's fully shipped and live at https://allenkoto583.github.io/peptide-tracker/. I want to [add/change X]." Then publish with `git add -A && git commit -m "..." && git push` to redeploy.
