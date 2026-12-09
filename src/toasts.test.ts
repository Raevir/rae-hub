import { describe, expect, it } from "vitest";
import { MAX_TOASTS, planToast, toastDuration, toastOptions, type Toast } from "./toasts";

const made = (id: number, message: string, leaving = false): Toast =>
  ({ id, message, type: "info", persistent: false, leaving });

describe("toastOptions", () => {
  it("takes a type alone, options, or nothing", () => {
    expect(toastOptions("error")).toMatchObject({ type: "error", persistent: false });
    expect(toastOptions({ persistent: true })).toMatchObject({ type: "info", persistent: true });
    expect(toastOptions()).toMatchObject({ type: "info", persistent: false });
  });
});

describe("toastDuration", () => {
  it("is longer for errors than for successes", () => {
    expect(toastDuration({ type: "error", persistent: false })!).toBeGreaterThan(toastDuration({ type: "success", persistent: false })!);
  });

  it("leaves time to reach an action", () => {
    const action = { label: "Undo", onClick: () => {} };
    expect(toastDuration({ type: "success", action, persistent: false })).toBe(5000);
  });

  it("is null for a persistent toast", () => {
    expect(toastDuration({ type: "info", persistent: true })).toBeNull();
  });
});

describe("planToast", () => {
  it("keeps the one on screen instead of showing a repeat", () => {
    const shown = [made(1, "Offline")];
    expect(planToast(shown, "Offline")).toEqual({ repeatOf: shown[0], closing: [] });
  });

  it("shows a repeat again once the first is leaving", () => {
    expect(planToast([made(1, "Offline", true)], "Offline").repeatOf).toBeUndefined();
  });

  it("closes the oldest to keep at most three", () => {
    const shown = Array.from({ length: MAX_TOASTS }, (_, i) => made(i, `m${i}`));
    expect(planToast(shown, "new").closing).toEqual([shown[0]]);
    expect(planToast(shown.slice(1), "new").closing).toEqual([]);
  });

  it("doesn't count toasts already leaving", () => {
    const shown = [made(0, "a", true), made(1, "b"), made(2, "c")];
    expect(planToast(shown, "d").closing).toEqual([]);
  });
});
