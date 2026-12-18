import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme";

const iconMap = {
  today: "flash-outline",
  stats: "bar-chart-outline",
  leaderboard: "trophy-outline",
  items: "grid-outline",
  sage: "sparkles-outline",
  profile: "person-outline",
} as const;

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarActiveTintColor: colors.gold,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      {(
        Object.keys(iconMap) as (keyof typeof iconMap)[]
      ).map((name) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title: name.charAt(0).toUpperCase() + name.slice(1),
            tabBarIcon: ({ color, size }) => (
              <Ionicons name={iconMap[name]} size={size} color={color as string} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
