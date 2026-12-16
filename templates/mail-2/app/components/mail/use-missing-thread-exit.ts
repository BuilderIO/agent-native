import { useEffect, useRef } from "react";

export function isMissingThreadError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const status = "status" in error ? Number(error.status) : 0;
  const code = "errorCode" in error ? String(error.errorCode) : "";
  if (code === "mailbox_syncing") return false;
  return status === 404 || code === "gmail_resource_not_found";
}

export function useMissingThreadExit({
  threadId,
  error,
  onGone,
}: {
  threadId: string | null;
  error: unknown;
  onGone: (threadId: string) => void;
}) {
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!threadId || !isMissingThreadError(error)) {
      handled.current = null;
      return;
    }
    if (handled.current === threadId) return;
    handled.current = threadId;
    onGone(threadId);
  }, [threadId, error, onGone]);
}
