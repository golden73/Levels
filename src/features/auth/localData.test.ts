import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearLocalUserData } from "./localData";

const { store, multiRemove } = vi.hoisted(() => {
  const store = new Map<string, string>();
  return {
    store,
    multiRemove: vi.fn(async (keys: string[]) => {
      for (const key of keys) store.delete(key);
    }),
  };
});

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getAllKeys: async () => Array.from(store.keys()),
    multiRemove,
  },
}));

const USER = "user-1";
const OTHER = "user-2";

function seed() {
  store.set(`offline:v1:profile:${USER}`, "{}");
  store.set(`offline:v1:today:${USER}`, "{}");
  store.set(`offline:v1:stats:${USER}`, "{}");
  store.set(`offline:v1:items:${USER}`, "{}");
  store.set(`offline:v1:questQueue:${USER}`, "[]");
  store.set(`offline:v1:profile:${OTHER}`, "{}");
  store.set("sage.pendingQuestTargets", "{}");
  store.set("sage.dailyInsight.v2:2026-12-10", "{}");
  store.set("today.notificationSeenDate", '"2026-12-10"');
  store.set("levels.questSettings.v1", "{}");
  store.set("settings.dailyQuestReminderEnabled", "true");
}

describe("clearLocalUserData", () => {
  beforeEach(() => {
    store.clear();
    multiRemove.mockClear();
    seed();
  });

  it("removes every cached key owned by the deleted user", async () => {
    await clearLocalUserData(USER);

    expect(store.has(`offline:v1:profile:${USER}`)).toBe(false);
    expect(store.has(`offline:v1:today:${USER}`)).toBe(false);
    expect(store.has(`offline:v1:stats:${USER}`)).toBe(false);
    expect(store.has(`offline:v1:items:${USER}`)).toBe(false);
    expect(store.has(`offline:v1:questQueue:${USER}`)).toBe(false);
    expect(store.has("sage.pendingQuestTargets")).toBe(false);
    expect(store.has("sage.dailyInsight.v2:2026-12-10")).toBe(false);
    expect(store.has("today.notificationSeenDate")).toBe(false);
  });

  it("keeps caches that belong to another account", async () => {
    await clearLocalUserData(USER);

    expect(store.has(`offline:v1:profile:${OTHER}`)).toBe(true);
  });

  it("keeps device-level preferences", async () => {
    await clearLocalUserData(USER);

    expect(store.has("levels.questSettings.v1")).toBe(true);
    expect(store.has("settings.dailyQuestReminderEnabled")).toBe(true);
  });
});
