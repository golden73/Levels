import { levelApi, type LevelInfo, type ProgressRow } from "../../level/api/level.api";

export interface CategoryExp {
  key: keyof ProgressRow;
  label: string;
  /** EXP contributed by this category. */
  exp: number;
  /** Raw accumulated value (reps or meters or points). */
  raw: number;
  /** What one unit of raw value is worth in EXP. */
  rate: string;
}

export interface StatsData {
  progress: ProgressRow;
  level: LevelInfo;
  totalExp: number;
  categories: CategoryExp[];
}

function buildCategories(p: ProgressRow): CategoryExp[] {
  return [
    { key: "pushups", label: "Push-Ups", exp: p.pushups / 25, raw: p.pushups, rate: "25 reps = 1 EXP" },
    { key: "situps", label: "Sit-Ups", exp: p.situps / 25, raw: p.situps, rate: "25 reps = 1 EXP" },
    { key: "squats", label: "Squats", exp: p.squats / 25, raw: p.squats, rate: "25 reps = 1 EXP" },
    { key: "run_m", label: "Running", exp: p.run_m / 1600, raw: p.run_m, rate: "1600 m = 1 EXP" },
    { key: "intelligence", label: "Intelligence", exp: p.intelligence * 2, raw: p.intelligence, rate: "1 pt = 2 EXP" },
    { key: "work", label: "Work", exp: p.work * 1, raw: p.work, rate: "1 pt = 1 EXP" },
  ];
}

export const statsApi = {
  async getStats(): Promise<StatsData> {
    const { progress, level } = await levelApi.getToday();
    const categories = buildCategories(progress);
    const totalExp = categories.reduce((sum, c) => sum + c.exp, 0);
    return { progress, level, totalExp, categories };
  },
};
