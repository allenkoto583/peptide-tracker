import { useEffect, useLayoutEffect, useRef, useState } from "react";

// A small SVG chart drawn in-house: a few gridlines, any number of series
// (pale dots for raw readings, a strong line for the trend, a dashed line for
// a projection, an optional soft area), vertical markers for dose changes,
// and touch scrubbing that reports the nearest point.
//
// series: [{ id, kind: "dots" | "line" | "dashed" | "area", points: [{ x, y }] }]
// markers: [{ x, label }]
// scrubSeries: id of the series the scrubber snaps to
// renderScrub: (point) => node shown in the readout while scrubbing

const PAD = { top: 14, right: 12, bottom: 26, left: 40 };

function niceStep(range, target = 4) {
  const raw = range / target;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  const step = n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10;
  return step * pow;
}

export function niceDomain(values, { padFrac = 0.08, minSpan = 1 } = {}) {
  const finite = values.filter(Number.isFinite);
  if (!finite.length) return [0, 1];
  let lo = Math.min(...finite);
  let hi = Math.max(...finite);
  if (hi - lo < minSpan) {
    const mid = (hi + lo) / 2;
    lo = mid - minSpan / 2;
    hi = mid + minSpan / 2;
  }
  const pad = (hi - lo) * padFrac;
  return [lo - pad, hi + pad];
}

function path(points, sx, sy) {
  return points.map((p, i) => `${i ? "L" : "M"}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join("");
}

export default function LineChart({
  height = 200,
  xDomain,
  yDomain,
  series,
  markers = [],
  formatY = (v) => v,
  xTicks = [],
  scrubSeries,
  renderScrub,
  ariaLabel,
  yTickCount = 4,
  bands = [],
}) {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(340);
  const [scrub, setScrub] = useState(null);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    setWidth(el.clientWidth || 340);
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width) || 340));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Clear a stale readout when the data changes underneath it.
  useEffect(() => setScrub(null), [xDomain[0], xDomain[1]]);

  const [x0, x1] = xDomain;
  const [y0, y1] = yDomain;
  const innerW = Math.max(10, width - PAD.left - PAD.right);
  const innerH = height - PAD.top - PAD.bottom;
  const sx = (x) => PAD.left + ((x - x0) / (x1 - x0 || 1)) * innerW;
  const sy = (y) => PAD.top + (1 - (y - y0) / (y1 - y0 || 1)) * innerH;

  const step = niceStep(y1 - y0, yTickCount);
  const ticks = [];
  for (let v = Math.ceil(y0 / step) * step; v <= y1 + 1e-9; v += step) ticks.push(v);

  const snap = series.find((s) => s.id === scrubSeries)?.points ?? [];

  function onPointer(e) {
    if (!snap.length || !renderScrub) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * width;
    const x = x0 + ((px - PAD.left) / innerW) * (x1 - x0);
    let best = snap[0];
    for (const p of snap) if (Math.abs(p.x - x) < Math.abs(best.x - x)) best = p;
    setScrub(best);
  }

  return (
    <div className="chart" ref={wrapRef}>
      <div className="chart-readout" aria-live="polite">
        {scrub && renderScrub ? renderScrub(scrub) : null}
      </div>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          onPointer(e);
        }}
        onPointerMove={(e) => (e.buttons || e.pointerType === "mouse" ? onPointer(e) : null)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setScrub(null)}
        style={{ touchAction: renderScrub ? "pan-y" : "auto" }}
      >
        {bands.map((b, i) => (
          <rect
            key={i}
            className={`chart-band ${b.className ?? ""}`}
            x={PAD.left}
            width={innerW}
            y={sy(Math.min(y1, b.to))}
            height={Math.max(0, sy(Math.max(y0, b.from)) - sy(Math.min(y1, b.to)))}
          />
        ))}

        {ticks.map((v) => (
          <g key={v}>
            <line className="chart-grid" x1={PAD.left} x2={width - PAD.right} y1={sy(v)} y2={sy(v)} />
            <text className="chart-tick" x={PAD.left - 8} y={sy(v)} textAnchor="end" dominantBaseline="central">
              {formatY(v)}
            </text>
          </g>
        ))}

        {xTicks.map((t) => (
          <text
            key={t.x}
            className="chart-tick"
            x={Math.min(width - PAD.right, Math.max(PAD.left, sx(t.x)))}
            y={height - 6}
            textAnchor={sx(t.x) < PAD.left + 20 ? "start" : sx(t.x) > width - PAD.right - 20 ? "end" : "middle"}
          >
            {t.label}
          </text>
        ))}

        {markers
          .filter((m) => m.x >= x0 && m.x <= x1)
          .map((m) => (
            <g key={`${m.x}-${m.label}`} className="chart-marker">
              <line x1={sx(m.x)} x2={sx(m.x)} y1={PAD.top} y2={PAD.top + innerH} />
              {m.label && (
                <text x={sx(m.x) + 4} y={PAD.top + 10} className="chart-marker-label">
                  {m.label}
                </text>
              )}
            </g>
          ))}

        {series.map((s) => {
          const pts = s.points.filter((p) => Number.isFinite(p.y));
          if (!pts.length) return null;
          if (s.kind === "dots") {
            return (
              <g key={s.id} className={`chart-dots ${s.className ?? ""}`}>
                {pts.map((p) => (
                  <circle key={p.x} cx={sx(p.x)} cy={sy(p.y)} r={3.2} />
                ))}
              </g>
            );
          }
          if (s.kind === "area") {
            const d = `${path(pts, sx, sy)}L${sx(pts.at(-1).x)},${sy(y0)}L${sx(pts[0].x)},${sy(y0)}Z`;
            return <path key={s.id} className={`chart-area ${s.className ?? ""}`} d={d} />;
          }
          return (
            <path
              key={s.id}
              className={`chart-line${s.kind === "dashed" ? " is-dashed" : ""} ${s.className ?? ""}`}
              d={path(pts, sx, sy)}
            />
          );
        })}

        {scrub && (
          <g className="chart-scrub">
            <line x1={sx(scrub.x)} x2={sx(scrub.x)} y1={PAD.top} y2={PAD.top + innerH} />
            <circle cx={sx(scrub.x)} cy={sy(scrub.y)} r={5.5} />
          </g>
        )}
      </svg>
    </div>
  );
}
