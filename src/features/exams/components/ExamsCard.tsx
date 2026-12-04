import { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "../../../shared/components/ui/Button";
import { Input } from "../../../shared/components/ui/Input";
import { SystemWindow } from "../../../shared/components/system/SystemWindow";
import { Text } from "../../../shared/components/ui/Text";
import { getLocalDateKey } from "../../../shared/utils/date";
import { colors, fonts, spacing, typography } from "../../../theme";
import type { Exam } from "../api/exams.api";
import {
  examResultForScore,
  intLevelForExp,
  totalIntExp,
  type ExamGrade,
} from "../examProgress";

const GRADE_LABEL: Record<ExamGrade, string> = {
  distinction: "Distinction",
  merit: "Merit",
  pass: "Pass",
  fail: "Fail",
  planned: "Planned",
};

function gradeColor(grade: ExamGrade): string {
  switch (grade) {
    case "distinction":
      return colors.gold;
    case "merit":
      return colors.neon;
    case "pass":
      return colors.systemBlue;
    case "fail":
      return colors.danger;
    default:
      return colors.textMuted;
  }
}

interface ExamsCardProps {
  exams: Exam[];
  isLoading: boolean;
  error: string | null;
  onAdd: (input: { name: string; subject?: string | null; examDate: string }) => Promise<unknown>;
  onScore: (id: string, score: number) => Promise<unknown>;
  onRemove: (id: string) => Promise<unknown>;
}

export function ExamsCard({
  exams,
  isLoading,
  error,
  onAdd,
  onScore,
  onRemove,
}: ExamsCardProps) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [date, setDate] = useState(getLocalDateKey());
  const [scoringId, setScoringId] = useState<string | null>(null);
  const [scoreText, setScoreText] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const sorted = useMemo(() => {
    const today = getLocalDateKey();
    return [...exams].sort((a, b) => {
      const aPlanned = a.score === null && a.examDate >= today;
      const bPlanned = b.score === null && b.examDate >= today;
      if (aPlanned !== bPlanned) return aPlanned ? -1 : 1;
      return aPlanned
        ? a.examDate.localeCompare(b.examDate)
        : b.examDate.localeCompare(a.examDate);
    });
  }, [exams]);

  const intExp = totalIntExp(exams);
  const intLevel = intLevelForExp(intExp);

  const submitAdd = async () => {
    setFormError(null);
    if (!name.trim()) {
      setFormError("Give the exam a name.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setFormError("Date must be YYYY-MM-DD.");
      return;
    }
    setBusy(true);
    try {
      await onAdd({ name, subject: subject || null, examDate: date });
      setName("");
      setSubject("");
      setDate(getLocalDateKey());
      setAdding(false);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Could not add exam");
    } finally {
      setBusy(false);
    }
  };

  const submitScore = async (id: string) => {
    setFormError(null);
    const value = Number(scoreText);
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      setFormError("Score must be between 0 and 100.");
      return;
    }
    setBusy(true);
    try {
      await onScore(id, value);
      setScoringId(null);
      setScoreText("");
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Could not save score");
    } finally {
      setBusy(false);
    }
  };

  const remove = (exam: Exam) => {
    Alert.alert("Remove exam?", exam.name, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          void onRemove(exam.id).catch((e) =>
            setFormError(e instanceof Error ? e.message : "Could not remove exam"),
          );
        },
      },
    ]);
  };

  return (
    <SystemWindow style={styles.window}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.label}>Academics</Text>
          <Text style={styles.title}>INT · Level {intLevel}</Text>
        </View>
        <View style={styles.headerRight}>
          <Text style={styles.exp}>{intExp} EXP</Text>
          <Text style={styles.expLabel}>from exams</Text>
        </View>
      </View>

      <Text style={styles.note}>
        Intelligence only grows from exam results. 10 exam EXP = 1 INT level.
      </Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {isLoading && exams.length === 0 ? (
        <Text style={styles.muted}>Loading exams...</Text>
      ) : null}

      {!isLoading && sorted.length === 0 ? (
        <Text style={styles.muted}>No exams yet. Add one below.</Text>
      ) : null}

      {sorted.map((exam) => {
        const result = examResultForScore(exam.score);
        const color = gradeColor(result.grade);
        return (
          <View key={exam.id} style={styles.row}>
            <View style={styles.rowTop}>
              <View style={styles.rowMain}>
                <Text style={styles.examName}>{exam.name}</Text>
                <Text style={styles.examMeta}>
                  {[exam.subject, exam.examDate].filter(Boolean).join(" · ")}
                </Text>
              </View>
              <View style={[styles.chip, { borderColor: color }]}>
                <Text style={[styles.chipText, { color }]}>
                  {exam.score === null ? GRADE_LABEL.planned : `${exam.score}%`}
                </Text>
              </View>
            </View>

            <View style={styles.rowBottom}>
              <Text style={[styles.grade, { color }]}>
                {GRADE_LABEL[result.grade]}
                {result.intExp > 0 ? ` · +${result.intExp} INT EXP` : ""}
              </Text>
              <View style={styles.rowActions}>
                <Pressable
                  onPress={() => {
                    setScoringId(scoringId === exam.id ? null : exam.id);
                    setScoreText(exam.score === null ? "" : String(exam.score));
                    setFormError(null);
                  }}
                  hitSlop={8}
                >
                  <Text style={styles.action}>
                    {exam.score === null ? "Record score" : "Edit score"}
                  </Text>
                </Pressable>
                <Pressable onPress={() => remove(exam)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                </Pressable>
              </View>
            </View>

            {scoringId === exam.id ? (
              <View style={styles.inlineForm}>
                <Input
                  label="Score (%)"
                  value={scoreText}
                  onChangeText={setScoreText}
                  keyboardType="number-pad"
                  placeholder="0 - 100"
                  maxLength={3}
                />
                <Button
                  title="Save score"
                  onPress={() => void submitScore(exam.id)}
                  loading={busy}
                />
              </View>
            ) : null}
          </View>
        );
      })}

      {formError ? <Text style={styles.error}>{formError}</Text> : null}

      {adding ? (
        <View style={styles.inlineForm}>
          <Input
            label="Exam name"
            value={name}
            onChangeText={setName}
            placeholder="Midterm — Mathematics"
          />
          <Input
            label="Subject (optional)"
            value={subject}
            onChangeText={setSubject}
            placeholder="Mathematics"
          />
          <Input
            label="Date (YYYY-MM-DD)"
            value={date}
            onChangeText={setDate}
            autoCapitalize="none"
            placeholder="2026-06-12"
          />
          <Button title="Add exam" onPress={() => void submitAdd()} loading={busy} />
        </View>
      ) : (
        <Pressable
          onPress={() => {
            setAdding(true);
            setFormError(null);
          }}
          style={styles.addButton}
        >
          <Ionicons name="add" size={16} color={colors.gold} />
          <Text style={styles.addText}>Add exam</Text>
        </Pressable>
      )}
    </SystemWindow>
  );
}

