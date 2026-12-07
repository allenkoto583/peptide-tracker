// Builds src/data/foods.js from USDA FoodData Central "Foundation Foods".
//
// 1. Download the Foundation list, 200 foods a page, into a folder, e.g.
//    curl -X POST "https://api.nal.usda.gov/fdc/v1/foods/list?api_key=DEMO_KEY" \
//      -H "Content-Type: application/json" \
//      -d '{"dataType":["Foundation"],"pageSize":200,"pageNumber":1}' > tmp/foundation_1.json
//    (and pageNumber 2 → foundation_2.json)
// 2. node scripts/build-foods.cjs <absolute path to tmp> src/data/foods.js
//
// Foods without calories, protein and fat are dropped, as are dried or
// powdered forms that confuse search.
const fs = require("fs");
const dir = process.argv[2], out = process.argv[3];
const a = [...require(dir + "/foundation_1.json"), ...require(dir + "/foundation_2.json")];
const pick = (f, nums) => {
  for (const n of nums) {
    const x = f.foodNutrients.find((z) => z.number === n && Number.isFinite(z.amount));
    if (x) return x;
  }
  return null;
};
const rows = [];
let dropped = 0;
for (const f of a) {
  if (/0% moisture|pre-gelatinized|puffed|\bdried\b.*egg|egg.*\bdried\b/i.test(f.description)) { dropped++; continue; }
  const e = pick(f, ["208", "958", "957"]);
  const kcal = e ? (e.unitName === "kJ" ? e.amount / 4.184 : e.amount) : null;
  const p = pick(f, ["203"])?.amount ?? null;
  const fat = pick(f, ["204", "298"])?.amount ?? null;
  const c = pick(f, ["205", "1050"])?.amount ?? null;
  const fib = pick(f, ["291"])?.amount ?? null;
  if (kcal == null || p == null || fat == null) { dropped++; continue; }
  const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
  rows.push([f.fdcId, f.description.replace(/\s+/g, " ").trim(), Math.round(kcal), r1(p), r1(c ?? 0), r1(fat), r1(fib ?? 0)]);
}
rows.sort((x, y) => x[1].localeCompare(y[1]));
const body = `// Generated from USDA FoodData Central, Foundation Foods (fetched ${new Date().toISOString().slice(0, 10)}).
// Public domain data: https://fdc.nal.usda.gov/ . Values are per 100 g.
// Columns: fdcId, name, kcal, protein g, carbs g, fat g, fiber g.
// Regenerate rather than hand-editing; see docs/ROADMAP.md (Phase 3).
export const GENERIC_FOODS = ${JSON.stringify(rows).replace(/\],\[/g, "],\n[")};
`;
fs.writeFileSync(out, body);
console.log("kept", rows.length, "dropped", dropped);
console.log(rows.filter(r=>/Eggs, Grade A, Large, egg whole|Chicken, breast, boneless, skinless, raw|Bread, white|Oil, olive|Rice/i.test(r[1])).map(r=>r.join(' | ')).join('\n'));
