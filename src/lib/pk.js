// ---------------------------------------------------------------------------
// Estimated drug level: a one-compartment model with first-order absorption
// and elimination, each logged dose's curve added on top of the others.
// ---------------------------------------------------------------------------
//
//   c(t) = D · kA/(kA − kE) · (e^(−kE·t) − e^(−kA·t))
//
// kE comes from the half-life; kA is solved from the time to peak (Tmax) by
// bisection. Bioavailability and volume scale every dose equally, so they
// cancel out once the curve is shown as a percentage of the steady-state peak
// at the current dose. This is a model estimate, never a blood level.

import { toMg } from "./doseCalc.js";
import { resolvedPhases } from "./protocol.js";

const LN2 = Math.log(2);

// Time to peak for a given kA, kE (hours).
function tmaxFor(ka, ke) {
  if (Math.abs(ka - ke) < 1e-9) return 1 / ke;
  return Math.log(ka / ke) / (ka - ke);
}

// Solve kA (> kE) so the single-dose curve peaks at `tmaxH`.
export function absorptionRate(halfLifeH, tmaxH) {
  const ke = LN2 / halfLifeH;
  // tmax falls as kA rises; at kA → kE it is 1/kE (its largest value).
  if (tmaxH >= 1 / ke) return ke;
  let lo = ke * (1 + 1e-9);
  let hi = ke * 2;
  while (tmaxFor(hi, ke) > tmaxH) hi *= 2;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (tmaxFor(mid, ke) > tmaxH) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// Concentration (arbitrary units) `hours` after a dose of `mg`.
export function singleDose(mg, hours, ka, ke) {
  if (hours <= 0) return 0;
  if (Math.abs(ka - ke) < 1e-12) return mg * ke * hours * Math.exp(-ke * hours);
  return (mg * ka) / (ka - ke) * (Math.exp(-ke * hours) - Math.exp(-ka * hours));
}

export function pkModel(pk) {
  if (!pk?.halfLifeH) return null;
  const tmax = pk.tmaxH ?? pk.assumedTmaxH;
  if (!tmax) return null;
  const ke = LN2 / pk.halfLifeH;
  return { ke, ka: absorptionRate(pk.halfLifeH, tmax), halfLifeH: pk.halfLifeH, tmaxH: tmax };
}

// Level at time `t` (ms) from doses [{ t (ms), mg }].
export function levelAt(model, doses, t) {
  let c = 0;
  for (const d of doses) {
    const h = (t - d.t) / 3600000;
    if (h > 0) c += singleDose(d.mg, h, model.ka, model.ke);
  }
  return c;
}

// Peak level once the same dose has repeated every `intervalH` for long
// enough to settle (about ten half-lives).
export function steadyStatePeak(model, mg, intervalH) {
  if (!mg || !intervalH) return null;
  const n = Math.ceil((model.halfLifeH * 10) / intervalH) + 2;
  const doses = Array.from({ length: n }, (_, i) => ({ t: i * intervalH * 3600000, mg }));
  const start = (n - 1) * intervalH;
  let peak = 0;
  const steps = 96;
  for (let i = 0; i <= steps; i++) {
    const h = start + (intervalH * i) / steps;
    peak = Math.max(peak, levelAt(model, doses, h * 3600000));
  }
  return peak;
}

// Hours between doses implied by a stack item's schedule.
export function intervalHours(schedule) {
  switch (schedule?.type) {
    case "everyOtherDay":
      return 48;
    case "weeklyDays": {
      const n = schedule.days?.length || 0;
      return n ? 168 / n : null;
    }
    case "timesPerWeek":
      return 168 / Math.max(1, Math.min(7, schedule.count || 1));
    case "daily":
    default:
      return 24;
  }
}

// Logged doses for one stack item → [{ t, mg, assumed }]. Logs from before
// amounts were stored take the dose from the owner's dose history for that
// date; with no history covering it, the current dose, flagged as assumed.
export function dosesForModel(doses, item) {
  const phases = resolvedPhases(item, "9999-12-31");
  return (doses ?? [])
    .filter((d) => d.stackItemId === item.id)
    .map((d) => {
      const t = d.at ? Date.parse(d.at) : Date.parse(`${d.date}T08:00:00`);
      if (d.doseValue != null && d.doseUnit) {
        return { t, mg: toMg(Number(d.doseValue), d.doseUnit), assumed: false };
      }
      const phase = phases.find((p) => p.start <= d.date && p.effectiveEnd >= d.date);
      if (phase) return { t, mg: toMg(Number(phase.doseValue), phase.doseUnit), assumed: false, fromHistory: true };
      return { t, mg: toMg(Number(item.doseValue), item.doseUnit), assumed: true };
    })
    .filter((d) => Number.isFinite(d.t) && d.mg > 0)
    .sort((a, b) => a.t - b.t);
}

// The curve for the chart: points every `stepH` hours from `fromMs` to
// `toMs`, as % of the steady-state peak at the current dose and schedule.
export function levelCurve({ pk, item, doses, fromMs, toMs, stepH = 4 }) {
  const model = pkModel(pk);
  if (!model) return null;
  const logged = dosesForModel(doses, item);
  if (!logged.length) return { model, points: [], ref: null, logged };
  const ref = steadyStatePeak(model, toMg(Number(item.doseValue), item.doseUnit), intervalHours(item.schedule));
  if (!ref) return { model, points: [], ref: null, logged };
  const points = [];
  for (let t = fromMs; t <= toMs; t += stepH * 3600000) {
    points.push({ t, pct: (levelAt(model, logged, t) / ref) * 100 });
  }
  return { model, points, ref, logged };
}

export function levelNow(pk, item, doses, now = Date.now()) {
  const model = pkModel(pk);
  if (!model) return null;
  const logged = dosesForModel(doses, item);
  const ref = steadyStatePeak(model, toMg(Number(item.doseValue), item.doseUnit), intervalHours(item.schedule));
  if (!logged.length || !ref) return null;
  return (levelAt(model, logged, now) / ref) * 100;
}
