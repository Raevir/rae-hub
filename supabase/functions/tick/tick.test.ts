import { describe, expect, it } from "vitest";
import { planSuccessors, RecurringTaskRow } from "./recurrences.ts";
import { reminderMessages, ReminderRow, successorMessage } from "./messages.ts";

const WARSAW = "Europe/Warsaw";
const USER = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

const recurring = (overrides: Partial<RecurringTaskRow> = {}): RecurringTaskRow => ({
  id: 1,
  user_id: USER,
  title: "Weekly boss",
  // 2026-12-01 18:00 and 2026-12-03 22:00 in Warsaw (UTC+1)
  created_at: "2026-12-01T17:00:00.123456+00:00",
  due_datetime: "2026-12-03T21:00:00+00:00",
  recurrence_type: "days",
  recurrence_value: 7,
  genre: { name: "HSR" },
  category: null,
  ...overrides,
});

describe("planSuccessors", () => {
  const zones = new Map([[USER, WARSAW]]);

  it("plans nothing before the next period starts", () => {
    expect(planSuccessors([recurring()], zones, new Date("2026-12-08T16:59:00Z"))).toEqual([]);
  });

  it("plans the next period once it has started, in the user's timezone", () => {
    const [plan] = planSuccessors([recurring()], zones, new Date("2026-12-08T17:00:00Z"));
    expect(plan).toEqual({
      taskId: 1,
      userId: USER,
      title: "Weekly boss",
      genreName: "HSR",
      reminderHours: undefined,
      timeZone: WARSAW,
      expectedCreatedAt: "2026-12-01T17:00:00.123456+00:00",
      createdAt: "2026-12-08T17:00:00.000Z",
      dueDatetime: "2026-12-10T21:00:00.000Z",
    });
  });

  it("keeps the local time across a DST change", () => {
    // Weekly at 18:00 Warsaw time: 17:00 UTC in winter, 16:00 UTC in summer.
    const [plan] = planSuccessors(
      [recurring({ created_at: "2026-03-25T17:00:00+00:00", due_datetime: null })],
      zones,
      new Date("2026-04-02T00:00:00Z"),
    );
    expect(plan.createdAt).toBe("2026-04-01T16:00:00.000Z");
    expect(plan.dueDatetime).toBeNull();
  });

  it("falls back to UTC without a usable timezone", () => {
    const [plan] = planSuccessors([recurring()], new Map(), new Date("2026-12-08T17:00:00Z"));
    expect(plan.timeZone).toBe("UTC");
    expect(plan.createdAt).toBe("2026-12-08T17:00:00.000Z");
  });

  it("skips tasks with an invalid recurrence", () => {
    expect(planSuccessors([recurring({ recurrence_value: 0 })], zones, new Date("2027-01-01T00:00:00Z"))).toEqual([]);
  });
});

describe("successorMessage", () => {
  it("names the task, the local due time and the genre", () => {
    const now = new Date("2026-12-08T17:00:00Z"); // Tuesday, 18:00 in Warsaw
    const [plan] = planSuccessors([recurring()], new Map([[USER, WARSAW]]), now);
    expect(successorMessage(plan, 42, now)).toMatchObject({
      title: "🔁 Weekly boss",
      body: "New occurrence · due Thu 22:00 · HSR",
      tag: "task-created-42",
    });
  });

  it("leaves out what the task doesn't have", () => {
    const now = new Date("2026-12-08T17:00:00Z");
    const [plan] = planSuccessors([recurring({ genre: null, due_datetime: null, title: " " })], new Map([[USER, WARSAW]]), now);
    expect(successorMessage(plan, 42, now)).toMatchObject({ title: "🔁 Untitled", body: "New occurrence" });
  });
});

describe("successorMessage for a category that notifies late", () => {
  const start = new Date("2026-12-08T17:00:00Z");
  const message = (due: string | null) => {
    const task = recurring({ category: { reminder_hours: 6 }, recurrence_value: 1, created_at: "2026-12-07T17:00:00Z", due_datetime: due });
    const [plan] = planSuccessors([task], new Map([[USER, WARSAW]]), start);
    return successorMessage(plan, 42, start);
  };

  it("says nothing while the task is due later than that", () => {
    expect(message("2026-12-08T16:59:00Z")).toBeNull();
  });

  it("still tells of one due within it, or without a due time", () => {
    expect(message("2026-12-07T22:00:00Z")).not.toBeNull();
    expect(message(null)).not.toBeNull();
  });
});

describe("reminderMessages", () => {
  const now = new Date("2026-12-10T12:00:00Z"); // 13:00 in Warsaw
  const row = (overrides: Partial<ReminderRow>): ReminderRow => ({
    task_id: 1,
    user_id: USER,
    title: "Daily",
    genre_name: "GI",
    due_datetime: "2026-12-10T18:00:00+00:00",
    threshold_hours: 6,
    timezone: WARSAW,
    ...overrides,
  });

  it("sends one task as its own reminder", () => {
    expect(reminderMessages([row({})], now)).toEqual([{
      userId: USER,
      title: "🟡 Daily",
      body: "Due in 6 h · today 19:00 · GI",
      tag: "reminder-1",
      topic: "reminder-1",
      url: "/m/calendar", // the calendar, not the hub's start screen
      ttlSeconds: 6 * 3600,
    }]);
  });

  it("sends two tasks due together as two reminders", () => {
    const messages = reminderMessages([row({}), row({ task_id: 2, title: "Weekly", genre_name: null })], now);
    expect(messages.map(m => [m.title, m.body, m.tag])).toEqual([
      ["🟡 Daily", "Due in 6 h · today 19:00 · GI", "reminder-1"],
      ["🟡 Weekly", "Due in 6 h · today 19:00", "reminder-2"],
    ]);
  });

  it("combines three or more into one list of at most three, soonest first", () => {
    // Due 13:00-16:00 UTC (14:00-17:00 in Warsaw), given out of order.
    const rows = [3, 1, 4, 2].map(i => row({
      task_id: i,
      title: `Task ${i}`,
      genre_name: null,
      due_datetime: `2026-12-10T${12 + i}:00:00+00:00`,
    }));
    const [message, ...rest] = reminderMessages(rows, now);
    expect(rest).toEqual([]);
    expect(message.title).toBe("🟠 4 tasks due soon");
    expect(message.body.split("\n")).toEqual([
      "🟠 Task 1 · in 1 h",
      "🟡 Task 2 · in 2 h",
      "🟡 Task 3 · in 3 h",
      "… and 1 more",
    ]);
    expect(message.tag).toBe("reminders");
    expect(message.topic).toBeUndefined();
    expect(message.ttlSeconds).toBe(3600);
  });

  it("names an untitled task", () => {
    const [message] = reminderMessages([row({ title: "  ", genre_name: null })], now);
    expect(message.title).toBe("🟡 Untitled");
  });

  it("colours a reminder by how soon the task is due", () => {
    const [message] = reminderMessages([row({ due_datetime: "2026-12-10T12:45:00+00:00" })], now);
    expect(message.title).toBe("🟠 Daily");
    expect(message.body).toBe("Due in 45 min · today 13:45 · GI");
  });

  it("sends each user their own reminder, in their timezone", () => {
    const other = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
    const messages = reminderMessages([row({}), row({ task_id: 2, user_id: other, timezone: "UTC" })], now);
    expect(messages.map(m => [m.userId, m.body])).toEqual([
      [USER, "Due in 6 h · today 19:00 · GI"],
      [other, "Due in 6 h · today 18:00 · GI"],
    ]);
  });
});
