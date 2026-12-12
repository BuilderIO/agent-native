import type { SyncCacheDriver } from "./types.js";

/**
 * In-process driver. Every method is synchronous. Keys are often
 * user-supplied (emails, session tokens), so the store is bounded:
 * `maxEntries` evicts the oldest-written entry first.
 */
export function createMemoryCacheDriver(options: {
  maxEntries: number;
}): SyncCacheDriver {
  const { maxEntries } = options;
  if (!(maxEntries > 0)) {
    throw new Error(
      `createMemoryCacheDriver: maxEntries must be positive, got ${maxEntries}`,
    );
  }
  const entries = new Map<string, { value: unknown; expiresAt: number }>();
  const entryKey = (namespace: string, key: string) =>
    `${namespace}\u0000${key}`;

  return {
    id: "memory",
    get(namespace, key) {
      const id = entryKey(namespace, key);
      const hit = entries.get(id);
      if (!hit) return undefined;
      if (hit.expiresAt <= Date.now()) {
        entries.delete(id);
        return undefined;
      }
      return hit.value;
    },
    set(namespace, key, value, ttlMs) {
      const id = entryKey(namespace, key);
      entries.delete(id);
      entries.set(id, { value, expiresAt: Date.now() + ttlMs });
      while (entries.size > maxEntries) {
        const oldest = entries.keys().next();
        if (oldest.done) break;
        entries.delete(oldest.value);
      }
    },
    delete(namespace, key) {
      entries.delete(entryKey(namespace, key));
    },
    clear(namespace) {
      const prefix = `${namespace}\u0000`;
      for (const id of entries.keys()) {
        if (id.startsWith(prefix)) entries.delete(id);
      }
    },
  };
}
