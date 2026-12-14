import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "../../../shared/components/ui/Text";
import { EmptyState } from "../../../shared/components/system/EmptyState";
import { useStats } from "../../stats/hooks/useStats";
import { colors, fonts, spacing, typography } from "../../../theme";
import {
  getHunterFeats,
  getHunterTitle,
  getNextHunterTitle,
} from "../cosmetics";

export function HunterCosmeticsCard() {
  const { data, isLoading, error } = useStats();

  if (isLoading) {
    return (
      <View style={styles.card}>
        <Text style={styles.label}>HUNTER TITLE</Text>
        <Text style={styles.muted}>Reading your record...</Text>
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={styles.card}>
        <Text style={styles.label}>HUNTER TITLE</Text>
        <EmptyState
          icon="ribbon-outline"
          title="Title unavailable"
          message={error ?? "Complete a quest to start building your hunter record."}
        />
      </View>
    );
  }

  const progress = {
    level: data.level.level,
    completedDays: data.completedDays,
    currentStreak: data.streak.current,
    bestStreak: data.streak.best,
  };
  const title = getHunterTitle(progress);
  const nextTitle = getNextHunterTitle(progress);
  const feats = getHunterFeats(progress);
  const earnedCount = feats.filter((feat) => feat.earned).length;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.label}>HUNTER TITLE</Text>
          <Text style={styles.title}>{title.name}</Text>
          <Text style={styles.description}>{title.description}</Text>
        </View>
        <View style={styles.countPill}>
          <Text style={styles.countText}>
            {earnedCount}/{feats.length}
          </Text>
        </View>
      </View>

      {nextTitle ? (
        <Text style={styles.nextTitle}>Next title: {nextTitle.name}</Text>
      ) : (
        <Text style={styles.nextTitle}>Highest title reached.</Text>
      )}

      <View style={styles.divider} />

      <Text style={styles.sectionLabel}>FEATS</Text>
      <View style={styles.featList}>
        {feats.map((feat) => (
          <View key={feat.id} style={[styles.featRow, !feat.earned && styles.featRowLocked]}>
            <View style={[styles.featIcon, feat.earned ? styles.featIconEarned : styles.featIconLocked]}>
              <Ionicons
                name={feat.earned ? "trophy" : "lock-closed"}
                size={14}
                color={feat.earned ? colors.gold : colors.textMuted}
              />
            </View>
            <View style={styles.featText}>
              <Text style={[styles.featName, !feat.earned && styles.featNameLocked]}>
                {feat.name}
              </Text>
              <Text style={styles.featDescription}>{feat.description}</Text>
            </View>
            <Text style={[styles.featProgress, feat.earned && styles.featProgressEarned]}>
              {feat.progressLabel}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  headerText: { flex: 1 },
  label: {
    color: colors.textMuted,
    ...typography.small,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: spacing.xs,
  },
  title: {
    color: colors.gold,
    fontSize: 22,
    fontWeight: "800",
  },
  description: {
    color: colors.textMuted,
    ...typography.small,
    marginTop: 4,
  },
  nextTitle: {
    color: colors.systemBlue,
    ...typography.small,
    marginTop: spacing.sm,
    fontFamily: fonts.mono,
  },
  countPill: {
    borderWidth: 1,
    borderColor: "rgba(212,175,55,0.35)",
    backgroundColor: "rgba(212,175,55,0.08)",
    borderRadius: 999,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  countText: {
    color: colors.gold,
    fontFamily: fonts.mono,
    fontSize: 12,
    fontWeight: "700",
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(130, 183, 255, 0.18)",
    marginVertical: spacing.md,
  },
  sectionLabel: {
    color: colors.textMuted,
    ...typography.small,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: spacing.sm,
  },
  featList: { gap: spacing.sm },
  featRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  featRowLocked: { opacity: 0.82 },
  featIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  featIconEarned: {
    backgroundColor: "rgba(212,175,55,0.1)",
    borderColor: "rgba(212,175,55,0.35)",
  },
  featIconLocked: {
    backgroundColor: "rgba(255,255,255,0.03)",
    borderColor: colors.border,
  },
  featText: { flex: 1 },
  featName: { color: colors.text, fontWeight: "700", fontSize: 14 },
  featNameLocked: { color: colors.textMuted },
  featDescription: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  featProgress: {
    color: colors.textMuted,
    fontFamily: fonts.mono,
    fontSize: 11,
    minWidth: 72,
    textAlign: "right",
  },
  featProgressEarned: { color: colors.success },
  muted: { color: colors.textMuted, ...typography.small },
});
