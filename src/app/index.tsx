import { Redirect } from "expo-router";
import { useAuthStore } from "../features/auth";
import { useQuestSettingsStore } from "../features/level";

/** Entry route — session and first-run setup decide the destination. */
export default function Index() {
  const userId = useAuthStore((s) => s.userId);
  const isReady = useAuthStore((s) => s.isReady);
  const hydrated = useQuestSettingsStore((s) => s.hydrated);
  const onboardingComplete = useQuestSettingsStore((s) => s.onboardingComplete);

  if (!isReady || !hydrated) return null;
  if (!userId) return <Redirect href="/(auth)/login" />;
  if (!onboardingComplete) return <Redirect href="/(auth)/onboarding" />;
  return <Redirect href="/(tabs)/today" />;
}
