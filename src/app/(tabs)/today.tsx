import {
  Animated,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useCallback, useEffect, useState } from "react";
import { Screen } from "../../shared/components/layout/Screen";
import { Text } from "../../shared/components/ui/Text";
import { Button } from "../../shared/components/ui/Button";
import { useToday } from "../../features/level/hooks/useToday";
import { colors, spacing, typography } from "../../theme";

export default function TodayScreen() {
  const {
    quests,
    toggleQuest,
    setQuestValue,
    submitQuests,
    level,
    username,
    isLoading,
    isSaving,
    error,
    refresh,
  } = useToday();

  const [xpAnim] = useState(() => new Animated.Value(0));
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  // Animate the XP bar whenever level data changes
  useEffect(() => {
    Animated.timing(xpAnim, {
      toValue: level.xp_percent,
      duration: 600,
      useNativeDriver: false,
    }).start();
  }, [level.xp_percent, xpAnim]);

  const width = xpAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ["0%", "100%"],
  });

  if (isLoading) {
    return (
      <Screen>
        <Text style={styles.center}>Loading the System...</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor={colors.gold}
          />
        }
      >
        {/* Level card */}
        <View style={styles.levelCard}>
          <Text style={styles.welcome}>Welcome, {username}</Text>
          <Text style={styles.levelText}>Level {level.level}</Text>
          <View style={styles.xpBg}>
            <Animated.View style={[styles.xpFill, { width }]} />
          </View>
          <Text style={styles.xpLabel}>
            {Number(level.exp_within_level).toFixed(1)} /{" "}
            {Number(level.exp_needed_to_clear_level).toFixed(1)} EXP
          </Text>
        </View>

        {/* Daily quest checklist */}
        <Text variant="heading" style={styles.questHeading}>
          Daily Quest: Strength Training
        </Text>
        <View style={styles.questList}>
          {quests.map((quest) => (
            <Pressable
              key={quest.key}
              style={[styles.questRow, quest.done && styles.questDone]}
              onPress={() => toggleQuest(quest.key)}
            >
              <View style={[styles.checkbox, quest.done && styles.checkboxOn]}>
                {quest.done ? <Text style={styles.checkMark}>✓</Text> : null}
              </View>
              <Text style={styles.questLabel}>{quest.label}</Text>
              <TextInput
                style={styles.questInput}
                placeholder="reps"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                value={quest.value}
                onChangeText={(v) => setQuestValue(quest.key, v)}
              />
            </Pressable>
          ))}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button
          title={isSaving ? "Saving..." : "COMPLETE QUEST"}
          loading={isSaving}
          onPress={() => void submitQuests()}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: spacing.xl },
  center: { textAlign: "center", marginTop: spacing.xl },
  levelCard: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    alignItems: "center",
  },
  welcome: { color: colors.textMuted, ...typography.small },
  levelText: {
    color: colors.gold,
    ...typography.title,
    marginVertical: spacing.sm,
  },
  xpBg: {
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.surface,
    width: "100%",
    marginVertical: spacing.sm,
    overflow: "hidden",
  },
  xpFill: {
    height: "100%",
    backgroundColor: colors.gold,
    borderRadius: 6,
  },
  xpLabel: { color: colors.textMuted, ...typography.small },
  questHeading: { marginBottom: spacing.md },
  questList: { gap: spacing.sm },
  questRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceLight,
    borderRadius: 10,
    borderLeftWidth: 4,
    borderLeftColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  questDone: { borderLeftColor: colors.neon },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.textMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxOn: { borderColor: colors.neon, backgroundColor: "rgba(0,255,204,0.15)" },
  checkMark: { color: colors.neon, fontWeight: "700" },
  questLabel: { flex: 1 },
  questInput: {
    width: 80,
    backgroundColor: colors.surface,
    borderRadius: 6,
    color: colors.text,
    paddingVertical: 6,
    paddingHorizontal: 10,
    textAlign: "right",
  },
  error: { color: "#ff6b6b", textAlign: "center", marginTop: spacing.md },
});
