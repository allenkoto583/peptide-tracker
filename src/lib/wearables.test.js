import { describe, expect, it } from "vitest";
import {
  bodyId,
  combinedWeights,
  cycleDate,
  importCsv,
  mergeBody,
  mergeDays,
  normalizeWhoop,
  normalizeWithings,
  offsetMinutes,
  parseCsv,
  parseLocalDateTime,
} from "./wearables.js";

const WITHINGS_BODY = {
  updatetime: 1765000000,
  timezone: "America/Chicago",
  measuregrps: [
    {
      grpid: 1,
      attrib: 0,
      date: 1764939600, // 2025-12-05 13:00 UTC = 07:00 Chicago
      category: 1,
      model: "Body Smart",
      measures: [
        { value: 95250, unit: -3, type: 1 }, // 95.25 kg
        { value: 2858, unit: -2, type: 8 }, // 28.58 kg fat
        { value: 6667, unit: -2, type: 5 }, // 66.67 kg lean
        { value: 300, unit: -1, type: 6 }, // 30.0 %
        { value: 31, unit: 0, type: 999 }, // unknown type, ignored
      ],
    },
    { grpid: 2, attrib: 1, date: 1764939700, category: 1, measures: [{ value: 60000, unit: -3, type: 1 }] },
    { grpid: 3, attrib: 0, date: 1764939800, category: 2, measures: [{ value: 90000, unit: -3, type: 1 }] },
    { grpid: 4, attrib: 2, date: 1765026000, category: 1, measures: [{ value: 9500, unit: -2, type: 1 }] },
  ],
};

describe("Withings", () => {
  it("decodes value × 10^unit, converts to pounds and keeps the local date", () => {
    const recs = normalizeWithings(WITHINGS_BODY);
    expect(recs).toHaveLength(2); // ambiguous (attrib 1) and goal (category 2) skipped
    const [a, b] = recs;
    expect(a.id).toBe(bodyId(1764939600000));
    expect(a.date).toBe("2025-12-05");
    expect(a.weightLb).toBeCloseTo(209.99, 1);
    expect(a.fatPct).toBe(30);
    expect(a.fatLb).toBeCloseTo(63.01, 1);
    expect(a.leanLb).toBeCloseTo(146.98, 1);
    expect(a.manual).toBe(false);
    expect(a.model).toBe("Body Smart");
    expect(b.manual).toBe(true);
    expect(b.fatPct).toBeUndefined();
  });

  it("derives fat % and lean mass when only fat mass is given", () => {
    const [r] = normalizeWithings({
      measuregrps: [{ attrib: 0, date: 1764939600, category: 1, measures: [{ value: 100, unit: 0, type: 1 }, { value: 25, unit: 0, type: 8 }] }],
    });
    expect(r.fatPct).toBe(25);
    expect(r.leanLb).toBeCloseTo(75 * 2.20462, 1);
  });
});

const WHOOP_DATA = {
  cycles: [
    {
      id: 93845,
      start: "2025-12-05T04:30:00.000Z", // 22:30 Dec 4 at −06:00 → day Dec 5
      end: "2025-12-06T04:10:00.000Z",
      timezone_offset: "-06:00",
      score_state: "SCORED",
      score: { strain: 12.345, kilojoule: 8368, average_heart_rate: 68, max_heart_rate: 160 },
    },
  ],
  sleeps: [
    {
      id: "ecfc6a15",
      cycle_id: 93845,
      start: "2025-12-05T04:40:00.000Z",
      end: "2025-12-05T12:40:00.000Z",
      timezone_offset: "-06:00",
      nap: false,
      score_state: "SCORED",
      score: {
        stage_summary: {
          total_in_bed_time_milli: 28800000,
          total_awake_time_milli: 2400000,
          total_light_sleep_time_milli: 13200000,
          total_slow_wave_sleep_time_milli: 6000000,
          total_rem_sleep_time_milli: 7200000,
        },
        sleep_needed: { baseline_milli: 27000000, need_from_sleep_debt_milli: 1800000, need_from_recent_strain_milli: 600000, need_from_recent_nap_milli: 0 },
        respiratory_rate: 15.234,
        sleep_performance_percentage: 92,
        sleep_consistency_percentage: 80,
        sleep_efficiency_percentage: 91.6667,
      },
    },
    { id: "nap1", nap: true, start: "2025-12-05T20:00:00Z", end: "2025-12-05T20:30:00Z", score_state: "SCORED", score: {} },
  ],
  recoveries: [
    {
      cycle_id: 93845,
      sleep_id: "ecfc6a15",
      created_at: "2025-12-05T12:45:00Z",
      score_state: "SCORED",
      score: { recovery_score: 64, resting_heart_rate: 58, hrv_rmssd_milli: 52.345, spo2_percentage: 96.4, skin_temp_celsius: 33.71 },
    },
    { cycle_id: 1, score_state: "PENDING_SCORE" },
  ],
};

