import {
  currentActionQueryCacheBinding,
  runActionQueryRead,
  useActionQueryCanFetch,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  addSurfaceVisibilityListener,
  isSurfaceHidden,
} from "@agent-native/core/surface-visibility";
import {
  CancelledError,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { useDeferredReadOpen } from "../lib/inbox-first-paint";
import {
  callInteractiveMailAction as callAction,
  useActionMutation,
  useActionQuery,
} from "../lib/mail-action-hooks";
import { useSurfaceHidden } from "./use-surface-hidden";

export type ScheduledSendItem = {
  id: string;
  accountEmail: string;
  draftId: string;
  subject: string;
  recipients: string[];
  sendAt: string;
  status: "queued" | "processing" | "failed";
  errorCode?: string;
};

const POLL_MS = 30_000;
const MIN_FLUSH_GAP_MS = 20_000;
const MAX_FLUSH_GAP_MS = 5 * 60_000;
const MAX_FLUSH_TIMER_MS = 60 * 60_000;
const MAX_SCHEDULED_PAGES = 100;

type ScheduledSendPage = {
  items: ScheduledSendItem[];
  nextCursor?: string | null;
};

function earliestPendingSendMs(
  items: readonly ScheduledSendItem[],
): number | null {
  let earliest = Number.POSITIVE_INFINITY;
  for (const item of items) {
    if (item.status === "failed") continue;
    const at = Date.parse(item.sendAt);
    if (Number.isFinite(at) && at < earliest) earliest = at;
  }
  return Number.isFinite(earliest) ? earliest : null;
}

/**
 * The scheduled sends for this account. While the app is open it also sends the
 * ones that came due: the browser is the interactive caller, so a send still
 * goes out when background Gmail traffic is paused.
 */
export function useScheduledSends(
  accountEmail: string | undefined,
  enabled: boolean,
  options?: {
    immediate?: boolean;
    onFlushFailure?: (error: unknown) => void;
  },
) {
  const t = useT();
  const queryClient = useQueryClient();
  const surfaceHidden = useSurfaceHidden();
  const readOpen = useDeferredReadOpen(options?.immediate === true);
  const active = enabled && readOpen && Boolean(accountEmail);
  const params = accountEmail ? { accountEmail } : {};
  const queryKey = ["action", "list-scheduled-gmail-sends", params];
  const query = useActionQuery<ScheduledSendPage>(
    "list-scheduled-gmail-sends",
    params,
    {
      method: "GET",
      enabled: active,
      refetchInterval: surfaceHidden ? false : POLL_MS,
      refetchIntervalInBackground: false,
      retry: false,
    },
  );
  const firstPage = query.data;
  const nextCursor = firstPage?.nextCursor;
  const hasContinuation = Boolean(nextCursor);
  const firstPageVersion =
    queryClient.getQueryState(queryKey)?.dataUpdateCount ?? 0;
  const continuationKey = [...queryKey, "continuation", firstPageVersion];
  const canFetch = useActionQueryCanFetch(continuationKey);
  const continuation = useQuery({
    queryKey: continuationKey,
    enabled: active && canFetch && hasContinuation && !surfaceHidden,
    gcTime: 0,
    staleTime: "static",
    refetchOnWindowFocus: false,
    retry: false,
    queryFn: async ({ signal }) => {
      const binding = currentActionQueryCacheBinding();
      const assertActive = async () => {
        signal.throwIfAborted();
        if (isSurfaceHidden() || currentActionQueryCacheBinding() !== binding)
          throw new CancelledError({ revert: true });
      };
      const items = [...(firstPage?.items ?? [])];
      const seen = new Set<string>();
      let cursor = nextCursor;
      for (let page = 1; page < MAX_SCHEDULED_PAGES; page += 1) {
        await assertActive();
        if (!cursor) return { items };
        if (seen.has(cursor))
          throw new Error("Scheduled sends pagination did not advance.");
        seen.add(cursor);
        const result = await runActionQueryRead(
          queryClient,
          queryKey,
          signal,
          (onResponse) =>
            callAction<ScheduledSendPage>(
              "list-scheduled-gmail-sends",
              { ...params, cursor },
              {
                method: "GET",
                signal,
                beforeSend: assertActive,
                onResponse,
              },
            ),
        );
        await assertActive();
        items.push(...result.items);
        cursor = result.nextCursor;
        if (!cursor) return { items };
      }
      throw new Error("Scheduled sends exceeded the pagination limit.");
    },
  });
  useEffect(() => {
    if (surfaceHidden)
      void queryClient.cancelQueries({
        queryKey: continuationKey,
        exact: true,
      });
  }, [accountEmail, firstPageVersion, queryClient, surfaceHidden]);
  const flush = useActionMutation<{
    results: Array<{ status: string; errorCode?: string }>;
  }>("flush-scheduled-gmail-sends", {
    skipActionQueryInvalidation: true,
    errorNotification: "shared",
    errorLabel: t("mail.compose.scheduledSendFailed"),
  });
  const flushRef = useRef(flush.mutateAsync);
  flushRef.current = flush.mutateAsync;
  const busyRef = useRef(false);
  const lastFlushRef = useRef(0);
  const failuresRef = useRef(0);
  const onFlushFailureRef = useRef(options?.onFlushFailure);
  onFlushFailureRef.current = options?.onFlushFailure;
  const [flushFailure, setFlushFailure] = useState<{ error: unknown } | null>(
    null,
  );
  const flushGapMs = () =>
    Math.min(MAX_FLUSH_GAP_MS, MIN_FLUSH_GAP_MS * 2 ** failuresRef.current);
  const items = hasContinuation
    ? continuation.isSuccess
      ? continuation.data.items
      : undefined
    : query.data?.items;
  const visibleItems =
    items ?? (continuation.isPending ? (firstPage?.items ?? []) : []);
  useEffect(() => {
    if (!active || !items?.some((item) => item.status !== "failed")) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const clearTimer = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    };
    const scheduleNext = () => {
      clearTimer();
      if (disposed || isSurfaceHidden()) return;
      const earliest = earliestPendingSendMs(items);
      if (earliest === null) return;
      const now = Date.now();
      const gapRemaining =
        lastFlushRef.current > 0
          ? Math.max(0, lastFlushRef.current + flushGapMs() - now)
          : 0;
      const delay = Math.min(
        MAX_FLUSH_TIMER_MS,
        Math.max(gapRemaining, earliest - now),
      );
      timer = setTimeout(() => {
        timer = null;
        flushDue();
      }, delay);
    };
    const flushDue = () => {
      if (disposed || isSurfaceHidden()) return;
      const now = Date.now();
      const earliest = earliestPendingSendMs(items);
      if (earliest === null) return;
      if (busyRef.current) {
        clearTimer();
        timer = setTimeout(() => {
          timer = null;
          flushDue();
        }, MIN_FLUSH_GAP_MS);
        return;
      }
      if (now - lastFlushRef.current < flushGapMs() || earliest > now) {
        scheduleNext();
        return;
      }
      clearTimer();
      busyRef.current = true;
      lastFlushRef.current = now;
      void flushRef
        .current({})
        .then(({ results }) => {
          const completed = results.some(
            (result) => result.status === "completed",
          );
          const retrying = results.some((result) => result.status === "retry");
          const failed = results.find((result) => result.status === "failed");
          failuresRef.current =
            retrying && !completed ? failuresRef.current + 1 : 0;
          if (failed) {
            const failure = new Error(
              failed.errorCode ?? "gmail_send_failed",
            ) as Error & { errorCode?: string };
            failure.errorCode = failed.errorCode ?? "gmail_send_failed";
            setFlushFailure({ error: failure });
            onFlushFailureRef.current?.(failure);
          } else {
            setFlushFailure(null);
          }
          if (completed) {
            void queryClient.invalidateQueries({
              queryKey: ["action", "list-inbox-threads"],
            });
          }
        })
        .catch((error: unknown) => {
          failuresRef.current += 1;
          setFlushFailure({ error });
          onFlushFailureRef.current?.(error);
        })
        .finally(() => {
          busyRef.current = false;
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-scheduled-gmail-sends"],
          });
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-gmail-drafts"],
          });
          scheduleNext();
        });
    };
    flushDue();
    const unsubscribe = addSurfaceVisibilityListener(() => {
      if (isSurfaceHidden()) {
        clearTimer();
      } else {
        flushDue();
      }
    });
    return () => {
      disposed = true;
      clearTimer();
      unsubscribe();
    };
  }, [active, items, queryClient]);
  const completeQuery = {
    ...(hasContinuation && !query.isError ? continuation : query),
    data: items ? { items } : undefined,
    isFetching:
      query.isFetching || (hasContinuation && continuation.isFetching),
    refetch: query.refetch,
    readState:
      hasContinuation && !query.isError
        ? continuation.isError
          ? {
              status: "failed" as const,
              error: continuation.error,
              retry: query.refetch,
            }
          : continuation.isSuccess
            ? { status: "ready" as const, data: continuation.data }
            : { status: "pending" as const }
        : query.readState,
  };
  return { items: visibleItems, query: completeQuery, flushFailure };
}

/** Unschedule: the message stays in Drafts and is no longer sent. */
export function useUnscheduleSend() {
  const queryClient = useQueryClient();
  const cancel = useActionMutation("cancel-scheduled-gmail-send", {
    skipActionQueryInvalidation: true,
  });
  return {
    unschedule: (id: string): Promise<void> =>
      cancel
        .mutateAsync({ id })
        .then(() => undefined)
        .finally(() => {
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-scheduled-gmail-sends"],
          });
          void queryClient.invalidateQueries({
            queryKey: ["action", "list-gmail-drafts"],
          });
        }),
    isPending: cancel.isPending,
  };
}
