import { StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "./AuthProvider";
import { QuestSyncProvider } from "./QuestSyncProvider";
import { ThemeProvider } from "./ThemeProvider";

/**
 * Provider order matters:
 * SafeArea (layout) → Theme (styling) → Auth (data + guards)
 */
export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <QuestSyncProvider>{children}</QuestSyncProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export const styles = StyleSheet.create({});
