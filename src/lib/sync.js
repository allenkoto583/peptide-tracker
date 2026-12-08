// Talking to the owner's own Worker (see worker/README.md). The Worker
// address and private key are typed into Settings and stay on this phone;
// nothing secret is built into the app.
//
// connection: { url, key, cursor, lastSync, status }

export function workerBase(url) {
  const s = String(url ?? "").trim().replace(/\/+$/, "");
  if (!s) return null;
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

export function isConfigured(conn) {
  return !!(workerBase(conn?.url) && conn?.key);
}

export async function call(conn, path, { method = "GET", body, signal } = {}) {
  const base = workerBase(conn?.url);
  if (!base || !conn?.key) throw new Error("Add your Worker address and key first.");
  let res;
  try {
    res = await fetch(`${base}${path}`, {
      method,
      signal,
      headers: {
        Authorization: `Bearer ${conn.key}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    throw new Error(
      navigator.onLine === false
        ? "You're offline. Try again when you have a connection."
        : "Couldn't reach the Worker. Check the address (and that APP_ORIGIN includes this app's address)."
    );
  }
  const data = await res.json().catch(() => null);
  if (res.status === 401) throw new Error("The Worker didn't accept that key.");
  if (!res.ok) throw new Error(data?.error ?? `The Worker answered ${res.status}.`);
  return data;
}

export const getStatus = (conn, opts) => call(conn, "/api/status", opts);
export const startConnect = (conn, provider) => call(conn, `/api/connect/${provider}`, { method: "POST" });
export const disconnect = (conn, provider) => call(conn, `/api/disconnect/${provider}`, { method: "POST" });
export const pullNow = (conn) => call(conn, "/api/pull", { method: "POST" });

// Everything changed since the saved cursor, following pages.
// Returns { body, days, cursor, ai } (ai: the Worker has an Anthropic key).
export async function fetchChanges(conn) {
  let cursor = Number(conn.cursor) || 0;
  const body = [];
  const days = [];
  let ai = false;
  for (let i = 0; i < 50; i++) {
    const page = await call(conn, `/api/sync?since=${cursor}`);
    body.push(...(page.body ?? []));
    days.push(...(page.days ?? []));
    cursor = page.cursor ?? cursor;
    ai = !!page.ai;
    if (!page.more) break;
  }
  return { body, days, cursor, ai };
}

// Ask the Worker to fetch from Withings / WHOOP first, then download what
// changed. A failed pull doesn't stop the download (it may still have data
// from webhooks and the schedule).
export async function syncAll(conn) {
  let pull = null;
  try {
    pull = await pullNow(conn);
  } catch (err) {
    pull = { error: err.message };
  }
  const changes = await fetchChanges(conn);
  return { pull, ...changes };
}
