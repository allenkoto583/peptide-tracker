// Morning push (Phase 5). The phone sends the next few mornings' notes
// (the same lines as the "This morning" card, plus what's due) whenever they
// change; at the time the owner picked, the schedule sends that morning's
// note as a notification. Nothing else from the phone's logs comes here.
//
//   GET  /api/push/key           → { publicKey, ready }               [key]
//   POST /api/push/subscribe     { subscription, time, tz }            [key]
//   POST /api/push/unsubscribe   { endpoint }                          [key]
//   POST /api/push/summary       { days: { date: { items, due } } }    [key]
//   POST /api/push/test          { endpoint } → sends this morning's note now
//
// Needs VAPID_PUBLIC_KEY (a var) and VAPID_PRIVATE_KEY (a secret); see
// worker/README.md. With an Anthropic key the lines are reworded by the same
// card call as the app's note, and kept only when the numbers match.

import { json } from "./index.js";
import { sendPush } from "./webpush.js";
import { card } from "./ai.js";
import { morningItems } from "../../src/lib/coach.js";
import { addDays } from "../../src/lib/dates.js";

const LATE_LIMIT = 180; // minutes: past this, skip the day rather than send a stale note
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function vapidFrom(env) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return null;
  return { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT || env.WORKER_URL };
}

function validTz(tz) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// The date and minute of the day where the phone is.
export function localNow(nowMs, tz) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: validTz(tz) ? tz : "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(nowMs));
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

const minutesOf = (time) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

// Keep only well-formed, short lines from the phone.
export function cleanSummary(raw) {
  const out = {};
  for (const [date, day] of Object.entries(raw ?? {}).slice(0, 7)) {
    if (!DATE_RE.test(date) || !day || typeof day !== "object") continue;
    const items = (Array.isArray(day.items) ? day.items : [])
      .filter((i) => typeof i?.text === "string" && i.text.trim())
      .slice(0, 8)
      .map((i) => ({ id: String(i.id ?? "").slice(0, 20), tone: String(i.tone ?? "info").slice(0, 10), text: i.text.trim().slice(0, 300) }));
    const due = (Array.isArray(day.due) ? day.due : [])
      .filter((d) => typeof d === "string" && d.trim())
      .slice(0, 10)
      .map((d) => d.trim().slice(0, 120));
    out[date] = { items, due };
  }
  return out;
}

// Last night's HRV against your normal, from the WHOOP days this Worker holds
// (the phone can't know tonight's numbers ahead of time).
async function hrvItem(ctx, date) {
  const ids = Array.from({ length: 32 }, (_, i) => addDays(date, -i));
  const recs = await ctx.store.getRecords("day", ids);
  if (!recs.size) return null;
  return morningItems({ today: date, wearable: Object.fromEntries(recs) }).find((i) => i.id === "hrv") ?? null;
}

// The notification for one morning, or null when there's nothing to say.
export async function morningMessage(ctx, date, summary, { useAi = true } = {}) {
  const items = [...(summary?.items ?? [])].filter((i) => i.id !== "hrv");
  const hrv = await hrvItem(ctx, date);
  if (hrv) {
    const at = items.findIndex((i) => i.id === "food" || i.id === "weigh");
    items.splice(at < 0 ? items.length : at, 0, hrv);
  }
  const due = summary?.due ?? [];
  if (!items.length && !due.length) return null;

  let note = items.map((i) => i.text).join(" ");
  if (useAi && items.length && ctx.env.ANTHROPIC_API_KEY) {
    const cap = Number(ctx.env.AI_DAILY_CAP) || 60;
    const day = new Date(ctx.now()).toISOString().slice(0, 10);
    try {
      if (await ctx.store.countAiCall(day, cap)) {
        const r = await card(ctx, { items });
        if (r?.text) note = r.text;
      }
    } catch {
      // The plain lines are the fallback.
    }
  }
  const dueLine = due.length ? `Due today: ${due.join("; ")}.` : "";
  const body = [dueLine, note].filter(Boolean).join("\n").slice(0, 1000);
  return { title: "This morning", body, tag: `morning-${date}`, url: "./" };
}

