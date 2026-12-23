import { describe, expect, it } from "vitest";
import { outOf10 } from "./format";

describe("outOf10", () => {
  it("rounds to years out of 10", () => {
    expect(outOf10(34, 45)).toBe(8);
    expect(outOf10(22, 45)).toBe(5);
    expect(outOf10(41, 45)).toBe(9);
  });
  it("says 10 only when every year counted, and 0 only when none did", () => {
    expect(outOf10(45, 45)).toBe(10);
    expect(outOf10(44, 45)).toBe(9);
    expect(outOf10(43, 45)).toBe(9);
    expect(outOf10(1, 45)).toBe(1);
    expect(outOf10(0, 45)).toBe(0);
  });
});
