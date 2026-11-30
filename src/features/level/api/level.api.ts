import { supabase } from "../../../services/api/supabase";
import { getLocalDateKey } from "../../../shared/utils/date";
import { assertOnline } from "../../../shared/utils/network";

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

export interface QuestSave {
  /** Reps/steps completed this session — added to the totals. */
  pushups: number;
  situps: number;
  squats: number;
  steps: number;
  /** Checkbox state, e.g. "1010" (pushups + squats done today). */
  mask: string;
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

export const levelApi = {
  /** Full data for the Today screen: stats + level from the RPC. */
  async getToday(): Promise<{ progress: ProgressRow; level: LevelInfo; username: string }> {
    const userId = await requireUserId();

    const [{ data: progress, error: pErr }, { data: level, error: lErr }, {
      data: profile,
    }] = await Promise.all([
      supabase.from("progress").select("*").eq("user_id", userId).single(),
      supabase.rpc("get_level", { p_user_id: userId }),
      supabase.from("profiles").select("username").eq("id", userId).single(),
    ]);
    if (pErr) throw new Error(pErr.message);
    if (lErr) throw new Error(lErr.message);

    let row = progress as ProgressRow;

    // Daily reset: new local day → clear checkboxes
    const today = getLocalDateKey();
    if (row.last_reset !== today) {
      await supabase
        .from("progress")
        .update({ quest_mask: "0000", last_reset: today })
        .eq("user_id", userId);
      row = { ...row, quest_mask: "0000", last_reset: today };
    }

    return {
      progress: row,
      level: (level as LevelInfo[])[0],
      username: (profile?.username as string) ?? "Player",
    };
  },

  /** Adds reps/steps to the totals, stores the updated checkbox mask, logs daily history, and awards gold. */
  async saveQuests(save: QuestSave): Promise<void> {
    await assertOnline();
    const userId = await requireUserId();
    const today = getLocalDateKey();

    // Fetch current totals, then write incremented values
    // (supabase-js has no SQL-increment support in the query builder)
    const { data: current, error: fetchErr } = await supabase
      .from("progress")
      .select("pushups, situps, squats, steps, gold")
      .eq("user_id", userId)
      .single();
    if (fetchErr) throw new Error(fetchErr.message);

    const expDelta =
      save.pushups / 25 +
      save.situps / 25 +
      save.squats / 25 +
      save.steps / 1600;
    const goldEarned = Math.max(0, Math.floor(expDelta * 10));

    const { error } = await supabase
      .from("progress")
      .update({
        pushups: current.pushups + save.pushups,
        situps: current.situps + save.situps,
        squats: current.squats + save.squats,
        steps: current.steps + save.steps,
        gold: (current.gold ?? 0) + goldEarned,
        quest_mask: save.mask,
        last_reset: today,
      })
      .eq("user_id", userId);
    if (error) throw new Error(error.message);

    // Upsert today's daily history so stats can chart progress over time.
    const { data: daily, error: dailyFetchErr } = await supabase
      .from("daily_progress")
      .select("pushups, situps, squats, steps, intelligence, work")
      .eq("user_id", userId)
      .eq("date", today)
      .maybeSingle();
    if (dailyFetchErr) throw new Error(dailyFetchErr.message);

    const { error: dailyErr } = await supabase.from("daily_progress").upsert(
      {
        user_id: userId,
        date: today,
        pushups: (daily?.pushups ?? 0) + save.pushups,
        situps: (daily?.situps ?? 0) + save.situps,
        squats: (daily?.squats ?? 0) + save.squats,
        steps: (daily?.steps ?? 0) + save.steps,
        intelligence: daily?.intelligence ?? 0,
        work: daily?.work ?? 0,
      },
      { onConflict: "user_id,date" },
    );
    if (dailyErr) throw new Error(dailyErr.message);
  },
};
