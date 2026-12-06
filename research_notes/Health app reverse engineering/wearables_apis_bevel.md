# Wearable / Fitness Ecosystem Developer APIs and Bevel's Integration Model

> **Research-quality note.** Research was done on 2026-12-06 in two passes; the first was cut short by a tool usage limit and the second completed verification. Items in **Cited Findings** were verified live against the linked source on that date.
>
> "Empirical test" items are the researcher's own `curl` CORS preflight and probe requests from an origin of `https://example.github.io`, run 2026-12-06. They show header behavior only. Full browser flows with real tokens were not run.
>
> Items still marked **[UNVERIFIED]** are background knowledge (training cutoff ~mid-2026) that could not be checked within the call budget.

## WHOOP Developer Platform (primary target)

### Takeaway
WHOOP's API is OAuth 2.0 authorization code with a **confidential client**. WHOOP says the client secret "should only be used server side," refresh tokens rotate on every use, and webhook signatures are HMAC'd with the client secret. The API also sends **no CORS headers** to browser origins (empirical test). A pure GitHub Pages PWA therefore cannot talk to WHOOP. A small serverless backend is mandatory.

The data itself is rich:
- recovery score, HRV (RMSSD), RHR, SpO2, skin temp
- day strain, kJ, avg/max HR and **step_count** per cycle
- full sleep stages, performance, efficiency, consistency, respiratory rate and sleep need
- workouts with HR zones
- height, weight and max HR

A personal app fits easily inside the free Sandbox tier (10 members, 100 req/min, 10k req/day).