const styles = StyleSheet.create({
  window: { marginBottom: spacing.lg },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: spacing.sm,
  },
  headerLeft: { flex: 1 },
  headerRight: { alignItems: "flex-end" },
  label: {
    color: colors.textMuted,
    ...typography.small,
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  title: {
    color: colors.neon,
    fontSize: 20,
    fontWeight: "800",
    marginTop: spacing.xs,
  },
  exp: { color: colors.neon, fontFamily: fonts.mono, fontSize: 14, fontWeight: "700" },
  expLabel: { color: colors.textMuted, ...typography.small },
  note: { color: colors.textMuted, ...typography.small, marginBottom: spacing.md },
  muted: { color: colors.textMuted, ...typography.small, marginBottom: spacing.sm },
  error: { color: colors.danger, ...typography.small, marginBottom: spacing.sm },
  row: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    marginTop: spacing.sm,
  },
  rowTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  rowMain: { flex: 1 },
  examName: { color: colors.text, fontWeight: "700", fontSize: 14 },
  examMeta: { color: colors.textMuted, ...typography.small, marginTop: 2 },
  chip: {
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 1,
    alignSelf: "flex-start",
  },
  chipText: { fontFamily: fonts.mono, fontSize: 11, fontWeight: "700" },
  rowBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  grade: { ...typography.small, flex: 1 },
  rowActions: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  action: { color: colors.systemBlue, ...typography.small, fontWeight: "600" },
  inlineForm: {
    marginTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.goldDim,
    paddingVertical: spacing.sm,
    marginTop: spacing.md,
  },
  addText: { color: colors.gold, fontWeight: "700", fontSize: 13 },
});
