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
  effect?: "skip_daily";
}

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: "energy-boost",
    name: "Energy Boost",
    description: "A surge of focus to power through your next quests.",
    cost: 30,
    icon: "⚡",
    bonus: "Boost: motivation surge (flavor)",
    type: "boost",
  },
  {
    id: "exp-charm",
    name: "EXP Charm",
    description: "A charm said to attract greater growth.",
    cost: 60,
    icon: "✨",
    bonus: "Boost: training focus (flavor)",
    type: "boost",
  },
  {
    id: "leather-armor",
    name: "Leather Armor",
    description: "Light armor that keeps you moving.",
    cost: 50,
    icon: "🛡️",
    bonus: "+3 Endurance (flavor)",
    type: "armor",
  },
  {
    id: "shadow-boots",
    name: "Shadow Boots",
    description: "Footwear that makes every step feel lighter.",
    cost: 75,
    icon: "🥾",
    bonus: "+5 Agility (flavor)",
    type: "cosmetic",
  },
  {
    id: "mana-ring",
    name: "Mana Ring",
    description: "A ring humming with faint energy.",
    cost: 100,
    icon: "💍",
    bonus: "+4 Intelligence (flavor)",
    type: "accessory",
  },
  {
    id: "monarch-cloak",
    name: "Monarch Cloak",
    description: "A cloak worthy of a rising monarch.",
    cost: 150,
    icon: "🧥",
    bonus: "+10 Presence (flavor)",
    type: "cosmetic",
  },
  {
    id: "shadow-rest-pass",
    name: "Shadow Rest Pass",
    description: "A rare pass that lets you skip today's daily training.",
    cost: 200,
    icon: "🌑",
    bonus: "Consume to complete today's daily quests instantly",
    type: "rare",
    consumable: true,
    effect: "skip_daily",
  },
];

