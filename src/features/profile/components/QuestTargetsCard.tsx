import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { Button } from "../../../shared/components/ui/Button";
import { Text } from "../../../shared/components/ui/Text";
import { colors, spacing, typography } from "../../../theme";
import {
  clampQuestTarget,
  QUEST_CONFIG,
  QUEST_KEYS,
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

export function QuestTargetsCard() {
  const hydrated = useQuestSettingsStore((s) => s.hydrated);
  if (!hydrated) return null;
  return <QuestTargetsEditor />;
}

function QuestTargetsEditor() {
  const targets = useQuestSettingsStore((s) => s.targets);
  const setTarget = useQuestSettingsStore((s) => s.setTarget);
  const resetTargets = useQuestSettingsStore((s) => s.resetTargets);
  const [drafts, setDrafts] = useState<Drafts>(() => toDrafts(targets));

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

  const reset = () => {
    resetTargets();
    setDrafts(toDrafts(useQuestSettingsStore.getState().targets));
  };

  return (
    <View style={styles.card}>
      <Text style={styles.label}>QUEST TARGETS</Text>

      {QUEST_KEYS.map((key) => {
        const config = QUEST_CONFIG[key];
        return (
          <View key={key} style={styles.row}>
            <Text style={styles.rowLabel}>{config.label}</Text>
            <TextInput
              style={styles.input}
              value={drafts[key]}
              onChangeText={(value) =>
                setDrafts((prev) => ({
                  ...prev,
                  [key]: value.replace(/[^0-9]/g, ""),
                }))
              }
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
        Saved on this device. Range 1–{MAX_TARGET} per quest.
      </Text>

      <Button
        variant="ghost"
        title="Reset to Defaults"
        onPress={reset}
        style={styles.resetButton}
      />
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
  resetButton: { marginTop: spacing.md, marginBottom: 0 },
});
