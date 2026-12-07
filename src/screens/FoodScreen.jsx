import { useRef, useState } from "react";
import Icon from "../components/Icon.jsx";
import Sheet from "../components/Sheet.jsx";
import AddFoodSheet from "../components/AddFoodSheet.jsx";
import { MEALS, amountText, dayOf, makeEntry, makeRecipe, totals } from "../lib/nutrition.js";
import { addDays } from "../lib/dates.js";
import { todayISO } from "../lib/doseCalc.js";
import { newId } from "../lib/protocol.js";

const fmt = (n) => Math.round(n).toLocaleString();

function dateTitle(date, today) {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

// The day's food: totals against your targets, the four meals, copy
// yesterday, and the "day complete" mark the calorie estimate relies on.
export default function FoodScreen({
  foodlog,
  setFoodlog,
  myFoods,
  setMyFoods,
  recentFoods,
  setRecentFoods,
  settings,
  onToast,
  openMeal,
  onOpenMealDone,
}) {
  const today = todayISO();
  const [date, setDate] = useState(today);
  const [adding, setAdding] = useState(openMeal ?? null); // meal id
  const day = dayOf(foodlog, date);
  const t = totals(day.entries);
  const yesterday = dayOf(foodlog, addDays(date, -1));

  const patchDay = (fn) =>
    setFoodlog((prev) => {
      const cur = prev[date] ?? { entries: [], complete: false };
      return { ...prev, [date]: fn(cur) };
    });

  function addFood(food, amount, unit, meal) {
    const entry = makeEntry(food, amount, unit, { meal, id: newId("food"), at: new Date().toISOString() });
    if (!entry) return;
    patchDay((d) => ({ ...d, entries: [...d.entries, entry] }));
    if (food.source !== "quick") {
      setRecentFoods((prev) => [food, ...prev.filter((f) => f.id !== food.id)].slice(0, 40));
    }
    setAdding(null);
    onOpenMealDone?.();
    onToast(`${food.name} added · ${entry.kcal} kcal`);
  }

  function remove(entry) {
    patchDay((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== entry.id) }));
    onToast(`Removed ${entry.name}`, () =>
      patchDay((d) => (d.entries.some((e) => e.id === entry.id) ? d : { ...d, entries: [...d.entries, entry] })),
    );
  }

  function copyYesterday() {
    const copies = yesterday.entries.map((e) => ({ ...e, id: newId("food"), at: new Date().toISOString() }));
    patchDay((d) => ({ ...d, entries: [...d.entries, ...copies] }));
    onToast(`Copied ${copies.length} item${copies.length === 1 ? "" : "s"} from ${date === today ? "yesterday" : "the day before"}`, () =>
      patchDay((d) => ({ ...d, entries: d.entries.filter((e) => !copies.some((c) => c.id === e.id)) })),
    );
  }

  const [naming, setNaming] = useState(null); // { meal, entries }
  function saveRecipe(name, servings) {
    const recipe = makeRecipe(name, naming.entries, servings, newId("recipe"));
    setMyFoods((prev) => [recipe, ...prev]);
    setNaming(null);
    onToast(`Saved “${recipe.name}” · ${recipe.perServing.kcal} kcal a serving`);
  }

  const kcalTarget = Number(settings.calorieTarget) || null;
  const proteinTarget = Number(settings.proteinTarget) || null;
  const left = kcalTarget ? kcalTarget - t.kcal : null;

  return (
    <div className="food">
      <div className="date-nav">
        <button className="icon-btn" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day">
          <Icon name="chevronLeft" />
        </button>
        <h2 className="date-nav-title">{dateTitle(date, today)}</h2>
        <button
          className="icon-btn"
          onClick={() => setDate(addDays(date, 1))}
          disabled={date >= today}
          aria-label="Next day"
        >
          <Icon name="chevronRight" />
        </button>
      </div>

      <section className="card food-summary" aria-label="Day totals">
        <p className="hero-number">
          <span className="num">{fmt(t.kcal)}</span>
          <span className="hero-unit">kcal</span>
        </p>
        <p className="hero-caption muted">
          {kcalTarget ? (
            left >= 0 ? (
              <>
                of <span className="num">{fmt(kcalTarget)}</span> · <span className="num">{fmt(left)}</span> left
              </>
            ) : (
              <>
                of <span className="num">{fmt(kcalTarget)}</span> · <span className="num">{fmt(-left)}</span> over
              </>
            )
          ) : (
            "eaten · set a calorie target in Settings"
          )}
        </p>
        {kcalTarget && (
          <div className="meter" aria-hidden="true">
            <span className="meter-fill" style={{ width: `${Math.min(100, (t.kcal / kcalTarget) * 100)}%` }} />
          </div>
        )}
        <dl className="macro-row">
          <div>
            <dt className="muted">Protein</dt>
            <dd className="num">
              {Math.round(t.p)}
              {proteinTarget ? <span className="muted"> / {proteinTarget}</span> : ""} g
            </dd>
          </div>
          <div>
            <dt className="muted">Carbs</dt>
            <dd className="num">{Math.round(t.c)} g</dd>
          </div>
          <div>
            <dt className="muted">Fat</dt>
            <dd className="num">{Math.round(t.f)} g</dd>
          </div>
          <div>
            <dt className="muted">Fiber</dt>
            <dd className="num">{Math.round(t.fib)} g</dd>
          </div>
        </dl>
        {proteinTarget && (
          <div className="meter meter-protein" aria-hidden="true">
            <span className="meter-fill" style={{ width: `${Math.min(100, (t.p / proteinTarget) * 100)}%` }} />
          </div>
        )}
      </section>

      {day.entries.length === 0 && yesterday.entries.length > 0 && (
        <button className="secondary-button full copy-yesterday" onClick={copyYesterday}>
          Copy {date === today ? "yesterday" : "the day before"} ({yesterday.entries.length} item
          {yesterday.entries.length === 1 ? "" : "s"}, {fmt(totals(yesterday.entries).kcal)} kcal)
        </button>
      )}

      {MEALS.map((meal) => {
        const entries = day.entries.filter((e) => e.meal === meal.id);
        const mt = totals(entries);
        return (
          <section key={meal.id} className="today-section meal" aria-labelledby={`meal-${meal.id}`}>
            <div className="meal-head">
              <h2 id={`meal-${meal.id}`} className="today-section-title">
                {meal.label}
              </h2>
              {entries.length > 0 && <span className="muted num meal-kcal">{fmt(mt.kcal)} kcal</span>}
            </div>
            <div className="card group-card">
              {entries.map((e) => (
                <div key={e.id} className="group-row food-row">
                  <span className="group-text">
                    <span className="food-name">{e.name}</span>
                    <span className="muted group-sub num">
                      {amountText(e)} · P {Math.round(e.p)} g
                    </span>
                  </span>
                  <span className="food-kcal num">{e.kcal}</span>
                  <button className="icon-btn" onClick={() => remove(e)} aria-label={`Remove ${e.name}`}>
                    <Icon name="trash" size={20} />
                  </button>
                </div>
              ))}
              <div className="group-row meal-add-row">
                <button className="link-button" onClick={() => setAdding(meal.id)}>
                  <Icon name="plus" size={18} /> Add food
                </button>
                {entries.length >= 2 && (
                  <button className="text-button" onClick={() => setNaming({ meal: meal.id, entries })}>
                    Save as recipe
                  </button>
                )}
              </div>
            </div>
          </section>
        );
      })}

      <section className="card complete-card">
        <label className="switch-row" htmlFor="day-complete">
          <span>
            <span className="switch-title">Day complete</span>
            <span className="muted switch-copy">
              Turn on once everything you ate {date === today ? "today" : "that day"} is logged. Only complete days
              count toward your calorie-burn estimate on Progress.
            </span>
          </span>
          <input
            id="day-complete"
            className="switch"
            type="checkbox"
            role="switch"
            checked={!!day.complete}
            onChange={(e) => patchDay((d) => ({ ...d, complete: e.target.checked }))}
          />
        </label>
      </section>

      {naming && (
        <RecipeSheet
          mealLabel={MEALS.find((m) => m.id === naming.meal).label}
          entries={naming.entries}
          onSave={saveRecipe}
          onClose={() => setNaming(null)}
        />
      )}

      {adding && (
        <AddFoodSheet
          meal={adding}
          date={date}
          myFoods={myFoods}
          recentFoods={recentFoods}
          usdaKey={settings.usdaKey}
          onAdd={addFood}
          onSaveFood={(food) => setMyFoods((prev) => [food, ...prev.filter((f) => f.id !== food.id)])}
          onClose={() => {
            setAdding(null);
            onOpenMealDone?.();
          }}
        />
      )}
    </div>
  );
}

