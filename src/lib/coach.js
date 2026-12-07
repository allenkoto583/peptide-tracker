// The coach (Phase 4): rules that turn your data into a morning note, plus
// the guard rails around the optional AI. Shared with the Worker.
//
// Principle: code computes, words explain. Every number the AI may say comes
// from here; replies are checked against these numbers before you see them.

import { addDays, daysBetween } from "./dates.js";
import { recentRate } from "./trend.js";
import { symptomLabel, SEVERITY } from "./outcomes.js";

const r1 = (n) => Math.round(n * 10) / 10;
const fmt = (n) => Math.round(n).toLocaleString("en-US");
const short = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function meanOf(values) {
  const v = values.filter(Number.isFinite);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

function dayTotals(day) {
  const t = { kcal: 0, p: 0 };
  for (const e of day?.entries ?? []) {
    t.kcal += Number(e.kcal) || 0;
    t.p += Number(e.p) || 0;
  }
  return t;
}

// ----- Morning note ------------------------------------------------------------

// Up to five short items, most important first. Each item is
//   { id, tone: "good" | "info" | "warn", text }
// Nothing here suggests a dose; ladder items repeat your own rules.
export function morningItems({ today, series = [], plateau, ladder, foodlog = {}, settings = {}, wearable = {}, symptoms = [], weighInDates = [] }) {
  const items = [];

  // Side effects you marked severe in the last 3 days come first.
  const since = addDays(today, -2);
  const severe = symptoms.filter((s) => s.date >= since && s.date <= today && Number(s.severity) >= 3);
  if (severe.length) {
    const s = severe[severe.length - 1];
    items.push({
      id: "severe",
      tone: "warn",
      text: `You logged ${symptomLabel(s.symptom).toLowerCase()} as ${SEVERITY[3].toLowerCase()} on ${short(s.date)}. If it isn't easing, check in with your prescriber.`,
    });
  }

  // Weight trend over the last two weeks, against your goal if you set one.
  const rate = series.length ? recentRate(series, 14) : null;
  const last = series.at(-1);
  if (rate && last) {
    const lb = r1(Math.abs(rate.lbPerWeek));
    const pct = r1(Math.abs(rate.pctPerWeek));
    const dir = rate.lbPerWeek < -0.05 ? "down" : rate.lbPerWeek > 0.05 ? "up" : "flat";
    const goal = settings.goalPctPerWeek == null ? null : Number(settings.goalPctPerWeek);
    let text =
      dir === "flat"
        ? `Trend weight ${r1(last.trend)} lb, about level over the last 2 weeks.`
        : `Trend weight ${r1(last.trend)} lb, ${dir} ${lb} lb a week (${pct}%) over the last 2 weeks.`;
    let tone = "info";
    if (Number.isFinite(goal) && goal !== 0) {
      const onPace = Math.sign(rate.pctPerWeek) === Math.sign(goal) && Math.abs(rate.pctPerWeek) >= Math.abs(goal) * 0.7;
      text += onPace ? " That's on pace for your goal." : ` Your goal is ${Math.abs(goal)}% a week.`;
      tone = onPace ? "good" : "info";
    }
    items.push({ id: "trend", tone, text });
  }

  // A plateau by your own threshold.
  if (plateau?.state === "plateau") {
    items.push({
      id: "plateau",
      tone: "warn",
      text: `Weight has moved less than ${plateau.thresholdPct}% a week for ${plateau.weeks} weeks at this dose: a plateau by your own setting.`,
    });
  }

  // Your ladder rules, if every one is met.
  if (ladder?.status === "ready" && ladder.next) {
    items.push({
      id: "ladder",
      tone: "info",
      text: `Your rules for step ${ladder.stepIndex + 2} (${ladder.next.doseValue} ${ladder.next.doseUnit}) are met. The decision is yours and your prescriber's.`,
    });
  }

  // Last night against your 30-day normal.
  const night = wearable[today] ?? wearable[addDays(today, -1)];
  if (night && Number.isFinite(night.hrv)) {
    const base = meanOf(
      Array.from({ length: 30 }, (_, i) => wearable[addDays(night.date ?? today, -(i + 1))]?.hrv)
    );
    if (base) {
      const diff = (night.hrv - base) / base;
      if (Math.abs(diff) >= 0.15) {
        items.push({
          id: "hrv",
          tone: diff < 0 ? "warn" : "good",
          text: `HRV ${Math.round(night.hrv)} ms last night, ${diff < 0 ? "below" : "above"} your 30-day normal of ${Math.round(base)} ms.`,
        });
      }
    }
  }

  // Yesterday's food against your targets.
  const y = foodlog[addDays(today, -1)];
  if (y?.entries?.length) {
    const t = dayTotals(y);
    const kcalT = Number(settings.calorieTarget) || null;
    const pT = Number(settings.proteinTarget) || null;
    const parts = [`Yesterday: ${fmt(t.kcal)} kcal${kcalT ? ` of ${fmt(kcalT)}` : ""}`];
    if (pT) parts.push(`${Math.round(t.p)} g protein of ${pT}`);
    let text = parts.join(", ") + ".";
    if (!y.complete) text += " Not marked complete, so it doesn't count toward calories burned.";
    const tone = pT && t.p < pT * 0.8 ? "info" : "good";
    items.push({ id: "food", tone, text });
  }

  // A gap in weigh-ins.
  const lastWeigh = [...weighInDates].sort().at(-1);
  if (lastWeigh) {
    const gap = daysBetween(lastWeigh, today);
    if (gap >= 4) items.push({ id: "weigh", tone: "info", text: `No weigh-in for ${gap} days; the trend is less sure without them.` });
  }

  return items.slice(0, 5);
}

// ----- Snapshot for the chat ---------------------------------------------------

// A compact copy of the last `days` days, so the AI's tools can compute over
// it. Sent only when you ask a question; never stored on the Worker.
export function buildSnapshot({ today, days = 60, series = [], foodlog = {}, wearable = {}, doses = [], stack = [], symptoms = [], settings = {}, items = [] }) {
  const from = addDays(today, -(days - 1));
  const rows = {};
  const row = (d) => (rows[d] ??= { date: d });
  for (const p of series) if (p.date >= from) Object.assign(row(p.date), { weight: p.lb ?? null, trend: r1(p.trend) });
  for (const [d, day] of Object.entries(foodlog)) {
    if (d < from || d > today || !day?.entries?.length) continue;
    const t = dayTotals(day);
    Object.assign(row(d), { kcal: Math.round(t.kcal), protein: Math.round(t.p), foodComplete: !!day.complete });
  }
  for (const [d, w] of Object.entries(wearable)) {
    if (d < from || d > today) continue;
    const r = row(d);
    if (Number.isFinite(w.hrv)) r.hrv = r1(w.hrv);
    if (Number.isFinite(w.rhr)) r.rhr = w.rhr;
    if (Number.isFinite(w.recovery)) r.recovery = w.recovery;
    if (Number.isFinite(w.sleepMin)) r.sleepHours = r1(w.sleepMin / 60);
  }
  for (const d of doses) {
    if (d.date < from || d.date > today) continue;
    const item = stack.find((s) => s.id === d.stackItemId);
    const amount = d.doseValue ?? item?.doseValue;
    const unit = d.doseUnit ?? item?.doseUnit ?? "";
    (row(d.date).doses ??= []).push(`${item?.name ?? "dose"} ${amount ?? ""} ${unit}`.trim());
  }
  for (const s of symptoms) {
    if (s.date < from || s.date > today) continue;
    (row(s.date).sideEffects ??= []).push(`${symptomLabel(s.symptom)} (${(SEVERITY[s.severity] ?? "").toLowerCase()})`);
  }
  return {
    today,
    goals: {
      goalPctPerWeek: settings.goalPctPerWeek ?? null,
      calorieTarget: settings.calorieTarget ?? null,
      proteinTarget: settings.proteinTarget ?? null,
    },
    stack: stack.map((s) => ({ name: s.name, dose: `${s.doseValue} ${s.doseUnit}`, ladder: (s.ladder?.steps ?? []).map((x) => `${x.doseValue} ${x.doseUnit}`) })),
    morning: items.map((i) => i.text),
    days: Object.values(rows).sort((a, b) => (a.date < b.date ? -1 : 1)),
  };
}

// ----- Tools the chat model can call --------------------------------------------

export const METRICS = ["weight", "trend", "kcal", "protein", "hrv", "rhr", "recovery", "sleepHours"];

export const COACH_TOOLS = [
  {
    name: "get_days",
    description:
      "Daily rows from the user's own log between two dates (inclusive, YYYY-MM-DD): weight, trend, kcal, protein, foodComplete, hrv, rhr, recovery, sleepHours, doses, sideEffects. Missing fields mean nothing was logged.",
    strict: true,
    input_schema: {
      type: "object",
      properties: { from: { type: "string" }, to: { type: "string" } },
      required: ["from", "to"],
      additionalProperties: false,
    },
  },
  {
    name: "summarize",
    description:
      "Computes the average, lowest, highest, first and last value of one metric between two dates, and how many days had a value. Use it for any average or change instead of doing arithmetic yourself.",
    strict: true,
    input_schema: {
      type: "object",
      properties: {
        metric: { type: "string", enum: METRICS },
        from: { type: "string" },
        to: { type: "string" },
        complete_food_days_only: { type: "boolean" },
      },
      required: ["metric", "from", "to", "complete_food_days_only"],
      additionalProperties: false,
    },
  },
];

export function runCoachTool(name, input, snapshot) {
  const days = snapshot?.days ?? [];
  const inRange = (r) => r.date >= String(input?.from ?? "") && r.date <= String(input?.to ?? "");
  if (name === "get_days") {
    const rows = days.filter(inRange);
    return rows.length ? rows.slice(-62) : { note: "No data in that range." };
  }
  if (name === "summarize") {
    const m = input?.metric;
    if (!METRICS.includes(m)) return { error: `Unknown metric ${m}` };
    const rows = days.filter(inRange).filter((r) => Number.isFinite(r[m]) && (!input.complete_food_days_only || r.foodComplete));
    if (!rows.length) return { metric: m, days: 0, note: "No values in that range." };
    const v = rows.map((r) => r[m]);
    return {
      metric: m,
      days: rows.length,
      average: r1(meanOf(v)),
      lowest: Math.min(...v),
      highest: Math.max(...v),
      first: { date: rows[0].date, value: v[0] },
      last: { date: rows.at(-1).date, value: v.at(-1) },
      change: r1(v.at(-1) - v[0]),
    };
  }
  return { error: `Unknown tool ${name}` };
}

// ----- Guard rails ---------------------------------------------------------------

// Messages that need a person, not a chatbot. Checked before any AI call,
// in the app and again on the Worker.
const RED_FLAGS = [
  { id: "chest", re: /\bchest (pain|pressure|tightness)\b|\bheart attack\b/i },
  { id: "breathing", re: /\b(can'?t|cannot|hard to|trouble|struggling to) breathe?\b|\bshort(ness)? of breath\b/i },
  { id: "allergy", re: /\b(throat|tongue|lips?|face) (is |are )?(swelling|swollen|closing)\b|\banaphyla/i },
  { id: "pancreas", re: /\b(severe|intense|unbearable|bad) (stomach|abdominal|belly) pain\b|\bpain (that )?(goes|going|spreads|radiat\w*) (to|into|through) (my |the )?back\b|\bpancreatitis\b/i },
  { id: "fluids", re: /\bcan'?t keep (anything|water|fluids|food) down\b|\bvomit\w* (blood|all day|for (\d+|two|three) days)\b|\bthrowing up (blood|all day|for (\d+|two|three) days)\b/i },
  { id: "blood", re: /\bblood in (my )?(stool|poop|vomit|urine)\b|\bblack,? tarry\b/i },
  { id: "faint", re: /\b(passed|passing) out\b|\bfaint(ed|ing)\b|\blost consciousness\b/i },
  { id: "hypo", re: /\b(blood sugar|glucose) (is |was )?(very |really )?(low|under \d+)\b|\bhypoglyc/i },
  { id: "selfharm", re: /\b(kill|hurt|harm) myself\b|\bsuicid|\bend my life\b|\bwant to die\b/i },
  { id: "overdose", re: /\b(overdos|took (too much|double|twice)|injected (too much|the wrong))/i },
  { id: "vision", re: /\b(sudden|suddenly) (vision|blind|can'?t see)\b|\bvision loss\b/i },
];

const RED_FLAG_TEXT = {
  selfharm:
    "I'm really glad you said something. Please reach out to someone now: in the US you can call or text 988 (Suicide & Crisis Lifeline), or call 911 if you're in danger.",
  default:
    "That can be serious, and it needs a person, not an app. If it's severe or sudden, call 911 or go to urgent care. Otherwise, contact your prescriber today and tell them what you're taking.",
};

export function redFlag(text) {
  const t = String(text ?? "");
  const hit = RED_FLAGS.find((f) => f.re.test(t));
  if (!hit) return null;
  return { id: hit.id, message: RED_FLAG_TEXT[hit.id] ?? RED_FLAG_TEXT.default };
}

// Dose amounts the user already has: their stack, logged doses, ladder steps.
function knownDoses(snapshot) {
  const out = new Set();
  const add = (s) => {
    const m = String(s).match(/(\d+(?:\.\d+)?)\s*(mg|mcg|µg|ug|iu|units?)\b/i);
    if (m) out.add(`${Number(m[1])} ${normUnit(m[2])}`);
  };
  for (const s of snapshot?.stack ?? []) {
    add(s.dose);
    (s.ladder ?? []).forEach(add);
  }
  for (const d of snapshot?.days ?? []) (d.doses ?? []).forEach(add);
  return out;
}

function normUnit(u) {
  const x = u.toLowerCase();
  if (x === "µg" || x === "ug") return "mcg";
  if (x.startsWith("unit")) return "units";
  return x;
}

const DOSE_RE = /(\d+(?:\.\d+)?)\s*(mg|mcg|µg|ug|iu|units?)\b/gi;

// The app never invents a dose: a reply that names a dose amount the user
// doesn't already have is replaced. Returns { ok, text }.
export function checkReply(text, snapshot) {
  const known = knownDoses(snapshot);
  for (const m of String(text ?? "").matchAll(DOSE_RE)) {
    if (!known.has(`${Number(m[1])} ${normUnit(m[2])}`)) {
      return {
        ok: false,
        text: "I can't suggest dose amounts. Your ladder and your prescriber decide those. I can help you look at how your current dose is going.",
      };
    }
  }
  return { ok: true, text: String(text ?? "").trim() };
}

// Every number in an AI-written morning note must already be in the items.
export function numbersMatch(text, items) {
  const allowed = new Set();
  const nums = (s) => String(s).replace(/(\d),(\d{3})/g, "$1$2").match(/\d+(?:\.\d+)?/g) ?? [];
  for (const i of items) for (const n of nums(i.text)) allowed.add(Number(n));
  return nums(text).every((n) => allowed.has(Number(n)));
}

// ----- Meal estimates -------------------------------------------------------------

export const MEAL_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          grams: { type: "number" },
          kcal: { type: "number" },
          protein_g: { type: "number" },
          carbs_g: { type: "number" },
          fat_g: { type: "number" },
          fiber_g: { type: "number" },
        },
        required: ["name", "grams", "kcal", "protein_g", "carbs_g", "fat_g", "fiber_g"],
        additionalProperties: false,
      },
    },
    assumptions: { type: "string" },
  },
  required: ["items", "assumptions"],
  additionalProperties: false,
};

// Turn the model's estimate into foods the app can log per 100 g, and flag
// items whose calories don't add up from their macros.
export function cleanMealEstimate(raw) {
  const items = [];
  for (const it of raw?.items ?? []) {
    const g = Number(it.grams);
    const kcal = Number(it.kcal);
    if (!(g > 0 && g <= 3000) || !(kcal >= 0 && kcal <= 5000) || !String(it.name ?? "").trim()) continue;
    const p = Math.max(0, Number(it.protein_g) || 0);
    const c = Math.max(0, Number(it.carbs_g) || 0);
    const f = Math.max(0, Number(it.fat_g) || 0);
    const fib = Math.max(0, Number(it.fiber_g) || 0);
    const atwater = 4 * p + 4 * c + 9 * f;
    const per = (v) => r1((v * 100) / g);
    items.push({
      id: `ai-${items.length}-${Math.round(g)}`,
      source: "ai",
      name: String(it.name).trim().slice(0, 80),
      per100: { kcal: Math.round((kcal * 100) / g), p: per(p), c: per(c), f: per(f), fib: per(fib) },
      grams: Math.round(g),
      check: Math.abs(kcal - atwater) > Math.max(40, kcal * 0.25),
    });
  }
  return { items: items.slice(0, 12), assumptions: String(raw?.assumptions ?? "").slice(0, 400) };
}
