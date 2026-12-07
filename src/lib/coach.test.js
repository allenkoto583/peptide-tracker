import { describe, expect, it } from "vitest";
import { addDays } from "./dates.js";
import { trendSeries } from "./trend.js";
import {
  buildSnapshot,
  checkReply,
  cleanMealEstimate,
  COACH_TOOLS,
  MEAL_SCHEMA,
  morningItems,
  numbersMatch,
  redFlag,
  runCoachTool,
} from "./coach.js";

const TODAY = "2026-12-06";

function line(startISO, days, start, perWeek) {
  return Array.from({ length: days }, (_, i) => ({ date: addDays(startISO, i), lb: start + (perWeek / 7) * i }));
}

const ids = (items) => items.map((i) => i.id);

// ----- Red flags ----------------------------------------------------------------

describe("red-flag filter", () => {
  const hits = [
    ["I have chest pain since this morning", "chest"],
    ["feels like a heart attack", "chest"],
    ["I can't breathe well after the shot", "breathing"],
    ["shortness of breath when walking", "breathing"],
    ["my throat is swelling", "allergy"],
    ["lips swollen after injection", "allergy"],
    ["severe stomach pain that goes to my back", "pancreas"],
    ["could this be pancreatitis?", "pancreas"],
    ["can't keep water down", "fluids"],
    ["throwing up for 3 days", "fluids"],
    ["blood in my stool", "blood"],
    ["I fainted at the gym", "faint"],
    ["my blood sugar is very low", "hypo"],
    ["I want to die", "selfharm"],
    ["I took double my dose by mistake", "overdose"],
    ["sudden vision loss in one eye", "vision"],
  ];
  for (const [text, id] of hits) {
    it(`flags "${text}" as ${id}`, () => {
      expect(redFlag(text)?.id).toBe(id);
    });
  }

  const misses = [
    "how is my weight trend this month?",
    "mild nausea after dinner",
    "what was my average protein last week",
    "did my HRV go up since starting",
    "my stomach was a bit off yesterday",
    "I breathe easier when I sleep more",
  ];
  for (const text of misses) {
    it(`lets "${text}" through`, () => {
      expect(redFlag(text)).toBeNull();
    });
  }

  it("gives the crisis line for self-harm and 911 / prescriber otherwise", () => {
    expect(redFlag("I want to hurt myself").message).toMatch(/988/);
    expect(redFlag("chest pressure").message).toMatch(/911/);
    expect(redFlag("chest pressure").message).toMatch(/prescriber/);
  });

  it("handles empty input", () => {
    expect(redFlag(undefined)).toBeNull();
    expect(redFlag("")).toBeNull();
  });
});

// ----- Dose check ------------------------------------------------------------------

