// Notification texts of the server job. The wording is shared with the desktop app's start-up
// summary (../_shared/notificationText.ts); times are shown in the user's timezone.
import {
  countTasks,
  dueLine,
  formatClock,
  isTooEarly,
  joinParts,
  listBody,
  listLine,
  NEW_OCCURRENCE,
  taskName,
  urgencyDot,
} from "../_shared/notificationText.ts";
import { SuccessorPlan } from "./recurrences.ts";

/** Where tapping a task's notification goes: the calendar in the hub (its tasks view). */
export const CALENDAR_URL = "/m/calendar";

/** One notification for all of a user's devices. */
export interface PushMessage {
  userId: string;
  title: string;
  body: string;
  /** Notifications with the same tag replace each other on the device. */
  tag: string;
  /** Page to open when the notification is tapped. */
  url: string;
  /** Drop the message if it can't be delivered within this time (e.g. the device is offline). */
  ttlSeconds: number;
  /** An undelivered message with the same topic is replaced by this one. */
  topic?: string;
}

export interface ReminderRow {
  task_id: number;
  user_id: string;
  title: string;
  genre_name: string | null;
  due_datetime: string;
  threshold_hours: number;
  timezone: string;
}

/** From this many tasks due at once, they come as one list instead of one notification each. */
const COMBINE_FROM = 3;

/**
 * "🔁 Weekly raid" / "New occurrence · due Thu 18:00 · RPG", when the server creates the next
 * occurrence of a recurring task. Null if its category doesn't want to hear of it this early.
 */
export function successorMessage(plan: SuccessorPlan, newTaskId: number, now: Date): PushMessage | null {
  if (plan.dueDatetime && isTooEarly(new Date(plan.dueDatetime), now, plan.reminderHours)) return null;
  return {
    userId: plan.userId,
    title: `${NEW_OCCURRENCE} ${taskName(plan.title)}`,
    body: joinParts(
      "New occurrence",
      plan.dueDatetime && `due ${formatClock(new Date(plan.dueDatetime), now, plan.timeZone)}`,
      plan.genreName,
    ),
    tag: `task-created-${newTaskId}`,
    url: CALENDAR_URL,
    ttlSeconds: 60 * 60,
  };
}

/** Seconds until `due`: a reminder is pointless after that. */
const secondsUntil = (due: Date, now: Date) => Math.max(60, Math.floor((due.getTime() - now.getTime()) / 1000));

/**
 * Due-soon reminders for each user: one per task ("🟡 Pay rent" / "Due in 6 h · today 14:30 ·
 * Errands"), or, from COMBINE_FROM tasks at once, one list ("🟠 3 tasks due soon").
 */
export function reminderMessages(rows: ReminderRow[], now: Date): PushMessage[] {
  const byUser = new Map<string, ReminderRow[]>();
  for (const row of rows) byUser.set(row.user_id, [...(byUser.get(row.user_id) ?? []), row]);

  const messages: PushMessage[] = [];
  for (const [userId, tasks] of byUser) {
    tasks.sort((a, b) => a.due_datetime.localeCompare(b.due_datetime));
    const timeZone = tasks[0].timezone;

    if (tasks.length < COMBINE_FROM) {
      for (const task of tasks) {
        const due = new Date(task.due_datetime);
        messages.push({
          userId,
          title: `${urgencyDot(due, now)} ${taskName(task.title)}`,
          body: joinParts(dueLine(due, now, timeZone), task.genre_name),
          tag: `reminder-${task.task_id}`,
          topic: `reminder-${task.task_id}`,
          url: CALENDAR_URL,
          ttlSeconds: secondsUntil(due, now),
        });
      }
      continue;
    }

    // The soonest task sets the list's colour and how long it stays worth delivering.
    const first = new Date(tasks[0].due_datetime);
    messages.push({
      userId,
      title: `${urgencyDot(first, now)} ${countTasks(tasks.length)} due soon`,
      body: listBody(tasks.map(t => listLine(t.title, new Date(t.due_datetime), now, timeZone))),
      tag: "reminders",
      url: CALENDAR_URL,
      ttlSeconds: secondsUntil(first, now),
    });
  }
  return messages;
}