// Called by the schedule: send each phone its note once, at or after its time.
export async function sendMorning(ctx) {
  const vapid = vapidFrom(ctx.env);
  if (!vapid) return { sent: 0 };
  const subs = await ctx.store.listPushSubs();
  const cache = new Map();
  let sent = 0;
  for (const s of subs) {
    const { date, minutes } = localNow(ctx.now(), s.tz);
    const late = minutes - minutesOf(s.time);
    if (s.last_sent === date || late < 0) continue;
    await ctx.store.markPushSent(s.endpoint, date); // first, so an overlapping run can't send twice
    if (late > LATE_LIMIT) continue;
    if (!cache.has(date)) cache.set(date, await morningMessage(ctx, date, await ctx.store.getPushSummary(date)));
    const msg = cache.get(date);
    if (!msg) continue;
    try {
      const r = await sendPush(s.sub, msg, { vapid, fetch: ctx.fetch });
      if (r.gone) await ctx.store.deletePushSub(s.endpoint);
      if (r.ok) sent++;
    } catch {
      // One bad subscription shouldn't stop the others.
    }
  }
  return { sent };
}

export async function handlePush(ctx, route, req) {
  const vapid = vapidFrom(ctx.env);
  if (route === "key" && req.method === "GET") return json({ publicKey: vapid?.publicKey ?? null, ready: !!vapid });
  if (req.method !== "POST") return json({ error: "Not found" }, 404);
  if (!vapid) return json({ error: "Morning push isn't set up on the Worker yet (missing the VAPID keys)." }, 404);

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Send JSON." }, 400);
  }

  if (route === "subscribe") {
    const sub = body?.subscription;
    const endpoint = sub?.endpoint;
    if (typeof endpoint !== "string" || !/^https:\/\//.test(endpoint) || !sub?.keys?.p256dh || !sub?.keys?.auth) {
      return json({ error: "That isn't a push subscription." }, 400);
    }
    const time = TIME_RE.test(body?.time ?? "") ? body.time : "07:00";
    const tz = validTz(body?.tz) ? body.tz : "UTC";
    // Turning it on after today's time waits for tomorrow instead of sending at once.
    const { date, minutes } = localNow(ctx.now(), tz);
    const prev = await ctx.store.getPushSub(endpoint);
    const lastSent = prev?.last_sent === date || minutes >= minutesOf(time) ? date : (prev?.last_sent ?? null);
    await ctx.store.savePushSub(
      { endpoint, sub: { endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }, time, tz, last_sent: lastSent },
      ctx.now()
    );
    return json({ ok: true, time, tz });
  }

  if (route === "unsubscribe") {
    if (typeof body?.endpoint === "string") await ctx.store.deletePushSub(body.endpoint);
    return json({ ok: true });
  }

  if (route === "summary") {
    const days = cleanSummary(body?.days);
    await ctx.store.putPushSummaries(days, ctx.now());
    return json({ ok: true, days: Object.keys(days).length });
  }

  if (route === "test") {
    const s = typeof body?.endpoint === "string" ? await ctx.store.getPushSub(body.endpoint) : null;
    if (!s) return json({ error: "This phone isn't signed up for the morning push. Turn it on first." }, 404);
    const { date } = localNow(ctx.now(), s.tz);
    const msg = (await morningMessage(ctx, date, await ctx.store.getPushSummary(date))) ?? {
      title: "This morning",
      body: `Morning push is on. Your note arrives at ${s.time} on days there's something to say.`,
      tag: "morning-test",
      url: "./",
    };
    const r = await sendPush(s.sub, msg, { vapid, fetch: ctx.fetch });
    if (r.gone) {
      await ctx.store.deletePushSub(s.endpoint);
      return json({ error: "This phone's push sign-up has expired. Turn the morning push off and on again." }, 410);
    }
    if (!r.ok) return json({ error: `The push service answered ${r.status}.` }, 502);
    return json({ ok: true });
  }

  return json({ error: "Not found" }, 404);
}
