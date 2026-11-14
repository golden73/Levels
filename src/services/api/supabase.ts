import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { env } from "../../config/env";

/**
 * Supabase client. Sessions are persisted via AsyncStorage so
 * the user stays logged in across app restarts.
 * The anon key is safe to expose — row access is protected by RLS.
 */
export const supabase = createClient(
  env.supabaseUrl,
  env.supabaseAnonKey,
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);
