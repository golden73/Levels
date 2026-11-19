import { useCallback, useEffect, useState } from "react";
import {
  clearPendingQuestTargets,
  loadPendingQuestTargets,
} from "../../ai/storage";
import {
  levelApi,
  QUEST_KEYS,
  type LevelInfo,
  type ProgressRow,
} from "../api/level.api";

export interface Quest {
  key: (typeof QUEST_KEYS)[number];
  label: string;
  /** Reps entered by the user this session. */
  value: string;
  done: boolean;
}

const initialQuests: Quest[] = [
  { key: "pushups", label: "Push-Ups", value: "", done: false },
  { key: "situps", label: "Sit-Ups", value: "", done: false },
  { key: "squats", label: "Squats", value: "", done: false },
  { key: "run_m", label: "Run (meters)", value: "", done: false },
];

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

export function useToday() {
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
  const [error, setError] = useState<string | null>(null);

  const applyPendingTargets = useCallback(async () => {
    const pending = await loadPendingQuestTargets();
    if (!pending) return;
    setQuests((prev) =>
      prev.map((q) => {
        const v = pending[q.key as keyof typeof pending];
        return typeof v === "number" ? { ...q, value: String(v) } : q;
      }),
    );
    await clearPendingQuestTargets();
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await levelApi.getToday();
      setProgress(data.progress);
      setLevel(data.level);
      setUsername(data.username);
      setQuests(questsFromProgress(data.progress));
      await applyPendingTargets();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setIsLoading(false);
    }
  }, [applyPendingTargets]);

  useEffect(() => {
    // Mount-time data fetch; setStates happen after await, not synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  const toggleQuest = (key: string) => {
    setQuests((prev) =>
      prev.map((q) => (q.key === key ? { ...q, done: !q.done } : q)),
    );
  };

  const setQuestValue = (key: string, value: string) => {
    setQuests((prev) =>
      prev.map((q) => (q.key === key ? { ...q, value } : q)),
    );
  };

  /** Submits entered reps + checkbox mask, then re-fetches level data. */
  const submitQuests = async (): Promise<boolean> => {
    setIsSaving(true);
    setError(null);
    try {
      const reps = Object.fromEntries(
        QUEST_KEYS.map((key) => {
          const raw = quests.find((q) => q.key === key)?.value ?? "0";
          const n = Math.max(0, parseInt(raw, 10) || 0); // no negatives
          return [key, n];
        }),
      ) as Record<(typeof QUEST_KEYS)[number], number>;

      await levelApi.saveQuests({
        pushups: reps.pushups,
        situps: reps.situps,
        squats: reps.squats,
        run_m: reps.run_m,
        mask: maskFromQuests(quests),
      });
      await refresh();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  return {
    quests,
    toggleQuest,
    setQuestValue,
    submitQuests,
    progress,
    level,
    username,
    isLoading,
    isSaving,
    error,
    refresh,
    applyPendingTargets,
  };
}
