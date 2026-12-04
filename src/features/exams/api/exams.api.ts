import { supabase } from "../../../services/api/supabase";
import { assertOnline } from "../../../shared/utils/network";

export interface Exam {
  id: string;
  name: string;
  subject: string | null;
  examDate: string;
  score: number | null;
  createdAt: string;
}

export interface NewExamInput {
  name: string;
  subject?: string | null;
  examDate: string;
}

interface ExamRow {
  id: string;
  name: string;
  subject: string | null;
  exam_date: string;
  score: number | null;
  created_at: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function toExam(row: ExamRow): Exam {
  return {
    id: row.id,
    name: row.name,
    subject: row.subject,
    examDate: row.exam_date,
    score: row.score === null ? null : Number(row.score),
    createdAt: row.created_at,
  };
}

async function requireUserId(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) throw new Error("Not signed in");
  return session.user.id;
}

export const examsApi = {
  async list(): Promise<Exam[]> {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from("exams")
      .select("id, name, subject, exam_date, score, created_at")
      .eq("user_id", userId)
      .order("exam_date", { ascending: false });

    if (error) throw new Error(error.message);
    return ((data ?? []) as ExamRow[]).map(toExam);
  },

  async add(input: NewExamInput): Promise<Exam> {
    await assertOnline();
    const userId = await requireUserId();
    const name = input.name.trim();
    if (!name) throw new Error("Exam name is required");
    if (!DATE_RE.test(input.examDate)) {
      throw new Error("Exam date must be YYYY-MM-DD");
    }

    const { data, error } = await supabase
      .from("exams")
      .insert({
        user_id: userId,
        name,
        subject: input.subject?.trim() || null,
        exam_date: input.examDate,
      })
      .select("id, name, subject, exam_date, score, created_at")
      .single();

    if (error) throw new Error(error.message);
    return toExam(data as ExamRow);
  },

  async setScore(id: string, score: number): Promise<Exam> {
    await assertOnline();
    const userId = await requireUserId();
    const value = Math.round(Number(score));
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      throw new Error("Score must be between 0 and 100");
    }

    const { data, error } = await supabase
      .from("exams")
      .update({ score: value })
      .eq("id", id)
      .eq("user_id", userId)
      .select("id, name, subject, exam_date, score, created_at")
      .single();

    if (error) throw new Error(error.message);
    return toExam(data as ExamRow);
  },

  async remove(id: string): Promise<void> {
    await assertOnline();
    const userId = await requireUserId();
    const { error } = await supabase
      .from("exams")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
  },
};
