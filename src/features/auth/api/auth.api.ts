import { supabase } from "../../../services/api/supabase";

/**
 * Auth via Supabase. Credentials live in auth.users;
 * the username is stored in the linked `profiles` table as a display name.
 */
export const authApi = {
  async login(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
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

  /** Clears the local session without calling the server (used after deletion). */
  async logoutLocal() {
    await supabase.auth.signOut({ scope: "local" });
  },

  /** Deletes the signed-in account and all cascaded rows via the Edge Function. */
  async deleteAccount() {
    const { data, error } = await supabase.functions.invoke("delete-account");
    if (error) throw new Error("Could not delete account. Please try again.");
    if (!data || data.deleted !== true) {
      throw new Error("Could not delete account. Please try again.");
    }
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
