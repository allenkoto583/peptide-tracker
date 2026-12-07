// Backup and restore for everything the app keeps on this device.
//
// All app data lives in localStorage under keys starting with "peptide:".
// A backup is one JSON file holding every one of those keys, so it stays
// correct automatically as new features add new keys.

const PREFIX = "peptide:";
const APP_ID = "peptide-tracker";
const CONNECTION_KEY = "peptide:connection";
export const BACKUP_VERSION = 1;

export function collectBackup() {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(PREFIX)) continue;
    try {
      data[key] = JSON.parse(localStorage.getItem(key));
    } catch {
      data[key] = localStorage.getItem(key); // keep raw text if not JSON
    }
    // The Worker key stays on this phone; a backup file may travel.
    if (key === CONNECTION_KEY && data[key] && typeof data[key] === "object") {
      data[key] = { ...data[key], key: "" };
    }
  }
  return {
    app: APP_ID,
    backupVersion: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  };
}

export function backupFileName(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `peptide-backup-${stamp}.json`;
}

// Hand the backup to the user. On iPhone the share sheet ("Save to Files")
// is the reliable route from a Home Screen app; elsewhere fall back to a
// normal download.
export async function exportBackup() {
  const json = JSON.stringify(collectBackup(), null, 2);
  const name = backupFileName();
  const file = new File([json], name, { type: "application/json" });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return "shared";
    } catch (err) {
      if (err?.name === "AbortError") return "cancelled";
      // Fall through to download if sharing failed for another reason.
    }
  }

  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}

// Check a parsed file before trusting it. Returns { ok, error, summary }.
export function validateBackup(parsed) {
  if (!parsed || typeof parsed !== "object") {
    return { ok: false, error: "That file isn't a backup from this app." };
  }
  if (parsed.app !== APP_ID || typeof parsed.data !== "object" || !parsed.data) {
    return { ok: false, error: "That file isn't a backup from this app." };
  }
  if ((parsed.backupVersion ?? 0) > BACKUP_VERSION) {
    return {
      ok: false,
      error: "This backup came from a newer version of the app. Update the app first.",
    };
  }
  const keys = Object.keys(parsed.data).filter((k) => k.startsWith(PREFIX));
  if (keys.length === 0) {
    return { ok: false, error: "That backup is empty." };
  }
  const count = (k) => (Array.isArray(parsed.data[k]) ? parsed.data[k].length : 0);
  return {
    ok: true,
    summary: {
      exportedAt: parsed.exportedAt,
      stack: count("peptide:stack"),
      doses: count("peptide:doses"),
      weights: count("peptide:weights"),
      keys: keys.length,
    },
  };
}

// Replace this device's data with the backup's. Keys the backup doesn't
// have are removed, so the result matches the backup exactly.
export function restoreBackup(parsed) {
  // Keep this phone's Worker key: backups never carry it.
  let localKey = "";
  try {
    localKey = JSON.parse(localStorage.getItem(CONNECTION_KEY))?.key ?? "";
  } catch {
    localKey = "";
  }
  const conn = parsed.data[CONNECTION_KEY];
  if (localKey && conn && typeof conn === "object" && !conn.key) {
    parsed = { ...parsed, data: { ...parsed.data, [CONNECTION_KEY]: { ...conn, key: localKey } } };
  }
  const incoming = Object.keys(parsed.data).filter((k) => k.startsWith(PREFIX));
  const existing = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(PREFIX)) existing.push(key);
  }
  for (const key of existing) {
    if (!incoming.includes(key)) localStorage.removeItem(key);
  }
  for (const key of incoming) {
    localStorage.setItem(key, JSON.stringify(parsed.data[key]));
  }
}
