// Builds src/data/foods.js: the offline food list.
//
// Source: USDA FoodData Central, SR Legacy (public domain), which has the
// household measures ("1 breast", "1 cup, chopped") that make logging quick.
// On top of it, scripts/common-foods.cjs picks the everyday foods that come
// first in search, with plain names, other words people type, and a starting
// amount (the same idea as MyFitnessPal's "Best Match" entries).
//
// 1. Download and unzip the SR Legacy CSV (about 6 MB):
//    https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip
// 2. node scripts/build-foods.cjs <folder with food.csv> [src/data/foods.js]
//
// The build stops if a common food doesn't match a USDA description exactly,
// or if its starting serving isn't one of that food's measures.
const fs = require("fs");
const path = require("path");
const readline = require("readline");

const dir = process.argv[2];
const out = process.argv[3] ?? path.join(__dirname, "..", "src", "data", "foods.js");
if (!dir) {
  console.error("usage: node scripts/build-foods.cjs <SR Legacy CSV folder> [out]");
  process.exit(1);
}
const COMMON = require("./common-foods.cjs");

// Baby foods, American Indian / Alaska Native foods, branded samples and
// lab control materials only clutter search.
const SKIP_CATEGORIES = new Set(["3", "24", "26", "27"]);
const NUTRIENTS = { 1008: "kcal", 1003: "p", 1005: "c", 1004: "f", 1079: "fib" };
const MAX_PORTIONS = 5;

function parseLine(line) {
  const cells = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      cells.push(cur);
      cur = "";
    } else cur += ch;
  }
  cells.push(cur);
  return cells;
}

async function eachRow(file, fn) {
  const rl = readline.createInterface({ input: fs.createReadStream(path.join(dir, file)), crlfDelay: Infinity });
  let head = null;
  for await (const line of rl) {
    if (!line) continue;
    const cells = parseLine(line);
    if (!head) {
      head = cells;
      continue;
    }
    const row = {};
    head.forEach((h, i) => (row[h] = cells[i]));
    fn(row);
  }
}

const r1 = (v) => Math.round(v * 10) / 10;

