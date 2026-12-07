import { useEffect, useRef, useState } from "react";
import Icon from "./Icon.jsx";
import { exportBackup, restoreBackup, validateBackup } from "../lib/backup.js";

// A bottom sheet for app-level settings. For now: back up and restore all
// data, because everything lives only on this phone.
const LAST_BACKUP_KEY = "peptide:lastBackupAt";

function readLastBackup() {
  try {
    return JSON.parse(localStorage.getItem(LAST_BACKUP_KEY));
  } catch {
    return null;
  }
}

export default function SettingsSheet({ onClose }) {
  const fileRef = useRef(null);
  const sheetRef = useRef(null);
  const closeRef = useRef(null);
  const [message, setMessage] = useState(null); // { kind, text }
  const [pending, setPending] = useState(null); // parsed backup awaiting confirm
  const [lastBackup, setLastBackup] = useState(readLastBackup);
  // The parent passes a new onClose each render; read the latest through a
  // ref so the setup below runs once per opening, not on every re-render.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Dialog behaviour: move focus in, keep Tab inside, close on Escape, stop
  // the page behind from scrolling, and give focus back on the way out.
  useEffect(() => {
    const opener = document.activeElement;
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(e) {
      if (e.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !sheetRef.current) return;
      const focusable = sheetRef.current.querySelectorAll(
        'button:not([disabled]), input:not([type="hidden"]):not([hidden]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      opener?.focus?.();
    };
  }, []);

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
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        ref={sheetRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-grabber" aria-hidden="true" />
        <div className="sheet-head">
          <h2 id="settings-title">Settings</h2>
          <button
            ref={closeRef}
            className="topbar-action"
            onClick={onClose}
            aria-label="Close settings"
          >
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
      </div>
    </div>
  );
}
