# Platform, Backend and Wearable-Aggregator Architecture for Evolving the Peptide Tracker PWA

Research date: 2026-12-06. Two passes were made; the second pass verified most items from the first. Items still marked **[UNVERIFIED - background knowledge]** come from the researcher's training data (cutoff mid-2026), have no citation, and must be checked before they appear in a final report as fact.

---

## 1. iOS PWA capabilities and limits (2026)

### Takeaway
A Home Screen PWA on iOS can do camera capture, visible Web Push (iOS 16.4+) and durable offline storage. It cannot access HealthKit, cannot sync in the background, cannot send silent push, and cannot use `BarcodeDetector` (disabled by default in Safari through iOS 27.x). WebKit's own posts settle the storage question: the 7-day ITP wipe counts days of use in Safari, and Home Screen web apps keep their own counter. Home Screen apps get the same large quota as Safari and are favoured when granting `persist()`. A localStorage-only app is safe if the user opens it as an installed app, and is at risk if used only in a Safari tab. HealthKit is the hard blocker that forces a native wrapper.

### Cited Findings
- **Web Push:**
  - Web Push works on iOS 16.4+ only for web apps added to the Home Screen, and only after the user grants permission from a tap gesture — [MagicBell guide](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide)
  - WebKit requires every web push to show a visible notification, so a PWA cannot use push for silent background content refresh — [MobiLoud](https://www.mobiloud.com/blog/progressive-web-apps-ios); [MagicBell](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide) (secondary sources)
  - Push-subscription lifetime on iOS is undocumented. Developers on Apple's forums ask how long subscriptions last and get no clear answer — [Apple Developer Forums 727372](https://developer.apple.com/forums/thread/727372)
- **Background Sync:** not available on iOS Safari — [bswen developer blog, 2026-03-12](https://docs.bswen.com/blog/2026-03-12-safari-pwa-limitations-ios) (single secondary source)
- **7-day ITP rule (primary source):**
  - ITP deletes "all of a website's script-writable storage after seven days of Safari use without user interaction on the site". This covers localStorage and IndexedDB — [WebKit blog, "Full Third-Party Cookie Blocking and More", 2020-03-24](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)
  - Same post: "Web applications added to the home screen are not part of Safari and thus have their own counter of days of use." Using the installed app resets its counter, and first-party data deletion is not expected for these apps — [WebKit blog 2020](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)
- **Storage quota and `persist()` (primary source, Safari 17 / iOS 17+):**
  - Browser apps get an origin quota of up to 60% of total disk and an overall quota of up to 80%. A Home Screen web app "has the same origin quota and overall quota as when it is opened in a browser app" — [WebKit blog, "Updates to Storage Policy", 2023-08-10](https://webkit.org/blog/14403/updates-to-storage-policy/)
  - `navigator.storage.persist()` is supported. "WebKit currently grants a request based on heuristics like whether the website is opened as a Home Screen Web App." Persistent-mode origins are excluded from eviction. The default is "best-effort", with no guarantee — [WebKit blog 2023](https://webkit.org/blog/14403/updates-to-storage-policy/)
  - Eviction can happen when the overall quota is exceeded, under system storage pressure, or after a period without user interaction. Whole origins are evicted in least-recently-used order — [WebKit blog 2023](https://webkit.org/blog/14403/updates-to-storage-policy/)
  - **Older secondary claims are out of date and should be dropped:** one guide claims a 50 MB quota and a 7-day wipe of inactive PWAs ([MagicBell](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide)), and another claims `persist()` is always denied on iOS ([swoff docs](https://swoff.netlify.app/docs/concepts/ios-safari-limitations)). Both conflict with WebKit's own posts.
- **EU DMA:**
  - With iOS 17.4 betas, Apple turned EU Home Screen web apps into plain website shortcuts. It **reversed this on 2024-03-01**: Home Screen web apps stayed in the EU, built on WebKit, starting with iOS 17.4's final release — [MacRumors, 2024-03-01](https://macrumors.com/2024/03/01/apple-walks-back-decision-to-disable-eu-web-apps); [TechCrunch, 2024-03-01](https://techcrunch.com/2024/03/01/apple-reverses-decision-about-blocking-web-apps-on-iphones-in-the-eu/?guccounter=2); [The Register](https://www.theregister.com/2024/03/02/apple_reverses_pwa_decision/)
  - The European Commission welcomed the reversal after more than 500 complaints — [The Register](https://www.theregister.com/2024/03/02/apple_reverses_pwa_decision/)
  - The MagicBell claim that EU PWAs were removed is therefore **out of date**.
- **BarcodeDetector:**
  - Safari on iOS: not supported in 3.2-16.7, and "Disabled by default" in 17.0 through 27.2.
  - Desktop Safari: the same, "Disabled by default" through 27.3/TP.
  - Firefox: not supported. Chrome: partial support since 83 — [caniuse: BarcodeDetector](https://caniuse.com/mdn-api_barcodedetector)

### Inferences
- HealthKit has no web API, so no PWA can read Apple Health data. Nothing found contradicts this, and it is the decisive reason to add a native shell.
- Barcode scanning in the PWA needs a JS/WASM library such as ZXing-js or zbar-wasm, or a native plugin inside Capacitor (for example ML Kit barcode scanning) **[UNVERIFIED - library names from background knowledge]**.
- Camera for photo calorie estimation works in a PWA with `<input type="file" accept="image/*" capture="environment">` or `getUserMedia` **[UNVERIFIED - background knowledge; standard web APIs]**. Photos go to a backend that calls the vision LLM, so this feature does not need a native wrapper.
- An LLM coach digest delivered by Web Push is feasible on an installed PWA, but sending push needs a server (VAPID keys plus a scheduled job).
- Practical storage advice:
  - Tell users to install to the Home Screen and use it there.
  - Call `navigator.storage.persist()` on startup.
  - Add JSON export/import anyway as a backup. Users who only use Safari tabs, or open the app rarely, still risk the 7-day wipe and LRU eviction.

### Gaps
- iOS 26/27-era PWA changes (for example, "Open as Web App" becoming the default when adding to the Home Screen) were not researched.
- WebKit has no fresh 2025-2026 post confirming the 2020 Home Screen counter rule is unchanged. It is assumed still current.

---

## 2. Native wrapper options to gain HealthKit, and building iOS from Windows

### Takeaway
Capacitor is the lowest-effort path for an existing React + Vite app. The built `dist/` becomes the web layer of a native iOS shell, and a community plugin (for example @capgo/capacitor-health) exposes HealthKit. Building from Windows is feasible with cloud macOS builders:
- Codemagic: 500 free M2 minutes per month
- Expo EAS: 15 free iOS builds per month, but aimed at Expo/React Native
- GitHub Actions: macOS at $0.062/min, free on public repos
- Capawesome Cloud or Capgo Build: Capacitor-specific

Code-signing certificates can be generated in a browser, and builds can upload straight to TestFlight. Testing on Windows has to happen on a real iPhone via TestFlight, because the iOS Simulator and Safari Web Inspector are macOS-only.

### Cited Findings
**HealthKit plugins**
- **@capgo/capacitor-health:** reads and writes health metrics through Apple HealthKit (iOS) and Health Connect (Android). The plugin's major version matches Capacitor's (v8 for Capacitor 8), at 8.6.x/8.7.0. The repo started September 2025 and was last pushed March 2026 — [Capgo docs](https://capgo.app/docs/plugins/health/); [jsDelivr README v8.7.0](https://cdn.jsdelivr.net/npm/@capgo/capacitor-health@8.7.0/README.md); [ecosyste.ms](https://awesome.ecosyste.ms/projects/github.com%2Fcap-go%2Fcapacitor-health)
- **Capawesome Health plugin:** announced August 2026. It offers one typed API for HealthKit and Health Connect and reads stored data. Live motion data needs a separate Pedometer plugin. It is listed as an "Insiders" (sponsorware, possibly paid) feature — [Capawesome announcement](https://capawesome.io/blog/announcing-the-capacitor-health-plugin/); [Capawesome docs](https://capawesome.io/docs/sdks/capacitor/health/)
- **@perfood/capacitor-healthkit:** iOS-only, covers only some HealthKit data types, v2 under the `next` tag — [jsDelivr](https://www.jsdelivr.com/package/npm/@perfood/capacitor-healthkit)
- **@flomentumsolutions/capacitor-health-extended:** targets Capacitor 8 and iOS 15+ — [pkgstats](https://www.pkgstats.com/pkg:@flomentumsolutions/capacitor-health-extended)
- **@interval-health/capacitor-health:** HealthKit plus Health Connect — [pkgstats](https://www.pkgstats.com/pkg:@interval-health/capacitor-health)
- **Android note:** Google Fit APIs shut down at the end of 2026, and Health Connect replaces them — [Capawesome announcement](https://capawesome.io/blog/announcing-the-capacitor-health-plugin/)

**Building iOS without a Mac**
- **Codemagic:** the free personal tier is "500 free macOS M2 minutes / month", with one parallel build and unlimited apps. After that, M2 costs $0.095/min and M4 costs $0.114/min. Ionic is listed as a supported CI/CD use case — [Codemagic pricing](https://codemagic.io/pricing/)
- **Expo EAS Build:**
  - Free plan: 15 Android and 15 iOS builds, low-priority queue. The pricing page does not say whether the cap resets monthly — [Expo pricing](https://expo.dev/pricing)
  - Paid plans: Starter $19/month and Production $199/month, each plus usage — [Expo pricing](https://expo.dev/pricing)
- **GitHub Actions:**
  - Standard GitHub-hosted runners are free in public repositories — [GitHub Docs: Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
  - macOS 3/4-core runners cost $0.062/min — [GitHub Docs](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
  - GitHub Free includes "$12 USD" of compute per month for private repos — [GitHub Docs](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
- **Capawesome Cloud** (article dated 2026):
  - Runs native Capacitor iOS builds on macOS M4 Pro hardware (about 2.5 minutes average). Supports Simulator, Development, Ad Hoc, App Store and Enterprise builds — [Capawesome: build iOS apps without a Mac](https://capawesome.io/blog/how-to-build-and-deploy-ios-apps-without-a-mac/)
  - Its free iOS Certificate Generator creates the CSR and `.p12` in the browser, so Keychain Access is not needed — [Capawesome](https://capawesome.io/blog/how-to-build-and-deploy-ios-apps-without-a-mac/)
  - With an App Store publishing destination, builds upload to TestFlight automatically — [Capawesome](https://capawesome.io/blog/how-to-build-and-deploy-ios-apps-without-a-mac/)
  - Interactive debugging (Simulator, attaching a debugger) still needs a real Mac. Renting a Mac (MacStadium, MacinCloud) is another option — [Capawesome](https://capawesome.io/blog/how-to-build-and-deploy-ios-apps-without-a-mac/)
- **Capgo Build:** compile, sign and submit to TestFlight from Windows with one CLI command — [Capgo: build iOS app from Windows](https://capgo.app/blog/build-ios-app-from-windows-capacitor-capgo-build/) (vendor marketing)
- **Xcode Cloud route:** a Windows-first path with Capacitor + Xcode Cloud + TestFlight still needs a Mac once, to set up the first Xcode Cloud workflow — [DEV Community](https://dev.to/shovan/build-ios-app-on-windows-xcode-cloud-2h09)
- The iOS Simulator and Safari Web Inspector are macOS-only, so testing from Windows means TestFlight on a real iPhone — [Capgo FAQ](https://capgo.app/blog/capacitor-ios-development-without-mac-faq/)
- A Capawesome page notes that Xcode 26 is required for iOS submissions — [Capawesome iOS page](https://capawesome.io/technologies/ios/) (search-result title only)

**TestFlight**
- Up to **100 internal testers**, who must hold Account Holder, Admin, App Manager, Developer or Marketing roles. Up to **10,000 external testers**. External testing requires the first build to pass TestFlight App Review. Testers can use up to 30 devices — [Apple TestFlight](https://developer.apple.com/testflight/)

### Inferences
- **Recommended path for this developer:** Capacitor + @capgo/capacitor-health, built on Codemagic's free tier or a cloud builder like Capgo or Capawesome, and installed via TestFlight internal testing as the account holder, which needs no external review. For a personal app, 500 free Codemagic minutes is many builds.
- Wrapping the existing React + Vite app should need only small changes **[UNVERIFIED - background knowledge]**:
  - Install `@capacitor/core`, `@capacitor/cli` and `@capacitor/ios`, then run `npx cap init` and set `webDir: "dist"`.
  - Run `npx cap add ios`, then `npm run build && npx cap sync` after each web change.
  - Check Vite's `base`. GitHub Pages may use a subpath (`/repo/`), while Capacitor wants `/` or `./`.
  - Disable service-worker registration when `Capacitor.isNativePlatform()` is true.
  - Keep one codebase deploying to both GitHub Pages and iOS.
- Expo/React Native would mean rewriting the DOM-based UI. That is much more work than Capacitor, even though EAS is beginner-friendly.

### Gaps
- **Apple Developer Program fee and free provisioning:** the US$99/yr fee, and whether free provisioning (7-day sideloading from a Mac) works, were not fetched this pass **[UNVERIFIED - background knowledge; widely known]**. Free provisioning is in any case impractical without a Mac.
- **TestFlight build expiry:** the 90-day expiry and whether internal builds skip review were not stated on the fetched page **[UNVERIFIED - background knowledge says builds expire after 90 days and internal testing needs no review]**.
- Codemagic's Capacitor-specific setup and code-signing docs were not fetched.
- Capgo Build and Capawesome Cloud pricing tiers were not found.
- The HealthKit entitlement and Info.plist usage strings (`NSHealthShareUsageDescription`) were not verified.

---

## 3. Wearable aggregator APIs vs direct integration

### Takeaway
Every major aggregator costs about US$300-500/month at the entry level, and only Junction advertises a free sandbox. For Apple Health, aggregators still require their **native mobile SDK inside an iOS app**. Direct APIs are free:
- **Withings:** no contract needed.
- **WHOOP:** OAuth v2 API with partial webhooks.
- **Oura:** capped at 10 users until Oura approves the app.
- **Garmin:** new business applications are currently paused, so it is the hardest. Read Garmin data via Apple Health instead.

For one personal user, direct integration (or HealthKit-only) is far cheaper than any aggregator.

### Cited Findings
**Junction (formerly Vital)**
- Launch plan: **$300/mo**, billed monthly, 1-500 connected users, wearables, "300+ devices", no annual contract. Enterprise is custom and annual — [Junction pricing](https://www.junction.com/pricing)
- "The sandbox and developer docs are free." Launch is labelled "HIPAA compliant", but a **BAA is Enterprise-only** — [Junction pricing](https://www.junction.com/pricing)
- Apple HealthKit is reached only through Junction's Mobile SDKs in your iOS app (native iOS, React Native or Flutter). The SDK schedules hourly background sync, which iOS may defer. Cloud wearables (Garmin, Oura, Withings and others) use the separate "Junction Link" OAuth flow — [Junction HealthKit guide](https://docs.junction.com/wearables/guides/apple-healthkit); [Health SDK overview](https://docs.junction.com/wearables/sdks/health/overview.md); [Health SDK docs](https://docs.junction.com/wearables/sdks/vital-health)
- Reported to be syncing 2M consumer devices in 2025 — [Fitt Insider](https://insider.fitt.co/health-data-interoperability-platforms/)

**Terra**
- Quick Start plan: **$499/month** or $4,788/year. It includes 100,000 credits per month (500 active authentications, up to 200,000 events) — [Terra pricing docs](https://docs.tryterra.co/health-and-fitness-api/pricing)
- Overage: $0.005/credit up to 1M credits, then $0.003. At 200 credits per active authentication, that is about $1/user/month beyond the allowance (derived) — [Terra pricing docs](https://docs.tryterra.co/health-and-fitness-api/pricing)
- "There is no free trial or free developer plan." Add-ons: Streaming $99/mo, Planned Workouts $99/mo, Health Scores $499/mo, Lab Reports $499/mo, Graph $50/mo — [Terra pricing docs](https://docs.tryterra.co/health-and-fitness-api/pricing)
- A BAA requires Enterprise — [Terra unified pricing](https://docs.tryterra.co/unified-api/pricing)
- **Conflict:** third-party listings say "$399/month", which is probably stale — [SourceForge](https://www.sourceforge.net/software/product/Terra-API)

**ROOK, Spike, Thryve, Sahha** (mostly from Sahha's self-interested comparison pages)
- **ROOK:** no free production tier. Lowest plan $399/mo, with scoring, granular data and webhooks billed extra — [Sahha vs ROOK](https://sahha.ai/compare/sahha-vs-rook/). Capterra mentions a free version, which conflicts — [Capterra](https://www.capterra.co.uk/software/1061567/rook)
- **Spike:** from $450/mo, no free tier, no self-serve. Reportedly acquired by Raintree Systems in July 2026 (unconfirmed elsewhere) — [Sahha: Spike alternatives](https://sahha.ai/compare/spike-api-alternatives/)
- **Thryve:** Sahha lists a 25-user free trial and €499/mo for 500 users — [Sahha: Thryve alternatives](https://sahha.ai/compare/thryve-alternatives/). iTechGuides says there is no free plan, only a 14-day trial — [iTechGuides](https://www.itechguides.com/products/thryve/)
- **Sahha:** 30-day free trial, $299/mo billed annually for 1,000 users — [Sahha: Terra alternatives](https://sahha.ai/compare/terra-alternatives/)
- **Open Wearables:** open-source and self-hostable — [openwearables.io vs Terra](https://openwearables.io/compare/terra.md)

**Direct APIs**
- **WHOOP:**
  - OAuth 2.0 REST API v2 (introduced July 2025) covering recovery, sleep, workouts, cycles and body measurements — [WHOOP developer docs](https://developer.whoop.com/docs/developing/oauth); [Terra blog on WHOOP API 2026](https://tryterra.co/blog/whoop-api-data-access-permissions-limitations-2026)
  - Webhooks (HMAC SHA-256 signed) cover recovery, sleep and workouts only. Day Strain, cycles and body measurements need polling — [Terra blog on WHOOP API 2026](https://tryterra.co/blog/whoop-api-data-access-permissions-limitations-2026)
- **Oura:**
  - API v2 with OAuth2 is the only integration point, and Oura recommends webhooks — [Oura API docs](https://cloud.ouraring.com/docs/authentication)
  - API applications are limited to **10 users** until Oura approves them. After approval there is no user cap — [Oura OpenAPI spec](https://cloud.ouraring.com/v2/static/json/openapi-1.35.json) (via search summary)
- **Withings:**
  - Public API with a standard OAuth 2.0 authorization-code flow. "No contract required — create app at developer dashboard." Scopes include `user.metrics`, `user.activity` and `user.sleepevents` — [Withings developer reference](https://developer.withings.com/llms.md); [developer.withings.com](https://developer.withings.com/)
  - Supports notification subscriptions — [Withings developer reference](https://developer.withings.com/llms.md)
- **Garmin:**
  - Access to the Connect Developer Program is "free to approved business developers" — [Garmin Health API](https://developer.garmin.com/gc-developer-program/health-api)
  - Terra reports that Garmin has **paused new applications** to the program with no reopening date — [Terra blog: Garmin program pause](https://tryterra.co/blog/garmin-connect-developer-program-pause)
  - Forum users report the form being removed or requests going unanswered — [Garmin forums](https://forums.garmin.com/developer/connect-iq/f/discussion/434542/garmin-connect-developer-program---access-request-rejected-without-notification)
  - Garmin's site describes Starter (immediate access) and Enterprise tiers, which conflicts with the pause reports — [Garmin enterprise Health API](https://developer.garmin.com/gc-developer-program/enterprise/health-api/)

### Inferences
- **Aggregator vs direct, for this project:** at $300-500/mo minimum, aggregators only pay off at hundreds of users or many brands. Cheapest stack:
  - **Apple Health:** Capacitor plugin, on-device, no backend.
  - **Withings:** easiest direct OAuth.
  - **WHOOP:** direct OAuth plus webhooks, with polling for strain.
  - **Oura:** direct, fine for at most 10 users without approval.
  - **Garmin:** via Apple Health (Garmin Connect can write to HealthKit **[UNVERIFIED]**) or an aggregator later.
- WHOOP-proprietary scores (recovery, strain) generally require the WHOOP API, since Apple Health gets only raw metrics **[UNVERIFIED]**.
- Junction's free sandbox makes it the cheapest aggregator to prototype against, and its $300/mo Launch plan is the cheapest verified self-serve production plan.

### Gaps
- WHOOP's commercial-use terms, its rate limits, and whether it needs app approval.
- Terra's Apple Health SDK requirement, from Terra's docs.
- Whether any aggregator ships a Capacitor plugin.

---

## 4. Minimal backend options for a solo developer

### Takeaway
A backend is needed as soon as any of these arrive: an LLM key, a wearable OAuth secret, webhooks, scheduled digests or accounts.
- **Supabase free:** Postgres + Auth + Edge Functions + RLS + storage. It covers everything, but free projects **pause after 1 week of inactivity**. Pro is $25/mo.
- **Cloudflare Workers free:** 100k requests/day, 5 cron triggers, D1 with 5 GB. It is the cheapest always-on choice for an LLM proxy, webhook receiver and cron, but auth must be added separately.
- **Vercel Hobby:** works but has hard caps and a non-commercial restriction (see below).

### Cited Findings
- **Supabase Free ($0):**
  - Up to 2 active projects, 500 MB DB (shared CPU, 500 MB RAM), 50,000 MAU, 500,000 Edge Function invocations, 1 GB file storage, 5 GB egress — [Supabase pricing](https://supabase.com/pricing)
  - "Free projects are paused after 1 week of inactivity." — [Supabase pricing](https://supabase.com/pricing)
- **Supabase Pro (from $25/mo):**
  - 100k MAU then $0.00325/MAU. 8 GB disk then $0.125/GB. 250 GB egress. 100 GB storage. 2M Edge Function invocations then $2/M. $10 compute credit (one Micro instance). Extra projects from $10/mo — [Supabase pricing](https://supabase.com/pricing)
  - HIPAA is a paid add-on on **Team and Enterprise only**, not Free or Pro — [Supabase pricing](https://supabase.com/pricing)
- **Cloudflare Workers:**
  - Free: 100,000 requests/day and 10 ms CPU per invocation. Paid: $5/mo minimum, 10M requests/month included then $0.30/M, CPU up to 5 min per invocation — [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
  - Waiting on `fetch()` does **not** count toward CPU time, so an LLM proxy fits within 10 ms of CPU — [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
  - Cron Triggers: **5 per account on Free** and 1,000 on Paid. Subrequests: 50 per invocation on Free, 10,000 on Paid — [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
  - D1 free: 5M rows read/day, 100k rows written/day, 5 GB total, 10 databases — [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- **Vercel:**
  - Hobby: $0/mo, 1M function invocations/month, 4 h Active CPU, 100 GB transfer. Hobby users "cannot purchase additional usage". Cron is "Included" — [Vercel pricing](https://vercel.com/pricing); [Vercel fair use, updated 2026-11-12](https://vercel.com/docs/limits/fair-use-guidelines)
  - A Hobby team that exceeds its limits can be paused for up to 30 days and does not resume automatically — [Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines)
  - Pro: $20/mo — [Vercel pricing](https://vercel.com/pricing)
  - The fetched pages did **not** state the non-commercial restriction on Hobby (see Gaps).

### Inferences
- **What needs a server:**
  1. Hiding LLM API keys. A key in a GitHub Pages bundle is public, so this is the first need.
  2. OAuth client secrets and refresh tokens for WHOOP, Oura and Withings.
  3. Wearable webhooks.
  4. Scheduled jobs (daily coach digest, Web Push sends).
  5. Accounts and sync.
- **Suggested path:**
  - **Stage A:** a Cloudflare Worker (free) as the LLM proxy, OAuth callback and webhook endpoint, with a daily cron and tokens in D1 or KV. Never paused, $0.
  - **Stage B:** when accounts arrive, move to Supabase. Use Pro ($25/mo) once real users exist, to avoid the 1-week pause, or keep the project active with the Worker's cron pinging it.
  - Alternative: Supabase from day one, accepting the pause risk while prototyping.
- **Security and compliance:**
  - Encrypt OAuth tokens at rest and minimise stored health data.
  - A consumer self-tracking app is generally not a HIPAA covered entity or business associate, so no BAA is needed **[UNVERIFIED - background knowledge]**.
  - The FTC Health Breach Notification Rule and state laws such as Washington's My Health My Data Act likely apply **[UNVERIFIED]**.
  - Supabase HIPAA is Team-plan-and-above only, so it is not a factor at this stage.

### Gaps
- Vercel's Hobby "personal, non-commercial use only" restriction is believed to be in the Vercel Terms / Hobby plan docs **[UNVERIFIED - background knowledge]**. It was not on the fetched fair-use page.
- Firebase (Spark vs Blaze, Cloud Functions requiring Blaze) and Convex free tiers were not fetched **[UNVERIFIED]**.
- Supabase Vault/pgsodium for token encryption was not verified.
- FTC HBNR and Washington MHMDA applicability were not researched.

---

## 5. Monetization and App Store review risk

### Takeaway
- **Native app:** must use Apple IAP for subscriptions (3.1.1), but US-storefront apps may now also link to external (Stripe) purchase pages without an entitlement (3.1.1(a)). Apple's commission on link-outs is still being litigated.
- **Commission:** the Small Business Program cuts Apple's cut to 15% for developers under $1M proceeds.
- **RevenueCat:** free under $2.5k monthly tracked revenue, then 1%.
- **PWA:** can use Stripe freely.
- **Review risk:** peptide trackers are clearly getting approved (several live in 2026). The main risk is **Guideline 1.4.2**: drug dosage calculators must come from a manufacturer, hospital, pharmacy or other approved entity, or have FDA-equivalent approval. A reconstitution or dose calculator is the feature most likely to trigger rejection.

### Cited Findings
**Payments and rulings**
- **Rulings timeline:**
  - April 2025: the district court ordered Apple to allow US external purchase links with no commission and no scare screens — [TechCrunch, May 2025](https://techcrunch.com/2025/05/05/apple-appeals-decision-that-forced-it-to-allow-links-to-external-payments-in-apps)
  - June 2025: the Ninth Circuit denied Apple's stay — [MacRumors, June 2025](https://www.macrumors.com/2025/06/04/apple-app-store-rule-change-pause-rejected/)
  - December 2025: the appeals court allowed Apple to charge a "reasonable commission" on link-outs and to stop links being more prominent than IAP — [MacRumors, 2025-12-11](https://www.macrumors.com/2025/12/11/APPLE-APP-STORE-FEES-EXTERNAL-PAYMENT-LINKS/)
  - A May 2026 Supreme Court stay application was reported in search snippets only and is unconfirmed.
- **Current guideline text:**
  - 3.1.1: unlocking features or subscriptions "must use in-app purchase" — [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
  - 3.1.1(a): external-purchase-link entitlements "are not required for developers to include buttons, external links, or other calls to action in their United States storefront apps." Outside the US, such links are prohibited except through regional entitlements — [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- **Apple Small Business Program:**
  - 15% commission on paid apps and IAP for developers with up to US$1M proceeds in the prior calendar year, and for developers new to the App Store. Crossing $1M reverts to the standard rate for the rest of the year — [Apple Small Business Program](https://developer.apple.com/app-store/small-business-program/)
  - Enrollment requires being an Account Holder, accepting the Paid Apps agreement, and listing associated accounts — [Apple Small Business Program](https://developer.apple.com/app-store/small-business-program/)
  - The page mentions a further-reduced 10% "for developers on the alternative terms in the EU in the App Store Small Business Program and for subscriptions after their first year". Whether the 10% after-first-year rate applies outside the EU alternative terms is ambiguous on the page — [Apple Small Business Program](https://developer.apple.com/app-store/small-business-program/)
- **RevenueCat:**
  - No charge in months under **$2.5K monthly tracked revenue** (USD, before the platform cut). Above that, Pro is **1% of MTR**. All features are included. Enterprise is custom — [RevenueCat pricing](https://www.revenuecat.com/pricing/)
  - The pricing page does not detail web billing or Stripe pricing — [RevenueCat pricing](https://www.revenuecat.com/pricing/)

**App Review guidelines (verbatim, current)**
- **1.4.1:** medical apps "that could provide inaccurate data or information, or that could be used for diagnosing or treating patients may be reviewed with greater scrutiny". Apps "should remind users to check with a doctor" — [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- **1.4.2:** "Drug dosage calculators must come from the drug manufacturer, a hospital, university, health insurance company, pharmacy or other approved entity, or receive approval by the FDA or one of its international counterparts." — [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- **1.4.3:** apps that "encourage consumption of... illegal drugs" are not permitted. "Facilitating the sale of controlled substances (except for licensed pharmacies...)" is not allowed — [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- **5.1.1(v):** if the app supports account creation, it must offer account deletion within the app. Apps without significant account-based features must work without login — [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- **5.1.3:**
  - Health, fitness and HealthKit data may not be used for advertising or data mining, and the app must disclose the specific health data it collects.
  - Apps must not write false data into HealthKit, and "may not store personal health information in iCloud" — [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- **4.8:** apps using a third-party social login (Google and others) must also offer an equivalent privacy-preserving login option. This is not required if the app uses only its own account system — [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- **4.2:** apps must be more than "a repackaged website". This is relevant to a Capacitor wrapper, and native HealthKit features help — [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- The guidelines do not mention peptides — [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)

**Evidence that peptide trackers are approved (2026)**
- Many peptide tracker apps are live on the US App Store in 2026: Peptide Progress Tracker, Protocol: Peptides, PeptIQ, PeptideBro, Peptly, PepCore, Peps and others — [App Store search results](https://apps.apple.com/us/app/peptide-progress-tracker/id6773395325); [Protocol: Peptides](https://apps.apple.com/us/app/-/id6764390731); [PeptIQ](https://apps.apple.com/app/id6757513095); [Peptly](https://apps.apple.com/app/id6762308050)
- Peptide Progress Tracker (Health & Fitness, 13+):
  - States it "does not provide medical advice, treatment advice, dosing instructions, diagnosis, or safety guidance".
  - Its unit converter is limited to "volume conversion only", which looks like avoiding a 1.4.2 dosage calculator.
  - Subscriptions: $3.99/mo or $29.99/yr Pro, and $9.99-14.99/mo or $99.99/yr Coach. Version 3.0 shipped in July 2026 — [App Store listing](https://apps.apple.com/us/app/peptide-progress-tracker/id6773395325)
- Other listings describe themselves as "a tracking and reference tool, not a medical device". They note that some peptides are prescription-only or research-use-only, or that the substances are research chemicals not approved for human use in many jurisdictions — [App Store search results summary](https://apps.apple.com/app/id6762308050)
- No public reports of peptide-app rejections were found.

### Inferences
- **Review-risk mitigations** for the App Store build, based on the guidelines plus competitor patterns:
  - Frame the app as a personal log.
  - Avoid any feature that computes a recommended dose. A BAC water reconstitution "concentration" calculator is borderline under 1.4.2; the competitor restricts its converter to volume-only math.
  - Add a medical disclaimer and a "consult a doctor" reminder (1.4.1).
  - Avoid vendor or sourcing links (1.4.3).
  - Do not store health data in iCloud (5.1.3).
  - Provide in-app account deletion once accounts exist (5.1.1(v)).
- The ARA-290 (cibinetide) and research-peptide library content should be presented as reference information with disclaimers, not as dosing protocols.
- **Monetization plan:**
  - PWA: Stripe subscriptions.
  - iOS build: RevenueCat + StoreKit (free until $2.5k MTR), with the Small Business Program enrolled for 15%.
  - Optionally add a US-only Stripe link-out. The fee for that is uncertain until the litigation settles.

### Gaps
- Actual rejection cases for peptide or dosage apps (none found).
- Whether Apple's December 2025-allowed link-out commission has been set and implemented as of December 2026.
- RevenueCat web billing (Stripe) pricing and the Capacitor SDK name (`@revenuecat/purchases-capacitor`) **[UNVERIFIED]**.
- Stripe fees **[UNVERIFIED: about 2.9% + 30¢ US card, plus Billing fee]**.

---

## 6. Migration path: localStorage → IndexedDB → cloud sync with accounts

### Takeaway
WebKit's storage policy makes installed Home Screen data fairly durable (large quota, its own 7-day counter, `persist()` favoured), but eviction is still possible. Add export/import immediately, move to IndexedDB before storing photos, and add Supabase-style accounts with local-first sync only when multi-device or paid features arrive.

### Cited Findings
- Home Screen web apps have their own days-of-use counter for ITP's 7-day wipe — [WebKit 2020](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)
- Storage quota is up to 60% of disk per origin, `persist()` is favoured for Home Screen apps, and LRU eviction applies under storage pressure — [WebKit 2023](https://webkit.org/blog/14403/updates-to-storage-policy/)
- Accounts in the native app require in-app account deletion (5.1.1(v)), and health data may not be stored in iCloud (5.1.3(ii)) — [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- Supabase free tier: 50k MAU and 500 MB DB, but projects pause after 1 week of inactivity — [Supabase pricing](https://supabase.com/pricing)

### Inferences (implementation specifics **[UNVERIFIED - background knowledge]**)
1. **Now:** add versioned JSON export/import (download or Share Sheet, plus a file-input restore). Call `navigator.storage.persist()` and check `persisted()`. Add a `schemaVersion` field. Prompt Safari-tab users to install to the Home Screen.
2. **IndexedDB:** migrate via `idb-keyval`, `idb` or Dexie.js. Do it before storing meal photos, since localStorage is about 5 MB and synchronous. Run a one-time migration on load: read the localStorage keys, write them to IndexedDB, set a flag, and keep the old keys for one version. Inside Capacitor, WKWebView storage is the same WebKit storage. `@capacitor-community/sqlite` or Capacitor Preferences are the more durable native options.
3. **Accounts + sync:**
   - Supabase Auth (email magic link; no social login means 4.8 does not require an extra login option), Postgres with RLS, and in-app account deletion.
   - Local-first pattern: IndexedDB as the source of truth, `updated_at` timestamps, last-write-wins per record, and soft-delete tombstones.
   - Dexie Cloud, PowerSync, ElectricSQL or Convex if sync becomes complex.
4. Keep the export format stable. It doubles as data portability and backup.

### Gaps
- None of the specific library recommendations (Dexie, idb, PowerSync, Capacitor SQLite) were verified against current docs.

---

## Summary decision guide (synthesis)

| Need | PWA only? | Needs native wrapper? | Needs backend? | Cheapest path (verified prices) |
|---|---|---|---|---|
| Apple Health / HealthKit | No | **Yes**: Capacitor + @capgo/capacitor-health | No | Codemagic free 500 macOS min/mo (or GitHub Actions $0.062/min, free if public repo) + Apple Developer Program (~$99/yr, unverified) + TestFlight (100 internal testers) |
| Withings | Yes (via backend OAuth) | No | **Yes** | Direct OAuth, no contract; Cloudflare Worker free tier |
| WHOOP | Yes (via backend) | No | **Yes** | Direct OAuth v2 + webhooks (recovery/sleep/workout), poll for strain |
| Oura | Yes (via backend) | No | **Yes** | Direct OAuth v2, at most 10 users before Oura approval |
| Garmin | Not directly (program paused) | Via HealthKit | - | Read Garmin data through Apple Health, or Junction Launch $300/mo later |
| Vision LLM calories | Yes (camera file input) | No | **Yes** (hide key) | Cloudflare Worker proxy (fetch wait is not CPU time) |
| Barcode scan | Yes, via JS/WASM lib | Optional native plugin | No | BarcodeDetector is disabled by default on iOS Safari |
| LLM coach + daily digest | Yes (Web Push, installed PWA, iOS 16.4+) | No | **Yes** | Cloudflare Cron (5 free) or Supabase |
| Accounts + sync | Yes | No | Yes | Supabase free (pauses after 1 week idle) then Pro $25/mo |
| Paid subscriptions | Stripe on web | IAP via RevenueCat (free < $2.5k MTR, then 1%); US link-out allowed | Yes | Small Business Program 15% |
| App Store approval | n/a | Peptide trackers are approved in 2026; avoid dose calculators (1.4.2) | n/a | Disclaimers, volume-only converters |
