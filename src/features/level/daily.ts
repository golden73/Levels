import type { QuestValues } from "./rewards";

export type DailyStatus = "none" | "pending" | "completed" | "skipped";

export function isDailyStatus(value: unknown): value is DailyStatus {
  return (
    value === "none" ||
    value === "pending" ||
    value === "completed" ||
    value === "skipped"
  );
}

/**
 * Today's daily_progress row is the once-per-day lock:
 * missing = not submitted, all-zero = skipped, otherwise completed.
 */
export function dailyStatusFromRow(
  row: QuestValues | null | undefined,
): DailyStatus {
  if (!row) return "none";
  const total = row.pushups + row.situps + row.squats + row.steps;
  return total > 0 ? "completed" : "skipped";
}
