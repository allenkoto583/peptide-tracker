import { useMemo } from "react";
import LineChart, { niceDomain } from "./LineChart.jsx";
import { adaptiveTdee, intakeForGoal } from "../lib/tdee.js";
import { resolvedPhases } from "../lib/protocol.js";
import { addDays, dayNumber, fromDayNumber } from "../lib/dates.js";
import { fmtShort } from "../lib/format.js";
import { todayISO } from "../lib/doseCalc.js";

const fmt = (n) => Math.round(n).toLocaleString();

// "How much do I burn?" from complete food days and the weight trend.
// Code does the arithmetic; the card says how sure it is and why.
export default function EnergyCard({ foodlog, series, focusItem, settings, onUseTarget, onGoToFood }) {
  const today = todayISO();
  const doseChangeDates = useMemo(
    () =>
      focusItem
        ? resolvedPhases(focusItem, today)
            .slice(1)
            .map((p) => p.start)
        : [],
    [focusItem, today],
  );
  const est = useMemo(
    () => adaptiveTdee({ foodlog, series, today, doseChangeDates }),
    [foodlog, series, today, doseChangeDates],
  );
  const anyFood = Object.values(foodlog ?? {}).some((d) => d?.entries?.length);
  if (!anyFood) return null;

  const goal = settings.goalPctPerWeek == null ? null : Number(settings.goalPctPerWeek);
  const trendLb = series.at(-1)?.trend ?? null;
  const suggested = est.tdee && Number.isFinite(goal) ? intakeForGoal(est.tdee, trendLb, goal) : null;
  const target = Number(settings.calorieTarget) || null;

  // Last 28 days of complete-day intake, with the estimate as a dashed line.
  const endDay = dayNumber(addDays(today, -1));
  const startDay = endDay - 27;
  const points = [];
  for (let d = startDay; d <= endDay; d++) {
    const iso = fromDayNumber(d);
    const day = foodlog?.[iso];
    if (day?.complete)
      points.push({
        x: d,
        y: day.entries.reduce((s, e) => s + (Number(e.kcal) || 0), 0),
      });
  }
  const lines = [];
  if (est.tdee)
    lines.push({
      id: "tdee",
      kind: "dashed",
      points: [
        { x: startDay, y: est.tdee },
        { x: endDay, y: est.tdee },
      ],
    });
  if (target)
    lines.push({
      id: "target",
      kind: "line",
      className: "is-faint",
      points: [
        { x: startDay, y: target },
        { x: endDay, y: target },
      ],
    });
  const [y0, y1] = niceDomain([...points.map((p) => p.y), est.tdee, target].filter(Number.isFinite), { minSpan: 600 });

  return (
    <section className="card progress-card" aria-labelledby="energy-title">
      <div className="progress-card-head">
        <h2 id="energy-title">Calories burned</h2>
        {est.tdee && est.confidence === "low" && <span className="tag tag-warn">Low confidence</span>}
      </div>

      {est.tdee ? (
        <>
          <div className="weight-hero">
            <p className="hero-number">
              <span className="num">{fmt(est.tdee)}</span>
              <span className="hero-unit">kcal a day</span>
            </p>
            <p className="hero-caption muted">
              Estimated from <span className="num">{est.completeDays}</span> complete days (average{" "}
              <span className="num">{fmt(est.intake)}</span> kcal eaten) and your trend weight{" "}
              {est.changeLb <= 0 ? "falling" : "rising"}{" "}
              <span className="num">{Math.abs(est.changeLb).toFixed(1)}</span> lb over{" "}
              <span className="num">{est.span}</span> days.
            </p>
          </div>
          {est.reasons.length > 0 && (
            <ul className="reason-list">
              {est.reasons.map((r) => (
                <li key={r} className="muted">
                  {r}
                </li>
              ))}
            </ul>
          )}
          {suggested && (
            <div className="goal-line">
              <p>
                {goal === 0 ? (
                  <>To hold your weight, that&apos;s</>
                ) : (
                  <>
                    To {goal > 0 ? "gain" : "lose"} <span className="num">{Math.abs(goal)}%</span> of your weight a
                    week, that&apos;s
                  </>
                )}{" "}
                about <strong className="num">{fmt(suggested)} kcal</strong> a day.
              </p>
              {target !== suggested && (
                <button className="link-button small" onClick={() => onUseTarget(suggested)}>
                  Use as my target
                </button>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          <p className="muted empty-copy">
            {est.reasons[0]} Log everything you eat and turn on <strong>Day complete</strong> on the Food tab. The
            estimate starts after two weeks.
          </p>
          <div className="meter" aria-label={`${est.completeDays} of ${est.needDays} complete days`}>
            <span
              className="meter-fill"
              style={{
                width: `${Math.min(100, (est.completeDays / est.needDays) * 100)}%`,
              }}
            />
          </div>
          <button className="link-button" onClick={onGoToFood}>
            Go to Food
          </button>
        </>
      )}

      {points.length >= 3 && (
        <>
          <LineChart
            height={160}
            xDomain={[startDay, endDay]}
            yDomain={[y0, y1]}
            xTicks={[startDay, Math.round((startDay + endDay) / 2), endDay].map((x) => ({
              x,
              label: fmtShort(fromDayNumber(x)),
            }))}
            formatY={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : Math.round(v))}
            ariaLabel="Calories eaten on complete days over the last four weeks."
            series={[{ id: "eaten", kind: "dots", points }, ...lines]}
            scrubSeries="eaten"
            renderScrub={(p) => (
              <>
                <strong>{fmtShort(fromDayNumber(p.x))}</strong>
                <span className="num"> · {fmt(p.y)} kcal eaten</span>
              </>
            )}
          />
          <p className="chart-legend muted">
            <span className="legend-swatch is-dot" aria-hidden="true" /> Eaten (complete days)
            {est.tdee && (
              <>
                <span className="legend-swatch is-dashed" aria-hidden="true" /> Burned
              </>
            )}
            {target && (
              <>
                <span className="legend-swatch is-faint-line" aria-hidden="true" /> Target
              </>
            )}
          </p>
        </>
      )}
    </section>
  );
}
