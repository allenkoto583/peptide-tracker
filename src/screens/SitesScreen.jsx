import { useEffect, useRef, useState } from "react";
import { useLocalStorageState } from "../hooks/useLocalStorageState.js";
import { fmtShort } from "../lib/format.js";

const VW = 200;
const VH = 480;

// Per-tap step (in the 200x480 space) for the mobile arrow-pad "nudge" controls.
const NUDGE = 3;

// Widen the drawn silhouette around its vertical center line (x = 100) so there's
// more surface area to place and separate sites. This only reshapes the artwork —
// the 200x480 coordinate space and every saved site coordinate stay untouched, so
// previously hand-placed sites remain valid.
const WIDEN = 1.2;
const wx = (x) => +(100 + (x - 100) * WIDEN).toFixed(1);

// Build a smooth, closed outline through a set of points (Catmull-Rom -> cubic
// bezier). Keeps the body silhouette clean and continuous.
function catmullRomClosed(points) {
  const n = points.length;
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < n; i++) {
    const [p0x, p0y] = points[(i - 1 + n) % n];
    const [p1x, p1y] = points[i];
    const [p2x, p2y] = points[(i + 1) % n];
    const [p3x, p3y] = points[(i + 2) % n];
    const c1x = p1x + (p2x - p0x) / 6;
    const c1y = p1y + (p2y - p0y) / 6;
    const c2x = p2x - (p3x - p1x) / 6;
    const c2y = p2y - (p3y - p1y) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2x.toFixed(1)} ${p2y.toFixed(1)}`;
  }
  return `${d} Z`;
}

// Left half of the body outline, traced clockwise from the neck down to the
// inner thigh. The right half is mirrored around the horizontal center so the
// figure stays symmetric about x = 100.
const BODY_HALF = [
  [93, 54],  [88, 68],   // neck (top, base)
  [56, 77],  [48, 100],  // shoulder tip, deltoid
  [46, 155], [45, 212],  // elbow outer, wrist outer
  [47, 250], [54, 261], [61, 250], // hand (outer, tip, inner)
  [58, 210], [61, 155],  // wrist inner, elbow inner
  [63, 106], // armpit
  [65, 140], [68, 198],  // ribs, waist (narrowest)
  [58, 240], // hip / pelvis (widest)
  [60, 264], [62, 312],  // upper thigh, thigh
  [67, 362],             // knee
  [63, 404], [71, 448],  // calf, ankle
  [60, 462], [90, 462],  // foot (toe, inner)
  [89, 448], [90, 404], [91, 362], // ankle inner, calf inner, knee inner
  [95, 300], // inner thigh
];

const BODY_POINTS = [
  ...BODY_HALF.map(([x, y]) => [wx(x), y]),
  [100, 262], // crotch (center)
  ...[...BODY_HALF].reverse().map(([x, y]) => [VW - wx(x), y]),
];

const BODY_PATH = catmullRomClosed(BODY_POINTS);

const DEFAULT_SITE_LIST = [
  { id: "upper-left",   label: "Upper left",     x: 76,  y: 156, view: "front" },
  { id: "upper-right",  label: "Upper right",    x: 124, y: 156, view: "front" },
  { id: "loveh-left",   label: "Love handles L", x: 66,  y: 196, view: "front" },
  { id: "loveh-right",  label: "Love handles R", x: 134, y: 196, view: "front" },
  { id: "mid-left",     label: "Mid left",       x: 78,  y: 214, view: "front" },
  { id: "mid-right",    label: "Mid right",      x: 122, y: 214, view: "front" },
  { id: "lower-left",   label: "Lower abd. L",   x: 80,  y: 242, view: "front" },
  { id: "lower-right",  label: "Lower abd. R",   x: 120, y: 242, view: "front" },
  { id: "glute-left",   label: "Glute L",        x: 80,  y: 270, view: "back" },
  { id: "glute-right",  label: "Glute R",        x: 120, y: 270, view: "back" },
  { id: "thigh-left",   label: "Upper thigh L",  x: 76,  y: 324, view: "back" },
  { id: "thigh-right",  label: "Upper thigh R",  x: 124, y: 324, view: "back" },
];

const STATUS_C = {
  clear: { fill: "rgba(163,221,92,0.26)",  stroke: "#a3dd5c", text: "#d6f2b4", word: "clear" },
  close: { fill: "rgba(242,193,78,0.28)",  stroke: "#f2c14e", text: "#fae3ab", word: "almost rested" },
  soon:  { fill: "rgba(255,115,102,0.28)", stroke: "#ff7366", text: "#ffc2bb", word: "needs more rest" },
};

function usedText(days) {
  if (days == null) return "never used";
  if (days === 0) return "used today";
  return `last used ${days} day${days === 1 ? "" : "s"} ago`;
}

function newId() {
  return `site-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function todayISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function daysSince(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const past = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - past) / (1000 * 60 * 60 * 24));
}

