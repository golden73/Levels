import { describe, expect, it } from "vitest";
import { willStatForCompletedDays } from "./consistency";

describe("willpower growth", () => {
  it("starts at 1 with no completed days", () => {
    expect(willStatForCompletedDays(0)).toBe(1);
  });

  it("adds a point every 5 completed days", () => {
    expect(willStatForCompletedDays(4)).toBe(1);
    expect(willStatForCompletedDays(5)).toBe(2);
    expect(willStatForCompletedDays(9)).toBe(2);
    expect(willStatForCompletedDays(10)).toBe(3);
  });

  it("ignores negative and invalid values", () => {
    expect(willStatForCompletedDays(-3)).toBe(1);
    expect(willStatForCompletedDays(Number.NaN)).toBe(1);
  });
});
