import { describe, expect, it } from "vitest";
import { getHunterFeats, getHunterTitle, getNextHunterTitle } from "./cosmetics";

describe("profile cosmetics", () => {
  it("derives the current title from progress", () => {
    expect(getHunterTitle({ level: 1, completedDays: 0, currentStreak: 0, bestStreak: 0 }).name).toBe(
      "Awakened Hunter",
    );
    expect(getHunterTitle({ level: 10, completedDays: 20, currentStreak: 2, bestStreak: 5 }).name).toBe(
      "Elite Hunter",
    );
  });

  it("returns the next title when one exists", () => {
    expect(getNextHunterTitle({ level: 4, completedDays: 0, currentStreak: 0, bestStreak: 0 })?.name).toBe(
      "Rising Hunter",
    );
    expect(getNextHunterTitle({ level: 30, completedDays: 100, currentStreak: 10, bestStreak: 20 })).toBeNull();
  });

  it("derives feats from level, quests, and streak history", () => {
    const feats = getHunterFeats({ level: 12, completedDays: 31, currentStreak: 0, bestStreak: 7 });
    const byId = new Map(feats.map((feat) => [feat.id, feat]));

    expect(byId.get("first-quest")?.earned).toBe(true);
    expect(byId.get("streak-7")?.earned).toBe(true);
    expect(byId.get("quests-30")?.earned).toBe(true);
    expect(byId.get("level-10")?.earned).toBe(true);
    expect(byId.get("level-25")?.earned).toBe(false);
    expect(byId.get("level-25")?.progressLabel).toBe("Level 12/25");
  });
});
