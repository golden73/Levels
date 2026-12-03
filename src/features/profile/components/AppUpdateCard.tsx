import { useEffect } from "react";
import { Alert, Platform, StyleSheet, View } from "react-native";
import * as Updates from "expo-updates";
import { Button } from "../../../shared/components/ui/Button";
import { Text } from "../../../shared/components/ui/Text";
import { useIsOnline } from "../../../shared/hooks/useIsOnline";
import { colors, spacing, typography } from "../../../theme";
import {
  useAppUpdate,
  type AppUpdateStatus,
} from "../hooks/useAppUpdate";

const SHOW_UPDATE_CARD_IN_DEV =
  process.env.EXPO_PUBLIC_SHOW_UPDATE_CARD === "1";

function getStatusLine(status: AppUpdateStatus, progress: number): string {
  switch (status) {
    case "downloading":
      return `Downloading update… ${Math.round(progress * 100)}%`;
    case "ready":
      return "Update downloaded. Restart to apply.";
    case "available":
      return "A new version is ready to download.";
    case "checking":
      return "Checking for updates…";
    case "up-to-date":
      return "You're on the latest version.";
    case "idle":
    default:
      return "Check for the latest version.";
  }
}

function getButtonTitle(status: AppUpdateStatus): string {
  switch (status) {
    case "downloading":
      return "Downloading…";
    case "ready":
      return "Restart App";
    case "available":
      return "Update Now";
    case "checking":
      return "Checking…";
    case "up-to-date":
    case "idle":
    default:
      return "Check for Updates";
  }
}

export function AppUpdateCard() {
  const {
    status,
    progress,
    error,
    appVersion,
    check,
    download,
    restart,
  } = useAppUpdate();
  const { isOffline } = useIsOnline();

  useEffect(() => {
    if (error) Alert.alert("Update failed", error);
  }, [error]);

  if (Platform.OS === "web") return null;
  if (!Updates.isEnabled) return null;
  if (__DEV__ && !SHOW_UPDATE_CARD_IN_DEV) return null;

  const busy = status === "checking" || status === "downloading";
  const offlineBlocked = isOffline && status !== "ready";
  const disabled = busy || offlineBlocked;

  const onPress = () => {
    if (status === "ready") {
      Alert.alert(
        "Restart to update",
        "The app will close and reopen to apply the update.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Restart", onPress: () => void restart() },
        ],
      );
      return;
    }
    if (status === "available") {
      void download();
      return;
    }
    void check();
  };

  return (
    <View style={styles.card}>
      <Text style={styles.label}>APP VERSION</Text>
      <Text style={styles.value}>{appVersion ?? "—"}</Text>
      <Text style={styles.status} accessibilityLiveRegion="polite">
        {getStatusLine(status, progress)}
      </Text>

      {offlineBlocked ? (
        <Text style={styles.offline}>
          Connect to the internet to check for updates.
        </Text>
      ) : null}

      <Button
        variant="ghost"
        title={getButtonTitle(status)}
        onPress={onPress}
        loading={busy}
        disabled={disabled}
        style={styles.button}
        accessibilityState={{ busy, disabled }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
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
  status: {
    color: colors.textMuted,
    ...typography.small,
    marginTop: spacing.sm,
  },
  offline: {
    color: colors.warning,
    ...typography.small,
    marginTop: spacing.sm,
  },
  button: { marginVertical: 0, marginTop: spacing.md },
});