function siteStatus(days) {
  if (days == null) return "clear";
  if (days < 5) return "soon";
  if (days < 7) return "close";
  return "clear";
}

export default function SitesScreen({
  dates,
  setDates,
  doses,
  setDoses,
  logTarget,
  onFinishLog,
  onCancelLog,
}) {
  const [siteList, setSiteList] = useLocalStorageState("site-list", DEFAULT_SITE_LIST);
  const [view, setView]         = useState("front");
  const [editMode, setEditMode] = useState(false);
  const [selected, setSelected] = useState(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [pending, setPending]   = useState(null);
  const [dragging, setDragging] = useState(null);
  // Log mode: the site tapped, waiting for "Log here" before anything is saved.
  const [logPick, setLogPick]   = useState(null);
  const svgRef = useRef(null);

  const migrated = useRef(false);
  useEffect(() => {
    if (migrated.current) return;
    migrated.current = true;
    const needsViewTag = siteList.some((s) => !s.view);
    const existingIds  = new Set(siteList.map((s) => s.id));
    const missingBack  = DEFAULT_SITE_LIST.filter((s) => s.view === "back" && !existingIds.has(s.id));
    if (needsViewTag || missingBack.length) {
      const tagged = siteList.map((s) => (s.view ? s : { ...s, view: "front" }));
      setSiteList([...tagged, ...missingBack]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const viewSites = siteList.filter((s) => (s.view ?? "front") === view);

  function switchView(v) {
    setView(v); setSelected(null); setPending(null); setDragging(null); setConfirmDel(false);
  }

  function toSvg(e) {
    const rect = svgRef.current.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * VW, y: ((e.clientY - rect.top) / rect.height) * VH };
  }

  function onSvgPointerDown(e) {
    if (!editMode) return;
    const pt  = toSvg(e);
    const hit = viewSites.find((s) => Math.hypot(pt.x - s.x, pt.y - s.y) < 18);
    if (!hit) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging({ id: hit.id, startX: pt.x, startY: pt.y, origX: hit.x, origY: hit.y, moved: false });
  }

  function onSvgPointerMove(e) {
    if (!dragging) return;
    const pt = toSvg(e);
    const dx = pt.x - dragging.startX;
    const dy = pt.y - dragging.startY;
    if (!dragging.moved && Math.hypot(dx, dy) < 3) return;
    const newX = Math.max(18, Math.min(182, dragging.origX + dx));
    const newY = Math.max(90, Math.min(460, dragging.origY + dy));
    setSiteList((prev) => prev.map((s) => (s.id === dragging.id ? { ...s, x: newX, y: newY } : s)));
    if (!dragging.moved) setDragging((d) => ({ ...d, moved: true }));
  }

  function onSvgPointerUp() {
    if (dragging && !dragging.moved) { setSelected(dragging.id); setConfirmDel(false); }
    setDragging(null);
  }

  function handleCircleTap(site) {
    // Logging mode: a tap picks the site; the dose is saved only after
    // "Log here" in the confirm panel, so a mis-tap never records anything.
    if (logTarget) { setLogPick({ ...site, days: daysSince(dates[site.id] ?? null) }); return; }
    if (editMode) return;
    const date = dates[site.id] ?? null;
    if (!date) { logSite(site.id); } else { setPending({ ...site, days: daysSince(date), date }); }
  }

  function logSite(id) { setDates((prev) => ({ ...prev, [id]: todayISO() })); setPending(null); }

  // Record a dose against this site: stamp the site with today's date and append
  // an entry to the shared dose log, then hand control back to the Today screen.
  function logDoseAtSite(site) {
    const today = todayISO();
    setDates((prev) => ({ ...prev, [site.id]: today }));
    setDoses((prev) => [
      ...prev,
      {
        id: `dose-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        stackItemId: logTarget.id,
        date: today,
        at: new Date().toISOString(),
        siteId: site.id,
        siteLabel: site.label,
      },
    ]);
    setLogPick(null);
    onFinishLog(site.label);
  }

  function resetDate(id, e) { e.stopPropagation(); setDates((prev) => ({ ...prev, [id]: null })); }

  function renameSelected(label) {
    setSiteList((prev) => prev.map((s) => (s.id === selected ? { ...s, label } : s)));
  }

  // Move the selected site a small step via the arrow pad. Clamped to the exact
  // same bounds the drag code uses, and persisted to peptide:site-list.
  function nudgeSelected(dx, dy) {
    if (!selected) return;
    setSiteList((prev) =>
      prev.map((s) =>
        s.id === selected
          ? {
              ...s,
              x: Math.max(18, Math.min(182, s.x + dx)),
              y: Math.max(90, Math.min(460, s.y + dy)),
            }
          : s
      )
    );
  }

  function deleteSelected() {
    setSiteList((prev) => prev.filter((s) => s.id !== selected));
    setDates((prev) => { const next = { ...prev }; delete next[selected]; return next; });
    setSelected(null); setConfirmDel(false);
  }

  function addSite() {
    const id = newId();
    const startY = view === "back" ? 280 : 190;
    setSiteList((prev) => [...prev, { id, label: "New site", x: 100, y: startY, view }]);
    setSelected(id); setConfirmDel(false);
  }

  function exitEdit() { setEditMode(false); setSelected(null); setConfirmDel(false); setDragging(null); }

  const clearCount = siteList.filter((s) => siteStatus(daysSince(dates[s.id] ?? null)) === "clear").length;
  const mostRested = [...siteList].map((s) => ({ ...s, days: daysSince(dates[s.id] ?? null) }))
    .sort((a, b) => (b.days ?? 9999) - (a.days ?? 9999))[0];
  const mrDaysText = !mostRested ? "" : mostRested.days == null ? "never used" : `${mostRested.days}d ago`;
  const selectedSite = siteList.find((s) => s.id === selected);

  const bodyPath = BODY_PATH;

  return (
    <div>
      {logTarget && (
        <div className="sites-log-banner">
          <span>
            Logging <strong>{logTarget.name}</strong>. Tap the site where you
            injected.
          </span>
          <button className="link-button neutral" onClick={onCancelLog}>
            Cancel
          </button>
        </div>
      )}

      <div className="sites-topbar">
        {mostRested && (
          <div className="sites-banner">
            <span className="sites-banner-label muted">Most rested</span>
            <strong>{mostRested.label}</strong>
            <span className="muted">({mrDaysText})</span>
          </div>
        )}
        {!logTarget && (
          <div className="sites-topbar-actions">
            {editMode && (<button className="link-button site-edit-btn" onClick={addSite}>+ New site</button>)}
            <button className={editMode ? "primary-button" : "link-button site-edit-btn"}
                    onClick={editMode ? exitEdit : () => setEditMode(true)}
                    aria-label={editMode ? "Done editing sites" : "Edit sites"}>
              {editMode ? "Done" : "Edit"}
            </button>
          </div>
        )}
      </div>

      <div className="body-view-toggle">
        <button className={`body-view-btn${view === "front" ? " active" : ""}`} aria-pressed={view === "front"} onClick={() => switchView("front")}>Front</button>
        <button className={`body-view-btn${view === "back" ? " active" : ""}`} aria-pressed={view === "back"} onClick={() => switchView("back")}>Back</button>
      </div>

      {editMode && !selected && (
        <p className="muted sites-edit-hint">Drag circles to reposition · tap a circle to rename or delete · tap × to clear its date</p>
      )}

      {!editMode && clearCount <= 2 && siteList.length > 0 && (
        <div className={`sites-warning ${clearCount === 0 ? "sites-warning-red" : "sites-warning-yellow"}`}>
          {clearCount === 0 ? "No sites are clear — all need more rest before reuse."
            : `Only ${clearCount} site${clearCount === 1 ? "" : "s"} clear. Space injections further if possible.`}
        </div>
      )}

      {pending && (
        <div className="sites-confirm">
          <p className="sites-confirm-text">
            <strong>{pending.label}</strong> was last used{" "}
            {pending.days === 0 ? "today" : `${pending.days} day${pending.days === 1 ? "" : "s"} ago`}{" "}
            ({fmtShort(pending.date)}). Re-log this site?
          </p>
          <div className="sites-confirm-actions">
            <button className="primary-button" onClick={() => logSite(pending.id)}>Yes, log it</button>
            <button className="link-button neutral" onClick={() => setPending(null)}>Cancel</button>
          </div>
        </div>
      )}

      <div className="body-svg-wrap">
        <svg ref={svgRef} viewBox="0 0 200 480" width="100%"
          role="group"
          aria-label={`Injection sites, ${view} view`}
          style={{ display: "block", touchAction: editMode ? "none" : "auto" }}
          onPointerDown={onSvgPointerDown} onPointerMove={onSvgPointerMove}
          onPointerUp={onSvgPointerUp} onPointerLeave={onSvgPointerUp}>

          <ellipse cx="100" cy="34" rx="21" ry="22" fill="#18211e" stroke="#33413c" strokeWidth="1.5"/>
          <path d={bodyPath} fill="#18211e" stroke="#33413c" strokeWidth="1.5" strokeLinejoin="round"/>

          {view === "front" && <>
            {/* collarbone */}
            <path d="M 100 76 C 86.8 79, 76 80, 61.6 82" fill="none" stroke="#2a3532" strokeWidth="1"/>
            <path d="M 100 76 C 113.2 79, 124 80, 138.4 82" fill="none" stroke="#2a3532" strokeWidth="1"/>
            {/* chest / pectoral hint */}
            <path d="M 68.8 98 C 80.8 110, 91.6 112, 100 110" fill="none" stroke="#2a3532" strokeWidth="0.8"/>
            <path d="M 131.2 98 C 119.2 110, 108.4 112, 100 110" fill="none" stroke="#2a3532" strokeWidth="0.8"/>
            {/* sternum / centerline down to navel */}
            <path d="M 100 84 C 101.2 118, 98.8 158, 100 190" fill="none" stroke="#2a3532" strokeWidth="0.7"/>
            {/* navel */}
            <ellipse cx="100" cy="196" rx="2.4" ry="3.4" fill="none" stroke="#3a4843" strokeWidth="1.3"/>
            {/* knee creases */}
            <path d="M 54.4 356 C 59.2 362, 61.6 368, 59.2 374" fill="none" stroke="#2a3532" strokeWidth="0.7"/>
            <path d="M 145.6 356 C 140.8 362, 138.4 368, 140.8 374" fill="none" stroke="#2a3532" strokeWidth="0.7"/>
          </>}

          {view === "back" && <>
            {/* spine */}
            <path d="M 100 74 C 101.2 130, 98.8 195, 100 252" fill="none" stroke="#2a3532" strokeWidth="1.1"/>
            {/* shoulder blades */}
            <path d="M 80.8 102 C 70 110, 68.8 126, 79.6 138" fill="none" stroke="#2a3532" strokeWidth="0.9"/>
            <path d="M 119.2 102 C 130 110, 131.2 126, 120.4 138" fill="none" stroke="#2a3532" strokeWidth="0.9"/>
            {/* lower-back dimples */}
            <circle cx="88" cy="244" r="1.3" fill="#2a3532"/>
            <circle cx="112" cy="244" r="1.3" fill="#2a3532"/>
            {/* gluteal cleft */}
            <path d="M 100 254 L 100 292" stroke="#2a3532" strokeWidth="1.1" fill="none"/>
            {/* gluteal folds */}
            <path d="M 59.2 292 C 71.2 302, 88 302, 98.8 293" fill="none" stroke="#2a3532" strokeWidth="0.9"/>
            <path d="M 140.8 292 C 128.8 302, 112 302, 101.2 293" fill="none" stroke="#2a3532" strokeWidth="0.9"/>
            {/* knee creases */}
            <path d="M 54.4 356 C 59.2 362, 61.6 368, 59.2 374" fill="none" stroke="#2a3532" strokeWidth="0.7"/>
            <path d="M 145.6 356 C 140.8 362, 138.4 368, 140.8 374" fill="none" stroke="#2a3532" strokeWidth="0.7"/>
          </>}

          <text x="20" y="150" textAnchor="middle" fill="#98a6a1" fontSize="11" fontWeight="700" fontFamily="Nunito,-apple-system,BlinkMacSystemFont,sans-serif" aria-hidden="true">L</text>
          <text x="180" y="150" textAnchor="middle" fill="#98a6a1" fontSize="11" fontWeight="700" fontFamily="Nunito,-apple-system,BlinkMacSystemFont,sans-serif" aria-hidden="true">R</text>

          {viewSites.map((site) => {
            const days   = daysSince(dates[site.id] ?? null);
            const status = siteStatus(days);
            const c      = STATUS_C[status];
            const isActive = pending?.id === site.id || logPick?.id === site.id;
            const isDrag   = dragging?.id === site.id;
            const isSel    = selected === site.id;
            const isRested = !editMode && mostRested?.id === site.id;
            const label = `${site.label}, ${usedText(days)}, ${c.word}`;
            return (
              <g key={site.id} className="site-hit"
                 role="button" tabIndex={0}
                 aria-label={editMode ? `${site.label}: edit` : logTarget ? `Log here: ${label}` : label}
                 aria-pressed={isActive || isSel ? true : undefined}
                 onClick={() => handleCircleTap(site)}
                 onKeyDown={(e) => {
                   if (e.key === "Enter" || e.key === " ") {
                     e.preventDefault();
                     if (editMode) { setSelected(site.id); setConfirmDel(false); }
                     else handleCircleTap(site);
                   }
                 }}
                 style={{ cursor: editMode ? (isDrag ? "grabbing" : "grab") : "pointer" }}>
                <circle cx={site.x} cy={site.y} r={15} fill="transparent"/>
                {isRested && (
                  <circle cx={site.x} cy={site.y} r={17} fill="none" stroke="#4dd8b4"
                    strokeWidth="1.5" strokeDasharray="2.5 2.5" opacity="0.9"/>
                )}
                <circle className="site-bubble" cx={site.x} cy={site.y} r={13} fill={c.fill}
                  stroke={isSel || isDrag || isActive ? "#4dd8b4" : c.stroke}
                  strokeWidth={isSel || isDrag || isActive ? 2.5 : 1.5}
                  strokeDasharray={editMode && !isDrag && !isSel ? "3 2" : undefined}/>
                <text x={site.x} y={site.y + 0.5} textAnchor="middle" dominantBaseline="middle"
                  fill={c.text} fontSize="8.5" fontWeight="800"
                  fontFamily="Nunito,-apple-system,BlinkMacSystemFont,sans-serif"
                  aria-hidden="true"
                  style={{ pointerEvents: "none", userSelect: "none" }}>
                  {days == null ? "—" : `${days}d`}
                </text>
                {editMode && (
                  <g onPointerDown={(e) => resetDate(site.id, e)} style={{ cursor: "pointer" }}
                     aria-hidden="true">
                    <circle cx={site.x + 10} cy={site.y - 10} r={11} fill="transparent"/>
                    <circle cx={site.x + 10} cy={site.y - 10} r={6.5} fill="#ff7366" stroke="#0a0e0d" strokeWidth="1"/>
                    <text x={site.x + 10} y={site.y - 9.5} textAnchor="middle" dominantBaseline="middle"
                      fill="#2b0602" fontSize="9" fontWeight="bold"
                      fontFamily="-apple-system,BlinkMacSystemFont,sans-serif"
                      style={{ userSelect: "none", pointerEvents: "none" }}>{"×"}</text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {editMode && selectedSite && (
        <div className="site-nudge-panel" role="group" aria-label={`Edit ${selectedSite.label}`}>
          <div className="site-nudge-row">
            <input className="form-input site-nudge-name" value={selectedSite.label}
              onChange={(e) => renameSelected(e.target.value)} placeholder="Site name"/>
            <button className="primary-button site-nudge-done"
              onClick={() => { setSelected(null); setConfirmDel(false); }}>Done</button>
          </div>

          <div className="site-nudge-controls">
            <div className="nudge-pad" role="group" aria-label="Move site">
              <button className="nudge-btn nudge-up"    onClick={() => nudgeSelected(0, -NUDGE)} aria-label="Move up">{"▲"}</button>
              <button className="nudge-btn nudge-left"  onClick={() => nudgeSelected(-NUDGE, 0)} aria-label="Move left">{"◀"}</button>
              <span   className="nudge-center" aria-hidden="true">{"✚"}</span>
              <button className="nudge-btn nudge-right" onClick={() => nudgeSelected(NUDGE, 0)}  aria-label="Move right">{"▶"}</button>
              <button className="nudge-btn nudge-down"  onClick={() => nudgeSelected(0, NUDGE)}  aria-label="Move down">{"▼"}</button>
            </div>

            <div className="site-nudge-side">
              {!confirmDel ? (
                <button className="danger-button" onClick={() => setConfirmDel(true)}>Delete site</button>
              ) : (
                <div className="danger-confirm">
                  <p className="muted" style={{ margin: "0 0 8px", fontSize: "0.85rem" }}>
                    Delete "{selectedSite.label}"? This will clear its injection history.
                  </p>
                  <div className="sites-confirm-actions">
                    <button className="danger-button" onClick={deleteSelected}>Yes, delete</button>
                    <button className="link-button neutral" onClick={() => setConfirmDel(false)}>Cancel</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {!editMode && (
        <div className="sites-legend">
          <span className="legend-dot legend-clear"/>
          <span className="muted">Clear (7+ days)</span>
          <span className="legend-dot legend-close"/>
          <span className="muted">Almost (5-6)</span>
          <span className="legend-dot legend-soon"/>
          <span className="muted">Rest (&lt;5)</span>
        </div>
      )}

      <p className="muted sites-hint">
        {editMode ? "Tap Done when finished." : "Tap a site to log an injection. Same site needs at least 5 days rest; 7 is ideal. The dashed ring marks the most rested site."}
      </p>

      {logTarget && logPick && (
        <div className="log-confirm-panel" role="dialog" aria-modal="false"
             aria-labelledby="log-confirm-title">
          <p className="log-confirm-title" id="log-confirm-title">
            Log {logTarget.name} at {logPick.label}?
          </p>
          <p className="log-confirm-detail muted">
            {logPick.days == null ? "Never used before." : `Last used ${logPick.days === 0 ? "today" : `${logPick.days} day${logPick.days === 1 ? "" : "s"} ago`}.`}
          </p>
          {siteStatus(logPick.days) === "soon" && (
            <p className="notice notice-bad">
              This site has had less than 5 days of rest.
              {mostRested && mostRested.id !== logPick.id && ` ${mostRested.label} is the most rested.`}
            </p>
          )}
          <div className="log-confirm-actions">
            <button className="link-button neutral" onClick={() => setLogPick(null)}>
              Pick another
            </button>
            <button className="primary-button" autoFocus onClick={() => logDoseAtSite(logPick)}>
              Log here
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
