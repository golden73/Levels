/** Local-day key (YYYY-MM-DD) in the device timezone. */
export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Milliseconds until next local midnight (device timezone). */
export function msUntilNextLocalMidnight(now = Date.now()): number {
  const d = new Date(now);
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  return Math.max(0, next.getTime() - now);
}

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses a local-day key into a local Date; returns null for invalid dates. */
export function parseLocalDateKey(dateKey: string): Date | null {
  const match = DATE_KEY_PATTERN.exec(dateKey);
  if (!match) return null;
  const [, y, m, d] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  return getLocalDateKey(date) === dateKey ? date : null;
}

/** Shifts a local-day key by whole days (negative values move backwards). */
export function shiftDateKey(dateKey: string, days: number): string {
  const date = parseLocalDateKey(dateKey);
  if (!date) return dateKey;
  date.setDate(date.getDate() + days);
  return getLocalDateKey(date);
}

/** JavaScript day of week for a local-day key: 0 = Sunday, 6 = Saturday. */
export function dayOfWeekForDateKey(dateKey: string): number | null {
  const date = parseLocalDateKey(dateKey);
  return date ? date.getDay() : null;
}