function RecipeSheet({ mealLabel, entries, onSave, onClose }) {
  const [name, setName] = useState(`My ${mealLabel.toLowerCase()}`);
  const [servings, setServings] = useState("1");
  const nameRef = useRef(null);
  const total = totals(entries);
  const n = Math.max(1, Number(servings) || 1);
  return (
    <Sheet title="Save as recipe" onClose={onClose} initialFocus={nameRef} closeLabel="Close: save as recipe">
      <form
        className="amount-step"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onSave(name.trim(), n);
        }}
      >
        <p className="muted sheet-copy">
          {entries.length} items from {mealLabel.toLowerCase()}, <span className="num">{fmt(total.kcal)}</span> kcal in
          all. Next time, add it in one tap from My foods.
        </p>
        <div className="form-field">
          <label className="form-label" htmlFor="recipe-name">
            Name
          </label>
          <input
            ref={nameRef}
            id="recipe-name"
            className="form-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="recipe-servings">
            Makes how many servings?
          </label>
          <input
            id="recipe-servings"
            className="form-input"
            type="number"
            inputMode="numeric"
            min="1"
            step="1"
            value={servings}
            onChange={(e) => setServings(e.target.value)}
          />
          <p className="form-hint muted">
            One serving: <span className="num">{fmt(total.kcal / n)}</span> kcal,{" "}
            <span className="num">{Math.round(total.p / n)}</span> g protein
          </p>
        </div>
        <div className="sheet-actions">
          <button type="button" className="link-button neutral" onClick={onClose}>
            Cancel
          </button>
          <button className="primary-button" type="submit" disabled={!name.trim()}>
            Save recipe
          </button>
        </div>
      </form>
    </Sheet>
  );
}
