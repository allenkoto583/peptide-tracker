import { describe, expect, it } from "vitest";
import {
  amountText,
  foodForEntry,
  foodFromOff,
  foodsFromFdc,
  genericFoods,
  macrosFor,
  makeEntry,
  makeRecipe,
  quickFood,
  searchFoods,
  totals,
  unitsFor,
} from "./nutrition.js";
import { adaptiveTdee, intakeForGoal, KCAL_PER_LB } from "./tdee.js";
import { trendSeries } from "./trend.js";
import { addDays } from "./dates.js";

const chicken = { id: "c", source: "usda", name: "Chicken breast", per100: { kcal: 165, p: 31, c: 0, f: 3.6, fib: 0 } };

describe("portions", () => {
  it("scales per-100 g numbers by grams and ounces", () => {
    expect(macrosFor(chicken, 200, "g")).toMatchObject({ kcal: 330, p: 62, f: 7.2, grams: 200 });
    expect(macrosFor(chicken, 4, "oz")).toMatchObject({ kcal: 187, p: 35.2, grams: 113.4 });
    expect(macrosFor(chicken, 0, "g")).toBeNull();
    expect(macrosFor(chicken, 1, "serving")).toBeNull(); // no serving weight known
  });

  it("uses a serving's gram weight, or per-serving numbers for recipes", () => {
    const bar = { ...chicken, serving: { label: "1 bar (60 g)", grams: 60 } };
    expect(macrosFor(bar, 2, "serving").grams).toBe(120);
    expect(unitsFor(bar)).toEqual(["serving", "g", "oz"]);
    const r = makeRecipe("Shake", [{ name: "a", amount: 1, unit: "serving", kcal: 300, p: 40, c: 10, f: 5, fib: 2 }], 2, "r1");
    expect(r.perServing).toEqual({ kcal: 150, p: 20, c: 5, f: 2.5, fib: 1 });
    expect(unitsFor(r)).toEqual(["serving"]);
    expect(macrosFor(r, 1.5, "serving").kcal).toBe(225);
  });

  it("keeps the entry's own numbers and describes the amount", () => {
    const e = makeEntry(chicken, 150, "g", { meal: "lunch", id: "e1", at: "x" });
    expect(e).toMatchObject({ meal: "lunch", name: "Chicken breast", kcal: 248, p: 46.5 });
    expect(amountText(e)).toBe("150 g");
    expect(amountText({ amount: 1, unit: "serving" })).toBe("1 serving");
    expect(totals([e, e])).toMatchObject({ kcal: 496, p: 93 });
  });

  it("quick add logs one serving of typed numbers", () => {
    const q = quickFood("", { kcal: "450", p: "30" });
    expect(q.name).toBe("Quick add");
    expect(makeEntry(q, 1, "serving", {}).kcal).toBe(450);
  });
});

describe("changing a logged amount", () => {
  const bar = { id: "bar", source: "off", name: "Protein bar", serving: { label: "1 bar", grams: 60 }, per100: { kcal: 350, p: 33, c: 40, f: 10, fib: 5 } };

  it("finds the original food and opens on the logged amount", () => {
    const e = makeEntry(bar, 2, "serving", { meal: "snacks", id: "e1" });
    const { food, exact } = foodForEntry(e, [[], [bar]]);
    expect(exact).toBe(true);
    expect(food.serving).toEqual(bar.serving);
    expect(food.last).toEqual({ amount: 2, unit: "serving" });
    const again = makeEntry(food, 1, "serving", { meal: "snacks", id: "e1" });
    expect(again).toMatchObject({ id: "e1", kcal: 210, grams: 60, servingName: "bar" });
  });

  it("rebuilds a food from the entry when the original is gone", () => {
    const e = makeEntry(chicken, 150, "g", { meal: "lunch", id: "e2" });
    const { food, exact } = foodForEntry(e, [[]]);
    expect(exact).toBe(false);
    expect(macrosFor(food, 300, "g").kcal).toBe(496); // twice the 248 logged
    expect(macrosFor(food, 150, "g").kcal).toBe(248); // same amount, same numbers
    const byServing = foodForEntry(makeEntry(bar, 2, "serving", { id: "e3" }), []);
    expect(macrosFor(byServing.food, 1, "serving")).toMatchObject({ kcal: 210, grams: 60 });
    expect(macrosFor(byServing.food, 30, "g").kcal).toBe(105);
  });

  it("handles quick adds and AI estimates, which only have servings or grams", () => {
    const q = makeEntry(quickFood("Lunch out", { kcal: 700, p: 40 }), 1, "serving", { id: "q" });
    const back = foodForEntry(q, []);
    expect(macrosFor(back.food, 0.5, "serving")).toMatchObject({ kcal: 350, p: 20 });
    const ai = { id: "a", source: "ai", name: "Rice", amount: 200, unit: "g", grams: 200, kcal: 260, p: 5.4, c: 57, f: 0.6, fib: 0.8 };
    expect(macrosFor(foodForEntry(ai, []).food, 100, "g").kcal).toBe(130);
    expect(foodForEntry({ ...ai, amount: 0 }, [])).toBeNull();
    expect(foodForEntry({ ...ai, grams: undefined }, [])).toBeNull();
  });
});

