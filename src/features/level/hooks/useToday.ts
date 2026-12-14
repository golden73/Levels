import { useCallback, useEffect, useState } from "react";
import {
  clearPendingQuestTargets,
  loadPendingQuestTargets,
} from "../../ai/storage";
import { useAuthStore } from "../../auth/store/auth.store";
import { reportError } from "../../../services/reporting/reportError";
import { getLocalDateKey } from "../../../shared/utils/date";
import { useIsOnline } from "../../../shared/hooks/useIsOnline";
import { isOnlineNow, OFFLINE_MESSAGE } from "../../../shared/utils/network";
import {
  offlineKey,
  readOfflineCache,
  writeOfflineCache,
} from "../../../shared/utils/offlineCache";
import {
  enqueueQuestSubmission,
  peekQueuedSubmission,
  useQuestQueueStore,
} from "../offlineQueue";
import {
  levelApi,
  QUEST_KEYS,
  type LevelInfo,
  type ProgressRow,
  type TodayData,
} from "../api/level.api";
import { isDailyStatus, type DailyStatus } from "../daily";
import { dayQuestTargets, getRestDayMode, type RestDayMode } from "../restDays";
import type { StreakSummary } from "../streak";
import { QUEST_CONFIG, type QuestKey } from "../questTargets";
import { useQuestSettingsStore } from "../store/questSettings.store";

export { effectiveQuestValue, QUEST_CONFIG } from "../questTargets";
export type { QuestKey, QuestTargets } from "../questTargets";

type CachedToday = Omit<TodayData, "dailyStatus"> & {
  dailyStatus?: DailyStatus;
  cachedDate: string;
};

export interface Quest {
  key: QuestKey;
  label: string;
  /** Pre-filled by Sage suggestions; not user-editable. */
  value: string;
  done: boolean;
}

export interface QuestSubmitResult {
  ok: boolean;
  expGained: number;
  goldGained: number;
  alreadyCompleted?: boolean;
  queued?: boolean;
  rest?: boolean;
  offline?: boolean;
}

const initialQuests: Quest[] = QUEST_KEYS.map((key) => ({
  key,
  label: QUEST_CONFIG[key].label,
  value: "",
  done: false,
}));

function maskFromQuests(quests: Quest[]): string {
  return QUEST_KEYS.map(
    (key) => (quests.find((q) => q.key === key)?.done ? "1" : "0"),
  ).join("");
}

function questsFromProgress(progress: ProgressRow): Quest[] {
  const done = new Set(
    QUEST_KEYS.filter((_, i) => progress.quest_mask[i] === "1"),
  );
  return initialQuests.map((q) => ({ ...q, done: done.has(q.key) }));
}

function isTodayCache(value: unknown): value is CachedToday {
  const v = value as Partial<CachedToday> | null;
  const progress = v?.progress as Partial<ProgressRow> | undefined;
  const level = v?.level as Partial<LevelInfo> | undefined;
  const streak = v?.streak as Partial<StreakSummary> | undefined;
  return (
    !!v &&
    !!progress &&
    !!level &&
    typeof v.cachedDate === "string" &&
    typeof v.username === "string" &&
    (v.dailyStatus === undefined || isDailyStatus(v.dailyStatus)) &&
    typeof progress.quest_mask === "string" &&
    QUEST_KEYS.every((key) => typeof progress[key] === "number") &&
    typeof level.level === "number" &&
    typeof level.exp_within_level === "number" &&
    typeof level.exp_needed_to_clear_level === "number" &&
    typeof level.xp_percent === "number" &&
    !!streak &&
    typeof streak.current === "number" &&
    typeof streak.best === "number"
  );
}

