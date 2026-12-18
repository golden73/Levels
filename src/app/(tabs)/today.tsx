import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "../../shared/components/layout/Screen";
import { Text } from "../../shared/components/ui/Text";
import { Button } from "../../shared/components/ui/Button";
import { SystemAnnouncement } from "../../shared/components/system/SystemAnnouncement";
import { OfflineBanner } from "../../shared/components/system/OfflineBanner";
import { useToday } from "../../features/level/hooks/useToday";
import {
  isUnlocked,
  QUEST_CONFIG,
  type DailyStatus,
  type QuestKey,
  type QuestTargets,
  type RestDayMode,
} from "../../features/level";
import { colors, fonts, spacing, typography } from "../../theme";
import { getLocalDateKey, msUntilNextLocalMidnight } from "../../shared/utils/date";
import { storage } from "../../services/storage/storage";

const PENALTIES_ENABLED = false;
const NOTIFICATION_SEEN_KEY = "today.notificationSeenDate";
const NOTIFICATION_VISIBLE_MS = 6000;

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((v) => String(v).padStart(2, "0")).join(":");
}

function getQuestMeta(key: QuestKey, targets: QuestTargets) {
  const config = QUEST_CONFIG[key];
  return {
    unit: config.unit,
    target: targets[key],
    displayLabel: `${config.label} count`,
  };
}

function getCompleteTitle(
  isSaving: boolean,
  dailyStatus: DailyStatus,
  restMode: RestDayMode,
): string {
  if (restMode === "rest") return "SUNDAY REST";
  if (isSaving) return "Saving...";
  if (dailyStatus === "pending") return "QUEUED FOR SYNC";
  if (dailyStatus === "completed") return "COMPLETED TODAY";
  if (dailyStatus === "skipped") return "SKIPPED TODAY";
  return "COMPLETE QUEST";
}

