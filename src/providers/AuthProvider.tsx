import { useEffect } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../services/api/supabase";
import { useAuthStore } from "../features/auth";

/**
 * Subscribes to Supabase auth state.
 * Session persistence is handled by supabase-js (AsyncStorage);
 * this keeps the zustand store in sync with it.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const setUserId = useAuthStore((s) => s.loadProfile);

  useEffect(() => {
    const syncSession = async (session: Session | null) => {
      if (session?.user) {
        useAuthStore.setState({ userId: session.user.id, isReady: true });
        await setUserId(session.user.id);
      } else {
        useAuthStore.setState({
          userId: null,
          username: null,
          isProfileCached: false,
          isReady: true,
        });
      }
    };

    void supabase.auth.getSession().then(({ data }) => syncSession(data.session));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void syncSession(session);
    });

    return () => subscription.unsubscribe();
  }, [setUserId]);

  return <>{children}</>;
}