// "CHICK-FIL-A, Chick-n-Strips" → "Chick-fil-a, Chick-n-Strips"; lab
// phrasing trimmed where it says nothing to a person logging food.
// USDA notes that only matter to its own programs.
const NOTE = /\s*\((?:Includes|includes) (?:foods for USDA's Food Distribution Program|USDA commodity)\)/g;
const descKey = (d) => d.replace(NOTE, "").replace(/\s+/g, " ").trim().toLowerCase();

function cleanName(d) {
  let s = d
    .replace(NOTE, "")
    .replace(/^Chicken, broilers or fryers, /, "Chicken, ")
    .replace(/^Chicken, broilers? or fryers, /, "Chicken, ")
    .replace(/^Chicken, broiler, /, "Chicken, ")
    .replace(/^Beverages, /, "")
    .replace(/^Alcoholic beverages?, /i, "")
    .replace(/^Cereals ready-to-eat, /, "Cereal, ")
    .replace(/^Fast [Ff]oods, /, "Fast food, ")
    .replace(/\s+/g, " ")
    .trim();
  s = s.replace(/\b([A-Z][A-Z'&.-]{2,})\b/g, (w) => w[0] + w.slice(1).toLowerCase());
  return s[0].toUpperCase() + s.slice(1);
}

// One USDA measure → { label: "1 cup, chopped or diced", grams } per one unit,
// or null for measures that would only confuse ("1 unit", plain oz).
function portionOf(row, units) {
  const amount = Number(row.amount);
  const grams = Number(row.gram_weight);
  if (!(amount > 0) || !(grams > 0)) return null;
  let amountN = amount;
  let modifier = row.modifier;
  // "serving 1/2 cup" → per one cup
  const sv = /^serving,?\s+(\d+(?:\.\d+)?(?:\/\d+)?|\d+ \d\/\d)\s+(.+)$/i.exec(modifier ?? "");
  if (sv) {
    const [w, frac] = sv[1].includes(" ") ? sv[1].split(" ") : [null, sv[1]];
    const [a, b] = frac.split("/").map(Number);
    const n = (w ? Number(w) : 0) + (b ? a / b : a);
    if (n > 0) {
      amountN = amount * n;
      modifier = sv[2];
    }
  }
  const unit = units.get(row.measure_unit_id);
  const raw = [unit && unit !== "undetermined" ? unit : "", modifier, row.portion_description].filter(Boolean).join(", ");
  if (/^(unit|NLEA)\b/i.test(raw)) return null;
  let text = raw
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/,?\s*NS as to .*$/i, "")
    .replace(/(\S)\s*,?\s*1 serving$/i, "$1") // "roll 1 serving" → "roll"
    .replace(/,?\s*bones? and skin removed/i, "") // the food's own name already says meat only
    .replace(/ or diced\b/i, "")
    .replace(/\s+/g, " ")
    .replace(/\s+,/g, ",")
    .trim()
    .replace(/,$/, "");
  if (!text || /yield|refuse|^oz$|^lb$|^g$|^ounce|^pound|^serving$|^package\b.*\boz\b/i.test(text)) return null;
  if (/^\d/.test(text)) return null; // "3 oz, boneless" style labels carry their own number
  text = text.replace(/^tablespoons?\b/i, "tbsp").replace(/^teaspoons?\b/i, "tsp");
  // "crackers" → "cracker", "patties" → "patty": the label always says "1 …"
  text = text
    .replace(/^patties\b/i, "patty")
    .replace(/^([a-z]{3,})s\b/i, (w, stem) => (/(ss|us|is)$/i.test(w) || /^(chips|fries|oats|grits)$/i.test(w) ? w : stem));
  if (text.length > 42) text = text.slice(0, 42).replace(/[ ,]+[^ ,]*$/, "");
  const per = grams / amountN;
  if (per < 0.5) return null;
  return { label: `1 ${text}`, grams: r1(per) };
}

// "tbsp:2" → ["pt:1 tbsp", 2]; "oz:4" → ["oz", 4].
function startOf(spec, portions, name) {
  if (!spec) return null;
  const [word, n] = spec.split(":");
  const count = n == null ? 1 : Number(n);
  if (word === "oz" || word === "g") return [word, count];
  const re = new RegExp(`^1 (?:.*\\b)?${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
  const p = portions.find((x) => re.test(x.label));
  if (!p) throw new Error(`${name}: no "${word}" measure (has: ${portions.map((x) => x.label).join("; ") || "none"})`);
  return [`pt:${p.label}`, count];
}

(async () => {
  const foods = new Map();
  await eachRow("food.csv", (r) => {
    if (SKIP_CATEGORIES.has(r.food_category_id)) return;
    foods.set(r.fdc_id, { id: Number(r.fdc_id), desc: r.description, n: {}, portions: [] });
  });

  await eachRow("food_nutrient.csv", (r) => {
    const key = NUTRIENTS[r.nutrient_id];
    const food = key && foods.get(r.fdc_id);
    if (food && r.amount !== "") food.n[key] = Number(r.amount);
  });

  const units = new Map();
  await eachRow("measure_unit.csv", (r) => units.set(r.id, r.name));
  const portionRows = [];
  await eachRow("food_portion.csv", (r) => portionRows.push(r));
  portionRows.sort((a, b) => Number(a.seq_num) - Number(b.seq_num));
  for (const r of portionRows) {
    const food = foods.get(r.fdc_id);
    if (!food) continue;
    const p = portionOf(r, units);
    if (!p || food.portions.some((x) => x.label.toLowerCase() === p.label.toLowerCase())) continue;
    if (food.portions.length < MAX_PORTIONS) food.portions.push(p);
  }

  const byDesc = new Map([...foods.values()].map((f) => [descKey(f.desc), f]));
  const errors = [];
  COMMON.forEach(([name, desc, aliases, start, hide], i) => {
    const f = byDesc.get(descKey(desc));
    if (!f) return errors.push(`${name}: no USDA food "${desc}"`);
    if (f.common) return errors.push(`${name}: "${desc}" is already "${f.common.name}"`);
    if (hide) f.portions = f.portions.filter((p) => !hide.split("|").includes(p.label.slice(2)));
    try {
      f.common = { name, rank: i + 1, aliases: aliases || "", start: startOf(start, f.portions, name) };
    } catch (err) {
      errors.push(err.message);
    }
  });
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }

  const rows = [];
  let dropped = 0;
  for (const f of foods.values()) {
    const { kcal, p, f: fat, c, fib } = f.n;
    if (kcal == null || p == null || fat == null) {
      dropped++;
      continue;
    }
    const portions = f.portions.map((x) => [x.label, x.grams]);
    const row = [f.id, f.common ? f.common.name : cleanName(f.desc), Math.round(kcal), r1(p), r1(c ?? 0), r1(fat), r1(fib ?? 0), portions];
    if (f.common) row.push([f.common.rank, f.common.aliases, f.common.start, cleanName(f.desc)]);
    rows.push(row);
  }
  rows.sort((a, b) => a[1].localeCompare(b[1]));

  const body = `// Generated by scripts/build-foods.cjs from USDA FoodData Central, SR Legacy
// (public domain: https://fdc.nal.usda.gov/), plus the everyday foods picked in
// scripts/common-foods.cjs. Regenerate rather than hand-editing.
//
// Row: [fdcId, name, kcal, protein g, carbs g, fat g, fiber g (all per 100 g),
//       measures [[label, grams], ...], common?]
// common: [rank (1 = first in search), "alias|alias", start [unit, count], USDA name]
export const FOODS = [
${rows.map((r) => JSON.stringify(r)).join(",\n")}
];
`;
  fs.writeFileSync(out, body);
  console.log(`kept ${rows.length}, dropped ${dropped} without calories/protein/fat, common ${COMMON.length}`);
  console.log(`${(Buffer.byteLength(body) / 1024).toFixed(0)} KB → ${out}`);
})();
