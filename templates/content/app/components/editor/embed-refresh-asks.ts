import {
  EMBED_COPY_REFRESH_INTERVAL_MS,
  isEmbedCopyDue,
} from "@agent-native/core/shared";

export interface EmbedRefreshAsks {
  due(key: string, copiedAt: string): boolean;
  remember(key: string, at: number): void;
}

export function createEmbedRefreshAsks(storageKey: string): EmbedRefreshAsks {
  const askedInTab = new Map<string, number>();

  function readAskedAt(): Map<string, number> {
    const times = new Map(askedInTab);
    let saved: unknown;
    try {
      saved = JSON.parse(window.localStorage.getItem(storageKey) ?? "{}");
    } catch {
      return times;
    }
    if (saved && typeof saved === "object" && !Array.isArray(saved)) {
      for (const [key, at] of Object.entries(saved)) {
        if (
          typeof at === "number" &&
          Number.isFinite(at) &&
          at > (times.get(key) ?? Number.NEGATIVE_INFINITY)
        ) {
          times.set(key, at);
        }
      }
    }
    return times;
  }

  return {
    due(key, copiedAt) {
      return isEmbedCopyDue({
        copiedAt,
        lastAskedAt: readAskedAt().get(key) ?? null,
        now: Date.now(),
      });
    },
    remember(key, at) {
      askedInTab.set(key, at);
      const times = readAskedAt();
      times.set(key, at);
      for (const [entry, time] of times) {
        if (at - time >= EMBED_COPY_REFRESH_INTERVAL_MS) {
          times.delete(entry);
          askedInTab.delete(entry);
        }
      }
      try {
        window.localStorage.setItem(
          storageKey,
          JSON.stringify(Object.fromEntries(times)),
        );
        // coercion-ok: a browser that refuses the write keeps this tab's record, so only another tab may ask again
      } catch {
        return;
      }
    },
  };
}
