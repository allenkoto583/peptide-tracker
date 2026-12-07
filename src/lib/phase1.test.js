import { describe, expect, it } from "vitest";
import { addDays, daysBetween, dayNumber, fromDayNumber } from "./dates.js";
import { dailyWeights, plateauCheck, rateBetween, recentRate, trendOn, trendSeries } from "./trend.js";
import {
  currentPhase,
  evaluateLadder,
  phasesAfterDoseChange,
  resolvedPhases,
  sameDose,
  seedPhase,
} from "./protocol.js";
import {
  absorptionRate,
  intervalHours,
  levelAt,
  levelCurve,
  pkModel,
  singleDose,
  steadyStatePeak,
} from "./pk.js";

// A steady loss of `perWeek` lb from `start` lb, weighed daily for `days`.
function line(startISO, days, start, perWeek, every = 1) {
  const out = [];
  for (let i = 0; i < days; i += every) {
    out.push({ date: addDays(startISO, i), lb: start + (perWeek / 7) * i });
  }
  return out;
}

describe("dates", () => {
  it("adds days across month and DST boundaries", () => {
    expect(addDays("2026-10-31", 1)).toBe("2026-11-01");
    expect(addDays("2026-03-07", 2)).toBe("2026-03-09");
    expect(daysBetween("2026-11-01", "2026-11-08")).toBe(7);
    expect(fromDayNumber(dayNumber("2026-12-06"))).toBe("2026-12-06");
  });
});

describe("trend weight", () => {
  it("averages several weigh-ins on one day and drops bad values", () => {
    const d = dailyWeights([
      { date: "2026-11-02", lb: 200 },
      { date: "2026-11-01", lb: 201 },
      { date: "2026-11-01", lb: 203 },
      { date: "2026-11-03", lb: "x" },
      { date: "2026-11-03", lb: -4 },
    ]);
    expect(d.map((p) => p.lb)).toEqual([202, 200]);
  });

  it("moves 10% toward each daily weigh-in", () => {
    const s = trendSeries([
      { date: "2026-11-01", lb: 200 },
      { date: "2026-11-02", lb: 190 },
    ]);
    expect(s[0].trend).toBe(200);
    expect(s[1].trend).toBeCloseTo(199, 6);
  });

  it("takes a bigger step after a gap (α = 1 − 0.9^days)", () => {
    const s = trendSeries([
      { date: "2026-11-01", lb: 200 },
      { date: "2026-11-08", lb: 190 },
    ]);
    expect(s[1].trend).toBeCloseTo(200 - 10 * (1 - 0.9 ** 7), 6);
  });

  it("trendOn returns the last value on or before a date", () => {
    const s = trendSeries([
      { date: "2026-11-01", lb: 200 },
      { date: "2026-11-05", lb: 200 },
    ]);
    expect(trendOn(s, "2026-10-31")).toBeNull();
    expect(trendOn(s, "2026-11-03")).toBe(200);
  });

  it("recovers a steady rate once the trend settles", () => {
    const s = trendSeries(line("2026-09-01", 90, 230, -2));
    const r = recentRate(s, 28);
    expect(r.lbPerWeek).toBeCloseTo(-2, 1);
    expect(r.pctPerWeek).toBeLessThan(0);
  });

  it("refuses a rate over less than a week", () => {
    const s = trendSeries(line("2026-11-01", 5, 200, -2));
    expect(rateBetween(s, "2026-11-01", "2026-11-05")).toBeNull();
  });
});

describe("plateau check", () => {
  it("flags a flat trend after the window", () => {
    const s = trendSeries(line("2026-09-01", 70, 210, 0));
    expect(plateauCheck(s, { thresholdPct: 0.25, weeks: 3 }).state).toBe("plateau");
  });

  it("reports losing when the trend falls faster than the threshold", () => {
    const s = trendSeries(line("2026-09-01", 90, 230, -2));
    const p = plateauCheck(s, { thresholdPct: 0.25, weeks: 3 });
    expect(p.state).toBe("losing");
  });

  it("waits when the current dose step is younger than the window", () => {
    const s = trendSeries(line("2026-09-01", 70, 210, 0));
    const last = s.at(-1).date;
    const p = plateauCheck(s, { weeks: 3, stepStart: addDays(last, -10) });
    expect(p.state).toBe("early");
  });

  it("says sparse with too few weigh-ins", () => {
    const s = trendSeries([
      { date: "2026-09-01", lb: 210 },
      { date: "2026-10-20", lb: 209 },
      { date: "2026-11-10", lb: 209 },
    ]);
    expect(plateauCheck(s, { weeks: 3 }).state).toBe("sparse");
  });

  it("calls a real gain 'gaining'", () => {
    const s = trendSeries(line("2026-09-01", 90, 200, 2));
    expect(plateauCheck(s, { thresholdPct: 0.25, weeks: 3 }).state).toBe("gaining");
  });
});

