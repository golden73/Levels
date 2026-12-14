import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "../ui/Text";
import { colors, spacing, typography } from "../../../theme";

/** Small, consistent placeholder for screens with no data yet. */
export function EmptyState({
  title,
  message,
  icon = "sparkles-outline",
}: {
  title: string;
  message: string;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <View style={styles.container}>
      <Ionicons name={icon} size={24} color={colors.textMuted} />
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    paddingVertical: spacing.lg,
    gap: spacing.xs,
  },
  title: { color: colors.text, fontWeight: "700" },
  message: {
    color: colors.textMuted,
    ...typography.small,
    textAlign: "center",
    lineHeight: 18,
  },
});
