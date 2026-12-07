import {
  calcDraw,
  dayOfCycle,
  daysRemaining,
  daysSinceRecon,
  isLoggedToday,
  reconStatus,
  todayISO,
} from "../lib/doseCalc.js";
import {
  cycleStatusOf,
  isDueToday,
  nextCycleDate,
  restDayOf,
  restDaysRemaining,
  scheduleLabel,
} from "../lib/scheduleCalc.js";
import { fmtShort, fmtTime } from "../lib/format.js";
import TodaySummary from "../components/TodaySummary.jsx";
import DailyLogCard from "../components/DailyLogCard.jsx";
import LastNightCard from "../components/LastNightCard.jsx";
import MorningCard from "../components/MorningCard.jsx";

// On Today the status sits beside the compound's name, so it says what it's
// about: the vial, not the compound.
const STATUS_LABEL = { fresh: "Vial fresh", warning: "Vial expiring", expired: "Vial expired" };

function timingPriority(timing) {
  const t = (timing || "").toLowerCase();
  if (/\bam\b|morning|fasted/.test(t)) return 0;
  if (/\bpm\b|afternoon|midday|noon/.test(t)) return 1;
  if (/evening/.test(t)) return 2;
  if (/night|bedtime|bed|sleep/.test(t)) return 3;
  if (!timing) return 5;
  return 4;
}

