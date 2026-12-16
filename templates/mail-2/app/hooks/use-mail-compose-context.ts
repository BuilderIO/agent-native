import { useCallback, useEffect, useState } from "react";

import type { StoredMailComposeDraft } from "./use-mail-compose-drafts";

/** Keep a restored draft's origin independent of the currently visible route. */
export function useMailComposeContext({
  identity,
  contextDraftId,
  contextThreadId,
}: {
  identity: string | null;
  contextDraftId: string | null;
  contextThreadId: string | null;
}) {
  const [restored, setRestored] = useState<{
    identity: string;
    contextDraftId: string | null;
    contextThreadId: string | null;
  } | null>(null);
  const restore = useCallback(
    (
      saved: Pick<
        StoredMailComposeDraft,
        "contextDraftId" | "contextThreadId" | "threading"
      >,
    ) => {
      if (!identity) return;
      setRestored({
        identity,
        contextDraftId: saved.contextDraftId ?? null,
        contextThreadId:
          saved.contextThreadId ?? saved.threading?.threadId ?? null,
      });
    },
    [identity],
  );
  const reset = useCallback(() => setRestored(null), []);
  useEffect(reset, [identity, reset]);
  const current = restored?.identity === identity ? restored : null;
  return {
    contextDraftId: current ? current.contextDraftId : contextDraftId,
    contextThreadId: current ? current.contextThreadId : contextThreadId,
    restore,
    reset,
  };
}
