export type LevelStatKey = "STR" | "END";

export const LEVEL_STAT_KEYS: readonly LevelStatKey[] = ["STR", "END"];

/** Stat values at level 0. INT and WILL are earned separately. */
export const STAT_BASE: Record<LevelStatKey, number> = {
  STR: 2,
  END: 2,
};

/** Gain on a normal level-up. */
export const STAT_GAIN: Record<LevelStatKey, number> = {
  STR: 1,
  END: 1,
};

/** Boss levels (every 10th) give double the normal gain. */
export const BOSS_STAT_GAIN: Record<LevelStatKey, number> = {
  STR: 2,
  END: 2,
};

export function isBossStatLevel(level: number): boolean {
  return level > 0 && level % 10 === 0;
}

export function statValueForLevel(key: LevelStatKey, level: number): number {
  const lvl = Math.max(0, Math.floor(Number.isFinite(level) ? level : 0));
  let total = STAT_BASE[key];
  for (let i = 1; i <= lvl; i++) {
    total += isBossStatLevel(i) ? BOSS_STAT_GAIN[key] : STAT_GAIN[key];
  }
  return total;
}

export function statValuesForLevel(level: number): Record<LevelStatKey, number> {
  const values = {} as Record<LevelStatKey, number>;
  for (const key of LEVEL_STAT_KEYS) {
    values[key] = statValueForLevel(key, level);
  }
  return values;
}
