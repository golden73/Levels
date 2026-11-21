import { storage } from "../../services/storage/storage";
import type { QuestTargets } from "./schemas";

export const PENDING_QUEST_TARGETS_KEY = "sage.pendingQuestTargets";

export async function savePendingQuestTargets(targets: QuestTargets) {
  await storage.set(PENDING_QUEST_TARGETS_KEY, targets);
}

export async function loadPendingQuestTargets(): Promise<QuestTargets | null> {
  return storage.get<QuestTargets>(PENDING_QUEST_TARGETS_KEY);
}

export async function clearPendingQuestTargets(): Promise<void> {
  await storage.remove(PENDING_QUEST_TARGETS_KEY);
}
