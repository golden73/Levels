import { describe, expect, it } from "vitest";
import {
  isWithinSyncWindow,
  normalizeQuestQueue,
  queuedSubmissionForDate,
  type QueuedQuestSubmission,
} from "./offlineQueueCore";

function queued(date: string): QueuedQuestSubmission {
  return {
    date,
    createdAt: `${date}T20:00:00.000Z`,
    mode: "submit",
    pushups: 100,
    situps: 100,
    squats: 100,
    steps: 10000,
    mask: "1111",
  };
}

describe("offline quest queue", () => {
  it("drops malformed entries and duplicate dates", () => {
    const queue = normalizeQuestQueue([
      queued("2026-12-12"),
      queued("2026-12-12"),
      { ...queued("2026-12-14"), mask: "bad" },
      null,
    ]);
    expect(queue).toHaveLength(1);
    expect(queue[0].date).toBe("2026-12-12");
  });

  it("finds the submission for a specific local day", () => {
    const queue = normalizeQuestQueue([
      queued("2026-12-12"),
      queued("2026-12-14"),
    ]);
    expect(queuedSubmissionForDate(queue, "2026-12-14")?.pushups).toBe(100);
    expect(queuedSubmissionForDate(queue, "2026-12-13")).toBeNull();
  });

  it("keeps only submissions inside the server replay window", () => {
    expect(isWithinSyncWindow("2026-12-13", "2026-12-14")).toBe(true);
    expect(isWithinSyncWindow("2026-12-14", "2026-12-14")).toBe(true);
    expect(isWithinSyncWindow("2026-12-15", "2026-12-14")).toBe(true);
    expect(isWithinSyncWindow("2026-12-12", "2026-12-14")).toBe(false);
    expect(isWithinSyncWindow("bad-date", "2026-12-14")).toBe(false);
  });
});