function todayLabel() {
  return new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

// Bacteriostatic water warning — silent unless the bottle is close to or past
// its beyond-use window, so it only interrupts when it matters.
function BacWaterBanner({ bacWater, setBacWater, onToast }) {
  const punctureDate = bacWater?.punctureDate ?? null;
  const expiryDays = bacWater?.expiryDays ?? 28;
  const days = daysSinceRecon(punctureDate);
  const status = reconStatus(days, expiryDays);
  if (status !== "warning" && status !== "expired") return null;

  function newBottle() {
    setBacWater((prev) => ({ ...prev, punctureDate: todayISO() }));
    onToast?.("New bacteriostatic water bottle, opened today");
  }

  return (
    <div className={`today-recon-warn today-bac-banner${status === "expired" ? " is-bad" : ""}`}>
      <span className="warn-text">
        {status === "expired"
          ? `Bacteriostatic water is ${days} days old, past its ${expiryDays}-day window. Replace the bottle before reconstituting.`
          : `Bacteriostatic water is ${days} days old (${expiryDays}-day window). Replace it soon.`}
      </span>
      {setBacWater && (
        <span className="warn-action">
          <button className="link-button" onClick={newBottle}>
            Opened a new bottle
          </button>
        </span>
      )}
    </div>
  );
}

export default function TodayScreen({
  stack,
  doses,
  setDoses,
  bacWater,
  setBacWater,
  onStartLog,
  onStartNextCycle,
  onUpdate,
  onGoToStack,
  justLoggedId,
  onToast,
  siteDates,
  lastWeight,
  todaysWeight,
  checkinToday,
  onLogWeight,
  onCheckIn,
  lastNight,
  onOpenProgress,
  foodToday,
  calorieTarget,
  onLogFood,
  morning = [],
  connection,
  onAskCoach,
}) {
  const banner = (
    <BacWaterBanner bacWater={bacWater} setBacWater={setBacWater} onToast={onToast} />
  );
  const dailyLog = onLogWeight ? (
    <>
    <MorningCard items={morning} today={todayISO()} connection={connection} onAsk={onAskCoach} />
    <LastNightCard day={lastNight} onOpen={onOpenProgress} />
    <DailyLogCard
      lastWeight={lastWeight}
      todaysWeight={todaysWeight}
      checkinToday={checkinToday}
      onLogWeight={onLogWeight}
      onCheckIn={onCheckIn}
      foodToday={foodToday}
      calorieTarget={calorieTarget}
      onLogFood={onLogFood}
    />
    </>
  ) : null;

  if (stack.length === 0) {
    return (
      <div>
        <p className="today-date muted">{todayLabel()}</p>
        {banner}
        <div className="card today-empty">
          <p style={{ margin: "0 0 8px" }}>Your stack is empty.</p>
          <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>
            Add the peptides you take to see what&apos;s due each day.
          </p>
          {onGoToStack && (
            <button className="primary-button empty-action" onClick={onGoToStack}>
              Add your first peptide
            </button>
          )}
        </div>
        {dailyLog}
      </div>
    );
  }

  const today = new Date();
  const dueToday = [];
  const onBreak  = [];
  const resting  = [];
  const complete = [];
  const upcoming = [];

  for (const item of stack) {
    const status = cycleStatusOf(item, today);
    if (status === "complete") { complete.push(item); continue; }
    if (status === "resting")  { resting.push(item);  continue; }
    if (status === "upcoming") { upcoming.push(item); continue; }
    if (isDueToday(item, today)) {
      dueToday.push(item);
    } else {
      onBreak.push(item);
    }
  }

  dueToday.sort((a, b) => timingPriority(a.timing) - timingPriority(b.timing));

  return (
    <div>
      <p className="today-date muted">{todayLabel()}</p>

      {banner}

      <TodaySummary stack={stack} doses={doses} dueToday={dueToday} siteDates={siteDates} />

      {dueToday.length === 0 && onBreak.length === 0 && (
        <div className="card today-empty">
          <p className="muted" style={{ margin: 0 }}>
            {complete.length + resting.length > 0 && upcoming.length === 0
              ? "Nothing due today — everything in your stack is resting or finished."
              : "Nothing scheduled for today."}
          </p>
        </div>
      )}

      {dueToday.length > 0 && (
        <section className="today-section">
          <h2 className="today-section-title">
            Due today
            <span className="section-count">
              {dueToday.length} dose{dueToday.length === 1 ? "" : "s"}
            </span>
          </h2>
          <div className="today-list">
            {dueToday.map((item) => (
              <TodayCard
                key={item.id}
                item={item}
                today={today}
                doses={doses}
                setDoses={setDoses}
                onStartLog={onStartLog}
                onUpdate={onUpdate}
                onToast={onToast}
                justLogged={justLoggedId === item.id}
              />
            ))}
          </div>
        </section>
      )}

      {dailyLog}

      {onBreak.length > 0 && (
        <section className="today-section">
          <h2 className="today-section-title">Not due today</h2>
          <div className="today-inactive">
            {onBreak.map((item) => {
              const day = dayOfCycle(item.cycleStart, today);
              const rem = daysRemaining(item.cycleStart, item.cycleLengthDays, today);
              return (
                <div key={item.id} className="today-inactive-item">
                  <span className="today-inactive-name">{item.name}</span>
                  <span className="muted">
                    {" — "}
                    {scheduleLabel(item.schedule)}
                    {!item.continuous && day != null && rem != null && `, Day ${day} of ${item.cycleLengthDays}`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {resting.length > 0 && (
        <section className="today-section">
          <h2 className="today-section-title">Resting</h2>
          <div className="today-inactive">
            {resting.map((item) => {
              const restDay = restDayOf(item, today);
              const left    = restDaysRemaining(item, today);
              const next    = fmtShort(nextCycleDate(item));
              return (
                <div key={item.id} className="today-rest-item">
                  <div>
                    <span className="today-inactive-name">{item.name}</span>
                    <span className="muted">
                      {" — "}rest day {restDay} of {item.restDays}
                      {left != null && `, ${left} day${left === 1 ? "" : "s"} left`}
                      {next && `, next cycle ${next}`}
                    </span>
                  </div>
                  <button
                    className="link-button today-restart-btn"
                    onClick={() => onStartNextCycle(item)}
                    aria-label={`Start early: ${item.name}`}
                  >
                    Start early
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {complete.length > 0 && (
        <section className="today-section">
          <h2 className="today-section-title">Cycle complete</h2>
          <div className="today-inactive">
            {complete.map((item) => {
              const day    = dayOfCycle(item.cycleStart, today);
              const restDays = Number(item.restDays) || 0;
              const overBy = day != null && item.cycleLengthDays
                ? day - item.cycleLengthDays - restDays
                : null;
              return (
                <div key={item.id} className="today-rest-item">
                  <div>
                    <span className="today-inactive-name">{item.name}</span>
                    <span className="muted">
                      {restDays > 0
                        ? " — rest complete, ready to start"
                        : overBy != null
                          ? ` — ended ${overBy} day${overBy === 1 ? "" : "s"} ago`
                          : " — cycle complete"}
                    </span>
                  </div>
                  <button
                    className="primary-button today-restart-btn"
                    onClick={() => onStartNextCycle(item)}
                    aria-label={`Start next cycle: ${item.name}`}
                  >
                    Start next cycle
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {upcoming.length > 0 && (
        <section className="today-section">
          <h2 className="today-section-title">Upcoming</h2>
          <div className="today-inactive">
            {upcoming.map((item) => {
              const day      = dayOfCycle(item.cycleStart, today); // ≤ 0
              const startsIn = day != null ? 1 - day : null;
              return (
                <div key={item.id} className="today-inactive-item">
                  <span className="today-inactive-name">{item.name}</span>
                  <span className="muted">
                    {startsIn != null
                      ? ` — starts in ${startsIn} day${startsIn === 1 ? "" : "s"} (${fmtShort(item.cycleStart)})`
                      : " — upcoming"}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

function TodayCard({ item, today, doses, setDoses, onStartLog, onUpdate, onToast, justLogged }) {
  const todayStr = todayISO(today);
  const logged = isLoggedToday(doses, item.id, todayStr);
  const todaysDoses = doses.filter((d) => d.stackItemId === item.id && d.date === todayStr);
  const lastDose = todaysDoses[todaysDoses.length - 1];

  // Undo removes only the most recent entry for today, not every one.
  function undo() {
    if (!lastDose) return;
    setDoses((prev) => {
      const i = prev.lastIndexOf(lastDose);
      if (i === -1) return prev;
      return [...prev.slice(0, i), ...prev.slice(i + 1)];
    });
    onToast?.(`${item.name} dose removed`);
  }

  function mixedNewVial() {
    onUpdate?.(item.id, { reconDate: todayISO() });
    onToast?.(`${item.name}: new vial, mixed today`);
  }

  const draw = calcDraw({
    vialMg:    item.vialMg,
    waterMl:   item.waterMl,
    doseValue: item.doseValue,
    doseUnit:  item.doseUnit,
  });

  const day       = dayOfCycle(item.cycleStart, today);
  const remaining = daysRemaining(item.cycleStart, item.cycleLengthDays, today);
  const daysSince = daysSinceRecon(item.reconDate);
  const status    = reconStatus(daysSince, item.shelfLifeDays);

  let reconWarn = null;
  if (status === "warning") {
    reconWarn = `Vial is ${daysSince} days old, ${item.shelfLifeDays}-day window. Use it soon.`;
  } else if (status === "expired") {
    reconWarn = `Vial is ${daysSince} days old, past its ${item.shelfLifeDays}-day window.`;
  }

  const metaParts = [item.timing, scheduleLabel(item.schedule)].filter(Boolean);
  const expired = status === "expired";
  const loggedDetail = [fmtTime(lastDose?.at), lastDose?.siteLabel].filter(Boolean).join(" · ");

  const metaLine = metaParts.join(" · ");
  const cyclePct =
    !item.continuous && day != null && item.cycleLengthDays
      ? Math.min(100, Math.max(0, (day / item.cycleLengthDays) * 100))
      : null;

  return (
    <article className={`today-card card${expired ? " is-expired" : ""}`}>
      <div className="today-card-header">
        <div>
          <h3 className="today-card-name">{item.name}</h3>
          {metaLine && <div className="today-card-meta muted">{metaLine}</div>}
        </div>
        {status && (
          <span className={`recon-status recon-${status}`}>
            {STATUS_LABEL[status]}
          </span>
        )}
      </div>

      {/* The number you act on: units to draw, at hero size. */}
      <div className="today-card-dose">
        {draw ? (
          <>
            <span className="dose-readout">
              <span className="dose-readout-value">{draw.units.toFixed(1)}</span>
              <span className="dose-readout-unit">units</span>
            </span>
            <span className="dose-readout-detail muted">
              {item.doseValue} {item.doseUnit} on U-100
            </span>
          </>
        ) : (
          <span className="dose-readout">
            <span className="dose-readout-value">{item.doseValue}</span>
            <span className="dose-readout-unit">{item.doseUnit}</span>
          </span>
        )}
      </div>

      {item.continuous ? (
        <div className="today-card-cycle muted">Running continuously</div>
      ) : (
        day != null && (
          <div className="today-card-cycle">
            {cyclePct != null && (
              <div className="scale" aria-hidden="true">
                <div className="scale-fill" style={{ width: `${cyclePct}%` }} />
              </div>
            )}
            <div className="cycle-text muted">
              Cycle {item.cycleNumber ?? 1} · Day {day} of {item.cycleLengthDays}
              {remaining != null && remaining >= 0 && (
                <> · {remaining} day{remaining === 1 ? "" : "s"} left</>
              )}
            </div>
          </div>
        )
      )}

      {reconWarn && (
        <div className={`today-recon-warn${expired ? " is-bad" : ""}`}>
          <span className="warn-text">{reconWarn}</span>
          {onUpdate && (
            <span className="warn-action">
              <button
                className={expired ? "primary-button" : "link-button"}
                onClick={mixedNewVial}
                aria-label={`Mixed a new vial: ${item.name}`}
              >
                Mixed a new vial
              </button>
            </span>
          )}
        </div>
      )}

      <div className="today-card-action">
        {logged ? (
          <>
            <span>
              <span className={`today-logged-badge status status-ok${justLogged ? " just-logged" : ""}`}>
                Logged today
              </span>
              {loggedDetail && (
                <span className="logged-detail muted">{loggedDetail}</span>
              )}
            </span>
            <button
              className="link-button today-undo-btn"
              onClick={undo}
              aria-label={`Undo: ${item.name} dose`}
            >
              Undo
            </button>
          </>
        ) : expired ? (
          <button
            className="link-button neutral"
            style={{ width: "100%" }}
            onClick={() => onStartLog(item)}
            aria-label={`Log anyway: ${item.name}, vial expired`}
          >
            Log anyway
          </button>
        ) : (
          <button
            className="primary-button full"
            onClick={() => onStartLog(item)}
            aria-label={`Log dose: ${item.name}`}
          >
            Log dose
          </button>
        )}
      </div>
    </article>
  );
}
