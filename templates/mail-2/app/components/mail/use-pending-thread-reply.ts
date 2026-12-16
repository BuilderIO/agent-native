import { useCallback, useEffect, useRef, useState } from "react";

import type { InboxThreadMessage } from "../../../shared/thread-detail";
import type { MailListReplyShortcut } from "./mail-workflow-keyboard";
import { replyAllMessage, replyMessageReady } from "./reply-all";

interface PendingReply {
  threadId: string;
  kind: MailListReplyShortcut;
  scope: string | null;
  focusedMessageId?: string | undefined;
  originOpen?: boolean;
}

export interface PendingThreadReplyInput {
  scope: string | null;
  composeOpen: boolean;
  threadId: string | null;
  threadMessages: InboxThreadMessage[] | undefined;
  focusedThreadMessage: { threadId: string; messageId: string } | null;
  showTrashedMessageMarkers: boolean;
  dataSource: string | undefined;
  accountEmail: string | undefined;
  openForward: (message: InboxThreadMessage) => void;
  openReply: (messageId: string | undefined, options: { all: boolean }) => void;
}

/**
 * A reply shortcut pressed before its thread is ready is held here and opened
 * once the thread's messages can thread it. Queueing is a state change: the
 * consumer must run for the queued request even when nothing else it reads
 * changes afterwards.
 */
export function usePendingThreadReply(input: PendingThreadReplyInput) {
  const pending = useRef<PendingReply | null>(null);
  const [queuedAt, setQueuedAt] = useState(0);
  const queue = useCallback((request: PendingReply) => {
    pending.current = request;
    setQueuedAt((count) => count + 1);
  }, []);
  const {
    scope,
    composeOpen,
    threadId,
    threadMessages,
    focusedThreadMessage,
    showTrashedMessageMarkers,
    dataSource,
    accountEmail,
    openForward,
    openReply,
  } = input;
  useEffect(() => {
    const request = pending.current;
    if (!request) return;
    if (
      composeOpen ||
      request.scope !== scope ||
      (request.originOpen && !threadId) ||
      (threadId && threadId !== request.threadId)
    ) {
      pending.current = null;
      return;
    }
    if (threadId !== request.threadId || !threadMessages?.length) return;
    const focused =
      focusedThreadMessage?.threadId === threadId
        ? focusedThreadMessage.messageId
        : undefined;
    if (
      request.focusedMessageId &&
      focused &&
      focused !== request.focusedMessageId &&
      threadMessages.some((message) => message.id === request.focusedMessageId)
    ) {
      pending.current = null;
      return;
    }
    const message = replyAllMessage(
      threadMessages,
      threadId,
      focusedThreadMessage,
      showTrashedMessageMarkers,
    );
    if (
      request.kind !== "forward" &&
      !replyMessageReady(
        message,
        dataSource,
        accountEmail,
        request.kind === "reply-all",
        threadMessages,
      )
    )
      return;
    pending.current = null;
    if (request.kind === "forward") {
      const target = message ?? threadMessages.at(-1);
      if (target) openForward(target);
    } else openReply(undefined, { all: request.kind === "reply-all" });
  }, [
    queuedAt,
    composeOpen,
    dataSource,
    focusedThreadMessage,
    showTrashedMessageMarkers,
    accountEmail,
    openForward,
    openReply,
    scope,
    threadId,
    threadMessages,
  ]);
  return queue;
}
