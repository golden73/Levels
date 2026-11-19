import { useEffect } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { Text } from "../ui/Text";
import { colors, spacing, typography } from "../../../theme";

type Variant = "banner" | "modal";

interface Props {
  visible: boolean;
  title: string;
  message: string;
  variant?: Variant;
  onDismiss: () => void;
  /** Auto-dismiss in ms for banner variant (default 2500). */
  duration?: number;
}

export function SystemAnnouncement({
  visible,
  title,
  message,
  variant = "banner",
  onDismiss,
  duration = 2500,
}: Props) {
  useEffect(() => {
    if (!visible || variant !== "banner") return;
    const id = setTimeout(onDismiss, duration);
    return () => clearTimeout(id);
  }, [visible, variant, duration, onDismiss]);

  if (!visible) return null;

  if (variant === "modal") {
    return (
      <Modal transparent visible={visible} animationType="fade" onRequestClose={onDismiss}>
        <Pressable style={styles.modalOverlay} onPress={onDismiss}>
          <View style={styles.modalCard}>
            <Text style={styles.systemLabel}>[SYSTEM]</Text>
            <Text style={styles.modalTitle}>{title}</Text>
            <Text style={styles.modalMessage}>{message}</Text>
            <Text style={styles.tapHint}>Tap to continue</Text>
          </View>
        </Pressable>
      </Modal>
    );
  }

  return (
    <View pointerEvents="box-none" style={styles.bannerWrap}>
      <Pressable style={styles.banner} onPress={onDismiss}>
        <Text style={styles.systemLabel}>[SYSTEM]</Text>
        <Text style={styles.bannerTitle}>{title}</Text>
        <Text style={styles.bannerMessage} numberOfLines={2}>
          {message}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bannerWrap: {
    position: "absolute",
    top: spacing.lg,
    left: spacing.md,
    right: spacing.md,
    zIndex: 50,
  },
  banner: {
    backgroundColor: "rgba(16,24,40,0.96)",
    borderWidth: 1,
    borderColor: "rgba(0,212,255,0.5)",
    borderRadius: 12,
    padding: spacing.md,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  systemLabel: {
    color: colors.systemBlue,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
    marginBottom: 4,
  },
  bannerTitle: { color: colors.text, fontWeight: "700", marginBottom: 2 },
  bannerMessage: { color: colors.textMuted, ...typography.small },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.modalOverlay,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  modalCard: {
    width: "100%",
    backgroundColor: colors.background,
    borderWidth: 2,
    borderColor: colors.systemBlue,
    borderRadius: 14,
    padding: spacing.xl,
    alignItems: "center",
  },
  modalTitle: {
    color: colors.text,
    ...typography.heading,
    textAlign: "center",
    marginBottom: spacing.sm,
  },
  modalMessage: {
    color: colors.textMuted,
    ...typography.body,
    textAlign: "center",
    lineHeight: 20,
  },
  tapHint: {
    color: colors.systemBlue,
    ...typography.small,
    marginTop: spacing.lg,
    letterSpacing: 1,
  },
});
