# Smart Scale Integration (Withings focus) for a Peptide + Nutrition Tracker

> **Status note (revised 2026-12-06, second pass):** The first pass was cut off by a tool usage limit. This second pass checked most of the earlier "[UNVERIFIED - prior knowledge]" items against live sources and replaced them with cited findings.
>
> - **What was checked:** the official Withings OpenAPI spec (`developer.withings.com/openapi.yaml`, retrieved and searched locally), the Withings notifications guide, Withings support articles, the Withings API plans page, MacroFactor help pages, peer-reviewed studies, and **live HTTP probes of `wbsapi.withings.net`** run from the researcher's machine on 2026-12-06.
> - **Still unverified:** A few items remain marked **[UNVERIFIED]** where no source could be found.
> - **Biggest late-2026 change found:** Withings now requires a paid **Withings+** membership for end users to share data with apps on the free API plan, and with Apple Health / Health Connect. This applies to Withings accounts created after Oct 12-13, 2026 (see Q1 and Q4).

---

## 1. Withings Public API: registration, OAuth 2.0, signing/nonce, scopes, Getmeas + meastypes, attrib/category, Notify, rate limits, cost, CORS

### Takeaway
- **Sign-in:** The Withings Public API is a standard OAuth 2.0 authorization-code API. Access tokens last 3 hours. Refresh tokens last 1 year and rotate on each use.
- **Data:** Body data comes from `POST /measure action=getmeas`, with each value encoded as `value * 10^unit`.
- **Webhooks:** Withings sends form-encoded POSTs, keyed by `appli`, with a documented retry schedule.
- **Signatures:** Nonce/HMAC signatures are needed only for partner-management endpoints. Ordinary data calls and per-user webhook subscriptions do not need them.
- **CORS:** Live probes show the API **does** return `Access-Control-Allow-Origin: *`. However, the token exchange needs `client_secret`, so a small backend is still the correct design.
- **Free plan:** It covers core body metrics. Advanced biomarkers such as vascular age are on a paid plan. For Withings accounts created after Oct 12, 2026, the end user also needs Withings+ to share data with free-plan apps.

### Cited Findings

