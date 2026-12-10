import AsyncStorage from "@react-native-async-storage/async-storage";

const SAGE_PENDING_TARGETS_KEY = "sage.pendingQuestTargets";
const SAGE_INSIGHT_PREFIX = "sage.dailyInsight.";
const TODAY_NOTICE_KEY = "today.notificationSeenDate";
const OFFLINE_PREFIX = "offline:v1:";

/**
 * Best-effort removal of cached data that belongs to a deleted account.
 * Server-side rows cascade from auth.users; this only clears the device copy.
 */
export async function clearLocalUserData(userId: string): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const userSuffix = `:${userId}`;
    const stale = keys.filter(
      (key) =>
        (key.startsWith(OFFLINE_PREFIX) && key.endsWith(userSuffix)) ||
        key === SAGE_PENDING_TARGETS_KEY ||
        key.startsWith(SAGE_INSIGHT_PREFIX) ||
        key === TODAY_NOTICE_KEY,
    );
    if (stale.length > 0) {
      await AsyncStorage.multiRemove(stale);
    }
  } catch {
    // Account deletion already succeeded server-side; local cleanup is optional.
  }
}
