// ---------------------------------------------------------------------------
// Protocol phases (dose history) and the owner's dose ladder. Pure functions.
// ---------------------------------------------------------------------------
//
// A phase is one stretch at one dose, entered by the owner:
//   { id, start: "yyyy-mm-dd", end: "yyyy-mm-dd" | null,
//     doseValue, doseUnit, frequency, note }
// `end` may be blank; the phase then runs until the next one starts (or today).
//
// The ladder is the owner's own titration plan, stored on the stack item:
//   { steps: [{ doseValue, doseUnit }], minWeeks, noSevereDays, onlyIfPlateau }
// The app only checks those rules against logged data. It never proposes a
// dose that isn't written on the ladder, and never changes the dose itself.

import { toMg } from "./doseCalc.js";
import { addDays, daysBetween } from "./dates.js";

export function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function sameDose(a, b) {
  if (!a || !b) return false;
  const x = toMg(Number(a.doseValue), a.doseUnit);
  const y = toMg(Number(b.doseValue), b.doseUnit);
  return Number.isFinite(x) && Math.abs(x - y) < 1e-9;
}

// Phases oldest first, each with an effective end date filled in.
export function resolvedPhases(item, today) {
  const list = [...(item?.phases ?? [])]
    .filter((p) => p?.start)
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  return list.map((p, i) => {
    const next = list[i + 1];
    let end = p.end || (next ? addDays(next.start, -1) : today);
    if (next && end >= next.start) end = addDays(next.start, -1);
    if (end < p.start) end = p.start;
    const open = !p.end && !next;
    return { ...p, effectiveEnd: end, open, days: daysBetween(p.start, end) + 1 };
  });
}

// The phase covering `today`, or the latest one if none does.
export function currentPhase(item, today) {
  const list = resolvedPhases(item, today);
  if (!list.length) return null;
  const hit = [...list].reverse().find((p) => p.start <= today && p.effectiveEnd >= today);
  return hit ?? null;
}

// First phase for an item with no history: the current dose, from the
// earlier of the cycle start and the first logged dose.
export function seedPhase(item, doses, today) {
  const logged = (doses ?? [])
    .filter((d) => d.stackItemId === item.id && d.date)
    .map((d) => d.date)
    .sort();
  const candidates = [item.cycleStart, logged[0]].filter((d) => d && d <= today);
  const start = candidates.sort()[0] ?? today;
  return {
    id: newId("phase"),
    start,
    end: null,
    doseValue: Number(item.doseValue),
    doseUnit: item.doseUnit,
    frequency: null,
    note: null,
    auto: true,
  };
}

// The owner just changed the dose on a stack item: close the open phase
// yesterday and open a new one today. With no history yet, the old dose
// gets a phase first so the change is visible.
export function phasesAfterDoseChange(item, doses, newDose, today) {
  if (sameDose(item, newDose)) return item.phases ?? [];
  let phases = [...(item.phases ?? [])];
  if (!phases.length) phases = [seedPhase(item, doses, today)];
  const latest = resolvedPhases({ phases }, today).at(-1);
  if (latest && latest.start === today) {
    // Changed twice in one day: just correct today's phase.
    return phases.map((p) =>
      p.id === latest.id ? { ...p, doseValue: Number(newDose.doseValue), doseUnit: newDose.doseUnit } : p
    );
  }
  phases = phases.map((p) => (latest && p.id === latest.id && !p.end ? { ...p, end: addDays(today, -1) } : p));
  phases.push({
    id: newId("phase"),
    start: today,
    end: null,
    doseValue: Number(newDose.doseValue),
    doseUnit: newDose.doseUnit,
    frequency: null,
    note: null,
    auto: true,
  });
  return phases;
}

// ----- Ladder ---------------------------------------------------------------

export const SEVERE = 3;

// Check the owner's rules. Returns:
//   { status: "no-ladder" | "off-ladder" | "top" | "ready" | "waiting",
//     stepIndex, step, next, weeksAtStep, checks: [{ id, label, met, detail }] }
export function evaluateLadder({ item, symptoms, plateau, today }) {
  const ladder = item?.ladder;
  const steps = (ladder?.steps ?? []).filter((s) => Number(s?.doseValue) > 0);
  if (!steps.length) return { status: "no-ladder", checks: [] };

  const current = { doseValue: item.doseValue, doseUnit: item.doseUnit };
  const stepIndex = steps.findIndex((s) => sameDose(s, current));
  if (stepIndex === -1) return { status: "off-ladder", checks: [], steps };

  const step = steps[stepIndex];
  const next = steps[stepIndex + 1] ?? null;
  if (!next) return { status: "top", stepIndex, step, steps, checks: [] };

  const phase = currentPhase(item, today);
  const atStepSince = phase && sameDose(phase, current) ? phase.start : null;
  const daysAtStep = atStepSince ? daysBetween(atStepSince, today) + 1 : null;
  const weeksAtStep = daysAtStep != null ? daysAtStep / 7 : null;

  const checks = [];
  const minWeeks = Number(ladder.minWeeks) || 0;
  if (minWeeks > 0) {
    checks.push({
      id: "weeks",
      label: `${minWeeks} week${minWeeks === 1 ? "" : "s"} at this step`,
      met: weeksAtStep != null && weeksAtStep >= minWeeks,
      detail:
        weeksAtStep == null
          ? "Add a dose history entry for this step to count weeks"
          : weeksDaysText(daysAtStep),
    });
  }

  const noSevereDays = Number(ladder.noSevereDays) || 0;
  if (noSevereDays > 0) {
    const since = addDays(today, -(noSevereDays - 1));
    const severe = (symptoms ?? []).filter((s) => s.date >= since && s.date <= today && Number(s.severity) >= SEVERE);
    checks.push({
      id: "severe",
      label: `No severe side effects in ${noSevereDays} days`,
      met: severe.length === 0,
      detail: severe.length ? `${severe.length} severe logged since ${since}` : "None logged",
    });
  }

  if (ladder.onlyIfPlateau) {
    checks.push({
      id: "plateau",
      label: "Weight loss under your plateau threshold",
      met: plateau?.state === "plateau" || plateau?.state === "gaining",
      detail: plateauDetail(plateau),
    });
  }

  const ready = checks.length > 0 && checks.every((c) => c.met);
  return { status: ready ? "ready" : "waiting", stepIndex, step, next, steps, weeksAtStep, daysAtStep, checks };
}

function weeksDaysText(days) {
  const w = Math.floor(days / 7);
  const d = days % 7;
  const parts = [];
  if (w) parts.push(`${w} week${w === 1 ? "" : "s"}`);
  if (d || !w) parts.push(`${d} day${d === 1 ? "" : "s"}`);
  return `${parts.join(", ")} so far`;
}

function plateauDetail(p) {
  if (!p) return "No weight data";
  if (p.state === "early") return "Not enough time at this dose yet";
  if (p.state === "sparse") return "Not enough weigh-ins yet";
  const pct = Math.abs(p.rate.pctPerWeek).toFixed(2);
  const dir = p.rate.pctPerWeek <= 0 ? "losing" : "gaining";
  return `Trend ${dir} ${pct}% a week (threshold ${p.thresholdPct}%)`;
}
