import { useRef, useState } from "react";
import Icon from "../components/Icon.jsx";
import Sheet from "../components/Sheet.jsx";
import AddFoodSheet, { EditFoodSheet } from "../components/AddFoodSheet.jsx";
import { MEALS, amountText, dayOf, foodForEntry, genericFoods, makeEntry, makeRecipe, totals } from "../lib/nutrition.js";
import { addDays } from "../lib/dates.js";
import { todayISO } from "../lib/doseCalc.js";
import { newId } from "../lib/protocol.js";

const fmt = (n) => Math.round(n).toLocaleString();
const MEAL_ICON = { breakfast: "mealBreakfast", lunch: "mealLunch", dinner: "mealDinner", snacks: "mealSnack" };
const WEEKDAY = ["S", "M", "T", "W", "T", "F", "S"];
let GENERIC = null; // the offline list, built the first time a food is edited

function dateTitle(date, today) {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

function weekdayName(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "long" });
}

// The last time in the past week this meal had food, for "Log it again".
function lastMeal(foodlog, date, mealId) {
  for (let i = 1; i <= 7; i++) {
    const d = addDays(date, -i);
    const entries = (foodlog?.[d]?.entries ?? []).filter((e) => e.meal === mealId);
    if (entries.length) return { date: d, entries };
  }
  return null;
}

