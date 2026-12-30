import { useCallback, useEffect, useRef } from "react";

export interface UsePointerDownPrefetchOptions {
  cooldownMs?: number;
}

export function usePointerDownPrefetch<TArg>(
  prefetch: (arg: TArg) => void | Promise<unknown>,
  options?: UsePointerDownPrefetchOptions,
) {
  const cooldownMs = options?.cooldownMs ?? 4_000;
  const prefetchRef = useRef(prefetch);
  prefetchRef.current = prefetch;
  const timestampsRef = useRef(new Map<string, number>());

  useEffect(
    () => () => {
      timestampsRef.current.clear();
    },
    [],
  );

  const triggerPrefetch = useCallback(
    (key: string, arg: TArg) => {
      if (!key) return;
      const now = Date.now();
      const last = timestampsRef.current.get(key) ?? 0;
      if (now - last < cooldownMs) return;
      timestampsRef.current.set(key, now);
      if (timestampsRef.current.size > 120) {
        const oldestKey = timestampsRef.current.keys().next().value;
        if (oldestKey !== undefined) {
          timestampsRef.current.delete(oldestKey);
        }
      }
      const result = prefetchRef.current(arg);
      if (result && typeof (result as Promise<unknown>).catch === "function") {
        (result as Promise<unknown>).catch((error: unknown) => {
          timestampsRef.current.delete(key);
          console.debug("pointerdown prefetch failed", error);
        });
      }
    },
    [cooldownMs],
  );

  const resetPrefetchCache = useCallback(() => {
    timestampsRef.current.clear();
  }, []);

  return { triggerPrefetch, resetPrefetchCache };
}
