import { describe, expect, it } from "vitest";
import { pixelsAt, pixelSteps } from "./size";

describe("the pet's size", () => {
  it("goes from 50% to 200% on every screen, 10% at a time", () => {
    for (const [width, height, density] of [[393, 852, 3], [852, 393, 3], [768, 1024, 2], [1440, 1080, 1], [1280, 720, 1.25], [2560, 1440, 1], [2560, 1440, 1.5], [2560, 1440, 2]]) {
      const { usual, steps } = pixelSteps({ width, height }, density);
      expect(Number.isInteger(usual)).toBe(true);
      expect(steps.map(pixels => Math.round((pixels / usual) * 1000))).toEqual(Array.from({ length: 16 }, (_, i) => 500 + i * 100));
      for (const pixels of steps) {
        expect(pixelsAt(pixels / usual, { usual, steps })).toBe(pixels);
      }
    }
  });

  it("keeps a scale from another screen, or one it can't read, in range", () => {
    const range = pixelSteps({ width: 1440, height: 1080 }, 1);
    expect(pixelsAt(0.01, range)).toBe(range.steps[0]);
    expect(pixelsAt(9, range)).toBe(range.steps.at(-1));
    expect(pixelsAt(NaN, range)).toBe(range.usual);
  });
});
