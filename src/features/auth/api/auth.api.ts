import { supabase } from "../../../services/api/supabase";

/**
 * Auth via Supabase. Credentials live in auth.users;
 * the username is stored in the linked `profiles` table.
 */
export const authApi = {
  async login(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw new Error(error.message);
    return data;
  },

  async register(email: string, password: string, username: string) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { username } },
    });
    if (error) throw new Error(error.message);
    return data;
  },

  async logout() {
    await supabase.auth.signOut();
  },

  /** Fetches the profile row (username etc.) for the signed-in user. */
  async getProfile(userId: string) {
    const { data, error } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", userId)
      .single();
    if (error) throw new Error(error.message);
    return data as { username: string };
  },
};
