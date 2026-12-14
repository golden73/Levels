import { create } from "zustand";
import { setDailyQuestReminderEnabled } from "../../../services/notifications/notifications";
import {
  offlineKey,
  readOfflineCache,
  writeOfflineCache,
} from "../../../shared/utils/offlineCache";
import { resetQuestQueueState } from "../../level/offlineQueue";
import { useQuestSettingsStore } from "../../level/store/questSettings.store";
import { authApi } from "../api/auth.api";
import { clearLocalUserData } from "../localData";

interface CachedProfile {
  username: string;
}

function isCachedProfile(value: unknown): value is CachedProfile {
  const v = value as Partial<CachedProfile> | null;
  return !!v && typeof v.username === "string";
}

interface AuthState {
  userId: string | null;
  username: string | null;
  isProfileCached: boolean;
  /** False until the stored session has been checked once. */
  isReady: boolean;
  isLoading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, password: string, username: string) => Promise<boolean>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<boolean>;
  loadProfile: (userId: string) => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  userId: null,
  username: null,
  isProfileCached: false,
  isReady: false,
  isLoading: false,
  error: null,

  async login(email, password) {
    set({ isLoading: true, error: null });
    try {
      const { user } = await authApi.login(email, password);
      if (!user) throw new Error("No user returned");
      set({ userId: user.id, isLoading: false });
      await useAuthStore.getState().loadProfile(user.id);
      return true;
    } catch (e) {
      set({
        isLoading: false,
        error: e instanceof Error ? e.message : "Login failed",
      });
      return false;
    }
  },

  async register(email, password, username) {
    set({ isLoading: true, error: null });
    try {
      const { user } = await authApi.register(email, password, username);
      if (!user) throw new Error("No user returned");
      useQuestSettingsStore.getState().beginOnboarding();
      set({ userId: user.id, isLoading: false });
      await useAuthStore.getState().loadProfile(user.id);
      return true;
    } catch (e) {
      set({
        isLoading: false,
        error: e instanceof Error ? e.message : "Signup failed",
      });
      return false;
    }
  },

  async logout() {
    const userId = get().userId;
    await authApi.logout();
    if (userId) await clearLocalUserData(userId);
    useQuestSettingsStore.getState().completeOnboarding();
    resetQuestQueueState();
    set({ userId: null, username: null, isProfileCached: false, error: null });
  },

  async deleteAccount() {
    const userId = get().userId;
    set({ isLoading: true, error: null });
    try {
      await authApi.deleteAccount();
      await authApi.logoutLocal().catch(() => {
        // The server account is gone; a stale local session must not block deletion.
      });
      await setDailyQuestReminderEnabled(false).catch(() => {
        // The reminder is a local preference; never fail deletion over it.
      });
      if (userId) await clearLocalUserData(userId);
      useQuestSettingsStore.getState().resetTargets();
      useQuestSettingsStore.getState().completeOnboarding();
      resetQuestQueueState();
      set({
        userId: null,
        username: null,
        isProfileCached: false,
        isLoading: false,
        error: null,
      });
      return true;
    } catch (e) {
      set({
        isLoading: false,
        error: e instanceof Error ? e.message : "Could not delete account",
      });
      return false;
    }
  },

  async loadProfile(userId) {
    const key = offlineKey("profile", userId);
    try {
      const profile = await authApi.getProfile(userId);
      set({ username: profile.username, isProfileCached: false });
      await writeOfflineCache(key, { username: profile.username });
    } catch {
      const cached = await readOfflineCache(key, isCachedProfile);
      set({
        username: cached?.username ?? "Player",
        isProfileCached: !!cached,
      });
    }
  },

  clearError: () => set({ error: null }),
}));
