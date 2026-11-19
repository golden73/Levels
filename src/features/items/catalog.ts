export interface ShopItem {
  id: string;
  name: string;
  description: string;
  cost: number;
  icon: string;
  bonus: string;
}

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: "iron-dagger",
    name: "Iron Dagger",
    description: "A basic hunter's blade for early quests.",
    cost: 30,
    icon: "🗡️",
    bonus: "+2 Strength (flavor)",
  },
  {
    id: "leather-armor",
    name: "Leather Armor",
    description: "Light armor that keeps you moving.",
    cost: 50,
    icon: "🛡️",
    bonus: "+3 Endurance (flavor)",
  },
  {
    id: "shadow-boots",
    name: "Shadow Boots",
    description: "Footwear that makes every run feel lighter.",
    cost: 75,
    icon: "🥾",
    bonus: "+5 Agility (flavor)",
  },
  {
    id: "mana-ring",
    name: "Mana Ring",
    description: "A ring humming with faint energy.",
    cost: 100,
    icon: "💍",
    bonus: "+4 Intelligence (flavor)",
  },
  {
    id: "monarch-cloak",
    name: "Monarch Cloak",
    description: "A cloak worthy of a rising monarch.",
    cost: 150,
    icon: "🧥",
    bonus: "+10 Presence (flavor)",
  },
];
