// Online food lookups, straight from the phone (both services allow it):
//   - Open Food Facts for barcodes (free, no key),
//   - USDA FoodData Central for search (free; DEMO_KEY works for light use,
//     a personal key from api.data.gov raises the limit).
// Only the barcode or the words typed are sent.

import { foodFromOff, foodsFromFdc } from "./nutrition.js";

const OFF_FIELDS = "product_name,generic_name,brands,serving_size,serving_quantity,serving_quantity_unit,nutriments";

export async function lookupBarcode(code, { signal } = {}) {
  const clean = String(code ?? "").replace(/\D/g, "");
  if (clean.length < 6) throw new Error("That barcode is too short.");
  let res;
  try {
    res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=${OFF_FIELDS}`, { signal });
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    throw new Error("Couldn't reach Open Food Facts. Check your connection.");
  }
  if (res.status === 404) return { food: null, code: clean };
  if (!res.ok) throw new Error(`Open Food Facts answered ${res.status}. Try again in a moment.`);
  const json = await res.json();
  return { food: foodFromOff(json, clean), code: clean, found: json?.status === 1 };
}

export async function searchUsda(query, apiKey, { signal } = {}) {
  const key = String(apiKey ?? "").trim() || "DEMO_KEY";
  let res;
  try {
    res = await fetch(`https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(key)}`, {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: String(query).trim(),
        pageSize: 40,
        // SR Legacy is already on the phone; this adds mixed dishes and brands.
        dataType: ["Survey (FNDDS)", "Branded"],
      }),
    });
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    throw new Error("Couldn't reach the USDA database. Check your connection.");
  }
  if (res.status === 429 || res.status === 403) {
    throw new Error(
      key === "DEMO_KEY"
        ? "The shared USDA search limit is used up for this hour. Add your own free key in Settings → Nutrition."
        : "USDA didn't accept the key in Settings, or its hourly limit is used up."
    );
  }
  if (!res.ok) throw new Error(`USDA search answered ${res.status}.`);
  return foodsFromFdc(await res.json());
}
