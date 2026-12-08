import { useEffect, useMemo, useRef, useState } from "react";
import Sheet from "./Sheet.jsx";
import Icon from "./Icon.jsx";
import BarcodeScanner from "./BarcodeScanner.jsx";
import {
  MEALS,
  foodLine,
  loadFoods,
  macrosFor,
  quickFood,
  searchFoods,
  servingOptions,
  startingAmount,
} from "../lib/nutrition.js";
import { lookupBarcode, searchUsda } from "../lib/foodApi.js";
import { aiAvailable, aiMeal, photoForAi } from "../lib/ai.js";

const TABS = [
  { id: "history", label: "History" },
  { id: "meals", label: "My meals" },
  { id: "foods", label: "My foods" },
];

// A food in a list: tap the row for the detail page, or + to log it at the
// amount you used last time (one serving or 100 g the first time).
function FoodRow({ food, onPick, onQuick }) {
  return (
    <li className="pick-row">
      <button className="pick-main" onClick={() => onPick(food)}>
        <span className="pick-name">{food.name}</span>
        <span className="muted pick-sub num">{foodLine(food)}</span>
      </button>
      <button className="pick-add" onClick={() => onQuick(food)} aria-label={`Log ${food.name}: ${foodLine(food)}`}>
        <Icon name="plus" size={22} />
      </button>
    </li>
  );
}

function MealSelect({ mealId, setMealId, id }) {
  return (
    <label className="meal-select" htmlFor={id}>
      <span aria-hidden="true">{MEALS.find((m) => m.id === mealId)?.label}</span>
      <select id={id} value={mealId} onChange={(e) => setMealId(e.target.value)} aria-label="Meal">
        {MEALS.map((m) => (
          <option key={m.id} value={m.id}>
            {m.label}
          </option>
        ))}
      </select>
      <Icon name="chevronDown" size={18} />
    </label>
  );
}

