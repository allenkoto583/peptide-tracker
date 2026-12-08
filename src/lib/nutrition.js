// ---------------------------------------------------------------------------
// Nutrition: foods, portions, the day's totals, and food search. Pure.
// ---------------------------------------------------------------------------
//
// A food (from the offline list, USDA, Open Food Facts, or made by the owner):
//   { id, source: "usda" | "off" | "custom" | "recipe", name, brand?,
//     per100: { kcal, p, c, f, fib },          // per 100 g (absent for recipes)
//     serving?: { label, grams },               // one serving, when known
//     perServing?: { kcal, p, c, f, fib },      // recipes and quick adds
//     fdcId?, barcode?, items? (recipe) }
//
// A log entry keeps its own numbers, so editing a food later never rewrites
// what was already eaten:
//   { id, meal, name, brand?, foodId?, source, amount, unit: "g" | "oz" | "serving",
//     grams?, kcal, p, c, f, fib, at }
//
// The food log is { "yyyy-mm-dd": { entries: [...], complete: bool } }.

import { GENERIC_FOODS } from "../data/foods.js";

export const MEALS = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snacks", label: "Snacks" },
];

export const OZ = 28.349523125;
const MACROS = ["kcal", "p", "c", "f", "fib"];

const r1 = (v) => Math.round((Number(v) || 0) * 10) / 10;

export function genericFoods() {
  return GENERIC_FOODS.map(([fdcId, name, kcal, p, c, f, fib]) => ({
    id: `usda-${fdcId}`,
    source: "usda",
    fdcId,
    name,
    per100: { kcal, p, c, f, fib },
  }));
}

// Grams for an amount in a unit (null for "serving" without a gram weight).
export function gramsFor(food, amount, unit) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (unit === "g") return n;
  if (unit === "oz") return n * OZ;
  if (unit === "serving") return food?.serving?.grams ? n * food.serving.grams : null;
  return null;
}

// Nutrition for an amount of a food → { kcal, p, c, f, fib, grams }.
export function macrosFor(food, amount, unit) {
  const n = Number(amount);
  if (!food || !Number.isFinite(n) || n <= 0) return null;
  if (unit === "serving" && food.perServing) {
    const out = { grams: food.serving?.grams ? n * food.serving.grams : null };
    for (const k of MACROS) out[k] = (Number(food.perServing[k]) || 0) * n;
    return round(out);
  }
  const grams = gramsFor(food, n, unit);
  if (grams == null || !food.per100) return null;
  const out = { grams };
  for (const k of MACROS) out[k] = ((Number(food.per100[k]) || 0) * grams) / 100;
  return round(out);
}

function round(m) {
  return {
    grams: m.grams == null ? null : r1(m.grams),
    kcal: Math.round(m.kcal),
    p: r1(m.p),
    c: r1(m.c),
    f: r1(m.f),
    fib: r1(m.fib),
  };
}

export function unitsFor(food) {
  if (food?.source === "recipe" || (!food?.per100 && food?.perServing)) return ["serving"];
  const u = ["g", "oz"];
  if (food?.serving?.grams || food?.perServing) u.unshift("serving");
  return u;
}

export function defaultAmount(food) {
  const units = unitsFor(food);
  if (units[0] === "serving") return { amount: 1, unit: "serving" };
  return { amount: 100, unit: "g" };
}

// "scoop" from "1 scoop", "1 container (170 g)" → "container"; null when
// the label is only a weight or missing.
export function servingName(food) {
  const label = String(food?.serving?.label ?? "").trim();
  if (!label || /^\d+(\.\d+)?\s*(g|ml)$/i.test(label)) return null;
  const m = label.match(/^(?:1|one|a)\s+(.+?)(?:\s*\(.*\))?$/i);
  return (m ? m[1] : label).toLowerCase();
}

export function amountText(entry) {
  const n = Number(entry.amount);
  const num = Number.isInteger(n) ? String(n) : String(r1(n));
  if (entry.unit === "serving") return entry.servingName ? `${num} ${entry.servingName}` : `${num} serving${n === 1 ? "" : "s"}`;
  return `${num} ${entry.unit}`;
}

// The ways to measure a food on the detail page. Each option is one unit of
// `per` × `unit`; the number you type is how many of them.
//   { key, label, unit, per, count }  count: what the number box is called
export function servingOptions(food) {
  if (food?.source === "recipe" || (!food?.per100 && food?.perServing)) {
    return [{ key: "serving", label: "1 serving", unit: "serving", per: 1, count: "Servings" }];
  }
  const opts = [];
  if (food?.serving?.grams || food?.perServing) {
    const g = food.serving?.grams;
    const label = food.serving?.label ?? "1 serving";
    const withG = g && !/\d\s*g\b/i.test(label) ? `${label} (${Math.round(g)} g)` : label;
    opts.push({ key: "serving", label: withG, unit: "serving", per: 1, count: "Servings" });
  }
  opts.push(
    { key: "g", label: "Grams", unit: "g", per: 1, count: "Grams" },
    { key: "oz", label: "Ounces", unit: "oz", per: 1, count: "Ounces" },
    { key: "g100", label: "100 g", unit: "g", per: 100, count: "Servings" }
  );
  return opts;
}

