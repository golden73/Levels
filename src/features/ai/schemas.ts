import { z } from "zod";

export const questTargetsSchema = z
  .object({
    pushups: z.number().int().min(0).max(500).optional(),
    situps: z.number().int().min(0).max(500).optional(),
    squats: z.number().int().min(0).max(500).optional(),
    run_m: z.number().int().min(0).max(50000).optional(),
  })
  .strict();

export const sageSuggestionSchema = z
  .object({
    type: z.literal("daily_plan"),
    title: z.string().min(1).max(80),
    summary: z.string().min(1).max(500),
    questTargets: questTargetsSchema.optional(),
    difficulty: z.enum(["easier", "same", "harder"]).optional(),
  })
  .strict();

export const sageResponseSchema = z
  .object({
    reply: z.string().min(1).max(4000),
    suggestion: sageSuggestionSchema.nullable().optional(),
  })
  .strict();

export type QuestTargets = z.infer<typeof questTargetsSchema>;
export type SageSuggestion = z.infer<typeof sageSuggestionSchema>;
export type SageResponse = z.infer<typeof sageResponseSchema>;

export type SageRequestKind = "chat" | "daily_insight" | "task_suggestion";

export interface SageGameContext {
  username: string;
  level: number;
  xpPercent: number;
  totalExp: number;
  todayQuestMask: string;
  gold: number;
  recentDailyExp: number[]; // oldest->newest, last up to 14 days
}
