import { describe, expect, it } from "vitest";
import { dueLine, formatClock, formatCountdown, listBody, listLine, urgencyDot } from "./notificationText.ts";

const WARSAW = "Europe/Warsaw"; // UTC+1 in December
const now = new Date("2026-12-10T12:00:00Z"); // Thursday, 13:00 in Warsaw
const MIN = 60_000;
const HOUR = 60 * MIN;
const inMs = (ms: number) => new Date(now.getTime() + ms);

describe("formatCountdown", () => {
  it("rounds up to the minute and grows into hours and days", () => {
    expect(formatCountdown(10_000)).toBe("1 min");
    expect(formatCountdown(45 * MIN)).toBe("45 min");
    expect(formatCountdown(6 * HOUR - 20_000)).toBe("6 h");
    expect(formatCountdown(90 * MIN)).toBe("1 h 30 min");
    expect(formatCountdown(24 * HOUR)).toBe("1 d");
    expect(formatCountdown(27 * HOUR)).toBe("1 d 3 h");
    expect(formatCountdown(50 * HOUR)).toBe("2 d");
    expect(formatCountdown(12 * 24 * HOUR)).toBe("12 d");
  });
});

describe("formatClock", () => {
  it("adds as much of the date as needed, in the user's timezone", () => {
    expect(formatClock(new Date("2026-12-10T17:30:00Z"), now, WARSAW)).toBe("today 18:30");
    // 23:30 UTC is already Friday in Warsaw
    expect(formatClock(new Date("2026-12-10T23:30:00Z"), now, WARSAW)).toBe("tomorrow 00:30");
    expect(formatClock(new Date("2026-12-09T08:00:00Z"), now, WARSAW)).toBe("yesterday 09:00");
    expect(formatClock(new Date("2026-12-13T10:00:00Z"), now, WARSAW)).toBe("Sun 11:00");
    expect(formatClock(new Date("2026-12-19T17:00:00Z"), now, WARSAW)).toBe("19 Dec 18:00");
  });
});

describe("urgencyDot", () => {
  it("goes yellow, orange, red, then black once overdue", () => {
    expect(urgencyDot(inMs(2 * HOUR), now)).toBe("🟡");
    expect(urgencyDot(inMs(45 * MIN), now)).toBe("🟠");
    expect(urgencyDot(inMs(3 * MIN), now)).toBe("🔴");
    expect(urgencyDot(inMs(-MIN), now)).toBe("⚫");
  });
});

describe("dueLine", () => {
  it("says how long is left, then when", () => {
    expect(dueLine(inMs(6 * HOUR), now, WARSAW)).toBe("Due in 6 h · today 19:00");
  });

  it("says by how much a task is overdue", () => {
    expect(dueLine(inMs(-2 * HOUR), now, WARSAW)).toBe("Overdue by 2 h · was due today 11:00");
  });
});

describe("listLine and listBody", () => {
  it("counts down within a day and shows the clock beyond", () => {
    expect(listLine("Pay rent", inMs(45 * MIN), now, WARSAW)).toBe("🟠 Pay rent · in 45 min");
    expect(listLine("Dentist", new Date("2026-12-12T09:00:00Z"), now, WARSAW)).toBe("🟡 Dentist · Sat 10:00");
    expect(listLine("Report", inMs(-2 * HOUR), now, WARSAW)).toBe("⚫ Report · overdue 2 h");
    expect(listLine("  ", inMs(2 * HOUR), now, WARSAW)).toBe("🟡 Untitled · in 2 h");
  });

  it("lists three and counts the rest", () => {
    expect(listBody(["a", "b", "c", "d", "e"]).split("\n")).toEqual(["a", "b", "c", "… and 2 more"]);
    expect(listBody(["a", "b"])).toBe("a\nb");
  });
});
