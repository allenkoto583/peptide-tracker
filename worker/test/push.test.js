// The morning push: sign-up, the phone's notes, the schedule, against fake
// push and Anthropic services (no network).
import { beforeAll, describe, expect, it } from "vitest";
import { handle, makeSeq, scheduledRun } from "../src/index.js";
import { memoryStore } from "../src/store.js";
import { b64encode } from "../src/crypto.js";
import { b64urlEncode } from "../src/webpush.js";
import { cleanSummary, localNow } from "../src/push.js";
import { addDays } from "../../src/lib/dates.js";
import { RFC, decrypt } from "./pushHelpers.js";

const BASE_ENV = {
  APP_KEY: "test-app-key",
  TOKEN_KEY: b64encode(new Uint8Array(32).map((_, i) => i * 5)),
  APP_ORIGIN: "https://example.github.io",
  WORKER_URL: "https://peptides.example.workers.dev",
};
let ENV;

beforeAll(async () => {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  ENV = {
    ...BASE_ENV,
    VAPID_PUBLIC_KEY: b64urlEncode(await crypto.subtle.exportKey("raw", pair.publicKey)),
    VAPID_PRIVATE_KEY: (await crypto.subtle.exportKey("jwk", pair.privateKey)).d,
  };
});

const SUB = { endpoint: "https://web.push.apple.com/QGuQyavXutnMH", keys: { p256dh: RFC.uaPublic, auth: RFC.auth } };
const TZ = "America/Chicago"; // UTC−6 in December
const at = (iso) => Date.parse(iso);

