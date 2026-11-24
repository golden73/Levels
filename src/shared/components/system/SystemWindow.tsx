import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, fonts, spacing } from "../../../theme";
import { Text } from "../ui/Text";

interface SystemWindowProps {
  title?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function SystemWindow({ title, right, children, style }: SystemWindowProps) {
  return (
    <View style={[styles.container, style]}>
      {title ? (
        <View style={styles.titleBar}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {right ? <View style={styles.right}>{right}</View> : null}
        </View>
      ) : null}
      <View style={styles.body}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.system.fill,
    borderWidth: 1,
    borderColor: colors.system.border,
    borderRadius: 2,
    overflow: "hidden",
    shadowColor: colors.system.border,
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  titleBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    backgroundColor: colors.system.titleBg,
    borderBottomWidth: 1,
    borderBottomColor: colors.system.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  title: {
    flex: 1,
    color: colors.system.text,
    fontFamily: fonts.mono,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  right: {
    alignItems: "flex-end",
  },
  body: {
    padding: spacing.md,
  },
});
