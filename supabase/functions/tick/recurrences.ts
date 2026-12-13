// Works out which recurring tasks need their next occurrence, like `process_recurring_tasks` in
// the desktop app. The rules apply in each user's own timezone.
import { latestStartedOccurrence, parseRecurrence } from "../_shared/recurrenceRules.ts";
import { fromZonedWallTime, isKnownTimeZone, toZonedWallTime } from "../_shared/timezone.ts";

export interface RecurringTaskRow {
  id: number;
  user_id: string;
  title: string;
  /** Exactly as the database returned it: it is passed back to detect concurrent changes. */
  created_at: string;
  due_datetime: string | null;
  recurrence_type: string | null;
  recurrence_value: number | null;
  genre: { name: string } | null;
  category: { reminder_hours: number } | null;
}

export interface SuccessorPlan {
  taskId: number;
  userId: string;
  title: string;
  genreName: string | null;
  /** When its category starts notifying, in hours before it is due. */
  reminderHours?: number;
  timeZone: string;
  expectedCreatedAt: string;
  /** ISO UTC start and due time of the new occurrence. */
  createdAt: string;
  dueDatetime: string | null;
}

export function timeZoneOf(userId: string, timeZones: Map<string, string>): string {
  const timeZone = timeZones.get(userId);
  return timeZone && isKnownTimeZone(timeZone) ? timeZone : "UTC";
}

/** The new occurrences to create now: for each task, the latest period that has started. */
export function planSuccessors(
  tasks: RecurringTaskRow[],
  timeZones: Map<string, string>,
  now: Date,
): SuccessorPlan[] {
  const plans: SuccessorPlan[] = [];
  for (const task of tasks) {
    const rule = parseRecurrence(task.recurrence_type, task.recurrence_value);
    if (!rule) continue;

    const timeZone = timeZoneOf(task.user_id, timeZones);
    const current = {
      start: toZonedWallTime(new Date(task.created_at), timeZone),
      due: task.due_datetime ? toZonedWallTime(new Date(task.due_datetime), timeZone) : null,
    };
    const next = latestStartedOccurrence(rule, current, toZonedWallTime(now, timeZone));
    if (!next) continue;

    plans.push({
      taskId: task.id,
      userId: task.user_id,
      title: task.title,
      genreName: task.genre?.name ?? null,
      reminderHours: task.category?.reminder_hours,
      timeZone,
      expectedCreatedAt: task.created_at,
      createdAt: fromZonedWallTime(next.start, timeZone).toISOString(),
      dueDatetime: next.due ? fromZonedWallTime(next.due, timeZone).toISOString() : null,
    });
  }
  return plans;
}
