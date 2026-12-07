import { useMemo, useState } from "react";
import LineChart, { niceDomain } from "./LineChart.jsx";
import { trendSeries } from "../lib/trend.js";
import { dayNumber, fromDayNumber } from "../lib/dates.js";
import { fmtShort } from "../lib/format.js";
import { todayISO } from "../lib/doseCalc.js";

const METRICS = [
  { id: "fatPct", label: "Body fat", unit: "%", digits: 1 },
  { id: "fatLb", label: "Fat mass", unit: "lb", digits: 1 },
  { id: "leanLb", label: "Lean mass", unit: "lb", digits: 1 },
];
const RANGES = [
  { id: "3m", label: "3M", days: 91 },
  { id: "6m", label: "6M", days: 182 },
  { id: "all", label: "All", days: null },
];

function signed(n, digits = 1) {
  const v = Number(n.toFixed(digits));
  if (v === 0) return (0).toFixed(digits);
  return `${v > 0 ? "+" : "−"}${Math.abs(v).toFixed(digits)}`;
}

// Smoothed series for one field (same moving average as trend weight).
function fieldTrend(body, field) {
  return trendSeries(body.filter((r) => Number.isFinite(r[field]) && r[field] > 0).map((r) => ({ date: r.date, lb: r[field] })));
}

// Body composition from the smart scale. Readings jump around, so the
// number shown is the trend, and the useful question it answers is
// "of the weight I've lost, how much was fat?" over weeks, never one day.
export default function BodyCard({ body }) {
  const [metric, setMetric] = useState("fatPct");
  const [range, setRange] = useState("3m");
  const today = todayISO();

  const trends = useMemo(
    () => ({ fatPct: fieldTrend(body, "fatPct"), fatLb: fieldTrend(body, "fatLb"), leanLb: fieldTrend(body, "leanLb") }),
    [body]
  );
  if (trends.fatPct.length < 2) return null;

  const m = METRICS.find((x) => x.id === metric);
  const series = trends[metric];
  const r = RANGES.find((x) => x.id === range);
  const endDay = dayNumber(today);
  const startDay = r.days ? endDay - r.days : series[0].day;
  const visible = series.filter((p) => p.day >= startDay);
  const shown = visible.length >= 2 ? visible : series.slice(-2);
  const [y0, y1] = niceDomain(shown.flatMap((p) => [p.lb, p.trend]), { minSpan: metric === "fatPct" ? 2 : 4 });
  const x0 = Math.min(startDay, shown[0].day);
  const x1 = Math.max(endDay, shown.at(-1).day);
  const xTicks = [x0, Math.round((x0 + x1) / 2), x1].map((x) => ({ x, label: fmtShort(fromDayNumber(x)) }));

  // Fat vs lean change across the same window, from the trends.
  const windowStart = fromDayNumber(startDay);
  const change = (s) => {
    const inWin = s.filter((p) => p.date >= windowStart);
    if (inWin.length < 2) return null;
    return { delta: inWin.at(-1).trend - inWin[0].trend, from: inWin[0].date, days: inWin.at(-1).day - inWin[0].day };
  };
  const fat = change(trends.fatLb);
  const lean = change(trends.leanLb);
  const total = fat && lean ? fat.delta + lean.delta : null;
  const fatShare = total != null && total < -1 && fat.delta < 0 ? Math.round((fat.delta / total) * 100) : null;
  const longEnough = fat && fat.days >= 21;

  const last = series.at(-1);

  return (
    <section className="card progress-card" aria-labelledby="body-title">
      <div className="progress-card-head">
        <h2 id="body-title">Body composition</h2>
      </div>

      <div className="weight-hero">
        <p className="hero-number">
          <span className="num">{last.trend.toFixed(m.digits)}</span>
          <span className="hero-unit">{m.unit}</span>
        </p>
        <p className="hero-caption muted">
          {m.label} trend · scale reading <span className="num">{last.lb.toFixed(m.digits)}{m.unit === "%" ? "%" : ` ${m.unit}`}</span>, {fmtShort(last.date)}
        </p>
      </div>

      {fat && lean && (
        <p className="body-split">
          {longEnough ? (
            <>
              Since {fmtShort(fat.from)}: fat <span className="num">{signed(fat.delta)}</span> lb, lean{" "}
              <span className="num">{signed(lean.delta)}</span> lb
              {fatShare != null && fatShare > 0 && fatShare <= 100 && (
                <>
                  {" "}
                  · about <span className="num">{fatShare}%</span> of the loss was fat
                </>
              )}
              .
            </>
          ) : (
            <span className="muted">Fat and lean change shows after three weeks of readings.</span>
          )}
        </p>
      )}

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
            {x.label}
          </button>
        ))}
      </div>

      <LineChart
        height={190}
        xDomain={[x0, x1]}
        yDomain={[y0, y1]}
        xTicks={xTicks}
        formatY={(v) => (metric === "fatPct" ? v.toFixed(0) : Math.round(v))}
        ariaLabel={`${m.label} chart. Trend ${last.trend.toFixed(m.digits)} ${m.unit}.`}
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
              <span className="num">
                {" "}
                · trend {pt.trend.toFixed(m.digits)} · scale {pt.lb.toFixed(m.digits)}{m.unit === "%" ? "%" : ` ${m.unit}`}
              </span>
            </>
          );
        }}
      />

      <div className="chart-foot">
        <p className="chart-legend muted">
          <span className="legend-swatch is-dot" aria-hidden="true" /> Scale
          <span className="legend-swatch is-line" aria-hidden="true" /> Trend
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
      <p className="card-note muted">
        Scale body fat is an estimate that moves with water and time of day.
        Trust the direction over weeks, on the same scale, more than any single number.
      </p>
    </section>
  );
}