function Meter({ value, target, label }) {
  const pct = target ? Math.min(100, (value / target) * 100) : 0;
  return (
    <div className="meter" role="img" aria-label={label}>
      <span className="meter-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

// The day's food, laid out like a food diary: a week strip, calories and
// macros against your targets, then each meal with a Log button. A meal you
// had in the last week can be logged again in one tap.
export default function FoodScreen({
  foodlog,
  setFoodlog,
  myFoods,
  setMyFoods,
  recentFoods,
  setRecentFoods,
  settings,
  connection,
  onToast,
  openMeal,
  onOpenMealDone,
}) {
  const today = todayISO();
  const [date, setDate] = useState(today);
  const [adding, setAdding] = useState(openMeal ?? null); // meal id
  const day = dayOf(foodlog, date);
  const t = totals(day.entries);

  const patchDay = (fn) =>
    setFoodlog((prev) => {
      const cur = prev[date] ?? { entries: [], complete: false };
      return { ...prev, [date]: fn(cur) };
    });

  function remember(food, amount, unit) {
    if (food.source === "quick" || food.source === "ai") return;
    setRecentFoods((prev) => [{ ...food, last: { amount, unit } }, ...prev.filter((f) => f.id !== food.id)].slice(0, 40));
  }

  function addFood(food, amount, unit, meal, { keepOpen = false } = {}) {
    const entry = makeEntry(food, amount, unit, { meal, id: newId("food"), at: new Date().toISOString() });
    if (!entry) return;
    patchDay((d) => ({ ...d, entries: [...d.entries, entry] }));
    remember(food, amount, unit);
    if (!keepOpen) {
      setAdding(null);
      onOpenMealDone?.();
    }
    onToast(`${food.name} added · ${entry.kcal} kcal`, () =>
      patchDay((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== entry.id) }))
    );
  }

  function addMany(list, meal) {
    const at = new Date().toISOString();
    const entries = list.map((x) => makeEntry(x.food, x.amount, x.unit, { meal, id: newId("food"), at })).filter(Boolean);
    if (!entries.length) return;
    patchDay((d) => ({ ...d, entries: [...d.entries, ...entries] }));
    setAdding(null);
    onOpenMealDone?.();
    const kcal = entries.reduce((s, e) => s + e.kcal, 0);
    onToast(`${entries.length} item${entries.length === 1 ? "" : "s"} added · ${fmt(kcal)} kcal`, () =>
      patchDay((d) => ({ ...d, entries: d.entries.filter((e) => !entries.some((x) => x.id === e.id)) }))
    );
  }

  function remove(entry) {
    patchDay((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== entry.id) }));
    onToast(`Removed ${entry.name}`, () =>
      patchDay((d) => (d.entries.some((e) => e.id === entry.id) ? d : { ...d, entries: [...d.entries, entry] }))
    );
  }

  const [editing, setEditing] = useState(null); // { entry, food, exact }
  function edit(entry) {
    GENERIC ??= genericFoods();
    const found = foodForEntry(entry, [myFoods, recentFoods, GENERIC]);
    if (found) setEditing({ entry, ...found });
  }

  function update(food, amount, unit, meal) {
    const old = editing.entry;
    const next = makeEntry(food, amount, unit, { meal, id: old.id, at: old.at });
    if (!next) return;
    const swap = (from, to) => patchDay((d) => ({ ...d, entries: d.entries.map((e) => (e.id === from.id ? to : e)) }));
    swap(old, next);
    if (editing.exact) remember(food, amount, unit);
    setEditing(null);
    onToast(`${next.name} updated · ${next.kcal} kcal`, () => swap(next, old));
  }

  function logAgain(mealId, prev) {
    const at = new Date().toISOString();
    const copies = prev.entries.map((e) => ({ ...e, id: newId("food"), meal: mealId, at }));
    patchDay((d) => ({ ...d, entries: [...d.entries, ...copies] }));
    onToast(`Logged ${weekdayName(prev.date)}'s ${MEALS.find((m) => m.id === mealId).label.toLowerCase()} again`, () =>
      patchDay((d) => ({ ...d, entries: d.entries.filter((e) => !copies.some((c) => c.id === e.id)) }))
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
  const targets = {
    p: Number(settings.proteinTarget) || null,
    c: Number(settings.carbTarget) || null,
    f: Number(settings.fatTarget) || null,
  };
  const left = kcalTarget ? kcalTarget - t.kcal : null;

  // Sunday-first week around the chosen day.
  const weekStart = addDays(date, -new Date(`${date}T12:00:00`).getDay());
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  return (
    <div className="food">
      <div className="date-nav">
        <button className="icon-btn" onClick={() => setDate(addDays(date, -7))} aria-label="Previous week">
          <Icon name="chevronLeft" />
        </button>
        <h2 className="date-nav-title">{dateTitle(date, today)}</h2>
        <button
          className="icon-btn"
          onClick={() => setDate(addDays(date, 7) > today ? today : addDays(date, 7))}
          disabled={date >= today}
          aria-label="Next week"
        >
          <Icon name="chevronRight" />
        </button>
      </div>

      <div className="week-strip" role="group" aria-label="Pick a day">
        {week.map((d, i) => {
          const logged = (foodlog?.[d]?.entries?.length ?? 0) > 0;
          const complete = !!foodlog?.[d]?.complete;
          const label = new Date(`${d}T12:00:00`).toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
          });
          return (
            <button
              key={d}
              className={`week-day${d === date ? " is-on" : ""}${d === today ? " is-today" : ""}`}
              onClick={() => setDate(d)}
              disabled={d > today}
              aria-pressed={d === date}
              aria-label={`${label}${logged ? ", food logged" : ""}${complete ? ", complete" : ""}`}
            >
              <span className="week-letter">{WEEKDAY[i]}</span>
              <span className={`week-dot${logged ? " is-logged" : ""}`} aria-hidden="true">
                {complete && <Icon name="check" size={14} />}
              </span>
            </button>
          );
        })}
      </div>

      <section className="card food-cal" aria-label="Calories">
        <span className="food-card-label">Calories</span>
        <div className="food-cal-row">
          <p className="food-cal-eaten">
            <span className="num">{fmt(t.kcal)}</span>
            <span className="muted num food-cal-of">{kcalTarget ? ` / ${fmt(kcalTarget)}` : " kcal"}</span>
          </p>
          {kcalTarget ? (
            <p className="food-cal-left">
              <span className="num">{fmt(Math.abs(left))}</span>
              <span className="muted">{left >= 0 ? " left" : " over"}</span>
            </p>
          ) : (
            <p className="muted food-cal-hint">Set a target in Settings</p>
          )}
        </div>
        {kcalTarget && <Meter value={t.kcal} target={kcalTarget} label={`${fmt(t.kcal)} of ${fmt(kcalTarget)} kcal`} />}
      </section>

      <section className="card food-macros" aria-label="Macros">
        {[
          { k: "p", label: "Protein" },
          { k: "c", label: "Carbs" },
          { k: "f", label: "Fat" },
        ].map((x) => (
          <div key={x.k} className={`food-macro macro-${x.k}`}>
            <span className="food-card-label">{x.label}</span>
            <span className="food-macro-value">
              <span className="num">{Math.round(t[x.k])} g</span>
              {targets[x.k] && <span className="muted num"> / {targets[x.k]}</span>}
            </span>
            {targets[x.k] && (
              <Meter value={t[x.k]} target={targets[x.k]} label={`${Math.round(t[x.k])} of ${targets[x.k]} g`} />
            )}
          </div>
        ))}
      </section>

      <h2 className="today-section-title food-meals-title">Meals</h2>

      {MEALS.map((meal) => {
        const entries = day.entries.filter((e) => e.meal === meal.id);
        const mt = totals(entries);
        const prev = entries.length ? null : lastMeal(foodlog, date, meal.id);
        return (
          <section key={meal.id} className="card meal-card" aria-labelledby={`meal-${meal.id}`}>
            <div className="meal-card-head">
              <span className="meal-icon" aria-hidden="true">
                <Icon name={MEAL_ICON[meal.id]} size={24} />
              </span>
              <h3 id={`meal-${meal.id}`} className="meal-card-title">
                {meal.label}
                {entries.length > 0 && <span className="muted num meal-kcal">{fmt(mt.kcal)} kcal</span>}
              </h3>
              <button
                className="link-button meal-log"
                onClick={() => setAdding(meal.id)}
                aria-label={`Log ${meal.label.toLowerCase()}`}
              >
                Log
              </button>
            </div>

            {entries.length > 0 && (
              <ul className="meal-entries">
                {entries.map((e) => (
                  <li key={e.id} className="meal-entry">
                    <button className="meal-entry-main" onClick={() => edit(e)} aria-label={`Edit ${e.name}: ${amountText(e)}, ${e.kcal} kcal`}>
                      <span className="group-text">
                        <span className="food-name">{e.name}</span>
                        <span className="muted group-sub num">
                          {amountText(e)} · P {Math.round(e.p)} g
                        </span>
                      </span>
                      <span className="food-kcal num">{e.kcal}</span>
                    </button>
                    <button className="icon-btn" onClick={() => remove(e)} aria-label={`Remove ${e.name}`}>
                      <Icon name="trash" size={20} />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {entries.length >= 2 && (
              <button className="text-button meal-recipe" onClick={() => setNaming({ meal: meal.id, entries })}>
                Save as recipe
              </button>
            )}

            {prev && (
              <button className="meal-again" onClick={() => logAgain(meal.id, prev)}>
                <span className="meal-again-title">
                  Log {weekdayName(prev.date)}&apos;s {meal.label.toLowerCase()} again
                </span>
                <span className="muted meal-again-sub">
                  {prev.entries[0].name}
                  {prev.entries.length > 1 ? ` and ${prev.entries.length - 1} more` : ""} ·{" "}
                  <span className="num">{fmt(totals(prev.entries).kcal)}</span> kcal
                </span>
              </button>
            )}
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

      {editing && (
        <EditFoodSheet
          entry={editing.entry}
          food={editing.food}
          onSave={update}
          onRemove={() => {
            remove(editing.entry);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}

      {adding && (
        <AddFoodSheet
          meal={adding}
          myFoods={myFoods}
          recentFoods={recentFoods}
          usdaKey={settings.usdaKey}
          connection={connection}
          onAdd={addFood}
          onAddMany={addMany}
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
          all. Next time, find it under My meals when you log food.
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
