import { getLocalDateKey, parseLocalDateKey, shiftDateKey } from "../../shared/utils/date";
import { getRestDayMode } from "./restDays";

export interface StreakDay {
  /** Local YYYY-MM-DD key. */
  date: string;
  /** True when at least one quest has progress for that day. */
  completed: boolean;
}

export interface StreakSummary {
  current: number;
  best: number;
  lastCompletedDate: string | null;
}

const MAX_ITERATION_DAYS = 3650;

/**
 * Derives streaks from daily_progress history.
 *
 * A completed day adds one to the streak. A missed training day resets it.
 * Sundays are neutral: they neither extend nor break the streak, so a Sunday
 * with no row still protects Saturday's progress.
 */
export function calculateStreak(
  days: readonly StreakDay[],
  todayKey = getLocalDateKey(),
): StreakSummary {
  if (!parseLocalDateKey(todayKey)) return { current: 0, best: 0, lastCompletedDate: null };

  const completed = new Set<string>();
  let start: string | null = null;
  for (const day of days) {
    if (!parseLocalDateKey(day.date)) continue;
    if (day.completed) completed.add(day.date);
    if (start === null || day.date < start) start = day.date;
  }
  if (start === null || start > todayKey) {
    return { current: 0, best: 0, lastCompletedDate: null };
  }

  let current = 0;
  let best = 0;
  let lastCompletedDate: string | null = null;
  let key = start;
  let iterations = 0;

  while (key <= todayKey && iterations < MAX_ITERATION_DAYS) {
    iterations += 1;
    if (getRestDayMode(key) !== "rest") {
      if (completed.has(key)) {
        current += 1;
        best = Math.max(best, current);
        lastCompletedDate = key;
      } else if (key !== todayKey) {
        // Today's quest is still open; only a fully missed past day breaks it.
        current = 0;
      }
    }
    key = shiftDateKey(key, 1);
  }

  return { current, best, lastCompletedDate };
}
