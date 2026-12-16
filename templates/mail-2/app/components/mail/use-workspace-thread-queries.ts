import {
  defaultActionQueryRetry,
  defaultActionQueryRetryDelay,
} from "@agent-native/core/client/use-action";
import { useEffect, useMemo } from "react";

import type { InboxThreadsResult } from "../../../shared/inbox-threads";
import type { getSampleThreadPresentation } from "../../../shared/sample-thread-presentation";
import type { InboxThreadDetailResult } from "../../../shared/thread-detail";
import type { useMailLocalInbox } from "../../hooks/use-mail-local-inbox";
import { actionErrorCode, useActionQuery } from "../../lib/mail-action-hooks";
import {
  readMailSwrThreadDetail,
  writeMailSwrThreadDetail,
} from "../../lib/mail-swr-cache";
import { sampleThreadPreview } from "../../lib/sample-thread-preview";
import {
  GMAIL_THREAD_GC_TIME_MS,
  SAMPLE_THREAD_FAIL_FAST_RETRY,
  SAMPLE_THREAD_GC_TIME_MS,
} from "./inbox-query-cache";
import {
  canReadSelectedGmailThread,
  getRateLimitedReadGuard,
  isSelectionRace,
  selectionRaceRetry,
  selectionRaceRetryDelay,
  rateLimitedReadRetry,
  rateLimitedReadRetryDelay,
  getMailThreadBodyLoadState,
} from "./mail-thread-selection-sync";
import {
  cachedThreadHasCurrentHtml,
  matchingThreadDetail,
} from "./open-mark-read";
import type { InboxThreadItem } from "./types";
import type { useWorkspaceSelectionSync } from "./use-workspace-selection-sync";

