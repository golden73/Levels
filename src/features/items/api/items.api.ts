import { supabase } from "../../../services/api/supabase";
import { getLocalDateKey } from "../../../shared/utils/date";
import { assertOnline } from "../../../shared/utils/network";
import { completeDailyQuest } from "../../level/api/level.api";
import type { DailyStatus } from "../../level/daily";
import { isRestDay } from "../../level/restDays";
import type { QuestValues } from "../../level/rewards";
import { SHOP_ITEMS, type ShopItem } from "../catalog";

export interface ItemsState {
  gold: number;
  ownedItemIds: string[];
  equippedItemId: string | null;
  catalog: ShopItem[];
}

export interface ItemUseResult {
  dailyStatus: DailyStatus;
  expGained: number;
  goldGained: number;
}

async function requireUserId(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) throw new Error("Not signed in");
  return session.user.id;
}

export const itemsApi = {
  async getItemsState(): Promise<ItemsState> {
    const userId = await requireUserId();

    const [{ data: progress, error: pErr }, { data: items, error: iErr }] =
      await Promise.all([
        supabase.from("progress").select("gold").eq("user_id", userId).single(),
        supabase
          .from("user_items")
          .select("item_id, equipped")
          .eq("user_id", userId),
      ]);

    if (pErr) throw new Error(pErr.message);
    if (iErr) throw new Error(iErr.message);

    const ownedItemIds = (items ?? []).map((i) => i.item_id as string);
    const equippedItemId =
      (items ?? []).find((i) => i.equipped)?.item_id as string | undefined ??
      null;

    return {
      gold: (progress?.gold as number | null) ?? 0,
      ownedItemIds,
      equippedItemId,
      catalog: SHOP_ITEMS,
    };
  },

  async buyItem(itemId: string): Promise<void> {
    await assertOnline();
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) throw new Error("Unknown item");

    // Server-side price check + atomic spend; progress is read-only to clients.
    const { error } = await supabase.rpc("buy_item", { p_item_id: itemId });
    if (error) throw new Error(error.message);
  },

  async equipItem(itemId: string | null): Promise<void> {
    await assertOnline();
    const userId = await requireUserId();

    const { error: clearErr } = await supabase
      .from("user_items")
      .update({ equipped: false })
      .eq("user_id", userId);
    if (clearErr) throw new Error(clearErr.message);

    if (!itemId) return;

    const { error } = await supabase
      .from("user_items")
      .update({ equipped: true })
      .eq("user_id", userId)
      .eq("item_id", itemId);
    if (error) throw new Error(error.message);
  },

  async useItem(
    itemId: string,
    questValues?: QuestValues,
  ): Promise<ItemUseResult> {
    await assertOnline();
    const userId = await requireUserId();
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item || !item.consumable) throw new Error("Item cannot be used");

    const { data: owned, error: ownedErr } = await supabase
      .from("user_items")
      .select("item_id")
      .eq("user_id", userId)
      .eq("item_id", itemId)
      .maybeSingle();
    if (ownedErr) throw new Error(ownedErr.message);
    if (!owned) throw new Error("Item not owned");

    if (isRestDay(getLocalDateKey())) {
      throw new Error("Sunday is a rest day. Items unlock again on Monday.");
    }

    const mode =
      item.effect === "skip_daily"
        ? "skip"
        : item.effect === "instant_clear"
          ? "instant"
          : null;
    if (!mode) throw new Error("Item cannot be used");
    if (mode === "instant" && !questValues) {
      throw new Error("Quest targets unavailable.");
    }

    const completion = await completeDailyQuest({
      mode,
      pushups: mode === "instant" ? (questValues?.pushups ?? 0) : 0,
      situps: mode === "instant" ? (questValues?.situps ?? 0) : 0,
      squats: mode === "instant" ? (questValues?.squats ?? 0) : 0,
      steps: mode === "instant" ? (questValues?.steps ?? 0) : 0,
    });
    if (completion.alreadyCompleted) {
      throw new Error("Daily quest already completed today.");
    }
    if (!completion.applied) {
      throw new Error("Daily quest completion failed.");
    }

    const { error: consumeErr } = await supabase
      .from("user_items")
      .delete()
      .eq("user_id", userId)
      .eq("item_id", itemId);
    if (consumeErr) throw new Error(consumeErr.message);

    return {
      dailyStatus: completion.dailyStatus,
      expGained: completion.expGained,
      goldGained: completion.goldGained,
    };
  },
};
