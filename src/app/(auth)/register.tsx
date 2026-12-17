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
import { useAuthStore } from "../../features/auth";
import { registerSchema, type RegisterInput } from "../../features/auth/schemas";
import { useQuestSettingsStore } from "../../features/level";
import { colors, spacing } from "../../theme";

export default function RegisterScreen() {
  const register = useAuthStore((s) => s.register);
  const storeError = useAuthStore((s) => s.error);
  const isLoading = useAuthStore((s) => s.isLoading);
  const { isOnline } = useIsOnline();

  const [form, setForm] = useState<RegisterInput>({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [validationError, setValidationError] = useState<string | null>(null);

  const update = (key: keyof RegisterInput) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const error = validationError ?? storeError;

  const handleRegister = async () => {
    setValidationError(null);
    const parsed = registerSchema.safeParse(form);
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    const ok = await register(
      parsed.data.email,
      parsed.data.password,
      parsed.data.username,
    );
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
            <OfflineBanner message="Offline — connect to the internet to create an account." />
          ) : null}

          <View style={styles.header}>
            <Text style={styles.title}>AWAKEN</Text>
            <Text style={styles.divider}>━━━━━━━━</Text>
            <Text variant="body" style={styles.subtitle}>
              Create your account and begin leveling up.
            </Text>
          </View>

          <View style={styles.form}>
            <Input
              label="Hunter Name"
              placeholder="Your username"
              autoCapitalize="none"
              value={form.username}
              onChangeText={update("username")}
              onFocus={() => setValidationError(null)}
            />
            <Input
              label="Email"
              placeholder="hunter@levels.app"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              value={form.email}
              onChangeText={update("email")}
            />
            <Input
              label="Password"
              placeholder="At least 6 characters"
              secure
              value={form.password}
              onChangeText={update("password")}
            />
            <Input
              label="Confirm Password"
              placeholder="Repeat password"
              secure
              value={form.confirmPassword}
              onChangeText={update("confirmPassword")}
            />

            {error ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>⚠ {error}</Text>
              </View>
            ) : null}

            <Button
              title={isLoading ? "AWAKENING..." : "SIGN UP"}
              loading={isLoading}
              disabled={isLoading || isOnline !== true}
              onPress={() => void handleRegister()}
            />

            <Link href="/(auth)/login" asChild>
              <Button title="ALREADY AWAKENED" variant="ghost" style={styles.linkButton} />
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: "center", paddingVertical: spacing.lg },
  header: { alignItems: "center", marginBottom: spacing.lg },
  title: {
    color: colors.neon,
    fontSize: 32,
    fontWeight: "700",
    letterSpacing: 8,
    textShadowColor: colors.neon,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  divider: { color: colors.neon, opacity: 0.4, marginTop: spacing.sm, fontSize: 10 },
  subtitle: {
    color: colors.textMuted,
    textAlign: "center",
    marginTop: spacing.md,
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