export function useToday() {
  const userId = useAuthStore((s) => s.userId);
  const { isOnline } = useIsOnline();
  const targets = useQuestSettingsStore((s) => s.targets);
  const lastSyncedAt = useQuestQueueStore((s) => s.lastSyncedAt);
  const pendingCount = useQuestQueueStore((s) => s.pendingCount);
  const todayKey = getLocalDateKey();
  const restMode: RestDayMode = getRestDayMode(todayKey);
  const displayTargets = dayQuestTargets(targets, todayKey);

  const [quests, setQuests] = useState<Quest[]>(initialQuests);
  const [progress, setProgress] = useState<ProgressRow | null>(null);
  const [level, setLevel] = useState<LevelInfo>({
    level: 0,
    exp_within_level: 0,
    exp_needed_to_clear_level: 10,
    xp_percent: 0,
  });
  const [username, setUsername] = useState("Player");
  const [dailyStatus, setDailyStatus] = useState<DailyStatus>("none");
  const [streak, setStreak] = useState<StreakSummary>({
    current: 0,
    best: 0,
    lastCompletedDate: null,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isCached, setIsCached] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyPendingTargets = useCallback(async () => {
    const pending = await loadPendingQuestTargets();
    if (!pending) return;
    setQuests((prev) =>
      prev.map((q) => {
        if (q.value.trim() !== "") return q;
        const v = pending[q.key as keyof typeof pending];
        return typeof v === "number" ? { ...q, value: String(v) } : q;
      }),
    );
    await clearPendingQuestTargets();
  }, []);

  const applyTodayData = useCallback((data: TodayData) => {
    setProgress(data.progress);
    setLevel(data.level);
    setUsername(data.username);
    setDailyStatus(data.dailyStatus);
    setStreak(data.streak);
    setQuests(questsFromProgress(data.progress));
  }, []);

  const refresh = useCallback(async () => {
    const key = offlineKey("today", userId);
    const queued = userId ? await peekQueuedSubmission(userId) : null;
    try {
      const data = await levelApi.getToday();
      setIsCached(false);
      setError(null);
      applyTodayData({
        ...data,
        dailyStatus: queued ? "pending" : data.dailyStatus,
      });
      await writeOfflineCache(key, {
        ...data,
        dailyStatus: queued ? "pending" : data.dailyStatus,
        cachedDate: getLocalDateKey(),
      });
    } catch (e) {
      const cached = await readOfflineCache(key, isTodayCache);
      if (cached) {
        const today = getLocalDateKey();
        const isStale = cached.cachedDate !== today;
        const progress = isStale
          ? {
              ...cached.progress,
              quest_mask: "0000",
              last_reset: today,
            }
          : cached.progress;
        applyTodayData({
          progress,
          level: cached.level,
          username: cached.username,
          streak: cached.streak,
          dailyStatus: queued
            ? "pending"
            : isStale
              ? "none"
              : (cached.dailyStatus ?? "none"),
        });
        setIsCached(true);
        setError(null);
      } else {
        setIsCached(false);
        const online = await isOnlineNow();
        setError(
          online
            ? e instanceof Error
              ? e.message
              : "Failed to load"
            : "You're offline and no saved quest data is available yet.",
        );
        if (online) {
          void reportError("today.refresh", e);
        }
      }
    }
    await applyPendingTargets();
    setIsLoading(false);
  }, [applyPendingTargets, applyTodayData, userId]);

  useEffect(() => {
    // Mount-time data fetch; setStates happen after await, not synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  useEffect(() => {
    // Sync timestamps change after awaits, not synchronously in the effect body.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (lastSyncedAt) void refresh();
  }, [lastSyncedAt, refresh]);

  const toggleQuest = (key: QuestKey) => {
    setQuests((prev) =>
      prev.map((q) => (q.key === key ? { ...q, done: !q.done } : q)),
    );
  };

  /** Submits target values for ticked quests + checkbox mask, then re-fetches level data. */
  const submitQuests = async (): Promise<QuestSubmitResult> => {
    if (restMode === "rest") {
      return { ok: false, rest: true, expGained: 0, goldGained: 0 };
    }
    if (dailyStatus !== "none") {
      return {
        ok: false,
        expGained: 0,
        goldGained: 0,
        alreadyCompleted: true,
      };
    }
    if (isOnline === false || !(await isOnlineNow())) {
      if (!userId) {
        setError("Sign in to save quests offline.");
        return { ok: false, expGained: 0, goldGained: 0, offline: true };
      }
      // Ticked quests count the full saved target; the server halves it on Saturday.
      const reps = Object.fromEntries(
        QUEST_KEYS.map((key) => [
          key,
          quests.find((q) => q.key === key)?.done ? targets[key] : 0,
        ]),
      ) as Record<QuestKey, number>;
      try {
        await enqueueQuestSubmission(
          userId,
          { ...reps, mask: maskFromQuests(quests) },
          todayKey,
        );
        setDailyStatus("pending");
        setError(null);
        if (progress) {
          await writeOfflineCache(offlineKey("today", userId), {
            progress,
            level,
            username,
            streak,
            dailyStatus: "pending",
            cachedDate: todayKey,
          });
        }
        return { ok: true, queued: true, expGained: 0, goldGained: 0 };
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "Could not save this offline quest.",
        );
        return { ok: false, expGained: 0, goldGained: 0, offline: true };
      }
    }

    setIsSaving(true);
    setError(null);
    try {
      // Ticked quests count the full target; unticked quests count 0.
      // The server applies Saturday's 50% rule to the submitted values.
      const reps = Object.fromEntries(
        QUEST_KEYS.map((key) => [
          key,
          quests.find((q) => q.key === key)?.done ? targets[key] : 0,
        ]),
      ) as Record<QuestKey, number>;

      const result = await levelApi.saveQuests({
        pushups: reps.pushups,
        situps: reps.situps,
        squats: reps.squats,
        steps: reps.steps,
        mask: maskFromQuests(quests),
      });

      // Lock immediately even if the follow-up refresh fails.
      if (result.applied || result.alreadyCompleted) {
        setDailyStatus(result.dailyStatus);
      }

      await refresh();

      if (result.alreadyCompleted) {
        return {
          ok: false,
          expGained: 0,
          goldGained: 0,
          alreadyCompleted: true,
        };
      }

      return {
        ok: true,
        expGained: result.expGained,
        goldGained: result.goldGained,
      };
    } catch (e) {
      const offline = !(await isOnlineNow());
      setError(
        offline
          ? OFFLINE_MESSAGE
          : e instanceof Error
            ? e.message
            : "Save failed",
      );
      return { ok: false, expGained: 0, goldGained: 0, offline };
    } finally {
      setIsSaving(false);
    }
  };

  return {
    quests,
    targets,
    displayTargets,
    restMode,
    toggleQuest,
    submitQuests,
    progress,
    level,
    username,
    dailyStatus,
    streak,
    pendingCount,
    isLoading,
    isSaving,
    isCached,
    isOnline,
    error,
    refresh,
    applyPendingTargets,
  };
}
