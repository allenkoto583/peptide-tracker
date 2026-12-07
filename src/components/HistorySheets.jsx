import { useEffect, useRef, useState } from "react";
import Sheet from "./Sheet.jsx";
import { newId, resolvedPhases } from "../lib/protocol.js";
import { todayISO } from "../lib/doseCalc.js";
import { fmtShort } from "../lib/format.js";

const UNITS = ["mg", "mcg"];

function DoseInputs({ idBase, value, unit, onValue, onUnit, invalid, label = "Dose", inputRef }) {
  return (
    <div className="form-row">
      <div className="form-field">
        <label className="form-label" htmlFor={`${idBase}-v`}>
          {label}
        </label>
        <input
          id={`${idBase}-v`}
          ref={inputRef}
          className="form-input"
          type="number"
          inputMode="decimal"
          step="any"
          min="0"
          value={value}
          onChange={(e) => onValue(e.target.value)}
          aria-invalid={invalid || undefined}
        />
      </div>
      <div className="form-field form-field-narrow">
        <label className="form-label" htmlFor={`${idBase}-u`}>
          Unit
        </label>
        <select id={`${idBase}-u`} className="form-input" value={unit} onChange={(e) => onUnit(e.target.value)}>
          {UNITS.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </div>
    </div>
  );
}

// ----- Dose history --------------------------------------------------------

// Every stretch at one dose, entered by the owner. Changing the dose in Edit
// adds a step automatically; this sheet is for fixing dates or adding the
// steps that came before the app knew about them.
export function PhasesSheet({ item, onSave, onClose }) {
  const today = todayISO();
  const [rows, setRows] = useState(() =>
    resolvedPhases(item, today)
      .reverse()
      .map((p) => ({
        id: p.id,
        start: p.start,
        end: p.end ?? "",
        doseValue: String(p.doseValue ?? ""),
        doseUnit: p.doseUnit ?? "mg",
        note: p.note ?? "",
      }))
  );
  const [tried, setTried] = useState(false);

  const problems = rows.map((r) => {
    if (!r.start) return "Pick a start date.";
    if (r.start > today) return "Start can't be in the future.";
    if (!(Number(r.doseValue) > 0)) return "Enter a dose above 0.";
    if (r.end && r.end < r.start) return "End is before the start.";
    return null;
  });
  const starts = rows.map((r) => r.start).filter(Boolean);
  const dupStart = starts.length !== new Set(starts).size;

  function set(i, patch) {
    setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  }

  const [focusId, setFocusId] = useState(null);
  const newRowRef = useRef(null);
  useEffect(() => {
    if (focusId) newRowRef.current?.focus();
  }, [focusId]);

  function addRow() {
    const id = newId("phase");
    setFocusId(id);
    setRows((prev) => [
      { id, start: today, end: "", doseValue: String(item.doseValue ?? ""), doseUnit: item.doseUnit ?? "mg", note: "" },
      ...prev,
    ]);
  }

  function save(e) {
    e.preventDefault();
    setTried(true);
    if (problems.some(Boolean) || dupStart) return;
    onSave(
      rows.map((r) => ({
        id: r.id,
        start: r.start,
        end: r.end || null,
        doseValue: Number(r.doseValue),
        doseUnit: r.doseUnit,
        frequency: null,
        note: r.note.trim() || null,
      }))
    );
  }

  return (
    <Sheet title="Dose history" onClose={onClose}>
      <form className="log-form" onSubmit={save} noValidate>
        <p className="muted sheet-copy">
          Each step is a stretch at one dose. Leave the end blank and it runs
          until the next step starts. Progress uses these dates to measure
          your trend at each dose.
        </p>
        <button type="button" className="secondary-button" onClick={addRow}>
          Add a step
        </button>
        {rows.length === 0 && <p className="muted">No steps yet.</p>}
        <ol className="phase-edit-list">
          {rows.map((r, i) => (
            <li
              key={r.id}
              className="phase-edit"
              role="group"
              aria-label={r.start ? `Step from ${fmtShort(r.start)}` : "New step"}
            >
              <div className="phase-edit-head">
                <span className="phase-edit-title">
                  {r.start ? `From ${fmtShort(r.start)}` : "New step"}
                </span>
                <button
                  type="button"
                  className="link-button danger small"
                  onClick={() => setRows((prev) => prev.filter((_, j) => j !== i))}
                  aria-label={`Remove step ${r.start ? `from ${fmtShort(r.start)}` : ""}`}
                >
                  Remove
                </button>
              </div>
              <DoseInputs
                idBase={`ph-${r.id}`}
                value={r.doseValue}
                unit={r.doseUnit}
                onValue={(v) => set(i, { doseValue: v })}
                onUnit={(u) => set(i, { doseUnit: u })}
                invalid={tried && !(Number(r.doseValue) > 0)}
                inputRef={r.id === focusId ? newRowRef : undefined}
              />
              <div className="form-row">
                <div className="form-field">
                  <label className="form-label" htmlFor={`ph-${r.id}-s`}>
                    Started
                  </label>
                  <input
                    id={`ph-${r.id}-s`}
                    className="form-input"
                    type="date"
                    max={today}
                    value={r.start}
                    onChange={(e) => set(i, { start: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor={`ph-${r.id}-e`}>
                    Ended (optional)
                  </label>
                  <input
                    id={`ph-${r.id}-e`}
                    className="form-input"
                    type="date"
                    value={r.end}
                    onChange={(e) => set(i, { end: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor={`ph-${r.id}-n`}>
                  Note (optional)
                </label>
                <input
                  id={`ph-${r.id}-n`}
                  className="form-input"
                  value={r.note}
                  onChange={(e) => set(i, { note: e.target.value })}
                />
              </div>
              {tried && problems[i] && <p className="form-error">{problems[i]}</p>}
            </li>
          ))}
        </ol>
        {tried && dupStart && <p className="form-error">Two steps start on the same day. Change one.</p>}
        <button className="primary-button full" type="submit">
          Save dose history
        </button>
      </form>
    </Sheet>
  );
}

// ----- Ladder --------------------------------------------------------------

// The owner's titration plan: the steps, in order, and the rules for moving
// up. The app checks these rules; it never adds a step or a number.
export function LadderSheet({ item, onSave, onClose }) {
  const ladder = item.ladder ?? {};
  const [steps, setSteps] = useState(() =>
    (ladder.steps?.length ? ladder.steps : [{ doseValue: item.doseValue, doseUnit: item.doseUnit }]).map((s) => ({
      key: newId("st"),
      doseValue: String(s.doseValue ?? ""),
      doseUnit: s.doseUnit ?? "mg",
    }))
  );
  const [minWeeks, setMinWeeks] = useState(String(ladder.minWeeks ?? 4));
  const [noSevere, setNoSevere] = useState(ladder.noSevereDays != null ? ladder.noSevereDays > 0 : true);
  const [onlyIfPlateau, setOnlyIfPlateau] = useState(!!ladder.onlyIfPlateau);
  const [tried, setTried] = useState(false);

  const weeksN = Number(minWeeks);
  const weeksOk = Number.isInteger(weeksN) && weeksN >= 1 && weeksN <= 52;
  const stepsOk = steps.length > 0 && steps.every((s) => Number(s.doseValue) > 0);

  function setStep(i, patch) {
    setSteps((prev) => prev.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  }
  // A new step's dose field takes focus, so "Add a step" then typing works.
  const [focusKey, setFocusKey] = useState(null);
  const newStepRef = useRef(null);
  useEffect(() => {
    if (focusKey) newStepRef.current?.focus();
  }, [focusKey]);

  function save(e) {
    e.preventDefault();
    setTried(true);
    if (!weeksOk || !stepsOk) return;
    onSave({
      steps: steps.map((s) => ({ doseValue: Number(s.doseValue), doseUnit: s.doseUnit })),
      minWeeks: weeksN,
      noSevereDays: noSevere ? 7 : 0,
      onlyIfPlateau,
    });
  }

  return (
    <Sheet title={`${item.name} ladder`} onClose={onClose}>
      <form className="log-form" onSubmit={save} noValidate>
        <p className="muted sheet-copy">
          Write the doses you plan to step through, lowest first, and your
          rules for moving up. The app checks your rules and tells you when
          they&apos;re met. It never suggests a dose of its own.
        </p>

        <h3 className="log-section-title">Steps</h3>
        <ol className="ladder-edit-list">
          {steps.map((s, i) => (
            <li key={s.key} className="ladder-edit">
              <span className="ladder-step-no num" aria-hidden="true">
                {i + 1}
              </span>
              <label className="sr-only" htmlFor={`${s.key}-v`}>
                Step {i + 1} dose
              </label>
              <input
                id={`${s.key}-v`}
                ref={s.key === focusKey ? newStepRef : undefined}
                className="form-input"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                placeholder="Dose"
                value={s.doseValue}
                onChange={(e) => setStep(i, { doseValue: e.target.value })}
                aria-invalid={tried && !(Number(s.doseValue) > 0) ? true : undefined}
              />
              <label className="sr-only" htmlFor={`${s.key}-u`}>
                Step {i + 1} unit
              </label>
              <select
                id={`${s.key}-u`}
                className="form-input ladder-unit"
                value={s.doseUnit}
                onChange={(e) => setStep(i, { doseUnit: e.target.value })}
              >
                {UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSteps((prev) => prev.filter((_, j) => j !== i))}
                aria-label={`Remove step ${i + 1}`}
              >
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </li>
          ))}
        </ol>
        {tried && !stepsOk && <p className="form-error">Every step needs a dose above 0.</p>}
        <button
          type="button"
          className="secondary-button"
          onClick={() => {
            const key = newId("st");
            setFocusKey(key);
            setSteps((prev) => [...prev, { key, doseValue: "", doseUnit: prev.at(-1)?.doseUnit ?? "mg" }]);
          }}
        >
          Add a step
        </button>

        <h3 className="log-section-title">Rules for moving up</h3>
        <div className="form-field">
          <label className="form-label" htmlFor="ladder-weeks">
            Weeks at a step, at least
          </label>
          <input
            id="ladder-weeks"
            className="form-input"
            type="number"
            inputMode="numeric"
            min="1"
            max="52"
            value={minWeeks}
            onChange={(e) => setMinWeeks(e.target.value)}
            aria-invalid={tried && !weeksOk ? true : undefined}
          />
          {tried && !weeksOk && <p className="form-error">Enter whole weeks, 1 to 52.</p>}
        </div>
        <label className="form-check">
          <input type="checkbox" checked={noSevere} onChange={(e) => setNoSevere(e.target.checked)} />
          No severe side effects logged in the last 7 days
        </label>
        <label className="form-check">
          <input type="checkbox" checked={onlyIfPlateau} onChange={(e) => setOnlyIfPlateau(e.target.checked)} />
          Only when weight loss has slowed under my plateau threshold
        </label>

        <button className="primary-button full" type="submit">
          Save ladder
        </button>
      </form>
    </Sheet>
  );
}
