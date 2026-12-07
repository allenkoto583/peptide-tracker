import { useMemo, useState } from "react";
import LineChart, { niceDomain } from "./LineChart.jsx";
import Icon from "./Icon.jsx";
import { recentRate } from "../lib/trend.js";
import { dayNumber, fromDayNumber } from "../lib/dates.js";
import { fmtShort } from "../lib/format.js";
import { resolvedPhases } from "../lib/protocol.js";
import { todayISO } from "../lib/doseCalc.js";

const RANGES = [
  { id: "1m", label: "1M", days: 30 },
  { id: "3m", label: "3M", days: 91 },
  { id: "6m", label: "6M", days: 182 },
  { id: "all", label: "All", days: null },
];

export const fmtLb = (n) => (n == null ? "–" : n.toFixed(1));

function signed(n, digits = 1) {
  if (n == null) return "–";
  const v = Number(n.toFixed(digits));
  if (v === 0) return (0).toFixed(digits);
  return `${v > 0 ? "+" : "−"}${Math.abs(v).toFixed(digits)}`;
}

// Weight: the trend number up top, then raw weigh-ins as pale dots under a
// strong trend line, with the focus compound's dose changes marked.
export default function WeightCard({ series, weights, focusItem, onLog, onDelete }) {
  const [range, setRange] = useState("3m");
  const [shownCount, setShownCount] = useState(4);
  const today = todayISO();

  const last = series.at(-1);
  const month = useMemo(() => recentRate(series, 30), [series]);

  if (!series.length) {
    return (
      <section className="card progress-card" aria-labelledby="weight-title">
        <div className="progress-card-head">
          <h2 id="weight-title">Weight</h2>
        </div>
        <p className="muted empty-copy">
          Log a weigh-in each morning. After a week or two the trend line
          shows where your weight is really heading, without the daily noise.
        </p>
        <button className="primary-button full" onClick={onLog}>
          Log your first weigh-in
        </button>
      </section>
    );
  }

  const r = RANGES.find((x) => x.id === range);
  const endDay = dayNumber(today);
  const startDay = r.days ? endDay - r.days : series[0].day;
  const visible = series.filter((p) => p.day >= startDay);
  const shown = visible.length ? visible : series.slice(-1);
  const [y0, y1] = niceDomain(shown.flatMap((p) => [p.lb, p.trend]), { minSpan: 4 });
  const x0 = Math.min(startDay, shown[0].day);
  const x1 = Math.max(endDay, shown.at(-1).day);

  const markers = focusItem
    ? resolvedPhases(focusItem, today)
        .slice(1)
        .map((p) => ({ x: dayNumber(p.start), label: `${p.doseValue} ${p.doseUnit}` }))
    : [];

  const mid = Math.round((x0 + x1) / 2);
  const xTicks = [x0, mid, x1].map((x) => ({ x, label: fmtShort(fromDayNumber(x)) }));

  const change30 = month ? month.to - month.from : null;
  const recent = [...weights].sort((a, b) => (a.at < b.at ? 1 : -1));
  const list = recent.slice(0, shownCount);

  return (
    <section className="card progress-card" aria-labelledby="weight-title">
      <div className="progress-card-head">
        <h2 id="weight-title">Weight</h2>
        <button className="link-button" onClick={onLog}>
          Log weight
        </button>
      </div>

      <div className="weight-hero">
        <p className="hero-number">
          <span className="num">{fmtLb(last.trend)}</span>
          <span className="hero-unit">lb</span>
        </p>
        <p className="hero-caption muted">
          Trend weight
          {change30 != null && (
            <>
              {" · "}
              <span className="num">{signed(change30)}</span> lb in {month.spanDays} days
            </>
          )}
        </p>
        <p className="hero-caption muted">
          Last weigh-in <span className="num">{fmtLb(last.lb)}</span> lb, {fmtShort(last.date)}
        </p>
      </div>

      <div className="segmented range-toggle" role="radiogroup" aria-label="Chart range">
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

      <LineChart
        height={210}
        xDomain={[x0, x1]}
        yDomain={[y0, y1]}
        xTicks={xTicks}
        markers={markers}
        formatY={(v) => Math.round(v)}
        ariaLabel={`Weight chart. Trend ${fmtLb(last.trend)} pounds${
          change30 != null ? `, ${signed(change30)} pounds over ${month.spanDays} days` : ""
        }.`}
        series={[
          { id: "raw", kind: "dots", points: shown.map((p) => ({ x: p.day, y: p.lb })) },
          { id: "trend", kind: "line", points: shown.map((p) => ({ x: p.day, y: p.trend })) },
        ]}
        scrubSeries="trend"
        renderScrub={(p) => {
          const pt = series.find((s) => s.day === p.x);
          return (
            <>
              <strong>{fmtShort(pt.date)}</strong>
              <span className="num"> · trend {fmtLb(pt.trend)} lb · scale {fmtLb(pt.lb)} lb</span>
            </>
          );
        }}
      />
      <p className="chart-legend muted">
        <span className="legend-swatch is-dot" aria-hidden="true" /> Scale
        <span className="legend-swatch is-line" aria-hidden="true" /> Trend
        {markers.length > 0 && (
          <>
            <span className="legend-swatch is-marker" aria-hidden="true" /> {focusItem.name} dose change
          </>
        )}
      </p>

      <h3 className="progress-subhead">Weigh-ins</h3>
      <ul className="entry-list">
        {list.map((w) => (
          <li key={w.id} className="entry-row">
            <span className="entry-main">
              <span className="num entry-value">{fmtLb(w.lb)} lb</span>
              <span className="muted">
                {fmtShort(w.date)}
                {w.source === "withings" && <span className="entry-tag"> · Withings</span>}
              </span>
            </span>
            <button
              className="icon-btn"
              onClick={() => onDelete(w)}
              aria-label={`Delete weigh-in ${fmtLb(w.lb)} pounds, ${fmtShort(w.date)}`}
            >
              <Icon name="trash" size={20} />
            </button>
          </li>
        ))}
      </ul>
      {recent.length > 4 && (
        <button
          className="text-button"
          onClick={() => setShownCount((n) => (n >= recent.length ? 4 : n + 20))}
        >
          {shownCount >= recent.length ? "Show fewer" : `Show ${Math.min(20, recent.length - shownCount)} more`}
        </button>
      )}
    </section>
  );
}
