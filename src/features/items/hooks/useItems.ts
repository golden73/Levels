import { useCallback, useEffect, useState } from "react";
import { useAuthStore } from "../../auth/store/auth.store";
import {
  offlineKey,
  readOfflineCache,
  writeOfflineCache,
} from "../../../shared/utils/offlineCache";
import { isOnlineNow } from "../../../shared/utils/network";
import { reportError } from "../../../services/reporting/reportError";
import { useQuestSettingsStore } from "../../level/store/questSettings.store";
import { itemsApi, type ItemsState } from "../api/items.api";

function isItemsState(value: unknown): value is ItemsState {
  const v = value as Partial<ItemsState> | null;
  return (
    !!v &&
    typeof v.gold === "number" &&
    Array.isArray(v.ownedItemIds) &&
    v.ownedItemIds.every((id) => typeof id === "string") &&
    (v.equippedItemId === null || typeof v.equippedItemId === "string") &&
    Array.isArray(v.catalog)
  );
}

export function useItems() {
  const userId = useAuthStore((s) => s.userId);
  const [data, setData] = useState<ItemsState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [isCached, setIsCached] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const key = offlineKey("items", userId);
    try {
      const next = await itemsApi.getItemsState();
      setData(next);
      setIsCached(false);
      setError(null);
      await writeOfflineCache(key, next);
    } catch (e) {
      const cached = await readOfflineCache(key, isItemsState);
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
              : "Failed to load items"
            : "You're offline and no saved items are available yet.",
        );
        if (online) void reportError("items.refresh", e);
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

  const buyItem = useCallback(
    async (itemId: string) => {
      setIsBusy(true);
      setError(null);
      try {
        await itemsApi.buyItem(itemId);
        await refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Purchase failed");
      } finally {
        setIsBusy(false);
      }
    },
    [refresh],
  );

  const equipItem = useCallback(
    async (itemId: string | null) => {
      setIsBusy(true);
      setError(null);
      try {
        await itemsApi.equipItem(itemId);
        await refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Equip failed");
      } finally {
        setIsBusy(false);
      }
    },
    [refresh],
  );

  const consumeItem = useCallback(
    async (itemId: string) => {
      setIsBusy(true);
      setError(null);
      try {
        const targets = useQuestSettingsStore.getState().targets;
        await itemsApi.useItem(itemId, targets);
        await refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Use failed");
      } finally {
        setIsBusy(false);
      }
    },
    [refresh],
  );

  return {
    data,
    isLoading,
    isBusy,
    isCached,
    error,
    refresh,
    buyItem,
    equipItem,
    consumeItem,
  };
}
