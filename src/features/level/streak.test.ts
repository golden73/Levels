import { describe, expect, it } from "vitest";
import { calculateStreak, type StreakDay } from "./streak";

function day(date: string, completed = true): StreakDay {
  return { date, completed };
}

describe("calculateStreak", () => {
  it("counts consecutive completed training days through Sunday and an open Monday", () => {
    const summary = calculateStreak(
      [day("2026-12-10"), day("2026-12-11"), day("2026-12-12")],
      "2026-12-14",
    );
    expect(summary).toEqual({
      current: 3,
      best: 3,
      lastCompletedDate: "2026-12-12",
    });
  });

  it("protects the streak on Sunday", () => {
    const summary = calculateStreak(
      [day("2026-12-11"), day("2026-12-12")],
      "2026-12-13",
    );
    expect(summary.current).toBe(2);
    expect(summary.best).toBe(2);
  });

  it("resets on a fully missed past training day but keeps the best streak", () => {
    const summary = calculateStreak(
      [
        day("2026-12-08"),
        day("2026-12-09"),
        day("2026-12-10"),
        day("2026-12-11", false),
        day("2026-12-12"),
      ],
      "2026-12-13",
    );
    expect(summary.current).toBe(1);
    expect(summary.best).toBe(3);
  });

  it("does not break the streak because today's quest is still open", () => {
    const summary = calculateStreak(
      [day("2026-12-10"), day("2026-12-11"), day("2026-12-12")],
      "2026-12-14",
    );
    expect(summary.current).toBe(3);
  });

  it("does not count a Sunday completion as a training day", () => {
    const summary = calculateStreak(
      [day("2026-12-11"), day("2026-12-12"), day("2026-12-13")],
      "2026-12-13",
    );
    expect(summary.current).toBe(2);
    expect(summary.best).toBe(2);
    expect(summary.lastCompletedDate).toBe("2026-12-12");
  });

  it("ignores invalid dates and missing histories", () => {
    expect(calculateStreak([], "2026-12-14")).toEqual({
      current: 0,
      best: 0,
      lastCompletedDate: null,
    });
    expect(
      calculateStreak([day("bad-date"), day("2026-12-14")], "bad-today"),
    ).toEqual({ current: 0, best: 0, lastCompletedDate: null });
  });
});
