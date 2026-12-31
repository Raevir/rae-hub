import { describe, expect, it } from "vitest";
import { arranged, fitted, moved, packed, placeAt, putAt } from "./order";

describe("arranged", () => {
  it("is their own order before any is kept", () => expect(arranged(["a", "b", "c"], [])).toEqual(["a", "b", "c"]));
  it("puts a new one after the one before it", () => {
    expect(arranged(["a", "b", "c"], ["c", "a"])).toEqual(["c", "a", "b"]);
    expect(arranged(["n", "a", "b"], ["b", "a"])).toEqual(["n", "b", "a"]);
  });
  it("keeps the place of one that isn't there now", () => expect(arranged(["a", "c"], ["c", "b", "a"])).toEqual(["c", "b", "a"]));
});

describe("moved", () => {
  it("takes the other's place, either way", () => {
    expect(moved(["a", "b", "c", "d"], "a", "c")).toEqual(["b", "c", "a", "d"]);
    expect(moved(["a", "b", "c", "d"], "d", "b")).toEqual(["a", "d", "b", "c"]);
  });
  it("passes one next to it with one that isn't there between them", () => expect(moved(["a", "gone", "b"], "a", "b").filter(id => id !== "gone")).toEqual(["b", "a"]));
  it("stays without a place to go to", () => {
    expect(moved(["a", "b"], "a", "a")).toEqual(["a", "b"]);
    expect(moved(["a", "b"], "a", "x")).toEqual(["a", "b"]);
  });
});

describe("fitted", () => {
  it("is the width where there's room for it", () => expect(fitted("third", 1152)).toBe("third"));
  it("is the nearest one where there isn't", () => {
    expect(fitted("third", 800)).toBe("half");
    expect(fitted("half", 361)).toBe("full");
  });
});

describe("packed", () => {
  it("fills a row before the next one", () => {
    expect(packed([6, 3, 3, 2, 2, 2])).toEqual([{ row: 0, column: 0 }, { row: 1, column: 0 }, { row: 1, column: 3 }, { row: 2, column: 0 }, { row: 2, column: 2 }, { row: 2, column: 4 }]);
  });
  it("leaves the rest of a row empty when the next doesn't fit", () => expect(packed([3, 6, 2])).toEqual([{ row: 0, column: 0 }, { row: 1, column: 0 }, { row: 2, column: 0 }]));
});

describe("placeAt", () => {
  const size = { column: 100, row: 100 };
  const at = (others: number[], span: number, x: number, y: number) => placeAt(others, span, { x, y }, size);
  it("takes the half of a row the point is in", () => {
    expect(at([3, 3, 6], 3, 100, 50)).toBe(0);
    expect(at([3, 3, 6], 3, 500, 50)).toBe(1);
  });
  it("puts a full one between rows, not in the middle of one", () => {
    expect(at([3, 3, 3, 3], 6, 100, 150)).toBe(2);
    expect(at([2, 2, 2, 2], 6, 500, 150)).toBe(3);
  });
  it("fills what a row has left", () => expect(at([3, 6], 3, 450, 50)).toBe(1));
  it("goes in the row it's over, wherever along a full one", () => expect(at([6, 3, 3], 2, 550, 50)).toBe(0));
  it("goes to the end from below all of them", () => expect(at([6, 3], 2, 500, 900)).toBe(2));
  it("stays when it's asked again once the card is there", () => {
    // The place is the same whatever it was before: nothing about that goes in.
    for (let x = 5; x < 600; x += 45) for (let y = 5; y < 500; y += 45) {
      const others = [6, 3, 3, 2, 2, 2, 3], index = at(others, 2, x, y), { row, column } = packed([...others.slice(0, index), 2, ...others.slice(index)])[index];
      expect(at(others, 2, (column + 1) * 100, row * 100 + 50)).toBe(index);
    }
  });
});

describe("putAt", () => {
  it("goes before the one that's there, or after the last", () => {
    expect(putAt(["a", "b", "c"], "c", ["a", "b"], 0)).toEqual(["c", "a", "b"]);
    expect(putAt(["a", "b", "c"], "a", ["b", "c"], 2)).toEqual(["b", "c", "a"]);
  });
  it("keeps one that isn't there now where it was", () => expect(putAt(["a", "gone", "b", "c"], "c", ["a", "b"], 1)).toEqual(["a", "gone", "c", "b"]));
});
