import { useCallback, useEffect, useState } from "react";

export const INBOX_READ_DEADLINE_MS = 15_000;

export function useInboxReadDeadline(pending: boolean, scope: string) {
  const [expiredScope, setExpiredScope] = useState<string | null>(null);

  useEffect(() => {
    if (!pending || expiredScope === scope) return;
    const timer = setTimeout(
      () => setExpiredScope(scope),
      INBOX_READ_DEADLINE_MS,
    );
    return () => clearTimeout(timer);
  }, [expiredScope, pending, scope]);

  useEffect(() => {
    if (expiredScope === null) return;
    if (expiredScope !== scope || !pending) setExpiredScope(null);
  }, [expiredScope, pending, scope]);

  const reset = useCallback(() => {
    setExpiredScope((current) => (current === scope ? null : current));
  }, [scope]);

  return { expired: expiredScope === scope, reset };
}
