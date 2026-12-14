import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { storage } from "../storage/storage";

const REMINDER_KEY = "settings.dailyQuestReminderEnabled";
const LEGACY_REMINDER_ID = "daily-quest-reminder";
const REMINDER_ID_PREFIX = "daily-quest-reminder-";
const REMINDER_HOUR = 20;

/** Expo weekly weekdays: 1 = Sunday, 2 = Monday, … 7 = Saturday. */
const TRAINING_WEEKDAYS = [2, 3, 4, 5, 6, 7] as const;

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

function reminderId(weekday: number): string {
  return `${REMINDER_ID_PREFIX}${weekday}`;
}

async function ensureAndroidChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("daily-quests", {
    name: "Daily Quests",
    importance: AndroidImportance.DEFAULT,
    description: "Reminders on training days; Sunday is full rest",
  });
}

export async function cancelDailyQuestReminder(): Promise<void> {
  const ids = [LEGACY_REMINDER_ID, ...TRAINING_WEEKDAYS.map(reminderId)];
  await Promise.all(
    ids.map((id) =>
      Notifications.cancelScheduledNotificationAsync(id).catch(() => {
        // Ignore identifiers that were never scheduled.
      }),
    ),
  );
}

async function hasNotificationPermission(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === "granted") return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.status === "granted";
}

async function scheduleTrainingReminders(): Promise<void> {
  await ensureAndroidChannel();
  // Clears the old every-day reminder as well as any previous weekly set.
  await cancelDailyQuestReminder();

  await Promise.all(
    TRAINING_WEEKDAYS.map((weekday) => {
      const isHalfDay = weekday === 7;
      return Notifications.scheduleNotificationAsync({
        identifier: reminderId(weekday),
        content: {
          title: "Daily Quest Awaits",
          body: isHalfDay
            ? "Saturday is a half day. Complete the reduced targets to keep your streak."
            : "Complete your quests to gain EXP and level up.",
          sound: false,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday,
          hour: REMINDER_HOUR,
          minute: 0,
          ...(Platform.OS === "android" ? { channelId: "daily-quests" } : {}),
        },
      });
    }),
  );
}

export async function scheduleDailyQuestReminder(): Promise<boolean> {
  if (!(await hasNotificationPermission())) {
    await storage.set(REMINDER_KEY, false);
    return false;
  }

  await scheduleTrainingReminders();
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

  // Re-schedule idempotently; Sunday has no reminder.
  await scheduleTrainingReminders();
}
