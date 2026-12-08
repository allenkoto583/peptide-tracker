// The morning push's lines (Phase 5), worked out on the phone: for each of
// the next few mornings, the "This morning" facts for that date and what's
// due. Only these short lines go to the owner's Worker. Pure.

import { addDays } from "./dates.js";
import { cycleStatusOf, isDueToday, timingPriority } from "./scheduleCalc.js";

const PUSH_DAYS = 3;

// "Retatrutide 4 mg, evening" for each compound due on `date`.
export function dueOn(stack = [], date) {
  const day = new Date(`${date}T12:00:00`);
  return stack
    .filter((item) => cycleStatusOf(item, day) === "active" && isDueToday(item, day))
    .sort((a, b) => timingPriority(a.timing) - timingPriority(b.timing))
    .map((item) => {
      const dose = item.doseValue ? ` ${item.doseValue} ${item.doseUnit ?? ""}`.trimEnd() : "";
      const when = item.timing ? `, ${String(item.timing).toLowerCase()}` : "";
      return `${item.name}${dose}${when}`;
    });
}

// { "yyyy-mm-dd": { items, due } } from today on. `itemsFor(date)` gives the
// morning facts for a date. HRV is left out: last night's numbers aren't on
// the phone yet, so the Worker adds that line from its own WHOOP data.
export function pushDays({ today, stack, itemsFor, days = PUSH_DAYS }) {
  const out = {};
  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    const items = (itemsFor(date) ?? [])
      .filter((x) => x.id !== "hrv")
      .map(({ id, tone, text }) => ({ id, tone, text }));
    out[date] = { items, due: dueOn(stack, date) };
  }
  return out;
}