describe("protocol phases", () => {
  const item = { id: "a", doseValue: 2, doseUnit: "mg", cycleStart: "2026-10-01" };

  it("compares doses across units", () => {
    expect(sameDose({ doseValue: 1, doseUnit: "mg" }, { doseValue: 1000, doseUnit: "mcg" })).toBe(true);
    expect(sameDose({ doseValue: 1, doseUnit: "mg" }, { doseValue: 2, doseUnit: "mg" })).toBe(false);
  });

  it("seeds from the earlier of cycle start and first logged dose", () => {
    const p = seedPhase(item, [{ stackItemId: "a", date: "2026-09-20" }], "2026-12-06");
    expect(p.start).toBe("2026-09-20");
    expect(p.doseValue).toBe(2);
  });

  it("fills effective ends from the next phase", () => {
    const phases = [
      { id: "2", start: "2026-11-01", doseValue: 4, doseUnit: "mg" },
      { id: "1", start: "2026-10-01", doseValue: 2, doseUnit: "mg" },
    ];
    const r = resolvedPhases({ phases }, "2026-12-06");
    expect(r[0].effectiveEnd).toBe("2026-10-31");
    expect(r[1].effectiveEnd).toBe("2026-12-06");
    expect(r[1].open).toBe(true);
    expect(currentPhase({ phases }, "2026-11-15").id).toBe("2");
  });

  it("closes the open phase and opens a new one on a dose change", () => {
    const next = phasesAfterDoseChange(item, [], { doseValue: 4, doseUnit: "mg" }, "2026-12-06");
    expect(next).toHaveLength(2);
    expect(next[0]).toMatchObject({ start: "2026-10-01", end: "2026-12-05", doseValue: 2 });
    expect(next[1]).toMatchObject({ start: "2026-12-06", end: null, doseValue: 4 });
    // Same-day correction edits instead of stacking phases.
    const again = phasesAfterDoseChange({ ...item, doseValue: 4, phases: next }, [], { doseValue: 5, doseUnit: "mg" }, "2026-12-06");
    expect(again).toHaveLength(2);
    expect(again[1].doseValue).toBe(5);
  });

  it("leaves phases alone when the dose didn't change", () => {
    const phases = [{ id: "1", start: "2026-10-01", doseValue: 2, doseUnit: "mg" }];
    expect(phasesAfterDoseChange({ ...item, phases }, [], { doseValue: 2000, doseUnit: "mcg" }, "2026-12-06")).toBe(phases);
  });
});

describe("dose ladder", () => {
  const ladder = {
    steps: [
      { doseValue: 1, doseUnit: "mg" },
      { doseValue: 2, doseUnit: "mg" },
      { doseValue: 4, doseUnit: "mg" },
    ],
    minWeeks: 4,
    noSevereDays: 7,
    onlyIfPlateau: false,
  };
  const base = {
    id: "a",
    doseValue: 2,
    doseUnit: "mg",
    ladder,
    phases: [{ id: "p", start: "2026-11-01", doseValue: 2, doseUnit: "mg" }],
  };

  it("is ready when every rule is met, and names only the owner's next step", () => {
    const r = evaluateLadder({ item: base, symptoms: [], today: "2026-12-06" });
    expect(r.status).toBe("ready");
    expect(r.next).toEqual({ doseValue: 4, doseUnit: "mg" });
  });

  it("waits until the weeks are up", () => {
    const r = evaluateLadder({ item: base, symptoms: [], today: "2026-11-20" });
    expect(r.status).toBe("waiting");
    expect(r.checks.find((c) => c.id === "weeks").met).toBe(false);
  });

  it("blocks on a recent severe side effect", () => {
    const r = evaluateLadder({
      item: base,
      symptoms: [{ date: "2026-12-04", severity: 3, symptom: "nausea" }],
      today: "2026-12-06",
    });
    expect(r.status).toBe("waiting");
  });

  it("can require a plateau", () => {
    const item = { ...base, ladder: { ...ladder, onlyIfPlateau: true } };
    expect(evaluateLadder({ item, symptoms: [], plateau: { state: "losing", rate: { pctPerWeek: -1 } }, today: "2026-12-06" }).status).toBe("waiting");
    expect(evaluateLadder({ item, symptoms: [], plateau: { state: "plateau", rate: { pctPerWeek: -0.1 } }, today: "2026-12-06" }).status).toBe("ready");
  });

  it("reports the top step and doses that aren't on the ladder", () => {
    expect(evaluateLadder({ item: { ...base, doseValue: 4 }, today: "2026-12-06" }).status).toBe("top");
    expect(evaluateLadder({ item: { ...base, doseValue: 3 }, today: "2026-12-06" }).status).toBe("off-ladder");
    expect(evaluateLadder({ item: { ...base, ladder: null }, today: "2026-12-06" }).status).toBe("no-ladder");
  });
});