export function useWorkspaceThreadQueries({
  threadId,
  gmailAccountEmail,
  snapshot,
  destination,
  selectedItem,
  mailSelectionSync,
  selectedMailThreadId,
  mailSource,
  gmailConnected,
  viewerQueryKeyScope,
  threadPresentation,
  mailSelectionSyncStatus,
  selectedThreadMetadataLoadState,
}: {
  threadId: string | null;
  gmailAccountEmail: string | undefined;
  snapshot: ReturnType<typeof useMailLocalInbox>["snapshot"];
  destination: "mail" | "calendar";
  selectedItem: InboxThreadItem | null;
  mailSelectionSync: ReturnType<
    typeof useWorkspaceSelectionSync
  >["mailSelectionSync"];
  selectedMailThreadId: string | null;
  mailSource: InboxThreadsResult["source"] | undefined;
  gmailConnected: boolean;
  viewerQueryKeyScope: string[];
  threadPresentation: ReturnType<typeof getSampleThreadPresentation>;
  mailSelectionSyncStatus: ReturnType<
    typeof useWorkspaceSelectionSync
  >["mailSelectionSyncStatus"];
  selectedThreadMetadataLoadState?: { loading: boolean; error: boolean };
}) {
  const viewerScope = JSON.stringify(viewerQueryKeyScope);
  const rateLimitGuard = useMemo(
    () =>
      getRateLimitedReadGuard(
        JSON.stringify([gmailAccountEmail, threadId, viewerScope]),
      ),
    [gmailAccountEmail, threadId, viewerScope],
  );
  const gmailThreadParams = {
    accountEmail: gmailAccountEmail ?? "",
    threadId: threadId ?? "",
  };
  // Sample conversation IDs are fictional and belong to the sample mailbox
  // only, so a `sample-*` ID opened under another account must read that
  // account instead of borrowing the sample fixture.
  const isSampleThread =
    threadId?.startsWith("sample-") === true && mailSource === "sample";
  const swrOwnerId =
    typeof viewerQueryKeyScope[0] === "string" ? viewerQueryKeyScope[0] : null;
  const swrOrgId =
    typeof viewerQueryKeyScope[1] === "string" ? viewerQueryKeyScope[1] : null;
  const localCachedThreadDetail = threadId
    ? snapshot.bodies.get(threadId)
    : undefined;
  const swrThreadSnapshot = useMemo(
    () =>
      !isSampleThread &&
      !localCachedThreadDetail &&
      threadId &&
      swrOwnerId &&
      swrOrgId &&
      gmailAccountEmail
        ? readMailSwrThreadDetail(
            {
              ownerId: swrOwnerId,
              orgId: swrOrgId,
              accountEmail: gmailAccountEmail,
            },
            threadId,
          )
        : undefined,
    [
      gmailAccountEmail,
      isSampleThread,
      localCachedThreadDetail,
      swrOrgId,
      swrOwnerId,
      threadId,
    ],
  );
  const cachedThreadDetail =
    localCachedThreadDetail ?? swrThreadSnapshot?.detail;
  const cachedReplyHeadersAvailable =
    cachedThreadDetail &&
    cachedThreadHasCurrentHtml(cachedThreadDetail) &&
    cachedThreadDetail.messages.every(
      (message) =>
        message.cc !== undefined &&
        message.messageId !== undefined &&
        message.subject !== undefined &&
        message.firstInThread !== undefined,
    ) &&
    // The inbox row keeps the freshest message count; a cached detail that is
    // behind it is stale and must not suppress the thread query.
    (selectedItem === null ||
      typeof selectedItem.messageCount !== "number" ||
      selectedItem.messageCount <= cachedThreadDetail.messages.length);
  const gmailThreadQuery = useActionQuery<InboxThreadDetailResult>(
    "get-gmail-thread",
    gmailThreadParams,
    {
      method: "POST",
      ...rateLimitGuard,
      ...(cachedThreadDetail
        ? { initialData: cachedThreadDetail, initialDataUpdatedAt: 0 }
        : {}),
      enabled:
        destination === "mail" &&
        Boolean(
          threadId &&
          selectedItem &&
          selectedItem.threadId === threadId &&
          selectedMailThreadId === threadId &&
          gmailAccountEmail &&
          canReadSelectedGmailThread(mailSelectionSync, selectedMailThreadId),
        ) &&
        mailSource === "gmail" &&
        gmailConnected &&
        (!cachedThreadDetail || !cachedReplyHeadersAvailable),
      gcTime: GMAIL_THREAD_GC_TIME_MS,
      retry: (count, error) =>
        selectionRaceRetry(count, actionErrorCode(error)) ??
        rateLimitedReadRetry(count, error) ??
        defaultActionQueryRetry(count, error),
      retryDelay: (count, error) =>
        isSelectionRace(actionErrorCode(error))
          ? selectionRaceRetryDelay(count)
          : rateLimitedReadRetry(count, error)
            ? rateLimitedReadRetryDelay(error)
            : defaultActionQueryRetryDelay(count),
      queryKeyScope: [...viewerQueryKeyScope, destination],
    },
  );
  const samplePreview =
    isSampleThread && threadId
      ? sampleThreadPreview(
          threadId,
          selectedItem?.threadId === threadId ? selectedItem.date : null,
        )
      : null;
  const sampleThreadQuery = useActionQuery<InboxThreadDetailResult>(
    "get-sample-thread",
    {
      threadId: threadId ?? "",
      // Pin the server detail to the inbox row the user opened so a list that
      // has been on screen for a while cannot date its opened thread later.
      ...(selectedItem?.date ? { threadDate: selectedItem.date } : {}),
    },
    {
      enabled: destination === "mail" && isSampleThread,
      ...(samplePreview
        ? { initialData: samplePreview, initialDataUpdatedAt: 0 }
        : {}),
      gcTime: SAMPLE_THREAD_GC_TIME_MS,
      queryKeyScope: viewerQueryKeyScope,
      ...SAMPLE_THREAD_FAIL_FAST_RETRY,
    },
  );
  const readyGmailDetail =
    matchingThreadDetail(threadId, gmailThreadQuery.data) ??
    matchingThreadDetail(threadId, cachedThreadDetail);
  const freshGmailDetail =
    matchingThreadDetail(threadId, gmailThreadQuery.data) ??
    matchingThreadDetail(threadId, localCachedThreadDetail);
  useEffect(() => {
    if (
      isSampleThread ||
      mailSource !== "gmail" ||
      !gmailConnected ||
      !freshGmailDetail ||
      !swrOwnerId ||
      !swrOrgId ||
      !gmailAccountEmail ||
      freshGmailDetail.messages.length === 0
    ) {
      return;
    }
    writeMailSwrThreadDetail(
      {
        ownerId: swrOwnerId,
        orgId: swrOrgId,
        accountEmail: gmailAccountEmail,
      },
      freshGmailDetail,
    );
  }, [
    freshGmailDetail,
    gmailAccountEmail,
    gmailConnected,
    isSampleThread,
    mailSource,
    swrOrgId,
    swrOwnerId,
  ]);
  const readySampleDetail = matchingThreadDetail(
    threadId,
    sampleThreadQuery.data,
  );
  // A body already in the local cache needs no provider read, so it does not wait for the
  // selection write that only gates that read.
  const selectionMatchesThread =
    Boolean(selectedItem) &&
    selectedItem?.threadId === threadId &&
    selectedMailThreadId === threadId;
  const cachedMessages = matchingThreadDetail(
    threadId,
    cachedThreadDetail,
  )?.messages;
  const threadMessages =
    mailSource === "gmail" && !selectionMatchesThread
      ? selectedItem?.threadId === threadId
        ? cachedMessages
        : undefined
      : mailSource === "gmail" &&
          !canReadSelectedGmailThread(mailSelectionSync, threadId)
        ? cachedMessages
        : (threadPresentation?.messages ??
          (isSampleThread || mailSource === "sample"
            ? readySampleDetail?.messages
            : readyGmailDetail?.messages));
  const gmailBodyLoadState =
    !selectedItem && selectedThreadMetadataLoadState
      ? selectedThreadMetadataLoadState
      : getMailThreadBodyLoadState({
          hasMessages: threadMessages !== undefined,
          selectionStatus: mailSelectionSyncStatus,
          queryPending: gmailThreadQuery.isPending,
          queryError: gmailThreadQuery.isError,
        });
  return {
    gmailThreadQuery,
    sampleThreadQuery,
    readyGmailDetail,
    readySampleDetail,
    threadMessages,
    gmailBodyLoadState,
  };
}
