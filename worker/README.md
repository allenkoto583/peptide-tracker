# Peptides Worker (the app's private backend)

The phone app can't hold a Withings or WHOOP login by itself: those services
only talk to a server. This folder is that server, a small **Cloudflare
Worker** with a **D1** database, both on Cloudflare's free plan.

What it does:

- Keeps your Withings and WHOOP logins, encrypted.
- Hears from them when there's new data (webhooks), and checks every 30 minutes anyway.
- Turns their data into the app's own records. The app fetches them when you tap **Sync**.
- (Phase 4, optional) Holds the Claude API key for the coach, so the key never ships inside the app.

Nothing here runs until you set it up. That needs accounts in your own name, so
it's yours to do. It takes about 30 minutes once.

## What you need

- A Cloudflare account (free): <https://dash.cloudflare.com/sign-up>
- A Withings developer app: <https://developer.withings.com/dashboard/> (free, "Public API")
- A WHOOP developer app: <https://developer-dashboard.whoop.com/> (free; needs a WHOOP membership)

You can do Withings only, WHOOP only, or both.

## Setup, step by step

Run these in PowerShell from the project folder.

1. **Install the tools** (once):

   ```powershell
   cd worker; npm install
   ```

2. **Log in to Cloudflare.** This opens your browser:

   ```powershell
   npx wrangler login
   ```

3. **Make the database**, then copy the `database_id` it prints into
   `wrangler.toml` (the line that says `PASTE-THE-ID...`):

   ```powershell
   npx wrangler d1 create peptides
   npm run db:init
   ```

4. **Fill in the two addresses** in `wrangler.toml` under `[vars]`:
   - `APP_ORIGIN`: where the app runs, e.g. `https://yourname.github.io` (keep `http://localhost:5173` for testing).
   - `WORKER_URL`: the Worker's address. Run `npm run deploy` once now; it prints it
     (something like `https://peptides.yourname.workers.dev`). Paste it in.

5. **Make your private keys** and store them as secrets:

   ```powershell
   npm run keys
   ```

   It prints three random values. For each one, run the line below and paste
   the value when asked:

   ```powershell
   npx wrangler secret put APP_KEY
   ```
   ```powershell
   npx wrangler secret put TOKEN_KEY
   ```
   ```powershell
   npx wrangler secret put WEBHOOK_SECRET
   ```

   Keep **APP_KEY** somewhere safe (a password manager). It's what lets the app
   (and only the app) read your data.

6. **Withings developer app.** Create an app in the Withings dashboard:
   - Callback URL: `WORKER_URL/oauth/withings/callback`
     (e.g. `https://peptides.yourname.workers.dev/oauth/withings/callback`)
   - Then store its keys:

   ```powershell
   npx wrangler secret put WITHINGS_CLIENT_ID
   ```
   ```powershell
   npx wrangler secret put WITHINGS_CLIENT_SECRET
   ```

7. **WHOOP developer app.** Create an app in the WHOOP dashboard:
   - Redirect URL: `WORKER_URL/oauth/whoop/callback`
   - Scopes: offline, read:recovery, read:cycles, read:sleep, read:workout, read:profile, read:body_measurement
   - Webhook URL (v2): `WORKER_URL/webhook/whoop`
   - Then store its keys:

   ```powershell
   npx wrangler secret put WHOOP_CLIENT_ID
   ```
   ```powershell
   npx wrangler secret put WHOOP_CLIENT_SECRET
   ```

8. **Deploy:**

   ```powershell
   npm run deploy
   ```

9. **In the app:** Settings → Connections. Paste the Worker address and your
   APP_KEY, tap **Check**, then **Connect** next to Withings and WHOOP. Each
   opens the service's login page; approve it, close the tab, come back and
   tap **Sync**.

## Optional: the AI coach (Phase 4)

The app works fully without this. With it, Today's morning note is written up
as a short paragraph, **Ask the coach** answers questions about your own logs,
and **Log → Describe** estimates a meal from a sentence or a photo.

1. **Get a Claude API key** in your own Anthropic Console account:
   <https://console.anthropic.com/> → API keys → Create key. (This is separate
   from a claude.ai subscription and is billed per use. Set a monthly spend
   limit under Billing while you're there.)
