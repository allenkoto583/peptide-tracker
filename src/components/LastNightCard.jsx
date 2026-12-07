import { minutesText } from "../lib/wearables.js";

// Today: last night's WHOOP numbers in one glance. Only shown when there's
// a reading from today or yesterday.
export default function LastNightCard({ day, onOpen }) {
  if (!day) return null;
  const items = [
    { label: "Recovery", value: day.recovery != null ? `${Math.round(day.recovery)}%` : null },
    { label: "HRV", value: day.hrv != null ? `${Math.round(day.hrv)} ms` : null },
    { label: "Resting HR", value: day.rhr != null ? `${Math.round(day.rhr)}` : null },
    { label: "Sleep", value: day.sleepMin != null ? minutesText(day.sleepMin) : null },
  ].filter((x) => x.value);
  if (!items.length) return null;
  const tone = day.recovery == null ? "" : day.recovery >= 67 ? " is-high" : day.recovery >= 34 ? " is-mid" : " is-low";
  return (
    <section className="today-section" aria-labelledby="last-night-title">
      <h2 id="last-night-title" className="today-section-title">
        Last night
      </h2>
      <button className={`card last-night${tone}`} onClick={onOpen} aria-label={`Last night: ${items.map((i) => `${i.label} ${i.value}`).join(", ")}. Open Progress.`}>
        {items.map((i) => (
          <span key={i.label} className="last-night-item">
            <span className="last-night-value num">{i.value}</span>
            <span className="last-night-label muted">{i.label}</span>
          </span>
        ))}
      </button>
    </section>
  );
}
