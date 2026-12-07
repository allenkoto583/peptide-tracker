import { rateBetween } from "../lib/trend.js";
import { resolvedPhases } from "../lib/protocol.js";
import { fmtShort } from "../lib/format.js";
import { todayISO } from "../lib/doseCalc.js";

function pct(n) {
  if (n == null) return "–";
  const v = Number(n.toFixed(2));
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(2)}%`;
}
function lb(n) {
  if (n == null) return "–";
  const v = Number(n.toFixed(1));
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}`;
}

const PLATEAU_TEXT = {
  losing: { cls: "status-ok", label: "Still losing" },
  plateau: { cls: "status-warn", label: "Plateau" },
  gaining: { cls: "status-warn", label: "Gaining" },
};

// "Is it working?": the trend's rate at each dose step of the focus
// compound, and whether the current step has stalled by the owner's own
// threshold. Descriptive only: it reports, it doesn't advise.
export default function WorkingCard({ series, focusItem, candidates, onFocus, plateau, settings }) {
  const today = todayISO();
  const phases = focusItem ? resolvedPhases(focusItem, today) : [];

  const rows = phases
    .map((p) => ({ p, rate: rateBetween(series, p.start, p.effectiveEnd) }))
    .reverse();

  let verdict;
  if (!series.length) {
    verdict = <p className="muted">Log weigh-ins to see your rate of change at each dose.</p>;
  } else if (plateau.state === "early") {
    const days = plateau.daysAtStep ?? 0;
    verdict = (
      <p className="verdict">
        <span className="status">Too early</span>
        <span className="muted">
          {days} day{days === 1 ? "" : "s"} of data at this dose. The check needs{" "}
          {settings.plateauWeeks} weeks.
        </span>
      </p>
    );
  } else if (plateau.state === "sparse") {
    verdict = (
      <p className="verdict">
        <span className="status">Need more weigh-ins</span>
        <span className="muted">At least one a week over the last {settings.plateauWeeks} weeks.</span>
      </p>
    );
  } else {
    const t = PLATEAU_TEXT[plateau.state];
    verdict = (
      <p className="verdict">
        <span className={`status ${t.cls}`}>{t.label}</span>
        <span className="muted">
          Trend <span className="num">{pct(plateau.rate.pctPerWeek)}</span> a week over{" "}
          {settings.plateauWeeks} weeks
          {plateau.state === "losing" ? ", faster than" : ", slower than"} your{" "}
          <span className="num">{settings.plateauPctPerWeek}%</span> threshold.
        </span>
      </p>
    );
  }

  return (
    <section className="card progress-card" aria-labelledby="working-title">
      <div className="progress-card-head">
        <h2 id="working-title">Is it working?</h2>
      </div>

      {candidates.length > 1 && (
        <div className="form-field focus-picker">
          <label className="form-label" htmlFor="focus-item">
            Dose steps from
          </label>
          <select
            id="focus-item"
            className="form-input"
            value={focusItem?.id ?? ""}
            onChange={(e) => onFocus(e.target.value)}
          >
            {candidates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {verdict}

      {focusItem && rows.length > 0 ? (
        <table className="step-table">
          <caption className="sr-only">Trend weight change at each {focusItem.name} dose</caption>
          <thead>
            <tr>
              <th scope="col">Dose</th>
              <th scope="col">Weeks</th>
              <th scope="col">Change</th>
              <th scope="col">Per week</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ p, rate }) => (
              <tr key={p.id} className={p.open ? "is-current" : undefined}>
                <th scope="row">
                  <span className="step-dose num">
                    {p.doseValue} {p.doseUnit}
                  </span>
                  <span className="step-dates muted">
                    {fmtShort(p.start)}
                    {p.open ? " – now" : ` – ${fmtShort(p.effectiveEnd)}`}
                  </span>
                </th>
                <td className="num">{(p.days / 7).toFixed(1)}</td>
                <td className="num">{rate ? `${lb(rate.to - rate.from)} lb` : "–"}</td>
                <td className="num">{rate ? pct(rate.pctPerWeek) : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        focusItem && (
          <p className="muted small-copy">
            Add {focusItem.name}&apos;s dose history in My Stack to see the rate at each dose.
          </p>
        )
      )}
      {rows.some((r) => !r.rate) && (
        <p className="muted small-copy">
          A dash means fewer than two weigh-ins a week apart at that dose.
        </p>
      )}
    </section>
  );
}
