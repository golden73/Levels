import { useCallback, useEffect, useState } from "react";
import { useAuthStore } from "../../auth/store/auth.store";
import { examsApi, type Exam, type NewExamInput } from "../api/exams.api";

export function useExams() {
  const userId = useAuthStore((s) => s.userId);
  const [exams, setExams] = useState<Exam[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) {
      setExams([]);
      setIsLoading(false);
      return;
    }
    try {
      const next = await examsApi.list();
      setExams(next);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load exams");
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    // Mount-time fetch; setStates happen after await, not synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  const addExam = useCallback(async (input: NewExamInput) => {
    const exam = await examsApi.add(input);
    setExams((prev) => [exam, ...prev]);
    return exam;
  }, []);

  const setScore = useCallback(async (id: string, score: number) => {
    const updated = await examsApi.setScore(id, score);
    setExams((prev) => prev.map((exam) => (exam.id === id ? updated : exam)));
    return updated;
  }, []);

  const removeExam = useCallback(async (id: string) => {
    await examsApi.remove(id);
    setExams((prev) => prev.filter((exam) => exam.id !== id));
  }, []);

  return { exams, isLoading, error, refresh, addExam, setScore, removeExam };
}
