// The AI routes, against a fake Anthropic API (no key, no network).
import { describe, expect, it } from "vitest";
import { handle, makeSeq } from "../src/index.js";
import { memoryStore } from "../src/store.js";
import { b64encode } from "../src/crypto.js";
import { MODELS } from "../src/ai.js";

const ENV = {
  APP_KEY: "test-app-key",
  TOKEN_KEY: b64encode(new Uint8Array(32).map((_, i) => i * 3)),
  APP_ORIGIN: "https://example.github.io",
  WORKER_URL: "https://peptides.example.workers.dev",
  ANTHROPIC_API_KEY: "sk-test-not-real",
};

const message = (content, stop_reason = "end_turn", model = MODELS.chat) => ({
  id: "msg_test",
  type: "message",
  role: "assistant",
  model,
  content,
  stop_reason,
  stop_sequence: null,
  usage: { input_tokens: 10, output_tokens: 10 },
});

// replies: a function (body, callIndex) → message JSON, or { status, error }.
function setup(replies, envPatch = {}) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    const body = JSON.parse(init.body);
    calls.push({ url: String(url), body, headers: new Headers(init.headers) });
    const r = replies(body, calls.length - 1);
    if (r?.status) {
      return new Response(JSON.stringify({ type: "error", error: { type: r.type ?? "api_error", message: r.error ?? "x" } }), {
        status: r.status,
        headers: { "content-type": "application/json", "request-id": "req_test" },
      });
    }
    return new Response(JSON.stringify(r), { status: 200, headers: { "content-type": "application/json", "request-id": "req_test" } });
  };
  const t = Date.parse("2026-12-06T15:00:00Z");
  const ctx = {
    env: { ...ENV, ...envPatch },
    store: memoryStore(),
    fetch,
    now: () => t,
    seq: makeSeq(() => t),
    sleep: async () => {},
    waitUntil: () => {},
  };
  return { ctx, calls };
}

