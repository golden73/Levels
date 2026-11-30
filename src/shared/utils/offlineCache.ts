import { storage } from "../../services/storage/storage";

export function offlineKey(name: string, userId: string | null | undefined): string {
  return `offline:v1:${name}:${userId ?? "anonymous"}`;
}

export async function readOfflineCache<T>(
  key: string,
  isValid: (value: unknown) => value is T,
): Promise<T | null> {
  try {
    const cached = await storage.get<unknown>(key);
    return cached && isValid(cached) ? cached : null;
  } catch {
    return null;
  }
}

export async function writeOfflineCache(key: string, value: unknown): Promise<void> {
  try {
    await storage.set(key, value);
  } catch {
    // Cache failures must never break the online path.
  }
}
