// AI endpoints (Phase 4). Optional: they work only when the owner adds an
// ANTHROPIC_API_KEY secret to the Worker. The key never reaches the app.
//
//   POST /api/ai/card   { items }                 → { text } | { text: null }
//   POST /api/ai/meal   { text?, image? }         → { items, assumptions }
//   POST /api/ai/chat   { messages, snapshot }    → { reply, flagged? }
//
// Code computes, words explain: the card may only restate numbers the app
// sent; chat answers use tools that compute over the app's own snapshot;
// a reply that names a dose amount you don't already have is replaced.

import Anthropic from "@anthropic-ai/sdk";
import { json } from "./index.js";
import {
  COACH_TOOLS,
  MEAL_SCHEMA,
  checkReply,
  cleanMealEstimate,
  numbersMatch,
  redFlag,
  runCoachTool,
} from "../../src/lib/coach.js";

// Haiku for the short daily note; Sonnet where judgment matters (photos, chat).
export const MODELS = { card: "claude-haiku-5-5", meal: "claude-sonnet-5-5", chat: "claude-sonnet-5-5" };
const FALLBACK_BETA = "server-side-fallback-2026-07-01";
const DEFAULT_CAP = 60;
const MAX_TOOL_ROUNDS = 5;

function client(ctx) {
  return new Anthropic({ apiKey: ctx.env.ANTHROPIC_API_KEY, fetch: ctx.fetch, maxRetries: 1 });
}

function textOf(message) {
  return (message?.content ?? [])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

function refusalReply(message) {
  return message?.stop_reason === "refusal"
    ? "I can't help with that one. Try asking it a different way, or ask your prescriber."
    : null;
}

export async function handleAi(ctx, route, req) {
  if (!ctx.env.ANTHROPIC_API_KEY) return json({ error: "AI isn't set up on this Worker yet." }, 404);
  if (!["card", "meal", "chat"].includes(route)) return json({ error: "Not found" }, 404);

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Send JSON." }, 400);
  }

  // Red flags never reach the model.
  if (route === "chat") {
    const lastUser = [...(body?.messages ?? [])].reverse().find((m) => m.role === "user");
    const flag = redFlag(lastUser?.content);
    if (flag) return json({ reply: flag.message, flagged: flag.id });
  }

  // A daily cap, so a bug or a stolen key can't run up a bill.
  const cap = Number(ctx.env.AI_DAILY_CAP) || DEFAULT_CAP;
  const day = new Date(ctx.now()).toISOString().slice(0, 10);
  if (!(await ctx.store.countAiCall(day, cap))) {
    return json({ error: `Today's AI limit (${cap} requests) is used up. It resets at midnight UTC.` }, 429);
  }

  try {
    if (route === "card") return json(await card(ctx, body));
    if (route === "meal") return json(await meal(ctx, body));
    return json(await chat(ctx, body));
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: "The AI is busy. Try again in a minute." }, 503);
    if (err instanceof Anthropic.AuthenticationError) return json({ error: "The Worker's Anthropic key was refused." }, 502);
    if (err instanceof Anthropic.BadRequestError) return json({ error: "The AI couldn't read that request." }, 400);
    if (err instanceof Anthropic.APIError) return json({ error: `The AI service answered ${err.status}.` }, 502);
    throw err;
  }
}

// ----- Morning note ---------------------------------------------------------------

const CARD_SYSTEM = `You write the morning note in a personal health tracker the user built for themselves.
You get a few facts the app computed. Rewrite them as one short, warm paragraph of two or three sentences, most important first.
Use only the numbers in the facts, written the same way. Add no new numbers, advice, diagnoses or dose suggestions.
Plain words, no greeting, no exclamation marks, no emoji.`;

export async function card(ctx, { items } = {}) {
  const list = (items ?? []).filter((i) => i?.text).slice(0, 6);
  if (!list.length) return { text: null };
  const msg = await client(ctx).messages.create({
    model: MODELS.card,
    max_tokens: 4000,
    system: CARD_SYSTEM,
    output_config: { effort: "low" },
    messages: [{ role: "user", content: list.map((i) => `- ${i.text}`).join("\n") }],
  });
  const text = textOf(msg);
  if (msg.stop_reason !== "end_turn" || !text || text.length > 600) return { text: null, reason: "unusable" };
  if (!numbersMatch(text, list)) return { text: null, reason: "numbers" };
  return { text };
}

