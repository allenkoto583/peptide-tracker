// What the owner's ladder rules say right now. Reports only: it names the
// next step the owner wrote, and never changes the dose.
export default function LadderStatus({ result, item }) {
  if (!result || result.status === "no-ladder") return null;
  const dose = (s) => `${s.doseValue} ${s.doseUnit}`;

  if (result.status === "off-ladder") {
    return (
      <div className="ladder-status">
        <p className="ladder-line">
          <span className="status">Not on your ladder</span>
        </p>
        <p className="muted small-copy">
          Your current dose, {item.doseValue} {item.doseUnit}, isn&apos;t one of your ladder&apos;s steps,
          so there&apos;s nothing to check.
        </p>
      </div>
    );
  }

  const stepNo = result.stepIndex + 1;
  const total = result.steps.length;

  if (result.status === "top") {
    return (
      <div className="ladder-status">
        <p className="ladder-line">
          <span className="status status-ok">Top step</span>
          <span className="muted">
            Step {stepNo} of {total}, {dose(result.step)}. Your ladder ends here.
          </span>
        </p>
      </div>
    );
  }

  const ready = result.status === "ready";
  return (
    <div className="ladder-status">
      <p className="ladder-line">
        <span className={`status${ready ? " status-ok" : ""}`}>{ready ? "Rules met" : "Not yet"}</span>
        <span className="muted">
          Step {stepNo} of {total}, {dose(result.step)}
        </span>
      </p>
      <ul className="rule-list">
        {result.checks.map((c) => (
          <li key={c.id} className={c.met ? "is-met" : undefined}>
            <span className="rule-mark" aria-hidden="true">
              {c.met ? (
                <svg viewBox="0 0 16 16" width="14" height="14"><path d="M3.5 8.5l3 3 6-6.5" /></svg>
              ) : null}
            </span>
            <span>
              <span className="rule-label">{c.label}</span>
              <span className="muted rule-detail">
                {c.met ? "Met. " : "Not met. "}
                {c.detail}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {ready && (
        <p className="ladder-next">
          Your ladder&apos;s next step is <strong className="num">{dose(result.next)}</strong>. Nothing changes
          until you edit the dose yourself; worth a word with your clinician first.
        </p>
      )}
    </div>
  );
}
