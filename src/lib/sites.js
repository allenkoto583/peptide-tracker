// The default injection sites, shared by the Sites body map and the
// "Next site" tile on Today. The user's own edited list is stored under
// peptide:site-list; this is only the starting point.
export const DEFAULT_SITE_LIST = [
  { id: "upper-left",   label: "Upper left",     x: 76,  y: 156, view: "front" },
  { id: "upper-right",  label: "Upper right",    x: 124, y: 156, view: "front" },
  { id: "loveh-left",   label: "Love handles L", x: 66,  y: 196, view: "front" },
  { id: "loveh-right",  label: "Love handles R", x: 134, y: 196, view: "front" },
  { id: "mid-left",     label: "Mid left",       x: 78,  y: 214, view: "front" },
  { id: "mid-right",    label: "Mid right",      x: 122, y: 214, view: "front" },
  { id: "lower-left",   label: "Lower abd. L",   x: 80,  y: 242, view: "front" },
  { id: "lower-right",  label: "Lower abd. R",   x: 120, y: 242, view: "front" },
  { id: "glute-left",   label: "Glute L",        x: 80,  y: 270, view: "back" },
  { id: "glute-right",  label: "Glute R",        x: 120, y: 270, view: "back" },
  { id: "thigh-left",   label: "Upper thigh L",  x: 76,  y: 324, view: "back" },
  { id: "thigh-right",  label: "Upper thigh R",  x: 124, y: 324, view: "back" },
];

// Whole days between a yyyy-mm-dd date and today (local time).
export function daysSinceISO(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - new Date(y, m - 1, d)) / 86400000);
}

// The site that has rested longest (never-used sites first).
export function mostRestedSite(siteList, dates) {
  return [...siteList]
    .map((s) => ({ ...s, days: daysSinceISO(dates?.[s.id] ?? null) }))
    .sort((a, b) => (b.days ?? 9999) - (a.days ?? 9999))[0] ?? null;
}
