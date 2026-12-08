import { useEffect, useState } from "react";
import { agoText } from "./HealthDataSettings.jsx";
import { changeTime, isHomeScreenApp, permission, pushKey, pushSupported, sendTest, turnOff, turnOn } from "../lib/push.js";

// "07:00" → "7:00 AM" (or the phone's own clock style).
function clock(t) {
  const [h, m] = String(t).split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return t;
  return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

const isIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);

// The service worker never starts in some cases (dev builds, a private
// tab); don't wait forever for it.
function withTimeout(promise, ms = 8000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("The app's background helper isn't running. Close Peptides fully and open it again.")), ms)),
  ]);
}

// Settings → Morning push: this morning's note as a notification at a time
// you pick, sent by your own Worker. Only shown once a Worker is connected.
export default function PushSettings({ connection, push, setPush }) {
  const supported = pushSupported();
  const [server, setServer] = useState(null); // { publicKey, ready } | { error }
  const [time, setTime] = useState(push?.time ?? "07:00");
  const [busy, setBusy] = useState(null); // "on" | "off" | "test" | "time"
  const [message, setMessage] = useState(null); // { kind, text }
  const on = !!push?.on;

  useEffect(() => {
    pushKey(connection)
      .then(setServer)
      .catch((err) => setServer({ error: err.message }));
    // A restored backup or a reinstall can say "on" without a sign-up on this phone.
    if (supported && on) {
      withTimeout(navigator.serviceWorker.ready)
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => {
          if (!sub) setPush((p) => ({ ...p, on: false, endpoint: null, sig: null }));
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function run(kind, fn) {
    setBusy(kind);
    setMessage(null);
    try {
      await fn();
    } catch (err) {
      setMessage({ kind: "bad", text: err.message });
    } finally {
      setBusy(null);
    }
  }

  const start = () =>
    run("on", async () => {
      const r = await withTimeout(turnOn(connection, server.publicKey, time), 30000);
      setPush((p) => ({ ...p, on: true, endpoint: r.endpoint, time: r.time, tz: r.tz, sig: null }));
      setMessage({ kind: "ok", text: `On. Your note arrives at ${clock(r.time)} on mornings there's something to say.` });
    });

  const stop = () =>
    run("off", async () => {
      await withTimeout(turnOff(connection, push.endpoint));
      setPush((p) => ({ ...p, on: false, endpoint: null, sig: null }));
      setMessage({ kind: "ok", text: "Off. Your Worker won't send any more morning notes to this phone." });
    });

  const test = () =>
    run("test", async () => {
      await sendTest(connection, push.endpoint);
      setMessage({ kind: "ok", text: "Sent. It should show up in a few seconds." });
    });

  function pickTime(next) {
    setTime(next);
    if (!on || !next || next === push.time) return;
    run("time", async () => {
      const r = await withTimeout(changeTime(connection, next));
      setPush((p) => ({ ...p, time: r.time, tz: r.tz }));
      setMessage({ kind: "ok", text: `Your note now arrives at ${clock(r.time)}.` });
    });
  }

  let blocker = null;
  if (!supported) {
    blocker = isIphone()
      ? isHomeScreenApp()
        ? "This iPhone can't show notifications from web apps. It needs iOS 16.4 or later."
        : "On iPhone, open Peptides from its Home Screen icon to turn this on (iOS 16.4 or later)."
      : "This browser can't show notifications from web apps.";
  } else if (server?.error) {
    blocker = server.error;
  } else if (server && !server.ready) {
    blocker = "Your Worker doesn't have the push keys yet. The steps are in worker/README.md, under “Morning push”.";
  } else if (!on && permission() === "denied") {
    blocker = "Notifications are off for Peptides. Turn them on in the iPhone's Settings → Notifications → Peptides.";
  }

  return (
    <section className="sheet-group">
      <h3>Morning push</h3>
      <p className="muted sheet-copy">
        This morning&apos;s note as a notification, at a time you pick. When the app syncs, it sends your Worker the next
        three mornings&apos; lines: the same sentences as This morning, plus what&apos;s due. Nothing else from your logs.
      </p>

      {blocker ? (
        <p className="sheet-message status status-warn">{blocker}</p>
      ) : (
        <>
          <div className="card group-card push-card">
            <div className="group-row detail-row">
              <label htmlFor="push-time">Arrives at</label>
              <input
                id="push-time"
                className="detail-input num"
                type="time"
                value={time}
                disabled={busy === "time"}
                onChange={(e) => pickTime(e.target.value)}
              />
            </div>
            <div className="group-row detail-row">
              <span className="push-label">Status</span>
              <span className={on ? "status status-ok" : "muted push-off-state"}>{!server ? "Checking…" : on ? "On" : "Off"}</span>
            </div>
          </div>

          <div className="sheet-actions sheet-actions-stack">
            {on ? (
              <>
                <button className="secondary-button" onClick={test} disabled={!!busy}>
                  {busy === "test" ? "Sending…" : "Send a test"}
                </button>
                <button className="text-button push-stop" onClick={stop} disabled={!!busy}>
                  {busy === "off" ? "Turning off…" : "Turn off"}
                </button>
              </>
            ) : (
              <button className="primary-button full" onClick={start} disabled={!server?.ready || !time || !!busy}>
                {busy === "on" ? "Turning on…" : "Turn on"}
              </button>
            )}
          </div>
          {on && (
            <p className="sheet-meta muted">
              {push.uploadedAt ? `Lines last sent to your Worker ${agoText(push.uploadedAt)}.` : "Lines go to your Worker the next time the app syncs."}
            </p>
          )}
        </>
      )}

      {message && (
        <p className={`sheet-message status status-${message.kind}`} role="status">
          {message.text}
        </p>
      )}
    </section>
  );
}
