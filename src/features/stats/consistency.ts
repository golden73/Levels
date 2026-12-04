/**
 * WILL (willpower) grows from consistency: every day you finish the daily
 * quest counts. It replaces the old daily "work" discipline stat, so it needs
 * no extra logging and keeps rising even on days without a quest.
 */

export const WILL_BASE = 1;

/** Completed days needed for each extra WILL point. */
export const DAYS_PER_WILL_POINT = 5;

export function willStatForCompletedDays(days: number): number {
  const completed = Math.max(
    0,
    Math.floor(Number.isFinite(days) ? days : 0),
  );
  return WILL_BASE + Math.floor(completed / DAYS_PER_WILL_POINT);
}
