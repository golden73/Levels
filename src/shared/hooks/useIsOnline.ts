import { useEffect, useState } from "react";
import NetInfo from "@react-native-community/netinfo";

export function useIsOnline() {
  const [isOnline, setIsOnline] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (mounted) {
        setIsOnline(state.isConnected === true && state.isInternetReachable !== false);
      }
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  return { isOnline, isOffline: isOnline === false };
}
