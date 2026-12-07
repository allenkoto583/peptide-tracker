import { useMemo } from "react";
import LineChart from "./LineChart.jsx";
import { levelCurve } from "../lib/pk.js";
import { fmtShort } from "../lib/format.js";
import { toISODate } from "../lib/dates.js";

const DAY = 86400000;

// Estimated level for one compound: the last four weeks from logged doses,
// plus a dashed look ahead if no further dose is logged. Shown as a share of
// the steady-state peak at the current dose, because the model has no
// volume or bioavailability, only shape.
export default function LevelCard({ item, pk, doses, now = Date.now() }) {
  const from = now - 28 * DAY;
  const ahead = now + 5 * DAY;
  const curve = useMemo(
    () => levelCurve({ pk, item, doses, fromMs: from, toMs: ahead, stepH: 3 }),
    // `now` changes every render; re-run when the inputs actually change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pk, item, doses]
  );
  if (!curve) return null;

  const past = curve.points.filter((p) => p.t <= now);
  const future = curve.points.filter((p) => p.t >= now - 3 * 3600000);
  const current = past.at(-1)?.pct ?? null;
  const assumed = curve.logged.filter((d) => d.assumed && d.t >= from).length;

  const toX = (t) => t / DAY;
  const xTicks = [
    { x: toX(from), label: fmtShort(toISODate(new Date(from))) },
    { x: toX(now - 14 * DAY), label: fmtShort(toISODate(new Date(now - 14 * DAY))) },
    { x: toX(now), label: "Now" },
  ];
  const top = Math.max(110, ...curve.points.map((p) => p.pct + 5));
  const doseMarks = curve.logged.filter((d) => d.t >= from).map((d) => ({ x: toX(d.t), label: "" }));

  return (
    <section className="card progress-card" aria-labelledby={`level-${item.id}`}>
      <div className="progress-card-head">
        <h2 id={`level-${item.id}`}>{item.name} level</h2>
        <span className={`tag${pk.confidence === "low" ? " tag-warn" : ""}`}>
          {pk.confidence === "low" ? "Low confidence" : "From label data"}
        </span>
      </div>

      {curve.logged.length === 0 ? (
        <p className="muted empty-copy">Log a dose to see the estimated level curve.</p>
      ) : (
        <>
          <div className="weight-hero">
            <p className="hero-number">
              <span className="num">{current != null ? Math.round(current) : "–"}</span>
              <span className="hero-unit">%</span>
            </p>
            <p className="hero-caption muted">
              of the steady-state peak at {item.doseValue} {item.doseUnit}
            </p>
          </div>
          <LineChart
            height={170}
            xDomain={[toX(from), toX(ahead)]}
            yDomain={[0, top]}
            yTickCount={2}
            formatY={(v) => `${Math.round(v)}%`}
            xTicks={xTicks}
            markers={[{ x: toX(now), label: "" }, ...doseMarks]}
            ariaLabel={`Estimated ${item.name} level, about ${Math.round(current ?? 0)} percent of steady state now.`}
            series={[
              { id: "area", kind: "area", points: past.map((p) => ({ x: toX(p.t), y: p.pct })) },
              { id: "past", kind: "line", points: past.map((p) => ({ x: toX(p.t), y: p.pct })) },
              { id: "ahead", kind: "dashed", points: future.map((p) => ({ x: toX(p.t), y: p.pct })) },
            ]}
            scrubSeries="past"
            renderScrub={(p) => (
              <>
                <strong>{fmtShort(toISODate(new Date(p.x * DAY)))}</strong>
                <span className="num"> · about {Math.round(p.y)}%</span>
              </>
            )}
          />
          <p className="chart-legend muted">
            <span className="legend-swatch is-line" aria-hidden="true" /> Estimate
            <span className="legend-swatch is-dashed" aria-hidden="true" /> If no dose is logged
            <span className="legend-swatch is-marker" aria-hidden="true" /> Dose
          </p>
        </>
      )}

      <p className="muted small-copy">
        Model estimate, not a blood level. {pk.note}
        {assumed > 0 &&
          ` ${assumed} dose${assumed === 1 ? " was" : "s were"} logged before amounts were saved, so ${
            assumed === 1 ? "it uses" : "they use"
          } your current dose.`}
      </p>
    </section>
  );
}
