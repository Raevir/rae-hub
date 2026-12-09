import { describe, expect, it } from "vitest";
import { fromZonedWallTime, isKnownTimeZone, toZonedWallTime } from "./timezone";

const wall = (year: number, month: number, day: number, hour: number, minute = 0) =>
  ({ year, month, day, hour, minute, second: 0 });

const WARSAW = "Europe/Warsaw";

describe("toZonedWallTime", () => {
  it("applies winter and summer offsets", () => {
    expect(toZonedWallTime(new Date("2026-01-15T09:00:00Z"), WARSAW)).toEqual(wall(2026, 1, 15, 10));
    expect(toZonedWallTime(new Date("2026-07-15T09:00:00Z"), WARSAW)).toEqual(wall(2026, 7, 15, 11));
  });

  it("shows midnight as hour 0", () => {
    expect(toZonedWallTime(new Date("2026-01-14T23:00:00Z"), WARSAW)).toEqual(wall(2026, 1, 15, 0));
  });
});

describe("fromZonedWallTime", () => {
  it("is the inverse in normal times", () => {
    expect(fromZonedWallTime(wall(2026, 1, 15, 10), WARSAW).toISOString()).toBe("2026-01-15T09:00:00.000Z");
    expect(fromZonedWallTime(wall(2026, 7, 15, 11), WARSAW).toISOString()).toBe("2026-07-15T09:00:00.000Z");
    expect(fromZonedWallTime(wall(2026, 3, 10, 18), "America/New_York").toISOString()).toBe("2026-03-10T22:00:00.000Z");
  });

  it("moves a skipped time (spring forward) an hour later", () => {
    // 2026-03-29: Warsaw goes from 02:00 straight to 03:00
    expect(fromZonedWallTime(wall(2026, 3, 29, 2, 30), WARSAW).toISOString()).toBe("2026-03-29T01:30:00.000Z");
  });

  it("picks the earlier of a repeated time (fall back)", () => {
    // 2026-10-25: Warsaw goes from 03:00 back to 02:00, so 02:30 happens twice
    expect(fromZonedWallTime(wall(2026, 10, 25, 2, 30), WARSAW).toISOString()).toBe("2026-10-25T00:30:00.000Z");
  });

  it("works in UTC", () => {
    expect(fromZonedWallTime(wall(2026, 3, 29, 2, 30), "UTC").toISOString()).toBe("2026-03-29T02:30:00.000Z");
  });
});

describe("isKnownTimeZone", () => {
  it("accepts IANA names only", () => {
    expect(isKnownTimeZone(WARSAW)).toBe(true);
    expect(isKnownTimeZone("UTC")).toBe(true);
    expect(isKnownTimeZone("Mars/Base")).toBe(false);
  });
});
