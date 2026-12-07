import { CHECKIN_FIELDS } from "../lib/outcomes.js";

// Today's two quick logs, weight and the check-in, as one grouped card:
// what's done shows its value; what isn't shows one button.
export default function DailyLogCard({
  lastWeight,
  todaysWeight,
  checkinToday,
  onLogWeight,
  onCheckIn,
  foodToday,
  calorieTarget,
  onLogFood,
}) {
  const foodText = foodToday
    ? `${foodToday.kcal.toLocaleString()}${calorieTarget ? ` of ${Number(calorieTarget).toLocaleString()}` : ""} kcal · ${Math.round(foodToday.p)} g protein`
    : "Nothing logged yet";
  const weightText = todaysWeight
    ? `${todaysWeight.lb.toFixed(1)} lb today`
    : lastWeight
      ? `Trend ${lastWeight.trend.toFixed(1)} lb`
      : "Not logged yet";

  const answered = checkinToday ? CHECKIN_FIELDS.filter((f) => checkinToday[f.id]) : [];
  const checkinText = answered.length
    ? answered.map((f) => `${f.label} ${checkinToday[f.id]}`).join(" · ")
    : "Energy, mood, sleep, appetite";

  return (
    <section className="today-section" aria-labelledby="daily-log-title">
      <h2 id="daily-log-title" className="today-section-title">
        Daily log
      </h2>
      <div className="card group-card">
        <div className="group-row">
          <span className="group-text">
            <span className="group-title">
              Weight
              {todaysWeight && <span className="status status-ok group-done">Done</span>}
            </span>
            <span className="muted group-sub num">{weightText}</span>
          </span>
          <button
            className={todaysWeight ? "link-button" : "primary-button"}
            onClick={onLogWeight}
            aria-label={todaysWeight ? "Log another weigh-in" : "Log weight"}
          >
            {todaysWeight ? "Add" : "Log weight"}
          </button>
        </div>
        {onLogFood && (
          <div className="group-row">
            <span className="group-text">
              <span className="group-title">Food</span>
              <span className="muted group-sub num">{foodText}</span>
            </span>
            <button className={foodToday ? "link-button" : "primary-button"} onClick={onLogFood} aria-label="Log food">
              {foodToday ? "Add" : "Log food"}
            </button>
          </div>
        )}
        <div className="group-row">
          <span className="group-text">
            <span className="group-title">
              Check-in
              {answered.length > 0 && <span className="status status-ok group-done">Done</span>}
            </span>
            <span className="muted group-sub num">{checkinText}</span>
          </span>
          <button
            className={answered.length ? "link-button" : "primary-button"}
            onClick={onCheckIn}
            aria-label={answered.length ? "Edit today's check-in" : "Check in"}
          >
            {answered.length ? "Edit" : "Check in"}
          </button>
        </div>
      </div>
    </section>
  );
}
