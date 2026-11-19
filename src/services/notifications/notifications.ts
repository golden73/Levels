import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { storage } from "../storage/storage";

const REMINDER_KEY = "settings.dailyQuestReminderEnabled";
const REMINDER_ID = "daily-quest-reminder";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function getDailyQuestReminderEnabled(): Promise<boolean> {
  const stored = await storage.get<boolean>(REMINDER_KEY);
  return stored ?? false;
}

async function ensureAndroidChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("daily-quests", {
    name: "Daily Quests",
    importance: AndroidImportance.DEFAULT,
    description: "Daily reminders to complete your quests",
  });
}

export async function cancelDailyQuestReminder(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => {
    // ignore if not scheduled
  });
}

export async function scheduleDailyQuestReminder(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  let status = existing;
  if (status !== "granted") {
    const req = await Notifications.requestPermissionsAsync();
    status = req.status;
  }
  if (status !== "granted") {
    await storage.set(REMINDER_KEY, false);
    return false;
  }

  await ensureAndroidChannel();
  await cancelDailyQuestReminder();
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: {
      title: "Daily Quest Awaits",
      body: "Complete your quests to gain EXP and level up.",
      sound: false,
      ...(Platform.OS === "android" ? { channelId: "daily-quests" } : {}),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 20,
      minute: 0,
    },
  });

  await storage.set(REMINDER_KEY, true);
  return true;
}

export async function setDailyQuestReminderEnabled(
  enabled: boolean,
): Promise<boolean> {
  if (!enabled) {
    await cancelDailyQuestReminder();
    await storage.set(REMINDER_KEY, false);
    return false;
  }
  return scheduleDailyQuestReminder();
}

/** Call on app start to re-ensure the scheduled reminder matches stored preference. */
export async function syncDailyQuestReminder(): Promise<void> {
  const enabled = await getDailyQuestReminderEnabled();
  if (!enabled) return;
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") {
    await storage.set(REMINDER_KEY, false);
    return;
  }
  await ensureAndroidChannel();
  // Re-schedule idempotently with the same identifier.
  await cancelDailyQuestReminder();
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: {
      title: "Daily Quest Awaits",
      body: "Complete your quests to gain EXP and level up.",
      sound: false,
      ...(Platform.OS === "android" ? { channelId: "daily-quests" } : {}),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 20,
      minute: 0,
    },
  });
}
