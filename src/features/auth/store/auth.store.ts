import { create } from "zustand";
import {
  offlineKey,
  readOfflineCache,
  writeOfflineCache,
} from "../../../shared/utils/offlineCache";
import { authApi } from "../api/auth.api";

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
  login: (identifier: string, password: string) => Promise<boolean>;
  register: (email: string, password: string, username: string) => Promise<boolean>;
  logout: () => Promise<void>;
  loadProfile: (userId: string) => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  userId: null,
  username: null,
  isProfileCached: false,
  isReady: false,
  isLoading: false,
  error: null,

  async login(identifier, password) {
    set({ isLoading: true, error: null });
    try {
      const { user } = await authApi.login(identifier, password);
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
    await authApi.logout();
    set({ userId: null, username: null, isProfileCached: false, error: null });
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
