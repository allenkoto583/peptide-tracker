# Peptide and GLP-1 Tracker Apps: Feature Teardown, PK Modeling, and Regulatory Risk of AI Dose Recommendations

> **Research status / reliability note (read first).** Research ran on 2026-12-06 in two passes: a first pass
> stopped by a tool usage limit, and a second pass (about 25 web calls) that verified most earlier items.
> Tags used below:
> - **[Verified]**: confirmed in this session from a fetched page, a search-result summary of the named source, or
>   text pulled from the FDA label PDF.
> - **[Background, not re-verified]**: a well-documented fact cited to its canonical URL but not re-fetched in this
>   session. Few of these remain, and each one is marked.
> - **Vendor-authored**: most "best peptide tracker" roundups are written by competing app makers, and each one
>   ranks its own app highly. App Store rating counts change over time, and different pages captured them on
>   different dates.

## 1. What are the top peptide-tracker and GLP-1-tracker apps, and what do they do?

### Takeaway
**GLP-1:** Shotsy leads by a wide margin (about 23–31K ratings, 4.8★). Glapp is the strongest free specialist. Pep and MeAgain round out the top tier. All of them share the same core: shot schedule and reminders, site rotation, weight and goals, side effects, nutrition, Apple Health import, and an **estimated medication-level curve**.
**Peptides:** by rating volume the top three are **Peptide Tracker (Log & Reminder) by Flat Six Labs** (4.9★, about 1.9K–3.3K ratings, free), **Peptide Tracker & Calculator** (4.8★, about 509), and **Regimen** (4.8★, about 375, also on Android). Close behind are PepTracker: Dose Log (4.7★, about 437–469, with AI), PeptIQ (4.7★, about 609, with AI and bloodwork) and OptiPin (4.7★, about 155–188, with PK curves and AI summaries). The newer, deeper apps now add **PK level curves, bloodwork/OCR, Apple Health sync, and AI summaries or chat**. Several apps **removed their reconstitution or dose calculators in 2025–2026 to comply with App Store Guideline 1.4.2.**

### Cited Findings

