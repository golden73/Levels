import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Screen } from "../../shared/components/layout/Screen";
import { Text } from "../../shared/components/ui/Text";
import { SystemWindow } from "../../shared/components/system/SystemWindow";
import { OfflineBanner } from "../../shared/components/system/OfflineBanner";
import { EmptyState } from "../../shared/components/system/EmptyState";
import { useIsOnline } from "../../shared/hooks/useIsOnline";
import { useLeaderboard } from "../../features/leaderboard";
import { colors, fonts, spacing, typography } from "../../theme";

export default function LeaderboardScreen() {
  const { rows, isLoading, isCached, error, refresh } = useLeaderboard(50);
  const { isOnline } = useIsOnline();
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

  const myRow = rows.find((row) => row.isMe) ?? null;
  const topRows = rows.filter((row) => row.rank <= 50);

  if (isLoading) {
    return (
      <Screen>
        <Text style={styles.center}>Loading rankings...</Text>
      </Screen>
    );
  }

  return (
    <Screen>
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
        {isOnline === false ? (
          <OfflineBanner
            message={
              isCached
                ? "Offline — showing saved rankings. Connect to sync updates."
                : "Offline — connect to load the leaderboard."
            }
          />
        ) : null}

        <Text variant="heading" style={styles.title}>
          Leaderboard
        </Text>
        <Text style={styles.subtitle}>
          All-time ranking by level, then total EXP.
        </Text>

        {error && rows.length === 0 ? (
          <EmptyState
            icon="podium-outline"
            title="Leaderboard unavailable"
            message={error}
          />
        ) : (
          <SystemWindow title="Top Hunters" style={styles.window}>
            {topRows.length === 0 ? (
              <EmptyState
                icon="podium-outline"
                title="No rankings yet"
                message="Complete quests to appear on the leaderboard."
              />
            ) : (
              topRows.map((row) => (
                <View
                  key={`${row.rank}-${row.username}-${row.isMe ? "me" : "other"}`}
                  style={[styles.row, row.isMe && styles.myRow]}
                >
                  <View style={styles.rankCol}>
                    <Text style={[styles.rank, row.rank <= 3 && styles.topRank]}>
                      #{row.rank}
                    </Text>
                  </View>
                  <View style={styles.nameCol}>
                    <Text style={styles.name} numberOfLines={1}>
                      {row.username}
                      {row.isMe ? " (You)" : ""}
                    </Text>
                    <Text style={styles.meta}>Level {row.level}</Text>
                  </View>
                  <View style={styles.expCol}>
                    <Text style={styles.expValue}>{row.totalExp.toFixed(1)}</Text>
                    <Text style={styles.expLabel}>EXP</Text>
                  </View>
                </View>
              ))
            )}
          </SystemWindow>
        )}

        {myRow && myRow.rank > 50 ? (
          <SystemWindow title="Your Rank" style={styles.window}>
            <View style={[styles.row, styles.myRow]}>
              <View style={styles.rankCol}>
                <Text style={styles.rank}>#{myRow.rank}</Text>
              </View>
              <View style={styles.nameCol}>
                <Text style={styles.name} numberOfLines={1}>
                  {myRow.username} (You)
                </Text>
                <Text style={styles.meta}>Level {myRow.level}</Text>
              </View>
              <View style={styles.expCol}>
                <Text style={styles.expValue}>{myRow.totalExp.toFixed(1)}</Text>
                <Text style={styles.expLabel}>EXP</Text>
              </View>
            </View>
          </SystemWindow>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: spacing.xl },
  center: { textAlign: "center", marginTop: spacing.xl },
  title: { marginBottom: spacing.xs },
  subtitle: {
    color: colors.textMuted,
    ...typography.small,
    marginBottom: spacing.lg,
  },
  window: { marginBottom: spacing.lg },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(130, 183, 255, 0.12)",
    gap: spacing.sm,
  },
  myRow: {
    backgroundColor: "rgba(212,175,55,0.08)",
    marginHorizontal: -spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: 6,
  },
  rankCol: { width: 52 },
  rank: {
    color: colors.textMuted,
    fontFamily: fonts.mono,
    fontWeight: "700",
    fontSize: 14,
  },
  topRank: { color: colors.gold },
  nameCol: { flex: 1 },
  name: { color: colors.text, fontWeight: "700", fontSize: 14 },
  meta: { color: colors.textMuted, ...typography.small, marginTop: 2 },
  expCol: { alignItems: "flex-end", minWidth: 72 },
  expValue: {
    color: colors.neon,
    fontFamily: fonts.mono,
    fontWeight: "700",
    fontSize: 14,
  },
  expLabel: {
    color: colors.textMuted,
    fontSize: 10,
    letterSpacing: 0.5,
    marginTop: 2,
  },
});