describe("search", () => {
  const foods = genericFoods();
  it("finds offline USDA foods by every word, best match first", () => {
    const r = searchFoods(foods, "egg whole");
    expect(r.slice(0, 3).map((f) => f.name)).toContain("Eggs, Grade A, Large, egg whole");
    expect(r[0].name).toMatch(/^Eggs?, /);
    expect(searchFoods(foods, "chicken breast raw")[0].name).toMatch(/Chicken, breast/);
    expect(searchFoods(foods, "zzqx")).toEqual([]);
  });
  it("has sane numbers in the bundled list", () => {
    for (const f of foods) {
      const { kcal, p, c, f: fat } = f.per100;
      expect(kcal).toBeGreaterThanOrEqual(0);
      expect(kcal).toBeLessThan(950);
      // Atwater sanity: energy roughly matches the macros (loose, fiber/alcohol vary).
      expect(Math.abs(kcal - (4 * p + 4 * c + 9 * fat))).toBeLessThan(Math.max(60, kcal * 0.3));
    }
  });
});

describe("Open Food Facts and USDA search parsing", () => {
  it("reads a product with a serving", () => {
    const food = foodFromOff(
      {
        status: 1,
        product: {
          product_name: "Greek Yogurt",
          brands: "Fage, Total",
          serving_size: "1 container (170 g)",
          serving_quantity: 170,
          nutriments: { "energy-kcal_100g": 97, proteins_100g: 9, carbohydrates_100g: 3.9, fat_100g: 5, fiber_100g: 0 },
        },
      },
      "5201054017173"
    );
    expect(food).toMatchObject({ id: "off-5201054017173", name: "Greek Yogurt", brand: "Fage", serving: { grams: 170 } });
    expect(macrosFor(food, 1, "serving").kcal).toBe(165);
  });
  it("falls back to kJ and rejects products without numbers", () => {
    expect(foodFromOff({ status: 1, product: { product_name: "X", nutriments: { energy_100g: 418.4 } } }, "1").per100.kcal).toBe(100);
    expect(foodFromOff({ status: 1, product: { product_name: "X", nutriments: {} } }, "1")).toBeNull();
    expect(foodFromOff({ status: 0 }, "1")).toBeNull();
  });
  it("reads a USDA search result", () => {
    const [f] = foodsFromFdc({
      foods: [
        {
          fdcId: 171075,
          description: "Chicken, broilers or fryers, breast, meat and skin, cooked, roasted",
          dataType: "SR Legacy",
          foodNutrients: [
            { nutrientNumber: "208", unitName: "KCAL", value: 197 },
            { nutrientNumber: "204", unitName: "G", value: 7.78 },
            { nutrientNumber: "205", unitName: "G", value: 0 },
            { nutrientNumber: "203", unitName: "G", value: 29.8 },
          ],
        },
        { fdcId: 2, description: "GREEK YOGURT, PLAIN", servingSize: 170, servingSizeUnit: "g", foodNutrients: [{ nutrientNumber: "208", unitName: "KCAL", value: 59 }] },
      ],
    });
    expect(f.per100).toEqual({ kcal: 197, p: 29.8, c: 0, f: 7.8, fib: 0 });
    const [, y] = foodsFromFdc({ foods: [{ fdcId: 1, description: "x", foodNutrients: [] }, { fdcId: 2, description: "GREEK YOGURT, PLAIN", servingSize: 170, servingSizeUnit: "g", foodNutrients: [{ nutrientNumber: "208", unitName: "KCAL", value: 59 }] }] }).concat([null]);
    expect(y).toBeNull(); // first had no energy, so only one result
  });
});

describe("adaptive TDEE", () => {
  // 28 days eating 2,200 with trend weight falling 0.5 lb a week:
  // TDEE = 2200 + 0.5 × 3520 / 7 ≈ 2,451.
  function scenario({ completeEvery = 1, doseChange } = {}) {
    const today = "2026-12-06";
    const foodlog = {};
    const weights = [];
    for (let i = 60; i >= 0; i--) {
      const d = addDays(today, -i);
      weights.push({ date: d, lb: 220 - ((60 - i) * 0.5) / 7 });
      if (i % completeEvery === 0) foodlog[d] = { complete: true, entries: [{ kcal: 1200 }, { kcal: 1000 }] };
    }
    return { foodlog, series: trendSeries(weights), today, doseChangeDates: doseChange ? [doseChange] : [] };
  }

  it("estimates from intake and trend change", () => {
    const r = adaptiveTdee(scenario());
    expect(r.intake).toBe(2200);
    expect(r.confidence).toBe("ok");
    expect(r.tdee).toBeGreaterThan(2420);
    expect(r.tdee).toBeLessThan(2480);
  });

  it("waits for enough complete days", () => {
    const r = adaptiveTdee(scenario({ completeEvery: 3 }));
    expect(r.tdee).toBeNull();
    expect(r.reasons[0]).toMatch(/Needs 14 complete days/);
  });

  it("marks a window with a dose change as low confidence", () => {
    const r = adaptiveTdee(scenario({ doseChange: "2026-11-28" }));
    expect(r.confidence).toBe("low");
    expect(r.reasons.join(" ")).toMatch(/dose changed/);
  });

  it("turns a goal rate into an intake", () => {
    expect(intakeForGoal(2450, 200, -0.5)).toBe(Math.round(2450 - (1 * KCAL_PER_LB) / 7));
    expect(intakeForGoal(null, 200, -0.5)).toBeNull();
  });
});
