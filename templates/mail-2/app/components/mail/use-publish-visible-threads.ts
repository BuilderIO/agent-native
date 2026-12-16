import { useEffect } from "react";

import {
  MAIL_MATCH_MAX_THREADS,
  MAIL_VISIBLE_THREADS_APP_STATE_KEY,
  type MailVisibleThreads,
} from "../../../shared/mail-match";
import { writeMailAppState } from "../../lib/mail-app-state";
import { TAB_ID } from "../../lib/tab-id";

const SETTLE_MS = 400;

export function usePublishVisibleThreads({
  enabled,
  accountEmail,
  items,
}: {
  enabled: boolean;
  accountEmail: string | undefined;
  items: readonly { threadId: string }[];
}) {
  const value =
    enabled && accountEmail
      ? JSON.stringify({
          accountEmail,
          threadIds: items
            .slice(0, MAIL_MATCH_MAX_THREADS)
            .map(({ threadId }) => threadId),
        } satisfies MailVisibleThreads)
      : null;
  useEffect(() => {
    if (value === null) return;
    const timer = setTimeout(() => {
      void writeMailAppState(
        MAIL_VISIBLE_THREADS_APP_STATE_KEY,
        JSON.parse(value),
        {
          requestSource: TAB_ID,
        },
      ).catch((error: unknown) => {
        if (navigator.onLine !== false)
          console.error("Failed to publish the open Mail list.", error);
      });
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [value]);
}
