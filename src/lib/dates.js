// Small calendar helpers on local "yyyy-mm-dd" strings. Parsing those strings
// as parts (never `new Date("2026-11-16")`, which is UTC) keeps the day from
// shifting in any time zone.

const MS_PER_DAY = 86400000;

export function parseISODate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function toISODate(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(iso, n) {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

// Whole calendar days from a to b (b later → positive). DST-safe via rounding.
export function daysBetween(aISO, bISO) {
  return Math.round((parseISODate(bISO) - parseISODate(aISO)) / MS_PER_DAY);
}

// A day number for charts and regressions: days since 1970-01-01 (local).
export function dayNumber(iso) {
  const d = parseISODate(iso);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / MS_PER_DAY);
}

export function fromDayNumber(n) {
  const d = new Date(n * MS_PER_DAY);
  return toISODate(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}
