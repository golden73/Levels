import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Link, router } from "expo-router";
import { Text } from "../../shared/components/ui/Text";
import { Button } from "../../shared/components/ui/Button";
import { Input } from "../../shared/components/ui/Input";
import { Screen } from "../../shared/components/layout/Screen";
import { OfflineBanner } from "../../shared/components/system/OfflineBanner";
import { useIsOnline } from "../../shared/hooks/useIsOnline";
import { useLogin } from "../../features/auth/hooks/useLogin";
import { useQuestSettingsStore } from "../../features/level";
import { colors, spacing } from "../../theme";

export default function LoginScreen() {
  const { submit, isLoading, error, clearError } = useLogin();
  const { isOnline } = useIsOnline();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = async () => {
    const ok = await submit({ email, password });
    if (!ok) return;
    const onboardingComplete =
      useQuestSettingsStore.getState().onboardingComplete;
    router.replace(
      onboardingComplete ? "/(tabs)/today" : "/(auth)/onboarding",
    );
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flex}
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
          {isOnline === false ? (
            <OfflineBanner message="Offline — connect to the internet to sign in." />
          ) : null}

          {/* "System" branding */}
          <View style={styles.header}>
            <Text style={styles.title}>SYSTEM</Text>
            <Text style={styles.divider}>━━━━━━━━</Text>
            <Text variant="body" style={styles.subtitle}>
              You have acquired the habit-building system.
            </Text>
            <Text variant="small" style={styles.hint}>
              Sign in to receive your Daily Quest.
            </Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            <Input
              label="Email"
              placeholder="hunter@levels.app"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              onFocus={clearError}
            />
            <Input
              label="Password"
              placeholder="••••••••"
              secure
              value={password}
              onChangeText={setPassword}
              onFocus={clearError}
            />

            {error ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>⚠ {error}</Text>
              </View>
            ) : null}

            <Button
              title={isLoading ? "CONNECTING..." : "LOGIN"}
              loading={isLoading}
              disabled={isLoading || isOnline !== true}
              onPress={() => void handleLogin()}
            />

            <Link href="/(auth)/register" asChild>
              <Button title="CREATE ACCOUNT" variant="ghost" style={styles.linkButton} />
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: "center", paddingVertical: spacing.xl },
  header: { alignItems: "center", marginBottom: spacing.xl },
  title: {
    color: colors.gold,
    fontSize: 36,
    fontWeight: "700",
    letterSpacing: 8,
    textShadowColor: colors.gold,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  divider: { color: colors.goldDim, marginTop: spacing.sm, fontSize: 10 },
  subtitle: {
    color: colors.text,
    textAlign: "center",
    marginTop: spacing.md,
    maxWidth: 280,
  },
  hint: {
    color: colors.textMuted,
    textAlign: "center",
    marginTop: spacing.xs,
  },
  form: { width: "100%" },
  linkButton: { marginTop: spacing.md },
  errorBanner: {
    backgroundColor: colors.dangerMuted,
    borderColor: colors.danger,
    borderWidth: 1,
    borderRadius: 8,
    padding: spacing.sm + 2,
    marginVertical: spacing.sm,
  },
  errorText: { color: colors.danger, textAlign: "center", fontSize: 13 },
});
