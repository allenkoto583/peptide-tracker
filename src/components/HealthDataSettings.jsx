import { useEffect, useRef, useState } from "react";
import { disconnect, getStatus, isConfigured, startConnect, workerBase } from "../lib/sync.js";
import { importCsv } from "../lib/wearables.js";
import { fmtShort } from "../lib/format.js";

const PROVIDERS = [
  { id: "withings", name: "Withings", what: "Scale: weight and body composition" },
  { id: "whoop", name: "WHOOP", what: "Recovery, HRV, resting heart rate, sleep" },
];

export function agoText(iso) {
  if (!iso) return null;
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.round(ms / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// Settings → Withings and WHOOP: the owner's Worker (address + key), each
// service's connection, Sync, and importing an export file instead.
export default function HealthDataSettings({ connection, setConnection, onSync, onImport, counts }) {
  const configured = isConfigured(connection);
  const [editing, setEditing] = useState(!configured);
  const [url, setUrl] = useState(connection?.url ?? "");
  const [key, setKey] = useState(connection?.key ?? "");
  const [status, setStatus] = useState(null); // Worker /api/status
  const [busy, setBusy] = useState(null); // "check" | "sync" | provider id
  const [message, setMessage] = useState(null); // { kind, text }
  const [loginLink, setLoginLink] = useState(null); // { provider, url }
  const awaitingLogin = useRef(false);

  const refresh = async (conn = connection) => {
    const s = await getStatus(conn);
    setStatus(s);
    return s;
  };

  // Look up connection state when the sheet opens.
  useEffect(() => {
    if (!configured) return;
    refresh().catch((err) => setMessage({ kind: "bad", text: err.message }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Back from a login page: re-check and pull the first data in.
  useEffect(() => {
    const onVisible = async () => {
      if (document.visibilityState !== "visible" || !awaitingLogin.current) return;
      awaitingLogin.current = false;
      setLoginLink(null);
      try {
        await refresh();
        await sync();
      } catch (err) {
        setMessage({ kind: "bad", text: err.message });
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  });

  async function saveAndCheck(e) {
    e.preventDefault();
    const next = { ...(connection ?? {}), url: workerBase(url) ?? "", key: key.trim() };
    setBusy("check");
    setMessage(null);
    try {
      await refresh(next);
      if (next.url !== connection?.url) next.cursor = 0; // a different Worker: start over
      setConnection(next);
      setEditing(false);
      setMessage({ kind: "ok", text: "Connected to your Worker." });
    } catch (err) {
      setMessage({ kind: "bad", text: err.message });
    } finally {
      setBusy(null);
    }
  }

  async function connect(provider) {
    setBusy(provider);
    setMessage(null);
    try {
      const { url: link } = await startConnect(connection, provider);
      setLoginLink({ provider, url: link });
    } catch (err) {
      setMessage({ kind: "bad", text: err.message });
    } finally {
      setBusy(null);
    }
  }

  async function remove(provider) {
    setBusy(provider);
    try {
      await disconnect(connection, provider);
      await refresh();
      setMessage({ kind: "ok", text: `${PROVIDERS.find((p) => p.id === provider).name} disconnected. Data already synced stays in the app.` });
    } catch (err) {
      setMessage({ kind: "bad", text: err.message });
    } finally {
      setBusy(null);
    }
  }

  async function sync() {
    setBusy("sync");
    setMessage(null);
    try {
      const text = await onSync();
      setMessage({ kind: "ok", text });
      refresh().catch(() => {});
    } catch (err) {
      setMessage({ kind: "bad", text: err.message });
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <section className="sheet-group">
        <h3>Withings and WHOOP</h3>
        <p className="muted sheet-copy">
          These connect through your own small server (a Cloudflare Worker). The
          setup steps are in <span className="nowrap">worker/README.md</span>. No
          server? Import an export file below instead.
        </p>

        {editing ? (
          <form className="worker-form" onSubmit={saveAndCheck}>
            <div className="form-field">
              <label className="form-label" htmlFor="worker-url">
                Worker address
              </label>
              <input
                id="worker-url"
                className="form-input"
                type="url"
                inputMode="url"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder="peptides.yourname.workers.dev"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="worker-key">
                Private key
              </label>
              <input
                id="worker-key"
                className="form-input"
                type="password"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="APP_KEY from setup"
                value={key}
                onChange={(e) => setKey(e.target.value)}
              />
              <p className="form-hint muted">Stays on this phone. It isn&apos;t included in backup files.</p>
            </div>
            <div className="sheet-actions">
              {configured && (
                <button type="button" className="link-button neutral" onClick={() => setEditing(false)}>
                  Cancel
                </button>
              )}
              <button className="primary-button" type="submit" disabled={!url.trim() || !key.trim() || busy === "check"}>
                {busy === "check" ? "Checking…" : "Check and save"}
              </button>
            </div>
          </form>
        ) : (
          <>
            <ul className="card group-card provider-list">
              {PROVIDERS.map((p) => {
                const st = status?.providers?.[p.id];
                const reconnect = st?.lastError?.startsWith("reconnect");
                let line = p.what;
                let tone = "muted";
                if (!status) line = "Checking…";
                else if (!st?.configured) line = "Not set up on the Worker yet";
                else if (st.connected && reconnect) {
                  line = "Login expired. Connect again.";
                  tone = "status status-bad";
                } else if (st.connected) {
                  line = st.lastRun ? `Connected · checked ${agoText(st.lastRun)}` : "Connected";
                  tone = "status status-ok";
                }
                const showLink = loginLink?.provider === p.id;
                return (
                  <li key={p.id} className="group-row">
                    <span className="group-text">
                      <span className="group-title">{p.name}</span>
                      <span className={`group-sub ${tone}`}>{line}</span>
                    </span>
                    {showLink ? (
                      <a
                        className="primary-button"
                        href={loginLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          awaitingLogin.current = true;
                        }}
                      >
                        Open {p.name}
                      </a>
                    ) : st?.connected && !reconnect ? (
                      <button className="link-button neutral" disabled={busy === p.id} onClick={() => remove(p.id)}>
                        Disconnect
                      </button>
                    ) : (
                      <button
                        className={st?.configured ? "primary-button" : "link-button"}
                        disabled={!st?.configured || busy === p.id}
                        onClick={() => connect(p.id)}
                      >
                        {busy === p.id ? "…" : "Connect"}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            {loginLink && (
              <p className="muted sheet-copy">
                Log in and approve on the page that opens, then come back here.
                The first data comes in by itself.
              </p>
            )}
            <div className="sheet-actions sheet-actions-stack">
              <button className="secondary-button" onClick={sync} disabled={busy === "sync"}>
                {busy === "sync" ? "Syncing…" : "Sync now"}
              </button>
            </div>
            <p className="sheet-meta muted">
              {connection?.lastSync ? `Last synced ${agoText(connection.lastSync)}.` : "Not synced yet."}{" "}
              <button className="text-button inline" onClick={() => setEditing(true)}>
                Change Worker
              </button>
            </p>
          </>
        )}

        {message && (
          <p className={`sheet-message status status-${message.kind}`} role="status">
            {message.text}
          </p>
        )}
      </section>

      <ImportSection onImport={onImport} counts={counts} />
    </>
  );
}

function rangeText(dates) {
  const sorted = [...dates].sort();
  if (!sorted.length) return "";
  const a = sorted[0];
  const b = sorted.at(-1);
  const year = (d) => d.slice(0, 4);
  const fmt = (d, withYear) =>
    new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}) });
  if (a === b) return fmt(a, true);
  return `${fmt(a, year(a) !== year(b))} to ${fmt(b, true)}`;
}

function ImportSection({ onImport, counts }) {
  const fileRef = useRef(null);
  const [pending, setPending] = useState(null); // { name, text, result, unit }
  const [message, setMessage] = useState(null);

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setMessage(null);
    if (/\.zip$/i.test(file.name)) {
      setMessage({ kind: "bad", text: "That's the zipped export. Open it in Files to unzip, then pick the .csv inside." });
      return;
    }
    try {
      const text = await file.text();
      const result = importCsv(text);
      if (!result.kind) {
        setMessage({ kind: "bad", text: result.error });
        return;
      }
      if (!result.records.length) {
        setMessage({ kind: "bad", text: "No readings found in that file." });
        return;
      }
      setPending({ name: file.name, text, result, unit: result.unit });
    } catch {
      setMessage({ kind: "bad", text: "That file couldn't be read." });
    }
  }

  function setUnit(unit) {
    setPending((p) => ({ ...p, unit, result: importCsv(p.text, { unit }) }));
  }

  function confirm() {
    const text = onImport(pending.result);
    setPending(null);
    setMessage({ kind: "ok", text });
  }

  const r = pending?.result;
  const withFat = r?.kind === "withings" ? r.records.filter((x) => x.fatPct != null).length : 0;
  const withRecovery = r?.kind === "whoop" ? r.records.filter((x) => x.recovery != null).length : 0;
  const first = r?.records?.find((x) => x.weightLb);

  return (
    <section className="sheet-group">
      <h3>Import a file</h3>
      <p className="muted sheet-copy">
        Works without the server. Withings: <span className="nowrap">weight.csv</span> from
        its data export. WHOOP: <span className="nowrap">physiological_cycles.csv</span> from
        its data export. Unzip the export first. Importing the same file twice is fine.
      </p>

      {pending ? (
        <div className="sheet-confirm">
          {r.kind === "withings" ? (
            <p>
              <strong>{pending.name}</strong>: <span className="num">{r.records.length}</span> weigh-in
              {r.records.length === 1 ? "" : "s"}, {rangeText(r.records.map((x) => x.date))}
              {withFat > 0 && (
                <>
                  , <span className="num">{withFat}</span> with body fat
                </>
              )}
              .
            </p>
          ) : (
            <p>
              <strong>{pending.name}</strong>: <span className="num">{r.records.length}</span> day
              {r.records.length === 1 ? "" : "s"} of WHOOP data, {rangeText(r.records.map((x) => x.date))}
              {withRecovery > 0 && (
                <>
                  , <span className="num">{withRecovery}</span> with a recovery score
                </>
              )}
              .
            </p>
          )}
          {r.skipped > 0 && (
            <p className="muted">
              <span className="num">{r.skipped}</span> row{r.skipped === 1 ? "" : "s"} without a usable date
              or reading will be skipped.
            </p>
          )}
          {r.kind === "withings" && !r.unitKnown && (
            <div className="import-unit">
              <p className="muted">
                The file doesn&apos;t say its unit. The first reading is{" "}
                <span className="num">{first ? first.weightLb.toFixed(1) : "–"} lb</span>. Does that look right?
              </p>
              <div className="segmented" role="radiogroup" aria-label="Unit in the file">
                {["lb", "kg"].map((u) => (
                  <button
                    key={u}
                    type="button"
                    role="radio"
                    aria-checked={pending.unit === u}
                    className={`segmented-btn${pending.unit === u ? " is-on" : ""}`}
                    onClick={() => setUnit(u)}
                  >
                    File is in {u}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="sheet-actions">
            <button className="link-button neutral" onClick={() => setPending(null)}>
              Cancel
            </button>
            <button className="primary-button" onClick={confirm}>
              Import
            </button>
          </div>
        </div>
      ) : (
        <div className="sheet-actions sheet-actions-stack">
          <button className="secondary-button" onClick={() => fileRef.current?.click()}>
            Choose a file…
          </button>
          <input ref={fileRef} type="file" accept=".csv,text/csv,text/comma-separated-values,application/zip,.zip" hidden onChange={handleFile} />
        </div>
      )}

      {(counts.body > 0 || counts.days > 0) && !pending && (
        <p className="sheet-meta muted">
          In the app: <span className="num">{counts.body}</span> scale weigh-in{counts.body === 1 ? "" : "s"}
          {counts.days > 0 && (
            <>
              , <span className="num">{counts.days}</span> day{counts.days === 1 ? "" : "s"} of WHOOP data
            </>
          )}
          {counts.lastBody && <> · latest weigh-in {fmtShort(counts.lastBody)}</>}.
        </p>
      )}
      {message && (
        <p className={`sheet-message status status-${message.kind}`} role="status">
          {message.text}
        </p>
      )}
    </section>
  );
}
