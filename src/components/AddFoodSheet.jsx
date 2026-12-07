import { useEffect, useMemo, useRef, useState } from "react";
import Sheet from "./Sheet.jsx";
import Icon from "./Icon.jsx";
import BarcodeScanner from "./BarcodeScanner.jsx";
import { MEALS, defaultAmount, genericFoods, macrosFor, quickFood, searchFoods, unitsFor } from "../lib/nutrition.js";
import { lookupBarcode, searchUsda } from "../lib/foodApi.js";

const GENERIC = genericFoods();
const SOURCE_LABEL = {
  usda: "USDA",
  off: "Open Food Facts",
  custom: "My food",
  recipe: "Recipe",
  quick: "Quick add",
};

function per100Text(food) {
  if (food.perServing && !food.per100) return `${food.perServing.kcal} kcal a serving`;
  if (food.serving?.grams && food.per100)
    return `${Math.round((food.per100.kcal * food.serving.grams) / 100)} kcal per ${food.serving.label}`;
  return `${food.per100.kcal} kcal per 100 g`;
}

function FoodRow({ food, onPick }) {
  return (
    <li>
      <button className="food-pick" onClick={() => onPick(food)}>
        <span className="food-pick-text">
          <span className="food-pick-name">{food.name}</span>
          <span className="muted food-pick-sub">
            {food.brand ? `${food.brand} · ` : ""}
            {per100Text(food)}
          </span>
        </span>
        <span className="food-pick-src muted">{SOURCE_LABEL[food.source] ?? ""}</span>
      </button>
    </li>
  );
}