describe("WHOOP", () => {
  it("parses time zone offsets", () => {
    expect(offsetMinutes("-05:00")).toBe(-300);
    expect(offsetMinutes("+0530")).toBe(330);
    expect(offsetMinutes("junk")).toBe(0);
  });

  it("names a cycle by the day you wake into", () => {
    expect(cycleDate(WHOOP_DATA.cycles[0])).toBe("2025-12-05");
    expect(cycleDate({ start: "2025-12-05T08:00:00Z", timezone_offset: "-06:00" })).toBe("2025-12-05"); // 2am start
  });

  it("turns cycles, sleeps and recoveries into one merged day", () => {
    const parts = normalizeWhoop(WHOOP_DATA);
    expect(parts.every((p) => p.date === "2025-12-05")).toBe(true);
    const { days } = mergeDays({}, parts);
    const d = days["2025-12-05"];
    expect(d.strain).toBe(12.3);
    expect(d.kcal).toBe(2000);
    expect(d.sleepMin).toBe(440);
    expect(d.sleepNeedMin).toBe(490);
    expect(d.recovery).toBe(64);
    expect(d.hrv).toBe(52.3);
    expect(d.rhr).toBe(58);
    expect(Object.keys(days)).toHaveLength(1); // nap and unscored recovery dropped
  });
});

describe("merging", () => {
  it("stores the same weigh-in once whether it came from a file or the API", () => {
    const api = normalizeWithings(WITHINGS_BODY);
    const fromFile = [{ ...api[0], fatPct: 29.9 }];
    const first = mergeBody([], fromFile);
    expect(first.added).toBe(1);
    const second = mergeBody(first.list, api);
    expect(second.list).toHaveLength(2);
    expect(second.added).toBe(1);
    expect(second.updated).toBe(1);
  });

  it("adds scale weigh-ins to the weight trend input", () => {
    const body = normalizeWithings(WITHINGS_BODY);
    const all = combinedWeights([{ id: "w1", date: "2025-12-01", lb: 212 }], body);
    expect(all).toHaveLength(3);
    expect(all[1].source).toBe("withings");
  });

  it("merges day fields instead of replacing the day", () => {
    const { days } = mergeDays({ "2025-12-05": { date: "2025-12-05", recovery: 50, hrv: 40 } }, [{ date: "2025-12-05", strain: 10 }]);
    expect(days["2025-12-05"]).toEqual({ date: "2025-12-05", recovery: 50, hrv: 40, strain: 10 });
  });
});

