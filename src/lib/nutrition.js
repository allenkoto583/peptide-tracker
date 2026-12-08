// ---------------------------------------------------------------------------
// Nutrition: foods, portions, the day's totals, and food search. Pure.
// ---------------------------------------------------------------------------
//
// A food (from the offline list, USDA, Open Food Facts, or made by the owner):
//   { id, source: "usda" | "off" | "custom" | "recipe", name, brand?,
//     per100: { kcal, p, c, f, fib },          // per 100 g (absent for recipes)
//     serving?: { label, grams },               // one serving, when known
//     portions?: [{ label: "1 cup, chopped", grams }],  // household measures (USDA)
//     perServing?: { kcal, p, c, f, fib },      // recipes and quick adds
//     common?: rank, aliases?: [...], alt?, start?: { unit, count },  // everyday foods
//     fdcId?, barcode?, items? (recipe) }
//
// A portion is logged with unit "pt:<its label>", e.g. "pt:1 large".
//
// A log entry keeps its own numbers, so editing a food later never rewrites
// what was already eaten:
//   { id, meal, name, brand?, foodId?, source, amount, unit: "g" | "oz" | "serving" | "pt:…",
//     servingName?, grams?, kcal, p, c, f, fib, at }
//
// The food log is { "yyyy-mm-dd": { entries: [...], complete: bool } }.

export const MEALS = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snacks", label: "Snacks" },
];

export const OZ = 28.349523125;
const MACROS = ["kcal", "p", "c", "f", "fib"];

const r1 = (v) => Math.round((Number(v) || 0) * 10) / 10;

// One row of src/data/foods.js → a food.
export function foodFromRow([fdcId, name, kcal, p, c, f, fib, portions, common]) {
  const food = { id: `usda-${fdcId}`, source: "usda", fdcId, name, per100: { kcal, p, c, f, fib } };
  if (portions?.length) food.portions = portions.map(([label, grams]) => ({ label, grams }));
  if (common) {
    const [rank, aliases, start, alt] = common;
    food.common = rank;
    food.aliases = aliases ? aliases.split("|") : [];
    if (start) food.start = { unit: start[0], count: start[1] };
    if (alt) food.alt = alt;
  }
  return food;
}

// The offline list (USDA SR Legacy plus the everyday foods on top), about
// 7,300 foods. Loaded on first use so it doesn't slow down opening the app.
let offline = null;
export function loadFoods() {
  offline ??= import("../data/foods.js").then((m) => m.FOODS.map(foodFromRow));
  return offline;
}

export const portionOf = (food, unit) =>
  typeof unit === "string" && unit.startsWith("pt:") ? (food?.portions ?? []).find((x) => x.label === unit.slice(3)) ?? null : null;

// "pt:1 cup, chopped" → "cup, chopped"
const portionName = (unit) => unit.slice(3).replace(/^1\s+/, "");

// Grams for an amount in a unit (null for "serving" without a gram weight).
export function gramsFor(food, amount, unit) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (unit === "g") return n;
  if (unit === "oz") return n * OZ;
  if (unit === "serving") return food?.serving?.grams ? n * food.serving.grams : null;
  const portion = portionOf(food, unit);
  return portion ? n * portion.grams : null;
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
  const num = Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100); // "0.25 cup"
  if (entry.unit === "serving") return entry.servingName ? `${num} ${entry.servingName}` : `${num} serving${n === 1 ? "" : "s"}`;
  if (String(entry.unit).startsWith("pt:")) return `${num} ${entry.servingName ?? portionName(entry.unit)}`;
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
  for (const p of food?.per100 ? (food.portions ?? []) : []) {
    const unit = `pt:${p.label}`;
    opts.push({ key: unit, label: `${p.label} (${fmtGrams(p.grams)} g)`, unit, per: 1, count: "Servings" });
  }
  opts.push(
    { key: "g", label: "Grams", unit: "g", per: 1, count: "Grams" },
    { key: "oz", label: "Ounces", unit: "oz", per: 1, count: "Ounces" },
    { key: "g100", label: "100 g", unit: "g", per: 100, count: "Servings" }
  );
  return opts;
}

const fmtGrams = (g) => (g >= 10 ? String(Math.round(g)) : String(r1(g)));

// Where the detail page starts: the amount you logged last time, else the
// everyday food's usual amount ("4 oz", "1 large"), else one serving, else 100 g.
export function startingAmount(food) {
  const opts = servingOptions(food);
  const last = food?.last;
  if (last && Number(last.amount) > 0) {
    const o = opts.find((x) => x.unit === last.unit && x.per === 1);
    if (o) return { key: o.key, count: Number(last.amount) };
  }
  const start = food?.start;
  if (start && Number(start.count) > 0 && opts.some((x) => x.key === start.unit)) {
    return { key: start.unit, count: Number(start.count) };
  }
  if (opts[0].key === "serving") return { key: "serving", count: 1 };
  return { key: "g", count: 100 };
}

