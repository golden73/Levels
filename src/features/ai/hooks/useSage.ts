import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuthStore } from "../../auth/store/auth.store";
import { getLocalDateKey } from "../../../shared/utils/date";
import { getRestDayMode } from "../../level/restDays";
import { useQuestSettingsStore } from "../../level/store/questSettings.store";
import { statsApi } from "../../stats/api/stats.api";
import { askSage } from "../api/sage.api";
import { savePendingQuestTargets } from "../storage";
import type { SageGameContext, SageResponse, SageSuggestion } from "../schemas";

export interface SageMessage {
  id: string;
  role: "user" | "sage";
  text: string;
  suggestion?: SageSuggestion | null;
  /** Provider that answered, when known. */
  provider?: string;
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useSage() {
  const [messages, setMessages] = useState<SageMessage[]>([
    {
      id: "welcome",
      role: "sage",
      text: "[System] Great Sage online. Ask for a daily plan, task suggestions, or progress advice.",
      suggestion: null,
    },
  ]);
  const [insight, setInsight] = useState<SageResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isInsightLoading, setIsInsightLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadContext = useCallback(async (): Promise<SageGameContext> => {
    const stats = await statsApi.getStats();
    return {
      username: useAuthStore.getState().username ?? "Hunter",
      level: stats.level.level,
      xpPercent: Number(stats.level.xp_percent),
      totalExp: stats.totalExp,
      todayQuestMask: stats.progress.quest_mask,
      gold: stats.progress.gold ?? 0,
      recentDailyExp: stats.history.map((h) => h.exp),
      currentStreak: stats.streak.current,
      bestStreak: stats.streak.best,
      restMode: getRestDayMode(getLocalDateKey()),
      todayTargets: useQuestSettingsStore.getState().targets,
    };
  }, []);

  const loadDailyInsight = useCallback(async (force = false) => {
    setIsInsightLoading(true);
    try {
      const context = await loadContext();
      const res = await askSage({
        message: "daily insight",
        kind: "daily_insight",
        context,
        force,
      });
      setInsight(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load insight");
    } finally {
      setIsInsightLoading(false);
    }
  }, [loadContext]);

  useEffect(() => {
    // Mount-time fetch; state updates happen asynchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadDailyInsight();
  }, [loadDailyInsight]);

  const sendMessage = useCallback(
    async (text: string, kind: "chat" | "task_suggestion" = "chat") => {
      const trimmed = text.trim();
      if (!trimmed || isLoading) return;
      setError(null);
      const userMsg: SageMessage = { id: makeId(), role: "user", text: trimmed };
      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);
      try {
        const context = await loadContext();
        const res = await askSage({ message: trimmed, kind, context });
        setMessages((prev) => [
          ...prev,
          {
            id: makeId(),
            role: "sage",
            text: res.reply,
            suggestion: res.suggestion ?? null,
            provider: res.provider,
          },
        ]);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Sage request failed");
        setMessages((prev) => [
          ...prev,
          {
            id: makeId(),
            role: "sage",
            text: "[System] Great Sage is unavailable. Try again shortly.",
            suggestion: null,
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading, loadContext],
  );

  const applySuggestion = useCallback(async (suggestion: SageSuggestion) => {
    if (suggestion.questTargets) {
      await savePendingQuestTargets(suggestion.questTargets);
    }
  }, []);

  const quickReplies = useMemo(
    () => [
      "Suggest today's tasks",
      "Make tomorrow easier",
      "Why did I lose XP?",
    ],
    [],
  );

  return {
    messages,
    insight,
    isLoading,
    isInsightLoading,
    error,
    quickReplies,
    sendMessage,
    loadDailyInsight,
    applySuggestion,
  };
}