// Where the detail page starts: the amount you logged last time, else one
// serving, else 100 g.
export function startingAmount(food) {
  const opts = servingOptions(food);
  const last = food?.last;
  if (last && Number(last.amount) > 0) {
    const o = opts.find((x) => x.unit === last.unit && x.per === 1) ?? opts[0];
    if (o.unit === last.unit) return { key: o.key, count: Number(last.amount) };
  }
  if (opts[0].key === "serving") return { key: "serving", count: 1 };
  return { key: "g", count: 100 };
}

// One line for a food in a list: "180 kcal, 1.5 scoop, Iso Flex".
export function foodLine(food) {
  const { key, count } = startingAmount(food);
  const o = servingOptions(food).find((x) => x.key === key);
  const m = macrosFor(food, count * o.per, o.unit);
  const amount = amountText({ amount: count * o.per, unit: o.unit, servingName: servingName(food) });
  return [m ? `${m.kcal} kcal` : null, amount, food.brand].filter(Boolean).join(", ");
}

export function totals(entries) {
  const t = { kcal: 0, p: 0, c: 0, f: 0, fib: 0 };
  for (const e of entries ?? []) for (const k of MACROS) t[k] += Number(e[k]) || 0;
  return { kcal: Math.round(t.kcal), p: r1(t.p), c: r1(t.c), f: r1(t.f), fib: r1(t.fib) };
}

export function dayOf(log, date) {
  return log?.[date] ?? { entries: [], complete: false };
}

// ----- Search -----------------------------------------------------------------

function norm(s) {
  return String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9%]+/g, " ")
    .trim();
}

// Every query word must appear; earlier and whole-word matches rank higher,
// and shorter names win ties ("Eggs" before "Eggs, scrambled, with cheese").
export function searchFoods(foods, query, limit = 30) {
  const words = norm(query).split(" ").filter(Boolean);
  if (!words.length) return [];
  const scored = [];
  for (const food of foods) {
    const hay = norm(`${food.name} ${food.brand ?? ""}`);
    let score = 0;
    let ok = true;
    for (const w of words) {
      const i = hay.indexOf(w);
      if (i === -1) {
        ok = false;
        break;
      }
      score += i;
      const before = i === 0 || hay[i - 1] === " ";
      const after = i + w.length === hay.length || hay[i + w.length] === " ";
      if (!before) score += 30;
      if (!after) score += 8;
    }
    if (ok) scored.push({ food, score: score + hay.length * 0.15 });
  }
  return scored.sort((a, b) => a.score - b.score).slice(0, limit).map((x) => x.food);
}

// ----- Open Food Facts --------------------------------------------------------

// /api/v2/product/<code>.json → a food, or null if it has no usable numbers.
export function foodFromOff(json, code) {
  const p = json?.product;
  if (!p || json.status === 0) return null;
  const n = p.nutriments ?? {};
  let kcal = n["energy-kcal_100g"];
  if (kcal == null && n["energy_100g"] != null) kcal = n["energy_100g"] / 4.184; // kJ
  const per100 =
    kcal != null
      ? {
          kcal: Math.round(Number(kcal)),
          p: r1(n.proteins_100g),
          c: r1(n.carbohydrates_100g),
          f: r1(n.fat_100g),
          fib: r1(n.fiber_100g),
        }
      : null;
  const grams = Number(p.serving_quantity);
  const unitOk = !p.serving_quantity_unit || /^g$|^ml$/i.test(p.serving_quantity_unit);
  const serving = Number.isFinite(grams) && grams > 0 && unitOk ? { label: p.serving_size || `${grams} g`, grams } : null;
  if (!per100) return null;
  return {
    id: `off-${code}`,
    source: "off",
    barcode: String(code),
    name: (p.product_name || p.generic_name || "Unnamed product").trim(),
    brand: (p.brands || "").split(",")[0].trim() || undefined,
    per100,
    serving: serving ?? undefined,
  };
}

// ----- USDA FoodData Central search -------------------------------------------

const FDC = { kcal: ["208", "958", "957"], p: ["203"], c: ["205"], f: ["204"], fib: ["291"] };