// One line for a food in a list: "180 kcal, 1.5 scoop, Iso Flex".
export function foodLine(food) {
  const { key, count } = startingAmount(food);
  const o = servingOptions(food).find((x) => x.key === key);
  const m = macrosFor(food, count * o.per, o.unit);
  const amount = amountText({ amount: count * o.per, unit: o.unit, servingName: o.unit === "serving" ? servingName(food) : undefined });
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

// "eggs" → "egg", "tomatoes" → "tomato", "berries" → "berry": so plural and
// singular find the same foods.
export function stem(w) {
  if (w.length > 4 && w.endsWith("ies")) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && /(oes|ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
  return w;
}

const toWords = (s) => norm(s).split(" ").filter(Boolean).map(stem);

// Words that mark a prepared or mixed dish. A plain search ("chicken") ranks
// those lower, unless the word was typed.
const DISH = /\b(with|sauce|soup|fast food|restaurant|frozen|canned|dry mix|prepared|entree|sandwich|babyfood|imitation|dehydrated|school lunch)\b/g;

// Per food, worked out once: its words by field.
const indexCache = new WeakMap();
function indexOf(food) {
  let ix = indexCache.get(food);
  if (!ix) {
    const name = norm(food.name);
    ix = {
      name: toWords(food.name),
      nameText: name,
      brand: toWords(food.brand ?? ""),
      aliases: (food.aliases ?? []).map(toWords),
      alt: toWords(food.alt ?? ""),
      segments: String(food.name).split(",").length,
      dish: (name.match(DISH) ?? []).length,
    };
    indexCache.set(food, ix);
  }
  return ix;
}

// How well one typed word fits a list of words: 0 exact, more is worse,
// null no match. "chick" fits "chicken" as a prefix.
function fit(q, words, exact, prefix) {
  let best = null;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    let s = null;
    if (exact != null && w === q) s = exact;
    else if (prefix != null && q.length >= 2 && w.startsWith(q)) s = prefix;
    if (s != null && (best == null || s + i * 0.4 < best)) best = s + i * 0.4;
  }
  return best;
}

// Food search, ranked the way the big trackers do it: the everyday foods
// first (in their own order, cooked before raw), then the rest of the list
// by how closely the name fits. Every typed word has to match the name, the
// brand, another name the food goes by, or its full USDA name.
export function searchFoods(foods, query, limit = 30) {
  const qs = toWords(query);
  if (!qs.length) return [];
  const phrase = qs.join(" ");
  const typedDish = (norm(query).match(DISH) ?? []).length > 0;
  const scored = [];
  for (const food of foods) {
    const ix = indexOf(food);
    let score = 0;
    let ok = true;
    let whole = true; // every word matched a whole word, not just its start
    for (const q of qs) {
      // Whole-word matches first; a word's start ("chick") only if none.
      let s = null;
      const exact = [fit(q, ix.name, 0, null), fit(q, ix.brand, 2, null), ...ix.aliases.map((a) => fit(q, a, 2, null)), fit(q, ix.alt, 8, null)];
      for (const x of exact) if (x != null && (s == null || x < s)) s = x;
      if (s == null) {
        whole = false;
        const starts = [fit(q, ix.name, null, 3), fit(q, ix.brand, null, 5), ...ix.aliases.map((a) => fit(q, a, null, 5)), fit(q, ix.alt, null, 11)];
        for (const x of starts) if (x != null && (s == null || x < s)) s = x;
      }
      if (s == null && q.length >= 3 && ix.nameText.includes(q)) s = 20; // "nut" in "peanut"
      if (s == null) {
        ok = false;
        break;
      }
      score += s;
    }
    if (!ok) continue;
    if (ix.aliases.some((a) => a.join(" ") === phrase)) score -= 6;
    if (food.common) {
      // In their own order; a half-typed word ("bread" in "breaded") lifts them less.
      score += (whole ? -10 : -6) + food.common * 0.04;
      if (qs.length > 1 && ix.name.slice(0, qs.length).join(" ") === phrase) score -= 4;
    } else {
      if (ix.name[0] === qs[0]) score -= 3;
      if (ix.name.slice(0, qs.length).join(" ") === phrase) score -= 4;
      score += ix.name.length * 0.6 + (ix.segments - 1) * 1.5;
      if (!typedDish) score += ix.dish * 4;
    }
    scored.push({ food, score });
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
    servingName:
      unit === "serving" ? (servingName(food) ?? undefined) : String(unit).startsWith("pt:") ? portionName(unit) : undefined,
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
  const isPortion = String(entry.unit).startsWith("pt:");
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
  if (entry.unit === "serving" || isPortion) {
    // A measure the food no longer has ("1 large") comes back as its serving.
    const name = entry.servingName ?? (isPortion ? portionName(entry.unit) : null);
    food.perServing = scale(amount);
    if (grams > 0) food.serving = { label: name ? `1 ${name}` : "1 serving", grams: grams / amount };
    last.unit = "serving";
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
