import { useState } from "react";

// A number box where blank means "not set".
function OptionalNumber({ id, label, hint, value, min, max, suffix, onCommit }) {
  const [text, setText] = useState(value == null ? "" : String(value));
  const n = Number(text);
  const blank = text.trim() === "";
  const invalid = !blank && (!Number.isFinite(n) || n < min || n > max);
  return (
    <div className="form-field">
      <label className="form-label" htmlFor={id}>
        {label}
      </label>
      <div className="input-suffix">
        <input
          id={id}
          className="form-input"
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step="any"
          value={text}
          placeholder="Not set"
          aria-invalid={invalid || undefined}
          aria-describedby={invalid || hint ? `${id}-hint` : undefined}
          onChange={(e) => {
            setText(e.target.value);
            const v = Number(e.target.value);
            if (e.target.value.trim() === "") onCommit(null);
            else if (Number.isFinite(v) && v >= min && v <= max) onCommit(v);
          }}
        />
        <span className="input-suffix-text" aria-hidden="true">
          {suffix}
        </span>
      </div>
      {(invalid || hint) && (
        <p id={`${id}-hint`} className={invalid ? "form-error" : "form-hint muted"}>
          {invalid ? `${min} to ${max}, or blank.` : hint}
        </p>
      )}
    </div>
  );
}

// Weekly rates as a share of body weight; a list, because an iPhone number
// pad has no minus key.
const GOALS = [
  { value: -1, label: "Lose 1% a week" },
  { value: -0.75, label: "Lose 0.75% a week" },
  { value: -0.5, label: "Lose 0.5% a week" },
  { value: -0.25, label: "Lose 0.25% a week" },
  { value: 0, label: "Maintain" },
  { value: 0.25, label: "Gain 0.25% a week" },
  { value: 0.5, label: "Gain 0.5% a week" },
];

// Settings → Nutrition: your own targets (never set by the app) and an
// optional USDA key for more searches.
export default function NutritionSettings({ settings, update }) {
  const [key, setKey] = useState(settings.usdaKey ?? "");
  return (
    <section className="sheet-group">
      <h3>Nutrition</h3>
      <p className="muted sheet-copy">
        Your targets. Leave any blank. Progress can suggest a calorie number from your own goal rate, and you choose
        whether to use it.
      </p>
      <div className="settings-fields">
        <div className="form-row">
          <OptionalNumber
            id="set-kcal"
            label="Calories a day"
            suffix="kcal"
            value={settings.calorieTarget}
            min={800}
            max={6000}
            onCommit={(v) => update({ calorieTarget: v == null ? null : Math.round(v) })}
          />
          <OptionalNumber
            id="set-protein"
            label="Protein a day"
            suffix="g"
            value={settings.proteinTarget}
            min={20}
            max={400}
            onCommit={(v) => update({ proteinTarget: v == null ? null : Math.round(v) })}
          />
        </div>
        <div className="form-row">
          <OptionalNumber
            id="set-carbs"
            label="Carbs a day"
            suffix="g"
            value={settings.carbTarget}
            min={0}
            max={800}
            onCommit={(v) => update({ carbTarget: v == null ? null : Math.round(v) })}
          />
          <OptionalNumber
            id="set-fat"
            label="Fat a day"
            suffix="g"
            value={settings.fatTarget}
            min={0}
            max={400}
            onCommit={(v) => update({ fatTarget: v == null ? null : Math.round(v) })}
          />
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="set-goal">
            Goal
          </label>
          <select
            id="set-goal"
            className="form-input"
            value={settings.goalPctPerWeek == null ? "" : String(settings.goalPctPerWeek)}
            onChange={(e) =>
              update({
                goalPctPerWeek: e.target.value === "" ? null : Number(e.target.value),
              })
            }
          >
            <option value="">Not set</option>
            {GOALS.map((g) => (
              <option key={g.value} value={String(g.value)}>
                {g.label}
              </option>
            ))}
          </select>
          <p className="form-hint muted">As a share of body weight a week. Progress turns it into a calorie number.</p>
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="set-usda">
            USDA search key <span className="muted">(optional)</span>
          </label>
          <input
            id="set-usda"
            className="form-input"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Uses the shared demo key"
            value={key}
            onChange={(e) => {
              setKey(e.target.value);
              update({ usdaKey: e.target.value.trim() });
            }}
          />
          <p className="form-hint muted">
            The shared key allows about 10 online searches an hour. A free key from api.data.gov allows 1,000.
          </p>
        </div>
      </div>
    </section>
  );
}