// /fdc/v1/foods/search → foods. Search results give nutrients per 100 g for
// every data type; branded foods also carry a serving size.
export function foodsFromFdc(json) {
  const out = [];
  for (const f of json?.foods ?? []) {
    const val = (nums) => {
      for (const num of nums) {
        const x = (f.foodNutrients ?? []).find((z) => String(z.nutrientNumber) === num);
        if (x && Number.isFinite(x.value)) return x.unitName === "kJ" ? x.value / 4.184 : x.value;
      }
      return null;
    };
    const kcal = val(FDC.kcal);
    if (kcal == null) continue;
    const per100 = { kcal: Math.round(kcal), p: r1(val(FDC.p)), c: r1(val(FDC.c)), f: r1(val(FDC.f)), fib: r1(val(FDC.fib)) };
    const sUnit = String(f.servingSizeUnit ?? "").toLowerCase();
    const serving =
      f.servingSize && (sUnit === "g" || sUnit === "grm" || sUnit === "ml" || sUnit === "mlt")
        ? { label: f.householdServingFullText ? f.householdServingFullText.toLowerCase() : `${r1(f.servingSize)} g`, grams: Number(f.servingSize) }
        : undefined;
    out.push({
      id: `usda-${f.fdcId}`,
      source: "usda",
      fdcId: f.fdcId,
      name: titleCase(f.description ?? ""),
      brand: titleCase(f.brandName || f.brandOwner || "") || undefined,
      per100,
      serving,
    });
  }
  return out;
}

// Branded USDA names arrive in capitals ("GREEK YOGURT"); soften them.
function titleCase(s) {
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s,(/-])([a-z])/g, (_, a, b) => a + b.toUpperCase());
}

// ----- Building entries and recipes -------------------------------------------

export function makeEntry(food, amount, unit, { meal, id, at } = {}) {
  const m = macrosFor(food, amount, unit);
  if (!m) return null;
  return {
    id,
    meal,
    name: food.name,
    brand: food.brand,
    foodId: food.id,
    source: food.source,
    amount: Number(amount),
    unit,
    servingName: unit === "serving" ? (servingName(food) ?? undefined) : undefined,
    grams: m.grams ?? undefined,
    kcal: m.kcal,
    p: m.p,
    c: m.c,
    f: m.f,
    fib: m.fib,
    at,
  };
}

// The food behind a logged entry, for changing its amount. The original food
// when it's still in your foods, history or the offline list (exact labels and
// servings); otherwise one rebuilt from the entry's own numbers, scaled
// linearly. `last` is the entry's amount, so the detail page opens on it.
//   → { food, exact }  (null when the entry has no usable amount)
export function foodForEntry(entry, lists = []) {
  const amount = Number(entry?.amount);
  if (!entry || !Number.isFinite(amount) || amount <= 0) return null;
  const last = { amount, unit: entry.unit };
  if (entry.foodId) {
    for (const list of lists) {
      const found = (list ?? []).find((f) => f.id === entry.foodId);
      if (found && macrosFor(found, amount, entry.unit)) return { food: { ...found, last }, exact: true };
    }
  }
  const scale = (by) => {
    const out = {};
    for (const k of MACROS) out[k] = (Number(entry[k]) || 0) / by;
    return out;
  };
  const food = { id: entry.foodId, source: entry.source, name: entry.name, brand: entry.brand, last };
  const grams = Number(entry.grams);
  if (grams > 0) food.per100 = scale(grams / 100);
  if (entry.unit === "serving") {
    food.perServing = scale(amount);
    if (grams > 0) food.serving = { label: entry.servingName ? `1 ${entry.servingName}` : "1 serving", grams: grams / amount };
  } else if (!(grams > 0)) {
    return null;
  }
  return { food, exact: false };
}

// A recipe from logged entries: per-serving numbers are the total ÷ servings.
export function makeRecipe(name, entries, servings, id) {
  const s = Math.max(1, Number(servings) || 1);
  const t = totals(entries);
  return {
    id,
    source: "recipe",
    name,
    servings: s,
    items: entries.map(({ name: n, amount, unit, kcal, p, c, f, fib, grams }) => ({ name: n, amount, unit, kcal, p, c, f, fib, grams })),
    perServing: { kcal: Math.round(t.kcal / s), p: r1(t.p / s), c: r1(t.c / s), f: r1(t.f / s), fib: r1(t.fib / s) },
  };
}

// Quick add: numbers only, logged as one serving.
export function quickFood(name, m) {
  return {
    id: undefined,
    source: "quick",
    name: name?.trim() || "Quick add",
    perServing: { kcal: Math.round(Number(m.kcal) || 0), p: r1(m.p), c: r1(m.c), f: r1(m.f), fib: 0 },
  };
}
