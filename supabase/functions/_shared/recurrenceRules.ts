// Rules for recurring tasks, ported from src-tauri/src/recurrences.rs.
//
// Shared by the app (previews) and the server-side job that creates the next occurrences, so this
// file has no imports and knows nothing about timezones: every value is local wall-clock time, and
// callers convert to and from it in the user's timezone. That way "every 7 days at 18:00" and
// "on day 1 of the month" mean what the user sees, regardless of UTC offset or DST.
//
// A recurring task describes one period: it starts at `created_at` and is due at `due_datetime`.
// - "days" N:  every N days after the start, at the same time; the due date moves by N days too.
// - "month" D: on day D of each month (clamped to the month's last day, so 31 means Feb 28), at
//              the start's time; the due date moves by one month (clamped the same way).

/** Local wall-clock time without a timezone. `month` is 1-12. */
export interface WallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** One period of a recurring task. */
export interface Occurrence {
  start: WallTime;
  due: WallTime | null;
}

export type Recurrence =
  | { kind: 'days'; days: number }
  | { kind: 'month'; day: number };

/** Builds a rule from the `recurrence_type` / `recurrence_value` columns; null if not valid. */
export function parseRecurrence(
  type: string | null | undefined,
  value: number | null | undefined,
): Recurrence | null {
  if (value == null || !Number.isInteger(value)) return null;
  if (type === 'days' && value >= 1) return { kind: 'days', days: value };
  if (type === 'month' && value >= 1 && value <= 31) return { kind: 'month', day: value };
  return null;
}

export function compareWallTime(a: WallTime, b: WallTime): number {
  return a.year - b.year || a.month - b.month || a.day - b.day
    || a.hour - b.hour || a.minute - b.minute || a.second - b.second;
}

const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Calendar days later, at the same wall-clock time. */
export function addDays(t: WallTime, days: number): WallTime {
  // UTC is used only as a calendar here: it has no DST, so the time of day can't shift.
  const d = new Date(Date.UTC(t.year, t.month - 1, t.day + days, t.hour, t.minute, t.second));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
  };
}

/** The same day some months later, clamped to the month's last day (Jan 31 + 1 month = Feb 28). */
export function addMonths(t: WallTime, months: number): WallTime {
  const index = t.year * 12 + (t.month - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return { ...t, year, month, day: Math.min(t.day, daysInMonth(year, month)) };
}

function onDayOfMonth(year: number, month: number, day: number, time: WallTime): WallTime {
  return { ...time, year, month, day: Math.min(day, daysInMonth(year, month)) };
}

/** The period directly after `current`. The start always moves strictly forward. */
export function nextOccurrenceOf(rule: Recurrence, current: Occurrence): Occurrence {
  if (rule.kind === 'days') {
    return {
      start: addDays(current.start, rule.days),
      due: current.due && addDays(current.due, rule.days),
    };
  }

  const { start } = current;
  const thisMonth = onDayOfMonth(start.year, start.month, rule.day, start);
  let nextStart = thisMonth;
  if (start.day >= thisMonth.day) {
    const nextMonth = addMonths({ ...start, day: 1 }, 1);
    nextStart = onDayOfMonth(nextMonth.year, nextMonth.month, rule.day, start);
  }
  return {
    start: nextStart,
    // Same day of month and time as the previous due date, one month later.
    due: current.due && addMonths(current.due, 1),
  };
}

/**
 * The most recent period after `current` that has already started, skipping any periods missed
 * in between. Null if the next period hasn't started yet.
 */
export function latestStartedOccurrence(
  rule: Recurrence,
  current: Occurrence,
  now: WallTime,
): Occurrence | null {
  let latest = nextOccurrenceOf(rule, current);
  if (compareWallTime(latest.start, now) > 0) return null;
  for (;;) {
    const next = nextOccurrenceOf(rule, latest);
    if (compareWallTime(next.start, now) > 0) return latest;
    latest = next;
  }
}
