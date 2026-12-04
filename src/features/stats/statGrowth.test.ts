import { describe, expect, it } from "vitest";
import {
  isBossStatLevel,
  statValuesForLevel,
  statValueForLevel,
} from "./statGrowth";

describe("stat growth", () => {
  it("starts at the base values at level 0", () => {
    expect(statValuesForLevel(0)).toEqual({
      STR: 2,
      END: 2,
      INT: 1,
      DIS: 1,
    });
  });

  it("adds the normal gain on level 1", () => {
    expect(statValuesForLevel(1)).toEqual({
      STR: 5,
      END: 5,
      INT: 3,
      DIS: 3,
    });
  });

  it("adds +3 STR/END and +2 INT/DIS on normal levels", () => {
    expect(statValueForLevel("STR", 2)).toBe(8);
    expect(statValueForLevel("END", 2)).toBe(8);
    expect(statValueForLevel("INT", 2)).toBe(5);
    expect(statValueForLevel("DIS", 2)).toBe(5);
  });

  it("treats every 10th level as a boss level", () => {
    expect(isBossStatLevel(1)).toBe(false);
    expect(isBossStatLevel(10)).toBe(true);
    expect(isBossStatLevel(20)).toBe(true);
    expect(isBossStatLevel(25)).toBe(false);
  });

  it("caps boss levels at 8 total stat points", () => {
    const before = statValuesForLevel(9);
    const after = statValuesForLevel(10);
    const totalGain = (Object.keys(after) as (keyof typeof after)[]).reduce(
      (sum, key) => sum + after[key] - before[key],
      0,
    );
    expect(totalGain).toBe(8);
  });

  it("does not change level 0 for negative or invalid levels", () => {
    expect(statValuesForLevel(-5)).toEqual(statValuesForLevel(0));
    expect(statValuesForLevel(Number.NaN)).toEqual(statValuesForLevel(0));
  });
});