2. **Give it to the Worker** (it's stored by Cloudflare, never in the app):

   ```powershell
   npx wrangler secret put ANTHROPIC_API_KEY
   ```

3. **Update the database** (adds the small table that counts AI calls per day;
   safe to run again):

   ```powershell
   npx wrangler d1 execute peptides --remote --file=schema.sql
   ```

4. **Optional daily cap** (default 60 requests a day): add
   `AI_DAILY_CAP = "30"` under `[vars]` in `wrangler.toml`.
5. **Deploy** again (`npm run deploy`), then tap **Sync** in the app. The coach
   switches on when the Worker reports AI is set up.

What gets sent: for the morning note, only the few facts the app already
worked out; for chat, your question plus the last 60 days of your logs; for
Describe, your text or photo. Nothing is stored on the Worker. Red-flag
messages (chest pain, trouble breathing and so on) are answered by the app
itself and never sent; replies that name a dose you don't already have are
replaced.

Rough cost: Haiku writes the morning note (a fraction of a cent a day), Sonnet
handles chat and meal estimates (about a cent or two per question or photo).

## Optional: morning push (Phase 5)

With this, Today's "This morning" note arrives as a notification at a time you
pick, with what's due today at the top. It needs an iPhone on **iOS 16.4 or
later**, and the app opened from its **Home Screen icon** (Safari tabs can't
get notifications).

1. **Make the push key pair** (once; run from the `worker` folder):

   ```powershell
   node scripts/make-keys.mjs push
   ```

   It prints `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`.
2. **Public half:** in `wrangler.toml`, under `[vars]`, remove the `#` in front
   of the `VAPID_PUBLIC_KEY` line and paste the public key between the quotes.
   It isn't secret.
3. **Private half** goes in as a secret (paste it when asked):

   ```powershell
   npx wrangler secret put VAPID_PRIVATE_KEY
   ```

4. **Update the database** (adds the two push tables; safe to run again):

   ```powershell
   npx wrangler d1 execute peptides --remote --file=schema.sql
   ```

5. **Deploy** again (`npm run deploy`). The schedule changes to every 10
   minutes, which is how it catches your chosen time.
6. **On the iPhone:** open Peptides from the Home Screen, tap **Sync**, then
   Settings → Morning push → pick a time → **Turn on** → Allow. Tap **Send a
   test** to check it arrives.

What gets sent to the Worker: the next three mornings' note sentences and the
list of what's due (names, amounts, time of day). Nothing else from your logs.
Last night's HRV comes from the WHOOP data the Worker already has. The Worker
keeps three days of sentences, plus your time and time zone. With the AI coach
on, Haiku words the note, and only if every number in it matches.

Good to know:

- Keep the key pair. Making a new one means turning the push off and on again
  in the app.
- A note goes out at most once a day, only when there's something to say, and
  not at all if the Worker is more than 3 hours late (say, after an outage).
- The sentences are refreshed whenever the app syncs. If you don't open the
  app for three days, the pushes stop until you do.
- Optional: `VAPID_SUBJECT` under `[vars]` sets the contact address Apple sees
  with each push. It defaults to the Worker's address.

## Good to know

- **Body fat from a scale** is an estimate that swings a lot day to day. The
  app shows it as a trend and only means anything compared with itself, on
  the same scale, over weeks.
- **First sync** pulls your whole Withings history and the last 180 days of
  WHOOP. Older WHOOP history: use the app's file import (WHOOP app → Data export
  → `physiological_cycles.csv`).
- **Missed notifications** aren't resent by Withings, so the 30-minute check
  catches anything missed.
- **Deleted readings** on Withings aren't removed from the app automatically;
  delete them in the app too.
- **Costs:** the free plan covers this many times over (one person, a few
  hundred requests a day).
- **Disconnect:** Settings → Connections → Disconnect forgets the login on the
  Worker. You can also remove the app's access on the Withings / WHOOP side.

## For developers

- `src/index.js`: routes, token refresh, pulling. `src/providers.js`: the two APIs.
  `src/ai.js`: the AI routes (`/api/ai/card`, `/meal`, `/chat`); their rules and
  guard rails live in `../src/lib/coach.js`, shared with the app.
  `src/push.js`: the morning push (sign-up, the schedule, the message);
  `src/webpush.js`: Web Push encryption (RFC 8291) and VAPID (RFC 8292) on WebCrypto.
  `src/store.js`: D1 access (plus an in-memory copy for tests). `src/crypto.js`: AES-GCM, HMAC.
- Data conversion is shared with the app: `../src/lib/wearables.js`.
- Tests run with the app's: `npm test` in the project root. `test/ai.test.js`
  fakes the Anthropic API, so no key is needed.
- `npm run check` bundles without deploying.
- Local testing: put the secrets in `worker/.dev.vars` (ignored by git), run
  `npx wrangler d1 execute peptides --local --file=schema.sql`, then `npm run dev`
  (serves on http://localhost:8787).
