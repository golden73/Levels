import { describe, expect, it } from "vitest";
import { dailyStatusFromRow, isDailyStatus } from "./daily";
import {
  calculateDailyReward,
  calculateQuestExp,
  scaleQuestValues,
} from "./rewards";

const fullQuest = {
  pushups: 100,
  situps: 100,
  squats: 100,
  steps: 10000,
};

describe("calculateQuestExp", () => {
  it("matches the Supabase formula for a full default day", () => {
    expect(calculateQuestExp(fullQuest)).toBe(18.25);
  });
});

describe("calculateDailyReward", () => {
  it("awards a flat 8 gold for a full daily submission", () => {
    expect(calculateDailyReward(fullQuest)).toEqual({
      exp: 18.25,
      gold: 8,
    });
  });

  it("awards no gold unless every quest has a value", () => {
    expect(calculateDailyReward({ ...fullQuest, steps: 0 })).toEqual({
      exp: 12,
      gold: 0,
    });
  });

  it("keeps 30% of EXP and gold for Instant Dungeon Clear", () => {
    const reward = calculateDailyReward(fullQuest, { instant: true });
    expect(reward.gold).toBe(2);
    expect(reward.exp).toBeCloseTo(5.475);
  });

  it("halves Saturday targets and gold", () => {
    const reward = calculateDailyReward(fullQuest, { dateKey: "2026-12-12" });
    expect(reward.gold).toBe(4);
    expect(reward.exp).toBeCloseTo(9.125);
  });

  it("awards nothing on Sunday", () => {
    expect(calculateDailyReward(fullQuest, { dateKey: "2026-12-13" })).toEqual({
      exp: 0,
      gold: 0,
    });
  });
});

describe("scaleQuestValues", () => {
  it("scales a full day to 30%", () => {
    expect(scaleQuestValues(fullQuest, 0.3)).toEqual({
      pushups: 30,
      situps: 30,
      squats: 30,
      steps: 3000,
    });
  });
});

describe("dailyStatusFromRow", () => {
  it("returns none when today has no row", () => {
    expect(dailyStatusFromRow(null)).toBe("none");
  });

  it("returns skipped for an all-zero row", () => {
    expect(
      dailyStatusFromRow({
        pushups: 0,
        situps: 0,
        squats: 0,
        steps: 0,
      }),
    ).toBe("skipped");
  });

  it("returns completed when the row has any progress", () => {
    expect(
      dailyStatusFromRow({
        pushups: 100,
        situps: 100,
        squats: 100,
        steps: 10000,
      }),
    ).toBe("completed");
  });

  it("accepts the local pending status used by the offline queue", () => {
    expect(isDailyStatus("pending")).toBe(true);
    expect(isDailyStatus("unknown")).toBe(false);
  });
});
