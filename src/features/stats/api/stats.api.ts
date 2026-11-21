import { supabase } from "../../../services/api/supabase";
import { getLocalDateKey } from "../../../shared/utils/date";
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

export interface DailyHistoryEntry {
  date: string;
  pushups: number;
  situps: number;
  squats: number;
  run_m: number;
  intelligence: number;
  work: number;
  exp: number;
}

export interface StatsData {
  progress: ProgressRow;
  level: LevelInfo;
  totalExp: number;
  categories: CategoryExp[];
  history: DailyHistoryEntry[];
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

function expForDay(row: Omit<DailyHistoryEntry, "exp">): number {
  return (
    row.pushups / 25 +
    row.situps / 25 +
    row.squats / 25 +
    row.run_m / 1600 +
    row.intelligence * 2 +
    row.work
  );
}

async function getHistory(days = 14): Promise<DailyHistoryEntry[]> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) throw new Error("Not signed in");

  const since = new Date();
  since.setDate(since.getDate() - (days - 1));
  const sinceDate = getLocalDateKey(since);

  const { data, error } = await supabase
    .from("daily_progress")
    .select("date, pushups, situps, squats, run_m, intelligence, work")
    .eq("user_id", session.user.id)
    .gte("date", sinceDate)
    .order("date", { ascending: true });

  if (error) throw new Error(error.message);

  const byDate = new Map<string, DailyHistoryEntry>();
  for (const row of data ?? []) {
    const entry = {
      date: row.date as string,
      pushups: row.pushups as number,
      situps: row.situps as number,
      squats: row.squats as number,
      run_m: row.run_m as number,
      intelligence: row.intelligence as number,
      work: row.work as number,
    };
    byDate.set(entry.date, { ...entry, exp: expForDay(entry) });
  }

  // Fill missing days so the chart shows a continuous timeline.
  const history: DailyHistoryEntry[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    const key = getLocalDateKey(d);
    history.push(
      byDate.get(key) ?? {
        date: key,
        pushups: 0,
        situps: 0,
        squats: 0,
        run_m: 0,
        intelligence: 0,
        work: 0,
        exp: 0,
      },
    );
  }

  return history;
}

export const statsApi = {
  async getStats(): Promise<StatsData> {
    const [{ progress, level }, history] = await Promise.all([
      levelApi.getToday(),
      getHistory(14),
    ]);
    const categories = buildCategories(progress);
    const totalExp = categories.reduce((sum, c) => sum + c.exp, 0);
    return { progress, level, totalExp, categories, history };
  },
};
