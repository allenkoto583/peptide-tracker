import { describe, expect, it } from "vitest";
import { handle, makeSeq, pullAll } from "../src/index.js";
import { memoryStore } from "../src/store.js";
import { b64encode, decryptText, encryptText, hmacBase64, safeEqual } from "../src/crypto.js";

const TOKEN_KEY = b64encode(new Uint8Array(32).map((_, i) => i * 7));
const ENV = {
  APP_KEY: "test-app-key",
  TOKEN_KEY,
  APP_ORIGIN: "https://example.github.io",
  WORKER_URL: "https://peptides.example.workers.dev",
  WITHINGS_CLIENT_ID: "wid",
  WITHINGS_CLIENT_SECRET: "wsecret",
  WHOOP_CLIENT_ID: "hid",
  WHOOP_CLIENT_SECRET: "hsecret",
  WEBHOOK_SECRET: "hook123",
};

function jsonRes(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });
}

// A fake internet: answers the Withings and WHOOP endpoints the Worker uses.
function fakeFetch(log) {
  let refreshCount = 0;
  return async (url, init = {}) => {
    const body = init.body ? Object.fromEntries(new URLSearchParams(init.body)) : {};
    log.push({ url: String(url), body, auth: init.headers?.Authorization });
    const u = new URL(url);
    if (u.href.startsWith("https://wbsapi.withings.net/v2/oauth2")) {
      refreshCount++;
      return jsonRes({
        status: 0,
        body: { userid: 42, access_token: `w-access-${refreshCount}`, refresh_token: `w-refresh-${refreshCount}`, expires_in: 10800, scope: "user.metrics" },
      });
    }
    if (u.href.startsWith("https://wbsapi.withings.net/notify")) return jsonRes({ status: 0, body: {} });
    if (u.href.startsWith("https://wbsapi.withings.net/measure")) {
      const page2 = body.offset === "1";
      return jsonRes({
        status: 0,
        body: {
          updatetime: 1765000000,
          timezone: "America/Chicago",
          more: page2 ? 0 : 1,
          offset: page2 ? 0 : 1,
          measuregrps: [
            {
              grpid: page2 ? 2 : 1,
              attrib: 0,
              category: 1,
              date: page2 ? 1765026000 : 1764939600,
              measures: [{ value: page2 ? 95000 : 95250, unit: -3, type: 1 }],
            },
          ],
        },
      });
    }
    if (u.href.startsWith("https://api.prod.whoop.com/oauth/oauth2/token")) {
      refreshCount++;
      return jsonRes({ access_token: `h-access-${refreshCount}`, refresh_token: `h-refresh-${refreshCount}`, expires_in: 3600, scope: "offline" });
    }
    if (u.pathname === "/developer/v2/cycle")
      return jsonRes({
        records: [{ id: 7, start: "2025-12-05T04:30:00Z", timezone_offset: "-06:00", score_state: "SCORED", score: { strain: 10, kilojoule: 4184 } }],
      });
    if (u.pathname === "/developer/v2/activity/sleep") return jsonRes({ records: [] });
    if (u.pathname === "/developer/v2/recovery")
      return jsonRes({
        records: [{ cycle_id: 7, sleep_id: "s", score_state: "SCORED", score: { recovery_score: 70, hrv_rmssd_milli: 50, resting_heart_rate: 55 } }],
      });
    return new Response("nope", { status: 404 });
  };
}

function setup(envPatch = {}) {
  const log = [];
  const waits = [];
  let t = Date.parse("2025-12-06T15:00:00Z");
  const now = () => t;
  const ctx = {
    env: { ...ENV, ...envPatch },
    store: memoryStore(),
    fetch: fakeFetch(log),
    now,
    seq: makeSeq(now),
    sleep: async () => {},
    waitUntil: (p) => waits.push(p),
  };
  return { ctx, log, waits, advance: (ms) => (t += ms), settle: () => Promise.all(waits.splice(0)) };
}

const W = "https://peptides.example.workers.dev";
const key = { Authorization: "Bearer test-app-key" };
const req = (path, init = {}) => new Request(`${W}${path}`, init);

describe("crypto", () => {
  it("encrypts and decrypts tokens, with a fresh IV each time", async () => {
    const a = await encryptText(TOKEN_KEY, "secret-token");
    const b = await encryptText(TOKEN_KEY, "secret-token");
    expect(a).not.toBe(b);
    expect(await decryptText(TOKEN_KEY, a)).toBe("secret-token");
  });
  it("compares strings safely", async () => {
    expect(await safeEqual("abc", "abc")).toBe(true);
    expect(await safeEqual("abc", "abd")).toBe(false);
    expect(await safeEqual("abc", "abcd")).toBe(false);
    expect(await safeEqual(undefined, "abc")).toBe(false);
  });
});