### Cited Findings
**OAuth**
- Authorization URL is `https://api.prod.whoop.com/oauth/oauth2/auth`. Token URL is `https://api.prod.whoop.com/oauth/oauth2/token`, and the same URL handles refresh. Redirect URIs must be pre-registered; both https and custom schemes are allowed. — [WHOOP OAuth docs](https://developer.whoop.com/docs/developing/oauth)
- A refresh token is issued only if the `offline` scope is requested. — [WHOOP OAuth docs](https://developer.whoop.com/docs/developing/oauth)
- **Refresh rotation:** each refresh returns a new access token and a new refresh token, and invalidates both old ones. With concurrent refreshes, the first one wins and the others fail. WHOOP recommends a scheduled background refresh (cron). — [WHOOP OAuth docs](https://developer.whoop.com/docs/developing/oauth)
- Access tokens are short-lived (the sample shows `expires_in: 3600`), and an expired token returns 401. The `state` parameter must be 8 characters if self-generated. The OAuth page does not mention PKCE. — [WHOOP OAuth docs](https://developer.whoop.com/docs/developing/oauth)
- The Client Secret "should only be used server side" and must never be exposed in a client, web or mobile app. — [WHOOP Getting Started](https://developer.whoop.com/docs/developing/getting-started)
- WHOOP's own Postman tutorial sends the client secret in the token request body, i.e. a confidential-client setup. — [WHOOP Postman tutorial](https://developer.whoop.com/docs/tutorials/access-token-postman)
- To revoke access: `DELETE /v2/user/access`. Revoking also stops webhooks for that user. — [WHOOP OAuth docs](https://developer.whoop.com/docs/developing/oauth); [WHOOP API reference](https://developer.whoop.com/api)

**Dashboard, apps and approval tiers**
- Sign-in to the Developer Dashboard uses WHOOP account credentials. You must create a Team before your first App. Each App needs at least one scope and at least one redirect URI. — [WHOOP Getting Started](https://developer.whoop.com/docs/developing/getting-started)
- **Up to 5 apps** per developer; more via an "App limit increase" request. — [WHOOP Getting Started](https://developer.whoop.com/docs/developing/getting-started)
- **Approval tiers:**
  - New apps start on **Sandbox: up to 10 connected WHOOP members**, and can be built and tested without submitting anything.
  - Higher tiers: Build (100), Growth (1,000), Scale (5,000), Production (unlimited).
  - You can only request the next tier up. From Build onward, you need ≥50% of your current cap already connected.
  - Submission requires: following the API Terms; testing with ≥1 member; app name, contact email and privacy policy URL filled in; following the brand guidelines; designs and context about the app.
  - Review is manual, with no stated timeline.
  - Contacting WHOOP employees outside the dashboard about a request can get the app disabled.
  
  — [WHOOP App Approval](https://developer.whoop.com/docs/developing/app-approval)
- The approval page does not mention fees. — [WHOOP App Approval](https://developer.whoop.com/docs/developing/app-approval)

**Rate limits**
- Defaults are **100 requests/minute and 10,000 requests/day**. Headers: `X-RateLimit-Limit` (e.g. `100, 100;window=60, 10000;window=86400`), `X-RateLimit-Remaining`, `X-RateLimit-Reset`. Exceeding a limit returns HTTP 429. Increases are requested via dashboard "Open Request" → "Rate limit increase". — [WHOOP Rate Limiting](https://developer.whoop.com/docs/developing/rate-limiting)

**Endpoints, scopes and fields (v2)**
- **Endpoints and scopes:**
  - `GET /v2/user/profile/basic` (`read:profile`)
  - `GET /v2/user/measurement/body` (`read:body_measurement`: height_meter, weight_kilogram, max_heart_rate)
  - `GET /v2/cycle`, `/v2/cycle/{id}` (`read:cycles`)
  - `GET /v2/cycle/{id}/sleep`
  - `GET /v2/recovery`, `/v2/cycle/{id}/recovery` (`read:recovery`)
  - `GET /v2/activity/sleep[/{id}]` (`read:sleep`)
  - `GET /v2/activity/workout[/{id}]` (`read:workout`)
  
  — [WHOOP API reference](https://developer.whoop.com/api)
- **Recovery:** recovery_score, resting_heart_rate, hrv_rmssd_milli, spo2_percentage, skin_temp_celsius, user_calibrating, cycle_id, sleep_id. — [WHOOP API reference](https://developer.whoop.com/api)
- **Cycle:** strain, kilojoule, average_heart_rate, max_heart_rate, **step_count**, timezone_offset, score_state. — [WHOOP API reference](https://developer.whoop.com/api)
- **Sleep:**
  - stage_summary: in-bed, awake, light, slow-wave and REM time; cycle count; disturbance count
  - sleep_needed: baseline, plus need from debt, strain and naps
  - respiratory_rate, sleep_performance_percentage, sleep_consistency_percentage, sleep_efficiency_percentage, nap flag
  
  — [WHOOP API reference](https://developer.whoop.com/api)
- **Workout:** sport_name, sport_id, strain, average/max HR, kilojoule, percent_recorded, distance_meter, altitude gain/change, zone_durations (zones 0–5). — [WHOOP API reference](https://developer.whoop.com/api)
- **Pagination:** `limit` (max 25, default 10), `start`/`end`, `nextToken`. Results are newest first. — [WHOOP API reference](https://developer.whoop.com/api)
- **v1 status:** v1 webhooks are no longer published. The only v1 path left is `GET /v1/activity-mapping/{activityV1Id}` (v1 integer ID → v2 UUID). — [WHOOP API reference](https://developer.whoop.com/api); [WHOOP Webhooks](https://developer.whoop.com/docs/developing/webhooks)
- There is a separate "Trusted Partner" API (`/v2/partner/...`, `whoop-partner/token` scope) for clinical/lab partners. It is not needed here. — [WHOOP API reference](https://developer.whoop.com/api)

**Webhooks**
- **Events:** `workout.updated/deleted`, `sleep.updated/deleted`, `recovery.updated/deleted`. Creates arrive as "updated."
  - **No webhooks for cycles/day strain or body measurements**; poll those.
  - Every event type goes to each configured URL, so return 2xx for event types you ignore.
  
  — [WHOOP Webhooks](https://developer.whoop.com/docs/developing/webhooks)
- **Payload:** `user_id` (int64), `id`, `type`, `trace_id`.
  - `id` is a UUID in v2. For v2 recovery events, it is the **sleep** UUID.
  - The payload is a notification only: call the API for the data.
  - Deduplicate with `trace_id`, and run periodic reconciliation because webhooks can be missed.
  
  — [WHOOP Webhooks](https://developer.whoop.com/docs/developing/webhooks)
- **Signature:** headers `X-WHOOP-Signature` and `X-WHOOP-Signature-Timestamp` (ms since epoch). The signature is base64(HMAC-SHA256(timestamp + raw_body)) keyed with the **app client secret**. Drop requests that don't match. — [WHOOP Webhooks](https://developer.whoop.com/docs/developing/webhooks)
- **Delivery:** the endpoint must be HTTPS and accept POST. Respond 2xx fast (ideally <1 s) and queue heavy work. Failed deliveries are retried 5 times over ~1 hour. The webhook version (v1/v2) is set per URL in the dashboard. — [WHOOP Webhooks](https://developer.whoop.com/docs/developing/webhooks)

**Empirical tests (2026-12-06)**
- CORS preflight (OPTIONS, Origin `https://example.github.io`) to both the token endpoint and `https://api.prod.whoop.com/developer/v2/recovery` returned HTTP 200 **with no `Access-Control-Allow-Origin` header**. Plain GET/POST also returned no ACAO header. Browsers would therefore block these calls.
- `GET https://api.prod.whoop.com/developer/v2/recovery` without a token returned 401, not 404, which confirms the base URL is `https://api.prod.whoop.com/developer`.

### Inferences
- **A backend is mandatory**, for three independent reasons:
  1. The secret is server-only and needed for code exchange and every refresh.
  2. There are no CORS headers on the API.
  3. Webhook HMAC verification needs the secret.
- **Minimal design:** a Cloudflare Worker with KV/D1 (or a Vercel Function, or a Supabase Edge Function plus a table) that:
  1. Runs the OAuth start/callback.
  2. Stores the rotating refresh token.
  3. Refreshes on a cron (~every 45 min), which serializes rotation.
  4. Proxies `/developer/v2/*` with CORS headers for the GitHub Pages origin.
  5. Optionally accepts the webhook POST, verifies the HMAC, fetches the changed record and caches it.
- **Scopes to request:** `offline read:recovery read:cycles read:sleep read:workout read:profile read:body_measurement`.
- **Data mapping:**
  - recovery, HRV, RHR, SpO2, skin temp → `/v2/recovery`
  - strain, kJ, steps → `/v2/cycle`
  - sleep → `/v2/activity/sleep`
  - workouts → `/v2/activity/workout`
  - weight, height, max HR → `/v2/user/measurement/body`
- **Not in the public API:** body composition, intraday HR/HRV streams, and journal data. Use another source (e.g. a smart scale or Apple Health via a native bridge).
- The Sandbox tier (10 members) covers personal use and a small beta with no review. Publishing beyond 10 users requires tiered review, including WHOOP brand compliance.
- **Legal/relationship risk:** WHOOP is suing Bevel (see the Bevel section). A published app that closely mimics WHOOP's UI/scores could draw scrutiny. Using the official API with proper branding is the safe route.

### Gaps
- Membership requirement: the dashboard requires a WHOOP account, but no page explicitly states that an *active membership* is required to create apps. Not confirmed.
- The refresh-token lifetime is not documented.
- PKCE: not mentioned anywhere in the WHOOP docs checked. Whether the token endpoint would accept a `code_verifier` without a secret was not tested with a real app.

## Garmin Connect Developer Program (Health API, Activity API)

### Takeaway
**Major change in October 2026:** Garmin reopened the Connect Developer Program with three tiers: **Personal**, **Starter** and **Enterprise**.

- **Personal** needs no approval. You get a self-serve API key in Garmin Connect, exchange it for 24-hour OAuth2 access tokens, and pull your **own** Activity (JSON + .FIT), Health and Women's Health data.
  - It is explicitly not for multi-user commercial apps.
  - This suits the developer's own use if they ever wear a Garmin.
- **Starter** (business) is push-only, with no history and limited users.
- **Enterprise** adds ping/pull, 1+ month history, unlimited users and support. Terms are negotiated.

### Cited Findings
- **Tiers:**

  | Tier | APIs | Delivery | History | Users |
  |---|---|---|---|---|
  | Personal | Activity (JSON & .FIT), Health (JSON), Women's Health (JSON) | Pull only | Not stated | Not stated |
  | Starter | Activity, Courses, Health, Training, Women's Health | Push only | None | Limited |
  | Enterprise | Starter APIs + Golf | Push or ping/pull | 1 month+ | Unlimited; support included |

  - Starter: apply via a request form.
  - Enterprise: commercial terms "tailored."
  - No fees are stated on the page.
  
  — [Garmin Developer Program overview](https://developer.garmin.com/gc-developer-program/overview/)
- **Personal API mechanics:**
  - Create a key on Garmin Connect Web (Personal API Key page). Expiry options: 30, 90 or 180 days, or 1 year. The key is shown once.
  - The key cannot be used directly. POST it (Authorization: ApiKey scheme) to a token endpoint on `personal.connectapi.garmin.com` to get an OAuth2 access token.
  - Tokens last 24 h or until the key expires. **No refresh tokens.**
  - Intended for individuals' own data, "not intended for commercial applications serving multiple end users."
  - The FAQ points to Swagger docs and github.com/garmin for endpoint lists.
  
  — [Garmin Personal API FAQ](https://developer.garmin.com/gc-developer-program/personal/personal-faq/)
- **Context from the press:**
  - Garmin reopened the program after ~7 months closed to new applicants. The Personal tier is pull-only and cannot push workouts or routes to a watch.
  - Starter apps carry an "unverified" label until reviewed, and new connections may be limited during review.
  - Runalyze reported that API-delivered files strip some fields (VO2max, recovery time, performance condition). This is from a single secondary source.
  
  — [the5krunner, 2026-10-22](https://the5krunner.com/2026/10/22/garmin-personal-api/)
- Garmin has published an OAuth 2.0 PKCE specification document for the developer program. Its contents were not fetched. — [Garmin OAuth2PKCE.pdf](https://developerportal.garmin.com/sites/default/files/OAuth2PKCE.pdf)
- Garmin forum threads (2026) discuss "TLS fingerprinting blocks third-party clients" on Garmin Connect web. This suggests unofficial scraping libraries are being actively blocked. Thread contents were not fetched. — [Garmin forums](https://forums.garmin.com/apps-software/mobile-apps-web/f/garmin-connect-web/433892/tls-fingerprinting-blocks-third-party-clients/2022512)

### Inferences
- **Personal use:** the Personal API needs only a tiny backend or cron job to mint a 24-hour token and pull data. A browser could do this in principle, but storing a year-long API key in a PWA is risky, and CORS on `personal.connectapi.garmin.com` is untested. A Worker is advisable.
- **Published multi-user app:** needs Starter, which is push-only, so a public HTTPS webhook receiver is required.
- Unofficial libraries (`garminconnect`, `garth`) are now ToS-risky and apparently being blocked. Prefer the Personal API.

### Gaps
- The exact Personal API endpoint list (dailies, sleep, HRV status, Body Battery, stress, body composition), rate limits, history depth and CORS were not verified; the Swagger docs were not fetched.
- Starter/Enterprise pricing and whether individuals can get Starter are unknown.
- Whether OAuth 1.0a has been fully retired was not verified.

## Fitbit Web API and the Google Health API transition

### Takeaway
**The legacy Fitbit Web API is dead.** End of support was 2026-09-30, and it was turned off on **2026-11-02** (HTTP 410). The researcher's probe of the Fitbit token endpoint on 2026-12-06 returned **410 Gone**.

The replacement is the **Google Health API** (v4, `health.googleapis.com`):
- standard Google OAuth 2.0
- scopes under `https://www.googleapis.com/auth/googlehealth.*`
- intraday data and webhooks

Google APIs send CORS headers, so a browser client is technically possible. But **all Google Health API scopes are "Restricted"**, which requires a privacy and security review before production access.

### Cited Findings
- **Timeline:**
  - **2026-09-30:** end of support for the Fitbit Web API (no bug fixes).
  - **2026-11-02:** Fitbit Web API *and Fitbit OAuth endpoints* turned off, returning HTTP 410 Gone.
  
  — [Google Health API – About](https://developers.google.com/health/about?hl=en)
- **What it is:** the Google Health API is the rebuilt successor to the Fitbit Web API on Google infrastructure.
  - It provides a "Reconciled Stream" (what users see in the Fitbit app) and consolidates >100 legacy endpoints.
  - Stable channel `v4`, public beta `v4beta` (not for production).
  - Intraday data for all relevant types via a list endpoint.
  - Webhooks with auto-subscriptions.
  - Google OAuth 2.0 replaces Fitbit auth.
  - **All scopes are Restricted, requiring a privacy and security review.**
  
  — [Google Health API – About](https://developers.google.com/health/about?hl=en)
- **Migration:**
  - Existing Fitbit tokens cannot be transferred, so users must re-consent.
  - The user ID changes from a 6-character Fitbit ID to a `healthUserId` (up to 63 characters). `users.getIdentity` returns both.
  - Accounts without a Google Health profile get 400 `FAILED_PRECONDITION`/`ACCOUNT_NOT_LINKED`.
  - Historical data can be backfilled after re-auth.
  - OAuth token grants are rate-limited per minute and per 24 hours.
  
  — [Google Health API migration guide](https://developers.google.com/health/migration?hl=en)
- **Scopes** (prefix `https://www.googleapis.com/auth/googlehealth`):
  - `.activity_and_fitness.readonly/.writeonly`
  - `.sleep.readonly/.writeonly`
  - `.health_metrics_and_measurements.readonly/.writeonly`
  - `.location.readonly`, `.ecg.readonly`, `.irn.readonly`
  - `.mindfulness.*`, `.nutrition.*`, `.profile.*`, `.settings.*`
  - `.logged_symptoms.writeonly`, `.reproductive_health.writeonly`
  
  — [Google Health API scopes](https://developers.google.com/health/scopes?hl=en)
- **Data types and query limits:**
  - HRV comes in two types: `heart-rate-variability` (sample-level; maps from Fitbit's HRV intraday) and `daily-heart-rate-variability` (maps from Fitbit's HRV summary).
  - `heart-rate` and `daily-resting-heart-rate` also exist.
  - `sleep` is a session type.
  - Rollup queries are capped at 14 days for heart-rate and calorie/active-minutes types, and 90 days for the others.
  
  — [Google Health API data types](https://developers.google.com/health/data-types) (via search summary); [API specifications](https://developers.google.com/health/migration/api-specifications)
- Fitbit's own community announcement of the "next phase of the Fitbit Web API" gave September 2026 as the legacy deprecation date. — [Fitbit Community](https://community.fitbit.com/t5/Web-API-Development/Introducing-the-next-phase-of-the-Fitbit-Web-API/m-p/5830905)
- **Empirical tests (2026-12-06):**
  - `POST https://api.fitbit.com/oauth2/token` returned **HTTP 410 Gone**.
  - CORS preflight to `https://health.googleapis.com/v4/...` returned `Access-Control-Allow-Origin: https://example.github.io` (origin reflected), with `authorization` allowed.

### Inferences
- **Do not build on `api.fitbit.com`.** Target the Google Health API.
- **Browser-only feasibility:** Google OAuth supports browser clients (Google Identity Services token model) and the API sends CORS headers. So a PWA could call it directly for a personal / testing-mode app.
  - For a *published* app, the Restricted-scope security review (typically an annual third-party assessment for restricted Google scopes) is a significant cost and effort [UNVERIFIED details].
  - Long-lived offline access (refresh tokens) also requires a server-side code flow.
- Fitbit / Google Health is now also a source for Bevel (see below).

### Gaps
- Testing-mode user caps and the exact restricted-scope review process/cost for the Google Health API were not documented on the pages fetched.
- The Fitbit `api.fitbit.com/1/...` data endpoints returned 401 without a token, so it is unconfirmed whether they return 410 with a valid token. The token endpoint is 410, so new auth is impossible regardless.

## Oura API v2

### Takeaway
Oura **Personal Access Tokens are deprecated** (December 2025), so OAuth2 is now the only route. Oura supports:
- the server-side code flow with **PKCE recommended**, a client secret and **single-use refresh tokens**
- a **client-side implicit flow** (`response_type=token`) that returns a ~30-day access token with no refresh token

**Gen3 and Ring 4 users need an active Oura Membership.** Apps serve 10 users before approval is needed.

A new **API agreement effective 2026-06-08** prohibits using Oura API data to prompt or feed AI models. This matters if the app has an AI coach.

### Cited Findings
- **Authentication options:** PATs are listed as "Deprecated." OAuth URLs:
  - authorize `https://cloud.ouraring.com/oauth/authorize` (new clients may use `https://developer.ouraring.com/authorize`)
  - token `https://api.ouraring.com/oauth/token`
  - revoke `https://api.ouraring.com/oauth/revoke?access_token=...`
  
  — [Oura API authentication](https://cloud.ouraring.com/docs/authentication)
- **Server-side flow:**
  - `response_type=code`, and **PKCE (S256) is recommended**.
  - The client secret is required for code exchange and refresh (as a parameter or HTTP Basic).
  - **The refresh token is single-use.**
  
  — [Oura API authentication](https://cloud.ouraring.com/docs/authentication)
- **Client-side flow:** `response_type=token` returns the access token in the URL fragment. No refresh token; the token "currently lasts 30 days," after which the user must re-authenticate. — [Oura API authentication](https://cloud.ouraring.com/docs/authentication)
- **Scopes:** `email`, `personal`, `daily` (sleep/activity/readiness summaries), `heartrate`, `workout`, `tag`, `session`, `spo2`. All are requested if `scope` is omitted. All requests need a non-empty `User-Agent` header, or they may get a 403. — [Oura API authentication](https://cloud.ouraring.com/docs/authentication)
- **Access rules and API agreement:**
  - PATs were deprecated in December 2025.
  - Gen3 and newer users need an active Oura Membership, including via partners.
  - Apps can serve 10 users before Oura approval.
  - The API agreement effective 2026-06-08:
    - prohibits using API data to prompt or supply AI models (Sec. 4(d))
    - requires prior written consent for training/embeddings (Sec. 4(a)) and for charging users for API-related functionality (Sec. 4(a)(xiii))
    - restricts aggregators (Sec. 3(e), 2(c))
    - reserves the right to introduce fees (Sec. 3(h))
  
  — [Terra blog, 2026-09-04 (secondary)](https://tryterra.co/blog/oura-api-ai-apps-access-permissions-commercial-restrictions)
- **Empirical test (2026-12-06):** a CORS preflight to `https://api.ouraring.com/v2/usercollection/daily_readiness` from an arbitrary origin returned 400, with allow-methods/headers/credentials but **no `Access-Control-Allow-Origin`**. A preflight to the token endpoint returned 405.

### Inferences
- **Implicit flow vs backend:**
  - The implicit flow could in principle let a PWA get a 30-day token without a backend.
  - But the CORS test suggests api.ouraring.com does not allow arbitrary browser origins (possibly only registered ones; unconfirmed). A small proxy is the safer assumption.
  - For long-lived access (refresh tokens), the secret is required, so a backend is needed.
- **The AI-use prohibition** in Oura's 2026 agreement is a material constraint if the published app feeds wearable data to an LLM. Read the primary agreement before launch.
- Oura offers HRV/HR time series (sleep endpoint) that WHOOP's API lacks.

### Gaps
- The primary Oura API agreement text was not fetched (the Terra summary is secondary).
- The v2 endpoint list, rate limits and webhook mechanics were not re-verified: the `cloud.ouraring.com/v2/docs` page rendered empty to the fetcher. Background [UNVERIFIED]:
  - Endpoints under `/v2/usercollection/`: daily_readiness, daily_sleep, sleep, daily_activity, heartrate, workout, session, daily_spo2, daily_stress, daily_resilience, daily_cardiovascular_age, vO2_max, enhanced_tag, personal_info, ring_configuration, rest_mode_period, sleep_time.
  - Webhooks via `/v2/webhook/subscription` with a verification challenge.
  - Rate limit ~5,000 requests per 5 minutes.

## Other ecosystems (brief)

### Takeaway
Not re-verified this session (call budget prioritized the main five). Background [UNVERIFIED]:
- **Polar AccessLink** is free and self-serve, but needs a secret, so a backend.
- **Coros** and **Ultrahuman** are partner-only.
- **Eight Sleep** has no public API.
- **Apple Watch** (HealthKit) and **Samsung** (Health Connect / Samsung Health Data SDK) are on-device only and need a native app.

### Cited Findings
- No new primary sources were fetched for these this session.

### Inferences
- **[UNVERIFIED] Polar AccessLink v3** (polar.com/accesslink-api):
  - OAuth2 code flow, with Basic auth (client_id:secret) at the token endpoint.
  - Users must be registered via `POST /v3/users` after auth.
  - Data: exercises (FIT/TCX/GPX), daily activity, sleep, Nightly Recharge (HRV/ANS), continuous HR.
  - Webhooks available.
- **[UNVERIFIED] Coros:** API by partner application only.
- **[UNVERIFIED] Eight Sleep:** no official API; writes to Apple Health.
- **[UNVERIFIED] Apple HealthKit:** no web or cloud API, so a PWA cannot read it. Workarounds:
  - Capacitor/native wrapper with a HealthKit plugin
  - iOS Shortcuts automation POSTing JSON
  - an exporter app such as "Health Auto Export" with a REST webhook
- **[UNVERIFIED] Samsung:** Samsung Health Data SDK (Android, partner approval) and Health Connect (on-device Android). No web API.
- **[UNVERIFIED] Ultrahuman:** partner API by request, plus Apple Health / Health Connect sync.
- Note: WHOOP has also reportedly sued Polar ([search summary referencing the5krunner](https://the5krunner.com/2026/04/04/whoop-sues-bevel/)). Unverified detail.

### Gaps
- All items above need verification before implementation.

## Bevel app: data sources, what WHOOP writes to Apple Health, and Bevel's own scores

### Takeaway
Bevel is an **iPhone-only** app (as of July 2026) that uses a **hybrid** model:

| Source | Integration |
|---|---|
| Apple Watch | Apple Health |
| Amazfit Helio | Apple Health |
| Garmin | Direct cloud integration (Garmin Connect) |
| Oura | Direct cloud integration |
| Google Health (Fitbit) | Direct cloud integration, added ~July 2026 |
| Strava | One-way export |

**WHOOP is not a listed source**, and WHOOP sued Bevel in March 2026. Bevel computes its own Recovery from RHR, HRV, respiratory rate, SpO2, wrist temperature and sleep score, measured during sleep, with HRV as RMSSD or SDNN selectable. Its Strain combines active (workout) and passive (non-workout HR) strain.

WHOOP writes only a subset of its data to Apple Health:
- one RHR value per day
- sleep as asleep/awake or in-bed only, with no stages
- average sleep respiratory rate
- workouts
- HR only within workouts/sleep
- **no HRV, no Recovery and no Strain**

So a WHOOP user gets thin data in Bevel or any HealthKit-based app.

### Cited Findings
- **Bevel help center, "How To Connect Devices"** (undated "Edited" label):

  | Source | Method | Caveats |
  |---|---|---|
  | Apple Watch | Apple Health; "full integration" | None listed |
  | Garmin | Direct via Garmin Connect | 1 month history only; no daytime HRV; stress/energy estimated from HR; only Garmin-native workouts; no running dynamics |
  | Oura | Direct | No daytime HRV; **requires an active Oura subscription**; sleep and workout route data need Oura to write to Apple Health |
  | Google Health (incl. Fitbit) | Direct | "Restlessness" stage counted as REM |
  | Strava | One-way export, Bevel → Strava | Not imported into Bevel |
  | Amazfit Helio Strap | Apple Health | No temp; no daytime HRV |

  **WHOOP is not mentioned.** — [Bevel Help: How To Connect Devices](https://help.bevel.health/en/articles/10400449)
- **Google Health integration and platform:**
  - Data from Fitbit Air syncs automatically via Google Health, replacing an Apple Health workaround.
  - "Bevel remains an iPhone app," with no Android launch.
  - Bevel applies its own calculations, so its figures may differ from Google Health's.
  - Most of the core app became free with v2.4 (Dec 2025). Bevel Intelligence (AI) is the paid layer.
  - Bevel 3 added Biological Age and Health Records. The mid-2026 release added AI cardio workouts, calendar integration and blood pressure.
  
  — [Gadgets & Wearables, 2026-07-13](https://gadgetsandwearables.com/2026/07/13/bevel-google-health-fitbit-air-integration/)
- **Bevel Recovery:**
  - A 1–100% score calculated once each morning.
  - Inputs: RHR, HRV, respiratory rate, SpO2, wrist temperature and sleep score.
  - Bevel measures HRV/RHR **during sleep itself** rather than using Apple Health's RHR value.
  - HRV is computed as RMSSD or SDNN depending on settings.
  - Strain = active strain (workouts) + passive strain (daily movement and HR outside workouts).
  
  — [Bevel Help: Key Bevel Terms](https://help.bevel.health/en/articles/11251073); [Bevel Help: Recovery Common Questions](https://help.bevel.health/en/articles/11258177) (via search summary; pages not fully fetched)
- **WHOOP v. Bevel lawsuit:**
  - Filed in the U.S. District Court for the District of Delaware, case 1:2026cv00289, in March 2026 (reported filing date March 13).
  - Claims: trade dress, copyright and patent infringement. Patents listed: US 11,602,279; 11,627,946; 12,220,112; 12,318,226.
  - Bevel CEO Grey Nguyen called it "lawfare." He said WHOOP proposed a partnership in June 2024, and that Bevel published its home-screen layout on 2023-12-29, before WHOOP 5.0's three-ring screen (2025-05-08).
  - No ruling as of the reports.
  
  — [Justia docket](https://dockets.justia.com/docket/delaware/dedce/1:2026cv00289/92454); [Inc.](https://www.inc.com/leila-sheridan/whoop-bevel-lawsuit-ceo-response/91326927); [Fitt Insider, 2026-04-07](https://insider.fitt.co/whoop-sues-ai-health-coach-bevel/); [the5krunner](https://the5krunner.com/2026/04/04/whoop-sues-bevel/) (via search summary)
- **What WHOOP writes to Apple Health:**
  - RHR: once per day on waking (the overnight computed value).
  - Sleep: only asleep/awake sessions, with no 5-stage breakdown.
  - Respiratory rate: average for the sleep.
  - Workouts are created. HR is written only within workout/sleep sessions; continuous HR is not exported.
  - **HRV is not written**, because Apple uses SDNN and WHOOP uses RMSSD.
  - Enabled via Menu → Integrations → Apple Health, with per-category toggles.
  
  — [DC Rainmaker, 2022](https://dcrainmaker.com/2022/02/whoops-health-integration.html); [DC Rainmaker, 2022](https://dcrainmaker.com/2022/04/exporting-health-actually.html) (via search summary, dated)
- A WHOOP Community thread (opened 2025-09-14, active through 2026-07-02) reports that only "Time in Bed" and "Time Asleep" sync to Apple Health. Sleep stages are empty, and there is no WHOOP staff reply. — [WHOOP Community](https://www.community.whoop.com/t/apple-health-missing-sleep-stage-data-from-whoop/8192)

### Inferences
- **Bevel is not HealthKit-only:**
  - It uses direct cloud APIs for Garmin, Oura and Google Health.
  - That Garmin integration is limited to 1 month of history, consistent with Garmin's business tier.
  - That Oura integration requires a membership, consistent with Oura's rules.
- **For a WHOOP wearer, Bevel gets only WHOOP's Apple Health writes**, and those lack HRV and sleep stages. The researcher infers that Bevel's recovery for WHOOP users is degraded. Bevel has no WHOOP API integration, which is unsurprising given the litigation.
- **The developer's own app is better positioned for WHOOP data:** calling the WHOOP API gives WHOOP's own recovery, HRV (RMSSD), sleep stages and strain directly. That is richer than any HealthKit route.
- **If the app later computes its own scores the way Bevel does** (baseline-normalized overnight HRV/RHR, plus resp rate, SpO2 and temp, plus sleep), the WHOOP v2 recovery and sleep records already contain all these inputs. They also keep raw data in WHOOP's units.
- **Avoid copying WHOOP's visual design or score presentation.** The WHOOP v. Bevel complaint asserts trade dress and patents on biometric scoring/dashboards.

### Gaps
- Bevel's exact Recovery/Strain formulas are not published beyond their inputs.
- Whether Bevel's Garmin/Oura/Google integrations run via its own backend or an aggregator (e.g. Terra) is unknown.
- WHOOP's current official support article listing the Apple Health data types was not retrieved. The DC Rainmaker details date from 2022, though the 2025–26 community thread corroborates the sleep-stage gap.

## Pure client-side PWA feasibility (GitHub Pages, no backend) and minimal backend

### Takeaway
| Platform | Browser-only feasible? | Why |
|---|---|---|
| WHOOP | **No** | Secret is server-only; no CORS (empirical); rotating refresh; HMAC webhooks |
| Oura | Probably no | Implicit flow exists (30-day token), but the API returned no ACAO for an arbitrary origin; refresh needs the secret |
| Google Health (ex-Fitbit) | Technically yes for personal/testing | Google OAuth browser client and CORS present; Restricted-scope review needed to publish |
| Fitbit legacy | Dead | 410 Gone |
| Garmin Personal | Possible but unwise | Long-lived API key in a browser; CORS untested |
| Garmin Starter | No | Push-only, needs a public webhook receiver |
| Polar | No [UNVERIFIED] | Basic-auth secret |
| HealthKit / Samsung | No web access at all | Native app required |

### Cited Findings
- WHOOP: the secret "should only be used server side" ([Getting Started](https://developer.whoop.com/docs/developing/getting-started)); refresh tokens rotate and race ([OAuth](https://developer.whoop.com/docs/developing/oauth)); webhooks are HMAC-signed with the client secret ([Webhooks](https://developer.whoop.com/docs/developing/webhooks)).
- Oura: implicit flow with a 30-day token and no refresh; the code flow needs the secret ([Oura auth](https://cloud.ouraring.com/docs/authentication)).
- Google Health API uses Google OAuth 2.0, and all scopes are Restricted ([About](https://developers.google.com/health/about?hl=en)).
- IETF best practice for browser apps (RFC 10017, August 2026): authorization code + PKCE. Exchanging the code from the browser relies on the token endpoint supporting CORS. — [RFC 10017](https://www.rfc-editor.org/rfc/rfc10017.html)
- Empirical CORS results: as listed in each section above (2026-12-06).

### Inferences
- **Recommended minimal backend** for the WHOOP-first PWA: a Cloudflare Worker (free tier) plus KV/D1, with the secrets set via `wrangler secret put`.
  - **Routes:**
    - `/auth/whoop/start` and `/auth/whoop/callback` (code exchange with the secret)
    - `/api/whoop/*` proxy to `https://api.prod.whoop.com/developer/v2/*`, adding `Access-Control-Allow-Origin` for the Pages origin
    - `/webhooks/whoop` (verify HMAC-SHA256 over timestamp+body; dedupe by `trace_id`; fetch the record; cache it)
  - **Cron trigger:** refresh tokens about every 45 min, plus a daily reconciliation pull for cycles and body measurements, which have no webhooks.
  - **Auth between the PWA and the Worker:** an HttpOnly session cookie (SameSite=None; Secure) or a per-user bearer token.
  - **Alternatives:** Supabase Edge Functions + Postgres + pg_cron, or Vercel Functions + Upstash. All are free-tier viable for one user.
- **Multi-device later:** the same Worker pattern extends to Oura (code+PKCE+secret), Polar and Garmin Starter (push receiver). Google Health could be browser-direct but is simpler to run server-side for refresh tokens.
- Commercial aggregators (Terra, Rook, Spike, Junction/Vital) wrap all of these behind one API [pricing UNVERIFIED]. Note that Oura's 2026 agreement restricts aggregators.

### Gaps
- No end-to-end browser test with real client IDs was performed. Oura's CORS behavior for a *registered* redirect origin is unknown.
- Garmin Personal API CORS: the probe hit a 404 at the root path, so it was inconclusive.
