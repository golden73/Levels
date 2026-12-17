/**
 * Manual Supabase types for the tables/RPCs used by the app.
 * Regenerate from the Supabase schema when the CLI is available.
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; username: string; created_at: string | null };
        Insert: { id: string; username: string; created_at?: string | null };
        Update: { id?: string; username?: string; created_at?: string | null };
        Relationships: [];
      };
      progress: {
        Row: {
          user_id: string;
          pushups: number;
          situps: number;
          squats: number;
          steps: number;
          intelligence: number;
          work: number;
          quest_mask: string;
          last_reset: string;
          gold: number;
        };
        Insert: {
          user_id: string;
          pushups?: number;
          situps?: number;
          squats?: number;
          steps?: number;
          intelligence?: number;
          work?: number;
          quest_mask?: string;
          last_reset?: string;
          gold?: number;
        };
        Update: {
          user_id?: string;
          pushups?: number;
          situps?: number;
          squats?: number;
          steps?: number;
          intelligence?: number;
          work?: number;
          quest_mask?: string;
          last_reset?: string;
          gold?: number;
        };
        Relationships: [];
      };
      daily_progress: {
        Row: {
          user_id: string;
          date: string;
          pushups: number;
          situps: number;
          squats: number;
          steps: number;
          intelligence: number;
          work: number;
        };
        Insert: {
          user_id: string;
          date?: string;
          pushups?: number;
          situps?: number;
          squats?: number;
          steps?: number;
          intelligence?: number;
          work?: number;
        };
        Update: {
          user_id?: string;
          date?: string;
          pushups?: number;
          situps?: number;
          squats?: number;
          steps?: number;
          intelligence?: number;
          work?: number;
        };
        Relationships: [];
      };
      exams: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          subject: string | null;
          exam_date: string;
          score: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          subject?: string | null;
          exam_date: string;
          score?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          subject?: string | null;
          exam_date?: string;
          score?: number | null;
          created_at?: string;
        };
        Relationships: [];
      };
      user_items: {
        Row: {
          user_id: string;
          item_id: string;
          equipped: boolean;
          acquired_at: string;
        };
        Insert: {
          user_id: string;
          item_id: string;
          equipped?: boolean;
          acquired_at?: string;
        };
        Update: {
          user_id?: string;
          item_id?: string;
          equipped?: boolean;
          acquired_at?: string;
        };
        Relationships: [];
      };
      error_events: {
        Row: {
          id: number;
          user_id: string;
          created_at: string;
          area: string;
          message: string;
          context: Json;
        };
        Insert: {
          id?: never;
          user_id?: string;
          created_at?: string;
          area: string;
          message: string;
          context?: Json;
        };
        Update: {
          id?: never;
          user_id?: string;
          created_at?: string;
          area?: string;
          message?: string;
          context?: Json;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      complete_daily_quest: {
        Args: {
          p_date: string;
          p_mode: string;
          p_pushups?: number;
          p_situps?: number;
          p_squats?: number;
          p_steps?: number;
          p_mask?: string;
        };
        Returns: {
          applied: boolean;
          already_completed: boolean;
          exp_gained: number;
          gold_gained: number;
          daily_status: string;
        }[];
      };
      get_level: {
        Args: { p_user_id: string };
        Returns: {
          level: number;
          exp_within_level: number;
          exp_needed_to_clear_level: number;
          xp_percent: number;
        }[];
      };
      buy_item: {
        Args: { p_item_id: string };
        Returns: boolean;
      };
      get_leaderboard: {
        Args: { p_limit?: number };
        Returns: {
          rank: number;
          username: string;
          level: number;
          total_exp: number;
          is_me: boolean;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
