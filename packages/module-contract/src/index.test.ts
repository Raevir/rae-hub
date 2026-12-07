import { describe, expect, it } from "vitest";
import { CONTRACT_VERSION, defineManifest, isCompatible } from "./index";

describe("defineManifest", () => {
  it("accepts a URL-safe id", () => {
    expect(defineManifest({ id: "fgo-tracker", name: "FGO", contractVersion: 1 }).id).toBe("fgo-tracker");
  });

  it("rejects ids that wouldn't work in the module's address", () => {
    expect(() => defineManifest({ id: "My Calendar", name: "x", contractVersion: 1 })).toThrow();
    expect(() => defineManifest({ id: "cal/endar", name: "x", contractVersion: 1 })).toThrow();
  });
});

describe("isCompatible", () => {
  const made = (contractVersion: number) => ({ id: "x", name: "X", contractVersion });

  it("accepts modules made for this major version only", () => {
    expect(isCompatible(made(CONTRACT_VERSION))).toBe(true);
    expect(isCompatible(made(CONTRACT_VERSION + 1))).toBe(false);
  });
});
