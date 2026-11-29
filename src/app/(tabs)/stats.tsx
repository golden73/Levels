import {
  Animated,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Screen } from "../../shared/components/layout/Screen";
import { Text } from "../../shared/components/ui/Text";
import { useStats } from "../../features/stats/hooks/useStats";
import { colors, spacing, typography } from "../../theme";

/** Distance to the next hard level (level 1 and every 10th level cost double). */
function nextHardLevel(level: number): number {
  let n = level + 1;
  while (!(n === 1 || n % 10 === 0)) n++;
  return n;
}

function shortDate(date: string): string {
  const [, m, d] = date.split("-");
  return `${m}/${d}`;
}

export default function StatsScreen() {
  const { data, isLoading, error, refresh } = useStats();
  const [gauge] = useState(() => new Animated.Value(0));
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  if (isLoading) {
    return (
      <Screen>
        <Text style={styles.center}>Reading the System archive...</Text>
      </Screen>
    );
  }
  if (error || !data) {
    return (
      <Screen>
        <Text style={[styles.center, styles.error]}>{error ?? "No data"}</Text>
      </Screen>
    );
  }

  const { level, totalExp, categories, history } = data;
  const maxExp = Math.max(...categories.map((c) => c.exp), 0.0001);
  const maxDailyExp = Math.max(...history.map((h) => h.exp), 0.0001);
  const recentHistory = [...history].reverse().slice(0, 7);

  // Animate the total-EXP gauge on mount
  Animated.timing(gauge, {
    toValue: Math.min(level.xp_percent, 100),
    duration: 700,
    useNativeDriver: false,
  }).start();
  const gaugeWidth = gauge.interpolate({
    inputRange: [0, 100],
    outputRange: ["0%", "100%"],
  });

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
        {/* Level summary */}
        <View style={styles.card}>
          <Text style={styles.levelTitle}>Rank Report</Text>
          <Text style={styles.levelBig}>Level {level.level}</Text>
          <View style={styles.gaugeBg}>
            <Animated.View style={[styles.gaugeFill, { width: gaugeWidth }]} />
          </View>
          <Text style={styles.muted}>
            {Number(level.exp_within_level).toFixed(1)} /{" "}
            {Number(level.exp_needed_to_clear_level).toFixed(1)} EXP to next level
          </Text>
          <Text style={styles.note}>
            Next hard level:{" "}
            <Text style={styles.gold}>Level {nextHardLevel(level.level)}</Text>{" "}
            (double XP)
          </Text>
        </View>

        {/* Total EXP */}
        <View style={styles.card}>
          <Text style={styles.levelTitle}>Total EXP Earned</Text>
          <Text style={[styles.levelBig, { color: colors.neon }]}>
            {totalExp.toFixed(1)}
          </Text>
        </View>

        {/* History chart */}
        <Text variant="heading" style={styles.section}>
          History (Last 14 Days)
        </Text>
        <View style={styles.card}>
          <Text style={styles.muted}>Daily EXP earned</Text>
          <View style={styles.chart}>
            {history.map((day) => {
              const height = Math.max((day.exp / maxDailyExp) * 100, day.exp > 0 ? 6 : 2);
              return (
                <View key={day.date} style={styles.chartCol}>
                  <View style={styles.chartBarTrack}>
                    <View
                      style={[
                        styles.chartBar,
                        {
                          height: `${height}%`,
                          backgroundColor: day.exp > 0 ? colors.neon : colors.border,
                          opacity: day.exp > 0 ? 1 : 0.4,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.chartLabel}>{shortDate(day.date)}</Text>
                </View>
              );
            })}
          </View>
          <View style={styles.historyList}>
            {recentHistory.map((day) => (
              <View key={day.date} style={styles.historyRow}>
                <Text style={styles.historyDate}>{day.date}</Text>
                <Text style={styles.historyExp}>{day.exp.toFixed(1)} EXP</Text>
              </View>
            ))}
          </View>
          {history.every((h) => h.exp === 0) ? (
            <Text style={styles.note}>
              No daily history recorded yet. Complete quests to start building your chart.
            </Text>
          ) : null}
        </View>

        {/* EXP breakdown by category */}
        <Text variant="heading" style={styles.section}>
          Attribute Breakdown
        </Text>
        <View style={styles.card}>
          {categories.map((c) => (
            <View key={c.key} style={styles.row}>
              <View style={styles.rowTop}>
                <Text style={styles.rowLabel}>{c.label}</Text>
                <Text style={styles.rowExp}>
                  {c.exp.toFixed(1)} EXP{" "}
                  <Text style={styles.muted}>
                    · {Math.round(c.raw)}
                    {c.key === "steps" ? " steps" : ""}
                  </Text>
                </Text>
              </View>
              <View style={styles.barBg}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${(c.exp / maxExp) * 100}%`,
                      backgroundColor:
                        c.key === "intelligence" || c.key === "work"
                          ? colors.neon
                          : colors.gold,
                    },
                  ]}
                />
              </View>
              <Text style={styles.rate}>{c.rate}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: spacing.xl },
  center: { textAlign: "center", marginTop: spacing.xl },
  error: { color: colors.danger },
  card: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  levelTitle: {
    color: colors.textMuted,
    ...typography.small,
    textTransform: "uppercase",
    letterSpacing: 2,
    marginBottom: spacing.sm,
  },
  levelBig: {
    color: colors.gold,
    ...typography.title,
    marginBottom: spacing.sm,
  },
  gaugeBg: {
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.surface,
    overflow: "hidden",
    marginVertical: spacing.sm,
  },
  gaugeFill: { height: "100%", backgroundColor: colors.gold, borderRadius: 5 },
  note: { color: colors.textMuted, ...typography.small, marginTop: spacing.xs },
  gold: { color: colors.gold, fontWeight: "700" },
  muted: { color: colors.textMuted, ...typography.small },
  section: { marginBottom: spacing.md },
  chart: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: 140,
    gap: 4,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  chartCol: { flex: 1, alignItems: "center" },
  chartBarTrack: {
    flex: 1,
    width: "100%",
    justifyContent: "flex-end",
    backgroundColor: "rgba(255,255,255,0.03)",
    borderRadius: 4,
    overflow: "hidden",
  },
  chartBar: { width: "100%", borderRadius: 4, minHeight: 2 },
  chartLabel: {
    color: colors.textMuted,
    fontSize: 9,
    marginTop: 4,
  },
  historyList: {
    marginTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  historyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  historyDate: { color: colors.text, ...typography.small },
  historyExp: { color: colors.neon, ...typography.small, fontWeight: "600" },
  row: { marginBottom: spacing.lg },
  rowTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.xs,
  },
  rowLabel: { color: colors.text, fontWeight: "600" },
  rowExp: { color: colors.gold, ...typography.small },
  barBg: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  barFill: { height: "100%", borderRadius: 4 },
  rate: { color: colors.textMuted, fontSize: 11, marginTop: spacing.xs },
});
