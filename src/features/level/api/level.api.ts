import { supabase } from "../../../services/api/supabase";
import {
  getLocalDateKey,
  shiftDateKey,
} from "../../../shared/utils/date";
import { assertOnline } from "../../../shared/utils/network";
import {
  dailyStatusFromRow,
  isDailyStatus,
  type DailyStatus,
} from "../daily";
import type { QuestValues } from "../rewards";
import {
  calculateStreak,
  type StreakSummary,
} from "../streak";

export interface ProgressRow {
  pushups: number;
  situps: number;
  squats: number;
  steps: number;
  intelligence: number;
  work: number;
  quest_mask: string;
  last_reset: string;
  gold: number;
}

export interface LevelInfo {
  level: number;
  exp_within_level: number;
  exp_needed_to_clear_level: number;
  xp_percent: number;
}

export interface TodayData {
  progress: ProgressRow;
  level: LevelInfo;
  username: string;
  dailyStatus: DailyStatus;
  streak: StreakSummary;
}

export interface QuestSave extends QuestValues {
  /** Checkbox state, e.g. "1010" (pushups + squats done today). */
  mask: string;
}

export interface QuestSaveResult {
  applied: boolean;
  alreadyCompleted: boolean;
  expGained: number;
  goldGained: number;
  dailyStatus: DailyStatus;
}

export type DailyCompletionMode = "submit" | "skip" | "instant";

export interface DailyCompletionInput {
  date?: string;
  mode: DailyCompletionMode;
  pushups?: number;
  situps?: number;
  squats?: number;
  steps?: number;
  mask?: string;
}

interface DailyQuestRpcRow {
  applied: boolean;
  already_completed: boolean;
  exp_gained: number | string | null;
  gold_gained: number | string | null;
  daily_status: string;
}

/** Mask bit order: [pushups, situps, squats, steps] */
export const QUEST_KEYS = ["pushups", "situps", "squats", "steps"] as const;

/** Resolves the signed-in user's id from the local session (no network call). */
async function requireUserId(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) throw new Error("Not signed in");
  return session.user.id;
}

interface StreakHistoryRow extends QuestValues {
  date: string;
}

/** Derives current/best streaks from the daily history (Sundays are neutral). */
async function getStreakSummary(userId: string): Promise<StreakSummary> {
  const since = shiftDateKey(getLocalDateKey(), -(365 - 1));
  const { data, error } = await supabase
    .from("daily_progress")
    .select("date, pushups, situps, squats, steps")
    .eq("user_id", userId)
    .gte("date", since)
    .order("date", { ascending: true });
  if (error) throw new Error(error.message);

  return calculateStreak(
    (data ?? []).map((row: StreakHistoryRow) => ({
      date: row.date,
      completed:
        row.pushups + row.situps + row.squats + row.steps > 0,
    })),
  );
}

/**
 * Claims today's daily_progress row and awards progress/gold in one database
 * transaction. The RPC is the only writer, so concurrent requests cannot both
 * award the same local day.
 */
export async function completeDailyQuest(
  input: DailyCompletionInput,
): Promise<QuestSaveResult> {
  await assertOnline();

  const { data, error } = await supabase.rpc("complete_daily_quest", {
    p_date: input.date ?? getLocalDateKey(),
    p_mode: input.mode,
    p_pushups: Math.max(0, Math.floor(input.pushups ?? 0)),
    p_situps: Math.max(0, Math.floor(input.situps ?? 0)),
    p_squats: Math.max(0, Math.floor(input.squats ?? 0)),
    p_steps: Math.max(0, Math.floor(input.steps ?? 0)),
    p_mask: input.mask ?? "1111",
  });
  if (error) throw new Error(error.message);

  const row = (Array.isArray(data) ? data[0] : data) as
    | DailyQuestRpcRow
    | null
    | undefined;
  if (!row) throw new Error("Daily quest completion failed");

  return {
    applied: row.applied === true,
    alreadyCompleted: row.already_completed === true,
    expGained: Number(row.exp_gained ?? 0),
    goldGained: Number(row.gold_gained ?? 0),
    dailyStatus: isDailyStatus(row.daily_status)
      ? row.daily_status
      : "completed",
  };
}

export const levelApi = {
  /** Full data for the Today screen: stats + level + today's lock state. */
  async getToday(): Promise<TodayData> {
    const userId = await requireUserId();
    const today = getLocalDateKey();

    const [
      { data: progress, error: pErr },
      { data: level, error: lErr },
      { data: profile },
      { data: daily, error: dErr },
      streak,
    ] = await Promise.all([
      supabase.from("progress").select("*").eq("user_id", userId).single(),
      supabase.rpc("get_level", { p_user_id: userId }),
      supabase.from("profiles").select("username").eq("id", userId).single(),
      supabase
        .from("daily_progress")
        .select("pushups, situps, squats, steps")
        .eq("user_id", userId)
        .eq("date", today)
        .maybeSingle(),
      getStreakSummary(userId),
    ]);
    if (pErr) throw new Error(pErr.message);
    if (lErr) throw new Error(lErr.message);
    if (dErr) throw new Error(dErr.message);

    let row = progress as ProgressRow;

    // Daily reset is derived in memory; progress is read-only for clients.
    // The RPC is the only writer and sets quest_mask/last_reset on submit.
    if (row.last_reset !== today) {
      row = { ...row, quest_mask: "0000", last_reset: today };
    }

    return {
      progress: row,
      level: (level as LevelInfo[])[0],
      username: (profile?.username as string) ?? "Player",
      dailyStatus: dailyStatusFromRow(daily as QuestValues | null),
      streak,
    };
  },

  /** Atomically submits today's quests; repeat submits are a no-op. */
  async saveQuests(save: QuestSave): Promise<QuestSaveResult> {
    return completeDailyQuest({
      mode: "submit",
      pushups: save.pushups,
      situps: save.situps,
      squats: save.squats,
      steps: save.steps,
      mask: save.mask,
    });
  },
};
