import { describe, expect, it } from "vitest";
import { dueOn, pushDays } from "./pushNote.js";
import { timingPriority } from "./scheduleCalc.js";

const reta = {
  id: "r",
  name: "Retatrutide",
  doseValue: 4,
  doseUnit: "mg",
  timing: "Evening",
  continuous: true,
  schedule: { type: "weeklyDays", days: [1] }, // Mondays
};
const bpc = {
  id: "b",
  name: "BPC-157 / TB-500",
  doseValue: 250,
  doseUnit: "mcg",
  timing: "Morning",
  cycleStart: "2026-11-17",
  cycleLengthDays: 30,
  restDays: 14,
  schedule: { type: "daily" },
};

describe("morning push lines", () => {
  it("lists what's due, morning first", () => {
    expect(dueOn([reta, bpc], "2026-12-07")).toEqual(["BPC-157 / TB-500 250 mcg, morning", "Retatrutide 4 mg, evening"]); // a Monday
    expect(dueOn([reta, bpc], "2026-12-08")).toEqual(["BPC-157 / TB-500 250 mcg, morning"]);
  });

  it("leaves out compounds that are resting or done", () => {
    expect(dueOn([bpc], "2026-12-20")).toEqual([]); // day 34: resting
    expect(dueOn([{ ...bpc, cycleStart: "2027-01-01" }], "2026-12-08")).toEqual([]); // not started
  });

  it("builds the next three mornings and drops the phone's HRV line", () => {
    const seen = [];
    const out = pushDays({
      today: "2026-12-07",
      stack: [reta],
      itemsFor: (date) => {
        seen.push(date);
        return [
          { id: "trend", tone: "good", text: `Trend for ${date}`, extra: "not sent" },
          { id: "hrv", tone: "warn", text: "HRV from the phone" },
        ];
      },
    });
    expect(seen).toEqual(["2026-12-07", "2026-12-08", "2026-12-09"]);
    expect(out["2026-12-07"]).toEqual({ items: [{ id: "trend", tone: "good", text: "Trend for 2026-12-07" }], due: ["Retatrutide 4 mg, evening"] });
    expect(out["2026-12-08"].due).toEqual([]);
  });

  it("sorts times of day the way Today does", () => {
    expect(["Night", "PM", "Morning (fasted)", "", "Evening"].sort((a, b) => timingPriority(a) - timingPriority(b))).toEqual([
      "Morning (fasted)",
      "PM",
      "Evening",
      "Night",
      "",
    ]);
  });
});