// Add food to a meal: search (yours, recent, the offline USDA list, then
// online USDA on request), scan a barcode, quick add, or make your own.
export default function AddFoodSheet({ meal, date, myFoods, recentFoods, usdaKey, onAdd, onSaveFood, onClose }) {
  const [view, setView] = useState("search"); // search | amount | quick | create | scan
  const [query, setQuery] = useState("");
  const [online, setOnline] = useState(null); // { query, foods } | { query, error }
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState(null);
  const [mealId, setMealId] = useState(meal);
  const [notFound, setNotFound] = useState(null); // barcode with no product
  const searchRef = useRef(null);
  const abortRef = useRef(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  const mealLabel = MEALS.find((m) => m.id === mealId)?.label ?? "Snacks";
  const local = useMemo(() => {
    if (!query.trim()) return [];
    const mine = searchFoods([...myFoods, ...recentFoods.filter((r) => !myFoods.some((m) => m.id === r.id))], query, 8);
    const generic = searchFoods(GENERIC, query, 25).filter((g) => !mine.some((m) => m.id === g.id));
    return [...mine, ...generic];
  }, [query, myFoods, recentFoods]);

  function pick(food) {
    setPicked(food);
    setView("amount");
  }

  async function searchOnline() {
    const q = query.trim();
    if (!q) return;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setBusy(true);
    try {
      const foods = await searchUsda(q, usdaKey, { signal: ac.signal });
      setOnline({ query: q, foods });
    } catch (err) {
      if (err?.name !== "AbortError") setOnline({ query: q, error: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function onBarcode(code) {
    setView("search");
    setBusy(true);
    setNotFound(null);
    try {
      const { food, code: clean } = await lookupBarcode(code);
      if (food) pick(food);
      else setNotFound(clean);
    } catch (err) {
      setOnline({ query: code, error: err.message });
    } finally {
      setBusy(false);
    }
  }

  const title =
    view === "amount"
      ? "How much?"
      : view === "quick"
        ? "Quick add"
        : view === "create"
          ? "New food"
          : `Add to ${mealLabel}`;

  return (
    <Sheet
      title={title}
      onClose={onClose}
      initialFocus={view === "search" ? searchRef : undefined}
      closeLabel="Close: add food"
    >
      {view === "search" && (
        <div className="food-search">
          <div className="search-field">
            <Icon name="search" size={20} />
            <input
              ref={searchRef}
              className="form-input"
              type="search"
              enterKeyHint="search"
              placeholder="Search foods"
              aria-label="Search foods"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOnline(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !local.length) searchOnline();
              }}
            />
          </div>
          <div className="food-tools">
            <button className="secondary-button" onClick={() => setView("scan")}>
              <Icon name="scan" size={20} /> Scan
            </button>
            <button className="secondary-button" onClick={() => setView("quick")}>
              Quick add
            </button>
            <button className="secondary-button" onClick={() => setView("create")}>
              New food
            </button>
          </div>

          {busy && (
            <p className="muted food-status" role="status">
              Looking it up…
            </p>
          )}
          {notFound && (
            <div className="sheet-confirm">
              <p>
                Open Food Facts doesn&apos;t have barcode <span className="num">{notFound}</span> yet. Add it from the
                label, and next time it&apos;s in My foods.
              </p>
              <div className="sheet-actions">
                <button className="primary-button" onClick={() => setView("create")}>
                  Add from the label
                </button>
              </div>
            </div>
          )}

          {!query.trim() ? (
            <>
              {recentFoods.length > 0 && (
                <>
                  <h3 className="food-list-head">Recent</h3>
                  <ul className="food-list">
                    {recentFoods.slice(0, 12).map((f) => (
                      <FoodRow key={f.id} food={f} onPick={pick} />
                    ))}
                  </ul>
                </>
              )}
              {myFoods.length > 0 && (
                <>
                  <h3 className="food-list-head">My foods and recipes</h3>
                  <ul className="food-list">
                    {myFoods.map((f) => (
                      <FoodRow key={f.id} food={f} onPick={pick} />
                    ))}
                  </ul>
                </>
              )}
              {!recentFoods.length && !myFoods.length && (
                <p className="muted empty-copy">
                  Search a food, scan a packaged one, or quick-add the calories. Foods you use show up here.
                </p>
              )}
            </>
          ) : (
            <>
              {local.length > 0 && (
                <ul className="food-list">
                  {local.map((f) => (
                    <FoodRow key={f.id} food={f} onPick={pick} />
                  ))}
                </ul>
              )}
              {!online && (
                <button className="text-button food-online" onClick={searchOnline} disabled={busy}>
                  {local.length ? "Not here? " : ""}Search the USDA database for “{query.trim()}”
                </button>
              )}
              {online?.error && <p className="form-error">{online.error}</p>}
              {online?.foods && (
                <>
                  <h3 className="food-list-head">USDA database</h3>
                  {online.foods.length ? (
                    <ul className="food-list">
                      {online.foods.map((f) => (
                        <FoodRow key={f.id} food={f} onPick={pick} />
                      ))}
                    </ul>
                  ) : (
                    <p className="muted empty-copy">Nothing found. Try fewer words, or quick add.</p>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}

      {view === "scan" && <BarcodeScanner onCode={onBarcode} onCancel={() => setView("search")} />}

      {view === "amount" && picked && (
        <AmountStep
          food={picked}
          mealId={mealId}
          setMealId={setMealId}
          date={date}
          onBack={() => setView("search")}
          onAdd={(amount, unit) => onAdd(picked, amount, unit, mealId)}
        />
      )}

      {view === "quick" && (
        <QuickAdd
          mealLabel={mealLabel}
          onBack={() => setView("search")}
          onAdd={(food) => onAdd(food, 1, "serving", mealId)}
        />
      )}

      {view === "create" && (
        <CreateFood
          barcode={notFound}
          onBack={() => setView("search")}
          onSave={(food) => {
            onSaveFood(food);
            setNotFound(null);
            pick(food);
          }}
        />
      )}
    </Sheet>
  );
}

function AmountStep({ food, mealId, setMealId, onBack, onAdd }) {
  const units = unitsFor(food);
  const init = defaultAmount(food);
  const [amount, setAmount] = useState(String(init.amount));
  const [unit, setUnit] = useState(init.unit);
  const inputRef = useRef(null);
  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
    inputRef.current?.select();
  }, []);
  const m = macrosFor(food, amount, unit);

  return (
    <div className="amount-step">
      <div className="amount-food">
        <p className="amount-name">{food.name}</p>
        {food.brand && <p className="muted amount-brand">{food.brand}</p>}
        {food.serving?.label && (
          <p className="muted amount-brand">
            1 serving = {food.serving.label}
            {food.serving.grams && !/\d\s*g\b/i.test(food.serving.label)
              ? ` (${Math.round(food.serving.grams)} g)`
              : ""}
          </p>
        )}
      </div>

      <div className="amount-row">
        <label className="sr-only" htmlFor="food-amount">
          Amount
        </label>
        <input
          ref={inputRef}
          id="food-amount"
          className="form-input amount-input num"
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        {units.length > 1 ? (
          <div className="segmented" role="radiogroup" aria-label="Unit">
            {units.map((u) => (
              <button
                key={u}
                type="button"
                role="radio"
                aria-checked={unit === u}
                className={`segmented-btn${unit === u ? " is-on" : ""}`}
                onClick={() => {
                  if (u === unit) return;
                  // Keep the same quantity of food when switching units.
                  const grams = macrosFor(food, amount, unit)?.grams;
                  if (grams && u === "g") setAmount(String(Math.round(grams)));
                  else if (grams && u === "oz") setAmount(String(Math.round((grams / 28.3495) * 10) / 10));
                  else if (grams && u === "serving" && food.serving?.grams)
                    setAmount(String(Math.round((grams / food.serving.grams) * 100) / 100));
                  setUnit(u);
                }}
              >
                {u === "serving" ? "serving" : u}
              </button>
            ))}
          </div>
        ) : (
          <span className="amount-unit muted">{units[0] === "serving" ? "serving" : units[0]}</span>
        )}
      </div>

      <div className="amount-macros" aria-live="polite">
        <p className="amount-kcal">
          <span className="num">{m ? m.kcal : "–"}</span> <span className="hero-unit">kcal</span>
        </p>
        <p className="muted num">{m ? `Protein ${m.p} g · Carbs ${m.c} g · Fat ${m.f} g` : "Enter an amount"}</p>
      </div>

      <div className="segmented meal-pick" role="radiogroup" aria-label="Meal">
        {MEALS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={mealId === x.id}
            className={`segmented-btn${mealId === x.id ? " is-on" : ""}`}
            onClick={() => setMealId(x.id)}
          >
            {x.label}
          </button>
        ))}
      </div>

      <div className="sheet-actions">
        <button className="link-button neutral" onClick={onBack}>
          Back
        </button>
        <button className="primary-button" disabled={!m} onClick={() => onAdd(Number(amount), unit)}>
          Add
        </button>
      </div>
    </div>
  );
}

function NumberField({ id, label, value, onChange, suffix, required }) {
  return (
    <div className="form-field">
      <label className="form-label" htmlFor={id}>
        {label}
        {!required && <span className="muted"> (optional)</span>}
      </label>
      <div className="input-suffix">
        <input
          id={id}
          className="form-input"
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <span className="input-suffix-text" aria-hidden="true">
          {suffix}
        </span>
      </div>
    </div>
  );
}

function QuickAdd({ mealLabel, onBack, onAdd }) {
  const [name, setName] = useState("");
  const [kcal, setKcal] = useState("");
  const [p, setP] = useState("");
  const [c, setC] = useState("");
  const [f, setF] = useState("");
  const ok = Number(kcal) > 0;
  return (
    <form
      className="amount-step"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onAdd(quickFood(name, { kcal, p, c, f }));
      }}
    >
      <div className="form-field">
        <label className="form-label" htmlFor="qa-name">
          Name <span className="muted">(optional)</span>
        </label>
        <input
          id="qa-name"
          className="form-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Restaurant lunch"
        />
      </div>
      <NumberField id="qa-kcal" label="Calories" value={kcal} onChange={setKcal} suffix="kcal" required />
      <div className="form-row form-row-3">
        <NumberField id="qa-p" label="Protein" value={p} onChange={setP} suffix="g" />
        <NumberField id="qa-c" label="Carbs" value={c} onChange={setC} suffix="g" />
        <NumberField id="qa-f" label="Fat" value={f} onChange={setF} suffix="g" />
      </div>
      <div className="sheet-actions">
        <button type="button" className="link-button neutral" onClick={onBack}>
          Back
        </button>
        <button className="primary-button" type="submit" disabled={!ok}>
          Add to {mealLabel}
        </button>
      </div>
    </form>
  );
}

// A food from a label: numbers per serving, plus the serving's weight when
// known (then it can also be logged in grams).
function CreateFood({ barcode, onBack, onSave }) {
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [servingLabel, setServingLabel] = useState("");
  const [grams, setGrams] = useState("");
  const [kcal, setKcal] = useState("");
  const [p, setP] = useState("");
  const [c, setC] = useState("");
  const [f, setF] = useState("");
  const ok = name.trim() && Number(kcal) >= 0 && kcal !== "";
  function save(e) {
    e.preventDefault();
    if (!ok) return;
    const g = Number(grams);
    const perServing = {
      kcal: Math.round(Number(kcal)),
      p: Number(p) || 0,
      c: Number(c) || 0,
      f: Number(f) || 0,
      fib: 0,
    };
    const food = {
      id: barcode ? `off-${barcode}` : `my-${Date.now().toString(36)}`,
      source: "custom",
      name: name.trim(),
      brand: brand.trim() || undefined,
      barcode: barcode || undefined,
      perServing,
      serving: {
        label: servingLabel.trim() || (g > 0 ? `${g} g` : "1 serving"),
        grams: g > 0 ? g : undefined,
      },
    };
    if (g > 0) {
      food.per100 = Object.fromEntries(
        Object.entries(perServing).map(([k, v]) => [k, Math.round(((v * 100) / g) * 10) / 10]),
      );
    }
    onSave(food);
  }
  return (
    <form className="amount-step" onSubmit={save}>
      {barcode && (
        <p className="muted sheet-copy">
          Barcode <span className="num">{barcode}</span>. Copy the numbers from the nutrition label.
        </p>
      )}
      <div className="form-field">
        <label className="form-label" htmlFor="cf-name">
          Name
        </label>
        <input id="cf-name" className="form-input" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="form-field">
        <label className="form-label" htmlFor="cf-brand">
          Brand <span className="muted">(optional)</span>
        </label>
        <input id="cf-brand" className="form-input" value={brand} onChange={(e) => setBrand(e.target.value)} />
      </div>
      <div className="form-row">
        <div className="form-field">
          <label className="form-label" htmlFor="cf-serving">
            Serving <span className="muted">(optional)</span>
          </label>
          <input
            id="cf-serving"
            className="form-input"
            value={servingLabel}
            onChange={(e) => setServingLabel(e.target.value)}
            placeholder="1 scoop"
          />
        </div>
        <NumberField id="cf-grams" label="Weighs" value={grams} onChange={setGrams} suffix="g" />
      </div>
      <NumberField id="cf-kcal" label="Calories per serving" value={kcal} onChange={setKcal} suffix="kcal" required />
      <div className="form-row form-row-3">
        <NumberField id="cf-p" label="Protein" value={p} onChange={setP} suffix="g" />
        <NumberField id="cf-c" label="Carbs" value={c} onChange={setC} suffix="g" />
        <NumberField id="cf-f" label="Fat" value={f} onChange={setF} suffix="g" />
      </div>
      <div className="sheet-actions">
        <button type="button" className="link-button neutral" onClick={onBack}>
          Back
        </button>
        <button className="primary-button" type="submit" disabled={!ok}>
          Save food
        </button>
      </div>
    </form>
  );
}
