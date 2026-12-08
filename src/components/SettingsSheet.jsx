import { useRef, useState } from "react";
import Sheet from "./Sheet.jsx";
import { exportBackup, restoreBackup, validateBackup } from "../lib/backup.js";
import { DEFAULT_SETTINGS } from "../lib/settings.js";
import HealthDataSettings from "./HealthDataSettings.jsx";
import NutritionSettings from "./NutritionSettings.jsx";
import PushSettings from "./PushSettings.jsx";
import { isConfigured } from "../lib/sync.js";

// App-level settings: goals that the Progress screen checks against, the
// personal-mode switch for the dose ladder, and backup / restore (everything
// lives only on this phone).
const LAST_BACKUP_KEY = "peptide:lastBackupAt";

function readLastBackup() {
  try {
    return JSON.parse(localStorage.getItem(LAST_BACKUP_KEY));
  } catch {
    return null;
  }
}

// A number field that only commits sensible values, so a half-typed "0." or
// an empty box never reaches the math.
function NumberSetting({ id, label, hint, value, min, max, step, suffix, onCommit }) {
  const [text, setText] = useState(String(value));
  const n = Number(text);
  const invalid = text.trim() === "" || !Number.isFinite(n) || n < min || n > max;
  return (
    <div className="form-field">
      <label className="form-label" htmlFor={id}>
        {label}
      </label>
      <div className="input-suffix">
        <input
          id={id}
          className="form-input"
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={text}
          aria-invalid={invalid || undefined}
          aria-describedby={`${id}-hint`}
          onChange={(e) => {
            setText(e.target.value);
            const v = Number(e.target.value);
            if (e.target.value.trim() !== "" && Number.isFinite(v) && v >= min && v <= max) onCommit(v);
          }}
        />
        <span className="input-suffix-text" aria-hidden="true">
          {suffix}
        </span>
      </div>
      <p id={`${id}-hint`} className={invalid ? "form-error" : "form-hint muted"}>
        {invalid ? `Enter a number from ${min} to ${max}.` : hint}
      </p>
    </div>
  );
}

export default function SettingsSheet({
  onClose,
  settings,
  setSettings,
  connection,
  setConnection,
  onSync,
  onImport,
  healthCounts,
  push,
  setPush,
}) {
  const fileRef = useRef(null);
  const [message, setMessage] = useState(null); // { kind, text }
  const [pending, setPending] = useState(null); // parsed backup awaiting confirm
  const [lastBackup, setLastBackup] = useState(readLastBackup);

  const update = (patch) => setSettings((prev) => ({ ...DEFAULT_SETTINGS, ...prev, ...patch }));

  async function handleExport() {
    setMessage(null);
    try {
      const result = await exportBackup();
      if (result === "cancelled") return;
      const now = new Date().toISOString();
      try {
        localStorage.setItem(LAST_BACKUP_KEY, JSON.stringify(now));
      } catch {
        // storage blocked; the backup itself still worked
      }
      setLastBackup(now);
      setMessage({
        kind: "ok",
        text:
          result === "shared"
            ? "Backup ready. Choose \"Save to Files\" to keep it somewhere safe."
            : "Backup downloaded.",
      });
    } catch {
      setMessage({ kind: "bad", text: "Couldn't create the backup. Try again." });
    }
  }

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow choosing the same file again
    if (!file) return;
    setMessage(null);
    try {
      const parsed = JSON.parse(await file.text());
      const check = validateBackup(parsed);
      if (!check.ok) {
        setMessage({ kind: "bad", text: check.error });
        return;
      }
      setPending({ parsed, summary: check.summary });
    } catch {
      setMessage({ kind: "bad", text: "That file couldn't be read. Pick a backup .json file." });
    }
  }

  function confirmRestore() {
    restoreBackup(pending.parsed);
    // Every screen reads storage on load, so a reload shows the restored data.
    window.location.reload();
  }

  const s = pending?.summary;
  const when = s?.exportedAt
    ? new Date(s.exportedAt).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "an unknown date";

  const lastBackupText = lastBackup
    ? new Date(lastBackup).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <Sheet title="Settings" onClose={onClose} closeLabel="Close settings">
      <section className="sheet-group">
        <h3>Plateau check</h3>
        <p className="muted sheet-copy">
          Progress flags a plateau when your trend weight loses less than this,
          for this long, at the same dose. You choose the numbers.
        </p>
        <div className="form-row">
          <NumberSetting
            id="set-plateau-pct"
            label="Loss below"
            hint="% of body weight a week"
            suffix="%"
            value={settings.plateauPctPerWeek}
            min={0.05}
            max={2}
            step={0.05}
            onCommit={(v) => update({ plateauPctPerWeek: v })}
          />
          <NumberSetting
            id="set-plateau-weeks"
            label="For at least"
            hint="weeks at one dose"
            suffix="wk"
            value={settings.plateauWeeks}
            min={2}
            max={12}
            step={1}
            onCommit={(v) => update({ plateauWeeks: Math.round(v) })}
          />
        </div>
      </section>

      <section className="sheet-group">
        <label className="switch-row" htmlFor="set-personal">
          <span>
            <span className="switch-title">Personal mode</span>
            <span className="muted switch-copy">
              Write your own dose ladder for a compound, and the app tells you
              when your rules for the next step are met. It never picks a dose.
            </span>
          </span>
          <input
            id="set-personal"
            className="switch"
            type="checkbox"
            role="switch"
            checked={!!settings.personalMode}
            onChange={(e) => update({ personalMode: e.target.checked })}
          />
        </label>
      </section>

      <NutritionSettings settings={settings} update={update} />

      <HealthDataSettings
        connection={connection}
        setConnection={setConnection}
        onSync={onSync}
        onImport={onImport}
        counts={healthCounts}
      />

      {isConfigured(connection) && <PushSettings connection={connection} push={push} setPush={setPush} />}

      <section className="sheet-group">
        <h3>Backup</h3>
        <p className="muted sheet-copy">
          Your data lives only on this phone. Save a backup file now and then,
          and before deleting or reinstalling the app.
        </p>

        {pending ? (
          <div className="sheet-confirm">
            <p>
              Replace everything on this phone with the backup from{" "}
              <strong>{when}</strong>? It has{" "}
              <span className="num">{s.stack}</span> stack item{s.stack === 1 ? "" : "s"},{" "}
              <span className="num">{s.doses}</span> logged dose{s.doses === 1 ? "" : "s"} and{" "}
              <span className="num">{s.weights}</span> weigh-in{s.weights === 1 ? "" : "s"}. This
              can&apos;t be undone.
            </p>
            <div className="sheet-actions">
              <button className="link-button neutral" onClick={() => setPending(null)}>
                Keep current data
              </button>
              <button className="primary-button danger-solid" onClick={confirmRestore}>
                Replace with backup
              </button>
            </div>
          </div>
        ) : (
          <div className="sheet-actions sheet-actions-stack">
            <button className="primary-button full" onClick={handleExport}>
              Save backup file
            </button>
            <button className="secondary-button" onClick={() => fileRef.current?.click()}>
              Restore from a backup…
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={handleFile}
            />
          </div>
        )}

        <p className="sheet-meta muted">
          {lastBackupText ? `Last backup saved ${lastBackupText}.` : "No backup saved from this phone yet."}
        </p>

        {message && (
          <p className={`sheet-message status status-${message.kind}`} role="status">
            {message.text}
          </p>
        )}
      </section>
    </Sheet>
  );
}
