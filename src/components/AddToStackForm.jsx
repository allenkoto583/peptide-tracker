import { useState } from "react";
import { calcDraw } from "../lib/doseCalc.js";

// A unique id for each saved stack item (so React lists and "remove" work).
function newId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Today as "yyyy-mm-dd" in local time, ready for an <input type="date">.
function todayISO() {
  const d = new Date();
  const offsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offsetMs).toISOString().slice(0, 10);
}

// Pull a peptide's library values in as starting points for the form. The
// cycle block gives researched on/off day counts per peptide (see the header
// of src/data/peptides.js); 30/30 is only a fallback for entries without one.
function defaultsFor(p) {
  return {
    vialMg: p.vial?.typicalMg ?? "",
    waterMl: p.vial?.reconMl ?? "",
    doseValue: p.dose?.min ?? "",
    doseUnit: p.dose?.unit ?? "mg",
    // Timing starts empty: the library's sentence is shown as a hint instead,
    // because a long sentence in a one-line field gets cut off.
    timing: "",
    cycleLengthDays: p.cycle?.onDays ?? 30,
    restDays: p.cycle?.offDays ?? 30,
    continuous: !!p.cycle?.continuous,
    cycleStart: todayISO(),
    notes: "",
    schedule: { type: "daily" },
  };
}

const DAY_OPTS = [
  ["Sun", 0], ["Mon", 1], ["Tue", 2], ["Wed", 3],
  ["Thu", 4], ["Fri", 5], ["Sat", 6],
];

// Small panel that shows the live calculator result as you type.
function DrawResult({ draw, isBlend }) {
  if (!draw) {
    return (
      <p className="form-hint muted">
        Enter vial mg, water mL, and your dose to see how much to draw.
      </p>
    );
  }
  return (
    <div className="calc-panel">
      <div className="calc-headline">
        Draw <strong>{draw.units.toFixed(1)} units</strong> on a U-100 syringe
      </div>
      <div className="calc-detail muted">
        ≈ {draw.volumeMl.toFixed(3)} mL · concentration{" "}
        {draw.concentration.toFixed(2)} mg/mL
      </div>
      {isBlend && (
        <div className="calc-note muted">
          This is a blend — the dose is the total blend volume; the components
          stay in their fixed vial ratio.
        </div>
      )}
    </div>
  );
}

