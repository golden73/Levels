import { useEffect, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from "react-native";
import { Screen } from "../../shared/components/layout/Screen";
import { Button } from "../../shared/components/ui/Button";
import { Text } from "../../shared/components/ui/Text";
import { OfflineBanner } from "../../shared/components/system/OfflineBanner";
import { useIsOnline } from "../../shared/hooks/useIsOnline";
import { useAuthStore } from "../../features/auth";
import { AppUpdateCard, QuestTargetsCard } from "../../features/profile";
import {
  getDailyQuestReminderEnabled,
  setDailyQuestReminderEnabled,
} from "../../services/notifications/notifications";
import { colors, spacing, typography } from "../../theme";

export default function ProfileScreen() {
  const username = useAuthStore((s) => s.username);
  const isProfileCached = useAuthStore((s) => s.isProfileCached);
  const logout = useAuthStore((s) => s.logout);
  const { isOnline } = useIsOnline();
  const [remindersEnabled, setRemindersEnabled] = useState(false);
  const [loadingReminder, setLoadingReminder] = useState(true);
  const reminderRequestRef = useRef(0);

  useEffect(() => {
    void (async () => {
      try {
        setRemindersEnabled(await getDailyQuestReminderEnabled());
      } finally {
        setLoadingReminder(false);
      }
    })();
  }, []);

  const toggleReminders = async (value: boolean) => {
    // Move the switch immediately; reconcile once the save finishes so the
    // thumb does not snap back and animate a second time.
    setRemindersEnabled(value);
    const request = ++reminderRequestRef.current;

    try {
      const enabled = await setDailyQuestReminderEnabled(value);
      if (request !== reminderRequestRef.current) return;
      setRemindersEnabled(enabled);
      if (value && !enabled) {
        Alert.alert(
          "Permission required",
          "Enable notifications in system settings to receive daily quest reminders.",
        );
      }
    } catch {
      if (request !== reminderRequestRef.current) return;
      setRemindersEnabled(!value);
      Alert.alert("Couldn't update reminder", "Please try again.");
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 80 : 0}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          overScrollMode="never"
          bounces={false}
          alwaysBounceVertical={false}
        >
          {isOnline === false ? (
            <OfflineBanner
              message={
                isProfileCached
                  ? "Offline — showing your saved hunter name. Quest updates need a connection."
                  : "Offline — profile and reminder settings stay on this device."
              }
            />
          ) : null}

          <Text variant="heading" style={styles.title}>
            Profile
          </Text>

          <View style={styles.card}>
            <Text style={styles.label}>Hunter</Text>
            <Text style={styles.value}>{username ?? "Player"}</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>Daily Quest Reminder</Text>
                <Text style={styles.rowSub}>
                  Get a daily notification at 8:00 PM to complete your quests.
                </Text>
              </View>
              <Switch
                value={remindersEnabled}
                onValueChange={(v) => void toggleReminders(v)}
                disabled={loadingReminder}
                trackColor={{ false: colors.border, true: colors.neon }}
                thumbColor={colors.text}
              />
            </View>
          </View>

          <QuestTargetsCard />

          <AppUpdateCard />

          <Button title="Log Out" onPress={() => void logout()} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: spacing.xl },
  title: { marginBottom: spacing.lg },
  card: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  label: {
    color: colors.textMuted,
    ...typography.small,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: spacing.xs,
  },
  value: { color: colors.gold, ...typography.heading },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  rowText: { flex: 1 },
  rowTitle: { color: colors.text, fontWeight: "600", marginBottom: 4 },
  rowSub: { color: colors.textMuted, ...typography.small },
});

