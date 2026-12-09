// Ported from the tests in src-tauri/src/recurrences.rs, plus month-arithmetic edge cases.
import { describe, expect, it } from "vitest";
import {
  Occurrence,
  WallTime,
  addMonths,
  latestStartedOccurrence,
  nextOccurrenceOf,
  parseRecurrence,
} from "./recurrenceRules";

/** "YYYY-MM-DD HH:MM" as wall-clock time. */
function dt(s: string): WallTime {
  const [, year, month, day, hour, minute] = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(s)!.map(Number);
  return { year, month, day, hour, minute, second: 0 };
}

const occ = (start: string, due: string | null = null): Occurrence =>
  ({ start: dt(start), due: due === null ? null : dt(due) });

describe("parseRecurrence", () => {
  it("validates values", () => {
    expect(parseRecurrence("days", 7)).toEqual({ kind: "days", days: 7 });
    expect(parseRecurrence("month", 31)).toEqual({ kind: "month", day: 31 });
    expect(parseRecurrence("days", 0)).toBeNull();
    expect(parseRecurrence("month", 32)).toBeNull();
    expect(parseRecurrence("week", 1)).toBeNull();
    expect(parseRecurrence("days", null)).toBeNull();
    expect(parseRecurrence("days", 1.5)).toBeNull();
  });
});

describe("nextOccurrenceOf", () => {
  it("every N days moves start and due", () => {
    expect(nextOccurrenceOf({ kind: "days", days: 7 }, occ("2026-01-01 10:00", "2026-01-03 18:00")))
      .toEqual(occ("2026-01-08 10:00", "2026-01-10 18:00"));
  });

  it("every N days crosses month and year ends", () => {
    expect(nextOccurrenceOf({ kind: "days", days: 3 }, occ("2026-12-30 10:00")).start)
      .toEqual(dt("2027-01-02 10:00"));
  });

  it("day of month goes to next month when the day has passed", () => {
    expect(nextOccurrenceOf({ kind: "month", day: 1 }, occ("2026-01-15 09:00", "2026-01-20 18:00")))
      .toEqual(occ("2026-02-01 09:00", "2026-02-20 18:00"));
  });

  it("day of month stays in the month when the day is ahead", () => {
    expect(nextOccurrenceOf({ kind: "month", day: 20 }, occ("2026-01-05 09:00", "2026-01-10 18:00")))
      .toEqual(occ("2026-01-20 09:00", "2026-02-10 18:00"));
  });

  it("day of month clamps to short months", () => {
    const rule = { kind: "month", day: 31 } as const;
    const feb = nextOccurrenceOf(rule, occ("2026-01-31 09:00"));
    expect(feb.start).toEqual(dt("2026-02-28 09:00"));
    const mar = nextOccurrenceOf(rule, feb);
    expect(mar.start).toEqual(dt("2026-03-31 09:00"));
  });

  it("day of month goes from December to January", () => {
    expect(nextOccurrenceOf({ kind: "month", day: 1 }, occ("2026-12-01 09:00")).start)
      .toEqual(dt("2027-01-01 09:00"));
  });
});

describe("addMonths", () => {
  it("clamps to the last day of the month", () => {
    expect(addMonths(dt("2026-01-31 18:00"), 1)).toEqual(dt("2026-02-28 18:00"));
    expect(addMonths(dt("2028-01-31 18:00"), 1)).toEqual(dt("2028-02-29 18:00"));
    expect(addMonths(dt("2026-11-30 18:00"), 2)).toEqual(dt("2027-01-30 18:00"));
  });
});

describe("latestStartedOccurrence", () => {
  it("creates nothing before the next start", () => {
    const current = occ("2026-01-01 10:00");
    const rule = { kind: "days", days: 7 } as const;
    expect(latestStartedOccurrence(rule, current, dt("2026-01-08 09:59"))).toBeNull();
    expect(latestStartedOccurrence(rule, current, dt("2026-01-08 10:00"))).not.toBeNull();
  });

  it("skips missed periods", () => {
    expect(latestStartedOccurrence({ kind: "days", days: 7 }, occ("2026-01-01 10:00", "2026-01-02 10:00"), dt("2026-01-30 12:00")))
      .toEqual(occ("2026-01-29 10:00", "2026-01-30 10:00"));
  });
});
