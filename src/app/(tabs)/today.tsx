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
import { useFocusEffect } from "expo-router";
import { Screen } from "../../shared/components/layout/Screen";
import { Text } from "../../shared/components/ui/Text";
import { Button } from "../../shared/components/ui/Button";
import { SystemAnnouncement } from "../../shared/components/system/SystemAnnouncement";
import { useToday } from "../../features/level/hooks/useToday";
import { colors, spacing, typography } from "../../theme";
import { msUntilNextLocalMidnight } from "../../shared/utils/date";

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}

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
    applyPendingTargets,
  } = useToday();

  const [xpAnim] = useState(() => new Animated.Value(0));
  const [refreshing, setRefreshing] = useState(false);
  const [countdownMs, setCountdownMs] = useState(msUntilNextLocalMidnight());
  const [announcement, setAnnouncement] = useState<string | null>(null);

  const handleSubmit = useCallback(async () => {
    const ok = await submitQuests();
    if (ok) setAnnouncement("Quest progress saved. EXP and gold updated.");
  }, [submitQuests]);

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

  // Countdown to next daily quest reset (local midnight, device timezone)
  useEffect(() => {
    const tick = () => {
      const remaining = msUntilNextLocalMidnight();
      setCountdownMs(remaining);
      if (remaining <= 1000) {
        void refresh();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      void applyPendingTargets();
    }, [applyPendingTargets]),
  );

  const width = xpAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ["0%", "100%"],
  });

  const allQuestsComplete =
    quests.length > 0 &&
    quests.every(
      (quest) =>
        quest.done && quest.value.trim() !== "" && Number(quest.value) > 0,
    );

  if (isLoading) {
    return (
      <Screen>
        <Text style={styles.center}>Loading the System...</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <SystemAnnouncement
        visible={!!announcement}
        title="Quest Update"
        message={announcement ?? ""}
        variant="banner"
        onDismiss={() => setAnnouncement(null)}
      />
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
        <Text
          style={[
            styles.resetTimer,
            countdownMs < 2 * 60 * 60 * 1000 && styles.resetTimerUrgent,
          ]}
        >
          Resets in {formatCountdown(countdownMs)}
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
                placeholder={quest.key === "steps" ? "steps" : "reps"}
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
          onPress={() => void handleSubmit()}
          disabled={!allQuestsComplete || isSaving}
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
  questHeading: { marginBottom: spacing.xs },
  resetTimer: {
    color: colors.neon,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: spacing.md,
  },
  resetTimerUrgent: {
    color: colors.danger,
  },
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
  checkboxOn: { borderColor: colors.neon, backgroundColor: colors.successMuted },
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
  error: { color: colors.danger, textAlign: "center", marginTop: spacing.md },
});
