// ---------------------------------------------------------------------------
// Peptides Worker: the app's small private backend on Cloudflare.
// ---------------------------------------------------------------------------
//
// It does the things a phone-only web app can't:
//   - holds the Withings and WHOOP logins (OAuth tokens, encrypted at rest),
//   - receives their "new data" webhooks and polls on a schedule,
//   - turns their data into the app's records and serves them to the app.
//
// Routes
//   GET  /                              plain "ok" (no data)
//   POST /api/connect/:provider         → { url } to open for login      [key]
//   GET  /oauth/:provider/callback      the provider sends the login back here
//   GET  /api/status                    which services are connected     [key]
//   POST /api/pull                      fetch new data now               [key]
//   GET  /api/sync?since=<cursor>       records changed since the cursor [key]
//   POST /api/disconnect/:provider      forget a service's tokens        [key]
//   *    /api/ai/*, /api/push/*         the AI coach and the morning push (ai.js, push.js) [key]
//   POST /webhook/whoop                 WHOOP events (signed)
//   *    /webhook/withings/:secret      Withings notifications
// [key] = needs `Authorization: Bearer <APP_KEY>`, the owner's private key.

import { decryptText, encryptText, hmacBase64, randomString, safeEqual } from "./crypto.js";
import { d1Store } from "./store.js";
import {
  PROVIDERS,
  ProviderError,
  authorizeUrl,
  exchangeCode,
  refreshTokens,
  whoopAll,
  withingsMeasures,
  withingsSubscribe,
} from "./providers.js";
import { normalizeWhoop, normalizeWithings } from "../../src/lib/wearables.js";
import { handleAi } from "./ai.js";
import { handlePush, sendMorning, vapidFrom } from "./push.js";
import { addDays } from "../../src/lib/dates.js";

const DAY = 86400000;
const STATE_TTL = 10 * 60000;
const SYNC_PAGE = 1000;

// ----- Helpers ----------------------------------------------------------------

function corsHeaders(env, req) {
  const origin = req.headers.get("Origin");
  const allowed = String(env.APP_ORIGIN ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!origin || !allowed.includes(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extra },
  });
}

