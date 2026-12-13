// The wording of every notification, shared by the server job (supabase/functions/tick: reminders
// and new recurring copies, for phones and the desktop app) and the desktop app's start-up summary
// (src/lib/dueSummary.ts), so they all read alike:
//
//   🟡 Pay rent                              title: urgency dot + task name
//   Due in 6 h · today 14:30 · Errands       body:  what, then when (countdown · clock), then genre
//
//   📋 3 tasks need attention                several tasks: a count, then one line each
//   ⚫ Submit report · overdue 2 h
//   🟠 Pay rent · in 45 min
//   🟡 Dentist · tomorrow 10:00
//
// Times are the user's wall-clock time in `timeZone`. Only imports timezone.ts, which has none, so
// Deno and Vite can both load it.
import { toZonedWallTime } from "./timezone.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** How urgent a task is, as a coloured dot. */
export const URGENCY = {
  later: "🟡",
  /** Due within the hour. */
  soon: "🟠",
  /** Due within a few minutes. */
  now: "🔴",
  overdue: "⚫",
} as const;

/** Emoji of notifications that aren't about one task's urgency. */
export const NEW_OCCURRENCE = "🔁";
export const SUMMARY = "📋";

/** How many tasks a combined notification lists by name. */
export const MAX_LISTED = 3;

export function urgencyDot(due: Date, now: Date): string {
  const left = due.getTime() - now.getTime();
  if (left < 0) return URGENCY.overdue;
  if (left <= 5 * MINUTE) return URGENCY.now;
  if (left <= HOUR) return URGENCY.soon;
  return URGENCY.later;
}

/** Reminders start this long before a task is due, unless its category starts them later. */
export const DEFAULT_REMINDER_HOURS = 24;

/** Whether a task's category (its `reminder_hours`) wants nothing about the task yet. */
export function isTooEarly(due: Date, now: Date, reminderHours = DEFAULT_REMINDER_HOURS): boolean {
  return reminderHours < DEFAULT_REMINDER_HOURS && due.getTime() - now.getTime() > reminderHours * HOUR;
}

/** A task's name; a notification is not the place for an empty title. */
export function taskName(title: string): string {
  return title.trim() || "Untitled";
}

/** A duration, rounded up to the minute: `45 min`, `6 h`, `1 h 30 min`, `1 d`, `1 d 3 h`, `12 d`. */
export function formatCountdown(ms: number): string {
  const minutes = Math.ceil(Math.max(ms, 0) / MINUTE);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
  }
  const days = Math.floor(hours / 24);
  const restHours = hours % 24;
  // From two days on, whole days are close enough.
  return days >= 2 || restHours === 0 ? `${days} d` : `${days} d ${restHours} h`;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The clock time with as much of the date as it needs, in the user's timezone: `today 14:30`,
 * `tomorrow 10:00`, `yesterday 09:00`, `Thu 18:00` (within a week), `19 Dec 18:00`.
 */
export function formatClock(date: Date, now: Date, timeZone: string): string {
  const d = toZonedWallTime(date, timeZone);
  const today = toZonedWallTime(now, timeZone);
  const time = `${pad(d.hour)}:${pad(d.minute)}`;
  const days = Math.round((Date.UTC(d.year, d.month - 1, d.day) - Date.UTC(today.year, today.month - 1, today.day)) / DAY);
  if (days === 0) return `today ${time}`;
  if (days === 1) return `tomorrow ${time}`;
  if (days === -1) return `yesterday ${time}`;
  if (days > 1 && days < 7) return `${WEEKDAYS[new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay()]} ${time}`;
  return `${d.day} ${MONTHS[d.month - 1]} ${time}`;
}

/** Joins the parts of a line that are there: `Due in 6 h · today 14:30 · Errands`. */
export function joinParts(...parts: (string | null | undefined | false)[]): string {
  return parts.filter(Boolean).join(" · ");
}

/** A body's "when": `Due in 6 h · today 14:30`, or `Overdue by 2 h · was due today 09:00`. */
export function dueLine(due: Date, now: Date, timeZone: string): string {
  const left = due.getTime() - now.getTime();
  return left < 0
    ? joinParts(`Overdue by ${formatCountdown(-left)}`, `was due ${formatClock(due, now, timeZone)}`)
    : joinParts(`Due in ${formatCountdown(left)}`, formatClock(due, now, timeZone));
}

/**
 * One task in a list: `🟠 Pay rent · in 45 min`. Overdue tasks say by how much; the countdown is
 * used within a day, the clock beyond.
 */
export function listLine(title: string, due: Date, now: Date, timeZone: string): string {
  const left = due.getTime() - now.getTime();
  const when = left < 0 ? `overdue ${formatCountdown(-left)}`
    : left < DAY ? `in ${formatCountdown(left)}`
    : formatClock(due, now, timeZone);
  return `${urgencyDot(due, now)} ${joinParts(taskName(title), when)}`;
}

/** At most MAX_LISTED lines, then `… and 2 more`. */
export function listBody(lines: string[]): string {
  const shown = lines.slice(0, MAX_LISTED);
  if (lines.length > MAX_LISTED) shown.push(`… and ${lines.length - MAX_LISTED} more`);
  return shown.join("\n");
}

/** `1 task`, `3 tasks`. */
export function countTasks(n: number): string {
  return `${n} ${n === 1 ? "task" : "tasks"}`;
}
