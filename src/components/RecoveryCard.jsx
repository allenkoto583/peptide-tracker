import { useMemo, useState } from "react";
import LineChart, { niceDomain } from "./LineChart.jsx";
import { afterDoseComparison, daySeries, meanOver, minutesText, rollingMean } from "../lib/wearables.js";
import { addDays, dayNumber, fromDayNumber } from "../lib/dates.js";
import { fmtShort } from "../lib/format.js";
import { todayISO } from "../lib/doseCalc.js";

const METRICS = [
  { id: "hrv", label: "HRV", unit: "ms", fmt: (v) => Math.round(v), higherIsBetter: true },
  { id: "rhr", label: "Resting HR", short: "Resting", unit: "bpm", fmt: (v) => Math.round(v), higherIsBetter: false },
  { id: "recovery", label: "Recovery", unit: "%", fmt: (v) => Math.round(v), higherIsBetter: true },
  { id: "sleepMin", label: "Sleep", unit: "", fmt: (v) => minutesText(v), higherIsBetter: true },
];
const RANGES = [
  { id: "30", label: "30D", days: 30 },
  { id: "90", label: "90D", days: 90 },
];

// WHOOP recovery and sleep: last night against your own 30-day normal,
// a chart with dose days marked, and how the day after a dose compares.
export default function RecoveryCard({ days, focusItem, doses }) {
  const [metric, setMetric] = useState("hrv");
  const [range, setRange] = useState("30");
  const today = todayISO();

  const latest = useMemo(() => {
    const all = Object.values(days ?? {}).filter((d) => d.recovery != null || d.hrv != null || d.sleepMin != null);
    return all.sort((a, b) => (a.date < b.date ? 1 : -1))[0] ?? null;
  }, [days]);
  if (!latest) return null;

  const m = METRICS.find((x) => x.id === metric);
  const r = RANGES.find((x) => x.id === range);
  const endDay = dayNumber(today);
  const startDay = endDay - r.days;
  const all = daySeries(days, metric).map((d) => ({ day: dayNumber(d.date), y: d[metric], date: d.date }));
  const shown = all.filter((p) => p.day >= startDay);
  const avg = rollingMean(all).filter((p) => p.x >= startDay);

  const doseDates = focusItem ? (doses ?? []).filter((d) => d.stackItemId === focusItem.id).map((d) => d.date) : [];
  const markers = doseDates
    .map((d) => dayNumber(d))
    .filter((x) => x >= startDay && x <= endDay)
    .map((x) => ({ x, label: "" }));
  const compare = focusItem ? afterDoseComparison(days, metric, doseDates, { addDaysFn: addDays }) : null;

  const baseline = (field) => meanOver(days, field, addDays(latest.date, -1), 30, addDays);
  const tiles = METRICS.map((x) => {
    const v = latest[x.id];
    const base = baseline(x.id);
    return { ...x, value: v, base: base && base.n >= 7 ? base.mean : null };
  });

  const [y0, y1] = niceDomain(shown.map((p) => p.y), { minSpan: metric === "sleepMin" ? 60 : 6 });
  const xTicks = [startDay, Math.round((startDay + endDay) / 2), endDay].map((x) => ({ x, label: fmtShort(fromDayNumber(x)) }));
  const dayLabel = latest.date === today ? "Today" : latest.date === addDays(today, -1) ? "Yesterday" : fmtShort(latest.date);

  return (
    <section className="card progress-card" aria-labelledby="recovery-title">
      <div className="progress-card-head">
        <h2 id="recovery-title">Recovery and sleep</h2>
        <span className="muted head-meta">WHOOP · {dayLabel}</span>
      </div>

      <dl className="stat-grid">
        {tiles.map((t) => {
          let delta = null;
          if (t.value != null && t.base != null) {
            const diff = t.value - t.base;
            const pct = Math.abs(diff) / t.base;
            if (pct >= 0.1) {
              const good = t.higherIsBetter ? diff > 0 : diff < 0;
              delta = { good, text: diff > 0 ? "above" : "below" };
            }
          }
          return (
            <div key={t.id} className="stat">
              <dt className="muted">{t.label}</dt>
              <dd>
                <span className="stat-value num">{t.value != null ? t.fmt(t.value) : "–"}</span>
                {t.unit && t.value != null && <span className="stat-unit">{t.unit}</span>}
              </dd>
              <dd className="stat-sub muted">
                {t.base != null ? (
                  <>
                    30-day <span className="num">{t.fmt(t.base)}</span>
                    {delta && <span className={`stat-flag ${delta.good ? "is-good" : "is-low"}`}> · {delta.text}</span>}
                  </>
                ) : (
                  "Building your normal"
                )}
              </dd>
            </div>
          );
        })}
      </dl>

      <div className="segmented" role="radiogroup" aria-label="Measure">
        {METRICS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="radio"
            aria-checked={metric === x.id}
            className={`segmented-btn${metric === x.id ? " is-on" : ""}`}
            onClick={() => setMetric(x.id)}
          >
            {x.short ?? x.label}
          </button>
        ))}
      </div>

      {shown.length < 2 ? (
        <p className="muted empty-copy">Not enough {m.label.toLowerCase()} readings in this range yet.</p>
      ) : (
        <LineChart
          height={180}
          xDomain={[startDay, endDay]}
          yDomain={[y0, y1]}
          xTicks={xTicks}
          markers={markers}
          formatY={(v) => (metric === "sleepMin" ? `${Math.round(v / 60)}h` : Math.round(v))}
          ariaLabel={`${m.label} over ${r.days} days.`}
          series={[
            { id: "raw", kind: "dots", points: shown.map((p) => ({ x: p.day, y: p.y })) },
            { id: "avg", kind: "line", points: avg },
          ]}
          scrubSeries="raw"
          renderScrub={(p) => (
            <>
              <strong>{fmtShort(fromDayNumber(p.x))}</strong>
              <span className="num">
                {" "}
                · {m.fmt(p.y)}
                {m.unit ? ` ${m.unit}` : ""}
              </span>
            </>
          )}
        />
      )}

      <div className="chart-foot">
        <p className="chart-legend muted">
          <span className="legend-swatch is-dot" aria-hidden="true" /> Day
          <span className="legend-swatch is-line" aria-hidden="true" /> 7-day average
          {markers.length > 0 && (
            <>
              <span className="legend-swatch is-marker" aria-hidden="true" /> {focusItem.name} dose
            </>
          )}
        </p>
        <div className="segmented segmented-small" role="radiogroup" aria-label="Chart range">
          {RANGES.map((x) => (
            <button
              key={x.id}
              type="button"
              role="radio"
              aria-checked={range === x.id}
              className={`segmented-btn${range === x.id ? " is-on" : ""}`}
              onClick={() => setRange(x.id)}
            >
              {x.label}
            </button>
          ))}
        </div>
      </div>

      {compare && (
        <p className="card-note">
          {m.label} the day after a {focusItem.name} dose averages{" "}
          <strong className="num">
            {m.fmt(compare.after)}
            {m.unit ? ` ${m.unit}` : ""}
          </strong>
          , against <span className="num">{m.fmt(compare.other)}{m.unit ? ` ${m.unit}` : ""}</span> later in the week
          <span className="muted"> ({compare.nAfter} doses)</span>.
        </p>
      )}
    </section>
  );
}
