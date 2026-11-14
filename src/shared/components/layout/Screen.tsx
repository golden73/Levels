import { StyleSheet, View, type ViewStyle, type StyleProp } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "../../../theme";

interface ScreenProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Base screen wrapper: safe area + themed background. */
export function Screen({ children, style }: ScreenProps) {
  return (
    <SafeAreaView style={[styles.container, style]} edges={["top", "left", "right"]}>
      <View style={styles.inner}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  inner: { flex: 1, padding: 16 },
});