describe("app key and CORS", () => {
  it("refuses /api without the key", async () => {
    const { ctx } = setup();
    expect((await handle(req("/api/status"), ctx)).status).toBe(401);
    expect((await handle(req("/api/status", { headers: { Authorization: "Bearer nope" } }), ctx)).status).toBe(401);
    expect((await handle(req("/api/status", { headers: key }), ctx)).status).toBe(200);
  });
  it("only answers CORS for the app's own origin", async () => {
    const { ctx } = setup();
    const ok = await handle(req("/api/status", { method: "OPTIONS", headers: { Origin: "https://example.github.io" } }), ctx);
    expect(ok.headers.get("Access-Control-Allow-Origin")).toBe("https://example.github.io");
    const bad = await handle(req("/api/status", { method: "OPTIONS", headers: { Origin: "https://evil.example" } }), ctx);
    expect(bad.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
  it("says what's missing when secrets aren't set", async () => {
    const { ctx } = setup({ TOKEN_KEY: undefined });
    const res = await handle(req("/api/status", { headers: key }), ctx);
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/TOKEN_KEY/);
  });
});

async function connectFlow(s, provider) {
  const res = await handle(req(`/api/connect/${provider}`, { method: "POST", headers: key }), s.ctx);
  const { url } = await res.json();
  const state = new URL(url).searchParams.get("state");
  const cb = await handle(req(`/oauth/${provider}/callback?code=abc&state=${state}`), s.ctx);
  await s.settle();
  return { url, state, cb };
}

describe("connect, sync and refresh", () => {
  it("connects Withings, stores encrypted tokens, subscribes and pulls every page", async () => {
    const s = setup();
    const { url, state, cb } = await connectFlow(s, "withings");
    expect(url).toContain("account.withings.com");
    expect(url).toContain(encodeURIComponent(`${W}/oauth/withings/callback`));
    expect(state.length).toBe(24);
    expect(cb.status).toBe(200);
    expect(await cb.text()).toContain("Withings connected");

    const tok = s.ctx.store.tokens.get("withings");
    expect(tok.access_enc).not.toContain("w-access");
    expect(tok.user_id).toBe("42");
    expect(s.log.some((l) => l.url.includes("/notify") && l.body.callbackurl === `${W}/webhook/withings/hook123`)).toBe(true);

    const sync = await (await handle(req("/api/sync?since=0", { headers: key }), s.ctx)).json();
    expect(sync.body).toHaveLength(2);
    expect(sync.body[0].weightLb).toBeCloseTo(209.99, 1);
    expect(sync.more).toBe(false);

    // Nothing new since the cursor.
    const again = await (await handle(req(`/api/sync?since=${sync.cursor}`, { headers: key }), s.ctx)).json();
    expect(again.body).toHaveLength(0);
  });

  it("refuses a reused or unknown state", async () => {
    const s = setup();
    const { state } = await connectFlow(s, "withings");
    const replay = await handle(req(`/oauth/withings/callback?code=abc&state=${state}`), s.ctx);
    expect(replay.status).toBe(400);
  });

  it("connects WHOOP with an 8-character state and merges a day", async () => {
    const s = setup();
    const { state } = await connectFlow(s, "whoop");
    expect(state).toHaveLength(8);
    const sync = await (await handle(req("/api/sync?since=0", { headers: key }), s.ctx)).json();
    expect(sync.days).toHaveLength(1);
    expect(sync.days[0]).toMatchObject({ date: "2025-12-05", strain: 10, kcal: 1000, recovery: 70, hrv: 50 });
  });

  it("refreshes an expiring token once and saves the new refresh token", async () => {
    const s = setup();
    await connectFlow(s, "whoop");
    s.advance(2 * 3600000); // past expiry
    const before = s.log.filter((l) => l.url.includes("oauth2/token")).length;
    const result = await pullAll(s.ctx);
    expect(result.whoop.ok).toBe(true);
    const tokenCalls = s.log.filter((l) => l.url.includes("oauth2/token"));
    expect(tokenCalls.length).toBe(before + 1);
    expect(tokenCalls.at(-1).body.refresh_token).toBe("h-refresh-1");
    expect(await decryptText(TOKEN_KEY, s.ctx.store.tokens.get("whoop").refresh_enc)).toBe("h-refresh-2");
  });

  it("reports a provider that isn't connected without failing the others", async () => {
    const s = setup();
    const r = await pullAll(s.ctx);
    expect(r.withings).toEqual({ ok: false, connected: false });
  });
});

describe("webhooks", () => {
  it("accepts a correctly signed WHOOP event once and ignores the repeat", async () => {
    const s = setup();
    await connectFlow(s, "whoop");
    const body = JSON.stringify({ user_id: 1, id: "abc", type: "recovery.updated", trace_id: "t-1" });
    const ts = String(s.ctx.now());
    const sig = await hmacBase64("hsecret", ts + body);
    const make = () =>
      req("/webhook/whoop", { method: "POST", body, headers: { "X-WHOOP-Signature": sig, "X-WHOOP-Signature-Timestamp": ts } });
    expect((await handle(make(), s.ctx)).status).toBe(204);
    expect(s.waits).toHaveLength(1);
    await s.settle();
    expect((await handle(make(), s.ctx)).status).toBe(204);
    expect(s.waits).toHaveLength(0); // duplicate: no second pull
  });

  it("rejects a bad WHOOP signature", async () => {
    const s = setup();
    const res = await handle(
      req("/webhook/whoop", { method: "POST", body: "{}", headers: { "X-WHOOP-Signature": "AAAA", "X-WHOOP-Signature-Timestamp": "1" } }),
      s.ctx
    );
    expect(res.status).toBe(401);
  });

  it("only answers the Withings callback at the secret URL", async () => {
    const s = setup();
    expect((await handle(req("/webhook/withings/wrong", { method: "POST" }), s.ctx)).status).toBe(404);
    expect((await handle(req("/webhook/withings/hook123", { method: "HEAD" }), s.ctx)).status).toBe(200);
    expect((await handle(req("/webhook/withings/hook123", { method: "POST", body: "userid=42&appli=1" }), s.ctx)).status).toBe(200);
    expect(s.waits).toHaveLength(1);
  });
});
