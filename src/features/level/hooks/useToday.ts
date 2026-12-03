import { useCallback, useEffect, useState } from "react";
import {
  clearPendingQuestTargets,
  loadPendingQuestTargets,
} from "../../ai/storage";
import { useAuthStore } from "../../auth/store/auth.store";
import { getLocalDateKey } from "../../../shared/utils/date";
import { useIsOnline } from "../../../shared/hooks/useIsOnline";
import { isOnlineNow, OFFLINE_MESSAGE } from "../../../shared/utils/network";
import {
  offlineKey,
  readOfflineCache,
  writeOfflineCache,
} from "../../../shared/utils/offlineCache";
import {
  levelApi,
  QUEST_KEYS,
  type LevelInfo,
  type ProgressRow,
} from "../api/level.api";
import {
  effectiveQuestValue,
  QUEST_CONFIG,
  type QuestKey,
} from "../questTargets";
import { useQuestSettingsStore } from "../store/questSettings.store";

export { effectiveQuestValue, QUEST_CONFIG } from "../questTargets";
export type { QuestKey, QuestTargets } from "../questTargets";

interface TodayCache {
  progress: ProgressRow;
  level: LevelInfo;
  username: string;
  cachedDate: string;
}

export interface Quest {
  key: QuestKey;
  label: string;
  /** Numerator typed by the user. "" means untouched. */
  value: string;
  done: boolean;
}

export interface QuestSubmitResult {
  ok: boolean;
  expGained: number;
  goldGained: number;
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

function isTodayCache(value: unknown): value is TodayCache {
  const v = value as Partial<TodayCache> | null;
  const progress = v?.progress as Partial<ProgressRow> | undefined;
  const level = v?.level as Partial<LevelInfo> | undefined;
  return (
    !!v &&
    !!progress &&
    !!level &&
    typeof v.cachedDate === "string" &&
    typeof v.username === "string" &&
    typeof progress.quest_mask === "string" &&
    QUEST_KEYS.every((key) => typeof progress[key] === "number") &&
    typeof level.level === "number" &&
    typeof level.exp_within_level === "number" &&
    typeof level.exp_needed_to_clear_level === "number" &&
    typeof level.xp_percent === "number"
  );
}

export function useToday() {
  const userId = useAuthStore((s) => s.userId);
  const { isOnline } = useIsOnline();
  const targets = useQuestSettingsStore((s) => s.targets);
  const [quests, setQuests] = useState<Quest[]>(initialQuests);
  const [progress, setProgress] = useState<ProgressRow | null>(null);
  const [level, setLevel] = useState<LevelInfo>({
    level: 0,
    exp_within_level: 0,
    exp_needed_to_clear_level: 10,
    xp_percent: 0,
  });
  const [username, setUsername] = useState("Player");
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

  const applyTodayData = useCallback(
    (data: Omit<TodayCache, "cachedDate">) => {
      setProgress(data.progress);
      setLevel(data.level);
      setUsername(data.username);
      setQuests(questsFromProgress(data.progress));
    },
    [],
  );

  const refresh = useCallback(async () => {
    const key = offlineKey("today", userId);
    try {
      const data = await levelApi.getToday();
      setIsCached(false);
      setError(null);
      applyTodayData(data);
      await writeOfflineCache(key, { ...data, cachedDate: getLocalDateKey() });
    } catch (e) {
      const cached = await readOfflineCache(key, isTodayCache);
      if (cached) {
        const today = getLocalDateKey();
        const progress =
          cached.cachedDate === today
            ? cached.progress
            : {
                ...cached.progress,
                quest_mask: "0000",
                last_reset: today,
              };
        applyTodayData({ ...cached, progress });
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

  const toggleQuest = (key: QuestKey) => {
    setQuests((prev) =>
      prev.map((q) => (q.key === key ? { ...q, done: !q.done } : q)),
    );
  };

  const setQuestValue = (key: QuestKey, value: string) => {
    const digitsOnly = value.replace(/[^0-9]/g, "");
    setQuests((prev) =>
      prev.map((q) => {
        if (q.key !== key) return q;
        if (digitsOnly === "") return { ...q, value: "" };
        const n = parseInt(digitsOnly, 10);
        const max = QUEST_CONFIG[q.key].max;
        const clamped = Math.min(Number.isFinite(n) ? n : 0, max);
        return { ...q, value: String(clamped) };
      }),
    );
  };

  /** Submits entered values + checkbox mask, then re-fetches level data. */
  const submitQuests = async (): Promise<QuestSubmitResult> => {
    if (isOnline === false || !(await isOnlineNow())) {
      setError(OFFLINE_MESSAGE);
      return { ok: false, expGained: 0, goldGained: 0, offline: true };
    }

    setIsSaving(true);
    setError(null);
    try {
      const reps = Object.fromEntries(
        QUEST_KEYS.map((key) => {
          const quest = quests.find((q) => q.key === key);
          const value = quest ? effectiveQuestValue(quest, targets[key]) : 0;
          return [key, value];
        }),
      ) as Record<QuestKey, number>;

      const expGained =
        reps.pushups / 25 +
        reps.situps / 25 +
        reps.squats / 25 +
        reps.steps / 1600;
      const goldGained = Math.max(0, Math.floor(expGained * 10));

      await levelApi.saveQuests({
        pushups: reps.pushups,
        situps: reps.situps,
        squats: reps.squats,
        steps: reps.steps,
        mask: maskFromQuests(quests),
      });
      await refresh();
      return { ok: true, expGained, goldGained };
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
    toggleQuest,
    setQuestValue,
    submitQuests,
    progress,
    level,
    username,
    isLoading,
    isSaving,
    isCached,
    isOnline,
    error,
    refresh,
    applyPendingTargets,
  };
}