// Log food to a meal, as a full-screen page: search (yours, the offline USDA
// list, then online USDA on request), History / My meals / My foods, and
// tiles for barcode, describe (AI), quick add and a new food.
export default function AddFoodSheet({
  meal,
  myFoods,
  recentFoods,
  usdaKey,
  connection,
  onAdd,
  onAddMany,
  onSaveFood,
  onClose,
}) {
  const [view, setView] = useState("pick"); // pick | detail | scan | quick | create | describe
  const [tab, setTab] = useState("history");
  const [query, setQuery] = useState("");
  const [online, setOnline] = useState(null); // { query, foods } | { query, error }
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState(null);
  const [mealId, setMealId] = useState(meal);
  const [notFound, setNotFound] = useState(null); // barcode with no product
  const searchRef = useRef(null);
  const abortRef = useRef(null);
  useEffect(() => () => abortRef.current?.abort(), []);
  // The offline list (about 7,300 foods) loads when this page opens.
  const [offline, setOffline] = useState(null);
  useEffect(() => {
    let live = true;
    loadFoods()
      .then((foods) => live && setOffline(foods))
      .catch(() => live && setOffline([]));
    return () => {
      live = false;
    };
  }, []);
  const canDescribe = aiAvailable(connection);

  const mealLabel = MEALS.find((m) => m.id === mealId)?.label ?? "Snacks";
  const local = useMemo(() => {
    if (!query.trim()) return [];
    const mine = searchFoods([...myFoods, ...recentFoods.filter((r) => !myFoods.some((m) => m.id === r.id))], query, 8);
    const generic = offline ? searchFoods(offline, query, 30).filter((g) => !mine.some((m) => m.id === g.id)) : [];
    return [...mine, ...generic];
  }, [query, myFoods, recentFoods, offline]);

  const tabFoods =
    tab === "history"
      ? recentFoods
      : tab === "meals"
        ? myFoods.filter((f) => f.source === "recipe")
        : myFoods.filter((f) => f.source !== "recipe");

  function pick(food) {
    setPicked(food);
    setView("detail");
  }

  function quick(food) {
    const { key, count } = startingAmount(food);
    const o = servingOptions(food).find((x) => x.key === key);
    onAdd(food, count * o.per, o.unit, mealId, { keepOpen: true });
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
      // Ranked like the offline list; anything USDA matched on other words goes last.
      const ranked = searchFoods(foods, q, foods.length);
      setOnline({ query: q, foods: [...ranked, ...foods.filter((f) => !ranked.includes(f))] });
    } catch (err) {
      if (err?.name !== "AbortError") setOnline({ query: q, error: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function onBarcode(code) {
    setView("pick");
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

  const back = () => setView("pick");
  const titles = {
    detail: "Add food",
    scan: "Scan a barcode",
    quick: "Quick add",
    create: "New food",
    describe: "Describe a meal",
  };

  return (
    <Sheet
      page
      title={view === "pick" ? `Log food to ${mealLabel}` : titles[view]}
      onClose={onClose}
      onBack={view === "pick" ? onClose : back}
      backLabel={view === "pick" ? "Close: log food" : "Back to food search"}
      initialFocus={view === "pick" ? searchRef : undefined}
      headerCenter={
        view === "pick" ? <MealSelect id="pick-meal" mealId={mealId} setMealId={setMealId} /> : null
      }
    >
      {view === "pick" && (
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

          {!query.trim() && (
            <div className="pick-tabs" role="tablist" aria-label="Your foods">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={tab === t.id}
                  className={`pick-tab${tab === t.id ? " is-on" : ""}`}
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}

          <div className={`pick-tiles${canDescribe ? " has-4" : ""}`}>
            <button className="pick-tile" onClick={() => setView("scan")}>
              <Icon name="scan" size={24} />
              Barcode
            </button>
            {canDescribe && (
              <button className="pick-tile" onClick={() => setView("describe")}>
                <Icon name="sparkle" size={24} />
                Describe
              </button>
            )}
            <button className="pick-tile" onClick={() => setView("quick")}>
              <Icon name="plus" size={24} />
              Quick add
            </button>
            <button className="pick-tile" onClick={() => setView("create")}>
              <Icon name="pencil" size={24} />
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
            <div role="tabpanel" aria-label={TABS.find((t) => t.id === tab).label}>
              {tab === "history" && tabFoods.length > 0 && <h3 className="food-list-head">Recently logged</h3>}
              {tabFoods.length > 0 ? (
                <ul className="pick-list">
                  {tabFoods.slice(0, 40).map((f) => (
                    <FoodRow key={f.id} food={f} onPick={pick} onQuick={quick} />
                  ))}
                </ul>
              ) : (
                <p className="muted empty-copy">
                  {tab === "history"
                    ? "Foods you log show up here, ready to add again with one tap."
                    : tab === "meals"
                      ? "Save a meal with two or more foods as a recipe (on the Food page) and it shows up here."
                      : "Foods you add from a label show up here."}
                </p>
              )}
            </div>
          ) : (
            <>
              {local.length > 0 && (
                <ul className="pick-list">
                  {local.map((f) => (
                    <FoodRow key={f.id} food={f} onPick={pick} onQuick={quick} />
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
                    <ul className="pick-list">
                      {online.foods.map((f) => (
                        <FoodRow key={f.id} food={f} onPick={pick} onQuick={quick} />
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

      {view === "scan" && <BarcodeScanner onCode={onBarcode} onCancel={back} />}

      {view === "detail" && picked && (
        <FoodDetail
          food={picked}
          mealId={mealId}
          setMealId={setMealId}
          onLog={(amount, unit) => onAdd(picked, amount, unit, mealId)}
        />
      )}

      {view === "quick" && (
        <QuickAdd mealLabel={mealLabel} onBack={back} onAdd={(food) => onAdd(food, 1, "serving", mealId)} />
      )}

      {view === "create" && (
        <CreateFood
          barcode={notFound}
          onBack={back}
          onSave={(food) => {
            onSaveFood(food);
            setNotFound(null);
            pick(food);
          }}
        />
      )}

      {view === "describe" && (
        <Describe connection={connection} mealLabel={mealLabel} onBack={back} onLog={(foods) => onAddMany(foods, mealId)} />
      )}
    </Sheet>
  );
}

// ----- Food detail ------------------------------------------------------------------

const MACRO_COLORS = { p: "var(--macro-p)", c: "var(--macro-c)", f: "var(--macro-f)" };

// Calories in the middle, the ring split by where they come from.
function MacroRing({ m }) {
  const parts = [
    { k: "c", kcal: m ? m.c * 4 : 0 },
    { k: "f", kcal: m ? m.f * 9 : 0 },
    { k: "p", kcal: m ? m.p * 4 : 0 },
  ];
  const sum = parts.reduce((a, b) => a + b.kcal, 0);
  const r = 44;
  const C = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg className="macro-ring" viewBox="0 0 108 108" aria-hidden="true">
      <circle cx="54" cy="54" r={r} className="macro-ring-track" />
      {sum > 0 &&
        parts.map((x) => {
          const len = (x.kcal / sum) * C;
          const el = (
            <circle
              key={x.k}
              cx="54"
              cy="54"
              r={r}
              fill="none"
              stroke={MACRO_COLORS[x.k]}
              strokeWidth="9"
              strokeDasharray={`${Math.max(0, len - 3)} ${C}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 54 54)"
              strokeLinecap="round"
            />
          );
          offset += len;
          return el;
        })}
    </svg>
  );
}

// Change the amount (or meal) of food you already logged: the same detail page,
// opened on what you logged, with Save instead of Log.
export function EditFoodSheet({ entry, food, onSave, onRemove, onClose }) {
  const [mealId, setMealId] = useState(entry.meal);
  return (
    <Sheet page title="Edit food" onClose={onClose} onBack={onClose} backLabel="Back to food diary">
      <FoodDetail
        food={food}
        mealId={mealId}
        setMealId={setMealId}
        submitLabel="Save"
        onLog={(amount, unit) => onSave(food, amount, unit, mealId)}
      />
      <button className="text-button danger detail-remove" onClick={onRemove}>
        Remove from {MEALS.find((m) => m.id === entry.meal)?.label.toLowerCase()}
      </button>
    </Sheet>
  );
}

function FoodDetail({ food, mealId, setMealId, onLog, submitLabel }) {
  const options = servingOptions(food);
  const start = startingAmount(food);
  const [key, setKey] = useState(start.key);
  const [count, setCount] = useState(String(start.count));
  const opt = options.find((o) => o.key === key) ?? options[0];
  const m = macrosFor(food, Number(count) * opt.per, opt.unit);
  const total = m ? m.p * 4 + m.c * 4 + m.f * 9 : 0;
  const pct = (v) => (total > 0 ? `${Math.round((v / total) * 100)}%` : "–");

  function changeOption(nextKey) {
    const next = options.find((o) => o.key === nextKey);
    // Keep the same amount of food when the measure changes.
    const grams = macrosFor(food, Number(count) * opt.per, opt.unit)?.grams;
    const per = macrosFor(food, next.per, next.unit)?.grams;
    if (grams && per) {
      const n = grams / per;
      setCount(String(next.unit === "g" && next.per === 1 ? Math.round(n) : Math.round(n * 100) / 100));
    }
    setKey(nextKey);
  }

  const log = () => m && onLog(Number(count) * opt.per, opt.unit);

  return (
    <form
      className="food-detail"
      onSubmit={(e) => {
        e.preventDefault();
        log();
      }}
    >
      <div className="detail-title">
        <p className="detail-name">{food.name}</p>
        {food.brand && <p className="muted detail-brand">{food.brand}</p>}
      </div>

      <div className="card group-card detail-fields">
        <div className="group-row detail-row">
          <label htmlFor="fd-serving">Serving size</label>
          <select id="fd-serving" className="detail-input" value={key} onChange={(e) => changeOption(e.target.value)}>
            {options.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="group-row detail-row">
          <label htmlFor="fd-count">{opt.count === "Servings" ? "Number of servings" : opt.count}</label>
          <input
            id="fd-count"
            className="detail-input num"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={count}
            onChange={(e) => setCount(e.target.value)}
            onFocus={(e) => e.target.select()}
          />
        </div>
        <div className="group-row detail-row">
          <label htmlFor="fd-meal">Meal</label>
          <select id="fd-meal" className="detail-input" value={mealId} onChange={(e) => setMealId(e.target.value)}>
            {MEALS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="detail-macros" aria-live="polite">
        <div className="detail-ring">
          <MacroRing m={m} />
          <p className="detail-kcal">
            <span className="num">{m ? m.kcal : "–"}</span>
            <span className="muted">kcal</span>
          </p>
        </div>
        {[
          { k: "c", label: "Carbs", v: m?.c, kcal: (m?.c ?? 0) * 4 },
          { k: "f", label: "Fat", v: m?.f, kcal: (m?.f ?? 0) * 9 },
          { k: "p", label: "Protein", v: m?.p, kcal: (m?.p ?? 0) * 4 },
        ].map((x) => (
          <div key={x.k} className="detail-macro">
            <span className="detail-pct num" style={{ color: MACRO_COLORS[x.k] }}>
              {pct(x.kcal)}
            </span>
            <span className="detail-grams num">{m ? `${x.v} g` : "–"}</span>
            <span className="muted">{x.label}</span>
          </div>
        ))}
      </div>

      <button className="primary-button full" type="submit" disabled={!m}>
        {submitLabel ?? `Log to ${MEALS.find((x) => x.id === mealId)?.label}`}
      </button>
    </form>
  );
}

// ----- Describe (AI) ---------------------------------------------------------------------

// Say or type what you ate, optionally with a photo; the AI lists the foods
// with weights, and you confirm (and fix) them before anything is logged.
function Describe({ connection, mealLabel, onBack, onLog }) {
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null); // { items, assumptions }
  const [grams, setGrams] = useState({});
  const [skip, setSkip] = useState({});
  const textRef = useRef(null);
  useEffect(() => textRef.current?.focus({ preventScroll: true }), []);

  async function estimate() {
    setBusy(true);
    setError(null);
    try {
      const r = await aiMeal(connection, { text, image: photo ? { media_type: photo.media_type, data: photo.data } : null });
      if (r.error) setError(r.error);
      if (!r.items?.length) {
        if (!r.error) setError("No foods found. Add a few words about what's on the plate.");
        return;
      }
      setResult(r);
      setGrams(Object.fromEntries(r.items.map((i) => [i.id, String(i.grams)])));
      setSkip({});
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    const chosen = result.items.filter((i) => !skip[i.id] && Number(grams[i.id]) > 0);
    const kcal = (i) => macrosFor(i, Number(grams[i.id]), "g")?.kcal ?? 0;
    return (
      <div className="describe">
        <p className="muted sheet-copy">
          Check the foods and weights, then log. Untick anything that&apos;s wrong.
          {result.assumptions ? ` ${result.assumptions}` : ""}
        </p>
        <ul className="card group-card review-list">
          {result.items.map((i) => (
            <li key={i.id} className="group-row review-row">
              <input
                type="checkbox"
                className="check"
                checked={!skip[i.id]}
                onChange={(e) => setSkip((s) => ({ ...s, [i.id]: !e.target.checked }))}
                aria-label={`Include ${i.name}`}
              />
              <span className="group-text">
                <span className="food-name">{i.name}</span>
                <span className="muted group-sub num">
                  {kcal(i)} kcal{i.check ? " · check this one" : ""}
                </span>
              </span>
              <span className="review-grams">
                <input
                  className="form-input num"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={grams[i.id] ?? ""}
                  onChange={(e) => setGrams((g) => ({ ...g, [i.id]: e.target.value }))}
                  aria-label={`${i.name}, grams`}
                />
                <span className="muted">g</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="sheet-actions">
          <button className="link-button neutral" onClick={() => setResult(null)}>
            Start over
          </button>
          <button
            className="primary-button"
            disabled={!chosen.length}
            onClick={() => onLog(chosen.map((i) => ({ food: i, amount: Number(grams[i.id]), unit: "g" })))}
          >
            Log {chosen.length} to {mealLabel}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="describe"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim() || photo) estimate();
      }}
    >
      <div className="form-field">
        <label className="form-label" htmlFor="describe-text">
          What did you eat?
        </label>
        <textarea
          ref={textRef}
          id="describe-text"
          className="form-input describe-text"
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="2 eggs, a slice of toast with butter, black coffee"
        />
        <p className="form-hint muted">Tap the microphone on the keyboard to say it instead.</p>
      </div>
      <div className="describe-photo">
        {photo ? (
          <>
            <img src={photo.preview} alt="Your meal" />
            <button type="button" className="link-button neutral" onClick={() => setPhoto(null)}>
              Remove photo
            </button>
          </>
        ) : (
          <label className="secondary-button photo-pick">
            <Icon name="camera" size={20} /> Add a photo
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  setPhoto(await photoForAi(f));
                } catch {
                  setError("Couldn't read that photo.");
                }
              }}
            />
          </label>
        )}
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="sheet-actions">
        <button type="button" className="link-button neutral" onClick={onBack}>
          Back
        </button>
        <button className="primary-button" type="submit" disabled={busy || (!text.trim() && !photo)}>
          {busy ? "Estimating…" : "Estimate"}
        </button>
      </div>
      <p className="muted card-note">
        Sent to your Worker and Anthropic&apos;s AI to estimate. Estimates can be off; you check them before anything
        is logged.
      </p>
    </form>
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
