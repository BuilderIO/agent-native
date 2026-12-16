import { useEffect } from "react";

import { useActionQuery } from "../../lib/mail-action-hooks";
import { MAIL_INBOX_PUSH_EVENT } from "../../lib/mail-inbox-push-events";
import type { ServerSplitCount } from "./apply-server-split-counts";

interface MailSplitCountsResult {
  status: "ok" | "unavailable";
  splits: ServerSplitCount[];
}

export function useServerSplitCounts({
  enabled,
  accountEmail,
  settingsRevision,
  viewerQueryKeyScope = [],
}: {
  enabled: boolean;
  accountEmail: string;
  settingsRevision: number;
  viewerQueryKeyScope?: readonly string[];
}): {
  splits: ServerSplitCount[] | undefined;
  fetchedAt: number;
} {
  const normalizedAccount = accountEmail.trim().toLowerCase();
  const active = enabled && Boolean(normalizedAccount);
  const query = useActionQuery<MailSplitCountsResult>(
    "get-mail-split-counts",
    { accountEmail: normalizedAccount },
    {
      uiOnly: true,
      enabled: active,
      queryKeyScope: [
        ...viewerQueryKeyScope,
        normalizedAccount,
        settingsRevision,
      ],
      staleTime: 60_000,
      refetchInterval: 120_000,
      refetchIntervalInBackground: false,
    },
  );
  const refetch = query.refetch;
  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    const onPush = (event: Event) => {
      const pushed = (
        event as CustomEvent<{ accountEmail?: unknown } | undefined>
      ).detail?.accountEmail;
      if (
        typeof pushed === "string" &&
        pushed.trim().toLowerCase() !== normalizedAccount
      )
        return;
      void refetch();
    };
    window.addEventListener(MAIL_INBOX_PUSH_EVENT, onPush);
    return () => {
      window.removeEventListener(MAIL_INBOX_PUSH_EVENT, onPush);
    };
  }, [active, normalizedAccount, refetch]);
  return {
    splits: query.data?.status === "ok" ? query.data.splits : undefined,
    fetchedAt: query.dataUpdatedAt,
  };
}
