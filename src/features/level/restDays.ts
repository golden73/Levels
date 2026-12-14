import { dayOfWeekForDateKey } from "../../shared/utils/date";
import type { QuestTargets } from "./questTargets";

/** Fixed weekly rhythm. Saturday is a half day; Sunday is full rest. */
export type RestDayMode = "normal" | "half" | "rest";

export const REST_DAY_LABELS: Record<RestDayMode, string> = {
  normal: "Training day",
  half: "Half day",
  rest: "Rest day",
};

/** Resolves the rest mode from a local YYYY-MM-DD key. */
export function getRestDayMode(dateKey: string): RestDayMode {
  const day = dayOfWeekForDateKey(dateKey);
  if (day === 6) return "half";
  if (day === 0) return "rest";
  return "normal";
}

export function isRestDay(dateKey: string): boolean {
  return getRestDayMode(dateKey) === "rest";
}

/**
 * Saturday targets are half the saved targets, rounded to the nearest whole
 * number and never below 1. All four quests follow the same rule.
 */
export function dayQuestTargets(
  targets: QuestTargets,
  dateKey: string,
): QuestTargets {
  if (getRestDayMode(dateKey) !== "half") return { ...targets };
  return {
    pushups: Math.max(1, Math.round(targets.pushups / 2)),
    situps: Math.max(1, Math.round(targets.situps / 2)),
    squats: Math.max(1, Math.round(targets.squats / 2)),
    steps: Math.max(1, Math.round(targets.steps / 2)),
  };
}

/** Reward factor mirrored by complete_daily_quest() in Supabase. */
export function dayRewardMultiplier(dateKey: string): number {
  const mode = getRestDayMode(dateKey);
  if (mode === "rest") return 0;
  if (mode === "half") return 0.5;
  return 1;
}

/**
 * Targets stay editable on the first run, including Sundays. Once onboarding
 * is done, Sunday is read-only so the rest day is not accidentally overwritten.
 */
export function canEditQuestTargets(params: {
  dateKey: string;
  onboardingComplete: boolean;
}): boolean {
  if (!params.onboardingComplete) return true;
  return !isRestDay(params.dateKey);
}
