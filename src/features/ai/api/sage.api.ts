import { supabase } from "../../../services/api/supabase";
import { storage } from "../../../services/storage/storage";
import { getLocalDateKey } from "../../../shared/utils/date";
import { getRestDayMode } from "../../level/restDays";
import {
  sageResponseSchema,
  type SageGameContext,
  type SageRequestKind,
  type SageResponse,
  type SageSuggestion,
} from "../schemas";

// Bumped when the response shape changes so old cached fallbacks are ignored.
const DAILY_INSIGHT_KEY_PREFIX = "sage.dailyInsight.v2";

function todayKey() {
  return getLocalDateKey();
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function average(nums: number[]) {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function restModeFor(context: SageGameContext) {
  return context.restMode ?? getRestDayMode(getLocalDateKey());
}

function streakNudge(context: SageGameContext): string {
  const streak = Math.max(0, Math.floor(context.currentStreak ?? 0));
  if (streak >= 2) return ` Protect your ${streak}-day streak.`;
  if (streak === 0) return " A completed quest starts a new streak.";
  return "";
}

function restReply(): SageResponse {
  return {
    reply:
      "[Great Sage] Sunday is full rest. No EXP, no gold, and no quest targets today — your streak is protected. Return Monday with a clear head.",
    suggestion: null,
  };
}

function buildDailyInsight(context: SageGameContext): SageResponse {
  if (restModeFor(context) === "rest") return restReply();

  const recent = context.recentDailyExp.slice(-7);
  const avg = average(recent);
  const last = recent[recent.length - 1] ?? 0;
  const trend = last > avg ? "up" : last < avg ? "down" : "steady";
  const momentum =
    trend === "up"
      ? "Your recent effort is trending up."
      : trend === "down"
        ? "Recent EXP dipped compared to your average."
        : "Your effort is steady.";

  const targetPushups = clamp(20 + context.level * 2, 20, 120);
  const targetSitups = clamp(20 + context.level * 2, 20, 120);
  const targetSquats = clamp(20 + context.level * 2, 20, 120);
  const targetSteps = clamp(800 + context.level * 50, 800, 5000);

  const suggestion: SageSuggestion = {
    type: "daily_plan",
    title: "Today's Recommended Plan",
    summary:
      trend === "down"
        ? "A lighter, consistent plan to rebuild momentum."
        : "A balanced plan matched to your current level.",
    questTargets: {
      pushups: trend === "down" ? Math.round(targetPushups * 0.7) : targetPushups,
      situps: trend === "down" ? Math.round(targetSitups * 0.7) : targetSitups,
      squats: trend === "down" ? Math.round(targetSquats * 0.7) : targetSquats,
      steps: trend === "down" ? Math.round(targetSteps * 0.7) : targetSteps,
    },
    difficulty: trend === "down" ? "easier" : "same",
  };

  return {
    reply:
      `[Great Sage] ${momentum} 7-day avg: ${avg.toFixed(1)} EXP, last day: ${last.toFixed(1)} EXP. ` +
      `Focus on completing all four core quests today to maintain momentum.` +
      streakNudge(context) +
      (restModeFor(context) === "half"
        ? " Saturday applies the 50% rule automatically."
        : ""),
    suggestion,
  };
}

function buildTaskSuggestion(context: SageGameContext): SageResponse {
  if (restModeFor(context) === "rest") return restReply();

  const base = 15 + context.level * 2;
  const easier = context.xpPercent < 30;
  const factor = easier ? 0.75 : context.xpPercent > 80 ? 1.15 : 1;
  const suggestion: SageSuggestion = {
    type: "daily_plan",
    title: easier ? "Recovery Quest Plan" : "Optimized Quest Plan",
    summary: easier
      ? "You are early in this level; a manageable plan keeps your streak alive."
      : "Targets tuned to your current progress for steady EXP gains.",
    questTargets: {
      pushups: Math.round(clamp(base * factor, 10, 200)),
      situps: Math.round(clamp(base * factor, 10, 200)),
      squats: Math.round(clamp(base * factor, 10, 200)),
      steps: Math.round(clamp((700 + context.level * 40) * factor, 500, 10000)),
    },
    difficulty: easier ? "easier" : "same",
  };
  return {
    reply:
      `[Great Sage] Suggested targets: ${suggestion.questTargets?.pushups} push-ups, ${suggestion.questTargets?.situps} sit-ups, ${suggestion.questTargets?.squats} squats, ${suggestion.questTargets?.steps} steps. ` +
      `You can apply this plan and adjust before saving.` +
      streakNudge(context) +
      (restModeFor(context) === "half"
        ? " Saturday's 50% targets apply automatically."
        : ""),
    suggestion,
  };
}

function buildChatReply(message: string, context: SageGameContext): SageResponse {
  const m = message.toLowerCase();
  const restMode = restModeFor(context);
  if (restMode === "rest") return restReply();

  if (m.includes("make tomorrow easier") || m.includes("easier")) {
    const suggestion: SageSuggestion = {
      type: "daily_plan",
      title: "Lighter Plan",
      summary: "Reduced targets to improve consistency.",
      questTargets: {
        pushups: clamp(15 + context.level, 10, 100),
        situps: clamp(15 + context.level, 10, 100),
        squats: clamp(15 + context.level, 10, 100),
        steps: clamp(600 + context.level * 30, 400, 4000),
      },
      difficulty: "easier",
    };
    return {
      reply:
        "[Great Sage] Understood. I recommend reducing volume slightly to protect consistency. Apply the lighter plan if it fits your schedule." +
        streakNudge(context),
      suggestion,
    };
  }

  if (m.includes("suggest") || m.includes("task") || m.includes("today")) {
    return buildTaskSuggestion(context);
  }

  if (m.includes("why") && m.includes("xp")) {
    return {
      reply:
        "[Great Sage] EXP is earned from completed activity: 25 reps = 1 EXP and 1,600 steps = 1 EXP (with quest/level rules applied by the System). " +
        "If you expected more, check that you entered reps and saved today's quest.",
      suggestion: null,
    };
  }

  return {
    reply:
      `[System • Great Sage] Hunter ${context.username}, you are Level ${context.level} at ${context.xpPercent.toFixed(1)}% XP progress. ` +
      "Complete your core quests (push-ups, sit-ups, squats, steps) to gain EXP and gold. Ask me for a task suggestion or an easier plan." +
      streakNudge(context) +
      (restMode === "half" ? " Saturday targets and rewards are halved." : ""),
    suggestion: null,
  };
}

function getMockResponse(
  kind: SageRequestKind,
  message: string,
  context: SageGameContext,
): SageResponse {
  const base =
    kind === "daily_insight"
      ? buildDailyInsight(context)
      : kind === "task_suggestion"
        ? buildTaskSuggestion(context)
        : buildChatReply(message, context);
  // Tag fallbacks so the UI can show that this was not a live AI reply.
  return { ...base, provider: "local" };
}

export async function askSage(params: {
  message: string;
  kind: SageRequestKind;
  context: SageGameContext;
  /** Bypass both the local and server-side daily insight cache. */
  force?: boolean;
}): Promise<SageResponse> {
  const { message, kind, context, force = false } = params;
  const resting: SageResponse = {
    reply: "Sage is resting. Try again in a moment.",
    suggestion: null,
  };

  let cacheKey: string | null = null;
  if (kind === "daily_insight") {
    cacheKey = `${DAILY_INSIGHT_KEY_PREFIX}:${todayKey()}`;
    if (!force) {
      const cached = await storage.get<SageResponse>(cacheKey);
      if (cached) {
        const parsed = sageResponseSchema.safeParse(cached);
        if (parsed.success) return parsed.data;
      }
    }
  }

  try {
    const { data, error } = await supabase.functions.invoke("ai-assistant", {
      body: { message, kind, context, force },
    });

    let status: number | undefined;
    let errorBody: unknown = data;

    if (error) {
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.status === "number") {
        status = ctx.status;
        try {
          errorBody = await ctx.clone().json();
        } catch {
          // ignore body parse errors
        }
      }
    }

    // 429/503: show friendly/resting state instead of raw errors
    if (status === 429 || status === 503) {
      const parsed = sageResponseSchema.safeParse(errorBody);
      if (parsed.success) return parsed.data;
      return resting;
    }

    // Other call errors -> fallback to existing mock
    if (error) {
      const mock = sageResponseSchema.parse(getMockResponse(kind, message, context));
      // Do not cache fallbacks so the next load can retry the live function.
      return mock;
    }

    const parsed = sageResponseSchema.safeParse(data);
    if (!parsed.success) {
      // Validation failed -> fallback to existing mock
      const mock = sageResponseSchema.parse(getMockResponse(kind, message, context));
      // Do not cache fallbacks so the next load can retry the live function.
      return mock;
    }

    if (cacheKey) {
      await storage.set(cacheKey, parsed.data);
    }
    return parsed.data;
  } catch {
    // Network/unexpected errors -> fallback to existing mock (no raw errors)
    const mock = sageResponseSchema.parse(getMockResponse(kind, message, context));
    // Do not cache fallbacks so the next load can retry the live function.
    return mock;
  }
}
