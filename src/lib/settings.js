// App-wide settings, stored under peptide:settings. Missing fields fall back
// to these defaults, so new settings never need a migration.
export const DEFAULT_SETTINGS = {
  // Dose ladder and its rule checks. Off by default; must stay switchable off
  // for any build shared with other people (see the dose policy).
  personalMode: false,
  // A dose step counts as a plateau when the trend loses less than this
  // percentage of body weight per week…
  plateauPctPerWeek: 0.25,
  // …over at least this many weeks at a stable dose.
  plateauWeeks: 3,
};

export function withDefaults(settings) {
  return { ...DEFAULT_SETTINGS, ...(settings ?? {}) };
}
