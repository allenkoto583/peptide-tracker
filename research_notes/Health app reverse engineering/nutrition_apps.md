# Reverse Engineering Calorie/Macro Trackers (MyFitnessPal, MacroFactor, Cronometer, Lose It) for a React PWA Nutrition Module

> **Source notes (research date 2026-12-06):**
> - Items under **Cited Findings** were checked against the linked page or a search-result summary of it during this session.
> - Items marked **[UNVERIFIED]** come from model background knowledge and were not confirmed. Treat them as leads.
> - Several pages blocked automated fetching with HTTP 403: Cronometer support and MyFitnessPal support. Findings from those sites come from search-result snippets and are labeled that way.
> - Pricing figures from competitor blogs (NutriScan, Nutrola) are flagged as secondary.

## Food databases: sources, verification, duplicates, sizes

### Takeaway
There are two architectures:
- **Crowdsourced at massive scale.** MyFitnessPal has about 18–20.5M entries, mostly user-generated. Lose It is similar.
- **Curated, lab-sourced core plus branded data.** Cronometer uses NCCDB, USDA, CNF and other national databases, plus staff-reviewed submissions. MacroFactor uses a curated, verified database.

For a personal PWA, copy the Cronometer model. Use USDA FDC for generic foods and Open Food Facts or FDC Branded for barcodes. Keep user-created foods separate and flagged.

