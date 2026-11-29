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
  /** Values entered by the user this session. */
  value: string;
  done: boolean;
  target?: number;
  unit?: string;
  max?: number;
}

export interface QuestSubmitResult {
  ok: boolean;
  expGained: number;
  goldGained: number;
}

export const QUEST_CONFIG: Record<
  (typeof QUEST_KEYS)[number],
  { label: string; unit: string; target: number; max: number }
> = {
  pushups: { label: "Push-Ups", unit: "reps", target: 100, max: 500 },
  situps: { label: "Sit-Ups", unit: "reps", target: 100, max: 500 },
  squats: { label: "Squats", unit: "reps", target: 100, max: 500 },
  steps: { label: "Steps", unit: "steps", target: 10000, max: 50000 },
};

const initialQuests: Quest[] = QUEST_KEYS.map((key) => ({
  key,
  label: QUEST_CONFIG[key].label,
  value: "",
  done: false,
  target: QUEST_CONFIG[key].target,
  unit: QUEST_CONFIG[key].unit,
  max: QUEST_CONFIG[key].max,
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
        if (q.value.trim() !== "") return q;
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
    const digitsOnly = value.replace(/[^0-9]/g, "");
    setQuests((prev) =>
      prev.map((q) => {
        if (q.key !== key) return q;
        if (digitsOnly === "") return { ...q, value: "" };
        const n = parseInt(digitsOnly, 10);
        const max = q.max ?? QUEST_CONFIG[q.key].max;
        const clamped = Math.min(Number.isFinite(n) ? n : 0, max);
        return { ...q, value: String(clamped) };
      }),
    );
  };

  /** Submits entered values + checkbox mask, then re-fetches level data. */
  const submitQuests = async (): Promise<QuestSubmitResult> => {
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
      setError(e instanceof Error ? e.message : "Save failed");
      return { ok: false, expGained: 0, goldGained: 0 };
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