const post = (ctx, route, body) =>
  handle(
    new Request(`${ENV.WORKER_URL}/api/ai/${route}`, {
      method: "POST",
      headers: { Authorization: "Bearer test-app-key", "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    ctx
  );

const SNAP = {
  today: "2026-12-06",
  stack: [{ name: "Tirzepatide", dose: "5 mg", ladder: ["2.5 mg", "5 mg", "7.5 mg"] }],
  days: [
    { date: "2026-12-01", kcal: 2000, foodComplete: true },
    { date: "2026-12-02", kcal: 2400, foodComplete: true },
  ],
};

describe("AI routes: setup and limits", () => {
  it("answers 404 when no Anthropic key is set", async () => {
    const { ctx, calls } = setup(() => message([]), { ANTHROPIC_API_KEY: "" });
    const res = await post(ctx, "card", { items: [{ text: "x" }] });
    expect(res.status).toBe(404);
    expect(calls).toHaveLength(0);
  });

  it("needs the app key", async () => {
    const { ctx } = setup(() => message([]));
    const res = await handle(new Request(`${ENV.WORKER_URL}/api/ai/card`, { method: "POST", body: "{}" }), ctx);
    expect(res.status).toBe(401);
  });

  it("stops at the daily cap", async () => {
    const { ctx, calls } = setup(() => message([{ type: "text", text: "Steady." }]), { AI_DAILY_CAP: "2" });
    const items = [{ text: "Steady week." }];
    expect((await post(ctx, "card", { items })).status).toBe(200);
    expect((await post(ctx, "card", { items })).status).toBe(200);
    const third = await post(ctx, "card", { items });
    expect(third.status).toBe(429);
    expect((await third.json()).error).toMatch(/limit \(2 requests\)/);
    expect(calls).toHaveLength(2);
  });

  it("turns API errors into plain messages", async () => {
    const { ctx } = setup(() => ({ status: 401, type: "authentication_error" }));
    const res = await post(ctx, "card", { items: [{ text: "x" }] });
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/key was refused/);
  });
});

describe("AI routes: morning card", () => {
  const items = [{ text: "Trend weight 214.3 lb, down 1.2 lb a week (0.6%) over the last 2 weeks." }];

  it("uses Haiku and returns the note when its numbers match", async () => {
    const { ctx, calls } = setup(() => message([{ type: "text", text: "You're down 1.2 lb a week, now at 214.3 lb." }], "end_turn", MODELS.card));
    const res = await (await post(ctx, "card", { items })).json();
    expect(res.text).toBe("You're down 1.2 lb a week, now at 214.3 lb.");
    expect(calls[0].body.model).toBe("claude-haiku-5-5");
    expect(calls[0].body.output_config).toEqual({ effort: "low" });
    // The key travels only in the request to Anthropic (SDK 1.x sends it as a bearer token).
    expect(calls[0].headers.get("x-api-key") ?? calls[0].headers.get("authorization")).toMatch(/sk-test-not-real/);
  });

  it("drops a note that adds a number", async () => {
    const { ctx } = setup(() => message([{ type: "text", text: "You're down 1.2 lb a week; aim for 3 lb." }]));
    expect(await (await post(ctx, "card", { items })).json()).toEqual({ text: null, reason: "numbers" });
  });

  it("skips the call when there is nothing to say", async () => {
    const { ctx, calls } = setup(() => message([]));
    expect(await (await post(ctx, "card", { items: [] })).json()).toEqual({ text: null });
    expect(calls).toHaveLength(0);
  });
});

describe("AI routes: meal estimate", () => {
  it("asks Sonnet for JSON and returns cleaned foods", async () => {
    const est = { items: [{ name: "Rice", grams: 200, kcal: 260, protein_g: 5.4, carbs_g: 57, fat_g: 0.6, fiber_g: 0.8 }], assumptions: "White rice." };
    const { ctx, calls } = setup(() => message([{ type: "text", text: JSON.stringify(est) }], "end_turn", MODELS.meal));
    const res = await (await post(ctx, "meal", { text: "a cup of rice" })).json();
    expect(res.items[0]).toMatchObject({ name: "Rice", grams: 200, per100: { kcal: 130 } });
    const body = calls[0].body;
    expect(body.model).toBe("claude-sonnet-5-5");
    expect(body.output_config.format.type).toBe("json_schema");
    expect(body.fallbacks).toBe("default");
    expect(calls[0].headers.get("anthropic-beta")).toMatch(/server-side-fallback-2026-07-01/);
  });

  it("sends a photo as an image block and refuses odd types", async () => {
    const { ctx, calls } = setup(() => message([{ type: "text", text: '{"items":[],"assumptions":""}' }]));
    await post(ctx, "meal", { image: { media_type: "image/jpeg", data: "AAAA" } });
    expect(calls[0].body.messages[0].content[0]).toEqual({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: "AAAA" } });
    await post(ctx, "meal", { text: "toast", image: { media_type: "text/html", data: "AAAA" } });
    expect(calls[1].body.messages[0].content.map((b) => b.type)).toEqual(["text"]);
  });

  it("handles unreadable JSON", async () => {
    const { ctx } = setup(() => message([{ type: "text", text: "not json" }]));
    expect((await (await post(ctx, "meal", { text: "toast" })).json()).error).toMatch(/unreadable/);
  });
});

describe("AI routes: chat", () => {
  const ask = (q) => ({ messages: [{ role: "user", content: q }], snapshot: SNAP });

  it("answers a red flag without calling the AI", async () => {
    const { ctx, calls } = setup(() => message([]));
    const res = await (await post(ctx, "chat", ask("I have chest pain"))).json();
    expect(res.flagged).toBe("chest");
    expect(res.reply).toMatch(/911/);
    expect(calls).toHaveLength(0);
  });

  it("runs the tools, then answers from their numbers", async () => {
    const { ctx, calls } = setup((body, i) =>
      i === 0
        ? message(
            [
              { type: "text", text: "Let me check." },
              { type: "tool_use", id: "tu_1", name: "summarize", input: { metric: "kcal", from: "2026-12-01", to: "2026-12-02", complete_food_days_only: true } },
            ],
            "tool_use"
          )
        : message([{ type: "text", text: "You averaged 2,200 kcal on complete days." }])
    );
    const res = await (await post(ctx, "chat", ask("average calories this week?"))).json();
    expect(res.reply).toBe("You averaged 2,200 kcal on complete days.");
    expect(calls).toHaveLength(2);
    const second = calls[1].body.messages;
    // snapshot, "Got it", the question, the assistant turn as sent, then the tool result.
    expect(second).toHaveLength(5);
    expect(second[3].content[1].type).toBe("tool_use");
    const result = JSON.parse(second[4].content[0].content);
    expect(result).toMatchObject({ metric: "kcal", days: 2, average: 2200 });
    expect(calls[0].body.tools.map((t) => t.name)).toEqual(["get_days", "summarize"]);
  });

  it("replaces a reply that suggests a new dose", async () => {
    const { ctx } = setup(() => message([{ type: "text", text: "Try 10 mg next week." }]));
    const res = await (await post(ctx, "chat", ask("should I go up?"))).json();
    expect(res.replaced).toBe(true);
    expect(res.reply).toMatch(/can't suggest dose amounts/);
  });

  it("allows the user's own ladder doses", async () => {
    const { ctx } = setup(() => message([{ type: "text", text: "Your ladder's next step is 7.5 mg." }]));
    const res = await (await post(ctx, "chat", ask("what's my next step?"))).json();
    expect(res.reply).toBe("Your ladder's next step is 7.5 mg.");
  });

  it("stops after too many tool rounds", async () => {
    const { ctx, calls } = setup(() =>
      message([{ type: "tool_use", id: "tu", name: "get_days", input: { from: "2026-12-01", to: "2026-12-02" } }], "tool_use")
    );
    const res = await (await post(ctx, "chat", ask("everything"))).json();
    expect(res.reply).toMatch(/too many steps/);
    expect(calls).toHaveLength(5);
  });

  it("sends earlier turns as plain text and wants the last turn to be the user's", async () => {
    const { ctx, calls } = setup(() => message([{ type: "text", text: "ok" }]));
    await post(ctx, "chat", {
      messages: [
        { role: "user", content: "hi" },
        { role: "assistant", content: "hello" },
        { role: "user", content: "trend?" },
      ],
      snapshot: SNAP,
    });
    expect(calls[0].body.messages.slice(2)).toEqual([
      { role: "user", content: "hi" },
      { role: "assistant", content: "hello" },
      { role: "user", content: "trend?" },
    ]);
    const res = await (await post(ctx, "chat", { messages: [{ role: "assistant", content: "x" }], snapshot: SNAP })).json();
    expect(res.reply).toMatch(/Ask me something/);
  });
});
