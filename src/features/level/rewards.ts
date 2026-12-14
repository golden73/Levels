import { dayRewardMultiplier } from "./restDays";

export interface QuestValues {
  pushups: number;
  situps: number;
  squats: number;
  steps: number;
}

export interface DailyReward {
  exp: number;
  gold: number;
}

/** Flat gold for a completed daily quest set. */
export const DAILY_GOLD_REWARD = 8;

/** Instant Dungeon Clear keeps 30% of the normal reward (70% reduction). */
export const INSTANT_REWARD_MULTIPLIER = 0.3;

/** 25 reps = 1 EXP | 1,600 steps = 1 EXP (mirrors get_level in Supabase). */
export function calculateQuestExp(values: QuestValues): number {
  return (
    values.pushups / 25 +
    values.situps / 25 +
    values.squats / 25 +
    values.steps / 1600
  );
}

/** A submitted daily quest only pays gold when every quest has a value. */
export function isFullQuestSet(values: QuestValues): boolean {
  return (
    values.pushups > 0 &&
    values.situps > 0 &&
    values.squats > 0 &&
    values.steps > 0
  );
}

/** Scales quest values for percent-based rewards (floors to whole reps/steps). */
export function scaleQuestValues(
  values: QuestValues,
  factor: number,
): QuestValues {
  const clamped = Math.min(Math.max(factor, 0), 1);
  const scale = (value: number) =>
    value > 0 ? Math.max(1, Math.floor(value * clamped)) : 0;

  return {
    pushups: scale(values.pushups),
    situps: scale(values.situps),
    squats: scale(values.squats),
    steps: scale(values.steps),
  };
}

/** Saturday's 50% values round to the nearest whole number, minimum 1. */
function scaleQuestValuesRounded(values: QuestValues, factor: number): QuestValues {
  const scale = (value: number) =>
    value > 0 ? Math.max(1, Math.round(value * factor)) : 0;
  return {
    pushups: scale(values.pushups),
    situps: scale(values.situps),
    squats: scale(values.squats),
    steps: scale(values.steps),
  };
}

/**
 * Mirrors public.complete_daily_quest so the reward formulas stay tested.
 * Pass a local date key to apply the fixed weekend rules.
 */
export function calculateDailyReward(
  values: QuestValues,
  options: { instant?: boolean; dateKey?: string } = {},
): DailyReward {
  const instantMultiplier = options.instant ? INSTANT_REWARD_MULTIPLIER : 1;
  const dayMultiplier = options.dateKey
    ? dayRewardMultiplier(options.dateKey)
    : 1;
  if (dayMultiplier === 0) return { exp: 0, gold: 0 };

  const instantValues = options.instant
    ? scaleQuestValues(values, INSTANT_REWARD_MULTIPLIER)
    : values;
  const dayValues = scaleQuestValuesRounded(instantValues, dayMultiplier);
  return {
    exp: calculateQuestExp(dayValues),
    gold: isFullQuestSet(dayValues)
      ? Math.floor(DAILY_GOLD_REWARD * instantMultiplier * dayMultiplier)
      : 0,
  };
}
