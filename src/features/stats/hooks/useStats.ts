import { useCallback, useEffect, useState } from "react";
import { useAuthStore } from "../../auth/store/auth.store";
import {
  offlineKey,
  readOfflineCache,
  writeOfflineCache,
} from "../../../shared/utils/offlineCache";
import { isOnlineNow } from "../../../shared/utils/network";
import { reportError } from "../../../services/reporting/reportError";
import { statsApi, type StatsData } from "../api/stats.api";

function isStatsData(value: unknown): value is StatsData {
  const v = value as Partial<StatsData> | null;
  const progress = v?.progress as unknown as Record<string, unknown> | undefined;
  const level = v?.level as unknown as Record<string, unknown> | undefined;
  return (
    !!v &&
    !!progress &&
    !!level &&
    typeof v.totalExp === "number" &&
    typeof v.completedDays === "number" &&
    !!v.streak &&
    typeof v.streak.current === "number" &&
    typeof v.streak.best === "number" &&
    Array.isArray(v.categories) &&
    Array.isArray(v.history) &&
    typeof progress.pushups === "number" &&
    typeof progress.situps === "number" &&
    typeof progress.squats === "number" &&
    typeof progress.steps === "number" &&
    typeof progress.quest_mask === "string" &&
    typeof level.level === "number" &&
    typeof level.xp_percent === "number" &&
    v.categories.every(
      (c) =>
        typeof c?.label === "string" &&
        typeof c?.exp === "number" &&
        typeof c?.raw === "number",
    ) &&
    v.history.every(
      (h) =>
        typeof h?.date === "string" &&
        typeof h?.exp === "number" &&
        typeof h?.pushups === "number",
    )
  );
}

export function useStats() {
  const userId = useAuthStore((s) => s.userId);
  const [data, setData] = useState<StatsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCached, setIsCached] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const key = offlineKey("stats", userId);
    try {
      const next = await statsApi.getStats();
      setData(next);
      setIsCached(false);
      setError(null);
      await writeOfflineCache(key, next);
    } catch (e) {
      const cached = await readOfflineCache(key, isStatsData);
      if (cached) {
        setData(cached);
        setIsCached(true);
        setError(null);
      } else {
        setData(null);
        setIsCached(false);
        const online = await isOnlineNow();
        setError(
          online
            ? e instanceof Error
              ? e.message
              : "Failed to load stats"
            : "You're offline and no saved stats are available yet.",
        );
        if (online) void reportError("stats.refresh", e);
      }
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    // Mount-time fetch; setStates happen after await, not synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  return { data, isLoading, isCached, error, refresh };
}
