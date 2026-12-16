import { callAction } from "@agent-native/core/client/hooks";
import { useCallback } from "react";

import { MAX_GMAIL_THREADS_PER_OPERATION } from "../../../shared/gmail-outbox";

export function useAutoArchiveFeedback({
  folderId,
  accountEmail,
  onError,
}: {
  folderId: string | null;
  accountEmail: string | undefined;
  onError: (error: unknown) => void;
}) {
  return useCallback(
    (threadIds: readonly string[]) => {
      if (folderId !== "auto-archived" || !accountEmail) return;
      for (
        let start = 0;
        start < threadIds.length;
        start += MAX_GMAIL_THREADS_PER_OPERATION
      ) {
        callAction(
          "undo-auto-archive",
          {
            accountEmail,
            threadIds: threadIds.slice(
              start,
              start + MAX_GMAIL_THREADS_PER_OPERATION,
            ),
            exclude: true,
          },
          { method: "POST" },
        ).catch(onError);
      }
    },
    [accountEmail, folderId, onError],
  );
}
