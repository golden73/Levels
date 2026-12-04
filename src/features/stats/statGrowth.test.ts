import { describe, expect, it } from "vitest";
import {
  isBossStatLevel,
  statValuesForLevel,
  statValueForLevel,
} from "./statGrowth";

describe("stat growth", () => {
  it("starts at the base values at level 0", () => {
    expect(statValuesForLevel(0)).toEqual({ STR: 2, END: 2 });
  });

  it("adds +1 STR/END on a normal level", () => {
    expect(statValuesForLevel(1)).toEqual({ STR: 3, END: 3 });
    expect(statValuesForLevel(2)).toEqual({ STR: 4, END: 4 });
  });

  it("treats every 10th level as a boss level", () => {
    expect(isBossStatLevel(1)).toBe(false);
    expect(isBossStatLevel(9)).toBe(false);
    expect(isBossStatLevel(10)).toBe(true);
    expect(isBossStatLevel(20)).toBe(true);
    expect(isBossStatLevel(25)).toBe(false);
  });

  it("gives double gain on boss levels", () => {
    expect(statValueForLevel("STR", 9)).toBe(11);
    expect(statValueForLevel("STR", 10)).toBe(13);
    expect(statValueForLevel("END", 10)).toBe(13);
  });

  it("never gives more than 8 points on a boss level", () => {
    const before = statValuesForLevel(9);
    const after = statValuesForLevel(10);
    const totalGain = (Object.keys(after) as (keyof typeof after)[]).reduce(
      (sum, key) => sum + after[key] - before[key],
      0,
    );
    expect(totalGain).toBe(4);
    expect(totalGain).toBeLessThanOrEqual(8);
  });

  it("does not change level 0 for negative or invalid levels", () => {
    expect(statValuesForLevel(-5)).toEqual(statValuesForLevel(0));
    expect(statValuesForLevel(Number.NaN)).toEqual(statValuesForLevel(0));
  });
});
