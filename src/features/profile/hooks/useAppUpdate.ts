import { useCallback, useState } from "react";
import Constants from "expo-constants";
import * as Updates from "expo-updates";

export type AppUpdateStatus =
  | "idle"
  | "checking"
  | "up-to-date"
  | "available"
  | "downloading"
  | "ready";

export function useAppUpdate() {
  const {
    isChecking,
    isDownloading,
    isUpdateAvailable,
    isUpdatePending,
    downloadProgress,
  } = Updates.useUpdates();
  const [lastCheckedAt, setLastCheckedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  let status: AppUpdateStatus = "idle";
  if (isDownloading) status = "downloading";
  else if (isUpdatePending) status = "ready";
  else if (isUpdateAvailable) status = "available";
  else if (isChecking) status = "checking";
  else if (lastCheckedAt !== null) status = "up-to-date";

  const progress = Math.min(Math.max(downloadProgress ?? 0, 0), 1);
  const appVersion = Constants.expoConfig?.version ?? null;

  const check = useCallback(async () => {
    setError(null);
    try {
      await Updates.checkForUpdateAsync();
      setLastCheckedAt(new Date());
    } catch (e) {
      if (__DEV__) console.warn("Update check failed", e);
      setError("Couldn't check for updates. Try again.");
    }
  }, []);

  const download = useCallback(async () => {
    setError(null);
    try {
      await Updates.fetchUpdateAsync();
    } catch (e) {
      if (__DEV__) console.warn("Update download failed", e);
      setError("Couldn't download the update. Try again.");
    }
  }, []);

  const restart = useCallback(async () => {
    setError(null);
    try {
      await Updates.reloadAsync();
    } catch (e) {
      if (__DEV__) console.warn("Update restart failed", e);
      setError("Couldn't restart the app. Try again.");
    }
  }, []);

  return {
    status,
    progress,
    lastCheckedAt,
    error,
    appVersion,
    check,
    download,
    restart,
  };
}
