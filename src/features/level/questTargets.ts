import type { QUEST_KEYS } from "./api/level.api";
import type { Quest } from "./hooks/useToday";

export type QuestKey = (typeof QUEST_KEYS)[number];
export type QuestTargets = Record<QuestKey, number>;

export const QUEST_CONFIG: Record<
  QuestKey,
  { label: string; unit: string; target: number; max: number }
> = {
  pushups: { label: "Push-Ups", unit: "reps", target: 100, max: 500 },
  situps: { label: "Sit-Ups", unit: "reps", target: 100, max: 500 },
  squats: { label: "Squats", unit: "reps", target: 100, max: 500 },
  steps: { label: "Steps", unit: "steps", target: 10000, max: 50000 },
};

/** Runtime key order for iterating targets (mirrors QUEST_KEYS). */
const QUEST_TARGET_KEYS = [
  "pushups",
  "situps",
  "squats",
  "steps",
] as const satisfies readonly QuestKey[];

export const DEFAULT_QUEST_TARGETS: QuestTargets = {
  pushups: QUEST_CONFIG.pushups.target,
  situps: QUEST_CONFIG.situps.target,
  squats: QUEST_CONFIG.squats.target,
  steps: QUEST_CONFIG.steps.target,
};

/** Rounds to an integer and clamps to [1, QUEST_CONFIG[key].max]. */
export const clampQuestTarget = (key: QuestKey, value: number): number => {
  const rounded = Number.isFinite(value)
    ? Math.round(value)
    : DEFAULT_QUEST_TARGETS[key];
  return Math.min(Math.max(rounded, 1), QUEST_CONFIG[key].max);
};

/**
 * Value submitted for a quest: ticked rows count the full target,
 * otherwise the typed digits (never negative).
 */
export const effectiveQuestValue = (quest: Quest, target: number): number => {
  if (quest.done) return target;
  return Math.max(0, parseInt(quest.value, 10) || 0);
};

export { QUEST_TARGET_KEYS };