**OAuth 2.0 / tokens**
- **Authorize URL:** `https://account.withings.com/oauth2_user/authorize2` with `response_type=code`, `client_id`, `scope`, `redirect_uri`, `state`. `mode=demo` lets you test without a device. — [Withings llms.md](https://developer.withings.com/llms.md)
- **Token endpoint:** `POST https://wbsapi.withings.net/v2/oauth2`, `action=requesttoken`, with `grant_type=authorization_code` or `refresh_token`. — [Withings llms.md](https://developer.withings.com/llms.md)
- **Lifetimes:** The authorization code lasts 30 s, the access token 3 h (10800 s), and the refresh token 1 year. — [Withings llms.md](https://developer.withings.com/llms.md)
- **Rotation:** Each refresh issues a new refresh token, and the old one stops working 8 h later. Persist the new token every time. — [Withings llms.md](https://developer.withings.com/llms.md)
- **Scopes:** `user.info`, `user.metrics`, `user.activity`, `user.sleepevents`. — [Withings llms.md](https://developer.withings.com/llms.md)
- **Flow type:** The spec says the API "supports the Authorization Code Flow, which is suitable for server-side applications." — [Withings OpenAPI spec](https://developer.withings.com/openapi.yaml)
- **Wrong domain:** The `wbsapi.withings.com` domain does not work; the correct host is `wbsapi.withings.net`. — [Withings dropship/cellular FAQ](https://developer.withings.com/developer-guide/v3/integration-guide/dropship-cellular/faq/) (search snippet)

**Signature / nonce**
- **Getnonce:** Call `POST https://wbsapi.withings.net/v2/signature` with `action=getnonce`, `client_id`, `timestamp` and `signature`. — [Withings OpenAPI spec](https://developer.withings.com/openapi.yaml)
  - **Signing steps:**
    1. Sort `action`, `client_id` and `timestamp` alphabetically.
    2. Concatenate their *values*, comma-separated (`value1,value2,value3`).
    3. Compute HMAC-SHA256 using the partner `client_secret` as the key.
  - **Validity:** A nonce is valid for **30 minutes** and can be used once (replay protection).
- **Endpoints that require a signature and nonce** in the spec:
  - OAuth2 `recoverauthorizationcode`, `listusers`, `revoke`, `getdemoaccess`, `createclient`
  - Device v2 `enablefeature` / `disablefeature` / `getfeatures` / `endpartnerprogram`
  - Dropshipment `createorder`
  - Notify `subscribe` only for the `NO_ACCOUNT_ASSOCIATED` event (appli 53)

  `recoverauthorizationcode` "will only work for partners having signed a contract with Withings (Withings Mobile SDK or Withings Cellular)." — [Withings OpenAPI spec](https://developer.withings.com/openapi.yaml)
- **Not required for data calls:**
  - Getmeas lists `signature` as **not required**.
  - For Health Data API Notify subscriptions: "use a valid access_token in the header but don't use signature and nonce."

  — [Withings OpenAPI spec](https://developer.withings.com/openapi.yaml)
- **Request-signing recipe (partner endpoints):** Sort the params, build comma-separated values, HMAC-SHA256 with `client_secret`, lowercase hex, then add `signature` and `signature_type=hmac_sha256`. — [Withings llms.md](https://developer.withings.com/llms.md)

**Getmeas**
- **Endpoint and parameters:** `POST https://wbsapi.withings.net/measure`, `action=getmeas`, with a Bearer token in the `Authorization` header. Optional parameters:
  - `meastype` (a single integer)
  - `meastypes` (comma list, e.g. `1,4,12`)
  - `category`
  - `startdate` / `enddate` (unix timestamps)
  - `lastupdate` ("data that were updated or created after this date", meant to replace start/end dates for sync)
  - `offset` (pagination when `more=1`)

  — [Withings OpenAPI spec](https://developer.withings.com/openapi.yaml)
- **Category:** `1` = real measures, `2` = user objectives. — [Withings OpenAPI spec](https://developer.withings.com/openapi.yaml)
- **Response:** `updatetime`, `timezone`, `measuregrps[]`, `more`, `offset`. A measure group bundles measures taken at the same time. "Every time a measure is create/updated/deleted, the corresponding measure group is updated." — [Withings OpenAPI spec](https://developer.withings.com/openapi.yaml)
- **`measuregrp_object` fields:** `grpid` (int64), `attrib`, `date` (when taken), `created` (when stored), `modified` (last update), `category`, `deviceid`, `hash_deviceid`, `measures[]`, `model` (device model string). — [Withings OpenAPI spec](https://developer.withings.com/openapi.yaml)
- **Value decoding:** real value = `value * 10^unit` (e.g. `7500 * 10^-2 = 75.00 kg`). — [Withings llms.md](https://developer.withings.com/llms.md)
- **Official `attrib` table:**

  | Value | Meaning |
  |---|---|
  | 0 | Captured by a device and known to belong to this user (not ambiguous) |
  | 1 | Captured by a device but may belong to other users (ambiguous) |
  | 2 | Entered manually for this user |
  | 4 | Entered manually during user creation (may not be accurate) |
  | 5 | "Measure auto", BPM only |
  | 7 | Measure confirmed (user confirmed a detected activity) |
  | 8 | Same as 0 |
  | 15 | Performed in specific guided conditions (Nerve Health Score) |

  — [Withings OpenAPI spec](https://developer.withings.com/openapi.yaml)
- **`model` strings for scales** listed in the spec: Withings WBS01, WS30, Kid Scale, Smart Body Analyzer, Body+, Body Cardio, Body, Body Scan, Body Pro, WBS10, WBS11, Body Comp, Body Pro 2. The model list retrieved did **not** contain "Body Smart", "BodyScan 2" or "BodyFit", so the spec's list may lag the product line. — [Withings OpenAPI spec](https://developer.withings.com/openapi.yaml)
- **Official meastype table:**

  | Code | Measure |
  |---|---|
  | 1 | Weight (kg) |
  | 4 | Height (m) |
  | 5 | Fat-free mass (kg) |
  | 6 | Fat ratio (%) |
  | 8 | Fat mass weight (kg) |
  | 9 | Diastolic BP (mmHg) |
  | 10 | Systolic BP (mmHg) |
  | 11 | Heart pulse (bpm), BPM and scale devices only |
  | 12 | Temperature (°C) |
  | 54 | SpO2 (%) |
  | 71 | Body temperature (°C) |
  | 73 | Skin temperature (°C) |
  | 76 | Muscle mass (kg) |
  | 77 | Hydration (kg) |
  | 88 | Bone mass (kg) |
  | 91 | Pulse wave velocity (m/s) |
  | 123 | VO2 max (ml/min/kg) |
  | 130 | AFib result |
  | 135 | QRS interval (ECG) |
  | 136 | PR interval (ECG) |
  | 137 | QT interval (ECG) |
  | 138 | Corrected QT interval (ECG) |
  | 139 | AFib from PPG |
  | 147 | Urinary pH |
  | 148 | Urine specific gravity |
  | 151 | Urinary nitrites |
  | 155 | Vascular age |
  | 167 | Nerve health score, conductance, 2 electrodes, feet |
  | 168 | Extracellular water (kg) |
  | 169 | Intracellular water (kg) |
  | 170 | Visceral fat (unitless) |
  | 173 | Fat-free mass for segments |
  | 174 | Fat mass for segments |
  | 175 | Muscle mass for segments |
  | 182 | Blood glucose (mg/dL), Smart Meter only |
  | 196 | Nerve response score (NRS) |
  | 204 | Urinary ketones |
  | 205 | Urinary vitamin C |
  | 226 | Basal metabolic rate (BMR) |
  | 227 | Metabolic age |
  | 229 | Electrochemical skin conductance (ESC) |
  | 248 / 249 / 251 | Urinary calcium / creatinine / Ca:Cr ratio |
  | 302 / 303 | SpO2 / pulse, Smart Meter pulse oximeters |

  — [Withings OpenAPI spec](https://developer.withings.com/openapi.yaml)
- This **confirms 155 = vascular age and 170 = visceral fat**, matching the [apis.io mirror](https://apis.io/apis/withings/withings-measure-api/). It contradicts the community [withings-mcp types file](https://glama.ai/mcp/servers/@gchallen/withings-mcp/blob/e18650965463dfd86e0a44c06df185742614048a/bin/types.d.ts), which labels 155 "metabolic age" (metabolic age is officially 227). **Correction to the first-pass notes:** 196 is the Nerve Response Score, not "electrodermal activity".

**Other endpoints**
- **Activity:** `POST /v2/measure` `action=getactivity`
- **Sleep:** `POST /v2/sleep` `action=getsummary`
- **Devices:** `POST /v2/user` `action=getdevice`

— [Withings llms.md](https://developer.withings.com/llms.md)

**Notify (webhooks)**
- **API calls:**
  - `POST /notify` `action=subscribe` with `callbackurl` and `appli`.
  - `action=list` shows subscriptions; `get`, `revoke` and `update` also exist.
  - `get` defaults to appli=1 if none is given.
  - "You need to subscribe for each individual user."

  — [Withings OpenAPI spec](https://developer.withings.com/openapi.yaml); [Withings llms.md](https://developer.withings.com/llms.md)
- **appli codes:**

  | appli | Event |
  |---|---|
  | 1 | Body metrics |
  | 4 | Sleep |
  | 16 | Blood pressure |
  | 44 | ECG |
  | 46 | Activity |
  | 54 | AFib PPG |
  | 53 | `NO_ACCOUNT_ASSOCIATED` (partner devices) |

  — [Withings llms.md](https://developer.withings.com/llms.md); [Withings OpenAPI spec](https://developer.withings.com/openapi.yaml) (for 53)
- **Callback payload:** Withings POSTs `userid`, `startdate`, `enddate` and `appli`, and you then fetch data for that window. — [Withings llms.md](https://developer.withings.com/llms.md)
- **Delivery rules:** Notifications are `application/x-www-form-urlencoded` POSTs.
  - Your endpoint should return 2xx "within a few seconds".
  - Retries: 5 cycles over about 5 h (T+0, +10 s, +1 min, +1 h, +4 h, with jitter), 2 attempts per cycle.
  - Missed notifications are **not** redelivered, so backfill via `lastupdate`.
  - After 4 consecutive failures Withings sends warning emails. After 20 days of failures the subscription is auto-cancelled.
  - You can add a secret token query param to the callback URL and verify it.
  - Withings publishes source IPs as DNS TXT records: `ipblock-notify.withings.net` (EU/default) and `ipblock-notify.us.withingsmed.net` (US medical cloud).

  — [Withings Notifications overview](https://developer.withings.com/developer-guide/v3/data-api/notifications/notification-overview/)

**Rate limits, errors, plans, cost**
- **Polling:** Poll no more than once every 10 min per user. Status 601 means "Too many request". — [Withings llms.md](https://developer.withings.com/llms.md); [Withings OpenAPI spec](https://developer.withings.com/openapi.yaml)
- **Standard limit:** 120 requests/minute, as summarized from the notifications guide. — [Withings Notifications overview](https://developer.withings.com/developer-guide/v3/data-api/notifications/notification-overview/)
- **Plans:** — [Withings API plans](https://static.withings.com/content/api/plans/plans.html)
  - **"Start for Free":** Self-serve, standard rate limit, webhooks supported. Covers core biomarkers only (Activity, Sleep, Body, Heart); Advanced Biomarkers are not included.
  - **Enterprise:** Custom pricing, 1,500+ req/min, US hosting, HIPAA.
  - **Advanced Biomarkers:** Custom pricing. Adds FDA/CE-cleared biomarkers: ECG, AFib, SpO2, **vascular age**, AHI.
- **Free-plan user cap (sources conflict):** The plans page as fetched says **100** active users ("more after Withings review"). A search-engine summary of the same page said **10**. The page itself is treated as authoritative here. — [Withings API plans](https://static.withings.com/content/api/plans/plans.html)
- **Withings+ requirement on the free plan:** Withings+ is "Required for your users." Accounts created after **October 12, 2026** need an active membership to share data with a free-plan app, "including apps already live". Earlier accounts are unaffected. — [Withings API plans](https://static.withings.com/content/api/plans/plans.html)
- **Withings+ price and stated reason:** $99.50/yr or $9.95/mo in the US. Withings tied the change to its AI Connector rollout. — [Terra blog](https://tryterra.co/blog/withings-apple-health-sync-subscription-new-accounts); [Android Authority](https://androidauthority.com/withings-apple-health-google-health-connect-sync-paywall-3724240)
- **Earlier claim:** The Public API was described as requiring no contract. — [Withings llms.md](https://developer.withings.com/llms.md)

**CORS (live probe, 2026-12-06)** — researcher's own `curl` tests against production, not a published source
- **Preflight:** `OPTIONS https://wbsapi.withings.net/measure` with `Origin: http://localhost:5173` returned HTTP 200 with:
  - `access-control-allow-origin: *`
  - `access-control-allow-methods: GET, POST, OPTIONS`
  - `access-control-allow-headers: Content-Type, *`

  (The body was `{"status":2554,"error":"Not implemented"}`.)
- **Other endpoints:** `POST /measure` and `POST /v2/oauth2` returned the same `access-control-allow-origin: *` header.
- **Token as body parameter:** `action=getmeas&access_token=<bogus>` in the form body returned `401 invalid_token`, the same as sending it as a Bearer header. So the server reads a form-body `access_token`, although this is undocumented.

### Inferences
- **CORS verdict:**
  - Browser JS *can* technically read Withings API responses.
  - Per the Fetch spec, a wildcard `*` in `Access-Control-Allow-Headers` does **not** cover the `Authorization` header. A browser preflight for `Authorization: Bearer` would likely fail.
  - The working browser pattern would be a "simple" form-encoded POST with `access_token` in the body. That relies on undocumented behavior.
  - The **token exchange and refresh require `client_secret`**, and Withings documents the flow as server-side. Shipping the secret in a PWA would expose it.
  - **Recommendation:** Use a tiny backend (Cloudflare Worker / Vercel / Supabase Edge Function) for the OAuth code exchange, refresh-token rotation, webhook receipt and Getmeas. Proxy normalized data to the PWA.
- **Sync design:**
  - Subscribe `appli=1` per user and protect the callback with a secret token.
  - Return 200 immediately, then fetch Getmeas with `lastupdate=<cursor>`.
  - Upsert by `grpid` and honor `modified`, because groups are updated on edit or delete.
  - Run a daily `lastupdate` backfill cron, since failed webhooks are not redelivered.
- **Data hygiene:**
  - Filter `category=1`.
  - Keep `attrib` ∈ {0, 8} for trend analysis.
  - Flag `attrib=1` (ambiguous, possibly another household member).
  - Exclude 2/4 from body-comp analysis.
  - Request `meastypes=1,5,6,8,76,77,88,168,169,170,226,227` (plus 173-175 for Body Scan).
- **Account-date check:** The developer should check their own Withings account creation date. If it is after Oct 12, 2026, a Withings+ membership is needed even for a personal free-plan app.
- **Plan gating:** Vascular age (155) is explicitly listed under the Advanced Biomarkers plan, so it is likely unavailable on the free plan. The developer can test this with their own account.

### Gaps
- Whether visceral fat (170), ECW/ICW, segmental data and metabolic age are delivered on the free plan was not confirmed. The plans page names only vascular age among the scale metrics as "advanced".
- The exact free-plan active-user cap is 100 vs 10, depending on how the page is read.
- The full Notify appli list from the spec section was truncated. Whether codes 50-52 or 55 (e.g. "in bed" events) still exist was not confirmed.
- Whether the form-body `access_token` is officially supported or a legacy quirk is undocumented.

---

## 2. Which Withings models measure what; accuracy of Withings BIA

### Takeaway
- **Model ladder:**
  - **Body:** weight/BMI only
  - **Body+:** adds fat, muscle, bone and water
  - **Body Smart:** adds visceral fat, BMR and heart rate, but no vascular age or PWV
  - **Body Comp:** adds vascular age/PWV and the Nerve Health Score
  - **Body Scan / BodyScan 2:** add a 6-lead ECG and segmental composition
  - **BodyFit:** segmental composition without ECG
- **Accuracy:** Weight is accurate. Body-composition accuracy has only weak support:
  - The only independent DXA study (Withings Body Cardio, 2021) found median fat-mass errors of several kg.
  - Withings' own Body Scan study reports correlation (r = 0.99), not individual agreement.

### Cited Findings
- **Per-model metrics:** — [Withings Support: Scales Comparing Metrics and Features](https://support.withings.com/hc/en-us/articles/48036449080465-Scales-Comparing-Metrics-and-Features)
  - **Body:** Weight and BMI only (no composition).
  - **Body+:** Adds fat, muscle, bone and water mass.
  - **Body Cardio:** Body+ metrics plus heart rate, vascular age and PWV (PWV listed for the EU).
  - **Body Smart:** Body+ metrics plus lean mass, **visceral fat**, BMR and heart rate. **No vascular age, no PWV, no NHS, no ECG, no segmental.**
  - **Body Comp:** Body Smart metrics plus **vascular age**, PWV (EU) and **Nerve Health Score**. No ECG, no segmental.
  - **Body Scan (gen 1, WBS08):** Adds **6-lead ECG, AFib detection, segmental composition** and NHS.
  - **BodyScan 2:** Adds SpO2, heart age, Cardio Responsiveness/Efficiency scores and a **Nerve Response Score** (instead of NHS).
  - **BodyFit:** Segmental composition, visceral fat, vascular age and PWV, but no ECG, AFib or SpO2.
- **Segmental zones:** Withings' comparison pages describe Body Scan segmental composition as fat and muscle distribution across 6 body zones; one regional page says 5. — [Withings compare scales](https://www.withings.com/us/en/scales/compare) (search summary)
- **US pricing at search time:** Body Smart about $89.95-129.95, Body Comp about $189.95-229.95, Body Scan $279.95 (sale). — [Withings compare scales](https://www.withings.com/us/en/scales/compare) (search summary)
- **Independent validation (2021):** — [Frija-Masson et al., JMIR mHealth uHealth 2021;9(4):e22487](https://pmc.ncbi.nlm.nih.gov/articles/PMC8122302/)
  - Design: Bichat Hospital, Paris. Each patient was weighed on one of 3 smart scales immediately after a DXA scan (Lunar iDXA).
  - The **Nokia Withings Body Cardio** group had n = 48.
  - Weight error: median 0.25 kg (IQR -0.10 to 0.52).
  - Fat mass error: median **-3.7 kg (IQR -8.0 to 0.28)**, an underestimate.
  - Fat-free mass error: about **+4.0 kg (IQR 0.1 to 7.6)**, per the Results text. The abstract's figures look like a copy error.
  - The authors concluded the scales are accurate for weight but not body composition, and "should not replace DEXA in patient care."
- **Withings-run study (2025):** — [Withings blog: Body Scan vs DEXA](https://www.withings.com/us/en/blog/research/body-scan-dexa-scan-reliability)
  - Body Scan vs DEXA, n = 80, with the Mon Stade sports-health center.
  - Correlations: total fat mass r = 0.99, lean mass r = 0.98, total water r = 0.95.
  - Withings itself notes that 99% correlation does not mean a single reading is within ±1% of DEXA.
  - Described as an internal comparative study, not independent.

### Inferences
- A 99% correlation is compatible with a sizable systematic bias, while a median fat-mass bias of -3.7 kg is large next to the changes a peptide cycle might produce.
- Use Withings composition only as a **same-device, same-conditions trend**. Do not use it as absolute fat %.
- Prefer multi-week smoothed fat-mass and fat-free-mass slopes over day-level values.
- **[UNVERIFIED]** Body Scan uses hand-to-foot multi-frequency BIA (the handle), while the other models are foot-only. This was not confirmed from a Withings spec page this session.

### Gaps
- No independent peer-reviewed validation of Body Comp, Body Smart or Body Scan was found.
- Body Pro / Body Pro 3 capabilities, and which metrics need a Withings+ subscription in the app, were not confirmed.

---

## 3. How MyFitnessPal and MacroFactor ingest scale data

### Takeaway
- **MacroFactor:** Has no direct scale-vendor integrations. It reads weight from Apple Health or Health Connect (plus manual entry) and can write weight back.
- **MyFitnessPal:** Historically links directly to Withings's cloud (server-to-server account link). Many users route Withings → Apple Health → MFP instead because the direct link is unreliable.
- **No official help article retrieved:** MFP's official help center pages were not retrieved, and much of the MFP evidence is anecdotal.

### Cited Findings
- **MacroFactor smart scales:** Smart-scale data reaches MacroFactor via Health Connect or Apple Health: a scale synced to Health Connect sends its weight once Health Connect is connected.
  - Setup path: More > Feature Settings > Integrations.
  - On connect it pulls entries from up to 30 days back, then stays in sync.
  - No Withings/Renpho direct integration is mentioned.

  — [MacroFactor Help: Connect Health Connect, Apple Health, or Fitbit](https://help.macrofactorapp.com/en/articles/65-connect-health-connect-apple-health-or-fitbit)
- **MacroFactor weight export:** Version 2.9.3 added weight import *and export* with the health platform. — [MacroFactor 2.9.3 release notes](https://macrofactor.com/version-2-9-3/) (search snippet)
- **MacroFactor body fat (dated):** An older note said Apple Health and Google Fit integrations provide both weight and body fat to MacroFactor. It predates the Health Connect migration. — [MacroFactor data sources](https://help.macrofactorapp.com/settings/data_sources/) (search snippet)
- **MacroFactor priority and troubleshooting:** Source priority is Manual > Food Log > Apple Health / Health Connect. Troubleshooting includes checking Health Connect read-weight permission and over-scrolling the Dashboard to force a sync. — [MacroFactor Help](https://help.macrofactorapp.com/en/articles/65-connect-health-connect-or-apple-health) (search snippet)
- **MyFitnessPal / Withings direct link:** Withings has long offered a direct account link: "Your weight will be automatically sent into your MyFitnessPal journal." This page dates from about 2012. — [Withings blog](https://www.withings.com/us/en/blog/you-can-now-connect-your-withings-account-to-myfitnesspal-2)
- **Direct link failures:** In 2023, users reported newer scales (Body Comp/Body Scan) not updating MFP via the direct link. A workaround was Withings → Apple Health → MFP, and Withings support suggested unlinking and relinking. — [Withings community thread](https://support.withings.com/hc/en-us/community/posts/13500826604817-Body-scan-weight-doesn-t-sync-with-3rd-part-apps)
- **Fitbit → MFP:** Users report weight is shared Fitbit → MFP only when logged from an Aria scale. — [Fitbit community](https://community.fitbit.com/t5/Third-Party-Integrations/Fitbit-is-not-syncing-weight-to-MyFitnessPal/td-p/3305299)
- **Garmin ↔ MFP:** MFP support told one user its Garmin integration does not transfer weight from MFP to Garmin Connect. — [Garmin forums](https://forums.garmin.com/apps-software/mobile-apps-web/f/garmin-connect-web/98731/withings-scale-and-garmin-connect/1244735)

### Inferences
- **Two integration archetypes:**
  - (a) Vendor cloud OAuth (MFP ↔ Withings/Fitbit/Garmin), which works on web and PWA.
  - (b) OS health store (MacroFactor ↔ HealthKit/Health Connect), which needs a native app and is limited to the standard types (weight, body fat %, lean mass).
- **Fit for the user's app:** It is a PWA, so (a) is the only automatic option unless it is wrapped with Capacitor or React Native to reach HealthKit/Health Connect.
- **Withings+ applies to both paths:** For accounts created after the Oct 2026 cutoff, Withings+ gates both the free-plan API path and the Apple Health / Health Connect path (Q1, Q4).

### Gaps
- Current (late-2026) MFP help-center pages on device integrations, the partner list and Premium gating were not retrieved.
- MacroFactor's current body-fat import behavior was not confirmed.

---

## 4. What Withings writes to Apple Health

### Takeaway
- Withings shares weight, body fat %, BMI, lean body mass, height and heart data with Apple Health, but not muscle mass, bone mass, water or visceral fat.
- Syncing is not instant on iOS.
- From Oct 2026, new Withings accounts need Withings+ to export to Apple Health and Health Connect.

### Cited Findings
- **Shared types:** The Withings Apple Health article lists categories shared between the apps: weight, body fat percentage, body mass index, lean body mass and height. It also lists heart rate, HRV, resting HR, blood pressure, blood oxygen, blood glucose, body temperature, ECG, respiratory rate, sleep, steps and workouts.
  - Muscle mass, bone mass, water and visceral fat are **not** listed.
  - The article does not separate read from write.
  - Disclaimer: accounts created on or after **Oct 13, 2026** need an active Withings+ subscription to export to partner apps such as Apple Health.

  — [Withings Support: What is Apple Health?](https://support.withings.com/hc/en-us/articles/203934573-Partner-Apps-What-is-Apple-Health)
- **Sync timing:** In App Store review replies, Withings says Apple Health sync "is not automatic" due to an iOS restriction, and suggests opening Apple Health and then refreshing the Withings app. A reviewer notes bone mass and other measures don't reach Apple Health. — [Withings app on App Store](https://apps.apple.com/us/app/withings/id542701020) (search snippet)
- **Health Connect too:** The paywall covers Health Connect as well as Apple Health. Apps reading Withings via a health store inherit the cutoff. — [Terra blog](https://tryterra.co/blog/withings-apple-health-sync-subscription-new-accounts); [Android Authority](https://androidauthority.com/withings-apple-health-google-health-connect-sync-paywall-3724240)
- **Cutoff date (sources conflict):** One source says Oct 12 for the free API plan; the support page says "on or after Oct 13" for Apple Health; the plans page says "after October 12". — [Withings API plans](https://static.withings.com/content/api/plans/plans.html); [Withings Support](https://support.withings.com/hc/en-us/articles/203934573-Partner-Apps-What-is-Apple-Health)

### Inferences
- A native app reading HealthKit would get weight, BF% and lean mass only. The Withings cloud API is the only route to visceral fat, muscle, water, ECW/ICW, segmental data and BMR.

### Gaps
- The exact HealthKit identifiers Withings writes, and whether Withings writes Health Connect `BoneMassRecord` / `BodyWaterMassRecord`, were not confirmed.

---

## 5. Other scale ecosystems

### Takeaway
- **Withings:** The most developer-friendly option, with self-serve OAuth and webhooks, now with Withings+ caveats.
- **Garmin:** Has a Health API that includes body composition, but it requires a business application and approval.
- **Fitbit:** The Fitbit Web API is being shut down in late 2026 in favor of the Google Health API.
- **Renpho:** No official public API; only HealthKit sync, reverse-engineered clients or paid aggregators (Terra, Vital).
- **Eufy / Omron / Etekcity:** Not verified.

### Cited Findings
- **Garmin:** — [Garmin Health API](https://developer.garmin.com/gc-developer-program/health-api); [Nirmitee guide](https://nirmitee.io/blog/garmin-api-integration-guide/); [OpenWearables](https://openwearables.io/blog/garmin-connect-api-developer-guide-activities-health-metrics)
  - The Health API lists Body Composition, available "after approval", with an evaluation environment. Some features are Enterprise-only.
  - Index scale data includes weight, BMI, body fat %, muscle mass, bone mass and body water.
  - The API is not self-serve for individuals.
- **Fitbit:** — [Google Health API about page](https://developers.google.com/health/about); [Fitbit community announcement](https://community.fitbit.com/t5/Web-API-Development/Introducing-the-next-phase-of-the-Fitbit-Web-API/m-p/5828051)
  - Legacy Fitbit Web API support ends Sept 30, 2026.
  - The endpoints are turned off around Oct 30 / Nov 2, 2026 (versions of Google's page conflict), after which they return HTTP 410 Gone.
  - Integrations must migrate to the Google Health API and Google OAuth.
  - Weight/body-fat availability in the new API was not confirmed.
- **Renpho:** — [Renpho reverse-engineering post](https://antoinebou12.github.io/CV/blog/posts/renpho-health-api-blueprint/); [renpho-api on PyPI](https://pypi.org/project/renpho-api/); [hass-renpho](https://github.com/neilzilla/hass-renpho); [Terra Renpho](https://tryterra.co/integrations/renpho); [Vital Renpho](https://tryvital.io/wearables-api/renpho); [Quantified Self forum](https://forum.quantifiedself.com/t/body-fat-scale-with-public-api-withings-vs-fitbit-or-something-else/8402)
  - No official API documentation exists.
  - Unofficial reverse-engineered clients (PyPI `renpho-api`, Home Assistant `hass-renpho`) can break with app updates.
  - Aggregators Terra and Vital offer Renpho connections.
  - It syncs to Apple HealthKit (and Google Fit, per users).

### Inferences
- **[UNVERIFIED]** Eufy (Anker) and Etekcity (VeSync) appear to have no public APIs and sync via Apple Health / Google Fit / Health Connect / Fitbit. Omron offers a partner API by agreement. None of this was checked this session.

### Gaps
- Eufy, Etekcity and Omron developer access were not researched.
- Google Health API weight/body-fat support timeline was not confirmed.

---

## 6. Analytics: trend smoothing, water noise, plateau detection, body-comp interpretation, BIA limits

### Takeaway
- **Smoothing:** Use an exponentially smoothed trend, as in The Hacker's Diet (smoothing constant 0.9, about a 20-day lag) or MacroFactor's proprietary recency-weighted trend with a 20-day change rate. Daily noise is mostly water.
- **Plateaus:** Detect them with slope or change-point methods on the trend, ideally with breakpoints at dosing events.
- **GLP-1 benchmark:** DXA trials show a meaningful lean-mass loss on GLP-1-class drugs. Track fat mass and fat-free mass trends separately, with BIA caveats.

### Cited Findings
- **Hacker's Diet:** — [The Hacker's Diet, "Signal and Noise"](https://www.fourmilab.ch/hackdiet/e4/signalnoise.html)
  - The trend is an exponentially smoothed moving average with a **smoothing constant of 0.9**, "roughly equivalent to a 20 day simple moving average" in lag. This is equivalent to the recursive form `trend_t = trend_{t-1} + 0.1·(w_t − trend_{t-1})`.
  - Weights are successive powers of 0.9, normalized by the sum of the weight factors.
  - Day-to-day swings are mostly water, since water "accounts for three quarters of everything" entering and leaving the body.
  - Daily readings below the trend ("sinkers") pull it down, and readings above ("floats") pull it up.
- **MacroFactor trend weight:** — [MacroFactor Help: Weight Trend](https://help.macrofactorapp.com/en/articles/278-weight-trend); [Change Rate](https://help.macrofactorapp.com/en/articles/19-change-rate); [MacroFactor algorithms](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/)
  - A moving average that emphasizes recent weigh-ins while accounting for longer timescales, separating "signal" from "noise".
  - It is resilient to missing data, using imputation.
  - Daily weigh-ins, or at least 3 per week, are recommended.
  - The change rate uses trend change over the past **20 days**, expressed weekly.
  - Expenditure is derived from trend weight change plus calorie intake.
  - The exact math is proprietary.
- **Plateau detection literature:**
  - Change-point analysis has been used on post-bariatric weight series, finding 4 phases with 3 change points where the loss rate fell after each. — [Scientific Reports 2024 (via DOAJ)](https://doaj.org/article/668b963264e14572bddc22ba1ea7c32c); [PMC11055013](https://pmc.ncbi.nlm.nih.gov/articles/PMC11055013)
  - Trajectory-classification algorithms identified plateau-then-regain and plateau-then-decline groups. — [Nutrients 2024 (via DOAJ)](https://doaj.org/article/0c5a78fbb5a048cbb5fab5a18700f53c)
  - Consumer definitions of a plateau are informal, e.g. several weeks (about 4) of little change despite consistent habits. — [WeightWatchers](https://www.weightwatchers.com/us/blog/how-to-know-if-youve-hit-a-weight-loss-plateau-and-what-to-do-about-it)
- **GLP-1 body composition:**
  - **STEP 1 DXA substudy (semaglutide 2.4 mg, n = 140):** Weight fell 15.0% vs 3.6% with placebo at week 68. Total lean mass fell 9.7% from baseline, but its *proportion* of body mass rose 3.0 percentage points. Fat mass and visceral fat fell. — [Wilding abstract](https://www.newswise.com/pdf_docs/16159288255831_Wilding%20Abstract.pdf); [PMC8089287](https://pmc.ncbi.nlm.nih.gov/articles/PMC8089287)
  - **SURMOUNT-1 DXA substudy (tirzepatide, n = 160, 72 weeks):** Fat mass and lean mass both fell significantly vs placebo. The proportion of weight lost as fat vs lean stayed relatively consistent across subgroups. — [PMC11965027](https://pmc.ncbi.nlm.nih.gov/articles/PMC11965027/)
  - **Pooled lean-mass difference vs placebo (preprint, not peer reviewed):** about -4.40 kg (SURMOUNT-1) and about -1.79 kg (STEP-1, approximated). — [Research Square preprint](https://www.researchsquare.com/article/rs-9973131/v1)
- **BIA limits:** Consumer-scale body composition is not accurate against DXA at the individual level (see Q2: Body Cardio fat-mass median error -3.7 kg). — [Frija-Masson 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8122302/)

### Inferences
- **Trend implementation:**
  - Use a time-aware EMA, `alpha = 1 − 0.9^(Δdays)`. This matches Hacker's Diet for daily data and handles skipped days.
  - Show the weekly rate as the trend change over 14-28 days (MacroFactor uses 20).
- **Plateau / "is it working" test:**
  - Fit an OLS slope of raw weights over a rolling 21-28-day window with a 95% CI. Flag a plateau when the CI spans 0 and |slope| is small, e.g. < 0.1 kg/wk (a threshold the app must choose; no published standard was found).
  - Better: use segmented regression with breakpoints fixed at logged peptide start, dose-change and off-cycle dates (already in the app). Compare slopes before and after each.
  - Also look for unknown breakpoints with a change-point method, consistent with the bariatric literature.
  - Adjust for logged intake (energy balance) so drug effect is not confused with a diet change.
- **Body comp:**
  - Smooth fat mass (meastype 8) and fat-free mass (5) separately.
  - Report "share of loss from fat" only over ≥ 4-8 weeks.
  - Treat changes under BIA error (several kg of fat mass in absolute terms; smaller but unknown for within-person deltas) as inconclusive.
  - Watch hydration (77) and ECW/ICW (168/169): FFM includes water, so dehydration can look like lean loss.
- **Benchmark:** STEP-1 and SURMOUNT-1 DXA data are a reasonable reference for "expected" lean-mass loss on GLP-1-class drugs. Peptides without trials have no such benchmark.

### Gaps
- No primary source was found for Happy Scale or Libra algorithms.
- No validated test-retest (within-person) precision figure was found for Withings BIA, which would set the minimum detectable change.
- The commonly cited "lean = ~25-40% of weight lost" range was not confirmed in this pass. The STEP-1 figures above are stated in % change and proportion terms instead.
