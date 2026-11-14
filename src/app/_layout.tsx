import { View, ActivityIndicator } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppProviders } from "../providers/AppProviders";
import { useAuthStore } from "../features/auth";
import { colors } from "../theme";

function Splash() {
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ActivityIndicator style={{ flex: 1 }} color={colors.gold} />
    </View>
  );
}

function RootNavigator() {
  const isReady = useAuthStore((s) => s.isReady);

  if (!isReady) return <Splash />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}

/**
 * Providers must ALWAYS be mounted (they hydrate the session and set `isReady`).
 * The splash is shown inside, never instead of them.
 */
export default function RootLayout() {
  return (
    <AppProviders>
      <StatusBar style="light" />
      <RootNavigator />
    </AppProviders>
  );
}
