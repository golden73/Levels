import { useEffect, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from "react-native";
import { router } from "expo-router";
import { Screen } from "../../shared/components/layout/Screen";
import { Button } from "../../shared/components/ui/Button";
import { Text } from "../../shared/components/ui/Text";
import { OfflineBanner } from "../../shared/components/system/OfflineBanner";
import { useIsOnline } from "../../shared/hooks/useIsOnline";
import {
  ACCOUNT_DELETION_URL,
  PRIVACY_POLICY_URL,
} from "../../config/links";
import { useAuthStore } from "../../features/auth";
import {
  AppUpdateCard,
  HunterCosmeticsCard,
  QuestTargetsCard,
} from "../../features/profile";
import {
  getDailyQuestReminderEnabled,
  setDailyQuestReminderEnabled,
} from "../../services/notifications/notifications";
import { colors, spacing, typography } from "../../theme";

export default function ProfileScreen() {
  const username = useAuthStore((s) => s.username);
  const isProfileCached = useAuthStore((s) => s.isProfileCached);
  const logout = useAuthStore((s) => s.logout);
  const deleteAccount = useAuthStore((s) => s.deleteAccount);
  const { isOnline } = useIsOnline();
  const [remindersEnabled, setRemindersEnabled] = useState(false);
  const [loadingReminder, setLoadingReminder] = useState(true);
  const [deletingAccount, setDeletingAccount] = useState(false);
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

  const runDeleteAccount = async () => {
    setDeletingAccount(true);
    const ok = await deleteAccount();
    setDeletingAccount(false);
    if (!ok) {
      Alert.alert(
        "Couldn't delete account",
        useAuthStore.getState().error ?? "Please try again.",
      );
    }
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      "Are you absolutely sure?",
      "There is no undo. Your account, progress, items, and exam records will be permanently deleted.",
      [
        { text: "Keep account", style: "cancel" },
        {
          text: "Delete forever",
          style: "destructive",
          onPress: () => void runDeleteAccount(),
        },
      ],
    );
  };

  const requestDeleteAccount = () => {
    Alert.alert(
      "Delete account?",
      "This permanently deletes your hunter, quest history, items, and exam records.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Continue",
          style: "destructive",
          onPress: confirmDeleteAccount,
        },
      ],
    );
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 80 : 0}
      >
        <ScrollView
          automaticallyAdjustKeyboardInsets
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

          <HunterCosmeticsCard />

          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>Daily Quest Reminder</Text>
                <Text style={styles.rowSub}>
                  Get a reminder at 8:00 PM Monday–Saturday. Sunday is full rest.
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

          <Button
            title="Log Out"
            onPress={() => {
              void (async () => {
                await logout();
                router.replace("/(auth)/login");
              })();
            }}
          />

          <View style={styles.card}>
            <Text style={styles.label}>Legal</Text>
            <Pressable
              onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
              hitSlop={6}
              accessibilityRole="link"
            >
              <Text style={styles.link}>Privacy Policy</Text>
            </Pressable>
            <Pressable
              onPress={() => void Linking.openURL(ACCOUNT_DELETION_URL)}
              hitSlop={6}
              accessibilityRole="link"
            >
              <Text style={styles.link}>Account Deletion</Text>
            </Pressable>
          </View>

          <View style={[styles.card, styles.dangerCard]}>
            <Text style={styles.dangerTitle}>Danger Zone</Text>
            <Text style={styles.rowSub}>
              Permanently delete your account, progress, items, and exam records.
              This cannot be undone.
            </Text>
            <Button
              title="Delete Account"
              variant="danger"
              loading={deletingAccount}
              disabled={isOnline !== true}
              onPress={requestDeleteAccount}
              style={styles.dangerButton}
            />
            {isOnline === false ? (
              <Text style={styles.dangerHint}>
                Connect to the internet to delete your account.
              </Text>
            ) : null}
          </View>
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
  link: {
    color: colors.systemBlue,
    paddingVertical: spacing.xs,
  },
  dangerCard: {
    borderWidth: 1,
    borderColor: "rgba(255,107,107,0.4)",
  },
  dangerTitle: {
    color: colors.danger,
    fontWeight: "700",
    marginBottom: spacing.xs,
  },
  dangerButton: { marginBottom: 0 },
  dangerHint: {
    color: colors.textMuted,
    ...typography.small,
    marginTop: spacing.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  rowText: { flex: 1 },
  rowTitle: { color: colors.text, fontWeight: "600", marginBottom: 4 },
  rowSub: { color: colors.textMuted, ...typography.small },
});

