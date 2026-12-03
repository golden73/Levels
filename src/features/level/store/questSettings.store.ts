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
  setTarget: (key: QuestKey, value: number) => void;
  resetTargets: () => void;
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

export const useQuestSettingsStore = create<QuestSettingsState>()(
  persist(
    (set) => ({
      hydrated: false,
      targets: { ...DEFAULT_QUEST_TARGETS },
      setTarget: (key, value) =>
        set((state) => ({
          targets: {
            ...state.targets,
            [key]: clampQuestTarget(key, value),
          },
        })),
      resetTargets: () => set({ targets: { ...DEFAULT_QUEST_TARGETS } }),
    }),
    {
      name: "levels.questSettings.v1",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ targets: state.targets }),
      merge: (persisted, current) => ({
        ...current,
        targets: sanitizeTargets(persisted),
      }),
      onRehydrateStorage: () => () => {
        useQuestSettingsStore.setState({ hydrated: true });
      },
    },
  ),
);
