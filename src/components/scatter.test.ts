import { describe, expect, it } from "vitest";
import { scatter } from "./scatter";

const luck = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

describe("things scattered over a page", () => {
  it("are all on it and never cover each other, on a phone and a desktop", () => {
    for (let seed = 1; seed <= 300; seed++) for (const [count, width, size] of [[3, 361, 96], [3, 1150, 144], [5, 1150, 144], [1, 361, 96]]) {
      const lefts = scatter(count, luck(seed)).map(({ x, before }) => x * width - before * size).sort((a, b) => a - b);
      expect(lefts[0]).toBeGreaterThanOrEqual(0);
      expect(lefts.at(-1)! + size).toBeLessThanOrEqual(width);
      for (let i = 1; i < count; i++) expect(lefts[i] - lefts[i - 1]).toBeGreaterThanOrEqual(size);
    }
  });

  it("are at different heights", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const heights = scatter(3, luck(seed)).map(({ y }) => Math.floor(y * 3)).sort();
      expect(heights).toEqual([0, 1, 2]);
    }
  });
});
