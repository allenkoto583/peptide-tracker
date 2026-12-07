import { useEffect, useState } from "react";
import { useLocalStorageState } from "../hooks/useLocalStorageState.js";
import { aiAvailable, aiCard } from "../lib/ai.js";
import Icon from "./Icon.jsx";

// Today: a few facts the app worked out overnight (weight trend, side
// effects, your ladder, recovery, yesterday's food). With AI on, they're
// rewritten once a day as a short note that may only repeat these numbers;
// the facts stay one tap away. Without AI, the facts are the note.
export default function MorningCard({ items, today, connection, onAsk }) {
  const [cache, setCache] = useLocalStorageState("coach", null);
  const [showFacts, setShowFacts] = useState(false);
  const ai = aiAvailable(connection);
  const signature = items.map((i) => i.text).join("|");
  const note = cache?.date === today && cache?.signature === signature ? cache.text : null;

  useEffect(() => {
    if (!ai || !items.length || (cache?.date === today && cache?.signature === signature)) return;
    const ctl = new AbortController();
    aiCard(connection, items, { signal: ctl.signal })
      .then((r) => setCache({ date: today, signature, text: r?.text ?? null }))
      .catch(() => {}); // The facts below are the fallback.
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ai, today, signature]);

  if (!items.length && !ai) return null;

  return (
    <section className="today-section" aria-labelledby="morning-title">
      <h2 id="morning-title" className="today-section-title">
        This morning
      </h2>
      <div className="card morning">
        {!items.length ? (
          <p className="muted morning-empty">Nothing stands out today. Log a weigh-in or food to give the coach more to go on.</p>
        ) : note && !showFacts ? (
          <p className="morning-note">{note}</p>
        ) : (
          <ul className="morning-list">
            {items.map((i) => (
              <li key={i.id} className={`morning-item is-${i.tone}`}>
                <span className="morning-dot" aria-hidden="true" />
                <span>{i.text}</span>
              </li>
            ))}
          </ul>
        )}
        {(note || ai) && (
          <div className="morning-actions">
            {note && (
              <button className="text-button" onClick={() => setShowFacts((v) => !v)} aria-expanded={showFacts}>
                {showFacts ? "Show the note" : "Show the facts"}
              </button>
            )}
            {ai && (
              <button className="link-button morning-ask" onClick={onAsk}>
                <Icon name="sparkle" size={18} />
                Ask the coach
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
