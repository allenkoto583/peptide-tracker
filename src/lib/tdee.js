// ---------------------------------------------------------------------------
// Adaptive energy expenditure (TDEE) from what you ate and how your trend
// weight moved. Pure arithmetic, the MacroFactor-style method:
// ---------------------------------------------------------------------------
//
//   TDEE ≈ average daily intake − (change in trend weight × energy per lb) / days
//
// Energy per pound of body-weight change: ρ ≈ 7,760 kcal/kg ≈ 3,520 kcal/lb
// (a mix of fat and lean tissue). Only days marked complete count as intake,
// because a half-logged day looks like eating less, which would make the
// estimate too low.
//
// Confidence is low when the window has gaps, few weigh-ins, or a dose change
// (a GLP-1 dose change shifts water and gut contents for a while, which moves
// the scale without any change in energy balance).

import { addDays, daysBetween } from "./dates.js";
import { trendOn } from "./trend.js";

export const KCAL_PER_LB = 3520;

export function adaptiveTdee({
  foodlog,
  series,
  today,
  windowDays = 21,
  minDays = 14,
  doseChangeDates = [],
}) {
  // The window ends yesterday: today is still being logged.
  const end = addDays(today, -1);
  const start = addDays(end, -(windowDays - 1));
  const complete = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const day = foodlog?.[d];
    if (day?.complete) complete.push({ date: d, kcal: (day.entries ?? []).reduce((s, e) => s + (Number(e.kcal) || 0), 0) });
  }
  const reasons = [];
  if (complete.length < minDays) {
    return {
      tdee: null,
      completeDays: complete.length,
      needDays: minDays,
      windowDays,
      reasons: [`Needs ${minDays} complete days in the last ${windowDays}; you have ${complete.length}.`],
    };
  }

  const first = complete[0].date;
  const last = complete.at(-1).date;
  const tStart = trendOn(series, first);
  const tEnd = trendOn(series, last);
  const span = daysBetween(first, last);
  const weighIns = (series ?? []).filter((p) => p.date >= first && p.date <= last).length;
  if (tStart == null || tEnd == null || span < 7 || weighIns < 4) {
    return {
      tdee: null,
      completeDays: complete.length,
      needDays: minDays,
      windowDays,
      reasons: ["Needs weigh-ins across the same weeks (at least 4)."],
    };
  }

  const intake = complete.reduce((s, d) => s + d.kcal, 0) / complete.length;
  const changeLb = tEnd - tStart;
  const tdee = intake - (changeLb * KCAL_PER_LB) / span;

  if (complete.length < Math.round(windowDays * 0.85)) reasons.push("Some days in the window aren't marked complete.");
  if (weighIns < Math.round(span / 3)) reasons.push("Few weigh-ins in the window.");
  const recentDose = doseChangeDates.find((d) => d > addDays(start, -14) && d <= end);
  if (recentDose) reasons.push(`Your dose changed on ${recentDose}; the scale takes a couple of weeks to settle after a change.`);

  return {
    tdee: Math.round(tdee),
    intake: Math.round(intake),
    changeLb,
    span,
    completeDays: complete.length,
    windowDays,
    weighIns,
    from: first,
    to: last,
    confidence: reasons.length ? "low" : "ok",
    reasons,
  };
}

// Daily intake that would match a goal rate (% of body weight a week; a
// negative number is loss), given the current estimate.
export function intakeForGoal(tdee, trendLb, goalPctPerWeek) {
  if (!tdee || !trendLb || !Number.isFinite(goalPctPerWeek)) return null;
  const lbPerWeek = (goalPctPerWeek / 100) * trendLb;
  return Math.round(tdee + (lbPerWeek * KCAL_PER_LB) / 7);
}
