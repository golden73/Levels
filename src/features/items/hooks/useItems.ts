import { useCallback, useEffect, useState } from "react";
import { itemsApi, type ItemsState } from "../api/items.api";

export function useItems() {
  const [data, setData] = useState<ItemsState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      setData(await itemsApi.getItemsState());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load items");
    } finally {
      setIsLoading(false);
    }
  }, []);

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
        await itemsApi.useItem(itemId);
        await refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Use failed");
      } finally {
        setIsBusy(false);
      }
    },
    [refresh],
  );

  return { data, isLoading, isBusy, error, refresh, buyItem, equipItem, consumeItem };
}
