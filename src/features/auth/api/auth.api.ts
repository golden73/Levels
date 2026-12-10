import { supabase } from "../../../services/api/supabase";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Supabase Auth signs in by email only. Resolve a username through a
 * security-definer RPC, then use the normal email/password sign-in.
 */
async function resolveEmail(identifier: string): Promise<string> {
  const value = identifier.trim();
  if (EMAIL_PATTERN.test(value)) return value;

  const { data, error } = await supabase.rpc("get_email_by_username", {
    p_username: value,
  });
  if (error) throw new Error(error.message);
  if (typeof data !== "string" || !data) {
    // Same message Supabase uses, so usernames can't be enumerated here.
    throw new Error("Invalid login credentials");
  }
  return data;
}

/**
 * Auth via Supabase. Credentials live in auth.users;
 * the username is stored in the linked `profiles` table.
 */
export const authApi = {
  async login(identifier: string, password: string) {
    const email = await resolveEmail(identifier);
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
