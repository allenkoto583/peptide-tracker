import { useEffect, useRef, useState } from "react";
import Sheet from "./Sheet.jsx";
import Icon from "./Icon.jsx";
import { aiChat } from "../lib/ai.js";
import { redFlag } from "../lib/coach.js";

const STARTERS = [
  "How is my weight trend this month?",
  "What was my average protein on complete days in the last 2 weeks?",
  "How has my HRV changed over the last 30 days?",
  "Did side effects line up with low-calorie days?",
];

// Ask questions about your own data. The app sends a snapshot of the last
// 60 days to your Worker with each question; the AI answers with tools that
// compute over it. Red flags are answered here without calling the AI, and
// a reply that names a dose you don't already have is replaced.
export default function CoachSheet({ connection, makeSnapshot, onClose }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const endRef = useRef(null);
  const ctlRef = useRef(null);

  useEffect(() => () => ctlRef.current?.abort(), []);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages, busy]);

  async function ask(q) {
    const question = q.trim();
    if (!question || busy) return;
    setError("");
    setText("");
    const next = [...messages, { role: "user", content: question }];
    setMessages(next);

    const flag = redFlag(question);
    if (flag) {
      setMessages([...next, { role: "assistant", content: flag.message, flagged: true }]);
      return;
    }

    setBusy(true);
    const ctl = new AbortController();
    ctlRef.current = ctl;
    try {
      const plain = next.filter((m) => !m.flagged).map(({ role, content }) => ({ role, content }));
      const res = await aiChat(connection, plain, makeSnapshot(), { signal: ctl.signal });
      setMessages([...next, { role: "assistant", content: res.reply, flagged: !!res.flagged }]);
    } catch (err) {
      if (err?.name === "AbortError") return;
      setMessages(messages);
      setText(question);
      setError(err.message || "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet page title="Coach" onClose={onClose} closeLabel="Close the coach" initialFocus={inputRef}>
      <div className="coach">
        {messages.length === 0 ? (
          <div className="coach-intro">
            <p className="muted sheet-copy">
              Ask about your own logs: weight, food, recovery, doses and side effects. Answers come from your data, and
              the coach never suggests doses.
            </p>
            <ul className="coach-starters">
              {STARTERS.map((s) => (
                <li key={s}>
                  <button className="coach-starter" onClick={() => ask(s)}>
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <ol className="coach-thread" aria-live="polite">
            {messages.map((m, i) => (
              <li key={i} className={`coach-msg is-${m.role}${m.flagged ? " is-flagged" : ""}`}>
                {m.role === "assistant" && <span className="sr-only">Coach: </span>}
                {m.content}
              </li>
            ))}
            {busy && (
              <li className="coach-msg is-assistant is-busy" role="status">
                Looking at your data…
              </li>
            )}
          </ol>
        )}
        <div ref={endRef} />
      </div>

      <form
        className="coach-compose"
        onSubmit={(e) => {
          e.preventDefault();
          ask(text);
        }}
      >
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="coach-compose-row">
          <label htmlFor="coach-input" className="sr-only">
            Your question
          </label>
          <input
            ref={inputRef}
            id="coach-input"
            className="form-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ask about your data"
            enterKeyHint="send"
            autoComplete="off"
            maxLength={1000}
          />
          <button className="coach-send" type="submit" disabled={busy || !text.trim()} aria-label="Send">
            <Icon name="send" size={22} />
          </button>
        </div>
        <p className="muted coach-note">
          Sent with your last 60 days to your Worker and Anthropic. Not medical advice; for anything serious, call your
          prescriber.
        </p>
      </form>
    </Sheet>
  );
}