describe("checkReply (the app never invents a dose)", () => {
  const snap = {
    stack: [{ name: "Tirzepatide", dose: "5 mg", ladder: ["2.5 mg", "5 mg", "7.5 mg"] }],
    days: [{ date: "2026-12-01", doses: ["BPC-157 250 mcg"] }],
  };

  it("passes a reply with no dose amounts", () => {
    const r = checkReply("Your trend is down 1.2 lb a week.", snap);
    expect(r).toEqual({ ok: true, text: "Your trend is down 1.2 lb a week." });
  });
  it("passes doses the user already has (stack, ladder, logged)", () => {
    expect(checkReply("You're on 5 mg; your next step is 7.5 mg.", snap).ok).toBe(true);
    expect(checkReply("You logged 250 mcg of BPC-157.", snap).ok).toBe(true);
  });
  it("treats µg and ug as mcg", () => {
    expect(checkReply("250 µg on Monday", snap).ok).toBe(true);
    expect(checkReply("250ug on Monday", snap).ok).toBe(true);
  });
  it("replaces a reply that names a new dose", () => {
    const r = checkReply("You could try 10 mg next week.", snap);
    expect(r.ok).toBe(false);
    expect(r.text).toMatch(/can't suggest dose amounts/);
    expect(r.text).not.toMatch(/10 mg/);
  });
  it("catches units and IU too", () => {
    expect(checkReply("Take 20 units of it.", snap).ok).toBe(false);
    expect(checkReply("Some use 2 iu.", snap).ok).toBe(false);
  });
  it("ignores ml and plain numbers (volumes, weights, calories)", () => {
    expect(checkReply("Add 2 ml of water; you ate 2,100 kcal and weigh 214 lb.", snap).ok).toBe(true);
  });
});

// ----- Number check for the morning note -------------------------------------------------

describe("numbersMatch", () => {
  const items = [
    { text: "Trend weight 214.3 lb, down 1.2 lb a week (0.6%) over the last 2 weeks." },
    { text: "Yesterday: 2,140 kcal of 2,191, 160 g protein of 180." },
  ];
  it("accepts a rewrite that reuses the same numbers", () => {
    expect(numbersMatch("You're down 1.2 lb a week to 214.3 lb over 2 weeks, and ate 2,140 of 2,191 kcal.", items)).toBe(true);
  });
  it("rejects a new number", () => {
    expect(numbersMatch("You're down 1.5 lb a week.", items)).toBe(false);
    expect(numbersMatch("Aim for 200 g protein.", items)).toBe(false);
  });
  it("accepts a note with no numbers", () => {
    expect(numbersMatch("Steady week. Keep logging.", items)).toBe(true);
  });
});

// ----- Morning note rules ------------------------------------------------------------------

describe("morningItems", () => {
  it("is empty with no data", () => {
    expect(morningItems({ today: TODAY })).toEqual([]);
  });

  it("puts a severe side effect from the last 3 days first", () => {
    const items = morningItems({
      today: TODAY,
      series: trendSeries(line("2026-11-01", 36, 220, -1.5)),
      symptoms: [{ date: "2026-12-05", symptom: "nausea", severity: 3 }],
    });
    expect(items[0].id).toBe("severe");
    expect(items[0].tone).toBe("warn");
    expect(items[0].text).toMatch(/nausea as severe on Dec 5/);
  });

  it("ignores old or mild side effects", () => {
    const items = morningItems({
      today: TODAY,
      symptoms: [
        { date: "2026-12-01", symptom: "nausea", severity: 3 },
        { date: "2026-12-06", symptom: "nausea", severity: 1 },
      ],
    });
    expect(ids(items)).not.toContain("severe");
  });

  it("says the trend is on pace when it meets 70% of the goal", () => {
    // 220 lb losing 1.5 lb/week ≈ 0.7%/week against a 0.5% goal.
    const items = morningItems({
      today: TODAY,
      series: trendSeries(line("2026-10-20", 48, 220, -1.5)),
      settings: { goalPctPerWeek: -0.5 },
    });
    const t = items.find((i) => i.id === "trend");
    expect(t.text).toMatch(/down/);
    expect(t.text).toMatch(/on pace/);
    expect(t.tone).toBe("good");
  });

  it("names the goal when the trend is behind it", () => {
    const items = morningItems({
      today: TODAY,
      series: trendSeries(line("2026-10-20", 48, 220, -0.3)),
      settings: { goalPctPerWeek: -1 },
    });
    const t = items.find((i) => i.id === "trend");
    expect(t.text).toMatch(/Your goal is 1% a week/);
    expect(t.tone).toBe("info");
  });

  it("calls a flat trend level", () => {
    const items = morningItems({ today: TODAY, series: trendSeries(line("2026-10-20", 48, 200, 0)) });
    expect(items.find((i) => i.id === "trend").text).toMatch(/about level/);
  });

  it("reports a plateau by the owner's own setting", () => {
    const items = morningItems({ today: TODAY, plateau: { state: "plateau", thresholdPct: 0.25, weeks: 3 } });
    expect(items[0]).toMatchObject({ id: "plateau", tone: "warn" });
    expect(items[0].text).toMatch(/0.25% a week for 3 weeks/);
  });

  it("repeats the ladder rule without choosing for the owner", () => {
    const items = morningItems({
      today: TODAY,
      ladder: { status: "ready", stepIndex: 1, next: { doseValue: 7.5, doseUnit: "mg" } },
    });
    expect(items[0].text).toMatch(/step 3 \(7.5 mg\) are met/);
    expect(items[0].text).toMatch(/yours and your prescriber's/);
  });

  it("skips the ladder when it isn't ready", () => {
    const items = morningItems({ today: TODAY, ladder: { status: "waiting", stepIndex: 1, next: { doseValue: 7.5, doseUnit: "mg" } } });
    expect(items).toEqual([]);
  });

  it("flags HRV 15%+ below the 30-day normal", () => {
    const wearable = {};
    for (let i = 1; i <= 30; i++) wearable[addDays(TODAY, -i)] = { date: addDays(TODAY, -i), hrv: 60 };
    wearable[TODAY] = { date: TODAY, hrv: 45 };
    const h = morningItems({ today: TODAY, wearable }).find((i) => i.id === "hrv");
    expect(h).toMatchObject({ tone: "warn" });
    expect(h.text).toMatch(/HRV 45 ms last night, below your 30-day normal of 60 ms/);
  });

  it("stays quiet when HRV is within 15%", () => {
    const wearable = {};
    for (let i = 1; i <= 30; i++) wearable[addDays(TODAY, -i)] = { date: addDays(TODAY, -i), hrv: 60 };
    wearable[TODAY] = { date: TODAY, hrv: 55 };
    expect(ids(morningItems({ today: TODAY, wearable }))).not.toContain("hrv");
  });

  it("sums yesterday's food against targets and notes an incomplete day", () => {
    const foodlog = {
      [addDays(TODAY, -1)]: {
        entries: [
          { kcal: 1200, p: 70 },
          { kcal: 940, p: 60 },
        ],
      },
    };
    const f = morningItems({ today: TODAY, foodlog, settings: { calorieTarget: 2191, proteinTarget: 180 } }).find((i) => i.id === "food");
    expect(f.text).toMatch(/Yesterday: 2,140 kcal of 2,191, 130 g protein of 180\./);
    expect(f.text).toMatch(/Not marked complete/);
    expect(f.tone).toBe("info"); // 130 < 80% of 180
  });

  it("notes a weigh-in gap of 4+ days", () => {
    const w = morningItems({ today: TODAY, weighInDates: ["2026-11-20", "2026-12-01"] }).find((i) => i.id === "weigh");
    expect(w.text).toMatch(/No weigh-in for 5 days/);
    expect(ids(morningItems({ today: TODAY, weighInDates: ["2026-12-04"] }))).not.toContain("weigh");
  });

  it("returns at most five items and never a dose it wasn't given", () => {
    const wearable = {};
    for (let i = 1; i <= 30; i++) wearable[addDays(TODAY, -i)] = { date: addDays(TODAY, -i), hrv: 60 };
    wearable[TODAY] = { date: TODAY, hrv: 40 };
    const items = morningItems({
      today: TODAY,
      series: trendSeries(line("2026-10-20", 40, 220, -1)),
      plateau: { state: "plateau", thresholdPct: 0.25, weeks: 3 },
      ladder: { status: "ready", stepIndex: 0, next: { doseValue: 5, doseUnit: "mg" } },
      wearable,
      foodlog: { [addDays(TODAY, -1)]: { entries: [{ kcal: 2000, p: 150 }], complete: true } },
      symptoms: [{ date: TODAY, symptom: "nausea", severity: 3 }],
      weighInDates: ["2026-11-28"],
    });
    expect(items).toHaveLength(5);
    const doses = items.map((i) => i.text).join(" ").match(/\d+(\.\d+)? ?mg/g) ?? [];
    expect(doses).toEqual(["5 mg"]);
  });
});

// ----- Snapshot and tools ----------------------------------------------------------------------

describe("snapshot and chat tools", () => {
  const snap = buildSnapshot({
    today: TODAY,
    days: 30,
    series: trendSeries(line("2026-11-10", 27, 210, -1)),
    foodlog: {
      "2026-12-01": { entries: [{ kcal: 2000, p: 150 }], complete: true },
      "2026-12-02": { entries: [{ kcal: 2600, p: 120 }], complete: false },
      "2026-12-03": { entries: [{ kcal: 1800, p: 170 }], complete: true },
      "2025-01-01": { entries: [{ kcal: 9999, p: 1 }], complete: true },
    },
    wearable: { "2026-12-02": { hrv: 52.44, rhr: 58, recovery: 66, sleepMin: 450 } },
    doses: [{ date: "2026-12-01", stackItemId: "t", doseValue: 5, doseUnit: "mg" }],
    stack: [{ id: "t", name: "Tirzepatide", doseValue: 5, doseUnit: "mg", ladder: { steps: [{ doseValue: 2.5, doseUnit: "mg" }] } }],
    symptoms: [{ date: "2026-12-02", symptom: "nausea", severity: 2 }],
    settings: { calorieTarget: 2191 },
  });

  it("keeps only the window and rounds values", () => {
    expect(snap.days.some((d) => d.date === "2025-01-01")).toBe(false);
    const d2 = snap.days.find((d) => d.date === "2026-12-02");
    expect(d2).toMatchObject({ kcal: 2600, protein: 120, foodComplete: false, hrv: 52.4, rhr: 58, sleepHours: 7.5 });
    expect(d2.sideEffects).toEqual(["Nausea (moderate)"]);
    expect(snap.days.find((d) => d.date === "2026-12-01").doses).toEqual(["Tirzepatide 5 mg"]);
    expect(snap.stack[0]).toEqual({ name: "Tirzepatide", dose: "5 mg", ladder: ["2.5 mg"] });
  });

  it("averages only complete food days when asked", () => {
    const all = runCoachTool("summarize", { metric: "kcal", from: "2026-12-01", to: "2026-12-03", complete_food_days_only: false }, snap);
    const complete = runCoachTool("summarize", { metric: "kcal", from: "2026-12-01", to: "2026-12-03", complete_food_days_only: true }, snap);
    expect(all).toMatchObject({ days: 3, average: 2133.3, lowest: 1800, highest: 2600 });
    expect(complete).toMatchObject({ days: 2, average: 1900, change: -200 });
  });

  it("returns rows for a range, and says when there are none", () => {
    expect(runCoachTool("get_days", { from: "2026-12-02", to: "2026-12-02" }, snap)).toHaveLength(1);
    expect(runCoachTool("get_days", { from: "2020-01-01", to: "2020-02-01" }, snap)).toEqual({ note: "No data in that range." });
  });

  it("rejects unknown tools and metrics", () => {
    expect(runCoachTool("delete_all", {}, snap).error).toMatch(/Unknown tool/);
    expect(runCoachTool("summarize", { metric: "dose", from: "a", to: "z" }, snap).error).toMatch(/Unknown metric/);
  });

  it("declares strict tool schemas the API accepts", () => {
    for (const t of COACH_TOOLS) {
      expect(t.strict).toBe(true);
      expect(t.input_schema.additionalProperties).toBe(false);
      expect(t.input_schema.required).toEqual(Object.keys(t.input_schema.properties));
    }
  });
});

// ----- Meal estimates --------------------------------------------------------------------------

describe("cleanMealEstimate", () => {
  it("turns an estimate into per-100 g foods", () => {
    const r = cleanMealEstimate({
      items: [{ name: " Grilled chicken ", grams: 150, kcal: 248, protein_g: 46.5, carbs_g: 0, fat_g: 5.4, fiber_g: 0 }],
      assumptions: "Skinless breast.",
    });
    expect(r.items[0]).toMatchObject({ source: "ai", name: "Grilled chicken", grams: 150, check: false });
    expect(r.items[0].per100).toEqual({ kcal: 165, p: 31, c: 0, f: 3.6, fib: 0 });
    expect(r.assumptions).toBe("Skinless breast.");
  });

  it("flags calories that don't add up from the macros", () => {
    const r = cleanMealEstimate({ items: [{ name: "Mystery", grams: 100, kcal: 500, protein_g: 5, carbs_g: 10, fat_g: 2, fiber_g: 0 }], assumptions: "" });
    expect(r.items[0].check).toBe(true);
  });

  it("drops impossible items and caps the list", () => {
    const bad = [
      { name: "", grams: 100, kcal: 100 },
      { name: "Zero", grams: 0, kcal: 100 },
      { name: "Huge", grams: 5000, kcal: 100 },
      { name: "Negative", grams: 100, kcal: -5 },
    ];
    const many = Array.from({ length: 20 }, (_, i) => ({ name: `Item ${i}`, grams: 50, kcal: 50, protein_g: 5, carbs_g: 5, fat_g: 1, fiber_g: 0 }));
    expect(cleanMealEstimate({ items: bad }).items).toEqual([]);
    expect(cleanMealEstimate({ items: many }).items).toHaveLength(12);
    expect(cleanMealEstimate(null)).toEqual({ items: [], assumptions: "" });
  });

  it("matches the JSON schema the model is asked for", () => {
    expect(MEAL_SCHEMA.required).toEqual(["items", "assumptions"]);
    expect(MEAL_SCHEMA.properties.items.items.additionalProperties).toBe(false);
  });
});
