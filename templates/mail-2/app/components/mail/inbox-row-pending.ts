import type { InboxRowPendingStatus } from "./InboxList";

type PendingOperation = {
  type: string;
  threadIds?: readonly string[] | undefined;
  threadId?: string | undefined;
  labelId?: string | undefined;
  change?: string | undefined;
  moveInbox?: boolean | undefined;
  addLabelIds?: readonly string[] | undefined;
  removeLabelIds?: readonly string[] | undefined;
  markDone?: boolean | undefined;
};

function changesRowPresence(operation: PendingOperation): boolean {
  return (
    operation.type === "archive" ||
    (operation.type === "set-label" &&
      operation.labelId === "INBOX" &&
      (operation.change === "add" || operation.change === "remove")) ||
    (operation.type === "set-label" &&
      Boolean(operation.moveInbox) &&
      operation.change === "add") ||
    (operation.type === "move-label" &&
      Boolean(operation.removeLabelIds?.includes("INBOX")) &&
      !operation.addLabelIds?.includes("INBOX")) ||
    (operation.type === "snooze" && operation.markDone !== false)
  );
}

const IN_FLIGHT = new Set(["staged", "submitting", "queued", "processing"]);

export function offlineSendThreads(
  entries: ReadonlyArray<{ status: string; operation: PendingOperation }>,
  online: boolean,
): Set<string> {
  const threads = new Set<string>();
  if (online) return threads;
  for (const { status, operation } of entries) {
    if (
      IN_FLIGHT.has(status) &&
      operation.type === "send" &&
      operation.threadId
    ) {
      threads.add(operation.threadId);
    }
  }
  return threads;
}

/** Threads whose change has been applied locally but not yet confirmed by the provider. */
export function inboxRowPendingStatuses(
  entries: ReadonlyArray<{ status: string; operation: PendingOperation }>,
  sample?: { threadId: string; archiving: boolean } | null,
): Map<string, InboxRowPendingStatus> {
  const statuses = new Map<string, InboxRowPendingStatus>();
  for (const { status, operation } of entries) {
    if (!IN_FLIGHT.has(status) || !operation.threadIds) continue;
    if (changesRowPresence(operation)) continue;
    for (const threadId of operation.threadIds) {
      if (operation.type !== "set-unread") {
        statuses.set(threadId, "update");
      } else if (!statuses.has(threadId)) {
        statuses.set(threadId, "read-state");
      }
    }
  }
  if (sample && !sample.archiving) statuses.set(sample.threadId, "update");
  return statuses;
}
