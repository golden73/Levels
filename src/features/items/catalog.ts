export type ShopItemType =
  | "boost"
  | "armor"
  | "accessory"
  | "cosmetic"
  | "rare"
  | "legacy";

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  cost: number;
  icon: string;
  bonus: string;
  type: ShopItemType;
  consumable?: boolean;
  effect?: "skip_daily" | "instant_clear";
}

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: "shadow-rest-pass",
    name: "Shadow Rest Pass",
    description:
      "A rare pass that lets you skip today's daily training. The day is locked with no EXP or gold.",
    cost: 200,
    icon: "🌑",
    bonus: "Skip today's quests; no reward",
    type: "rare",
    consumable: true,
    effect: "skip_daily",
  },
  {
    id: "instant-dungeon-clear",
    name: "Instant Dungeon Clear",
    description:
      "Clear today's daily quest instantly. EXP and gold are reduced by 70%.",
    cost: 350,
    icon: "⚔️",
    bonus: "30% EXP and gold; locks the day",
    type: "rare",
    consumable: true,
    effect: "instant_clear",
  },
];
