import { describe, expect, it } from "vitest";
import {
  clampQuestTarget,
  DEFAULT_QUEST_TARGETS,
  effectiveQuestValue,
  QUEST_CONFIG,
} from "./questTargets";

const baseQuest = {
  key: "pushups" as const,
  label: "Push-Ups",
};

describe("clampQuestTarget", () => {
  it("clamps zero and negative values to 1", () => {
    expect(clampQuestTarget("pushups", 0)).toBe(1);
    expect(clampQuestTarget("pushups", -5)).toBe(1);
  });

  it("clamps values above each quest max", () => {
    expect(clampQuestTarget("pushups", 999999)).toBe(500);
    expect(clampQuestTarget("steps", 999999)).toBe(50000);
  });

  it("rounds to an integer", () => {
    expect(clampQuestTarget("pushups", 99.6)).toBe(100);
  });
});

describe("effectiveQuestValue", () => {
  it("returns the target when done, regardless of the typed value", () => {
    expect(
      effectiveQuestValue({ ...baseQuest, value: "10", done: true }, 100),
    ).toBe(100);
  });

  it("parses typed digits when not done", () => {
    expect(
      effectiveQuestValue({ ...baseQuest, value: "60", done: false }, 100),
    ).toBe(60);
  });

  it("returns 0 for empty or non-numeric values", () => {
    expect(
      effectiveQuestValue({ ...baseQuest, value: "", done: false }, 100),
    ).toBe(0);
    expect(
      effectiveQuestValue({ ...baseQuest, value: "abc", done: false }, 100),
    ).toBe(0);
  });

  it("never returns a negative value", () => {
    expect(
      effectiveQuestValue({ ...baseQuest, value: "-5", done: false }, 100),
    ).toBe(0);
  });
});

describe("DEFAULT_QUEST_TARGETS", () => {
  it("matches the configured target for every quest", () => {
    for (const key of Object.keys(QUEST_CONFIG) as (keyof typeof QUEST_CONFIG)[]) {
      expect(DEFAULT_QUEST_TARGETS[key]).toBe(QUEST_CONFIG[key].target);
    }
  });
});
