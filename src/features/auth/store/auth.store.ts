import { create } from "zustand";
import { authApi } from "../api/auth.api";

interface AuthState {
  userId: string | null;
  username: string | null;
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
    set({ userId: null, username: null, error: null });
  },

  async loadProfile(userId) {
    try {
      const profile = await authApi.getProfile(userId);
      set({ username: profile.username });
    } catch {
      set({ username: "Player" });
    }
  },

  clearError: () => set({ error: null }),
}));
