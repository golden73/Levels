/**
 * INT is earned only from school exams. A score is the exam percentage
 * (0–100); a null score means the exam is still planned.
 *
 * Grade thresholds:
 *   < 50   fail         0 EXP
 *   50–74  pass        10 EXP  (+1 INT level)
 *   75–89  merit       15 EXP  (+1 level, 5 EXP carried)
 *   90–100 distinction 20 EXP  (+2 levels, boss bonus)
 *
 * 10 INT EXP = 1 INT level, and INT stat = 1 + INT level.
 */

export type ExamGrade = "distinction" | "merit" | "pass" | "fail" | "planned";

export interface ExamScoreResult {
  grade: ExamGrade;
  intExp: number;
  /** Distinction is the "boss" result and gives double the merit gain. */
  boss: boolean;
}

export const INT_EXP_PER_LEVEL = 10;

export function examResultForScore(
  score: number | null | undefined,
): ExamScoreResult {
  if (score === null || score === undefined) {
    return { grade: "planned", intExp: 0, boss: false };
  }

  const value = Number(score);
  if (!Number.isFinite(value)) {
    return { grade: "planned", intExp: 0, boss: false };
  }

  const s = Math.max(0, Math.min(100, Math.floor(value)));
  if (s >= 90) return { grade: "distinction", intExp: 20, boss: true };
  if (s >= 75) return { grade: "merit", intExp: 15, boss: false };
  if (s >= 50) return { grade: "pass", intExp: 10, boss: false };
  return { grade: "fail", intExp: 0, boss: false };
}

export interface ExamLike {
  score: number | null;
}

export function totalIntExp(exams: readonly ExamLike[]): number {
  return exams.reduce(
    (sum, exam) => sum + examResultForScore(exam.score).intExp,
    0,
  );
}

export function intLevelForExp(exp: number): number {
  const value = Math.max(0, Number.isFinite(exp) ? exp : 0);
  return Math.floor(value / INT_EXP_PER_LEVEL);
}

export function intStatForExp(exp: number): number {
  return 1 + intLevelForExp(exp);
}
