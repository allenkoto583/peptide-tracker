import { useRef, useState } from "react";
import Sheet from "./Sheet.jsx";
import { todayISO } from "../lib/doseCalc.js";
import { newId } from "../lib/protocol.js";
import { WEIGHT_MAX_LB, WEIGHT_MIN_LB } from "../lib/outcomes.js";
import { fmtShort } from "../lib/format.js";

// Log one weigh-in, in pounds. Several on one day are averaged by the trend.
export default function WeightSheet({ onClose, onSave, lastLb }) {
  const inputRef = useRef(null);
  const [lb, setLb] = useState("");
  const [date, setDate] = useState(todayISO());
  const [tried, setTried] = useState(false);

  const n = Number(lb);
  const valid = lb.trim() !== "" && Number.isFinite(n) && n >= WEIGHT_MIN_LB && n <= WEIGHT_MAX_LB;
  const today = todayISO();
  const dateValid = !!date && date <= today;

  function save(e) {
    e.preventDefault();
    setTried(true);
    if (!valid || !dateValid) return;
    const at = date === today ? new Date().toISOString() : new Date(`${date}T08:00:00`).toISOString();
    onSave({ id: newId("w"), date, at, lb: Math.round(n * 10) / 10, source: "manual" });
  }

  return (
    <Sheet title="Log weight" onClose={onClose} initialFocus={inputRef}>
      <form className="log-form" onSubmit={save} noValidate>
        <div className="weight-entry">
          <label className="sr-only" htmlFor="weight-lb">
            Weight in pounds
          </label>
          <input
            ref={inputRef}
            id="weight-lb"
            className="weight-input"
            type="number"
            inputMode="decimal"
            step="0.1"
            min={WEIGHT_MIN_LB}
            max={WEIGHT_MAX_LB}
            placeholder={lastLb ? lastLb.toFixed(1) : "0.0"}
            value={lb}
            onChange={(e) => setLb(e.target.value)}
            aria-invalid={tried && !valid ? true : undefined}
            aria-describedby="weight-help"
          />
          <span className="weight-unit" aria-hidden="true">
            lb
          </span>
        </div>
        <p id="weight-help" className={tried && !valid ? "form-error center" : "form-hint muted center"}>
          {tried && !valid
            ? `Enter your weight in pounds, ${WEIGHT_MIN_LB}–${WEIGHT_MAX_LB}.`
            : "Same time each morning, after the bathroom, gives the cleanest trend."}
        </p>

        <div className="form-field">
          <label className="form-label" htmlFor="weight-date">
            Date
          </label>
          <input
            id="weight-date"
            className="form-input"
            type="date"
            max={today}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-invalid={tried && !dateValid ? true : undefined}
          />
          {tried && !dateValid && <p className="form-error">Pick today or an earlier day.</p>}
        </div>

        <button className="primary-button full" type="submit">
          {date === today ? "Save weigh-in" : `Save for ${fmtShort(date) ?? "that day"}`}
        </button>
      </form>
    </Sheet>
  );
}
