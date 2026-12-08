# Roadmap: Peptides → health hub

The plan for growing the personal peptide tracker into one app that combines peptides, nutrition, body composition (Withings scale), recovery (WHOOP) and an AI coach. This file is the single place to see what's done, what's next, and what was decided. Update it at the end of every phase.

_Last updated: December 8, 2026 (food database rebuilt the MyFitnessPal way and merged into `main` at the owner's request)_

## Where things stand

| Branch | What's on it | On GitHub? |
|---|---|---|
| `main` | The live app: v1 plus Phases 0–5 and the food database rebuild (merged Dec 7–8, 2026 at the owner's request). Deploys to https://allenkoto583.github.io/peptide-tracker/ on every push. | Yes |
| `research/nutrition-wearables-coach` | The research report and notes only. | Yes |
| `feature/health-hub` | All new work. Phases 0–5 and the food database rebuild are merged into `main`. | Yes |

Work continues on `feature/health-hub`. Merge into `main` (which deploys to the phone) only when the owner says so.

## Phases

The order comes from the research report (`reports/Health app reverse engineering.md`, section "Phased roadmap"). Each phase is useful on its own; the risky parts (logins to outside services, AI) come after the math they depend on works.

### Phase 0: Foundations, mostly done

- [x] Backup and restore: Settings sheet (gear button) saves every `peptide:*` key to a JSON file and restores from one (`src/lib/backup.js`, `src/components/SettingsSheet.jsx`). Shows when the last backup was saved.
- [x] Persistent storage request (`navigator.storage.persist()` in `src/main.jsx`, from v1).
- [x] Visual redesign, round 1: dark theme, mint accent, drawn tab icons, syringe-style progress scales, hero "units to draw" readout.
- [x] Visual redesign, round 2 ("soft instrument", MyFitnessPal-like): Nunito font, rounder cards with soft shadows, pill buttons, toasts with Undo, log-confirm panel on Sites, accessibility fixes (focus rings, labels, 44pt tap targets, dialog focus trap). See `DESIGN.md`.
- [x] Visual round 3: brighter **navy** palette (owner liked the original navy), and a Pep AI-inspired summary at the top of Today: progress ring, week strip, Last dose and Next site tiles (`src/components/TodaySummary.jsx`).
- [x] `schemaVersion` on stored data (`peptide:schemaVersion`, now 2). Migrations live in `src/lib/migrations.js` and run once at startup in `src/main.jsx`.
- [ ] Move storage from localStorage to IndexedDB (Dexie). Do this before the big new data (food logs, wearable days) arrives; localStorage is small and synchronous.

### Phase 1: Outcomes, offline (done Dec 6, 2026; owner reviewed Dec 7)

No backend needed. Answers "is retatrutide working?" from data typed in by hand. Everything is on a new **Progress** tab (second tab), plus a **Daily log** card on Today and **Dose history / Your ladder** sections on each My Stack card.

- [x] **Weight log**: manual entry in pounds (Today → Daily log, or Progress → Log weight). Trend weight is the Hacker's Diet moving average (each weigh-in moves it 10%, `α = 1 − 0.9^days` across gaps). Chart: pale scale dots, strong mint trend line, dashed markers at the focus compound's dose changes, 1M/3M/6M/All, touch to scrub. Delete has Undo. Stored in `peptide:weights`. Math in `src/lib/trend.js`.
- [x] **Dose amount on every logged dose**: `doseValue` / `doseUnit` are captured at log time (`SitesScreen`). Old logs without an amount take it from the dose history for that date, else the current dose (labeled as assumed).
- [x] **Check-in and side effects**: one sheet with energy, mood, sleep and appetite (1–5, ends named) plus side-effect chips with Mild / Moderate / Severe. A separate "Log side effect" opens the same sheet without the questions. Progress shows a 7-day grid (dose days, each score, worst side effect) with paging, and recent side effects with "Day 2 after Retatrutide" (relative to the long-acting compound). Stored in `peptide:checkins` (by date) and `peptide:symptoms`.
- [x] **Protocol phases (dose history)**: `item.phases` on each stack item. The v2 migration seeded one step per item from its current dose. Changing the dose in Edit closes the open step yesterday and opens a new one today; the Dose history sheet edits dates, doses and notes. Logic in `src/lib/protocol.js`.
- [x] **Dose ladder (personal mode)**: Settings → Personal mode (off by default). Each stack card gets "Your ladder": the owner writes steps and rules (minimum weeks at a step; no severe side effects in 7 days; optionally only when under the plateau threshold). The card and Progress report "Rules met" / "Not yet" with each rule, and name only the next step the owner wrote. The dose never changes by itself.
- [x] **Estimated level curve**: one-compartment model (`src/lib/pk.js`), shown as % of the steady-state peak at the current dose, last 4 weeks plus a dashed "if no dose is logged" tail. Parameters in `peptides.js` → `pk`: retatrutide (t½ 144 h, Tmax assumed 24 h, **low confidence** tag), semaglutide (t½ 168 h, Tmax 48 h, label data). Other compounds have no human PK data, so no curve.
- [x] **Plateau stats**: "Is it working?" card: trend change and %/week at each dose step (needs 2+ weigh-ins a week apart inside the step), and a plateau verdict for the current step against the owner's threshold (Settings → Plateau check; default 0.25%/week over 3 weeks; a dose change resets the clock).
- [x] Tests: `npm test` (vitest) covers trend, plateau, phases, ladder, PK and the migration (30 tests).
- [x] **Owner review** (Dec 7, 2026: walked through with screenshots; no changes asked for).

Known limits: the seeded first dose step assumes the current dose since the first logged dose; if the dose changed before, fix it in Dose history (that also fixes the level curve and per-step rates).

### Phase 2: Backend + Withings + WHOOP (built Dec 6, 2026; owner reviewed Dec 7; the server isn't deployed yet)

The backend is written and tested but **not deployed**: that needs a Cloudflare account and Withings / WHOOP developer apps in the owner's name. `worker/README.md` is the step-by-step (about 30 minutes). Until then, the **file import** gives the same screens from each service's data export.

- [x] **Cloudflare Worker + D1** (`worker/`): OAuth connect and callback for Withings and WHOOP; tokens AES-GCM encrypted with a `TOKEN_KEY` secret; a short lock so the single-use refresh tokens are never spent twice; a 30-minute cron; `/api/sync?since=` returns only what changed. The app talks to it with a private key (`APP_KEY`) the owner pastes into Settings; the key is never built into the app and never put in backup files. CORS only for `APP_ORIGIN`.
- [x] **Withings**: getmeas with `lastupdate` + paging (whole history on first connect); Notify subscription to a secret callback URL, with the cron as the safety net (missed notifications aren't resent). Readings the scale couldn't assign to you (`attrib` 1) and goals are skipped.
- [x] **WHOOP**: v2 cycles, sleep and recovery (180 days on first connect, then the last 3 days each run, because scores get revised); signed webhooks (HMAC-SHA256 checked, `trace_id` de-duplicated, 10-minute replay window). Workouts and body measurements aren't pulled yet.
- [x] **One data shape for both routes**: `src/lib/wearables.js` converts API payloads *and* export files (Withings `weight.csv`, WHOOP `physiological_cycles.csv`), so the Worker and the app produce identical records. Weigh-ins are keyed by the minute, so a file import and a later API sync never double up. A WHOOP day is named by the date you wake into.
- [x] **App: Settings → Withings and WHOOP**: Worker address + key with Check, Connect / Disconnect per service, Sync now, and a quiet download of new data whenever the app is opened (at most every 15 minutes). **Import a file** with a preview (count, date range, unit check when the file doesn't say lb or kg).
- [x] **Weight trend uses scale weigh-ins too**; they're tagged "Withings" in the list and can be deleted (with Undo).
- [x] **Progress → Body composition**: body fat %, fat mass, lean mass as trends, and "since <date>: fat −9 lb, lean −3.5 lb, about 72% of the loss was fat" (after 3 weeks of readings). A note says scale body fat is a same-scale, weeks-long trend.
- [x] **Progress → Recovery and sleep**: last night vs your 30-day normal (HRV, resting HR, recovery, sleep), a chart with the focus compound's dose days marked, and "HRV the day after a Retatrutide dose averages 44 ms, against 52 ms later in the week (13 doses)" once there are 4+ doses.
- [x] **Today → Last night**: recovery (status-coloured), HRV, resting HR and sleep in one row; tap opens Progress.
- [x] Tests: 60 total (`npm test`), including the Worker end to end against a fake Withings/WHOOP (connect, refresh, paging, webhooks, sync cursor).
- [ ] **Owner**: create the accounts and deploy (`worker/README.md`), then connect in Settings.

Known limits: a weigh-in deleted on the Withings side isn't deleted in the app; WHOOP history older than 180 days comes only from the file import.

### Phase 3: Nutrition (built Dec 6, 2026; owner reviewed and approved Dec 7)

- [x] **Food tab** (`src/screens/FoodScreen.jsx`): day picker, calories against your target with what's left, protein / carbs / fat / fiber, the four meals, remove with Undo, "Copy yesterday" on an empty day (with Undo), "Save as recipe" when a meal has 2+ items, and the **Day complete** switch.
- [x] **Adding food** (`AddFoodSheet.jsx`): search the bundled food list offline (rebuilt Dec 8, see below); Recent; My foods and recipes; **Search the USDA database** online; **Scan** a barcode (Open Food Facts); **Quick add** (just numbers); **New food** from a label. Then one "How much?" step: amount in g, oz or servings (switching converts), live calories and macros, and the meal.
- [x] **Barcode scanner**: the phone's own detector where there is one; on iPhone a reader (zxing) that loads only when you tap Scan and is served from the app itself. You can always type the number instead.
- [x] **Calories burned** (Progress, `src/lib/tdee.js`): MacroFactor-style arithmetic, intake on complete days minus the trend-weight change × 3,500 kcal/lb, over the last 21 days (at least 14 complete days). Marked **low confidence** after a dose change, with gaps, or with few weigh-ins, and says why. Before there's enough data it shows progress toward 14 days.
- [x] **Goal → calorie number**: Settings → Nutrition takes your own calorie and protein targets and a goal (lose / maintain / gain, as % of body weight a week). Progress turns the goal into a calorie number and offers **Use as my target**; it never sets one on its own.
- [x] **Today → Daily log** has a Food row ("1,122 of 2,191 kcal · 95 g protein") that opens the Food tab.
- [x] Tests: 73 total (`npm test`), including portions, search, Open Food Facts / USDA parsing and the calorie-burn math.
- [x] **Food tab redesign** (owner's request, Dec 6, 2026; layout modelled on MyFitnessPal's diary, in our own theme):
  - Front page: a week strip (S M T W T F S, a mint ring on days with food, a filled check on complete days, future days dimmed), a Calories card (eaten / target, left or over, meter), a Macros card (protein / carbs / fat, each with its own colour dot; a bar appears once you set that target), then one card per meal (icon, name, calories, a **Log** button, the foods with trash, "Save as recipe" at 2+ items).
  - An empty meal offers **"Log Friday's dinner again"** (the last time that meal had food, within 7 days), with Undo. This replaced the whole-day "Copy yesterday".
  - **Log** opens a full-screen page: back arrow, the meal as a picker in the title (switch Breakfast / Lunch / Dinner / Snacks right there), search, **History / My meals / My foods** tabs, tiles for Barcode, Describe (only when AI is on), Quick add, New food. Each food row has a **+** that logs it at the amount you used last time and keeps the page open (toast with Undo), or tap the row for the detail page.
  - Food detail page: Serving size (the food's serving, Grams, Ounces, 100 g; switching keeps the same amount of food), Number of servings / Grams / Ounces, Meal, then a calorie ring split by carbs / fat / protein with each one's % and grams, and **Log to Breakfast**.
  - Settings → Nutrition now also takes carb and fat targets (optional).
  - **Edit a logged food** (Dec 7, 2026): tap a food on a meal card to open the same detail page on the amount you logged; change the amount, unit or meal and **Save** (Undo in the toast), or **Remove**. It uses the original food when it's still in My foods, History or the offline list, otherwise it scales the logged numbers (`foodForEntry` in `src/lib/nutrition.js`).
- [x] **Owner OK'd (Dec 7): Food replaced Library in the tab bar.** The library is now a "Peptide library" card at the bottom of My Stack. Five tabs is the most that fit one-handed; say if you'd rather have it the other way.
- [ ] Optional: a free api.data.gov key in Settings → Nutrition (the shared key allows about 10 online searches an hour).

Changed from the plan: USDA search and barcodes go **straight from the app**, not through the Worker. Both services allow it, nothing secret is involved, and it works before the Worker is set up. The weekly check-in became a running estimate on Progress rather than a separate weekly screen. Not built yet: micronutrients. To refresh the bundled foods, run `scripts/build-foods.cjs` (instructions at its top).

**Food database rebuild (Dec 8, 2026, owner asked after finding search "kind of weird").** The old list was 322 lab-tested USDA "Foundation" foods with lab names and almost no cooked foods; online search added every sauce and brand. Now it follows how MyFitnessPal and the other big trackers work (their own lists are private, mostly member-typed, and can't be copied, so this copies the structure, not the data):
- [x] **Everyday foods first** (MyFitnessPal's "Best Match" idea): `scripts/common-foods.cjs` picks 211 foods with plain names ("Chicken breast, cooked"), other words people type ("grilled chicken", "hamburger meat", "pb"), and a usual starting amount (4 oz of meat, 1 large egg, 1 cup of rice). Their order is the ranking. **Cooked before raw** (owner's choice).
- [x] **The full USDA SR Legacy list underneath** (about 7,300 foods, public domain), with USDA's household measures in the serving menu ("1 breast (172 g)", "1 cup, chopped (140 g)", "1 large (50 g)"), lab wording trimmed. Baby foods and a few niche groups are left out. Two misleading USDA measures are hidden (a 85 g "piece" of wing, a 139 g "slice" of French bread).
- [x] **Search ranked like theirs**: your own foods and history first, then everyday foods, then the rest by how closely the name fits; plurals match ("eggs" = "egg"); half-typed words match ("chick"); mixed dishes, sauces, fast food and restaurant items drop down unless typed. Online USDA search now only adds mixed dishes and brands, ranked the same way.
- [x] The list loads when the food page opens (182 KB compressed), so the app still opens fast; it's cached for offline use.
- [x] Tests: 178 (search order for everyday queries, plurals, aliases, measures, editing a measured entry, data sanity).
- [x] Merged into `main` (Dec 8, 2026, owner's request).
- [ ] Owner to try it on the phone.

### Phase 4: AI layer (built Dec 6, 2026; owner reviewed Dec 7; needs the Worker plus an Anthropic key to switch on)

- [x] `src/lib/coach.js`: morning-note rules (severe side effects, weight trend vs goal, plateau, your ladder rules met, HRV vs 30-day normal, yesterday's food, weigh-in gaps); a data snapshot for chat; two chat tools that compute over it (`get_days`, `summarize`); a red-flag filter (emergencies go to 911 / 988 / prescriber without calling the AI); a dose check that replaces any reply naming a dose you don't already have; a numbers check for the AI note; meal-estimate cleanup.
- [x] Worker `/api/ai/card` (Haiku 5.5), `/api/ai/meal` and `/api/ai/chat` (Sonnet 5.5 with server-side fallback), a daily cap (`AI_DAILY_CAP`, default 60, table `ai_usage`), and `/api/sync` reports whether AI is on. Setup steps: `worker/README.md` → "Optional: the AI coach".
- [x] **This morning** card on Today (`MorningCard.jsx`, above Last night): the facts work offline with no AI. With AI on, they're rewritten once a day (cached in `peptide:coach`), the rewrite may only repeat the facts' numbers, and "Show the facts" switches back.
- [x] **Coach** (`CoachSheet.jsx`, from "Ask the coach"): starter questions, a chat thread, red flags answered on the phone without sending anything.
- [x] **Describe a meal** on the Log page (text or photo → review with editable grams → log). Only appears when AI is on.
- [x] Tests: 145 at the time (148 with food editing); 56 coach scenarios (16 red flags + 6 near-misses, the dose check, the numbers check, every morning rule, tools, meal cleanup) and 16 Worker AI tests against a fake Anthropic API (cap, errors, models, JSON output, tool loop, dose replacement).
- [x] **Owner OK'd (Dec 7): the "This morning" card on Today.**
- [ ] Owner's setup when wanted: an Anthropic Console API key → `ANTHROPIC_API_KEY` on the Worker (see the README).

Original plan:

- Photo / text meal estimates with a confirm screen.
- Rules engine computes every number; the AI only explains (principle: "code computes, words explain").
- Morning card on app open; chat with typed tools; red-flag filter; number check; a 30–50 scenario test set.
- Models: Sonnet 5.5 (`claude-sonnet-5-5`) for photos and chat, Haiku 5.5 (`claude-haiku-5-5`) for daily cards. API key in the Worker, with a daily call cap.

### Phase 5: Proactive delivery (built and merged Dec 7, 2026; needs the Worker, its push keys, and an iPhone on iOS 16.4+ to switch on)

- [x] **Settings → Morning push** (`PushSettings.jsx`, only shown once a Worker is connected): pick a time, **Turn on** (asks for notification permission from the tap, as iOS requires), **Send a test**, **Turn off**. Explains itself when it can't work: not opened from the Home Screen, iOS too old, the Worker has no push keys, or notifications are off for the app.
- [x] What leaves the phone: when the app syncs, the next three mornings' "This morning" sentences (trend, ladder, food, side effects, weigh-in gaps) plus what's due ("Retatrutide 4 mg, evening"). Nothing else. Built by `src/lib/pushNote.js`; uploaded only when it changes (`peptide:push` remembers a fingerprint). HRV is not sent: the Worker adds it from the WHOOP data it already holds.
- [x] Worker: `/api/push/key`, `/subscribe`, `/unsubscribe`, `/summary`, `/test`; tables `push_subs` and `push_summary` (summaries older than 7 days are pruned). The cron now runs every 10 minutes: pulling Withings / WHOOP still happens every 30, and each run sends any morning note that's due.
- [x] The note: title "This morning", body "Due today: …" then the sentences. Sent once a day, at or after your time in your own time zone; skipped on a day with nothing to say or when the Worker is more than 3 hours late. With AI on, Haiku rewrites the sentences, and the rewrite is used only if its numbers match (same check as the Today card). A subscription the push service says is gone is deleted.
- [x] Web Push written from scratch on WebCrypto (`worker/src/webpush.js`: RFC 8291 encryption, RFC 8292 VAPID), checked byte for byte against the RFC's worked example. `public/push-sw.js` shows the notification and opens the app on tap.
- [x] Tests: 172 (24 new: encryption, VAPID signing, sign-up, the schedule and time zones, quiet days, lateness, expired subscriptions, HRV, AI wording, the test push, the phone-side summary). Played end to end locally (wrangler + the production build, with a fake push service).
- [ ] Not verified: a real notification on the owner's iPhone. That needs the deployed Worker with push keys (`worker/README.md` → "Optional: morning push").
- [ ] Owner's setup when wanted: the push keys on the Worker, then Settings → Morning push → Turn on, from the Home Screen app.

Original plan:

- Scheduled morning card and evening review via Web Push (works only for the installed Home Screen app, iOS 16.4+). Requires a daily summary of peptide data on the server, so decide first whether on-open cards are enough.

Assessment (Dec 6, 2026), so the owner can decide:
- **What it would take**: the app asks for notification permission (only from a button tap, an iOS rule) and gives the Worker a push subscription; the Worker gets a VAPID key pair (two more secrets) and a morning cron; the service worker shows the notification. About a day of work.
- **The catch**: the morning note is computed on the phone from data that lives only on the phone. For a push to say anything useful ("down 1.2 lb a week, your ladder rules are met"), the phone would have to upload a daily summary of dose, weight, food and side-effect data to the Worker. Today the Worker holds only Withings / WHOOP data. A push that just says "Good morning, open the app" needs no data upload.
- **Recommendation**: use the on-open "This morning" card for a couple of weeks first. If you find you want a nudge, start with a plain reminder push (no health data leaves the phone), e.g. "Log your weigh-in" at a time you pick, and only add a data summary if that isn't enough.
- **Decided (Dec 7, 2026): (3) full morning note by push.** The phone uploads a small daily summary to the owner's own Worker, which sends the note each morning. Still to confirm: the iPhone's iOS version (needs 16.4+), and the app must be opened from the Home Screen icon to allow notifications.

### Phase 6: Publishing (owner: not now, Dec 7, 2026)

Nothing to build until the owner decides to publish. What's already set up for it: personal mode is a switch (Settings), the app never invents a dose, all data stays on the phone, AI keys stay on a server. The list below is what a public release would still need:

- Accounts, subscriptions (RevenueCat / StoreKit or Stripe), Capacitor wrapper + HealthKit, privacy policy, in-app account deletion.
- Personal mode (dose ladder) off; reconstitution calculator reframed or removed (App Store guideline 1.4.2 has removed calculators from peptide apps).
- Legal review before any public release.

## Decisions made (don't re-ask these)

- **Theme**: dark, navy base, mint accent. Status colors (green / yellow / red) mean status only.
- **Units**: pounds for body weight, grams for food, U-100 syringes.
- **Who it's for**: the owner first; public release maybe later, so don't block it, but don't design for strangers yet.
- **Both jobs equally**: run today's protocol without mistakes, and answer "is it working?".
- **All four daily uses are real**: quick morning check, logging an injection one-handed, several food logs a day, a weekly review.
- **Check-ins**: stop and check in with the owner after each phase.
- **Dose policy (personal mode)**: the owner writes their own titration ladder (the steps and the rules for moving up). The app only checks those rules and reports when they're met ("4 weeks at this dose; your rule says you can move to step 3"). It never invents a dose number. Keep it behind a "personal mode" switch so it can be turned off for any published build.
- **Withings**: the owner's account is more than 5 years old, so the new Withings+ paywall for third-party data sharing doesn't apply (no Withings+ subscription). The scale already syncs into the WHOOP app.
- **Design inspiration**: MyFitnessPal (soft, rounded, friendly) and Pep AI (status summary above the dose list). Use as inspiration, never copy.
- **Layouts approved** (owner, Dec 7, 2026): Food in the tab bar (Library moved to a card in My Stack), the meal-diary Food pages, and the "This morning" card on Today.
- **Proactive delivery** (owner, Dec 7, 2026): full morning push, with a daily summary uploaded to the owner's own Worker. **Publishing**: not now.
- **Food tab layout** (owner, Dec 6, 2026): Food keeps its own tab. Follow MyFitnessPal's diary system (meals on one page, tap a meal to log, search, pick an amount) in our own navy / mint theme; the app stays peptide-first, so Today is still the front page.
- **Phone app first**: skip website-only design rules (state in the URL, SEO, hover-only controls, desktop layouts).
- **Git**: no pull request yet. Pushing branches is fine when asked; merging into `main` deploys to the phone, so only on request. (Dec 7, 2026: the owner asked to merge Phases 0–4, then Phase 5; Dec 8: the food database rebuild.)
- **Storage**: stay on localStorage (not IndexedDB) for now. A year of food logs is about 650 KB, well inside the limit, and a storage move is risky. Revisit if the backup file passes ~2 MB.
- **Food database** (owner, Dec 8, 2026): copy how MyFitnessPal's database is organised (everyday foods first, household measures, popularity order), built from public USDA data; cooked versions rank before raw.
- **Food data**: `peptide:foodlog` (by date: entries with their own calories and macros, plus `complete`), `peptide:myfoods` (your foods and recipes), `peptide:recentfoods` (last 40). An entry keeps its numbers, so editing a food later doesn't rewrite history.
- **Morning push data**: `peptide:push` (on/off, time, the subscription's address, a fingerprint of the last upload). The Worker keeps only the subscription, your time and time zone, and three days of note sentences.
- **Wearable data**: `peptide:body` (Withings weigh-ins), `peptide:wearable` (WHOOP days by date), `peptide:connection` (Worker address, key, sync cursor; the key is stripped from backups).
- **Impeccable**: design hook on; `buildPath` is `code`; DESIGN.md is intentionally **not** compacted (keep the rules readable).

## Open questions

- **Body map left/right**: does "L" on the Sites diagram mean the owner's left (mirror view) or the viewer's left? Ask before changing.
- Deferred design ideas, each needs the owner's OK because it changes layout:
  - one-tap log at the most rested site;
  - one shared Add/Edit sheet with steps;
  - collapsing the BAC water card;
  - "Add to my stack" from a library entry;
  - a color per compound.
- Owner's iOS version (Web Push needs 16.4+; camera quirks vary) and exact Withings scale model (decides which body-composition values exist).
- WHOOP developer access and whether its API terms allow sending data to an AI model.
- Goal settings for the coach: plateau threshold and check-in day (target rate, calorie and protein targets are now in Settings → Nutrition).

## Where the detail lives

- `PRODUCT.md`: who it's for, purpose, principles.
- `DESIGN.md`: the visual system (colors, type, components, motion).
- `peptide-tracker-project.md`: the original brief, v1 build log, deploy runbook.
- `reports/Health app reverse engineering.md`: the research (APIs, algorithms, data model, regulatory notes, the 17 pre-build checks). Notes behind it are in `research_notes/Health app reverse engineering/`.
