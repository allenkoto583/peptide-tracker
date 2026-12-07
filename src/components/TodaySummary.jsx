import { useMemo } from "react";
import { todayISO } from "../lib/doseCalc.js";
import { fmtShort, fmtTime } from "../lib/format.js";
import { DEFAULT_SITE_LIST, mostRestedSite } from "../lib/sites.js";

// The top of Today, in three glances: how much of today is done (a ring),
// how the week has gone (a strip of days), and the two facts you reach for
// before an injection (the last dose and the most rested site).

function readSiteList() {
  try {
    const saved = localStorage.getItem("peptide:site-list");
    return saved ? JSON.parse(saved) : DEFAULT_SITE_LIST;
  } catch {
    return DEFAULT_SITE_LIST;
  }
}

function ProgressRing({ done, total }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const pct = total > 0 ? done / total : 1;
  const complete = total > 0 && done >= total;
  return (
    <svg className="ring" viewBox="0 0 76 76" width="76" height="76" aria-hidden="true">
      <circle cx="38" cy="38" r={r} className="ring-track" />
      <circle
        cx="38"
        cy="38"
        r={r}
        className="ring-fill"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct)}
        transform="rotate(-90 38 38)"
      />
      {complete || total === 0 ? (
        <path className="ring-check" d="M27 38.5l7.5 7.5L50 30.5" />
      ) : (
        <text x="38" y="38" className="ring-count" textAnchor="middle" dominantBaseline="central">
          {done}/{total}
        </text>
      )}
    </svg>
  );
}

// Monday-first week containing today.
function weekDays(today) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

export default function TodaySummary({ stack, doses, dueToday, siteDates }) {
  const today = new Date();
  const todayStr = todayISO(today);

  const doneIds = new Set(doses.filter((d) => d.date === todayStr).map((d) => d.stackItemId));
  const done = dueToday.filter((i) => doneIds.has(i.id)).length;
  const total = dueToday.length;
  const next = dueToday.find((i) => !doneIds.has(i.id));

  let title;
  let sub;
  if (total === 0) {
    title = "Rest day";
    sub = "Nothing due today";
  } else if (done >= total) {
    title = "All logged";
    sub = "Nothing else today";
  } else {
    title = `${total - done} to go`;
    sub = `Next: ${next.name}${next.timing ? ` · ${next.timing}` : ""}`;
  }

  const loggedDates = new Set(doses.map((d) => d.date));
  const days = weekDays(today);

  const last = useMemo(() => {
    let best = null;
    for (const d of doses) {
      const key = d.at || d.date;
      if (!best || key > (best.at || best.date)) best = d;
    }
    return best;
  }, [doses]);
  const lastItem = last && stack.find((s) => s.id === last.stackItemId);
  const lastWhen = last
    ? last.date === todayStr
      ? fmtTime(last.at) ?? "Today"
      : fmtShort(last.date)
    : null;

  const rested = mostRestedSite(readSiteList(), siteDates);
  const restedText = !rested
    ? null
    : rested.days == null
      ? "Not used yet"
      : `Rested ${rested.days} day${rested.days === 1 ? "" : "s"}`;

  return (
    <div className="summary">
      <section className="card summary-hero" aria-label="Today's progress">
        <div className="summary-hero-top">
          <ProgressRing done={done} total={total} />
          <div className="summary-hero-text">
            <p className="summary-title">{title}</p>
            <p className="summary-sub muted">{sub}</p>
            {total > 0 && (
              <p className="summary-count num">
                {done} of {total} done
              </p>
            )}
          </div>
        </div>

        <ol className="week-strip" aria-label="This week">
          {days.map((d) => {
            const iso = todayISO(d);
            const isToday = iso === todayStr;
            const isFuture = iso > todayStr;
            const hit = loggedDates.has(iso);
            const name = d.toLocaleDateString(undefined, { weekday: "short" });
            return (
              <li
                key={iso}
                className={`week-day${isToday ? " is-today" : ""}${hit ? " is-hit" : ""}${isFuture ? " is-future" : ""}`}
                aria-label={`${d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}${hit ? ", dose logged" : ""}${isToday ? ", today" : ""}`}
              >
                <span className="week-day-name" aria-hidden="true">
                  {isToday ? "Today" : name}
                </span>
                <span className="week-day-dot num" aria-hidden="true">
                  {hit ? (
                    <svg viewBox="0 0 16 16" width="14" height="14">
                      <path d="M3.5 8.5l3 3 6-6.5" />
                    </svg>
                  ) : (
                    d.getDate()
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="summary-tiles">
        <div className="card summary-tile">
          <span className="tile-label muted">Last dose</span>
          {last && lastItem ? (
            <>
              <span className="tile-value">
                <span className="num">{last.doseValue ?? lastItem.doseValue}</span>
                <span className="tile-unit">{last.doseUnit ?? lastItem.doseUnit}</span>
              </span>
              <span className="tile-name">{lastItem.name}</span>
              <span className="tile-meta muted">
                {[lastWhen, last.siteLabel].filter(Boolean).join(" · ")}
              </span>
            </>
          ) : (
            <span className="tile-meta muted">Nothing logged yet</span>
          )}
        </div>
        <div className="card summary-tile">
          <span className="tile-label muted">Next site</span>
          {rested ? (
            <>
              <span className="tile-site">{rested.label}</span>
              <span className="tile-meta muted">{restedText}</span>
            </>
          ) : (
            <span className="tile-meta muted">No sites set up</span>
          )}
        </div>
      </div>
    </div>
  );
}