export default function TodayScreen() {
  const {
    quests,
    displayTargets,
    restMode,
    toggleQuest,
    submitQuests,
    level,
    dailyStatus,
    streak,
    pendingCount,
    isLoading,
    isSaving,
    isCached,
    isOnline,
    error,
    refresh,
  } = useToday();

  const [xpAnim] = useState(() => new Animated.Value(0));
  const [refreshing, setRefreshing] = useState(false);
  const [countdownMs, setCountdownMs] = useState(msUntilNextLocalMidnight());
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const [showNotification, setShowNotification] = useState(false);
  const midnightRefreshDayRef = useRef<string | null>(null);

  const handleSubmit = useCallback(async () => {
    const result = await submitQuests();
    if (result.queued) {
      setAnnouncement("Saved offline — your quest will sync when you reconnect.");
    } else if (result.rest) {
      setAnnouncement("Sunday is a rest day. No quest is required.");
    } else if (result.ok) {
      const exp = Math.round(result.expGained * 10) / 10;
      const gold = Math.round(result.goldGained);
      const msg =
        Number.isFinite(exp) && Number.isFinite(gold)
          ? `+${exp} EXP, +${gold} gold`
          : "Quest progress saved. EXP and gold updated.";
      setAnnouncement(msg);
    } else if (result.alreadyCompleted) {
      setAnnouncement("Daily quest already completed today.");
    }
  }, [submitQuests]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  useEffect(() => {
    Animated.timing(xpAnim, {
      toValue: level.xp_percent,
      duration: 600,
      useNativeDriver: false,
    }).start();
  }, [level.xp_percent, xpAnim]);

  // Countdown to next local midnight; refresh once per local day at boundary.
  useEffect(() => {
    const tick = () => {
      const remaining = msUntilNextLocalMidnight();
      setCountdownMs(remaining);
      if (remaining <= 1000) {
        const today = getLocalDateKey();
        if (midnightRefreshDayRef.current !== today) {
          midnightRefreshDayRef.current = today;
          void refresh();
        }
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  // Show the daily strip at most once per local day, then hide it again.
  useEffect(() => {
    void (async () => {
      const today = getLocalDateKey();
      const seen = await storage.get<string>(NOTIFICATION_SEEN_KEY);
      if (seen !== today) {
        setShowNotification(true);
        await storage.set(NOTIFICATION_SEEN_KEY, today);
      }
    })();
  }, []);

  useEffect(() => {
    if (!showNotification || isLoading) return;
    const id = setTimeout(
      () => setShowNotification(false),
      NOTIFICATION_VISIBLE_MS,
    );
    return () => clearTimeout(id);
  }, [isLoading, showNotification]);

  const width = xpAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ["0%", "100%"],
  });

  const completeCount = quests.filter((quest) => quest.done).length;
  const totalCount = quests.length;
  const allQuestsComplete = totalCount > 0 && completeCount === totalCount;
  const showStreak = isUnlocked("todayStreakBadge", level.level);
  // No urgency once the day is locked or resting.
  const urgent =
    dailyStatus === "none" &&
    restMode !== "rest" &&
    countdownMs < 2 * 60 * 60 * 1000;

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
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 80 : 0}
      >
        <ScrollView
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          overScrollMode="never"
          bounces={false}
          alwaysBounceVertical={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void onRefresh()}
              tintColor={colors.gold}
            />
          }
        >
          {isOnline === false ? (
            <OfflineBanner
              message={
                isCached
                  ? "Offline — showing saved quest data. Connect to sync updates."
                  : "Offline — connect to load your quests."
              }
            />
          ) : null}

          {restMode === "rest" ? (
            <View style={styles.restBanner}>
              <Text style={styles.restBannerTitle}>SUNDAY REST</Text>
              <Text style={styles.restBannerText}>
                No quests, EXP, or gold today. Your streak is protected and
                Sunday does not count toward WILL.
              </Text>
            </View>
          ) : restMode === "half" ? (
            <View style={styles.restBanner}>
              <Text style={styles.restBannerTitle}>SATURDAY HALF DAY</Text>
              <Text style={styles.restBannerText}>
                All four targets are at 50% and rewards are halved. Complete
                them to keep your streak alive.
              </Text>
            </View>
          ) : null}

          {pendingCount > 0 ? (
            <Text style={styles.pendingHint}>
              {pendingCount} quest {pendingCount === 1 ? "day" : "days"} waiting
              to sync.
            </Text>
          ) : null}

          {showNotification ? (
            <Pressable
              style={styles.notificationStrip}
              onPress={() => setShowNotification(false)}
              accessibilityRole="button"
              accessibilityLabel="Dismiss daily quest notification"
            >
              <Ionicons name="notifications-outline" size={16} color={colors.systemBlue} />
              <Text style={styles.notificationText} numberOfLines={1}>
                Daily quest: Strength training has arrived.
              </Text>
              <Ionicons name="close" size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}

          <View style={styles.statusCard}>
            <View style={styles.statusTop}>
              <View style={styles.statusLeft}>
                <Text style={styles.welcome}>Player</Text>
                <Text style={styles.levelText}>Level {level.level}</Text>
              </View>
              <View style={styles.statusRight} />
            </View>

            <View style={styles.xpBg}>
              <Animated.View style={[styles.xpFill, { width }]} />
            </View>
            <Text style={styles.xpLabel}>
              {Number(level.exp_within_level).toFixed(1)} /{" "}
              {Number(level.exp_needed_to_clear_level).toFixed(1)} EXP
            </Text>
            {showStreak ? (
              <View style={styles.streakRow}>
                <Text style={styles.streakText}>
                  Current streak {streak.current} · Best {streak.best}
                </Text>
              </View>
            ) : null}
          </View>

          {restMode !== "rest" ? (
            <>
              <View style={styles.questHeaderRow}>
                <Text variant="heading" style={styles.questHeading}>
                  Daily Quest
                </Text>
                <Text style={styles.questProgress}>
                  {completeCount} of {totalCount} done
                </Text>
              </View>

              <View style={styles.timerRow}>
                <Text style={styles.timerLabel}>TIME REMAINING</Text>
                <View style={styles.timerValueWrap}>
                  <Ionicons
                    name="time-outline"
                    size={16}
                    color={urgent ? colors.danger : colors.neon}
                  />
                  <Text
                    style={[styles.resetTimer, urgent && styles.resetTimerUrgent]}
                  >
                    {formatCountdown(countdownMs)}
                  </Text>
                </View>
              </View>

              <View style={styles.questList}>
                {quests.map((quest) => {
                  const meta = getQuestMeta(quest.key, displayTargets);
                  return (
                    <Pressable
                      key={quest.key}
                      style={[styles.questRow, quest.done && styles.questDone]}
                      onPress={() => toggleQuest(quest.key)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: quest.done }}
                      accessibilityLabel={quest.label}
                    >
                      <View
                        style={[styles.checkbox, quest.done && styles.checkboxOn]}
                      >
                        {quest.done ? <Text style={styles.checkMark}>✓</Text> : null}
                      </View>

                      <View style={styles.questInfo}>
                        <Text style={styles.questLabel}>{quest.label}</Text>
                      </View>

                      <View style={styles.fraction}>
                        <Text
                          style={styles.numerator}
                          accessibilityLabel={`${meta.displayLabel}: ${
                            quest.done ? meta.target : 0
                          }`}
                          accessibilityHint={`Target ${meta.target} ${meta.unit}`}
                        >
                          {quest.done ? String(meta.target) : "0"}
                        </Text>
                        <Text style={styles.fractionSlash}>/</Text>
                        <Text style={styles.denominator}>{String(meta.target)}</Text>
                      </View>

                      <Text style={styles.unitLabel}>{meta.unit}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          {PENALTIES_ENABLED && restMode !== "rest" ? (
            <View style={styles.cautionStrip}>
              <Text style={styles.cautionText}>
                Caution: failing the daily quest will result in a penalty.
              </Text>
            </View>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {restMode !== "rest" ? (
            <Button
              title={getCompleteTitle(isSaving, dailyStatus, restMode)}
              loading={isSaving}
              onPress={() => void handleSubmit()}
              disabled={
                dailyStatus !== "none" || !allQuestsComplete || isSaving
              }
              style={styles.submitBtn}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: spacing.xl },
  center: { textAlign: "center", marginTop: spacing.xl },
  restBanner: {
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: 10,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  restBannerTitle: {
    color: colors.warning,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: spacing.xs,
  },
  restBannerText: { color: colors.textMuted, ...typography.small, lineHeight: 18 },
  pendingHint: {
    color: colors.systemBlue,
    ...typography.small,
    marginBottom: spacing.md,
  },
  streakRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
  },
  streakText: { color: colors.neon, ...typography.small },
  notificationStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surfaceLight,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  notificationText: {
    flex: 1,
    color: colors.text,
    ...typography.small,
  },
  statusCard: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  statusTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  statusLeft: { flex: 1 },
  statusRight: { alignItems: "flex-end", gap: spacing.xs },
  welcome: { color: colors.textMuted, ...typography.small },
  levelText: {
    color: colors.gold,
    fontSize: 32,
    fontWeight: "800",
    marginTop: spacing.xs,
  },
  xpBg: {
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.surface,
    width: "100%",
    overflow: "hidden",
  },
  xpFill: {
    height: "100%",
    backgroundColor: colors.gold,
    borderRadius: 6,
  },
  xpLabel: {
    color: colors.textMuted,
    fontFamily: fonts.mono,
    fontSize: 12,
    marginTop: spacing.sm,
  },
  questHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.xs,
  },
  questHeading: { marginBottom: 0 },
  questProgress: { color: colors.textMuted, ...typography.small },
  timerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  timerLabel: { color: colors.textMuted, ...typography.small, letterSpacing: 1 },
  timerValueWrap: { flexDirection: "row", alignItems: "center", gap: 6 },
  resetTimer: {
    color: colors.neon,
    fontSize: 16,
    fontWeight: "700",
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
    gap: spacing.sm,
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
  questInfo: { flex: 1 },
  questLabel: { color: colors.text, fontWeight: "500" },
  fraction: {
    width: 96,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 4,
  },
  numerator: {
    minWidth: 24,
    color: colors.text,
    textAlign: "right",
  },
  fractionSlash: { color: colors.textMuted },
  denominator: { color: colors.textMuted },
  unitLabel: {
    width: 44,
    color: colors.textMuted,
    ...typography.small,
  },
  cautionStrip: {
    backgroundColor: colors.dangerMuted,
    borderColor: colors.danger,
    borderWidth: 1,
    borderRadius: 10,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  cautionText: { color: colors.danger, ...typography.small },
  error: { color: colors.danger, textAlign: "center", marginTop: spacing.md },
  submitBtn: { marginTop: spacing.lg },
});