// ----- Meal estimate --------------------------------------------------------------

const MEAL_SYSTEM = `You estimate food for a calorie log. From a photo and/or a description, list each food separately with its cooked weight in grams and its calories, protein, carbs, fat and fiber for that weight.
Use typical US portions and USDA values. If the user gives amounts, use them. If something is unclear, make a reasonable assumption and say it in "assumptions" in one short sentence.
If there is no food, return an empty list.`;

async function meal(ctx, { text, image } = {}) {
  const content = [];
  if (image?.data && /^image\/(jpeg|png|webp)$/.test(image.media_type ?? "")) {
    if (image.data.length > 6_000_000) return { error: "That photo is too large." };
    content.push({ type: "image", source: { type: "base64", media_type: image.media_type, data: image.data } });
  }
  const said = String(text ?? "").trim().slice(0, 1000);
  content.push({ type: "text", text: said || "Estimate the food in this photo." });
  if (content.length === 1 && !said) return { items: [], assumptions: "" };

  const msg = await client(ctx).beta.messages.create({
    model: MODELS.meal,
    max_tokens: 8000,
    betas: [FALLBACK_BETA],
    fallbacks: "default",
    system: MEAL_SYSTEM,
    output_config: { effort: "medium", format: { type: "json_schema", schema: MEAL_SCHEMA } },
    messages: [{ role: "user", content }],
  });
  if (msg.stop_reason === "refusal") return { items: [], assumptions: "", error: "The AI wouldn't estimate that one." };
  let raw;
  try {
    raw = JSON.parse(textOf(msg));
  } catch {
    return { items: [], assumptions: "", error: "The estimate came back unreadable. Try again." };
  }
  return cleanMealEstimate(raw);
}

// ----- Chat -----------------------------------------------------------------------

const CHAT_SYSTEM = `You are the coach inside a personal peptide and health tracker the user built for themselves. You answer questions about their own logged data: weight trend, food, recovery and sleep, doses and side effects.

How to answer:
- Get numbers from the tools; never estimate or do arithmetic yourself. The snapshot's "today" is the current date.
- Keep answers short: two to five sentences, plain words, no tables.
- Say what the data shows and how sure it is (few days of data means less sure).
- You do not choose or suggest doses, dose changes, or new compounds. If asked, say the user's own ladder and their prescriber decide that, and offer to look at how the current dose is going.
- For symptoms that sound serious, tell them to contact their prescriber or urgent care.
- You are not a doctor and don't diagnose.`;

async function chat(ctx, { messages, snapshot } = {}) {
  const history = (messages ?? [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (history[0]?.role !== "user" || history.at(-1)?.role !== "user") return { reply: "Ask me something about your data." };

  // The snapshot rides at the front of the conversation, unchanged for the
  // whole chat, so earlier turns stay as they were sent.
  const convo = [
    { role: "user", content: `My data (JSON):\n${JSON.stringify(snapshot ?? {}).slice(0, 120000)}` },
    { role: "assistant", content: "Got it. What would you like to know?" },
    ...history,
  ];

  const api = client(ctx);
  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const msg = await api.beta.messages.create({
      model: MODELS.chat,
      max_tokens: 4000,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      system: CHAT_SYSTEM,
      output_config: { effort: "medium" },
      tools: COACH_TOOLS,
      messages: convo,
    });
    const refused = refusalReply(msg);
    if (refused) return { reply: refused };
    if (msg.stop_reason !== "tool_use") {
      const checked = checkReply(textOf(msg) || "I don't have an answer for that.", snapshot);
      return { reply: checked.text, ...(checked.ok ? {} : { replaced: true }) };
    }
    convo.push({ role: "assistant", content: msg.content });
    const results = msg.content
      .filter((b) => b.type === "tool_use")
      .map((b) => ({
        type: "tool_result",
        tool_use_id: b.id,
        content: JSON.stringify(runCoachTool(b.name, b.input, snapshot)),
      }));
    convo.push({ role: "user", content: results });
  }
  return { reply: "That took too many steps. Try a narrower question, like one metric over one month." };
}
