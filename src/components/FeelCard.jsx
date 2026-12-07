import { useState } from "react";
import Icon from "./Icon.jsx";
import { peptides } from "../data/peptides.js";
import { addDays, parseISODate } from "../lib/dates.js";
import { todayISO } from "../lib/doseCalc.js";
import { fmtShort } from "../lib/format.js";
import { CHECKIN_FIELDS, SEVERITY, dayAfterText, doseContext, symptomLabel } from "../lib/outcomes.js";

// A week at a glance: dose days on top, then each check-in score, then the
// worst side effect of the day. Lining them up in one grid is what shows a
// pattern like "nausea on the day after a dose".
export default function FeelCard({ checkins, symptoms, doses, stack, onCheckIn, onSymptom, onDeleteSymptom }) {
  const [weeksBack, setWeeksBack] = useState(0);
  const today = todayISO();
  const end = addDays(today, -7 * weeksBack);
  const days = Array.from({ length: 7 }, (_, i) => addDays(end, i - 6));

  const doseDays = new Set((doses ?? []).map((d) => d.date));
  const worst = {};
  for (const s of symptoms ?? []) worst[s.date] = Math.max(worst[s.date] ?? 0, Number(s.severity) || 0);
  const hasCheckinToday = !!checkins?.[today];

  const longActing = new Set(
    (stack ?? []).filter((it) => peptides.find((p) => p.id === it.peptideId)?.pk).map((it) => it.id)
  );
  const contextDoses = longActing.size
    ? (doses ?? []).filter((d) => longActing.has(d.stackItemId))
    : doses;
  const recent = [...(symptoms ?? [])].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 6);
  const rangeLabel = `${fmtShort(days[0])} – ${fmtShort(days[6])}`;

  return (
    <section className="card progress-card" aria-labelledby="feel-title">
      <div className="progress-card-head">
        <h2 id="feel-title">How you&apos;ve felt</h2>
      </div>

      <div className="feel-actions">
        <button className={hasCheckinToday ? "link-button" : "primary-button"} onClick={onCheckIn}>
          {hasCheckinToday ? "Edit today's check-in" : "Check in"}
        </button>
        <button className="link-button" onClick={onSymptom}>
          Log side effect
        </button>
      </div>

      <div className="week-pager">
        <button
          className="pager-btn"
          onClick={() => setWeeksBack((w) => w + 1)}
          aria-label="Earlier week"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <span className="week-pager-label num">{weeksBack === 0 ? "Last 7 days" : rangeLabel}</span>
        <button
          className="pager-btn"
          onClick={() => setWeeksBack((w) => Math.max(0, w - 1))}
          disabled={weeksBack === 0}
          aria-label="Later week"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>

      <table className="feel-grid">
        <caption className="sr-only">Doses, check-in scores out of 5 and side effects, {rangeLabel}</caption>
        <colgroup>
          <col className="feel-label-col" />
          {days.map((d) => (
            <col key={d} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <td />
            {days.map((d) => (
              <th key={d} scope="col" className={d === today ? "is-today" : undefined}>
                <span className="feel-dow">{parseISODate(d).toLocaleDateString(undefined, { weekday: "narrow" })}</span>
                <span className="feel-date num">{parseISODate(d).getDate()}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Dose</th>
            {days.map((d) => (
              <td key={d}>
                {doseDays.has(d) ? (
                  <span className="feel-dose" aria-label="Dose logged">
                    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M3.5 8.5l3 3 6-6.5" /></svg>
                  </span>
                ) : (
                  <span className="sr-only">No dose</span>
                )}
              </td>
            ))}
          </tr>
          {CHECKIN_FIELDS.map((f) => (
            <tr key={f.id}>
              <th scope="row">{f.label}</th>
              {days.map((d) => {
                const v = checkins?.[d]?.[f.id];
                return (
                  <td key={d}>
                    {v ? (
                      <span className="feel-score num" data-v={v}>
                        {v}
                      </span>
                    ) : (
                      <span className="feel-empty" aria-label="No answer" />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr>
            <th scope="row">Side effects</th>
            {days.map((d) => {
              const w = worst[d];
              return (
                <td key={d}>
                  {w ? (
                    <span className={`feel-sx sev-${w}`} aria-label={`Worst: ${SEVERITY[w]}`} />
                  ) : (
                    <span className="sr-only">None</span>
                  )}
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>

      {recent.length > 0 && (
        <>
          <h3 className="progress-subhead">Recent side effects</h3>
          <ul className="entry-list">
            {recent.map((s) => {
              const ctx = doseContext(contextDoses, stack, s.date, Date.parse(s.at));
              return (
                <li key={s.id} className="entry-row">
                  <span className="entry-main">
                    <span className="entry-value">
                      {symptomLabel(s.symptom)}{" "}
                      <span className={`sev-text sev-${s.severity}`}>{SEVERITY[s.severity]}</span>
                    </span>
                    <span className="muted">
                      {fmtShort(s.date)}
                      {ctx ? ` · ${dayAfterText(ctx)}` : ""}
                    </span>
                  </span>
                  <button
                    className="icon-btn"
                    onClick={() => onDeleteSymptom(s)}
                    aria-label={`Delete ${symptomLabel(s.symptom)}, ${fmtShort(s.date)}`}
                  >
                    <Icon name="trash" size={20} />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
