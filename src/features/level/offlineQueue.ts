import { create } from "zustand";
import { reportError } from "../../services/reporting/reportError";
import { storage } from "../../services/storage/storage";
import { getLocalDateKey } from "../../shared/utils/date";
import { isOnlineNow } from "../../shared/utils/network";
import { completeDailyQuest } from "./api/level.api";
import type { QuestSave } from "./api/level.api";
import {
  isWithinSyncWindow,
  normalizeQuestQueue,
  queuedSubmissionForDate,
  type QueuedQuestSubmission,
} from "./offlineQueueCore";

export {
  isWithinSyncWindow,
  normalizeQuestQueue,
  queuedSubmissionForDate,
} from "./offlineQueueCore";
export type { QueuedQuestSubmission } from "./offlineQueueCore";

const QUEUE_KEY_PREFIX = "offline:v1:questQueue:";

interface QuestQueueState {
  pendingCount: number;
  lastSyncedAt: number | null;
  setPendingCount: (count: number) => void;
  noteSynced: (count: number) => void;
}

export const useQuestQueueStore = create<QuestQueueState>((set) => ({
  pendingCount: 0,
  lastSyncedAt: null,
  setPendingCount: (pendingCount) => set({ pendingCount }),
  noteSynced: (count) =>
    set((state) => ({
      // count is the number of entries removed by a sync pass (replayed or stale).
      lastSyncedAt: count > 0 ? Date.now() : state.lastSyncedAt,
    })),
}));

function queueKey(userId: string): string {
  return `${QUEUE_KEY_PREFIX}${userId}`;
}

async function readQueue(userId: string): Promise<QueuedQuestSubmission[]> {
  try {
    const raw = await storage.get<unknown>(queueKey(userId));
    return normalizeQuestQueue(raw);
  } catch {
    return [];
  }
}

async function writeQueue(
  userId: string,
  queue: readonly QueuedQuestSubmission[],
): Promise<void> {
  try {
    await storage.set(queueKey(userId), queue);
  } catch {
    // The online path must never fail because local caching is unavailable.
  }
  useQuestQueueStore.getState().setPendingCount(queue.length);
}

/** Stores an offline submit for later replay; replaces the same local day. */
export async function enqueueQuestSubmission(
  userId: string,
  save: QuestSave,
  dateKey = getLocalDateKey(),
): Promise<void> {
  const queue = await readQueue(userId);
  const submission: QueuedQuestSubmission = {
    ...save,
    mode: "submit",
    date: dateKey,
    createdAt: new Date().toISOString(),
  };
  const next = normalizeQuestQueue([
    ...queue.filter((item) => item.date !== dateKey),
    submission,
  ]);
  await writeQueue(userId, next);
}

/** Returns the queued submission for a day, used to show the pending lock. */
export async function peekQueuedSubmission(
  userId: string,
  dateKey = getLocalDateKey(),
): Promise<QueuedQuestSubmission | null> {
  const queue = await readQueue(userId);
  useQuestQueueStore.getState().setPendingCount(queue.length);
  return queuedSubmissionForDate(queue, dateKey);
}

/** Replays queued submissions once the device is back online. */
export async function syncQuestQueue(
  userId: string,
): Promise<{ synced: number; failed: number }> {
  if (!userId || !(await isOnlineNow())) return { synced: 0, failed: 0 };

  const queue = await readQueue(userId);
  const remaining: QueuedQuestSubmission[] = [];
  let synced = 0;
  let failed = 0;

  let dropped = 0;
  for (const item of queue) {
    // Stale days are outside the server's ±1 day claim window.
    if (!isWithinSyncWindow(item.date)) {
      dropped += 1;
      continue;
    }

    try {
      const result = await completeDailyQuest(item);
      if (result.applied || result.alreadyCompleted) synced += 1;
    } catch (e) {
      if (!(await isOnlineNow())) {
        remaining.push(item, ...queue.filter((q) => q.date > item.date));
        break;
      }
      failed += 1;
      remaining.push(item);
      void reportError("offlineQueue.sync", e, { date: item.date });
    }
  }

  await writeQueue(userId, remaining);
  useQuestQueueStore.getState().noteSynced(synced + dropped);
  return { synced, failed };
}

/** Used by account deletion to keep the zustand state in step with storage. */
export function resetQuestQueueState(): void {
  useQuestQueueStore.setState({ pendingCount: 0, lastSyncedAt: null });
}
