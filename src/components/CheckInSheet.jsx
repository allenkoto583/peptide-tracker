import { useRef, useState } from "react";
import Sheet from "./Sheet.jsx";
import { todayISO } from "../lib/doseCalc.js";
import { newId } from "../lib/protocol.js";
import { CHECKIN_FIELDS, SEVERITY, SYMPTOMS, symptomLabel } from "../lib/outcomes.js";

// One 1–5 question as a row of five pills (real radio buttons underneath),
// with the two ends named so the scale reads on its own.
function Rating({ field, value, onChange }) {
  const name = `rate-${field.id}`;
  return (
    <fieldset className="rating">
      <legend className="rating-label">{field.label}</legend>
      <div className="rating-pills">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={`rating-pill${value === n ? " is-on" : ""}`}>
            <input
              className="sr-only"
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              aria-label={`${field.label} ${n} of 5${n === 1 ? `, ${field.low}` : n === 5 ? `, ${field.high}` : ""}`}
            />
            <span aria-hidden="true">{n}</span>
          </label>
        ))}
      </div>
      <div className="rating-ends muted" aria-hidden="true">
        <span>{field.low}</span>
        <span>{field.high}</span>
      </div>
    </fieldset>
  );
}

// Pick side effects: tap a chip to choose it, then set how bad it is.
function SymptomPicker({ picked, setPicked }) {
  function toggle(id) {
    setPicked((prev) => (prev[id] ? omit(prev, id) : { ...prev, [id]: 1 }));
  }
  const pickedIds = SYMPTOMS.map((s) => s.id).filter((id) => picked[id]);
  return (
    <div className="symptom-picker">
      <div className="chip-wrap" role="group" aria-label="Side effects">
        {SYMPTOMS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`chip${picked[s.id] ? " is-on" : ""}`}
            aria-pressed={!!picked[s.id]}
            onClick={() => toggle(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      {pickedIds.length > 0 && (
        <ul className="severity-list">
          {pickedIds.map((id) => (
            <li key={id} className="severity-row">
              <span className="severity-name">{symptomLabel(id)}</span>
              <div className="segmented" role="radiogroup" aria-label={`${symptomLabel(id)} severity`}>
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={picked[id] === n}
                    className={`segmented-btn${picked[id] === n ? " is-on" : ""}${n === 3 ? " is-severe" : ""}`}
                    onClick={() => setPicked((prev) => ({ ...prev, [id]: n }))}
                  >
                    {SEVERITY[n]}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function omit(obj, key) {
  const next = { ...obj };
  delete next[key];
  return next;
}

// mode "checkin": the daily questions plus side effects.
// mode "symptom": side effects only, for logging one the moment it happens.
export default function CheckInSheet({ mode = "checkin", existing, todaysSymptoms, onSave, onRemoveSymptom, onClose }) {
  const firstRef = useRef(null);
  const [values, setValues] = useState(() => ({
    energy: existing?.energy ?? null,
    mood: existing?.mood ?? null,
    sleep: existing?.sleep ?? null,
    appetite: existing?.appetite ?? null,
  }));
  const [note, setNote] = useState(existing?.note ?? "");
  const [picked, setPicked] = useState({});
  const isCheckin = mode === "checkin";

  const answered = CHECKIN_FIELDS.filter((f) => values[f.id] != null).length;
  const pickedCount = Object.keys(picked).length;
  const canSave = isCheckin ? answered > 0 || pickedCount > 0 : pickedCount > 0;

  function save(e) {
    e.preventDefault();
    if (!canSave) return;
    const date = todayISO();
    const at = new Date().toISOString();
    const checkin =
      isCheckin && answered > 0 ? { ...values, note: note.trim() || null, at } : null;
    const symptoms = Object.entries(picked).map(([symptom, severity]) => ({
      id: newId("sx"),
      date,
      at,
      symptom,
      severity,
    }));
    onSave({ date, checkin, symptoms });
  }

  let saveLabel = "Save check-in";
  if (!isCheckin) saveLabel = pickedCount > 1 ? `Log ${pickedCount} side effects` : "Log side effect";
  else if (existing) saveLabel = "Update check-in";

  return (
    <Sheet
      title={isCheckin ? "Daily check-in" : "Log a side effect"}
      onClose={onClose}
      initialFocus={isCheckin ? undefined : firstRef}
    >
      <form className="log-form" onSubmit={save} noValidate>
        {isCheckin && (
          <div className="rating-group">
            {CHECKIN_FIELDS.map((f) => (
              <Rating
                key={f.id}
                field={f}
                value={values[f.id]}
                onChange={(n) => setValues((prev) => ({ ...prev, [f.id]: n }))}
              />
            ))}
          </div>
        )}

        <section className="log-section" aria-labelledby="sx-title">
          <h3 id="sx-title" className="log-section-title" ref={firstRef} tabIndex={-1}>
            {isCheckin ? "Any side effects today?" : "What are you feeling?"}
          </h3>
          {todaysSymptoms?.length > 0 && (
            <ul className="logged-symptoms">
              {todaysSymptoms.map((s) => (
                <li key={s.id}>
                  <span>
                    {symptomLabel(s.symptom)}
                    <span className="muted"> · {SEVERITY[s.severity]}</span>
                  </span>
                  <button
                    type="button"
                    className="link-button neutral small"
                    onClick={() => onRemoveSymptom(s.id)}
                    aria-label={`Remove ${symptomLabel(s.symptom)}, logged today`}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
          <SymptomPicker picked={picked} setPicked={setPicked} />
        </section>

        {isCheckin && (
          <div className="form-field">
            <label className="form-label" htmlFor="checkin-note">
              Note (optional)
            </label>
            <textarea
              id="checkin-note"
              className="form-input"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Anything worth remembering about today"
            />
          </div>
        )}

        <button className="primary-button full" type="submit" disabled={!canSave}>
          {saveLabel}
        </button>
      </form>
    </Sheet>
  );
}
