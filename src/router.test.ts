import { describe, expect, it } from "vitest";
import { parseModulePath } from "./router";

describe("parseModulePath", () => {
  it("finds the module and the rest of its path", () => {
    expect(parseModulePath("/m/calendar")).toEqual({ id: "calendar", rest: "/" });
    expect(parseModulePath("/m/calendar/task/42")).toEqual({ id: "calendar", rest: "/task/42" });
  });

  it("is null for the start screen and other paths", () => {
    expect(parseModulePath("/")).toBeNull();
    expect(parseModulePath("/m/")).toBeNull();
    expect(parseModulePath("/settings")).toBeNull();
  });
});
