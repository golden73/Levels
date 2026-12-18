import { describe, expect, it } from "vitest";
import {
  canEditQuestTargets,
  dayQuestTargets,
  dayRewardMultiplier,
  getRestDayMode,
} from "./restDays";
import type { QuestTargets } from "./questTargets";

const targets: QuestTargets = {
  pushups: 100,
  situps: 100,
  squats: 100,
  steps: 10000,
};

describe("fixed weekend rhythm", () => {
  it("marks Saturday as a half day and Sunday as full rest", () => {
    expect(getRestDayMode("2026-12-12")).toBe("half");
    expect(getRestDayMode("2026-12-13")).toBe("rest");
    expect(getRestDayMode("2026-12-14")).toBe("normal");
    expect(getRestDayMode("not-a-date")).toBe("normal");
  });

  it("halves all four Saturday targets, rounding with a minimum of 1", () => {
    expect(dayQuestTargets(targets, "2026-12-12")).toEqual({
      pushups: 50,
      situps: 50,
      squats: 50,
      steps: 5000,
    });
    expect(
      dayQuestTargets(
        { pushups: 1, situps: 3, squats: 5, steps: 9999 },
        "2026-12-12",
      ),
    ).toEqual({ pushups: 1, situps: 2, squats: 3, steps: 5000 });
  });

  it("does not change targets outside Saturday", () => {
    expect(dayQuestTargets(targets, "2026-12-13")).toEqual(targets);
    expect(dayQuestTargets(targets, "2026-12-14")).toEqual(targets);
  });

  it("uses the matching reward multiplier", () => {
    expect(dayRewardMultiplier("2026-12-11")).toBe(1);
    expect(dayRewardMultiplier("2026-12-12")).toBe(0.5);
    expect(dayRewardMultiplier("2026-12-13")).toBe(0);
  });
});

describe("quest target editing gate", () => {
  it("allows first-run setup once on any day (account creation)", () => {
    expect(
      canEditQuestTargets({ dateKey: "2026-12-12", onboardingComplete: false }),
    ).toBe(true);
    expect(
      canEditQuestTargets({ dateKey: "2026-12-13", onboardingComplete: false }),
    ).toBe(true);
    expect(
      canEditQuestTargets({ dateKey: "2026-12-14", onboardingComplete: false }),
    ).toBe(true);
  });

  it("locks targets Monday-Saturday after onboarding", () => {
    expect(
      canEditQuestTargets({ dateKey: "2026-12-12", onboardingComplete: true }),
    ).toBe(false); // Saturday
    expect(
      canEditQuestTargets({ dateKey: "2026-12-14", onboardingComplete: true }),
    ).toBe(false); // Monday
  });

  it("allows editing on Sunday after onboarding", () => {
    expect(
      canEditQuestTargets({ dateKey: "2026-12-13", onboardingComplete: true }),
    ).toBe(true); // Sunday
  });
});