// The full "add a peptide to my stack" form. It owns its own draft state and
// only hands a finished item up to the parent via onAdd when you submit.
export default function AddToStackForm({ peptides, stack = [], onAdd, onCancel }) {
  const [peptideId, setPeptideId] = useState("");
  const [fields, setFields] = useState(null);

  const selected = peptides.find((p) => p.id === peptideId) || null;

  function choosePeptide(id) {
    setPeptideId(id);
    const p = peptides.find((x) => x.id === id);
    setFields(p ? defaultsFor(p) : null);
  }

  // Update a single field by name (works for every input below).
  function set(name, value) {
    setFields((f) => ({ ...f, [name]: value }));
  }

  // Recompute the draw on every render so it stays in sync with the inputs.
  const draw =
    fields &&
    calcDraw({
      vialMg: Number(fields.vialMg),
      waterMl: Number(fields.waterMl),
      doseValue: Number(fields.doseValue),
      doseUnit: fields.doseUnit,
    });

  const alreadyInStack = !!selected && stack.some((it) => it.peptideId === selected.id);
  const cycleOk =
    !fields || fields.continuous || Number(fields.cycleLengthDays) >= 1;
  const canSubmit = !!(selected && fields && draw && cycleOk && fields.cycleStart);

  function handleSubmit(e) {
    e.preventDefault();
    if (!canSubmit) return;
    onAdd({
      id: newId(),
      peptideId: selected.id,
      name: selected.name,
      category: selected.category,
      isBlend: !!selected.isBlend,
      vialMg: Number(fields.vialMg),
      waterMl: Number(fields.waterMl),
      doseValue: Number(fields.doseValue),
      doseUnit: fields.doseUnit,
      timing: fields.timing.trim(),
      cycleLengthDays: Number(fields.cycleLengthDays),
      restDays: Number(fields.restDays) || 0,
      continuous: !!fields.continuous,
      cycleNumber: 1,
      cycleStart: fields.cycleStart,
      notes: fields.notes.trim(),
      schedule: fields.schedule ?? { type: "daily" },
      shelfLifeDays: selected.shelfLife?.reconstitutedFridgeDays ?? 28,
      reconDate: null,
    });
  }

  return (
    <div>
      <button className="back-button" onClick={onCancel}>
        ← Cancel
      </button>

      <form className="card stack-form" onSubmit={handleSubmit}>
        <h2>Add to my stack</h2>

        <label className="form-field">
          <span className="form-label">Peptide</span>
          <select
            className="form-input"
            value={peptideId}
            onChange={(e) => choosePeptide(e.target.value)}
          >
            <option value="">Choose a peptide…</option>
            {peptides.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>

        {selected && fields && (
          <>
            <p className="form-hint muted">
              Fields are pre-filled from the library as a starting point. Edit
              them to match <em>your</em> actual protocol.
            </p>

            {alreadyInStack && (
              <p className="notice" role="status">
                {selected.name} is already in your stack. Adding it again
                creates a second entry.
              </p>
            )}

            <div className="form-row">
              <label className="form-field">
                <span className="form-label">Vial amount (mg)</span>
                <input
                  className="form-input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={fields.vialMg}
                  onChange={(e) => set("vialMg", e.target.value)}
                />
              </label>
              <label className="form-field">
                <span className="form-label">Water added (mL)</span>
                <input
                  className="form-input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={fields.waterMl}
                  onChange={(e) => set("waterMl", e.target.value)}
                />
              </label>
            </div>

            <div className="form-row">
              <label className="form-field">
                <span className="form-label">Your dose</span>
                <input
                  className="form-input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={fields.doseValue}
                  onChange={(e) => set("doseValue", e.target.value)}
                />
              </label>
              <label className="form-field form-field-narrow">
                <span className="form-label">Unit</span>
                <select
                  className="form-input"
                  value={fields.doseUnit}
                  onChange={(e) => set("doseUnit", e.target.value)}
                >
                  <option value="mg">mg</option>
                  <option value="mcg">mcg</option>
                </select>
              </label>
            </div>

            <DrawResult draw={draw} isBlend={selected.isBlend} />

            <label className="form-field">
              <span className="form-label">Timing (optional)</span>
              <input
                className="form-input"
                type="text"
                placeholder="e.g. Morning, fasted"
                autoCapitalize="sentences"
                enterKeyHint="next"
                value={fields.timing}
                onChange={(e) => set("timing", e.target.value)}
              />
              {selected.timing && (
                <span className="form-hint muted">Library: {selected.timing}</span>
              )}
            </label>

            <label className="form-field">
              <span className="form-label">How often</span>
              <select
                className="form-input"
                value={fields.schedule?.type ?? "daily"}
                onChange={(e) => {
                  const type = e.target.value;
                  const next = { type };
                  if (type === "weeklyDays")   next.days  = [];
                  if (type === "timesPerWeek") next.count = 3;
                  set("schedule", next);
                }}
              >
                <option value="daily">Daily</option>
                <option value="everyOtherDay">Every other day</option>
                <option value="weeklyDays">Specific days of the week</option>
                <option value="timesPerWeek">Times per week</option>
              </select>
              {selected.frequency && (
                <span className="form-hint muted">Library: {selected.frequency}</span>
              )}
            </label>

            {fields.schedule?.type === "weeklyDays" && (
              <div className="form-field">
                <span className="form-label">Days</span>
                <div className="schedule-days">
                  {DAY_OPTS.map(([label, val]) => {
                    const on = (fields.schedule.days ?? []).includes(val);
                    return (
                      <button
                        key={val}
                        type="button"
                        className={`day-chip${on ? " day-chip-on" : ""}`}
                        onClick={() => {
                          const days = fields.schedule.days ?? [];
                          const next = on
                            ? days.filter((d) => d !== val)
                            : [...days, val];
                          set("schedule", { ...fields.schedule, days: next });
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {fields.schedule?.type === "timesPerWeek" && (
              <label className="form-field">
                <span className="form-label">Times per week (1–7)</span>
                <input
                  className="form-input"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="7"
                  value={fields.schedule?.count ?? 3}
                  onChange={(e) =>
                    set("schedule", { ...fields.schedule, count: Number(e.target.value) })
                  }
                />
              </label>
            )}

            <fieldset className="form-section">
              <legend className="form-section-title">Cycle &amp; rest</legend>

              {selected.cycle?.note && (
                <p className="form-hint muted">{selected.cycle.note}</p>
              )}

              <label className="form-check">
                <input
                  type="checkbox"
                  checked={fields.continuous}
                  onChange={(e) => set("continuous", e.target.checked)}
                />
                <span>Run continuously (no cycling, no rest period)</span>
              </label>

              {fields.continuous ? (
                <p className="form-hint muted">
                  This will stay active on your Today list indefinitely — it
                  never enters a rest period or finishes a cycle.
                </p>
              ) : (
                <div className="form-row">
                  <label className="form-field">
                    <span className="form-label">Cycle length (days on)</span>
                    <input
                      className="form-input"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      step="1"
                      value={fields.cycleLengthDays}
                      onChange={(e) => set("cycleLengthDays", e.target.value)}
                    />
                  </label>
                  <label className="form-field">
                    <span className="form-label">Rest days after</span>
                    <input
                      className="form-input"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      value={fields.restDays}
                      onChange={(e) => set("restDays", e.target.value)}
                    />
                  </label>
                </div>
              )}

              <label className="form-field">
                <span className="form-label">Cycle start</span>
                <input
                  className="form-input"
                  type="date"
                  value={fields.cycleStart}
                  onChange={(e) => set("cycleStart", e.target.value)}
                />
              </label>
            </fieldset>

            <label className="form-field">
              <span className="form-label">Notes (optional)</span>
              <textarea
                className="form-input"
                rows="2"
                value={fields.notes}
                onChange={(e) => set("notes", e.target.value)}
              />
            </label>

            {!canSubmit && (
              <p className="form-error" role="status">
                {!draw
                  ? "Enter the vial amount, water and dose to continue."
                  : !cycleOk
                    ? "Enter a cycle length of at least 1 day."
                    : "Pick a cycle start date."}
              </p>
            )}

            <button className="primary-button full" type="submit" disabled={!canSubmit}>
              Add to stack
            </button>
          </>
        )}
      </form>
    </div>
  );
}