**GLP-1 trackers**
- **Shotsy** [Verified]:
  - Supports semaglutide (Ozempic, Wegovy, Wegovy pill, Rybelsus), tirzepatide, liraglutide and dulaglutide.
  - Shows **estimated medication levels over time**, "based on peer-reviewed clinical data."
  - Logs side effects, weight, calories, protein and water. Has schedules, countdowns and reminders. Site-rotation logging is in the free tier.
  - **Imports weight, calories, protein and water from Apple Health.**
  - Stores data on the device and syncs it through iCloud.
  - Free with in-app purchases. US prices run about USD 5–9 per month or USD 39.99 per year.
  - Disclaimer: "not intended to provide any medical guidance or advice."
  - Sources: [App Store: Shotsy](https://apps.apple.com/us/app/-/id6499510249); [AlternativeTo](https://alternativeto.net/software/shotsy/about/)
- **Shotsy rating** [Verified, secondary sources that conflict]:
  - An app-intelligence site lists 4.84/5 from 23.2K users (data as of May 2026). It also reports user friction after core features moved behind a subscription paywall. — [marlvel.ai Shotsy audit](https://marlvel.ai/api/llm/apps/health-fitness/com-everyday-shottracker)
  - LynkDose's roundup lists 4.8★ (about 31,000 ratings) at USD 9.99–19.99 per month, with no reconstitution calculator or inventory. It calls Shotsy "the most established" app. — [LynkDose: 24 apps compared](https://lynkdose.com/blog/best-peptide-tracker-app/)
  - No source found describes any Shotsy AI feature.
- **Glapp** [Verified]:
  - The **Medication Levels** tool is free and is the app's flagship feature.
  - It covers tirzepatide (Mounjaro, Zepbound) and semaglutide (Ozempic, Wegovy).
  - Its site shows 4.9★ from user reviews.
  - Related posts mention cycle tracking and side-effect tracking.
  - The premium **"Glapp Max"** tier adds "Milestones and Predictions."
  - Available on iOS and Android.
  - Sources: [Glapp blog: medication levels](https://glapp.io/blog/understanding-your-glp1-medication-levels/); [Google Play: Glapp](https://play.google.com/store/apps/details?id=io.glapp); [Trustpilot](https://ca.trustpilot.com/review/glapp.io)
- **Pep** [Verified]: shot scheduling and reminders, progress logging, nutrition, side-effect notes. A membership unlocks all features. — [App Store: Pep](https://apps.apple.com/us/app/glp-1-tracker-pep/id6504788281)
- **MeAgain** [Verified, vendor-authored]:
  - Calls itself "best all-in-one GLP-1 tracker app in 2026" and claims 4.8★ from 16K+ ratings.
  - Has an **AI companion character, "Capy."**
  - Sources: [MeAgain roundup](https://meagain.com/best-glp-1-tracker-apps); [MeAgain vs Glapp](https://meagain.com/alternatives/glapp); [MeAgain vs Pep](https://meagain.com/alternatives/pep)
- **Other GLP-1 apps with AI** [Verified, store listings only]: BetterAgain ("AI Companion that gives guidance based on logs"), Dose AI (AI meal logging), GLP AI. — [App Store: BetterAgain](https://apps.apple.com/app/id6757896774)

**Peptide trackers** (ratings and prices mostly from [LynkDose's 24-app comparison](https://lynkdose.com/blog/best-peptide-tracker-app/), vendor-authored, plus App Store pages fetched directly)
- **Peptide Tracker (Log & Reminder)** by Flat Six Labs LLC [Verified, App Store page fetched]:
  - **Rating:** 4.9★ from **3.3K ratings**. LynkDose reported 1,874 ratings at an earlier date.
  - **Price:** free with no paywall. In-app purchases are optional "Founding Member" tiers (USD 20–80) and a USD 5 tip.
  - **Features:**
    - Protocol builder with **titration steps**
    - Dose logging, site tracking and a history calendar
    - Inventory for vials, pens, BAC water and supplies
    - Reminders and a weekly checklist
    - Weight, progress photos and **symptom tracking**
    - "Pulse" health dashboard
    - Household mode (protocols for other people)
    - Community Q&A
    - "Peptide Assistant" for education
  - **Apple Health (read-only):** weight, measurements, blood pressure, resting heart rate, HRV, sleep, steps, active energy and nutrition.
  - **Level curve:** an **"estimated plasma level curve based on your logged doses and the compound's half-life."**
  - **No calculator:** version 3.1.0 (Oct 30, 2025 or 2026; the page shows no year) **"no longer calculates doses or draws."** Earlier versions had vial calculation tools.
  - **Disclaimers:** "for tracking and education only." Estimated plasma levels "are not medical guidance."
  - Source: [App Store: Peptide Tracker Log & Reminder](https://apps.apple.com/us/app/peptide-tracker-log-reminder/id6763939355)
- **PepTracker: Dose Log** (developer Jayven Villagomez Peredo) [Verified, App Store page fetched]:
  - **Rating:** 4.7★ from 469 ratings.
  - **Price:** free tier capped at 3 protocols and 30 days of weight history. Premium is USD 7.99 per month, USD 47.99 per year, or USD 79.99–99 lifetime.
  - **Compounds:** semaglutide, tirzepatide, **retatrutide**, BPC-157, TB-500 and TRT.
  - **Schedules:** many types, including cycling, every-other-day and every-X-days.
  - **Inventory:** vial doses left and days left, plus refill reminders.
  - **Calendar:** Apple and Google Calendar sync.
  - **Body tracking:** weight, body fat, lean mass, six body measurements and CSV export.
  - **Premium extras:** mood and energy check-ins, and **Apple Health two-way sync** for weight, body fat and waist.
  - **AI:** "**PepGuide**" builds a protocol from text or a photo and answers questions about the user's logs and about peptides. "**PepPulse**" writes an AI weekly summary with consistency and mood/energy trends. Both are Premium with a monthly allowance.
  - **No calculator:** the release notes say **the Calculator tab was removed in v1.20 "to meet App Store guidelines."**
  - **Disclaimer:** the app "does not provide medical advice, diagnosis or treatment, and it does not calculate or recommend doses."
  - Source: [App Store: PepTracker](https://apps.apple.com/us/app/peptracker-dose-log/id6747189889)
- **OptiPin** (Vitaloom LTD) [Verified, App Store page fetched]:
  - **Rating:** 4.7★ from 188 ratings. Age rating 16+ ("medical treatment information").
  - **Price:** USD 4.99 per month, USD 19.99–39.99 per year, or USD 79.99 lifetime.
  - **AI:** "**OptiInsight**" AI health summaries sold as **per-use credits** (USD 1.19 each), including longitudinal bloodwork analysis.
  - **Compounds:** peptides, TRT, anabolics and GLP-1s; 200+ compounds plus custom ones.
  - **Schedules:** cycle-off support and site rotation.
  - **Bloodwork:** entered by photo or by hand, or imported from Apple Health.
  - **Inventory:** discard dates and low-stock alerts.
  - **Level curves:** **PK concentration estimates for testosterone, DHT, E2, GLP-1s (semaglutide, tirzepatide, retatrutide) and 40+ other compounds, "adjusted against bloodwork when available."**
  - **Other:** Apple Watch app, widgets, progress photos, **PDF summaries for doctors**. On-device storage, no account, optional encrypted iCloud backup.
  - **Disclaimer:** "does not recommend or suggest doses."
  - Source: [App Store: OptiPin](https://apps.apple.com/us/app/id6745631936)
- **Other apps in the LynkDose comparison** [Verified, vendor-authored]:
  - **PeptIQ:** USD 19.99–24.99 per month, 4.7★ (609). AI; Whoop and Oura integration; bloodwork from Quest, LabCorp and Function.
  - **Peptide Tracker & Calculator:** 4.8★ (509). "Deepest vial inventory"; CSV bloodwork import.
  - **Regimen:** USD 39.99 per year, 4.8★ (375). Android too; 200+ compounds; **half-life curves**; 50+ bloodwork markers. Its Google Play listing claims 30,000+ downloads.
  - **Peptify:** 4.2★ (21). **Two-compartment PK model**, PubMed citations, provider reports, bloodwork OCR.
  - **Dose Track:** 4.9★ (24). "Pulse AI", dose simulator, bloodwork OCR.
  - **Protocol:** 5.0★ (9), USD 39.99–59.99 per year. 6 AI tools, PK modeling, 3D body map, two-way Apple Health.
  - **Peptide AI: Stack Intelligence:** 4.4★ (64). Evidence grading; reads 36 biomarkers from a PDF.
  - **Smart Peptide Tracker:** USD 34.99 lifetime, 4.7★ (146).
  - **My Pep Calc:** a **web PWA** with half-life charts and AI.
  - Sources: [LynkDose](https://lynkdose.com/blog/best-peptide-tracker-app/); [Google Play: Regimen](https://play.google.com/store/apps/details?id=com.regimen.app)
- **LynkDose's own calculator removal** [Verified, vendor-authored]: LynkDose says "Apple's App Review Guideline 1.4.2 required us to remove [the in-app dose calculator] in version 1.5.5." The same page says it lets users manage 2–10+ compounds and has an AI that "takes actions." — [LynkDose](https://lynkdose.com/blog/best-peptide-tracker-app/)
- **Other 2026 roundups** (all vendor-authored, not fetched): one says no consensus winner exists. Flat Six's Peptide Tracker is the usual free pick. Smart Peptide Tracker is the usual Android pick. StackLogR and OptiPin are the privacy picks. Protocol, Peptify and Regimen are the "depth" picks. **Shotsy is the default for GLP-1-only users.** — [Alethea](https://aletheahealth.ai/best-peptide-tracker-apps); [PeptideIQ](https://peptideiq.io/blog/best-peptide-app); [Protocol](https://protocolapp.health/guides/best-peptide-tracking-apps-2026); [MyPepCalc](https://www.mypepcalc.com/learn/tracking/best-peptide-tracker-apps-2026); [StackLogR](https://stacklogr.com/blog/best-peptide-tracker-apps/); [OptiPin](https://optipin.app/best-peptide-tracker-app); [DoseMap](https://dosemap.app/guides/best-peptide-tracker-apps)
- **Retatrutide support** [Verified, store listings]:
  - "The Compound" offers titration schedules, injection logs and side-effect tracking. It notes that retatrutide is Phase 3 and not FDA-approved, and supports it "for research purposes only."
  - PepTracker and OptiPin also support retatrutide.
  - Source: [App Store: The Compound](https://apps.apple.com/app/id6762317669)
- **Apps with AI described as educational or research aids** [Verified, store listings]: PeptidePal ("educational AI advisor"; LynkDose says it has not been updated since Feb 2026, 3.4★ from 5 ratings) and Prof. Peptide ("AI research assistant"). — [PeptidePal](https://apps.apple.com/us/app/6762102880); [Prof. Peptide](https://apps.apple.com/app/id6761995269)

### Inferences
- **Feature matrix compared with the user's PWA.** The user's app already has: library, stack and doses, reconstitution/units calculator, cycles, off-cycle rest, site rotation, dose log, and BAC water tracker.

  | Feature | Shotsy | Glapp | Flat Six Peptide Tracker | PepTracker | OptiPin | User's app |
  |---|---|---|---|---|---|---|
  | Dose log + reminders | Y | Y | Y | Y | Y | log Y / reminders ? |
  | Site rotation | Y | ? | Y | ? | Y | Y |
  | **Estimated level curve** | **Y** | **Y** | **Y** | N | **Y** (+bloodwork calibration) | **missing** |
  | Titration steps in protocol | ? | ? | **Y** | templates | ? | **missing** |
  | Weight / body measurements | Y | Y | Y | Y (6 measures) | Y | **missing** |
  | Symptom / side-effect log | Y | Y | Y | mood and energy | ? | **missing** |
  | Nutrition (protein, water) | Y | ? | via Apple Health | N | via Apple Health | **missing** |
  | Apple Health | import | ? | read (many types) | two-way | read | **missing** (PWA limit) |
  | Bloodwork | N | N | ? | N | **Y** | **missing** |
  | Progress photos | ? | ? | Y | ? | Y | **missing** |
  | Doctor PDF / CSV export | ? | ? | export on request | CSV | **PDF + CSV** | **missing** |
  | AI | N | N | "Assistant" (unclear) | **PepGuide + PepPulse** | **OptiInsight** | **missing** |
  | Recon/dose calculator | N | N | **removed** | **removed** | ? | **Y** |
  | Inventory/vials | N | N | Y | Y | Y | partial (BAC water) |
- The leaders have three layers the user's app lacks:
  1. A **body/outcome layer**: weight, measurements, symptoms, mood/energy, photos, bloodwork.
  2. A **PK level curve** that links doses to outcomes.
  3. **Clinician-facing export** (PDF).
- AI in this market falls into three types, and none of them gives a dose number:
  1. Summaries: PepPulse, OptiInsight.
  2. Q&A grounded in the user's own logs: PepGuide.
  3. Educational chat: PeptidePal, Prof. Peptide.
- **Calculator removals are a strong signal.** Three or more apps removed calculators citing App Store rules or Guideline 1.4.2. The user's reconstitution calculator would be a review risk if the app were ever packaged for the App Store. It is not an issue for a self-hosted PWA, which App Review never sees.
- **PWA caveat** [Background, not re-verified]: web apps cannot read Apple HealthKit. Integration would need a CSV/XML import from the Health export, an iOS Shortcuts bridge, or a native wrapper. Web Push on iOS works only for PWAs installed to the home screen (iOS 16.4+).

### Gaps
- Absolute App Store chart ranks are not available. Rating counts come from pages captured on different dates and disagree; for example, Flat Six shows 3.3K ratings on its App Store page but 1,874 in LynkDose's roundup.
- No Reddit threads were retrieved; searches returned only store listings. User sentiment comes only from the Shotsy audit site and vendor roundups.
- The PepAI app (id6771703417) has too little listing detail to place.
- Pep's and MeAgain's ratings and pricing were not confirmed beyond vendor claims.

## 2. How do apps estimate circulating drug levels from injection history (PK modeling)?

### Takeaway
Glapp says outright that it uses a **one-compartment model with first-order absorption and elimination (the Bateman function)**, summed over every logged dose. Its parameters (half-life, Tmax, bioavailability) come from FDA reviews and published literature. Shotsy, Flat Six, OptiPin, Regimen and Protocol all show similar "estimated level" curves. Peptify advertises a two-compartment model. OptiPin calibrates against bloodwork. Every app labels the curve as an estimate, not a measurement.

### Cited Findings
- **Glapp** [Verified]:
  - Uses a "one-compartment pharmacokinetic model with first-order absorption and elimination ... the same framework used in FDA drug reviews."
  - Inputs per drug are half-life, Tmax and bioavailability. Tirzepatide half-life is about 5 days; semaglutide uses "slightly different parameters."
  - The curve shows absorption, peak and elimination for each dose. Doses stack, and steady state arrives around weeks 4–5.
  - Glapp suggests overlaying symptoms on the curve: **nausea tends to cluster in days 1–3 after injection, while levels rise; hunger and food noise return in days 4–7, as levels fall toward trough.** It suggests bringing trough levels to provider discussions.
  - Disclaimer: "a well-informed estimate, not a measurement," based on population averages.
  - Source: [Glapp blog](https://glapp.io/blog/understanding-your-glp1-medication-levels/)
- **Shotsy** says its charts are based on peer-reviewed clinical data and are for tracking and education. The exact equation is not published. [Verified] — [App Store: Shotsy](https://apps.apple.com/us/app/-/id6499510249)
- **Open-source reference implementation** [Verified]: **glp1-pk**, a TypeScript library (MIT license, zero dependencies).
  - Single-dose formula: `c(Δ) = D · kA/(kA − kE) · (e^(−kE·Δ) − e^(−kA·Δ))`, where `kE = ln2 / t½`.
  - kA is **solved numerically from Tmax by bisection**; there is no closed form.
  - When kA ≈ kE, it falls back to the L'Hôpital limit `D·kE·Δ·e^(−kE·Δ)`.
  - Converts to concentration with `C = absorbedMg / Vd`, and to nmol/L using molar mass.
  - Sums doses by superposition (`levelAt`). `sampleLevelSeries` returns `{t, mg}` points (example: 200 points over 14 days).
  - Includes semaglutide (t½ about 1 week; 89% SC bioavailability; about 0.8% oral), liraglutide (t½ about 13 h) and dulaglutide. No tirzepatide or retatrutide values are given in the article.
  - Has 16 tests but no clinical validation. The author calls it "not a dosing tool."
  - Sources: [dev.to write-up](https://dev.to/navidmosleminiya/i-modeled-glp-1-pharmacokinetics-in-typescript-and-open-sourced-it-1167); [GitHub: glp1-pk](https://github.com/navidmosleminiya/glp1-pk)
- **Another estimator (simple.life)** [Verified] says its levels are "theoretical models based on established pharmacokinetic principles" that "do not reflect real-time blood plasma levels," and that the tool "should not be used to make clinical decisions or adjust your treatment." It cites the Ozempic and Mounjaro labels. — [simple.life](https://simple.life/glp-medication-level-estimates)
- **Semaglutide (Wegovy label, revised 03/2026)** [Verified from label text]:
  - SC absolute bioavailability is **89%**. Maximum concentration is reached **1 to 3 days post dose**.
  - Elimination **half-life about 1 week**. Semaglutide stays in circulation **5–7 weeks** after the last dose. Apparent clearance is about 0.05 L/h.
  - Average steady-state concentration is about 75 nmol/L at 2.4 mg weekly and about 230 nmol/L at 7.2 mg. Exposure is dose-proportional up to 7.2 mg.
  - Exposure is similar whether injected in the abdomen, thigh or upper arm.
  - **Oral Wegovy:** 1–2% bioavailability, Tmax 1 hour.
  - Source: [Wegovy PI 2026](https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/215256s029lbl.pdf)
- **Tirzepatide (Zepbound label, revised 04/2026)** [Verified from label text]:
  - Median Tmax is **24 h (range 8–72 h)**. Mean SC bioavailability is **80%**.
  - Apparent volume of distribution is about 9.7 L. Clearance is about 0.06 L/h.
  - **Elimination half-life about 5–6 days.**
  - Exposure is similar across injection sites.
  - Source: [Zepbound PI 2026](https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/217806Orig1s050lbl.pdf)
- **Retatrutide** [Verified]: mean half-life about **6 days** in a phase 1 study of healthy participants (Lilly Medical). Phase 2 PK was dose-proportional (Jastreboff, NEJM 2023). The drug is investigational. — [Lilly Medical: what is retatrutide](https://medical.lilly.com/us/products/answers/what-is-retatrutide-233361); [Jastreboff et al. 2023](https://gwern.net/doc/longevity/glp/retatrutide/2023-jastreboff.pdf)

### Inferences
- **Recommended implementation:**
  - Use the Bateman function plus superposition, as Glapp and glp1-pk do.
  - Parameters per compound in the library:
    - Semaglutide SC: t½ = 168 h, Tmax ≈ 48 h (label range 1–3 days), F = 0.89.
    - Tirzepatide: t½ ≈ 120–144 h, Tmax = 24 h, F = 0.80.
    - Retatrutide: t½ ≈ 144 h, Tmax not verified.
  - Solve ka from Tmax by bisection.
  - Plot mg-equivalent "amount in body", or % of the steady-state peak, rather than ng/mL. Optionally convert to nmol/L using label Vd, labeled as a population estimate.
- **Accumulation check** for weekly dosing: `R = 1/(1 − e^(−ke·7d))`.
  - Semaglutide (t½ 7 d): R ≈ 2.0.
  - Tirzepatide (t½ 5–6 d): R ≈ 1.6–1.8.
  - Retatrutide (t½ 6 d): R ≈ 1.8.
  - Steady state takes about 4–5 half-lives. This matches Glapp's "weeks 4–5."
- **Short half-life research peptides** (BPC-157, KPV, ipamorelin, ARA-290) mostly lack human PK data, or have half-lives of minutes to hours. Store a `pkConfidence` value per compound (label / published / unknown) and hide or grey out the curve when it is "unknown." Show an adherence/timing view for those compounds instead.
- **Visualization pattern:** an area curve with dose markers, a "now" line, and a dashed projection to the next scheduled dose. Overlay side-effect markers and the weight trend. Shade a band to show uncertainty.

### Gaps
- Shotsy's exact parameters and Peptify's two-compartment parameters are not published.
- Retatrutide Tmax was not verified.
- The semaglutide value "Tmax ≈ 48 h" is a midpoint chosen from the label's 1–3-day range, not a label value.

## 3. Side-effect, appetite and symptom logging; titration schedules; plateau detection

### Takeaway
GLP-1 apps log side effects with nutrition and weight, and the more advanced apps link symptoms to the level curve. Titration schedules come straight from the FDA labels. The **2026 Wegovy label added a 7.2 mg maximum** and an oral Wegovy schedule. No source described an algorithm for detecting weight-loss plateaus; Glapp Max's "Predictions" is the closest feature found.

### Cited Findings
- **Symptom logging:**
  - Shotsy logs side effects, weight, calories, protein and water. [Verified] — [Shotsy](https://apps.apple.com/us/app/-/id6499510249)
  - Pep logs side-effect notes. [Verified] — [Pep](https://apps.apple.com/us/app/glp-1-tracker-pep/id6504788281)
  - Flat Six's Peptide Tracker has symptom tracking. PepTracker has mood and energy check-ins. [Verified] — [Flat Six](https://apps.apple.com/us/app/peptide-tracker-log-reminder/id6763939355); [PepTracker](https://apps.apple.com/us/app/peptracker-dose-log/id6747189889)
- **Symptom-to-curve pattern** (Glapp): nausea on days 1–3, while the level rises; hunger and food noise on days 4–7, near trough. [Verified] — [Glapp](https://glapp.io/blog/understanding-your-glp1-medication-levels/)
- **Wegovy injection titration** (label revised 03/2026) [Verified from label text]:
  - Weeks 1–4: 0.25 mg. Weeks 5–8: 0.5 mg. Weeks 9–12: 1 mg. Weeks 13–16: 1.7 mg. Week 17 on: maintenance.
  - Maintenance for adult weight reduction is 1.7 mg or **2.4 mg (recommended)**. If 2.4 mg is tolerated for ≥4 weeks and more weight reduction is clinically indicated, the dose **may be increased to a maximum of 7.2 mg weekly**.
  - "If patients do not tolerate a dose during dosage escalation, consider delaying dosage escalation for 4 weeks."
  - **Missed dose:** if the next dose is more than 2 days away, give it as soon as possible; if less than 2 days away, skip it. After **2 or more consecutive missed doses**, resume as scheduled or, if needed, re-initiate and follow the escalation schedule again.
  - **Wegovy tablets:** 1.5 mg on days 1–30, 4 mg on days 31–60, 9 mg on days 61–90, then 25 mg.
  - Source: [Wegovy PI 2026](https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/215256s029lbl.pdf)
- **Zepbound titration** (label 2026) [Verified]: "starting dosage is 2.5 mg ... once weekly for 4 weeks. Increase the dosage in 2.5 mg increments after at least 4 weeks"; maximum 15 mg weekly. — [Zepbound PI 2026](https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/217806Orig1s050lbl.pdf); [DailyMed: Zepbound](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=487cd7e7-434c-4925-99fa-aa80b1cc776b)
- **Titration in peptide apps:** Flat Six's protocol builder supports "titration steps" [Verified]. The Compound offers titration schedules for GLP-1 peptides including retatrutide [Verified]. — [Flat Six](https://apps.apple.com/us/app/peptide-tracker-log-reminder/id6763939355); [The Compound](https://apps.apple.com/app/id6762317669)
- **Prediction features:** Glapp Max offers "Milestones and Predictions." Its mechanics are not documented. [Verified] — [Google Play: Glapp](https://play.google.com/store/apps/details?id=io.glapp)

### Inferences
- **Data model additions:**
  - `SymptomLog { ts, symptom enum (nausea, vomiting, diarrhea, constipation, reflux, fatigue, headache, injection-site reaction, sulfur burps, hair shedding, dizziness, custom), severity 0–3, linkedDoseId, hoursSinceDose (derived), estLevelPct (derived) }`
  - `AppetiteLog { hunger 1–5, foodNoise 1–5, satiety 1–5 }`
  - `MoodEnergy { mood 1–5, energy 1–5 }`
  - `BodyMetric { weight, bodyFat, waist, etc., source }`
  - `NutritionDay { protein_g, water_ml, kcal }`
  - `Bloodwork { marker, value, unit, date }`
  - `TitrationTemplate { compound, steps[{dose, minWeeks}], source: "FDA label (rev. date)" | "user" }`
  - `MissedDoseRule` (label-derived, informational)
- **Plateau detection (descriptive only):**
  - Compute a 7-day exponentially weighted weight average.
  - Flag "trend flattening" when the slope over 3–4 weeks falls below a user-set threshold (for example, under 0.25% of body weight per week) while the dose has been stable.
  - Show the statistic plus "consider discussing with your clinician." Never suggest a dose step.
  - No published standard definition was found.
- **Correlation cards:** symptom severity against hours since dose or estimated level; weight slope by dose step; protein intake against rate of loss.

### Gaps
- No app's side-effect taxonomy or plateau algorithm was found in detail.
- Community symptom vocabularies (Reddit) were not retrieved.

## 4. Regulatory landscape (US): FDA peptides/compounding, CDS/SaMD, wellness, Apple, FTC

### Takeaway
- **Logging, calculating and visualizing** is low risk.
- A **patient-facing AI that tells a user to raise or lower a dose** falls outside FDA's non-device CDS exclusion. That exclusion is aimed at HCP-facing software, and FDA's January 2026 CDS page says device policies "continue to apply" to software for patients or caregivers. The closest precedent, patient-facing insulin dose calculators and titration software, is regulated as **Class II (21 CFR 862.1358)**.
- **Research peptides:** in 2026 FDA moved to take 12 peptides off Category 2. An advisory panel narrowly backed BPC-157 and KPV in July 2026. As of mid-October 2026 there was no proposed rule, and BPC-157 is still not eligible for 503A compounding.
- **Compounded GLP-1s:** FDA ran three warning-letter waves (Sept 2025, March 2026, June 2026) and in May 2026 proposed excluding semaglutide, tirzepatide and liraglutide from the 503B bulks list.
- **Apple** Guideline 1.4.2 restricts dosage calculators, and several peptide apps removed theirs.
- **FTC HBNR** (amended 2024) covers health apps and treats unauthorized sharing as a breach.

### Cited Findings

**FDA: research peptides (Category 2 / 503A)**
- **April 2026:** FDA republished the interim 503A bulks lists and signaled its intent to **remove 12 peptides from Category 2** ("raise significant safety concerns"). [Verified] — [RAPS, 16 Apr 2026](https://raps.org/resource/fda-considers-adding-a-dozen-peptides-to-its-bulk-drug-compounding-list.html)
- Removal from Category 2 "does not, in itself, establish eligibility for compounding under Section 503A." [Verified] — [Goodwin, May 2026](https://www.goodwinlaw.com/en/insights/blogs/2026/05/fda-signals-potentially-evolving-stance-toward-compounding-of-certain-peptides)
- **23 July 2026 vote:** the PCAC voted **8–6 with one abstention** to recommend adding **BPC-157 (for ulcerative colitis) and KPV** to the 503A bulks list. FDA staff had recommended against it. [Verified] — [RAPS](https://raps.org/resource/fda-advisory-committee-backs-two-controversial-peptides.html); [Yahoo/Promise analysis](https://finance.yahoo.com/healthcare/articles/fda-advisory-panel-backs-bpc-183400182.html)
- **Conflicting accounts of the vote** [Verified]:
  - AJMC says the panel backed six of seven peptides. — [AJMC](https://ajmc.com/view/5-things-to-know-about-the-fda-s-peptide-reversal)
  - Peptide Therapy Index also lists **MOTS-c** among the approved peptides. — [Peptide Therapy Index](https://peptidetherapyindex.com/research/fda-pcac-2026-vote-evidence-threshold-bpc157-kpv-mots-c)
  - One secondary site says the vote went *against* BPC-157. That conflicts with the majority of sources, including RAPS. — [rxlineup](https://rxlineup.com/blog/bpc-157)
- **Status as of about 18 Oct 2026** [Verified, secondary sources only]:
  - **No proposed rule has been published.** BPC-157 has not been moved to Category 1.
  - Adding it to the list requires notice-and-comment rulemaking, expected in **2027 at the earliest**.
  - Sources: [peptidemethods Q3 2026 update](https://peptidemethods.com/blog/bpc157-q3-2026-quarterly-update); [BSR post-PCAC status](https://biotechresearch.co.uk/intelligence/two-months-after-the-pcac-vote-where-bpc-157-tb-500-semax-and-three-other-peptides-stand-on-the-road-to-the-503a-bulks-list)
- Health Affairs calls the clinical evidence "grossly insufficient" and warns the vote "may open [a] compounding back door." [Verified] — [Health Affairs](https://www.healthaffairs.org/content/forefront/fda-advisory-committee-s-vote-may-open-drug-compounding-back-door-unapproved-peptides)
- **Pending peptides:** five more, including **GHK-Cu and Melanotan II**, are slated for removal from Category 2 and for PCAC review before February 2027. [Verified] — [RAPS](https://raps.org/resource/fda-considers-adding-a-dozen-peptides-to-its-bulk-drug-compounding-list.html)
- **Relevance to the user's library:** the app includes **KPV**, which was among the compounds voted on, and **ARA-290**, whose status was not checked.

**FDA: compounded and unapproved GLP-1s**
- **Warning-letter waves to telehealth and compounding marketers** [Verified]:
  - More than 55 letters in **Sept 2025**.
  - 30 letters announced **3 March 2026**.
  - A **June 2026** wave. Bloomberg reports 25 letters; TechTarget reports more than 50 recipients, including Hims & Hers.
  - Legal theory: **misleading "net impression"** advertising. Examples include claims of being "clinically studied," coming from an "FDA-approved pharmacy," or implying equivalence to approved drugs. The OrderlyMeds letter is dated 8 June 2026.
  - Sources: [Venable, Mar 2026](https://www.venable.com/insights/publications/2026/03/fdas-latest-glp-1-crackdown-what-compounders); [Bloomberg Law](https://news.bloomberglaw.com/health-law-and-business/fda-warns-companies-over-misleading-claims-of-glp-1-copycats); [TechTarget](https://www.techtarget.com/PharmaLifeSciences/news/366631512/FDA-cracks-down-on-online-advertising-of-compounded-GLP-1-drugs); [FDA warning letter: OrderlyMeds](https://www.fda.gov/inspections-compliance-enforcement-and-criminal-investigations/warning-letters/orderlymeds-llc-dba-orderlymeds-728291-06082026)
- **1 May 2026:** FDA proposed **excluding semaglutide, tirzepatide and liraglutide from the 503B bulks list**. The comment period was extended to 30 July 2026. As of May 2026, FDA had logged more than 1,700 adverse events tied to compounded semaglutide and tirzepatide. [Verified, search summary] — [TechTarget](https://www.techtarget.com/PharmaLifeSciences/news/366631512/FDA-cracks-down-on-online-advertising-of-compounded-GLP-1-drugs); [Science-Based Medicine](https://sciencebasedmedicine.org/the-fda-vs-compounding-pharmacies-glp-1-edition/)
- **Shortage history** [Background, not re-verified]: FDA declared the tirzepatide shortage resolved in Dec 2024 and the semaglutide shortage resolved on 21 Feb 2025. The grace periods for compounding "essentially copies" ended in the first half of 2025. — [FDA: concerns with unapproved GLP-1 drugs](https://www.fda.gov/drugs/drug-safety-and-availability/fdas-concerns-unapproved-glp-1-drugs-used-weight-loss)
- **Retatrutide** is investigational (Phase 3) and not FDA-approved. [Verified] — [Lilly Medical](https://medical.lilly.com/us/products/answers/what-is-retatrutide-233361); [The Compound listing](https://apps.apple.com/app/id6762317669)

**FDA: software (CDS, SaMD, general wellness)**
- **January 2026:** FDA issued updated **CDS Software** and **General Wellness** guidances. They supersede the 2022 CDS guidance and the 2019 wellness guidance, and were issued without a prior comment period. [Verified] — [FDA CDS guidance page](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/clinical-decision-support-software); [Faegre Drinker](https://faegredrinker.com/en/insights/publications/2026/1/key-updates-in-fdas-2026-general-wellness-and-clinical-decision-support-software-guidance); [Polsinelli](https://www.polsinelli.com/food-drug-device/publications/new-year-digital-health-fda-updates-guidance-documents); [Latham & Watkins](https://www.lw.com/en/insights/fda-issues-updated-guidance-loosening-regulatory-approach-to-certain-digital-health-tools)
- **Patient-facing software:** FDA's CDS page (Jan 2026) says "existing digital health policies continue to apply to software functions that meet the definition of a device, **including those that are intended for use by patients or caregivers**." [Verified] — [FDA CDS page](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/clinical-decision-support-software)
- **CDS 2026 changes:**
  - Removed most language saying time-critical software automatically fails Criterion 3.
  - Expects clear documentation for HCPs.
  - Faegre Drinker: how FDA will apply the guidance in practice may stay unclear until enforcement actions occur.
  - [Verified] — [Polsinelli](https://www.polsinelli.com/food-drug-device/publications/new-year-digital-health-fda-updates-guidance-documents); [Faegre Drinker](https://faegredrinker.com/en/insights/publications/2026/1/key-updates-in-fdas-2026-general-wellness-and-clinical-decision-support-software-guidance)
- **General wellness 2026:**
  - Keeps the two-part test: intended **only** for general wellness, and **low risk**.
  - Scope "significantly expands" (Ropes & Gray).
  - Adds a wrist-worn blood-pressure wearable example (King & Spalding).
  - Covers **noninvasive** products only (Faegre Drinker).
  - Ropes & Gray advises keeping documented validation.
  - [Verified] — [Ropes & Gray](https://www.ropesgray.com/en/insights/alerts/2026/01/fda-adapts-with-the-times-on-digital-health-updated-guidances-on-general-wellness-products); [King & Spalding](https://www.kslaw.com/Insights/Articles/fda-updates-general-wellness-and-clinical-decision-support-guidance-documents); [RAPS](https://www.raps.org/resource/fda-relaxes-oversight-of-general-wellness-devices.html)
- **Statutory test, FD&C Act §520(o)(1)(E)** [Background, not re-verified; the FDA page refers to the section but did not list the criteria]: software is not a device only if it meets all four criteria:
  1. It does not process medical images or signals.
  2. It displays or analyzes medical information.
  3. It **supports or provides recommendations to a health care professional**.
  4. It lets the **HCP** independently review the basis for the recommendation.
  - Source: [21 U.S.C. 360j(o)](https://www.law.cornell.edu/uscode/text/21/360j)
- **Mobile Medical Apps policy:** FDA focuses on apps that perform "patient-specific analysis and provid[e] patient-specific diagnosis or treatment recommendations." The draft-stage examples included apps that "calculate dosage for a specific medication." Reference information and patient education are not devices. [Verified, secondary sources from 2011–2013; current guidance text not re-read] — [Cooley on the final MMA guidance](https://www.cooley.com/news/insight/2013/fda-issues-final-guidance-regarding-mobile-medical-applications); [CDC/CLIAC addendum](https://www.cdc.gov/cliac/docs/addenda/cliac0811/T_addendum_FDA_Draft_Guidance_for_Mobile_Medical_Devices.pdf); [FDA: examples of software that is not a device](https://www.fda.gov/medical-devices/device-software-functions-including-mobile-medical-applications/examples-mobile-apps-are-not-medical-devices)
- **FDA's "Examples of Device Software Functions the FDA Regulates"** page (updated 21 May 2026) gives no direct dosing example. Its listed examples include software that recommends FDA-approved treatments from genetic variants, and software that alters infusion pump settings. [Verified] — [FDA examples page](https://www.fda.gov/medical-devices/device-software-functions-including-mobile-medical-applications/examples-device-software-functions-fda-regulates)
- **Precedent: 21 CFR 862.1358, "insulin therapy adjustment device"** [Verified]:
  - Class II with special controls.
  - Special controls require a description of the dosing outputs and how they are generated.
  - FDA notes that "erroneous or extreme changes in insulin dosing recommendations may cause hypoglycemia or hyperglycemia."
  - Patient-facing example: the **BlueStar CGM insulin dose calculator, K222888, cleared Aug 2023**.
  - Sources: [21 CFR 862.1358 (Cornell)](https://www.law.cornell.edu/cfr/text/21/862.1358); [FDA product code QRX](https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpcd/classification.cfm?id=QRX); [K222888](https://510k.innolitics.com/device/K222888)

**Apple App Store Review Guidelines** [Verified, fetched from Apple]
- **1.4.1:**
  - "Medical apps that could provide inaccurate data or information, or that could be used for diagnosing or treating patients may be reviewed with greater scrutiny."
  - Apps must disclose data and methodology behind accuracy claims.
  - "Apps should remind users to check with a doctor in addition to using the app and before making medical decisions."
  - Apps with regulatory clearance should submit a link to the clearance.
- **1.4.2:** "**Drug dosage calculators must come from the drug manufacturer, a hospital, university, health insurance company, pharmacy or other approved entity, or receive approval by the FDA** or one of its international counterparts."
- **1.4.3:** "Apps that encourage consumption of tobacco and vape products, **illegal drugs**, or excessive amounts of alcohol are not permitted ... Facilitating the sale of controlled substances (except for licensed pharmacies ...) ... is not allowed."
- **5.1.3(i):** health and HealthKit data may not be used or disclosed for advertising, marketing or data mining.
- **5.1.3(ii):** "Apps must not write false or inaccurate data into HealthKit ... **and may not store personal health information in iCloud**."
- Source: [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- **Enforcement evidence** [Verified]:
  - PepTracker removed its calculator in v1.20 "to meet App Store guidelines." — [PepTracker](https://apps.apple.com/us/app/peptracker-dose-log/id6747189889)
  - Flat Six's Peptide Tracker "no longer calculates doses or draws" as of v3.1.0. — [Flat Six](https://apps.apple.com/us/app/peptide-tracker-log-reminder/id6763939355)
  - LynkDose says Guideline 1.4.2 "required us to remove" its calculator in v1.5.5. — [LynkDose](https://lynkdose.com/blog/best-peptide-tracker-app/)

**FTC Health Breach Notification Rule (HBNR)** [Verified]
- **Dates:** finalized 26 April 2024; published in the Federal Register 30 May 2024; **effective 29 July 2024**.
- **Scope:** the update "makes it clear that health apps and similar technologies are covered" when HIPAA does not apply.
- **PHR definition:** now an app that "has the technical capacity to draw information from multiple sources."
- **Breach definition:** "A breach of security includes an unauthorized acquisition of unsecured PHR identifiable health information" from a data breach **or an unauthorized disclosure**. FDA's examples are the GoodRx and Easy Healthcare (Premom) settlements over sharing data with advertisers.
- **Notices:**
  - Individuals: without unreasonable delay, no later than 60 days.
  - FTC, for 500+ people: at the same time, within 60 days.
  - FTC, for fewer than 500 people: annually.
  - Notices must name the third parties and the data types, and may be sent electronically.
- **Penalties:** maximum civil penalty is **USD 53,088 per violation** (effective 17 Jan 2025). OMB Memorandum M-26-11 (17 Apr 2026) cancelled the 2026 inflation adjustments, so the 2025 figure appears to still apply.
- **Commentators' view:** the amended rule is controversial and in effect turns HBNR "into a privacy rule."
- Sources: [FTC business blog, Apr 2024](https://www.ftc.gov/business-guidance/blog/2024/04/updated-ftc-health-breach-notification-rule-puts-new-provisions-place-protect-users-health-apps); [Federal Register 2024-10855](https://www.federalregister.gov/documents/2024/05/30/2024-10855/health-breach-notification-rule); [Davis Wright Tremaine](https://www.dwt.com/blogs/privacy--security-law-blog/2024/05/ftc-finalizes-hbnr-to-cover-health-app-breaches); [Debevoise](https://debevoise.com/insights/publications/2024/05/federal-trade-commission-finalizes-updates); [FR 2025 penalty adjustment](https://www.federalregister.gov/documents/2025/01/17/2025-01361/adjustments-to-civil-penalty-amounts); [FR 2026-18853 (M-26-11 reference)](https://public-inspection.federalregister.gov/2026-18853.pdf)

**How existing apps word their disclaimers** [Verified]
- Shotsy: "not intended to provide any medical guidance or advice."
- PepTracker: "does not provide medical advice, diagnosis or treatment, and it **does not calculate or recommend doses**."
- OptiPin: "does not recommend or suggest doses ... consult a healthcare provider before starting or changing any protocol."
- Flat Six: "for tracking and education only"; estimated levels "are not medical guidance."
- Glapp: "a well-informed estimate, not a measurement."
- Sources: [Shotsy](https://apps.apple.com/us/app/-/id6499510249); [PepTracker](https://apps.apple.com/us/app/peptracker-dose-log/id6747189889); [OptiPin](https://apps.apple.com/us/app/id6745631936); [Flat Six](https://apps.apple.com/us/app/peptide-tracker-log-reminder/id6763939355); [Glapp](https://glapp.io/blog/understanding-your-glp1-medication-levels/)

### Inferences
- **An AI that suggests dose increases or decreases is very likely a device function if the app is distributed:**
  - It is patient-facing, so it cannot use the HCP-oriented non-device CDS exclusion, and FDA's Jan 2026 page confirms device policies still apply to patient-facing software.
  - It produces patient-specific treatment recommendations, which is FDA's stated focus under the MMA policy.
  - It is not "general wellness": drug dosing is a treatment intent.
  - The insulin-adjustment precedent shows FDA regulates patient-facing dose recommenders as Class II, with special controls on how outputs are generated.
  - The 2026 deregulatory guidance did not move the patient-versus-HCP line.
- **App Store exposure:**
  - A dose-change AI would also fail Guideline 1.4.2.
  - For unapproved peptides, it risks 1.4.3 ("encourage ... illegal drugs") and could read as promotion of unapproved drugs.
  - Every competitor has converged on "does not calculate or recommend doses" wording, and several removed calculators outright.
- **Intended use follows claims.** UI copy, marketing and AI outputs all count as claims. "Increase to 5 mg" is a treatment claim. "Your trend flattened at a stable dose; consider discussing with your clinician" is information display.
- **Personal-use scope:** a self-hosted PWA used only by its developer is effectively outside FDA device marketing rules, Apple App Review and HBNR, which targets vendors offering PHRs to consumers. The exposure starts when the app is shared, published or monetized.
- **Apple Health and iCloud:** Shotsy's "iCloud sync" claim sits awkwardly with Guideline 5.1.3(ii). OptiPin frames its sync as "optional encrypted iCloud backup." This tension remains unresolved.

### Gaps
- The full text of the January 2026 CDS guidance PDF was not read. It is unknown whether it adds dosing or titration examples.
- The current FDA Device Software Functions & MMA guidance was not re-read. The dosing-calculator examples above come from 2011–2013 coverage of the draft and final guidance.
- Nothing after mid-October 2026 was found on BPC-157 or KPV rulemaking, the Category 2 removals, or the 503B GLP-1 exclusion proposal. Their December 2026 status is unknown.
- The regulatory status of ARA-290 (cibinetide) was not checked.
- No FDA or FTC action against a peptide or GLP-1 *tracker app* was found.

## 5. What a safe design looks like

### Takeaway
Every leading app has settled on the same pattern: **record, estimate, visualize, summarize, export for the clinician**, with explicit "does not calculate or recommend doses" language. AI is limited to summarizing the user's own logs, answering questions grounded in those logs, and education. A safe extension of the user's app should follow that pattern and never output a dose change.

### Cited Findings
- **AI patterns in the market** [Verified]:
  - Weekly AI summaries with trends: PepPulse.
  - Q&A over the user's own logs: PepGuide.
  - Per-credit health summaries including bloodwork analysis: OptiInsight.
  - Educational advisors: PeptidePal, Prof. Peptide.
  - Companion characters: MeAgain's "Capy."
  - None of them advertises dose recommendations.
  - Sources: [PepTracker](https://apps.apple.com/us/app/peptracker-dose-log/id6747189889); [OptiPin](https://apps.apple.com/us/app/id6745631936); [MeAgain](https://meagain.com/best-glp-1-tracker-apps)
- **Clinician hand-off is a common pattern** [Verified]: OptiPin generates "PDF summaries for doctors." Glapp suggests bringing trough data "to conversations with your doctor." — [OptiPin](https://apps.apple.com/us/app/id6745631936); [Glapp](https://glapp.io/blog/understanding-your-glp1-medication-levels/)
- Apple 1.4.1 expects apps to remind users "to check with a doctor ... before making medical decisions." [Verified] — [Apple Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- simple.life's disclaimer: estimates "should not be used to make clinical decisions or adjust your treatment." [Verified] — [simple.life](https://simple.life/glp-medication-level-estimates)

### Inferences
- **Informational versus prescriptive wording:**

  | OK (informational) | Avoid (prescriptive) |
  |---|---|
  | "4 weeks at 2.5 mg. The Zepbound label (rev. 04/2026) lists 5 mg as the next step after ≥4 weeks." | "Increase to 5 mg next week." |
  | "Nausea logged on 6 of 8 days within 48 h of injection, near your estimated peak." | "Lower your dose to reduce nausea." |
  | "Weight trend: −0.1%/wk over 4 weeks at a stable dose (your plateau threshold: 0.25%)." | "You've plateaued, so go up a dose or add a peptide." |
  | "Estimated level ~X% of steady state (model, not a lab value)." | "Your level is low; take an extra dose." |
  | "You missed 2 doses. The label says to resume or re-initiate per your prescriber." | "Restart at 2.5 mg." |
  | AI that summarizes logs, explains PK, drafts a clinician-visit summary | AI that answers "what dose should I take?" with a number |
- **Guardrails:**
  1. The AI system prompt refuses individualized dose numbers and redirects the user to a clinician.
  2. Every insight card ends with "consider discussing with your clinician," never a dose call-to-action.
  3. Titration templates are either user-entered or cite the FDA label with its revision date, marked "reference." There are none for unapproved peptides.
  4. PK curves carry a confidence badge and "estimate, not a blood level"; they are hidden when PK data is unknown.
  5. "Export for clinician" (PDF/CSV) is the main action on insights.
  6. Fixed safety messages ("seek medical care") appear for red-flag symptoms such as severe abdominal pain, persistent vomiting or dehydration. These are static rules, not dose adjustments.
  7. No ad or analytics SDKs on health data (HBNR); local-first storage.
  8. If the app is ever shipped to the App Store, expect the reconstitution calculator to be challenged under Guideline 1.4.2.

### Gaps
- No legal opinion specific to AI features in peptide or GLP-1 trackers was found. The analysis is reasoned from the general framework, and counsel should confirm it before any public release.
