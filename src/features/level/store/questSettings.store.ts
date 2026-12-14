import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  clampQuestTarget,
  DEFAULT_QUEST_TARGETS,
  QUEST_TARGET_KEYS,
  type QuestKey,
  type QuestTargets,
} from "../questTargets";

export {
  clampQuestTarget,
  DEFAULT_QUEST_TARGETS,
} from "../questTargets";
export type { QuestKey, QuestTargets } from "../questTargets";

interface QuestSettingsState {
  hydrated: boolean;
  targets: QuestTargets;
  /** Default true so existing players are not forced through first-run setup. */
  onboardingComplete: boolean;
  setTarget: (key: QuestKey, value: number) => void;
  setTargets: (targets: QuestTargets) => void;
  resetTargets: () => void;
  beginOnboarding: () => void;
  completeOnboarding: () => void;
}

/** Clamps every stored key, falling back to defaults when malformed. */
function sanitizeTargets(persisted: unknown): QuestTargets {
  const stored = (
    persisted as { targets?: Partial<Record<QuestKey, unknown>> } | null
  )?.targets;
  const targets = { ...DEFAULT_QUEST_TARGETS };
  for (const key of QUEST_TARGET_KEYS) {
    const raw = stored?.[key];
    if (typeof raw === "number" && Number.isFinite(raw)) {
      targets[key] = clampQuestTarget(key, raw);
    }
  }
  return targets;
}

function sanitizeOnboarding(persisted: unknown): boolean {
  const stored = persisted as { onboardingComplete?: unknown } | null;
  return typeof stored?.onboardingComplete === "boolean"
    ? stored.onboardingComplete
    : true;
}

export const useQuestSettingsStore = create<QuestSettingsState>()(
  persist(
    (set) => ({
      hydrated: false,
      targets: { ...DEFAULT_QUEST_TARGETS },
      onboardingComplete: true,
      setTarget: (key, value) =>
        set((state) => ({
          targets: {
            ...state.targets,
            [key]: clampQuestTarget(key, value),
          },
        })),
      setTargets: (targets) =>
        set((state) => ({
          targets: Object.fromEntries(
            QUEST_TARGET_KEYS.map((key) => [
              key,
              clampQuestTarget(key, targets[key] ?? state.targets[key]),
            ]),
          ) as QuestTargets,
        })),
      resetTargets: () => set({ targets: { ...DEFAULT_QUEST_TARGETS } }),
      beginOnboarding: () => set({ onboardingComplete: false }),
      completeOnboarding: () => set({ onboardingComplete: true }),
    }),
    {
      name: "levels.questSettings.v1",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        targets: state.targets,
        onboardingComplete: state.onboardingComplete,
      }),
      merge: (persisted, current) => ({
        ...current,
        targets: sanitizeTargets(persisted),
        onboardingComplete: sanitizeOnboarding(persisted),
      }),
      onRehydrateStorage: () => () => {
        useQuestSettingsStore.setState({ hydrated: true });
      },
    },
  ),
);
