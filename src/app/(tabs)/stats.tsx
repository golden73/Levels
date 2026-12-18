import {
  Animated,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "../../shared/components/layout/Screen";
import { Text } from "../../shared/components/ui/Text";
import { SystemWindow } from "../../shared/components/system/SystemWindow";
import { OfflineBanner } from "../../shared/components/system/OfflineBanner";
import { EmptyState } from "../../shared/components/system/EmptyState";
import { useIsOnline } from "../../shared/hooks/useIsOnline";
import { useStats } from "../../features/stats/hooks/useStats";
import {
  statValuesForLevel,
  willStatForCompletedDays,
} from "../../features/stats";
import { getHunterTitle } from "../../features/profile";
import {
  ExamsCard,
  intStatForExp,
  totalIntExp,
  useExams,
} from "../../features/exams";
import { isUnlocked, UNLOCKS } from "../../features/level/unlocks";
import { getLocalDateKey } from "../../shared/utils/date";
import { sageResponseSchema, type SageResponse } from "../../features/ai/schemas";
import { storage } from "../../services/storage/storage";
import { colors, fonts, spacing, typography } from "../../theme";

type DisplayStatKey = "STR" | "END" | "INT" | "WILL";

interface StatDef {
  key: DisplayStatKey;
  name: string;
  categories: string[];
  color: string;
}

const STATS: StatDef[] = [
  { key: "STR", name: "Strength", categories: ["pushups", "situps", "squats"], color: colors.gold },
  { key: "END", name: "Endurance", categories: ["steps"], color: colors.gold },
  { key: "INT", name: "Intelligence", categories: [], color: colors.neon },
  { key: "WILL", name: "Willpower", categories: [], color: colors.neon },
];

// Ranks tuned for the slower fixed growth (+1/level) and exam-based INT.
const RANK_THRESHOLDS: { letter: string; min: number }[] = [
  { letter: "S", min: 100 },
  { letter: "A", min: 60 },
  { letter: "B", min: 35 },
  { letter: "C", min: 20 },
  { letter: "D", min: 10 },
  { letter: "E", min: 0 },
];

function getRank(value: number): string {
  const v = Number(value);
  for (const t of RANK_THRESHOLDS) {
    if (v >= t.min) return t.letter;
  }
  return "E";
}

/** Distance to the next hard level (level 1 and every 10th level cost double). */
function nextHardLevel(level: number): number {
  let n = Number(level) + 1;
  while (!(n === 1 || n % 10 === 0)) n++;
  return n;
}

function shortDate(date: string): string {
  const [, m, d] = String(date).split("-");
  return `${m}/${d}`;
}

function statExpFromHistoryDay(
  day: { pushups: number; situps: number; squats: number; steps: number; intelligence: number; work: number },
  categoryKeys: string[],
): number {
  // Derive EXP using same rates as stats.api.ts
  let exp = 0;
  for (const key of categoryKeys) {
    const raw = Number(day[key as keyof typeof day] ?? 0);
    if (key === "pushups" || key === "situps" || key === "squats") exp += raw / 25;
    else if (key === "steps") exp += raw / 1600;
    else if (key === "intelligence") exp += raw * 2;
    else if (key === "work") exp += raw * 1;
  }
  return exp;
}

function getTodayHistoryDay<T extends { date: string }>(history: T[]): T | undefined {
  const today = getLocalDateKey();
  return history.find((h) => h.date === today);
}

async function readCachedDailyInsight(): Promise<SageResponse | null> {
  try {
    const key = `sage.dailyInsight:${getLocalDateKey()}`;
    const cached = await storage.get<unknown>(key);
    if (!cached) return null;
    const parsed = sageResponseSchema.safeParse(cached);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function LockedTeaser({ level }: { level: number }) {
  return (
    <View style={styles.teaserRow}>
      <Ionicons name="lock-closed" size={14} color={colors.textMuted} />
      <Text style={styles.teaserText}>Unlocks at Level {level}</Text>
    </View>
  );
}

export default function StatsScreen() {
  const { data, isLoading, isCached, error, refresh } = useStats();
  const {
    exams,
    isLoading: examsLoading,
    error: examsError,
    addExam,
    setScore,
    removeExam,
  } = useExams();
  const { isOnline } = useIsOnline();
  const [gauge] = useState(() => new Animated.Value(0));
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDayDate, setSelectedDayDate] = useState<string | null>(null);
  const [cachedInsight, setCachedInsight] = useState<SageResponse | null>(null);

  useFocusEffect(
    useCallback(() => {
      void refresh();
      void readCachedDailyInsight().then(setCachedInsight);
    }, [refresh]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refresh(), readCachedDailyInsight().then(setCachedInsight)]);
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  const levelNum = Number(data?.level.level ?? 0);
  const xpPercent = Math.min(Number(data?.level.xp_percent ?? 0), 100);

  useEffect(() => {
    Animated.timing(gauge, {
      toValue: xpPercent,
      duration: 700,
      useNativeDriver: false,
    }).start();
  }, [gauge, xpPercent]);

  const gaugeWidth = gauge.interpolate({
    inputRange: [0, 100],
    outputRange: ["0%", "100%"],
  });

  const history = useMemo(() => data?.history ?? [], [data?.history]);
  const completedDays = data?.completedDays ?? 0;

  const statRows = useMemo(() => {
    const todayDay = getTodayHistoryDay(history);
    const levelStats = statValuesForLevel(levelNum);
    const values: Record<DisplayStatKey, number> = {
      STR: levelStats.STR,
      END: levelStats.END,
      INT: intStatForExp(totalIntExp(exams)),
      WILL: willStatForCompletedDays(completedDays),
    };
    const rows = STATS.map((def) => {
      const value = values[def.key];
      const todayChange =
        def.categories.length > 0 && todayDay
          ? statExpFromHistoryDay(todayDay, def.categories)
          : 0;
      return { ...def, value, todayChange, rank: getRank(value) };
    });
    const max = Math.max(...rows.map((r) => r.value), 0.0001);
    const minValue = Math.min(...rows.map((r) => r.value));
    return { rows, max, minValue };
  }, [completedDays, exams, history, levelNum]);

  const historyStats = useMemo(() => {
    const maxDailyExp = Math.max(...history.map((h) => Number(h.exp)), 0.0001);
    const bestDay = history.reduce<{ date: string; exp: number } | null>((best, h) => {
      const exp = Number(h.exp);
      if (!best || exp > best.exp) return { date: h.date, exp };
      return best;
    }, null);
    const last7 = history.slice(-7);
    const prev7 = history.slice(-14, -7);
    const thisWeek = last7.reduce((s, d) => s + Number(d.exp), 0);
    const prevWeek = prev7.reduce((s, d) => s + Number(d.exp), 0);
    const weekPct =
      prevWeek > 0 ? ((thisWeek - prevWeek) / prevWeek) * 100 : thisWeek > 0 ? 100 : 0;
    return { maxDailyExp, bestDay, thisWeek, prevWeek, weekPct };
  }, [history]);

  const records = useMemo(() => {
    const bestRepsDay = history.reduce((max, d) => {
      const reps = Number(d.pushups) + Number(d.situps) + Number(d.squats);
      return Math.max(max, reps);
    }, 0);
    const bestDayExp = history.reduce((max, d) => Math.max(max, Number(d.exp)), 0);

    return [
      {
        key: "bestReps",
        label: "Best reps in a day",
        value: `${Math.round(bestRepsDay)}`,
        available: history.length > 0,
      },
      {
        key: "bestDayExp",
        label: "Best day EXP",
        value: `${bestDayExp.toFixed(1)}`,
        available: history.length > 0,
      },
    ].filter((r) => r.available);
  }, [history]);

  const selectedDay = selectedDayDate ? history.find((h) => h.date === selectedDayDate) : null;

  if (isLoading && !data) {
    return (
      <Screen>
        {isOnline === false ? (
          <OfflineBanner message="Offline — connect to load your stats." />
        ) : null}
        <Text style={styles.center}>Reading the System archive...</Text>
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen>
        {isOnline === false ? (
          <OfflineBanner message="Offline — connect to load your stats." />
        ) : null}
        <Text style={[styles.center, styles.error]}>{error ?? "No data"}</Text>
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen>
        {isOnline === false ? (
          <OfflineBanner message="Offline — connect to load your stats." />
        ) : null}
        <Text style={styles.center}>Reading the System archive...</Text>
      </Screen>
    );
  }

  const { level, totalExp } = data;
  const showSageInsight = isUnlocked("sageInsight", levelNum) && !!cachedInsight?.reply;
  const hunterTitle = getHunterTitle({
    level: levelNum,
    completedDays,
    currentStreak: data.streak.current,
    bestStreak: data.streak.best,
  });

  return (
    <Screen>
      {isOnline === false ? (
        <OfflineBanner
          message={
            isCached
              ? "Offline — showing saved stats. Connect to sync updates."
              : "Offline — connect to load your stats."
          }
        />
      ) : null}
      <ScrollView
          automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.scroll}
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
        {showSageInsight ? (
          <View style={styles.insightStrip}>
            <Ionicons name="sparkles" size={14} color={colors.systemBlue} />
            <Text style={styles.insightText} numberOfLines={2}>
              {cachedInsight?.reply}
            </Text>
          </View>
        ) : null}

        <SystemWindow style={styles.window}>
          <View style={styles.rankTop}>
            <View style={styles.rankLeft}>
              <Text style={styles.windowLabel}>Rank report</Text>
              <Text style={styles.levelBig}>Level {Number(level.level)}</Text>
              <Text style={styles.hunterTitle}>{hunterTitle.name}</Text>
            </View>
            <View style={styles.rankRight} />
          </View>

          <View style={styles.gaugeBg} accessibilityRole="progressbar" accessibilityLabel={`Level progress ${Number(level.xp_percent).toFixed(1)} percent`}>
            <Animated.View style={[styles.gaugeFill, { width: gaugeWidth }]} />
          </View>
          <Text style={styles.muted}>
            {Number(level.exp_within_level).toFixed(1)} /{" "}
            {Number(level.exp_needed_to_clear_level).toFixed(1)} EXP to next level
          </Text>
          <Text style={styles.note}>
            Next hard level:{" "}
            <Text style={styles.gold}>Level {nextHardLevel(Number(level.level))}</Text>{" "}
            (double XP)
          </Text>

          <View style={styles.divider} />
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total EXP earned</Text>
            <Text style={styles.totalValue}>{Number(totalExp).toFixed(1)}</Text>
          </View>
        </SystemWindow>

        <Text variant="heading" style={styles.section}>Stats</Text>
        <SystemWindow style={styles.window}>
          {statRows.rows.map((stat) => {
            const showTodayChange = isUnlocked("todayChange", levelNum) && stat.todayChange > 0;
            const showRank = isUnlocked("statsRankLetters", levelNum);
            const showFocus = isUnlocked("statsFocusMarker", levelNum) && stat.value === statRows.minValue && statRows.rows.length > 1;
            const widthPct = `${(stat.value / statRows.max) * 100}%`;
            return (
              <View key={stat.key} style={styles.statRow}>
                <View style={styles.statTop}>
                  <View style={styles.statNameWrap}>
                    <Text style={styles.statKey}>{stat.key}</Text>
                    <Text style={styles.statName}>{stat.name}</Text>
                    {showRank ? <View style={styles.rankChip}><Text style={styles.rankChipText}>{stat.rank}</Text></View> : null}
                    {showFocus ? <View style={styles.focusChip}><Text style={styles.focusChipText}>Focus here</Text></View> : null}
                  </View>
                  <View style={styles.statValueWrap}>
                    <Text style={[styles.statValue, { color: stat.color }]}>
                      {Number(stat.value).toFixed(1)}
                    </Text>
                    {showTodayChange ? (
                      <Text style={styles.todayChange}>+{Number(stat.todayChange).toFixed(1)}</Text>
                    ) : null}
                  </View>
                </View>
                <View
                  style={styles.barBg}
                  accessibilityRole="progressbar"
                  accessibilityLabel={`${stat.name} ${Number(stat.value).toFixed(1)} EXP${showRank ? `, rank ${stat.rank}` : ""}`}
                >
                  <View style={[styles.barFill, { width: widthPct, backgroundColor: stat.color }]} />
                </View>
                {/* Essence data not present; hidden when unavailable. */}
              </View>
            );
          })}
        </SystemWindow>

        <ExamsCard
          exams={exams}
          isLoading={examsLoading}
          error={examsError}
          onAdd={addExam}
          onScore={setScore}
          onRemove={removeExam}
        />

        <View style={styles.recordsGrid}>
          <View style={styles.recordCard}>
            <Text style={styles.recordLabel}>Current streak</Text>
            <Text style={styles.recordValue}>{data.streak.current}</Text>
          </View>
          <View style={styles.recordCard}>
            <Text style={styles.recordLabel}>Best streak</Text>
            <Text style={styles.recordValue}>{data.streak.best}</Text>
          </View>
        </View>

        <Text variant="heading" style={styles.section}>History (last 14 days)</Text>
        {isUnlocked("statsHistory", levelNum) ? (
          <SystemWindow style={styles.window}>
            <View style={styles.weekRow}>
              <Text style={styles.muted}>This week: {Number(historyStats.thisWeek).toFixed(1)} EXP</Text>
              <Text
                style={[
                  styles.weekPct,
                  { color: historyStats.weekPct >= 0 ? colors.success : colors.danger },
                ]}
              >
                {historyStats.weekPct >= 0 ? "Up" : "Down"} {Math.abs(Number(historyStats.weekPct)).toFixed(0)}%
              </Text>
            </View>

            {history.every((day) => Number(day.exp) === 0) ? (
              <EmptyState
                icon="bar-chart-outline"
                title="No activity yet"
                message="Complete a daily quest to start your history. Sundays are rest days."
              />
            ) : (
            <View style={styles.chart}>
              {history.map((day, idx) => {
                const exp = Number(day.exp);
                const height = Math.max((exp / historyStats.maxDailyExp) * 100, exp > 0 ? 6 : 2);
                const isBest = historyStats.bestDay && day.date === historyStats.bestDay.date && exp > 0;
                const isSelected = selectedDayDate === day.date;
                return (
                  <Pressable
                    key={day.date}
                    style={styles.chartCol}
                    onPress={() => setSelectedDayDate((prev) => (prev === day.date ? null : day.date))}
                    accessibilityRole="button"
                    accessibilityLabel={`${day.date}, ${exp.toFixed(1)} EXP${isBest ? ", best day" : ""}`}
                  >
                    <View style={styles.chartBarTrack}>
                      <View
                        style={[
                          styles.chartBar,
                          {
                            height: `${height}%`,
                            backgroundColor: isBest ? colors.gold : exp > 0 ? colors.neon : colors.border,
                            opacity: exp > 0 ? 1 : 0.35,
                          },
                          isSelected && styles.chartBarSelected,
                        ]}
                      />
                    </View>
                    <Text style={styles.chartLabel}>{idx % 2 === 0 ? shortDate(day.date) : ""}</Text>
                  </Pressable>
                );
              })}
            </View>
            )}

            <Text style={styles.note}>
              Gold bar is your best day: {Number(historyStats.bestDay?.exp ?? 0).toFixed(1)} EXP
            </Text>

            {selectedDay ? (
              <View style={styles.dayDetail}>
                <Text style={styles.dayDetailTitle}>{selectedDay.date}</Text>
                <Text style={styles.dayDetailText}>
                  {Number(selectedDay.exp).toFixed(1)} EXP · Push {Number(selectedDay.pushups)} · Sit {Number(selectedDay.situps)} · Squat {Number(selectedDay.squats)} · Steps {Number(selectedDay.steps)}
                </Text>
              </View>
            ) : null}
          </SystemWindow>
        ) : (
          <LockedTeaser level={UNLOCKS.statsHistory} />
        )}

        <Text variant="heading" style={styles.section}>Personal records</Text>
        {isUnlocked("statsRecords", levelNum) ? (
          <View style={styles.recordsGrid}>
            {records.map((r) => (
              <View key={r.key} style={styles.recordCard}>
                <Text style={styles.recordLabel}>{r.label}</Text>
                <Text style={styles.recordValue}>{r.value}</Text>
              </View>
            ))}
          </View>
        ) : (
          <LockedTeaser level={UNLOCKS.statsRecords} />
        )}


      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: spacing.xl },
  center: { textAlign: "center", marginTop: spacing.xl },
  error: { color: colors.danger },
  window: { marginBottom: spacing.lg },
  insightStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.system.titleBg,
    borderWidth: 1,
    borderColor: colors.system.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  insightText: {
    flex: 1,
    color: colors.system.text,
    fontFamily: fonts.mono,
    fontSize: 12,
  },
  rankTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  rankLeft: { flex: 1 },
  rankRight: { alignItems: "flex-end", gap: spacing.xs },
  windowLabel: {
    color: colors.textMuted,
    ...typography.small,
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  levelBig: {
    color: colors.gold,
    fontSize: 32,
    fontWeight: "800",
    marginTop: spacing.xs,
  },
  hunterTitle: {
    color: colors.system.text,
    fontFamily: fonts.mono,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.5,
    marginTop: 4,
  },
  gaugeBg: {
    height: 10,
    borderRadius: 2,
    backgroundColor: colors.surface,
    overflow: "hidden",
    marginVertical: spacing.sm,
  },
  gaugeFill: { height: "100%", backgroundColor: colors.gold },
  note: { color: colors.textMuted, ...typography.small, marginTop: spacing.xs },
  gold: { color: colors.gold, fontWeight: "700" },
  muted: { color: colors.textMuted, ...typography.small },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  totalLabel: { color: colors.textMuted, ...typography.small },
  totalValue: {
    color: colors.neon,
    fontFamily: fonts.mono,
    fontSize: 16,
    fontWeight: "700",
  },
  section: { marginBottom: spacing.md },
  statRow: { marginBottom: spacing.md },
  statTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  statNameWrap: { flex: 1, flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  statKey: {
    color: colors.text,
    fontWeight: "800",
    letterSpacing: 1.5,
    fontSize: 12,
  },
  statName: { color: colors.textMuted, ...typography.small },
  rankChip: {
    borderWidth: 1,
    borderColor: colors.system.border,
    paddingHorizontal: 6,
    paddingVertical: 1,
    backgroundColor: colors.system.titleBg,
  },
  rankChipText: {
    color: colors.system.text,
    fontFamily: fonts.mono,
    fontSize: 10,
    fontWeight: "700",
  },
  focusChip: {
    borderWidth: 1,
    borderColor: colors.goldDim,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  focusChipText: {
    color: colors.gold,
    fontFamily: fonts.mono,
    fontSize: 10,
  },
  statValueWrap: { alignItems: "flex-end" },
  statValue: { fontFamily: fonts.mono, fontSize: 14, fontWeight: "700" },
  todayChange: { color: colors.success, fontFamily: fonts.mono, fontSize: 11, marginTop: 2 },
  barBg: {
    height: 8,
    borderRadius: 2,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  barFill: { height: "100%" },
  weekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  weekPct: { fontFamily: fonts.mono, fontSize: 12, fontWeight: "700" },
  chart: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: 140,
    gap: 4,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  chartCol: { flex: 1, alignItems: "center" },
  chartBarTrack: {
    flex: 1,
    width: "100%",
    justifyContent: "flex-end",
    backgroundColor: colors.chartTrack,
    borderRadius: 2,
    overflow: "hidden",
  },
  chartBar: { width: "100%", borderRadius: 2, minHeight: 2 },
  chartBarSelected: {
    borderWidth: 1,
    borderColor: colors.text,
  },
  chartLabel: {
    color: colors.textMuted,
    fontSize: 9,
    marginTop: 4,
    minHeight: 11,
  },
  dayDetail: {
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  dayDetailTitle: { color: colors.text, fontWeight: "600", marginBottom: 2 },
  dayDetailText: { color: colors.textMuted, ...typography.small },
  teaserRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceLight,
    padding: spacing.md,
    marginBottom: spacing.lg,
    opacity: 0.7,
  },
  teaserText: { color: colors.textMuted, ...typography.small },
  recordsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  recordCard: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  recordLabel: { color: colors.textMuted, ...typography.small, marginBottom: spacing.xs },
  recordValue: { color: colors.text, fontFamily: fonts.mono, fontSize: 16, fontWeight: "700" },
});