### Cited Findings
- **MyFitnessPal size:**
  - The US App Store listing claims over 20.5 million foods, including restaurant dishes. MFP's own website says 18 million+ global foods. Older materials say about 14M. — [MFP App Store](https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718); [myfitnesspal.com](https://www.myfitnesspal.com/) (via search summary)
  - Third-party reviews describe the database as "partially verified; majority user-generated." — [Fitia comparison, May 2026](https://fitia.app/learn/article/myfitnesspal-vs-lose-it-vs-fitia-database-comparison/); [calorie-trackers.com review](https://calorie-trackers.com/reviews/myfitnesspal/) (secondary; competitor/review sites)
- **Cronometer lab-analyzed sources:** USDA, NCCDB, CNF (Canadian Nutrient File), NUTTAB (Australia), CoFID (UK), NEVO (Netherlands), IFCDB, and its own CFCD. Cronometer calls these its "lab-analyzed sources which will have the most detailed nutrition information." — [Cronometer Support: Data Sources](https://support.cronometer.com/hc/en-us/articles/360018239472-data-sources) (via search snippet; direct fetch returned 403)
- **NCCDB:** Produced by the University of Minnesota Nutrition Coordinating Center. Cronometer's help page cites over 8,000 foods with data on 70+ nutrients. Cronometer's page attributes curation to the USDA, but NCC's own site says its own experts curate it. — [Cronometer Support](https://support.cronometer.com/hc/en-us/articles/360018239472); [NCC Food & Nutrient Database](https://www.ncc.umn.edu/food-and-nutrient-database)
- **Cronometer barcodes and community data:**
  - Barcode-scanned items come from Nutritionix and the USDA Branded database. These lack the full nutrient profile of USDA/NCCDB entries.
  - Cronometer's Community Database (CRDB) is "curated by our team."
  - Staff review user submissions before they are added.
  - — [Cronometer Support](https://support.cronometer.com/hc/en-us/articles/360018239472) (via snippet); [Cronometer: Accurate databases](https://cronometer.com/features/accurate-databases.html)
- **MyFitnessPal and Nutritionix:** Per a search summary, MFP uses Nutritionix data to add reviewed foods. The source page was not identified, so treat this as weak evidence. — (search summary, MFP database query)
- **Open Food Facts size:** About 3.5M+ products worldwide per a French OFF page. Older press pages say 3M+ in 182 countries. The live count is at the product-count page. — [OFF product count](https://world.openfoodfacts.org/product-count); [OFF press](https://world-hi.openfoodfacts.org/press)
- **Accuracy literature:**
  - **Griffiths et al. 2018** (Public Health Nutrition) compared 5 popular apps against NDSR, the NCC research software. Correlations for energy and macronutrients ranged from 0.73 to 0.96, and app values tended to be lower than NDSR. — [Cambridge / Public Health Nutrition](https://www.cambridge.org/core/journals/public-health-nutrition/article/assessment-of-the-accuracy-of-nutrient-calculations-of-five-popular-nutrition-tracking-applications/456D6CB0961D86CBEA2E868C52DF7ABF)
  - **Evenepoel et al. 2020** (JMIR) compared MyFitnessPal against the Belgian Nubel database. MFP was accurate for energy, macronutrients, sugar and fiber, but not for cholesterol and sodium. — [JMIR 2020;22(10):e18237](https://pmc.ncbi.nlm.nih.gov/articles/PMC7641788)
  - **Evenson & Berens** compared four apps, including MFP and Cronometer, against the ESHA Food Processor using 30 students' 1-day records. Most apps calculated lower energy values. — [PMC10261454](https://pmc.ncbi.nlm.nih.gov/articles/PMC10261454) (via search summary)

### Inferences
- Crowdsourced databases mostly fail on micronutrients (sodium, cholesterol) and on duplicate or user-entered items. Macros for common foods are reasonably accurate. A micronutrient-aware PWA should prefer USDA Foundation, SR Legacy and FNDDS records for generic foods.
- Use a `source` and `verified` flag per food, and rank verified/lab sources first in search. This copies Cronometer's tiering.

### Gaps
- **[UNVERIFIED] MacroFactor:** The composition of its database (staff-verified, no public user submission) was not confirmed from a primary source in this session.
- **[UNVERIFIED] Lose It:** Database size and verification process not checked.
- Whether Griffiths et al. included MFP or Cronometer was not confirmed. The snippet does not name the 5 apps.

## Food/nutrition data APIs available to a small developer

### Takeaway
The zero-cost stack is USDA FoodData Central plus Open Food Facts.
- **USDA FDC:** CC0 license, free key, 1,000 req/hour.
- **Open Food Facts:** ODbL license, no key, 15 product reads/min/IP. It supports bulk dumps.
- **FatSecret Basic** is free, but barcode lookup needs Premier Free, which requires eligibility verification.
- **Edamam** is the cheapest paid option at $14/month.
- **Nutritionix** is expensive (reportedly $499+/month) and no longer has a public free tier.
- **Passio** is token-based.

### Cited Findings
- **USDA FoodData Central:**
  - Needs a data.gov API key on every request. `DEMO_KEY` allows 30 req/hour and 50/day.
  - Default limit is 1,000 requests/hour per IP. Exceeding it blocks the key for 1 hour and returns HTTP 429.
  - Data is public domain under CC0 1.0; FDC asks to be credited.
  - Data types: Foundation, SR Legacy, Survey (FNDDS 2019–2020), Branded (Global Branded Foods Database), Experimental.
  - Endpoints: `GET /food/{fdcId}`, `GET|POST /foods`, `GET|POST /foods/list`, `GET|POST /foods/search`. A Data Downloads page exists at `/download-datasets`.
  - — [FDC API Guide](https://fdc.nal.usda.gov/api-guide/)
- **Open Food Facts:**
  - Product lookup: `GET https://world.openfoodfacts.org/api/v3.6/product/{barcode}.json` (v2 also works).
  - Structured search at `/api/v2/search`. Full-text search is not in v2; it is moving to Search-a-licious.
  - Reads need only a custom User-Agent of the form `AppName/Version (ContactEmail)`.
  - **Rate limits:** 15 req/min/IP for product reads and 10 req/min/IP for search. The docs warn against search-as-you-type. Global limits return HTTP 503.
  - **Licenses:** Database ODbL 1.0, contents DbCL 1.0, images CC BY-SA 3.0.
  - Daily CSV/JSONL exports are at world.openfoodfacts.org/data.
  - — [OFF API docs](https://openfoodfacts.github.io/openfoodfacts-server/api/)
- **FatSecret Platform:** — [FatSecret API Editions](https://platform.fatsecret.com/api-editions)
  - **Basic:** Free, self sign-up. 5,000 calls/day, US-only English dataset. No UPC barcode, no autocomplete, no allergens. Attribution required.
  - **Premier Free:** Unlimited calls; includes UPC barcode, autocomplete, allergens, food images and MCP access. For startups under US$1M revenue and under US$1M raised, non-profits, and students; verification required; attribution required.
  - **Premier:** 62+ countries, 26 languages, white label. Priced per market on request.
  - **Add-ons:** Image recognition and NLP are paid, billed in tiers of 25,000 inputs; 50% off for Premier Free.
  - FatSecret claims 90%+ UPC/EAN barcode coverage globally.
  - The page doesn't mention micronutrients.
- **Edamam Food Database API:** — [Edamam Food Database API](https://developer.edamam.com/food-database-api)
  - **Plans:** Enterprise Basic $14/month (30-day trial, 100,000 calls/month, 50 req/min for food, UPC and autocomplete). Core $69/month (750k calls). Plus $299/month (5M calls). Unlimited is custom priced.
  - UPC/EAN search is in all plans.
  - Basic foods include 28 nutrients.
  - Caching is restricted to protein, fat, net carbs, calories, foodId, label and image.
  - Attribution is mandatory; breach leads to suspension.
  - About 900k–1M foods, including 790k unique UPCs.
- **Nutritionix:** — [NutriScan comparison](https://nutriscan.app/api/compare/nutritionix-api-alternative) (secondary, competitor); [dev.to article](https://dev.to/raviteja_nekkalapu_/most-nutrition-apis-hide-80-of-the-data-behind-paywalls-mine-doesnt-49pl)
  - The public free tier was reportedly removed; only a trial on request remains.
  - Reported plans (as of 2026-11-29): Starter $499/month (≤200 users), MVP $999/month, Unicorn from $1,850/month, billed annually by monthly active users.
  - An older figure was $449/month.
- **Passio Nutrition AI:** Token/credit system. Each call consumes tokens against a monthly allowance, and service stops when tokens run out unless auto-refill is on. — [Passio docs: Token System and Pricing](https://passio.gitbook.io/nutrition-ai/getting-started/token-system-and-pricing)
  - Third-party directories list Starter $25/month, Growth $300, Pro $3,000. Not confirmed on Passio's site. — [Passio FAQ](https://www.passio.ai/faq) (search summary)

### Inferences
- **Recommended PWA stack:**
  1. Bundle or cache a trimmed USDA Foundation + SR Legacy subset (a few MB) in IndexedDB for offline generic search.
  2. Call OFF for barcode lookups. At 15/min/IP from the user's own phone, this is effectively unlimited for one person.
  3. Fall back to an FDC `/foods/search` query on the GTIN for US branded items.
  4. Keep the FDC key out of client code if the repo is public. Otherwise a personal key at 1,000/hour is fine.
- **ODbL obligations:** Credit OFF. Share-alike applies only if you publicly redistribute a derived database. A private personal cache is low risk, but follow the attribution requirement.

### Gaps
- **[UNVERIFIED]** Whether FDC Branded records expose the `gtinUpc` field. The API guide page didn't state it; the field is believed to exist in the Branded schema.
- Nutritionix and Passio pricing is not from official pages.
- FatSecret micronutrient coverage per tier is not stated.

## Barcode scanning in apps and in an iOS Safari PWA

### Takeaway
iOS Safari ships `BarcodeDetector` disabled by default through 27.x, so you need a WASM decoder. The `barcode-detector` npm package (MIT, ZXing-C++ WASM) is a polyfill exposing the standard API. Camera use (`getUserMedia`) inside home-screen standalone PWAs has had recurring WebKit bugs (permission re-prompts, streams stopping on route change, freezes in 17.5.1). Test on the target iOS version.

### Cited Findings
- **BarcodeDetector support:** — [caniuse: BarcodeDetector](https://caniuse.com/mdn-api_barcodedetector)
  - **iOS Safari:** "Disabled by default" in 17.0–27.2; not supported before 17.
  - **macOS Safari:** Disabled by default 17–27.3.
  - **Chrome Android:** Supported.
  - **Chrome desktop:** "Partial" 83–161.
  - **Firefox:** Not supported.
- **barcode-detector (Sec-ant):** — [GitHub: Sec-ant/barcode-detector](https://github.com/Sec-ant/barcode-detector)
  - A ponyfill/polyfill of the Barcode Detection API built on zxing-wasm (ZXing-C++).
  - Fetches the `.wasm` file from jsDelivr by default; `prepareZXingModule` lets you self-host it, which a PWA should do for offline use.
  - `import "barcode-detector/polyfill"` registers it only if no native implementation exists.
  - Supports `ean_13`, `upc_a`, the `retail_codes` shorthand, QR and more. MIT license.
- **iOS standalone PWA camera bugs (WebKit Bugzilla):**
  - getUserMedia didn't work in standalone home-screen apps historically (bug 185448, 2019–2020). — [WebKit Bug 185448](https://bugs.webkit.org/show_bug.cgi?id=185448)
  - Camera permission was revoked on hash change in standalone mode. — [WebKit Bug 215884](https://bugs.webkit.org/show_bug.cgi?id=215884)
  - The stream stopped when the route changed. — [WebKit Bug 212040](https://bugs.webkit.org/show_bug.cgi?id=212040)
  - The camera froze in an installed PWA on iOS 17.5.1. — [WebKit Bug 275527](https://bugs.webkit.org/show_bug.cgi?id=275527)
  - On iOS 17.4.1 some devices got no stream. — [WebKit Bug 273938](https://bugs.webkit.org/show_bug.cgi?id=273938)

### Inferences
- **Implementation:**
  1. `import 'barcode-detector/polyfill'` with a self-hosted wasm.
  2. Create `new BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e']})`.
  3. Feed frames from `getUserMedia({video:{facingMode:'environment'}})` via `detect(videoEl)` on `requestAnimationFrame`, throttled to about 10 fps.
  4. Normalize to GTIN-13: zero-pad UPC-A. Expand UPC-E to UPC-A before padding.
  5. Look up in this order: local cache, then OFF, then FDC Branded.
- **Avoid the iOS bugs:** Keep the scanner on one route with no hash/route change while the stream is live. Stop tracks on close. Always offer a manual "type barcode" fallback.
- **Native apps:** They almost certainly use native scanners (AVFoundation/Vision, ML Kit) and look up GTINs on their servers. This is not documented by the vendors.

### Gaps
- **[UNVERIFIED]** The current maintenance status of html5-qrcode (wraps ZXing-js; development believed to have slowed), Quagga2 (1D only), and the commercial Scandit and STRICH SDKs was not checked this session.
- Whether iOS 18/26 standalone PWAs still re-prompt for camera permission was not confirmed. The bugs above are 2019–2024.

## Energy expenditure: BMR equations, activity multipliers, MacroFactor adaptive TDEE, MFP goals

### Takeaway
MacroFactor is deterministic, back-calculated energy balance:
- Expenditure = logged intake − (energy in trended weight change).
- The initial estimate comes from custom BMR equations plus activity multipliers and stabilizes in about 14–30 days.
- V3 (Oct 2024) uses tissue energy densities of fat 39.5 MJ/kg and lean 7.6 MJ/kg, with mirrored assumptions for gain and loss. It imputes intake on unlogged days and pauses only if more than 3 of 7 days are unlogged.
- Day-to-day updates are about 35% smaller than in V2.

MFP is a static BMR × activity-level goal minus a weekly-goal deficit, stored as a "net" goal. Logged exercise and wearable "calorie adjustments" are added on top.

### Cited Findings
- **MacroFactor core method:** — [MacroFactor: Algorithms and Core Philosophy (updated Oct 10, 2024)](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/)
  - The expenditure algorithm is "purely deterministic." It estimates energy balance from trended weight change converted to calories, plus logged intake.
  - The initial estimate uses custom BMR equations and activity multipliers that separate daily-life activity from purposeful exercise. The coefficients are only shown in images, not text.
  - Stabilizes after about 14–30 days.
  - After gaps it carries forward the last high-confidence expenditure value.
  - Trend weight is a weighted average over a long window with more weight on recent weigh-ins. No formula is published.
- **MacroFactor V3 energy density and asymmetry:** — [MacroFactor: Expenditure V3 (updated Oct 8, 2024)](https://macrofactor.com/expenditure-v3/)
  - Fat is about 39.5 MJ/kg (about 4,282 kcal/lb). Lean tissue is about 7.6 MJ/kg (about 824 kcal/lb).
  - The "3,500 kcal rule" implicitly assumes weight change is about 78% fat and 22% lean.
  - V2 assumed gaining X lb implied a smaller surplus than losing X lb implied deficit. V3 mirrors the two. The asymmetry produced about an 80 kcal/day overestimate at stable weight.
  - V3 estimates land about 0–130 kcal/day lower than V2's.
- **MacroFactor V3 responsiveness and accuracy:** — [Expenditure V3](https://macrofactor.com/expenditure-v3/)
  - Day-to-day updates are about 35% smaller.
  - It detects real trend reversals 1–5 days sooner.
  - About 10% more accurate overall: weekly weight-change prediction errors are about 15% smaller and monthly about 5% smaller.
  - It dampens water-weight false signals (carbs, sodium, creatine, menstrual cycle). The damping math is not published.
- **MacroFactor missing logs (V3):** — [Expenditure V3](https://macrofactor.com/expenditure-v3/)
  - V2 paused updates when 2 or more days in a 7-day period were unlogged.
  - V3 pauses only when more than 3 days in 7 are unlogged.
  - V3 imputes intake on unlogged days with about 13% average error; over 90% of errors were under 30%.
  - With 50% of nutrition data randomly deleted, results stayed close to the full-data run.
  - Partial logging is still discouraged.
- **MacroFactor data requirements for check-in adjustments:** Nutrition logged on at least 4 of every 7 days (7 ideal). Weight logged at least once per 7 days (3 or more ideal). — [MacroFactor Help #222](https://help.macrofactorapp.com/en/articles/222-how-does-macrofactor-make-adjustments-for-a-weight-gain-or-weight-loss-goal)
- **MacroFactor smoothing in recommendations:** A 3-week stall implying a 500 kcal expenditure drop might change recommendations by only 200–300 kcal. Confidence becomes high after 3–4 weeks of consistent data. Adjustments can be under 10 kcal/week. — [MacroFactor Help #222](https://help.macrofactorapp.com/en/articles/222-how-does-macrofactor-make-adjustments-for-a-weight-gain-or-weight-loss-goal)
- **MacroFactor step data:** Optional Step-Informed Updates feed activity/step data directly into expenditure. — [MacroFactor: Expenditure Modifiers](https://macrofactor.com/expenditure-modifiers/) (via search summary; not fully fetched)
- **MacroFactor validation:** Accuracy is validated against metabolic-chamber measurements. — [MacroFactor: Algorithm Accuracy](https://macrofactor.com/algorithm-accuracy/) (via search summary)
- **Hacker's Diet trend method:** — [The Hacker's Diet: Signal and Noise](https://www.fourmilab.ch/hackdiet/e4/signalnoise.html)
  - Trend = exponentially smoothed moving average with smoothing constant 0.9, roughly equal to a 20-day simple moving average. This is equivalent to `T_t = T_{t−1} + 0.1·(W_t − T_{t−1})`.
  - Daily deficit = (weekly trend change in lb) × 3,500 / 7.
  - Example: 1.7 lb/week ≈ 850 kcal/day.
  - The spreadsheet version uses a least-squares line fit through the trend.
- **MyFitnessPal goals:**
  - The weekly loss or gain goal sets a daily deficit or surplus, and the goal is a **Net Calorie** goal. Logged exercise calories are added, so you can eat more that day. — [MFP Support: Why do my calorie goal change when I log exercise](https://support.myfitnesspal.com/hc/en-us/articles/360032623851-Why-do-my-daily-nutrient-values-and-my-calorie-goal-change-when-I-log-exercise) (via search snippet; direct fetch 403)
  - **Calorie Adjustment:** If a synced partner's full-day burn differs from MFP's original estimate for the day, MFP adjusts the net goal. The value is recalculated on each sync. By default only positive adjustments are shown. — [MFP Support: Calorie Adjustment](https://support.myfitnesspal.com/hc/en-us/articles/360032623871-What-is-the-Calorie-Adjustment-in-my-Exercise-Diary) (via snippet); [MFP community moderator](https://community.myfitnesspal.com/en/discussion/comment/48765072)
  - Premium users can turn exercise calories off under Goals > Exercise calories. — [MFP community](https://community.myfitnesspal.com/en/discussion/comment/48754058) (forum)

### Inferences
Reimplementation sketch. MacroFactor's exact smoothing math is proprietary, so this follows its published principles.

1. **Trend weight:** EMA with α = 0.1 (Hacker's Diet). For a missing day, impute `W_t` by linear interpolation or carry `T` forward.
2. **Energy per kg of trend change:**
   - Use `ρ = f·9,440 + (1−f)·1,816` kcal/kg, where 39.5 MJ/kg = 9,440 kcal/kg and 7.6 MJ/kg = 1,816 kcal/kg.
   - With f = 0.78 this gives about 7,760 kcal/kg, close to the 7,700 rule.
   - Use the same ρ for gain and loss, per V3.
3. **Raw expenditure over a rolling window** (e.g. 14–21 days): `raw = mean(intake_d) − ρ·(T_end − T_start)/N`.
   - For unlogged days, impute intake (e.g. as the mean of logged days, or the target) rather than 0.
   - Skip the update if more than 3 of the last 7 days are unlogged.
   - Exclude days the user did not mark "complete."
4. **Smoothed estimate:** `E_t = E_{t−1} + k·(raw − E_{t−1})` with k ≈ 0.05–0.1, plus a daily change clamp. Seed `E_0` = Mifflin-St Jeor × activity factor.
5. **Weekly check-in:** `target = E + (goalRate%BW × weight × ρ)/7`, then apply macro rules.

### Gaps
- **[UNVERIFIED – standard published equations, not fetched this session]**
  - **Mifflin-St Jeor (1990):** BMR = 10·kg + 6.25·cm − 5·age + 5 (men) / −161 (women).
  - **Katch-McArdle:** BMR = 370 + 21.6·LBM(kg).
  - **Common activity multipliers:** 1.2, 1.375, 1.55, 1.725, 1.9.
- **[UNVERIFIED] MyFitnessPal formula details:** Which BMR equation MFP uses, its activity-level factors, and the minimum calorie floors (believed to be about 1,200 women / 1,500 men). The official "How does MFP calculate my initial goals" page returned 403. — [MFP Support (blocked)](https://support.myfitnesspal.com/hc/en-us/articles/360032625391-How-does-MyFitnessPal-calculate-my-initial-goals)
- MacroFactor's trend weight formula, window length and update gain are not published. The custom BMR coefficients exist only as images.
- **[UNVERIFIED]** Cronometer's energy-target method (selectable BMR equation, activity level and exercise) was not checked.

## Macro target setting per goal

### Takeaway
MacroFactor coached programs:
- Goal rate is set as % body weight per week; calories = expenditure ± deficit or surplus.
- Protein scales with lean mass (four levels, boosted by training type).
- Fat has a physiological floor; carbs and fat follow one of four program styles.
- Weekly check-ins are adherence-neutral: each week is self-contained, with no "make-up" of overeating.

MFP uses percentage macro goals (Premium for grams). Cronometer was not verified.

### Cited Findings
- **MacroFactor goal rate:** — [MacroFactor Help #222](https://help.macrofactorapp.com/en/articles/222-how-does-macrofactor-make-adjustments-for-a-weight-gain-or-weight-loss-goal)
  - Set as % body weight per week (examples: 0.5% and 1%). Absolute loss shrinks as weight drops: 0.5%/week is 1 lb/week at 200 lb and 0.9 lb/week at 180 lb.
  - Examples: losing 1 lb/week ≈ 500 kcal/day deficit; gaining 0.5 lb/week ≈ 180 kcal/day surplus.
  - Target = expenditure − deficit, e.g. 2,500 − 500 = 2,000 kcal.
- **MacroFactor protein:** — [MacroFactor Help #222](https://help.macrofactorapp.com/en/articles/222-how-does-macrofactor-make-adjustments-for-a-weight-gain-or-weight-loss-goal)
  - Scales with lean mass, estimated from weight and the selected body-composition category.
  - Levels are low, medium, high and very high.
  - Exercise type raises it: lowest for non-exercisers, higher for aerobic exercisers, highest for resistance training.
- **MacroFactor program styles:** High-Carb/Low-Fat, Balanced, Low-Carb/High-Fat, Keto. The first three keep a consistent fat:carb energy ratio. No numeric ratios are given. — [MacroFactor Help #222](https://help.macrofactorapp.com/en/articles/222-how-does-macrofactor-make-adjustments-for-a-weight-gain-or-weight-loss-goal); [MacroFactor Help #91 Program styles](https://help.macrofactorapp.com/en/articles/91-program-styles)
- **MacroFactor fat floor:** Fat is not reduced below a minimum needed for normal physiology (hormones, fat-soluble vitamins). Once at the floor, further cuts come from carbs. When calories are very low, fat is protected first, then protein, then carbs. — [MacroFactor Help #222](https://help.macrofactorapp.com/en/articles/222-how-does-macrofactor-make-adjustments-for-a-weight-gain-or-weight-loss-goal); [Algorithms & Core Philosophy](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/)
- **MacroFactor check-in modes:** — [Algorithms & Core Philosophy](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/)
  - Coached is the default. Collaborative adjusts the weekly calorie budget while the user sets macros.
  - Adjustments are "adherence-neutral": they depend on logged intake and weight change, not on hitting targets.
  - Overeating isn't "made up for" the next week.
- **MacroFactor energy constants:** 4 kcal/g protein and carbs, 9 kcal/g fat. — [MacroFactor Help #222](https://help.macrofactorapp.com/en/articles/222-how-does-macrofactor-make-adjustments-for-a-weight-gain-or-weight-loss-goal)

### Inferences
- **PWA algorithm:**
  1. `protein_g = LBM_kg × level_factor(training)`
  2. `fat_g = max(fatFloor_g, styleFatShare × (kcal − protein_g×4) / 9)`
  3. `carb_g = (kcal − protein_g×4 − fat_g×9) / 4`
  4. Recompute at a weekly check-in, never mid-week.
- The factor values (e.g. about 1.6–2.6 g/kg LBM) and the fat floor (e.g. about 0.5 g/kg or 20% of kcal) must be chosen by the developer. MacroFactor does not publish them.

### Gaps
- MacroFactor's numeric protein multipliers, fat floor, style ratios and allowed goal-rate range are not published in the pages retrieved.
- **[UNVERIFIED]** MyFitnessPal's default split (believed to be 50% carbs / 20% protein / 30% fat) and Premium gram/day-of-week goals.
- **[UNVERIFIED]** Cronometer's macro target options.

## Logging UX data model

### Takeaway
No vendor publishes its schema. The model below is a synthesis of observed features plus the needs of an adaptive-TDEE engine. The key requirements are per-day completeness flags, immutable nutrient snapshots and versioned goals.

### Cited Findings
- MacroFactor's algorithm depends on day-level logging completeness: it pauses when more than 3 of 7 days are unlogged and imputes intake on unlogged days. Partial logging is discouraged. — [Expenditure V3](https://macrofactor.com/expenditure-v3/)
- MFP stores the goal as a "Net Calorie" goal, and exercise entries modify that day's allowance. — [MFP Support](https://support.myfitnesspal.com/hc/en-us/articles/360032623851-Why-do-my-daily-nutrient-values-and-my-calorie-goal-change-when-I-log-exercise) (via snippet)

### Inferences
Proposed IndexedDB schema:

- `Food { id, source: 'usda'|'off'|'fatsecret'|'user'|'recipe', sourceId, gtin?, name, brand?, per100g: {kcal, protein, carb, fat, fiber, sugar, sodium, ...micros}, servings: [{label, grams}], verified, updatedAt }`
- `Recipe { id, name, ingredients: [{foodId, grams}], yieldGrams, servings }` computes per-100 g values when saved.
- `SavedMeal { id, name, items: [{foodId, grams|servingIdx, qty}] }`
- `LogEntry { id, date (local YYYY-MM-DD), meal, foodId? | quickAdd {kcal, p, c, f}, qty, servingIdx|grams, nutrientsSnapshot, createdAt }`
  - Snapshot the nutrients so later food edits don't rewrite history.
- `DayMeta { date, completed, weightKg?, steps?, notes }`
- `ExerciseEntry { date, kcal, source }` is used only if you want MFP-style net goals.
- `Goal { effectiveFrom, kcal, protein, carb, fat, mode: 'coached'|'manual', goalRatePctBW }` is versioned.
- `ExpenditureEstimate { date, value, rawValue, confidence }`
- **Features:**
  - "Copy yesterday/meal" clones entries.
  - Recent/frequent foods are an aggregate over LogEntry.
  - A streak counts consecutive `completed` days.

### Gaps
- **[UNVERIFIED]** Vendor feature details (MFP Quick Add/"Remember meal"/recipe URL import, Cronometer "mark day complete"/Oracle, MacroFactor AI describe/label scan) were not confirmed this session.

## Premium vs free split and pricing (2025–2026)

### Takeaway
US list prices:

| App | Free tier | Paid pricing |
|---|---|---|
| MacroFactor | None (trial only) | $11.99/mo, $47.99 per 6 mo, $71.99/yr |
| MyFitnessPal | Yes; barcode scan is paid | Premium $19.99/mo or $79.99/yr; Premium+ $24.99/mo or $99.99/yr (adds meal planner) |
| Cronometer | Generous (full micronutrients, with ads) | Gold about $49.99/yr (sources conflict) |
| Lose It | Yes; scanner reportedly paid for new accounts as of April 2026 | Premium reportedly rose from $39.99 to $79.99/yr in 2026 |

### Cited Findings
- **MacroFactor:**
  - App Store US: $11.99 monthly, $47.99 six months, $71.99 annual. No free tier, trial only. — [MacroFactor App Store](https://apps.apple.com/us/app/-/id1553503471)
  - Legacy subscribers active before Jan 1, 2026 get free MacroFactor Workouts through Jan 12, 2027. After that, a bundle is $89.99/yr. — [MacroFactor Workouts price](https://macrofactor.com/workouts/price/)
- **MyFitnessPal:**
  - Premium $79.99/yr or $19.99/mo. Premium+ $99.99/yr or $24.99/mo ($8.34/mo billed annually). — [MFP Premium+](https://www.myfitnesspal.com/premium-plus); [MFP Premium](https://Myfitnesspal.Com/premium)
  - Barcode Scan and Meal Scan are Premium features. — [MFP Premium](https://Myfitnesspal.Com/premium)
  - Premium+ adds the Meal Planner. — [NutriScan](https://nutriscan.app/blog/posts/myfitnesspal-premium-vs-premium-plus-2026-better-buy-54197a821f) (secondary)
  - The year the scanner went behind the paywall is cited as 2023 by one third-party source; it is commonly reported as 2022. The sources conflict. — [FitBudd](https://www.fitbudd.com/post/myfitnesspal-app-cost) (secondary)
- **Cronometer:**
  - Gold is most commonly $49.99/yr. Monthly is reported at $8.49, $8.99 or $10.99, and one rival lists $59.88/yr. The official Gold page returned no prices. — [Cronometer Gold](https://cronometer.com/gold); [Nutrola](https://nutrola.app/en/blog/how-much-does-cronometer-cost-now-2026) (secondary)
  - The free tier keeps the micronutrient database, targets and diary, with ads. Gold adds ad removal, custom charts, a fasting timer and more customization. — [Cronometer App Store](https://apps.apple.com/nz/app/id1145935738?l=en-au); [Nutrola](https://nutrola.app/en/blog/is-cronometer-free-2026) (secondary)
- **Lose It:**
  - Premium reportedly rose from $39.99/yr to $79.99/yr in 2026. — [NutriScan](https://nutriscan.app/blog/posts/lose-it-pricing-2026-free-vs-premium-2b4e921555) and [Nutrola](https://nutrola.app/en/blog/why-did-lose-it-increase-their-price) (secondary, competitor blogs)
  - The barcode scanner reportedly moved behind Premium for most new accounts, citing an April 2026 Help Center update. The App Store listing still advertises a barcode scanner. — [NutriScan](https://nutriscan.app/blog/posts/lose-it-pricing-2026-free-vs-premium-2b4e921555); [Lose It App Store](https://apps.apple.com/us/app/lose-it-calorie-counter/id297368629?uo=4)

### Inferences
- The market trend for 2025–2026 is to paywall barcode scanning (MFP, and reportedly Lose It). Building a scanner into a personal PWA with OFF and FDC replaces the most commonly paywalled feature at no cost.

### Gaps
- Cronometer and Lose It prices are not confirmed from official pricing pages. Regional App Store prices differ.
