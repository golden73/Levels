import NetInfo from "@react-native-community/netinfo";

export const OFFLINE_MESSAGE =
  "You're offline. Connect to the internet to update quests.";

/** True only when the device reports an active connection. */
export async function isOnlineNow(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch();
    return state.isConnected === true && state.isInternetReachable !== false;
  } catch {
    return false;
  }
}

/** Guards server writes. Reads may fall back to the local cache instead. */
export async function assertOnline(): Promise<void> {
  if (!(await isOnlineNow())) throw new Error(OFFLINE_MESSAGE);
}
