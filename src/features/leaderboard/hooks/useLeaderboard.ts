import { useCallback, useEffect, useState } from "react";
import { useAuthStore } from "../../auth/store/auth.store";
import {
  offlineKey,
  readOfflineCache,
  writeOfflineCache,
} from "../../../shared/utils/offlineCache";
import { isOnlineNow } from "../../../shared/utils/network";
import { reportError } from "../../../services/reporting/reportError";
import { leaderboardApi, type LeaderboardRow } from "../api/leaderboard.api";

function isLeaderboard(value: unknown): value is LeaderboardRow[] {
  return (
    Array.isArray(value) &&
    value.every((row) => {
      const r = row as Partial<LeaderboardRow> | null;
      return (
        !!r &&
        typeof r.rank === "number" &&
        typeof r.username === "string" &&
        typeof r.level === "number" &&
        typeof r.totalExp === "number" &&
        typeof r.isMe === "boolean"
      );
    })
  );
}

export function useLeaderboard(limit = 50) {
  const userId = useAuthStore((s) => s.userId);
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCached, setIsCached] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const key = offlineKey(`leaderboard:${limit}`, userId);
    try {
      const next = await leaderboardApi.getLeaderboard(limit);
      setRows(next);
      setIsCached(false);
      setError(null);
      await writeOfflineCache(key, next);
    } catch (e) {
      const cached = await readOfflineCache(key, isLeaderboard);
      if (cached) {
        setRows(cached);
        setIsCached(true);
        setError(null);
      } else {
        setRows([]);
        setIsCached(false);
        const online = await isOnlineNow();
        setError(
          online
            ? e instanceof Error
              ? e.message
              : "Failed to load leaderboard"
            : "You're offline and no saved leaderboard is available yet.",
        );
        if (online) void reportError("leaderboard.refresh", e);
      }
    } finally {
      setIsLoading(false);
    }
  }, [limit, userId]);

  useEffect(() => {
    // Mount-time fetch; setStates happen after await, not synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  return { rows, isLoading, isCached, error, refresh };
}
