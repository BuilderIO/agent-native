import { useEffect, useMemo, useState } from "react";

/** Wait before displaying a pending indicator. Hide it immediately when the load settles. */
export function useDelayedLoading(
  pending: boolean,
  { delayMs = 300, scopeKey }: { delayMs?: number; scopeKey?: string } = {},
): boolean {
  const load = useMemo(
    () => (pending ? { delayMs, scopeKey } : null),
    [pending, delayMs, scopeKey],
  );
  const [shownLoad, setShownLoad] = useState<typeof load>(null);

  useEffect(() => {
    if (load === null) return;
    const timeout = setTimeout(() => setShownLoad(load), load.delayMs);
    return () => clearTimeout(timeout);
  }, [load]);

  return load !== null && load === shownLoad;
}
