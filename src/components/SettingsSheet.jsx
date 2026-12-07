import { useEffect, useRef, useState } from "react";
import Icon from "./Icon.jsx";
import { exportBackup, restoreBackup, validateBackup } from "../lib/backup.js";

// A bottom sheet for app-level settings. For now: back up and restore all
// data, because everything lives only on this phone.
export default function SettingsSheet({ onClose }) {
  const fileRef = useRef(null);
  const [message, setMessage] = useState(null); // { kind, text }
  const [pending, setPending] = useState(null); // parsed backup awaiting confirm

  // Close on Escape for keyboard users.
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleExport() {
    setMessage(null);
    try {
      const result = await exportBackup();
      if (result === "cancelled") return;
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

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-grabber" aria-hidden="true" />
        <div className="sheet-head">
          <h2 id="settings-title">Settings</h2>
          <button className="topbar-action" onClick={onClose} aria-label="Close settings">
            <Icon name="close" size={22} />
          </button>
        </div>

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
                <span className="num">{s.stack}</span> stack item{s.stack === 1 ? "" : "s"} and{" "}
                <span className="num">{s.doses}</span> logged dose{s.doses === 1 ? "" : "s"}. This
                can&apos;t be undone.
              </p>
              <div className="sheet-actions">
                <button className="link-button" onClick={() => setPending(null)}>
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

          {message && (
            <p className={`sheet-message status status-${message.kind}`} role="status">
              {message.text}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
