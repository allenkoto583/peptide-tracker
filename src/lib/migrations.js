// Versioned data migrations, run once at startup before the app renders.
//
// `peptide:schemaVersion` records the shape of the stored data. Each step
// moves it up one version and only fills what's missing, so running on data
// that's already current changes nothing. Older backups restored later are
// migrated the same way on the next load.

import { seedPhase } from "./protocol.js";
import { todayISO } from "./doseCalc.js";

export const SCHEMA_VERSION = 2;
const VERSION_KEY = "peptide:schemaVersion";

function read(storage, key, fallback) {
  try {
    const raw = storage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(storage, key, value) {
  storage.setItem(key, JSON.stringify(value));
}

const STEPS = {
  // v1 → v2 (Phase 1): every stack item gets a dose history, starting with
  // its current dose from the earlier of its cycle start and first logged
  // dose. Older dose logs keep no amount; screens fall back to the item's
  // dose for those and say so.
  2(storage) {
    const stack = read(storage, "peptide:stack", []);
    const doses = read(storage, "peptide:doses", []);
    if (!Array.isArray(stack)) return;
    const today = todayISO();
    let changed = false;
    const next = stack.map((item) => {
      if (Array.isArray(item.phases) && item.phases.length) return item;
      if (!(Number(item.doseValue) > 0)) return item;
      changed = true;
      return { ...item, phases: [seedPhase(item, Array.isArray(doses) ? doses : [], today)] };
    });
    if (changed) write(storage, "peptide:stack", next);
  },
};

export function runMigrations(storage = globalThis.localStorage) {
  if (!storage) return { from: null, to: null };
  let version = Number(read(storage, VERSION_KEY, 1)) || 1;
  const from = version;
  try {
    while (version < SCHEMA_VERSION) {
      const step = STEPS[version + 1];
      if (step) step(storage);
      version += 1;
      write(storage, VERSION_KEY, version);
    }
  } catch (err) {
    // Never block the app on a migration; the data stays as it was.
    console.error("Migration failed", err);
  }
  return { from, to: version };
}
