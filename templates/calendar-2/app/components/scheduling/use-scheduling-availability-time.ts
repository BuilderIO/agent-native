import { useEffect, useReducer } from "react";

export function useSchedulingAvailabilityTime(
  links: ReadonlyArray<{ isActive: boolean; expiresAt?: string | null }>,
): number {
  const [, refresh] = useReducer((revision: number) => revision + 1, 0);
  const now = Date.now();
  useEffect(() => {
    let next = Infinity;
    for (const link of links) {
      if (!link.isActive || !link.expiresAt) continue;
      const expiry = Date.parse(link.expiresAt);
      if (expiry > now) next = Math.min(next, expiry);
    }
    const timer = Number.isFinite(next)
      ? setTimeout(
          refresh,
          Math.min(Math.max(0, next - Date.now()), 2_147_483_647),
        )
      : undefined;
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      if (timer !== undefined) clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [links, now]);
  return now;
}
