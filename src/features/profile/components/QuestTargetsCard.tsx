import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { Button } from "../../../shared/components/ui/Button";
import { Text } from "../../../shared/components/ui/Text";
import { getLocalDateKey } from "../../../shared/utils/date";
import { colors, spacing, typography } from "../../../theme";
import {
  canEditQuestTargets,
  clampQuestTarget,
  QUEST_CONFIG,
  QUEST_KEYS,
  QUEST_TARGET_KEYS,
  useQuestSettingsStore,
  type QuestKey,
  type QuestTargets,
} from "../../level";

type Drafts = Record<QuestKey, string>;

function toDrafts(targets: QuestTargets): Drafts {
  return {
    pushups: String(targets.pushups),
    situps: String(targets.situps),
    squats: String(targets.squats),
    steps: String(targets.steps),
  };
}

const MAX_TARGET = Math.max(...QUEST_KEYS.map((key) => QUEST_CONFIG[key].max));

interface QuestTargetsCardProps {
  /** Onboarding is exempt from the Sunday lock. */
  mode?: "profile" | "onboarding";
  onComplete?: () => void;
}

export function QuestTargetsCard({
  mode = "profile",
  onComplete,
}: QuestTargetsCardProps) {
  const hydrated = useQuestSettingsStore((s) => s.hydrated);
  if (!hydrated) return null;
  return <QuestTargetsEditor mode={mode} onComplete={onComplete} />;
}

function QuestTargetsEditor({
  mode,
  onComplete,
}: {
  mode: "profile" | "onboarding";
  onComplete?: () => void;
}) {
  const targets = useQuestSettingsStore((s) => s.targets);
  const onboardingComplete = useQuestSettingsStore((s) => s.onboardingComplete);
  const setTarget = useQuestSettingsStore((s) => s.setTarget);
  const setTargets = useQuestSettingsStore((s) => s.setTargets);
  const resetTargets = useQuestSettingsStore((s) => s.resetTargets);
  const completeOnboarding = useQuestSettingsStore((s) => s.completeOnboarding);
  const [drafts, setDrafts] = useState<Drafts>(() => toDrafts(targets));
  const [saved, setSaved] = useState(false);

  const editable =
    mode === "onboarding" ||
    canEditQuestTargets({
      dateKey: getLocalDateKey(),
      onboardingComplete,
    });
  const firstRun = !onboardingComplete;

  const commit = (key: QuestKey) => {
    const raw = drafts[key].trim();
    if (raw === "") {
      setDrafts((prev) => ({ ...prev, [key]: String(targets[key]) }));
      return;
    }
    const parsed = parseInt(raw, 10);
    if (!Number.isFinite(parsed)) {
      setDrafts((prev) => ({ ...prev, [key]: String(targets[key]) }));
      return;
    }
    const clamped = clampQuestTarget(key, parsed);
    setTarget(key, clamped);
    setDrafts((prev) => ({ ...prev, [key]: String(clamped) }));
  };

  const commitAll = (options?: { notify?: boolean }) => {
    const next = {} as QuestTargets;
    for (const key of QUEST_TARGET_KEYS) {
      const parsed = parseInt(drafts[key], 10);
      next[key] = clampQuestTarget(
        key,
        Number.isFinite(parsed) ? parsed : targets[key],
      );
    }
    setTargets(next);
    setDrafts(toDrafts(next));
    if (firstRun) completeOnboarding();
    if (options?.notify) setSaved(true);
    onComplete?.();
  };

  const reset = () => {
    resetTargets();
    setDrafts(toDrafts(useQuestSettingsStore.getState().targets));
    setSaved(false);
  };

  if (!editable) {
    return (
      <View style={styles.card}>
        <Text style={styles.label}>QUEST TARGETS</Text>
        <Text style={styles.lockedText}>
          Sunday is a rest day. Targets are locked and unlock again on Monday.
        </Text>
        {QUEST_KEYS.map((key) => {
          const config = QUEST_CONFIG[key];
          return (
            <View key={key} style={styles.row}>
              <Text style={styles.rowLabel}>{config.label}</Text>
              <View style={styles.lockedValue}>
                <Text style={styles.lockedValueText}>{targets[key]}</Text>
              </View>
              <Text style={styles.unit}>{config.unit}</Text>
            </View>
          );
        })}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.label}>
        {mode === "onboarding" || firstRun ? "FIRST-TIME SETUP" : "QUEST TARGETS"}
      </Text>

      {QUEST_KEYS.map((key) => {
        const config = QUEST_CONFIG[key];
        return (
          <View key={key} style={styles.row}>
            <Text style={styles.rowLabel}>{config.label}</Text>
            <TextInput
              style={styles.input}
              value={drafts[key]}
              onChangeText={(value) => {
                setSaved(false);
                setDrafts((prev) => ({
                  ...prev,
                  [key]: value.replace(/[^0-9]/g, ""),
                }));
              }}
              onBlur={() => commit(key)}
              onSubmitEditing={() => commit(key)}
              keyboardType="number-pad"
              inputMode="numeric"
              maxLength={String(config.max).length}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={`${config.label} target`}
              accessibilityHint={`Between 1 and ${config.max}`}
            />
            <Text style={styles.unit}>{config.unit}</Text>
          </View>
        );
      })}

      <Text style={styles.helper}>
        {mode === "onboarding" || firstRun
          ? `Set your daily targets. Range 1–${MAX_TARGET} per quest. This setup can be completed once.`
          : `Editable on Sunday only (locked Monday–Saturday). Range 1–${MAX_TARGET} per quest.`}
      </Text>

      {saved && mode === "profile" && !firstRun ? (
        <Text style={styles.saved}>Targets saved.</Text>
      ) : null}

      {mode === "onboarding" || firstRun ? (
        <Button
          title={mode === "onboarding" ? "Start Training" : "Finish Setup"}
          onPress={() => commitAll()}
          style={styles.resetButton}
        />
      ) : (
        <View style={styles.actions}>
          <Button
            title="Save Targets"
            onPress={() => commitAll({ notify: true })}
            style={styles.actionButton}
          />
          <Button
            variant="ghost"
            title="Reset to Defaults"
            onPress={reset}
            style={styles.actionButton}
          />
        </View>
      )}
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
  label: {
    color: colors.textMuted,
    ...typography.small,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: spacing.sm,
  },
  lockedText: { color: colors.textMuted, ...typography.small, lineHeight: 18, marginBottom: spacing.sm },
  lockedValue: {
    width: 72,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderRadius: 6,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  lockedValueText: { color: colors.textMuted, textAlign: "right", fontWeight: "600" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  rowLabel: { flex: 1, color: colors.text, fontWeight: "500" },
  input: {
    width: 72,
    backgroundColor: colors.surface,
    borderRadius: 6,
    color: colors.text,
    paddingVertical: 6,
    paddingHorizontal: 8,
    textAlign: "right",
  },
  unit: { width: 44, color: colors.textMuted, ...typography.small },
  helper: {
    color: colors.textMuted,
    ...typography.small,
    marginTop: spacing.xs,
  },
  saved: {
    color: colors.success,
    ...typography.small,
    marginTop: spacing.sm,
  },
  actions: { gap: spacing.sm, marginTop: spacing.md },
  actionButton: { marginBottom: 0 },
  resetButton: { marginTop: spacing.md, marginBottom: 0 },
});
