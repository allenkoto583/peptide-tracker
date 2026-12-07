// Shared vocabulary for the outcome logs (weight, check-ins, side effects).
//
// Stored shapes:
//   peptide:weights   [{ id, date, at, lb, note?, source: "manual" }]
//   peptide:checkins  { "yyyy-mm-dd": { energy, mood, sleep, appetite, note?, at } }
//   peptide:symptoms  [{ id, date, at, symptom, severity: 1|2|3, note? }]

import { daysBetween } from "./dates.js";

export const SYMPTOMS = [
  { id: "nausea", label: "Nausea" },
  { id: "vomiting", label: "Vomiting" },
  { id: "reflux", label: "Heartburn" },
  { id: "constipation", label: "Constipation" },
  { id: "diarrhea", label: "Diarrhea" },
  { id: "fatigue", label: "Fatigue" },
  { id: "headache", label: "Headache" },
  { id: "dizziness", label: "Dizziness" },
  { id: "site_reaction", label: "Site reaction" },
  { id: "low_appetite", label: "No appetite" },
  { id: "poor_sleep", label: "Poor sleep" },
  { id: "heart_rate", label: "Racing heart" },
];

export const SEVERITY = { 1: "Mild", 2: "Moderate", 3: "Severe" };

export function symptomLabel(id) {
  return SYMPTOMS.find((s) => s.id === id)?.label ?? id;
}

// Each check-in question is 1–5. `low` and `high` name the ends so the
// scale reads without a legend. Appetite is neutral: 3 is normal.
export const CHECKIN_FIELDS = [
  { id: "energy", label: "Energy", low: "Drained", high: "Great" },
  { id: "mood", label: "Mood", low: "Low", high: "Great" },
  { id: "sleep", label: "Sleep", low: "Poor", high: "Great" },
  { id: "appetite", label: "Appetite", low: "None", high: "Hungry" },
];

export const WEIGHT_MIN_LB = 50;
export const WEIGHT_MAX_LB = 800;

// Most recent logged dose at or before `atMs`, with its stack item name and
// how many days after it `date` falls. Used for "day 2 after Retatrutide".
export function doseContext(doses, stack, date, atMs = Infinity) {
  let best = null;
  for (const d of doses ?? []) {
    const t = d.at ? Date.parse(d.at) : Date.parse(`${d.date}T08:00:00`);
    if (!Number.isFinite(t) || t > atMs || d.date > date) continue;
    if (!best || t > best.t) best = { ...d, t };
  }
  if (!best) return null;
  const item = (stack ?? []).find((s) => s.id === best.stackItemId);
  return { dose: best, name: item?.name ?? "a dose", dayAfter: daysBetween(best.date, date) };
}

export function dayAfterText(ctx) {
  if (!ctx) return null;
  if (ctx.dayAfter === 0) return `Same day as ${ctx.name}`;
  return `Day ${ctx.dayAfter} after ${ctx.name}`;
}
