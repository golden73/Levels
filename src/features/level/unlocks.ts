/**
 * Feature unlock thresholds (player level). Placeholder values — tune as needed.
 * The feat banner is never gated.
 */
export const UNLOCKS = {
  todayStreakBadge: 3,
  todayChange: 3,
  statsHistory: 5,
  statsRankLetters: 10,
  statsRecords: 13,
  statsSkillPreview: 16,
  statsFocusMarker: 25,
  statsEssence: 30,
  sageInsight: 8,
  sageChat: 20,
  sageSuggestions: 35,
} as const;

export type UnlockFeature = keyof typeof UNLOCKS;

export function isUnlocked(feature: UnlockFeature, level: number): boolean {
  return level >= UNLOCKS[feature];
}
