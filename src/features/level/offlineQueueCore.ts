import {
  getLocalDateKey,
  parseLocalDateKey,
  shiftDateKey,
} from "../../shared/utils/date";
import type { QuestSave } from "./api/level.api";

const MAX_QUEUED_DAYS = 5;

export interface QueuedQuestSubmission extends QuestSave {
  /** Local day the submission belongs to. */
  date: string;
  createdAt: string;
  mode: "submit";
}

function isQuestSave(value: unknown): value is QueuedQuestSubmission {
  const v = value as Partial<QueuedQuestSubmission> | null;
  const numbers = v as Record<string, unknown> | null;
  return (
    !!v &&
    typeof v.date === "string" &&
    !!parseLocalDateKey(v.date) &&
    v.mode === "submit" &&
    typeof v.mask === "string" &&
    /^[01]{4}$/.test(v.mask) &&
    ["pushups", "situps", "squats", "steps"].every(
      (key) =>
        typeof numbers?.[key] === "number" &&
        Number.isFinite(numbers[key]) &&
        (numbers[key] as number) >= 0,
    )
  );
}

/** Drops malformed entries and keeps one submission per local day. */
export function normalizeQuestQueue(value: unknown): QueuedQuestSubmission[] {
  if (!Array.isArray(value)) return [];
  const byDate = new Map<string, QueuedQuestSubmission>();
  for (const item of value) {
    if (isQuestSave(item)) byDate.set(item.date, item);
  }
  return Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-MAX_QUEUED_DAYS);
}

export function queuedSubmissionForDate(
  queue: readonly QueuedQuestSubmission[],
  dateKey: string,
): QueuedQuestSubmission | null {
  return queue.find((item) => item.date === dateKey) ?? null;
}

/** Matches the server's ±1 day replay window. */
export function isWithinSyncWindow(
  dateKey: string,
  todayKey = getLocalDateKey(),
): boolean {
  return (
    dateKey >= shiftDateKey(todayKey, -1) && dateKey <= shiftDateKey(todayKey, 1)
  );
}
