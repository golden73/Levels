import { describe, expect, it } from "vitest";
import { UNLOCKS, isUnlocked } from "./unlocks";

describe("isUnlocked", () => {
  it("returns false when level is below unlock threshold", () => {
    expect(isUnlocked("todayStreakBadge", 2)).toBe(false);
    expect(isUnlocked("sageChat", 19)).toBe(false);
  });

  it("returns true when level meets the unlock threshold", () => {
    expect(isUnlocked("todayStreakBadge", UNLOCKS.todayStreakBadge)).toBe(true);
    expect(isUnlocked("statsEssence", 30)).toBe(true);
  });

  it("returns true when level is above the unlock threshold", () => {
    expect(isUnlocked("statsHistory", 99)).toBe(true);
  });
});
