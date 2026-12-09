// Conversions between instants and wall-clock time in a named timezone (e.g. "Europe/Warsaw"),
// for the server job, which runs in UTC but applies rules in the user's local time. Uses only
// Intl, so it works the same in Deno and Node. No imports, so Deno and Vite can both load it.

/** Same shape as WallTime in recurrenceRules.ts. `month` is 1-12. */
export interface ZonedWallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** The wall-clock time at `date` in `timeZone`. */
export function toZonedWallTime(date: Date, timeZone: string): ZonedWallTime {
  const parts: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(date)) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
    second: parts.second,
  };
}

const wallAsUtcMs = (t: ZonedWallTime) => Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second);

const sameWallTime = (a: ZonedWallTime, b: ZonedWallTime) => wallAsUtcMs(a) === wallAsUtcMs(b);

/** How far `timeZone` is ahead of UTC at the instant `ms`, in milliseconds. */
const offsetAt = (ms: number, timeZone: string) =>
  wallAsUtcMs(toZonedWallTime(new Date(ms), timeZone)) - Math.floor(ms / 1000) * 1000;

/**
 * The instant at which it is `wall` in `timeZone`, handled like the desktop app did:
 * - a time that happens twice (clocks going back) is the earlier one;
 * - a time that doesn't exist (clocks going forward) moves an hour later.
 */
export function fromZonedWallTime(wall: ZonedWallTime, timeZone: string): Date {
  const asUtc = wallAsUtcMs(wall);
  const HOURS_12 = 12 * 60 * 60 * 1000;
  // A DST change shifts the offset at most once within a day, so the offsets 12 hours either side
  // are the only ones that can apply.
  const candidates = [...new Set([
    asUtc - offsetAt(asUtc - HOURS_12, timeZone),
    asUtc - offsetAt(asUtc + HOURS_12, timeZone),
  ])].filter(ms => sameWallTime(toZonedWallTime(new Date(ms), timeZone), wall));

  if (candidates.length > 0) return new Date(Math.min(...candidates));

  const hourLater = new Date(asUtc + 60 * 60 * 1000);
  return fromZonedWallTime({
    year: hourLater.getUTCFullYear(),
    month: hourLater.getUTCMonth() + 1,
    day: hourLater.getUTCDate(),
    hour: hourLater.getUTCHours(),
    minute: hourLater.getUTCMinutes(),
    second: hourLater.getUTCSeconds(),
  }, timeZone);
}

/** Whether `timeZone` is a name Intl knows; the settings table checks the same with Postgres. */
export function isKnownTimeZone(timeZone: string): boolean {
  try {
    formatterFor(timeZone);
    return true;
  } catch {
    return false;
  }
}
