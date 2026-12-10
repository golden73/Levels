import { describe, expect, it } from "vitest";
import { sageResponseSchema, sageSuggestionSchema } from "./schemas";

describe("sageResponseSchema", () => {
  it("accepts live replies tagged with a provider", () => {
    const parsed = sageResponseSchema.safeParse({
      reply: "Train your legs today.",
      suggestion: null,
      provider: "gemini",
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts replies without a provider (older cached rows)", () => {
    const parsed = sageResponseSchema.safeParse({
      reply: "Rest and recover.",
      suggestion: null,
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts local fallback replies", () => {
    const parsed = sageResponseSchema.safeParse({
      reply: "Local reply.",
      suggestion: null,
      provider: "local",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects unknown top-level fields", () => {
    const parsed = sageResponseSchema.safeParse({
      reply: "Hi",
      suggestion: null,
      unexpected: true,
    });
    expect(parsed.success).toBe(false);
  });
});

describe("sageSuggestionSchema", () => {
  it("omits quest targets that were never provided", () => {
    const parsed = sageSuggestionSchema.parse({
      type: "daily_plan",
      title: "Leg day",
      summary: "Focus on squats.",
      questTargets: { squats: 60 },
    });
    expect(parsed.questTargets).toEqual({ squats: 60 });
    expect(parsed.questTargets?.pushups).toBeUndefined();
  });
});