describe("CSV import", () => {
  it("parses quotes, doubled quotes, CRLF and a BOM", () => {
    const rows = parseCsv('﻿a,"b, c","say ""hi"""\r\n1,2,3\r\n\r\n');
    expect(rows).toEqual([["a", "b, c", 'say "hi"'], ["1", "2", "3"]]);
  });

  it("reads several date formats as local time", () => {
    expect(new Date(parseLocalDateTime("2024-01-15 07:32:10")).getHours()).toBe(7);
    const pm = new Date(parseLocalDateTime("1/15/2024 7:05 PM"));
    expect([pm.getMonth(), pm.getDate(), pm.getHours(), pm.getMinutes()]).toEqual([0, 15, 19, 5]);
    expect(Number.isNaN(parseLocalDateTime("yesterday"))).toBe(true);
  });

  it("imports a Withings weight.csv in pounds", () => {
    const csv = [
      'Date,"Weight (lb)","Fat mass (lb)","Bone mass (lb)","Muscle mass (lb)","Hydration (lb)",Comments',
      '"2025-12-05 07:00:00",210.0,63.0,7.9,139.5,101.2,',
      '"2025-12-04 07:02:00",211.2,,,,,',
      '"bad row",,,,,,',
    ].join("\n");
    const r = importCsv(csv);
    expect(r.kind).toBe("withings");
    expect(r.unit).toBe("lb");
    expect(r.unitKnown).toBe(true);
    expect(r.records).toHaveLength(2);
    expect(r.skipped).toBe(1);
    expect(r.records[0].weightLb).toBeCloseTo(210, 1);
    expect(r.records[0].fatPct).toBe(30);
    expect(r.records[0].date).toBe("2025-12-05");
  });

  it("imports kg and guesses the unit when the header has none", () => {
    const r = importCsv("Date,Weight\n2025-12-05 07:00,95.25\n");
    expect(r.unit).toBe("kg");
    expect(r.unitKnown).toBe(false);
    expect(r.records[0].weightLb).toBeCloseTo(209.99, 1);
    const forced = importCsv("Date,Weight\n2025-12-05 07:00,95.25\n", { unit: "lb" });
    expect(forced.records[0].weightLb).toBeCloseTo(95.25, 2);
  });

  it("imports a WHOOP physiological_cycles.csv", () => {
    const csv = [
      "Cycle start time,Cycle end time,Cycle timezone,Recovery score %,Resting heart rate (bpm),Heart rate variability (ms),Skin temp (celsius),Blood oxygen %,Day Strain,Energy burned (cal),Max HR (bpm),Average HR (bpm),Sleep onset,Wake onset,Sleep performance %,Respiratory rate (rpm),Asleep duration (min),In bed duration (min),Light sleep duration (min),Deep (SWS) duration (min),REM duration (min),Awake duration (min),Sleep need (min),Sleep debt (min),Sleep efficiency %,Sleep consistency %",
      "2025-12-04 22:30:00,2025-12-05 22:10:00,UTC-06:00,64,58,52,33.71,96.4,12.3,2000,160,68,2025-12-04 22:40:00,2025-12-05 06:40:00,92,15.2,440,480,220,100,120,40,490,30,91,80",
      "2025-12-05 22:10:00,,UTC-06:00,,,,,,4.1,900,120,60,,,,,,,,,,,,,,",
    ].join("\n");
    const r = importCsv(csv);
    expect(r.kind).toBe("whoop");
    expect(r.records).toHaveLength(2);
    const [a, b] = r.records;
    expect(a.date).toBe("2025-12-05");
    expect(a).toMatchObject({ recovery: 64, hrv: 52, rhr: 58, sleepMin: 440, deepMin: 100, strain: 12.3 });
    expect(b.date).toBe("2025-12-06"); // no sleep yet: cycle start + 12 h
    expect(b.recovery).toBeUndefined();
  });

  it("says plainly when a file isn't one it knows", () => {
    const r = importCsv("foo,bar\n1,2\n");
    expect(r.kind).toBeNull();
    expect(r.error).toMatch(/weight\.csv/);
  });
});

import { afterDoseComparison, rollingMean } from "./wearables.js";
import { addDays } from "./dates.js";

describe("day-after-dose comparison", () => {
  it("averages the day after each dose against the rest of the week", () => {
    const days = {};
    const doses = [];
    for (let w = 0; w < 5; w++) {
      const doseDay = addDays("2025-10-01", w * 7);
      doses.push(doseDay);
      for (let k = 0; k < 7; k++) {
        const date = addDays(doseDay, k);
        days[date] = { date, hrv: k === 1 ? 40 : 50 };
      }
    }
    const r = afterDoseComparison(days, "hrv", doses, { addDaysFn: addDays });
    expect(r.after).toBe(40);
    expect(r.other).toBe(50);
    expect(r.nAfter).toBe(5);
  });
  it("waits for enough doses", () => {
    expect(afterDoseComparison({}, "hrv", ["2025-10-01"], { addDaysFn: addDays })).toBeNull();
  });
  it("needs three readings in the window for a rolling mean", () => {
    const pts = [1, 2, 3, 4].map((d) => ({ day: d, y: d * 10 }));
    expect(rollingMean(pts)).toEqual([{ x: 3, y: 20 }, { x: 4, y: 25 }]);
  });
});
