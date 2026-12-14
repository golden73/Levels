import { useEffect } from "react";
import { useAuthStore } from "../features/auth";
import { syncQuestQueue } from "../features/level/offlineQueue";
import { useIsOnline } from "../shared/hooks/useIsOnline";

/**
 * Replays offline quest submissions when the device comes back online.
 * The daily lock still lives on the server, so a replay can only ever be
 * accepted once per local day.
 */
export function QuestSyncProvider({ children }: { children: React.ReactNode }) {
  const userId = useAuthStore((s) => s.userId);
  const { isOnline } = useIsOnline();

  useEffect(() => {
    if (!userId || isOnline !== true) return;
    void syncQuestQueue(userId);
  }, [userId, isOnline]);

  return <>{children}</>;
}
