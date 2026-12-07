// Friendly date and time labels, shared by every screen so dates never show
// up as raw "2026-11-16" in one place and "Nov 16" in another.

// "2026-10-04" → "Oct 4". Parsed as parts so the local day never shifts.
export function fmtShort(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

// An ISO timestamp → "8:12 AM" in local time.
export function fmtTime(isoStamp) {
  if (!isoStamp) return null;
  const d = new Date(isoStamp);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}
