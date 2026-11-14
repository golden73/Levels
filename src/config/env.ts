import Constants from "expo-constants";

/**
 * Typed access to env vars. Only EXPO_PUBLIC_* vars are exposed to the app.
 * Values are baked in at bundle time — restart the dev server after changing .env
 *
 * NOTE: process.env.EXPO_PUBLIC_* must be accessed statically (Expo lint rule),
 * so vars are declared here explicitly.
 */
function fallback(name: string): string | undefined {
  return Constants.expoConfig?.extra?.[name];
}

const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? fallback("EXPO_PUBLIC_SUPABASE_URL");
const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  fallback("EXPO_PUBLIC_SUPABASE_ANON_KEY");

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error(
    "Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY. Add them to your .env (see .env.example).",
  );
}

export const env = {
  supabaseUrl: SUPABASE_URL,
  supabaseAnonKey: SUPABASE_ANON_KEY,
} as const;