function page(title, message, status = 200) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#111b30;color:#f2f6fc;
    font:17px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:24px;box-sizing:border-box}
  main{max-width:24rem;background:#1b2844;border-radius:24px;padding:28px;box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 14px 30px -16px rgba(2,6,18,.8)}
  h1{font-size:1.4rem;margin:0 0 8px;color:${status >= 400 ? "#ff8577" : "#5ce6c2"}}
  p{margin:0;color:#aab8d0}
</style></head><body><main><h1>${title}</h1><p>${message}</p></main></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

const NAMES = { withings: "Withings", whoop: "WHOOP" };

// Strictly increasing stamps (µs-ish) so `since` paging never skips a row.
function makeSeq(now) {
  let last = 0;
  return () => {
    last = Math.max(now() * 1000, last + 1);
    return last;
  };
}

async function authorized(req, env) {
  const h = req.headers.get("Authorization") ?? "";
  const m = /^Bearer\s+(.+)$/i.exec(h);
  if (!m || !env.APP_KEY) return false;
  return safeEqual(m[1].trim(), env.APP_KEY);
}

// ----- Tokens -------------------------------------------------------------------

async function saveTokens(ctx, provider, t) {
  const { env, store, now } = ctx;
  await store.saveToken(
    provider,
    {
      user_id: t.userId,
      access_enc: await encryptText(env.TOKEN_KEY, t.accessToken),
      refresh_enc: await encryptText(env.TOKEN_KEY, t.refreshToken),
      expires_at: now() + t.expiresIn * 1000,
      scope: t.scope,
    },
    now()
  );
}

// A usable access token, refreshing it first when it's about to expire.
// Refresh tokens are single-use, so a short lock keeps two runs (a webhook
// and the schedule, say) from both spending the same one.
export async function accessToken(ctx, provider) {
  const { env, store, now, sleep } = ctx;
  let row = await store.getToken(provider);
  if (!row) return null;
  if (row.expires_at - now() > 5 * 60000) return decryptText(env.TOKEN_KEY, row.access_enc);
  if (!(await store.tryLock(provider, now() + 30000, now()))) {
    for (let i = 0; i < 5; i++) {
      await sleep(1000);
      row = await store.getToken(provider);
      if (row && !row.refreshing_until && row.expires_at - now() > 60000) return decryptText(env.TOKEN_KEY, row.access_enc);
    }
    throw new ProviderError(`${NAMES[provider]} login refresh is busy; try again in a minute`);
  }
  try {
    const refresh = await decryptText(env.TOKEN_KEY, row.refresh_enc);
    const t = await refreshTokens(env, provider, refresh, ctx.fetch);
    await saveTokens(ctx, provider, t);
    return t.accessToken;
  } catch (err) {
    await store.unlock(provider);
    throw err;
  }
}

// ----- Pulling data -----------------------------------------------------------------

export async function pullWithings(ctx) {
  const { store, now } = ctx;
  const token = await accessToken(ctx, "withings");
  if (!token) return null;
  const cur = await store.getCursor("withings");
  const { body, updatetime } = await withingsMeasures(token, cur?.last_update ?? 0, ctx.fetch);
  const recs = normalizeWithings(body);
  await store.upsertRecords("body", recs.map((r) => ({ id: r.id, date: r.date, data: r })), ctx.seq);
  await store.setCursor("withings", {
    last_update: updatetime ?? Math.floor(now() / 1000),
    last_run: now(),
    last_error: null,
  });
  return { records: recs.length };
}

// WHOOP: the last few days on every run (scores get revised for a while),
// and 180 days on the first.
export async function pullWhoop(ctx) {
  const { store, now } = ctx;
  const token = await accessToken(ctx, "whoop");
  if (!token) return null;
  const cur = await store.getCursor("whoop");
  const from = cur?.last_run ? cur.last_run - 3 * DAY : now() - 180 * DAY;
  const data = await whoopAll(token, { start: new Date(from).toISOString(), end: new Date(now()).toISOString() }, ctx.fetch);
  const partials = normalizeWhoop(data);
  const dates = [...new Set(partials.map((p) => p.date))];
  const existing = await store.getRecords("day", dates);
  const merged = new Map();
  for (const p of partials) merged.set(p.date, { ...(merged.get(p.date) ?? existing.get(p.date) ?? {}), ...p });
  await store.upsertRecords("day", [...merged.values()].map((d) => ({ id: d.date, date: d.date, data: d })), ctx.seq);
  await store.setCursor("whoop", { last_run: now(), last_error: null });
  return { days: merged.size };
}

async function pullOne(ctx, provider) {
  try {
    const r = provider === "withings" ? await pullWithings(ctx) : await pullWhoop(ctx);
    return r ? { ok: true, ...r } : { ok: false, connected: false };
  } catch (err) {
    const message = String(err?.message ?? err).slice(0, 300);
    await ctx.store.setCursor(provider, { last_error: err?.auth ? `reconnect: ${message}` : message, last_run: ctx.now() });
    return { ok: false, error: message, reconnect: !!err?.auth };
  }
}

export async function pullAll(ctx) {
  const out = {};
  for (const p of PROVIDERS) out[p] = await pullOne(ctx, p);
  return out;
}

// ----- Routes -------------------------------------------------------------------

async function connect(ctx, provider) {
  const { env, store, now } = ctx;
  const idKey = provider === "withings" ? "WITHINGS_CLIENT_ID" : "WHOOP_CLIENT_ID";
  if (!env[idKey]) return json({ error: `${NAMES[provider]} isn't set up on the Worker yet (missing ${idKey}).` }, 400);
  // WHOOP wants an 8-character state.
  const state = randomString(provider === "whoop" ? 8 : 24);
  await store.putState(state, provider, now());
  return json({ url: authorizeUrl(env, provider, state) });
}

async function callback(ctx, provider, url) {
  const { env, store, now } = ctx;
  const err = url.searchParams.get("error");
  if (err) return page("Not connected", `${NAMES[provider]} said: ${escapeHtml(err)}. Go back to the app and try again.`, 400);
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  const row = state ? await store.takeState(state) : null;
  if (!row || row.provider !== provider || now() - row.created_at > STATE_TTL) {
    return page("Link expired", "That login link is old or was already used. Go back to the app and tap Connect again.", 400);
  }
  if (!code) return page("Not connected", "No login code came back. Go back to the app and try again.", 400);
  try {
    const t = await exchangeCode(env, provider, code, ctx.fetch);
    await saveTokens(ctx, provider, t);
    if (provider === "withings" && env.WEBHOOK_SECRET) {
      const base = String(env.WORKER_URL).replace(/\/$/, "");
      await withingsSubscribe(t.accessToken, `${base}/webhook/withings/${env.WEBHOOK_SECRET}`, ctx.fetch).catch(() => false);
    }
    ctx.waitUntil(pullOne(ctx, provider));
  } catch (e) {
    return page("Not connected", `Couldn't finish connecting ${NAMES[provider]}: ${escapeHtml(e.message)}`, 502);
  }
  return page(
    `${NAMES[provider]} connected`,
    "Your data is on its way. Close this tab, go back to Peptides and tap Sync in Settings."
  );
}

async function status(ctx) {
  const out = {};
  for (const p of PROVIDERS) {
    const tok = await ctx.store.getToken(p);
    const cur = await ctx.store.getCursor(p);
    out[p] = {
      connected: !!tok,
      configured: !!(p === "withings" ? ctx.env.WITHINGS_CLIENT_ID : ctx.env.WHOOP_CLIENT_ID),
      lastRun: cur?.last_run ?? null,
      lastError: cur?.last_error ?? null,
    };
  }
  return json({ ok: true, providers: out, ai: !!ctx.env.ANTHROPIC_API_KEY, push: !!vapidFrom(ctx.env) });
}

async function sync(ctx, url) {
  const since = Number(url.searchParams.get("since") ?? 0) || 0;
  const rows = await ctx.store.recordsSince(since, SYNC_PAGE);
  const body = [];
  const days = [];
  for (const r of rows) {
    if (r.kind === "body") body.push(r.data);
    else if (r.kind === "day") days.push(r.data);
  }
  return json({
    body,
    days,
    cursor: rows.length ? rows[rows.length - 1].updated_at : since,
    more: rows.length === SYNC_PAGE,
    ai: !!ctx.env.ANTHROPIC_API_KEY,
    push: !!vapidFrom(ctx.env),
  });
}

async function whoopWebhook(ctx, req) {
  const { env, store } = ctx;
  const raw = await req.text();
  const sig = req.headers.get("X-WHOOP-Signature") ?? "";
  const ts = req.headers.get("X-WHOOP-Signature-Timestamp") ?? "";
  if (!env.WHOOP_CLIENT_SECRET || !sig || !ts) return new Response("unauthorized", { status: 401 });
  const expected = await hmacBase64(env.WHOOP_CLIENT_SECRET, ts + raw);
  if (!(await safeEqual(sig, expected))) return new Response("unauthorized", { status: 401 });
  // Refuse replays older than 10 minutes.
  const tsMs = Number(ts);
  if (Number.isFinite(tsMs) && Math.abs(ctx.now() - tsMs) > 10 * 60000) return new Response("stale", { status: 401 });
  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("bad request", { status: 400 });
  }
  const id = event.trace_id ?? `${event.type}:${event.id}`;
  if (await store.seenWebhook("whoop", String(id), ctx.now())) return new Response(null, { status: 204 });
  ctx.waitUntil(pullOne(ctx, "whoop"));
  return new Response(null, { status: 204 });
}

async function withingsWebhook(ctx, req, secret) {
  const { env } = ctx;
  if (!env.WEBHOOK_SECRET || !(await safeEqual(secret, env.WEBHOOK_SECRET))) return new Response("not found", { status: 404 });
  // Withings checks the URL with a HEAD/GET before subscribing.
  if (req.method !== "POST") return new Response("ok");
  ctx.waitUntil(pullOne(ctx, "withings"));
  return new Response("ok");
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

export async function handle(req, ctx) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const cors = corsHeaders(ctx.env, req);
  const withCors = (res) => {
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
    return res;
  };

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (path === "/") return new Response("ok");

  let m;
  if ((m = /^\/oauth\/(withings|whoop)\/callback$/.exec(path)) && req.method === "GET") return callback(ctx, m[1], url);
  if (path === "/webhook/whoop" && req.method === "POST") return whoopWebhook(ctx, req);
  if ((m = /^\/webhook\/withings\/([^/]+)$/.exec(path))) return withingsWebhook(ctx, req, m[1]);

  if (path.startsWith("/api/")) {
    if (!ctx.env.APP_KEY || !ctx.env.TOKEN_KEY) return withCors(json({ error: "The Worker is missing its APP_KEY or TOKEN_KEY secret." }, 500));
    if (!(await authorized(req, ctx.env))) return withCors(json({ error: "Wrong or missing key." }, 401));
    try {
      if (path === "/api/status" && req.method === "GET") return withCors(await status(ctx));
      if (path === "/api/sync" && req.method === "GET") return withCors(await sync(ctx, url));
      if (path === "/api/pull" && req.method === "POST") return withCors(json(await pullAll(ctx)));
      if ((m = /^\/api\/connect\/(withings|whoop)$/.exec(path)) && req.method === "POST") return withCors(await connect(ctx, m[1]));
      if ((m = /^\/api\/disconnect\/(withings|whoop)$/.exec(path)) && req.method === "POST") {
        await ctx.store.deleteToken(m[1]);
        return withCors(json({ ok: true }));
      }
      if (path.startsWith("/api/ai/") && req.method === "POST") return withCors(await handleAi(ctx, path.slice(8), req));
      if (path.startsWith("/api/push/")) return withCors(await handlePush(ctx, path.slice(10), req));
    } catch (err) {
      return withCors(json({ error: String(err?.message ?? err).slice(0, 300) }, 500));
    }
    return withCors(json({ error: "Not found" }, 404));
  }
  return new Response("not found", { status: 404 });
}

function makeCtx(env, execCtx) {
  const now = () => Date.now();
  return {
    env,
    store: d1Store(env.DB),
    fetch: (...a) => fetch(...a),
    now,
    seq: makeSeq(now),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    waitUntil: (p) => execCtx.waitUntil(p),
  };
}

export { makeSeq };

// Every 10 minutes: the morning push checks; on the hour and half hour, also
// pull from Withings / WHOOP. The pull goes first, so last night's WHOOP
// numbers are in when a note goes out.
export async function scheduledRun(ctx, scheduledTime = ctx.now()) {
  const minute = new Date(scheduledTime).getUTCMinutes();
  if (minute % 30 < 10) {
    await ctx.store.pruneStates(ctx.now() - STATE_TTL);
    await ctx.store.pruneWebhooks(ctx.now() - 7 * DAY);
    await ctx.store.prunePushSummaries(addDays(new Date(ctx.now()).toISOString().slice(0, 10), -7));
    await pullAll(ctx);
  }
  return sendMorning(ctx);
}

export default {
  fetch(req, env, execCtx) {
    return handle(req, makeCtx(env, execCtx));
  },
  scheduled(event, env, execCtx) {
    return scheduledRun(makeCtx(env, execCtx), event?.scheduledTime);
  },
};