// pushStatus: what the fake push service answers. ai: a function → reply text.
function setup({ env = {}, pushStatus = 201, ai } = {}) {
  const pushes = [];
  const aiCalls = [];
  const state = { now: at("2026-12-07T11:00:00Z") };
  const fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith("https://api.anthropic.com")) {
      aiCalls.push(JSON.parse(init.body));
      return new Response(
        JSON.stringify({
          id: "msg",
          type: "message",
          role: "assistant",
          model: "claude-haiku-5-5",
          content: [{ type: "text", text: ai(JSON.parse(init.body)) }],
          stop_reason: "end_turn",
          stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (u.startsWith("https://web.push.apple.com")) {
      pushes.push({ url: u, init, payload: JSON.parse(await decrypt(init.body, RFC.uaPublic, RFC.uaPrivate, RFC.auth)) });
      return new Response(null, { status: pushStatus });
    }
    throw new Error(`unexpected fetch ${u}`);
  };
  const ctx = {
    env: { ...ENV, ...env },
    store: memoryStore(),
    fetch,
    now: () => state.now,
    seq: makeSeq(() => state.now),
    sleep: async () => {},
    waitUntil: () => {},
  };
  const call = (route, body, method = "POST") =>
    handle(
      new Request(`${BASE_ENV.WORKER_URL}/api/push/${route}`, {
        method,
        headers: { Authorization: "Bearer test-app-key", "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      }),
      ctx
    );
  return { ctx, state, pushes, aiCalls, call };
}

const DAY = {
  items: [
    { id: "trend", tone: "good", text: "Trend weight 215.9 lb, down 1.2 lb a week (0.6%) over the last 2 weeks. That's on pace for your goal." },
    { id: "food", tone: "good", text: "Yesterday: 1,122 kcal of 2,191." },
  ],
  due: ["Retatrutide 4 mg, evening"],
};

describe("push sign-up", () => {
  it("says when the Worker has no push keys", async () => {
    const { call } = setup({ env: { VAPID_PUBLIC_KEY: "", VAPID_PRIVATE_KEY: "" } });
    expect(await (await call("key", null, "GET")).json()).toEqual({ publicKey: null, ready: false });
    expect((await call("subscribe", { subscription: SUB })).status).toBe(404);
  });

  it("hands out the public key and stores a subscription with its time zone", async () => {
    const { call, ctx } = setup();
    expect(await (await call("key", null, "GET")).json()).toEqual({ publicKey: ENV.VAPID_PUBLIC_KEY, ready: true });
    const res = await call("subscribe", { subscription: SUB, time: "07:00", tz: TZ });
    expect(await res.json()).toEqual({ ok: true, time: "07:00", tz: TZ });
    const s = await ctx.store.getPushSub(SUB.endpoint);
    expect(s).toMatchObject({ time: "07:00", tz: TZ, last_sent: null, sub: SUB });
  });

  it("refuses things that aren't subscriptions and cleans odd times", async () => {
    const { call, ctx } = setup();
    expect((await call("subscribe", { subscription: { endpoint: "http://insecure.example" } })).status).toBe(400);
    expect((await call("subscribe", { subscription: { ...SUB, keys: {} } })).status).toBe(400);
    await call("subscribe", { subscription: SUB, time: "25:99", tz: "Not/AZone" });
    expect(await ctx.store.getPushSub(SUB.endpoint)).toMatchObject({ time: "07:00", tz: "UTC" });
  });

  it("waits for tomorrow when turned on after today's time", async () => {
    const { call, ctx, state } = setup();
    state.now = at("2026-12-07T16:00:00Z"); // 10:00 in Chicago
    await call("subscribe", { subscription: SUB, time: "07:00", tz: TZ });
    expect((await ctx.store.getPushSub(SUB.endpoint)).last_sent).toBe("2026-12-07");
  });

  it("forgets a phone that turns it off", async () => {
    const { call, ctx } = setup();
    await call("subscribe", { subscription: SUB, time: "07:00", tz: TZ });
    await call("unsubscribe", { endpoint: SUB.endpoint });
    expect(await ctx.store.getPushSub(SUB.endpoint)).toBeNull();
  });
});

describe("the phone's notes", () => {
  it("keeps only dated, short lines", () => {
    const out = cleanSummary({
      "2026-12-08": { items: [{ id: "trend", text: " A ".repeat(200) }, { text: "" }, "junk"], due: ["Reta", 5] },
      "not-a-date": { items: [{ text: "x" }] },
    });
    expect(Object.keys(out)).toEqual(["2026-12-08"]);
    expect(out["2026-12-08"].items).toHaveLength(1);
    expect(out["2026-12-08"].items[0].text.length).toBeLessThanOrEqual(300);
    expect(out["2026-12-08"].due).toEqual(["Reta"]);
  });

  it("stores them by date", async () => {
    const { call, ctx } = setup();
    expect(await (await call("summary", { days: { "2026-12-08": DAY } })).json()).toEqual({ ok: true, days: 1 });
    expect(await ctx.store.getPushSummary("2026-12-08")).toEqual(DAY);
  });
});

describe("the morning schedule", () => {
  it("works out the phone's local date and minute", () => {
    expect(localNow(at("2026-12-08T13:05:00Z"), TZ)).toEqual({ date: "2026-12-08", minutes: 7 * 60 + 5 });
    expect(localNow(at("2026-12-08T03:00:00Z"), TZ)).toEqual({ date: "2026-12-07", minutes: 21 * 60 });
  });

  it("sends once, at or after the chosen time, with what's due first", async () => {
    const { call, ctx, state, pushes } = setup();
    await call("subscribe", { subscription: SUB, time: "07:00", tz: TZ });
    await call("summary", { days: { "2026-12-08": DAY } });

    state.now = at("2026-12-08T12:50:00Z"); // 06:50
    expect(await scheduledRun(ctx)).toEqual({ sent: 0 });

    state.now = at("2026-12-08T13:00:00Z"); // 07:00
    expect(await scheduledRun(ctx)).toEqual({ sent: 1 });
    expect(pushes[0].payload).toEqual({
      title: "This morning",
      body: `Due today: Retatrutide 4 mg, evening.\n${DAY.items[0].text} ${DAY.items[1].text}`,
      tag: "morning-2026-12-08",
      url: "./",
    });
    expect(pushes[0].init.headers.Authorization).toMatch(new RegExp(`k=${ENV.VAPID_PUBLIC_KEY}$`));

    state.now = at("2026-12-08T13:10:00Z");
    expect(await scheduledRun(ctx)).toEqual({ sent: 0 });
    expect(pushes).toHaveLength(1);
  });

  it("stays quiet on a day with nothing to say, and when it's hours late", async () => {
    const { call, ctx, state, pushes } = setup();
    await call("subscribe", { subscription: SUB, time: "07:00", tz: TZ });
    state.now = at("2026-12-08T13:00:00Z");
    await scheduledRun(ctx); // no notes for the 8th
    await call("summary", { days: { "2026-12-09": DAY } });
    state.now = at("2026-12-09T17:30:00Z"); // 11:30, more than 3 hours late
    await scheduledRun(ctx);
    expect(pushes).toHaveLength(0);
    expect((await ctx.store.getPushSub(SUB.endpoint)).last_sent).toBe("2026-12-09");
  });

  it("forgets a subscription the push service says is gone", async () => {
    const { call, ctx, state } = setup({ pushStatus: 410 });
    await call("subscribe", { subscription: SUB, time: "07:00", tz: TZ });
    await call("summary", { days: { "2026-12-08": DAY } });
    state.now = at("2026-12-08T13:00:00Z");
    await scheduledRun(ctx);
    expect(await ctx.store.getPushSub(SUB.endpoint)).toBeNull();
  });

  it("adds last night's HRV from the WHOOP days the Worker holds", async () => {
    const { call, ctx, state, pushes } = setup();
    const days = Array.from({ length: 31 }, (_, i) => {
      const date = addDays("2026-12-08", -i);
      return { id: date, date, data: { date, hrv: i === 0 ? 40 : 52 } };
    });
    await ctx.store.upsertRecords("day", days, 1);
    await call("subscribe", { subscription: SUB, time: "07:00", tz: TZ });
    await call("summary", { days: { "2026-12-08": { ...DAY, items: [...DAY.items, { id: "hrv", text: "stale line from the phone" }] } } });
    state.now = at("2026-12-08T13:00:00Z");
    await scheduledRun(ctx);
    const body = pushes[0].payload.body;
    expect(body).toContain("HRV 40 ms last night, below your 30-day normal of 52 ms.");
    expect(body).not.toContain("stale line");
    expect(body.indexOf("HRV")).toBeLessThan(body.indexOf("Yesterday"));
  });

  it("uses the AI's wording only when its numbers match", async () => {
    const good = "You're down 1.2 lb a week, now 215.9 lb and on pace. Yesterday came to 1,122 kcal of 2,191.";
    let reply = good;
    const { call, ctx, state, pushes, aiCalls } = setup({ env: { ANTHROPIC_API_KEY: "sk-test" }, ai: () => reply });
    await call("subscribe", { subscription: SUB, time: "07:00", tz: TZ });
    await call("summary", { days: { "2026-12-08": DAY, "2026-12-09": DAY } });
    state.now = at("2026-12-08T13:00:00Z");
    await scheduledRun(ctx);
    expect(aiCalls[0].model).toBe("claude-haiku-5-5");
    expect(pushes[0].payload.body).toBe(`Due today: Retatrutide 4 mg, evening.\n${good}`);

    reply = "You're down 3 lb a week."; // a number the app didn't send
    state.now = at("2026-12-09T13:00:00Z");
    await scheduledRun(ctx);
    expect(pushes[1].payload.body).toContain(DAY.items[0].text);
  });

  it("sends a test on request", async () => {
    const { call, pushes } = setup();
    expect((await call("test", { endpoint: SUB.endpoint })).status).toBe(404);
    await call("subscribe", { subscription: SUB, time: "07:30", tz: TZ });
    expect(await (await call("test", { endpoint: SUB.endpoint })).json()).toEqual({ ok: true });
    expect(pushes[0].payload.body).toMatch(/arrives at 07:30/);
  });
});
