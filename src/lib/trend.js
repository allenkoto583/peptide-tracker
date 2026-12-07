// ---------------------------------------------------------------------------
// Trend weight, rate of change, and plateau checks. Pure functions.
// ---------------------------------------------------------------------------
//
// Scale weight jumps around by a few pounds a day (water, salt, food in
// transit). The trend is an exponential moving average, the Hacker's Diet
// method: each weigh-in moves the trend 10% of the way toward it. With gaps
// between weigh-ins the step grows, α = 1 − 0.9^days, so a week away counts
// like a week of daily entries.
//
// Rates are least-squares slopes through the trend, per week, and also as a
// percentage of body weight per week (the unit plateau thresholds use).

import { dayNumber, fromDayNumber } from "./dates.js";

const SMOOTHING = 0.1;

// Average several weigh-ins on one day into one point, oldest day first.
export function dailyWeights(entries) {
  const byDate = new Map();
  for (const e of entries ?? []) {
    const lb = Number(e?.lb);
    if (!e?.date || !Number.isFinite(lb) || lb <= 0) continue;
    const slot = byDate.get(e.date) ?? { sum: 0, n: 0 };
    slot.sum += lb;
    slot.n += 1;
    byDate.set(e.date, slot);
  }
  return [...byDate.entries()]
    .map(([date, { sum, n }]) => ({ date, day: dayNumber(date), lb: sum / n }))
    .sort((a, b) => a.day - b.day);
}

// [{ date, day, lb, trend }] — the trend seeded at the first weigh-in.
export function trendSeries(entries) {
  const days = dailyWeights(entries);
  let trend = null;
  let prevDay = null;
  return days.map((p) => {
    if (trend == null) {
      trend = p.lb;
    } else {
      const gap = Math.max(1, p.day - prevDay);
      const alpha = 1 - Math.pow(1 - SMOOTHING, gap);
      trend = trend + alpha * (p.lb - trend);
    }
    prevDay = p.day;
    return { ...p, trend };
  });
}

// Trend value on any day: the last trend point on or before it (the trend
// only moves when a weigh-in arrives). null before the first weigh-in.
export function trendOn(series, iso) {
  const day = dayNumber(iso);
  let found = null;
  for (const p of series) {
    if (p.day > day) break;
    found = p;
  }
  return found ? found.trend : null;
}

// Least-squares slope of y over x. null with fewer than 2 distinct x values.
export function slope(points) {
  const n = points.length;
  if (n < 2) return null;
  let sx = 0, sy = 0;
  for (const p of points) { sx += p.x; sy += p.y; }
  const mx = sx / n, my = sy / n;
  let num = 0, den = 0;
  for (const p of points) {
    num += (p.x - mx) * (p.y - my);
    den += (p.x - mx) ** 2;
  }
  return den === 0 ? null : num / den;
}

// Rate of change of the trend between two dates (inclusive).
// Returns null without at least 2 weigh-ins spanning 7+ days, because a
// shorter window is mostly water.
export function rateBetween(series, startISO, endISO, { minDays = 7 } = {}) {
  const a = dayNumber(startISO);
  const b = dayNumber(endISO);
  const pts = series.filter((p) => p.day >= a && p.day <= b);
  if (pts.length < 2) return null;
  const span = pts[pts.length - 1].day - pts[0].day;
  if (span < minDays) return null;
  const perDay = slope(pts.map((p) => ({ x: p.day, y: p.trend })));
  if (perDay == null) return null;
  const ref = pts[pts.length - 1].trend;
  const lbPerWeek = perDay * 7;
  return {
    lbPerWeek,
    pctPerWeek: ref ? (lbPerWeek / ref) * 100 : null,
    weighIns: pts.length,
    spanDays: span,
    from: pts[0].trend,
    to: pts[pts.length - 1].trend,
  };
}

// Rate over the last `days` days, ending at the newest weigh-in.
export function recentRate(series, days) {
  if (!series.length) return null;
  const last = series[series.length - 1];
  return rateBetween(series, fromDayNumber(last.day - days), last.date);
}

// Is the current dose step stalled, by the owner's own threshold?
//
//   threshold   % of body weight per week the owner counts as "still losing"
//   weeks       how long the window must be
//
// The window runs back from the newest weigh-in but never before the current
// dose step began, so a dose change resets the clock. Returns
//   { state: "plateau" | "losing" | "gaining" | "early" | "sparse", ... }
//   early   the current step (or the data) is younger than the window
//   sparse  fewer weigh-ins than one a week across the window
export function plateauCheck(series, { thresholdPct = 0.25, weeks = 3, stepStart = null } = {}) {
  if (series.length < 2) return { state: "sparse", weeks };
  const last = series[series.length - 1];
  const windowDays = Math.round(weeks * 7);
  const stepDay = stepStart ? dayNumber(stepStart) : -Infinity;
  const startDay = last.day - windowDays;

  if (stepDay > startDay) {
    return { state: "early", weeks, daysAtStep: last.day - stepDay };
  }
  const pts = series.filter((p) => p.day >= startDay);
  if (pts[0]?.day - startDay > 7 || pts.length < Math.max(2, Math.floor(weeks))) {
    // Weigh-ins don't reach back far enough or are too few to trust.
    const older = series.filter((p) => p.day < startDay).length;
    if (!older) return { state: "early", weeks, daysAtStep: last.day - series[0].day };
    return { state: "sparse", weeks };
  }
  const rate = rateBetween(series, fromDayNumber(startDay), last.date, { minDays: windowDays - 7 });
  if (!rate) return { state: "sparse", weeks };
  const loss = -rate.pctPerWeek; // positive = losing
  let state = "losing";
  if (loss < thresholdPct) state = rate.pctPerWeek > thresholdPct ? "gaining" : "plateau";
  return { state, weeks, thresholdPct, rate };
}
