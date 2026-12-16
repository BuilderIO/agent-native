import { useEffect, useRef, useState } from "react";

import type { InboxThreadsResult } from "../../../shared/inbox-threads";
import type { getSampleThreadPresentation } from "../../../shared/sample-thread-presentation";
import type {
  InboxThreadDetailResult,
  InboxThreadMessage,
} from "../../../shared/thread-detail";
import type { useMailOutbox } from "../../hooks/use-mail-outbox";
import {
  canMarkOpenedThreadRead,
  openReadRetryDelay,
  OPEN_READ_RETRY_LIMIT,
  pendingOpenRead,
  pendingReminderMessages,
  rearmOpenReadAttempt,
  reminderUnreadMessages,
  unreadMessageIds,
} from "./open-mark-read";
import { useOpenReadFocus } from "./open-read-focus";
import type { InboxThreadItem } from "./types";

export function useWorkspaceOpenRead({
  destination,
  preserveUnread = false,
  threadId,
  selectedItem,
  threadMessages,
  mailSource,
  readyGmailDetail,
  labelsData,
  threadPresentation,
  readySampleDetail,
  sampleTriageMutation,
  mailOutbox,
  reportGmailActionError,
  clearGmailActionError,
  gmailEditable,
}: {
  destination: "mail" | "calendar";
  preserveUnread?: boolean;
  threadId: string | null;
  selectedItem: InboxThreadItem | null;
  threadMessages: InboxThreadMessage[] | undefined;
  mailSource: InboxThreadsResult["source"] | undefined;
  readyGmailDetail: InboxThreadDetailResult | undefined;
  labelsData:
    | {
        labels: Array<{
          id: string;
          name: string;
          type?: string | undefined;
          identity?: string | undefined;
        }>;
      }
    | undefined;
  threadPresentation: ReturnType<typeof getSampleThreadPresentation>;
  readySampleDetail: InboxThreadDetailResult | undefined;
  sampleTriageMutation: {
    mutateAsync: (input: {
      threadId: string;
      isUnread: boolean;
    }) => Promise<unknown>;
  };
  mailOutbox: Pick<
    ReturnType<typeof useMailOutbox>,
    "enqueue" | "flushServerOutbox" | "canEnqueue" | "status"
  >;
  reportGmailActionError: (error: unknown) => string | void;
  clearGmailActionError?: (message: string) => void;
  gmailEditable: boolean;
}) {
  const openReadAttempt = useRef<{
    threadId: string;
    ordinary: boolean;
    reminder: boolean;
  } | null>(null);
  const openReadMessages = useRef<{
    threadId: string | null;
    ids: Set<string>;
  }>({ threadId, ids: new Set() });
  const openReadReminders = useRef<{
    threadId: string | null;
    labelId: string | undefined;
    ids: Set<string>;
  }>({ threadId, labelId: undefined, ids: new Set() });
  // U on the open thread turns the row (and then the refetched detail) unread;
  // that must not read as new unread mail until the user opens it again.
  const openReadFence = useRef<{
    threadId: string | null;
    rowUnread: boolean | null;
    fenced: boolean;
  }>({ threadId, rowUnread: null, fenced: false });
  const openReadRetry = useRef<{
    threadId: string | null;
    timer: ReturnType<typeof setTimeout> | null;
    failures: number;
    writing?: boolean;
    skipped?: boolean;
  }>({ threadId, timer: null, failures: 0 });
  const focusRevision = useOpenReadFocus();
  const handledFocusRevision = useRef(focusRevision);
  const [openReadRetryTick, setOpenReadRetryTick] = useState(0);
  const openReadNotice = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (openReadRetry.current.timer)
        clearTimeout(openReadRetry.current.timer);
    },
    [],
  );

  useEffect(() => {
    if (openReadAttempt.current?.threadId !== threadId)
      openReadAttempt.current = null;
    if (openReadMessages.current.threadId !== threadId)
      openReadMessages.current = { threadId, ids: new Set() };
    if (openReadReminders.current.threadId !== threadId)
      openReadReminders.current = {
        threadId,
        labelId: undefined,
        ids: new Set(),
      };
    if (openReadFence.current.threadId !== threadId)
      openReadFence.current = { threadId, rowUnread: null, fenced: false };
    if (openReadRetry.current.threadId !== threadId) {
      if (openReadRetry.current.timer)
        clearTimeout(openReadRetry.current.timer);
      openReadRetry.current = { threadId, timer: null, failures: 0 };
      openReadNotice.current = null;
    }
    if (
      preserveUnread ||
      destination !== "mail" ||
      !threadId ||
      selectedItem?.threadId !== threadId ||
      !threadMessages ||
      (mailSource === "gmail" && !readyGmailDetail) ||
      (mailSource === "sample" && !threadPresentation && !readySampleDetail)
    )
      return;
    if (handledFocusRevision.current !== focusRevision) {
      handledFocusRevision.current = focusRevision;
      openReadAttempt.current = null;
      openReadMessages.current = { threadId, ids: new Set() };
      openReadReminders.current = {
        threadId,
        labelId: undefined,
        ids: new Set(),
      };
      openReadFence.current = { threadId, rowUnread: null, fenced: false };
      if (openReadRetry.current.timer)
        clearTimeout(openReadRetry.current.timer);
      openReadRetry.current = { threadId, timer: null, failures: 0 };
      openReadNotice.current = null;
    }
    if (openReadRetry.current.timer) return;
    // Unread set explicitly (mark unread by the user or the agent) is not new
    // unread mail, so opening or reloading the conversation must not clear it.
    // The sample triage override persists, so this survives a reload.
    if (selectedItem.isUnread && selectedItem.isUnreadExplicit === true) return;
    const fence = openReadFence.current;
    if (fence.rowUnread === false && selectedItem.isUnread) fence.fenced = true;
    fence.rowUnread = selectedItem.isUnread;
    if (fence.fenced) return;
    const reminderUnread =
      readyGmailDetail && labelsData
        ? reminderUnreadMessages(labelsData.labels, readyGmailDetail.messages)
        : undefined;
    const attempt = openReadAttempt.current ?? {
      threadId,
      ordinary: false,
      reminder: false,
    };
    rearmOpenReadAttempt(
      attempt,
      selectedItem.isUnread,
      Boolean(readyGmailDetail && labelsData && !reminderUnread),
    );
    const unreadIds = readyGmailDetail
      ? unreadMessageIds(readyGmailDetail.messages)
      : [];
    const activeIds = new Set(unreadIds);
    for (const id of openReadMessages.current.ids)
      if (!activeIds.has(id)) openReadMessages.current.ids.delete(id);
    const newUnreadIds = unreadIds.filter(
      (id) => !openReadMessages.current.ids.has(id),
    );
    const newReminderUnread =
      readyGmailDetail && labelsData
        ? pendingReminderMessages(reminderUnread, openReadReminders.current)
        : undefined;
    const pending = pendingOpenRead({
      unread:
        mailSource === "gmail"
          ? newUnreadIds.length > 0 ||
            // The row alone only speaks for the open: once this open has
            // marked the thread read, a row turned unread by U must stay so.
            (selectedItem.isUnread && openReadAttempt.current === null)
          : selectedItem.isUnread && !attempt.ordinary,
      reminderUnread:
        mailSource === "gmail"
          ? newReminderUnread
          : attempt.reminder
            ? undefined
            : reminderUnread,
      attempt:
        mailSource === "gmail" ? { ordinary: false, reminder: false } : attempt,
    });
    if (
      !canMarkOpenedThreadRead({
        threadId,
        selectedThreadId: selectedItem.threadId,
        readyThreadId: threadId,
        focused: document.hasFocus(),
        unread: pending.ordinary || Boolean(pending.reminder),
      })
    )
      return;
    if (mailSource === "sample") {
      const queuedAttempt = { threadId, ordinary: true, reminder: true };
      openReadAttempt.current = queuedAttempt;
      void sampleTriageMutation
        .mutateAsync({ threadId, isUnread: false })
        .then(() => {
          if (openReadRetry.current.threadId === threadId)
            openReadRetry.current.failures = 0;
          const notice = openReadNotice.current;
          if (notice) {
            openReadNotice.current = null;
            clearGmailActionError?.(notice);
          }
        })
        .catch((error: unknown) => {
          if (openReadAttempt.current !== queuedAttempt) return;
          openReadAttempt.current = null;
          const notice = reportGmailActionError(error);
          if (typeof notice === "string") openReadNotice.current = notice;
          const retry = openReadRetry.current;
          if (retry.threadId !== threadId || retry.timer) return;
          retry.failures += 1;
          if (retry.failures > OPEN_READ_RETRY_LIMIT) {
            openReadAttempt.current = queuedAttempt;
            return;
          }
          retry.timer = setTimeout(() => {
            retry.timer = null;
            if (openReadRetry.current === retry)
              setOpenReadRetryTick((value) => value + 1);
          }, openReadRetryDelay(retry.failures));
        });
    } else if (mailSource === "gmail" && gmailEditable) {
      if (!mailOutbox.canEnqueue && mailOutbox.status !== "unavailable") return;
      const retry = openReadRetry.current;
      if (retry.writing) retry.skipped = true;
      if (retry.writing || retry.failures > OPEN_READ_RETRY_LIMIT) return;
      retry.writing = true;
      retry.skipped = false;
      const queuedAttempt = {
        threadId,
        ordinary: true,
        reminder: attempt.reminder || Boolean(pending.reminder),
      };
      openReadAttempt.current = queuedAttempt;
      const queuedMessages = openReadMessages.current;
      const queuedReminders = openReadReminders.current;
      for (const id of newUnreadIds) openReadMessages.current.ids.add(id);
      for (const id of pending.reminder?.messageIds ?? [])
        openReadReminders.current.ids.add(id);
      void mailOutbox
        .enqueue({
          type: "set-unread",
          threadIds: [threadId],
          unread: false,
          // Mark-unread patches the list row but not the cached detail labels,
          // so a reopened unread row can have no unread message ids to name.
          ...(newUnreadIds.length ? { readMessageIds: newUnreadIds } : {}),
          ...(pending.reminder ? { reminderUnread: pending.reminder } : {}),
        })
        .then((result) => {
          if (openReadRetry.current === retry) {
            retry.writing = false;
            retry.failures = 0;
            if (retry.skipped) setOpenReadRetryTick((value) => value + 1);
          }
          const notice = openReadNotice.current;
          if (notice) {
            openReadNotice.current = null;
            clearGmailActionError?.(notice);
          }
          // Enqueue alone leaves the read on the server queue until the next
          // background sync (~30 s of "Uploading"), holding later triage behind it.
          if (result?.clientMutationId && result.status !== "completed")
            void mailOutbox
              .flushServerOutbox([result.clientMutationId])
              .catch((error: unknown) => {
                if (openReadAttempt.current === queuedAttempt)
                  reportGmailActionError(error);
              });
        })
        .catch((error) => {
          const currentAttempt = openReadAttempt.current === queuedAttempt;
          if (currentAttempt) openReadAttempt.current = null;
          if (openReadMessages.current === queuedMessages) {
            for (const id of newUnreadIds)
              openReadMessages.current.ids.delete(id);
          }
          if (
            openReadReminders.current === queuedReminders &&
            openReadReminders.current.labelId === pending.reminder?.labelId
          ) {
            for (const id of pending.reminder?.messageIds ?? [])
              openReadReminders.current.ids.delete(id);
          }
          if (currentAttempt) {
            const notice = reportGmailActionError(error);
            if (typeof notice === "string") openReadNotice.current = notice;
          }
          if (openReadRetry.current !== retry) return;
          retry.writing = false;
          openReadFence.current.fenced = false;
          retry.failures += 1;
          if (retry.failures > OPEN_READ_RETRY_LIMIT) return;
          const retryNow = () => {
            retry.timer = null;
            if (openReadRetry.current === retry)
              setOpenReadRetryTick((value) => value + 1);
          };
          if (retry.failures === 1) retryNow();
          else
            retry.timer = setTimeout(
              retryNow,
              openReadRetryDelay(retry.failures - 1),
            );
        });
    }
  }, [
    focusRevision,
    openReadRetryTick,
    destination,
    preserveUnread,
    threadId,
    selectedItem,
    threadMessages,
    mailSource,
    readyGmailDetail,
    labelsData,
    threadPresentation,
    readySampleDetail,
    sampleTriageMutation,
    mailOutbox.enqueue,
    mailOutbox.flushServerOutbox,
    mailOutbox.canEnqueue,
    mailOutbox.status,
    reportGmailActionError,
    clearGmailActionError,
    gmailEditable,
  ]);
}
