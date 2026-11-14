import { Redirect } from "expo-router";
import { useAuthStore } from "../features/auth";

/** Entry route — sends users to login or the main tabs based on session. */
export default function Index() {
  const userId = useAuthStore((s) => s.userId);
  return <Redirect href={userId ? "/(tabs)/today" : "/(auth)/login"} />;
}
