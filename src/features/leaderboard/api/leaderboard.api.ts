import { supabase } from "../../../services/api/supabase";

export interface LeaderboardRow {
  rank: number;
  username: string;
  level: number;
  totalExp: number;
  isMe: boolean;
}

interface LeaderboardRpcRow {
  rank: number | string;
  username: string;
  level: number | string;
  total_exp: number | string;
  is_me: boolean;
}

function toRow(row: LeaderboardRpcRow): LeaderboardRow {
  return {
    rank: Number(row.rank ?? 0),
    username: row.username ?? "Player",
    level: Number(row.level ?? 0),
    totalExp: Number(row.total_exp ?? 0),
    isMe: row.is_me === true,
  };
}

export const leaderboardApi = {
  async getLeaderboard(limit = 50): Promise<LeaderboardRow[]> {
    const { data, error } = await supabase.rpc("get_leaderboard", {
      p_limit: limit,
    });
    if (error) throw new Error(error.message);
    return ((data ?? []) as LeaderboardRpcRow[]).map(toRow);
  },
};
