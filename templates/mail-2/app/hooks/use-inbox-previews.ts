import { callAction } from "@agent-native/core/client/hooks";
import { useQueries, type UseQueryResult } from "@tanstack/react-query";
import { useMemo } from "react";

import type { InboxThreadsResult } from "../../shared/inbox-threads";

type Preview = { threadId: string; snippet: string };
export interface InboxPreviewRequestOptions {
  beforeSend?: () => Promise<void>;
  onPolicyBlocked?: (error: unknown) => void;
}

function isDomainPolicyBlocked(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "errorCode" in error &&
    error.errorCode === "gmail_domain_policy_blocked"
  );
}

function combinePreviews(queries: Array<UseQueryResult<Preview[]>>) {
  return Object.fromEntries(
    queries
      .flatMap((query) => query.data ?? [])
      .map(({ threadId, snippet }) => [threadId, snippet]),
  );
}

export function useInboxPreviews(
  accountEmail: string | null,
  threads: Array<{ threadId: string; date: string }>,
  viewerScope: string,
  options: InboxPreviewRequestOptions = {},
) {
  const account = accountEmail?.trim().toLowerCase() ?? "";
  const batches: Array<typeof threads> = [];
  if (account) {
    for (let index = 0; index < threads.length; index += 25) {
      batches.push(threads.slice(index, index + 25));
    }
  }
  return useQueries({
    queries: batches.map((batch) => ({
      queryKey: ["mail-inbox-previews", viewerScope, account, batch],
      queryFn: async ({ signal }) => {
        try {
          return await callAction<Array<{ threadId: string; snippet: string }>>(
            "list-inbox-previews",
            {
              accountEmail: account,
              threadIds: batch.map((thread) => thread.threadId),
            },
            {
              method: "POST",
              uiOnly: true,
              signal,
              ...(options.beforeSend ? { beforeSend: options.beforeSend } : {}),
            },
          );
        } catch (error) {
          if (isDomainPolicyBlocked(error)) options.onPolicyBlocked?.(error);
          throw error;
        }
      },
      gcTime: 0,
      staleTime: 60_000,
      retry: false,
      refetchOnWindowFocus: false,
    })),
    combine: combinePreviews,
  });
}

export function useInboxPreviewData(
  data: InboxThreadsResult | undefined,
  enabled: boolean,
  viewerScope: string,
  options: InboxPreviewRequestOptions = {},
): InboxThreadsResult | undefined {
  const account =
    enabled &&
    !data?.sync?.backgroundPaused &&
    data?.connection.status === "connected"
      ? data.connection.accountEmail
      : null;
  const previews = useInboxPreviews(
    account,
    account
      ? (data?.items ?? [])
          .filter((item) => !item.snippet)
          .map(({ threadId, date }) => ({ threadId, date }))
      : [],
    viewerScope,
    options,
  );
  return useMemo(
    () =>
      !data || !account || !Object.keys(previews).length
        ? data
        : {
            ...data,
            items: data.items.map((item) => {
              const snippet = previews[item.threadId];
              return item.snippet || !snippet ? item : { ...item, snippet };
            }),
          },
    [data, account, previews],
  );
}
