import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { router } from "expo-router";
import { Screen } from "../../shared/components/layout/Screen";
import { Button } from "../../shared/components/ui/Button";
import { Text } from "../../shared/components/ui/Text";
import { QuestTargetsCard } from "../../features/profile";
import { useAuthStore } from "../../features/auth";
import { colors, spacing } from "../../theme";

/** First-run setup: pick daily targets once (allowed any day on account creation). */
export default function OnboardingScreen() {
  const username = useAuthStore((s) => s.username);
  const logout = useAuthStore((s) => s.logout);

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          overScrollMode="never"
          bounces={false}
          alwaysBounceVertical={false}
        >
          <View style={styles.header}>
            <Text style={styles.title}>CONFIGURE</Text>
            <Text style={styles.divider}>━━━━━━━━</Text>
            <Text variant="body" style={styles.subtitle}>
              Hunter {username ?? "Player"}, set the four daily targets that
              define a completed quest.
            </Text>
            <Text variant="small" style={styles.hint}>
              Saturday automatically uses half these targets. Sunday is full rest.
            </Text>
          </View>

          <QuestTargetsCard
            mode="onboarding"
            onComplete={() => router.replace("/(tabs)/today")}
          />

          <Button
            title="Log Out"
            variant="ghost"
            onPress={() => {
              void (async () => {
                await logout();
                router.replace("/(auth)/login");
              })();
            }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: spacing.xl },
  header: { marginBottom: spacing.lg },
  title: { color: colors.gold, fontSize: 32, fontWeight: "800", letterSpacing: 3 },
  divider: { color: colors.gold, letterSpacing: 2, marginVertical: spacing.sm },
  subtitle: { color: colors.text, lineHeight: 22 },
  hint: { color: colors.textMuted, marginTop: spacing.xs, lineHeight: 18 },
});
