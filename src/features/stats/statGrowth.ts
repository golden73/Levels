export type StatKey = "STR" | "END" | "INT" | "DIS";

export const STAT_KEYS: readonly StatKey[] = ["STR", "END", "INT", "DIS"];

/** Stat values at level 0. */
export const STAT_BASE: Record<StatKey, number> = {
  STR: 2,
  END: 2,
  INT: 1,
  DIS: 1,
};

/** Gain on a normal level-up. */
export const STAT_GAIN: Record<StatKey, number> = {
  STR: 3,
  END: 3,
  INT: 2,
  DIS: 2,
};

/** Boss levels (every 10th) are capped at 8 total stat points. */
export const BOSS_STAT_GAIN: Record<StatKey, number> = {
  STR: 2,
  END: 2,
  INT: 2,
  DIS: 2,
};

export function isBossStatLevel(level: number): boolean {
  return level > 0 && level % 10 === 0;
}

export function statValueForLevel(key: StatKey, level: number): number {
  const lvl = Math.max(0, Math.floor(Number.isFinite(level) ? level : 0));
  let total = STAT_BASE[key];
  for (let i = 1; i <= lvl; i++) {
    total += isBossStatLevel(i) ? BOSS_STAT_GAIN[key] : STAT_GAIN[key];
  }
  return total;
}

export function statValuesForLevel(level: number): Record<StatKey, number> {
  const values = {} as Record<StatKey, number>;
  for (const key of STAT_KEYS) {
    values[key] = statValueForLevel(key, level);
  }
  return values;
}