describe("level model", () => {
  const pk = { halfLifeH: 144, tmaxH: 24 };

  it("solves kA so a single dose peaks at Tmax", () => {
    const m = pkModel(pk);
    let best = 0, bestH = 0;
    for (let h = 0; h <= 200; h += 0.5) {
      const c = singleDose(1, h, m.ka, m.ke);
      if (c > best) { best = c; bestH = h; }
    }
    expect(bestH).toBeCloseTo(24, 0);
    expect(absorptionRate(144, 1000)).toBeCloseTo(Math.log(2) / 144, 9);
  });

  it("halves each half-life once absorption is done", () => {
    const m = pkModel(pk);
    const a = levelAt(m, [{ t: 0, mg: 1 }], 400 * 3600000);
    const b = levelAt(m, [{ t: 0, mg: 1 }], 544 * 3600000);
    expect(b / a).toBeCloseTo(0.5, 2);
  });

  it("accumulates weekly doses with a 6-day half-life to about 1.8×", () => {
    const m = pkModel(pk);
    const ss = steadyStatePeak(m, 1, 168);
    let firstPeak = 0;
    for (let h = 0; h < 168; h++) firstPeak = Math.max(firstPeak, singleDose(1, h, m.ka, m.ke));
    expect(ss / firstPeak).toBeGreaterThan(1.6);
    expect(ss / firstPeak).toBeLessThan(2.0);
  });

  it("reads intervals from schedules", () => {
    expect(intervalHours({ type: "daily" })).toBe(24);
    expect(intervalHours({ type: "weeklyDays", days: [1] })).toBe(168);
    expect(intervalHours({ type: "timesPerWeek", count: 2 })).toBe(84);
  });

  it("builds a curve as % of steady state, falling back to the current dose for old logs", () => {
    const item = { id: "a", doseValue: 2, doseUnit: "mg", schedule: { type: "weeklyDays", days: [1] } };
    const doses = [
      { stackItemId: "a", date: "2026-11-02", at: "2026-11-02T08:00:00Z" },
      { stackItemId: "a", date: "2026-11-09", at: "2026-11-09T08:00:00Z", doseValue: 2, doseUnit: "mg" },
    ];
    const from = Date.parse("2026-11-01T00:00:00Z");
    const c = levelCurve({ pk, item, doses, fromMs: from, toMs: from + 20 * 86400000 });
    expect(c.logged[0].assumed).toBe(true);
    expect(c.logged[1].assumed).toBe(false);
    const max = Math.max(...c.points.map((p) => p.pct));
    expect(max).toBeGreaterThan(50);
    expect(max).toBeLessThan(100);
  });
});

import { dosesForModel } from "./pk.js";
import { runMigrations, SCHEMA_VERSION } from "./migrations.js";

describe("old dose logs", () => {
  it("take their amount from the dose history, else the current dose", () => {
    const item = {
      id: "a",
      doseValue: 4,
      doseUnit: "mg",
      phases: [
        { id: "1", start: "2026-09-07", doseValue: 2, doseUnit: "mg" },
        { id: "2", start: "2026-10-05", doseValue: 4, doseUnit: "mg" },
      ],
    };
    const out = dosesForModel(
      [
        { stackItemId: "a", date: "2026-09-14", at: "2026-09-14T08:00:00Z" },
        { stackItemId: "a", date: "2026-10-12", at: "2026-10-12T08:00:00Z" },
        { stackItemId: "a", date: "2026-08-01", at: "2026-08-01T08:00:00Z" },
        { stackItemId: "a", date: "2026-10-19", at: "2026-10-19T08:00:00Z", doseValue: 3000, doseUnit: "mcg" },
      ],
      item
    );
    const byDate = Object.fromEntries(out.map((d) => [new Date(d.t).toISOString().slice(0, 10), d]));
    expect(byDate["2026-09-14"]).toMatchObject({ mg: 2, assumed: false });
    expect(byDate["2026-10-12"]).toMatchObject({ mg: 4, assumed: false });
    expect(byDate["2026-08-01"]).toMatchObject({ mg: 4, assumed: true });
    expect(byDate["2026-10-19"]).toMatchObject({ mg: 3, assumed: false });
  });
});

describe("migrations", () => {
  function memoryStorage(init = {}) {
    const m = new Map(Object.entries(init));
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
  }

  it("seeds a dose history and records the version, once", () => {
    const st = memoryStorage({
      "peptide:stack": JSON.stringify([{ id: "a", doseValue: 2, doseUnit: "mg", cycleStart: "2026-10-01" }]),
      "peptide:doses": JSON.stringify([{ stackItemId: "a", date: "2026-09-20" }]),
    });
    expect(runMigrations(st)).toEqual({ from: 1, to: SCHEMA_VERSION });
    const stack = JSON.parse(st.getItem("peptide:stack"));
    expect(stack[0].phases).toHaveLength(1);
    expect(stack[0].phases[0]).toMatchObject({ start: "2026-09-20", doseValue: 2 });
    // Running again changes nothing.
    const before = st.getItem("peptide:stack");
    expect(runMigrations(st).from).toBe(SCHEMA_VERSION);
    expect(st.getItem("peptide:stack")).toBe(before);
  });

  it("leaves items that already have history alone", () => {
    const phases = [{ id: "x", start: "2026-01-01", doseValue: 1, doseUnit: "mg" }];
    const st = memoryStorage({ "peptide:stack": JSON.stringify([{ id: "a", doseValue: 2, doseUnit: "mg", phases }]) });
    runMigrations(st);
    expect(JSON.parse(st.getItem("peptide:stack"))[0].phases).toEqual(phases);
  });
});
