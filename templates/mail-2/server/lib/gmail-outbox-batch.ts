import {
  setLabelFolderDelta,
  type GmailOutboxOperation,
} from "../../shared/gmail-outbox.js";
import type { MirrorThreadMessage } from "./gmail-outbox-thread-state.js";

export const MAX_GMAIL_BATCH_MODIFY_MESSAGE_IDS = 1000;
export const MIN_COALESCED_BATCH_THREADS = 5;
const MIRROR_READ_CONCURRENCY = 8;

export type PlainLabelWrite = {
  addLabelIds: string[];
  removeLabelIds: string[];
  threadIds: string[];
};

type RowOperation = GmailOutboxOperation & { autoArchiveGuard?: unknown };

export function isBulkInboxRestore(operation: GmailOutboxOperation): boolean {
  return (
    operation.type === "set-label" &&
    operation.labelId === "INBOX" &&
    operation.change === "add" &&
    !operation.moveInbox &&
    operation.threadIds.length >= MIN_COALESCED_BATCH_THREADS
  );
}

export function plainLabelWrite(
  operationType: string,
  payload: unknown,
): PlainLabelWrite | null {
  const operation = payload as RowOperation | null;
  if (!operation || operation.type !== operationType) return null;
  switch (operation.type) {
    case "archive":
      return operation.autoArchiveGuard === undefined
        ? {
            addLabelIds: operation.labelId ? [operation.labelId] : [],
            removeLabelIds: ["INBOX"],
            threadIds: operation.threadIds,
          }
        : null;
    case "set-unread":
      return operation.unread ||
        operation.reminderUnread ||
        operation.readMessageIds
        ? null
        : {
            addLabelIds: [],
            removeLabelIds: ["UNREAD"],
            threadIds: operation.threadIds,
          };
    case "set-starred":
      return {
        addLabelIds: operation.starred ? ["STARRED"] : [],
        removeLabelIds: operation.starred ? [] : ["STARRED"],
        threadIds: operation.threadIds,
      };
    case "set-label": {
      if (
        isBulkInboxRestore(operation) ||
        (operation.change === "add" &&
          ["TRASH", "SPAM"].includes(operation.labelId))
      )
        return null;
      return {
        ...setLabelFolderDelta(operation),
        threadIds: operation.threadIds,
      };
    }
    case "move-label":
    case "send":
    case "snooze":
    case "unsnooze":
      return null;
  }
}

export type CoalescedWrites = {
  done: Map<string, Set<string>>;
  failure: Map<string, Error>;
  calls: number;
  messageIds: number;
};

export async function coalescePlainLabelWrites(input: {
  rows: ReadonlyArray<{ id: string; write: PlainLabelWrite }>;
  readMirror: (threadId: string) => Promise<MirrorThreadMessage[] | null>;
  send: (
    rowIds: readonly string[],
    body: { ids: string[]; addLabelIds: string[]; removeLabelIds: string[] },
  ) => Promise<void>;
}): Promise<CoalescedWrites> {
  const result: CoalescedWrites = {
    done: new Map(),
    failure: new Map(),
    calls: 0,
    messageIds: 0,
  };
  const groups = new Map<string, typeof input.rows>();
  for (const row of input.rows) {
    const key = JSON.stringify([
      [...row.write.addLabelIds].sort(),
      [...row.write.removeLabelIds].sort(),
    ]);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  for (const rows of groups.values()) {
    const [first] = rows;
    if (!first) continue;
    const { addLabelIds, removeLabelIds } = first.write;
    const removeOnly = addLabelIds.length === 0;
    const ids = new Set<string>();
    const resolved = new Map<string, Set<string>>();
    const uniqueThreadIds = [
      ...new Set(rows.flatMap((row) => row.write.threadIds)),
    ];
    const mirrorByThreadId = new Map<string, MirrorThreadMessage[] | null>();
    for (
      let index = 0;
      index < uniqueThreadIds.length;
      index += MIRROR_READ_CONCURRENCY
    ) {
      const chunk = uniqueThreadIds.slice(
        index,
        index + MIRROR_READ_CONCURRENCY,
      );
      const loaded = await Promise.all(
        chunk.map(async (threadId) => ({
          threadId,
          messages: await input.readMirror(threadId),
        })),
      );
      for (const entry of loaded) {
        mirrorByThreadId.set(entry.threadId, entry.messages);
      }
    }
    for (const row of rows) {
      for (const threadId of row.write.threadIds) {
        const messages = mirrorByThreadId.get(threadId) ?? null;
        if (!messages) continue;
        let addedForThread = 0;
        for (const message of messages) {
          if (
            removeOnly &&
            !removeLabelIds.some((label) => message.labelIds.includes(label))
          )
            continue;
          ids.add(message.id);
          addedForThread++;
        }
        if (addedForThread === 0) continue;
        const threads = resolved.get(row.id) ?? new Set<string>();
        threads.add(threadId);
        resolved.set(row.id, threads);
      }
    }
    const resolvedThreads = [...resolved.values()].reduce(
      (sum, threads) => sum + threads.size,
      0,
    );
    if (resolvedThreads < MIN_COALESCED_BATCH_THREADS) continue;
    const rowIds = rows.map((row) => row.id);
    try {
      const all = [...ids];
      for (
        let index = 0;
        index < all.length;
        index += MAX_GMAIL_BATCH_MODIFY_MESSAGE_IDS
      ) {
        await input.send(rowIds, {
          ids: all.slice(index, index + MAX_GMAIL_BATCH_MODIFY_MESSAGE_IDS),
          addLabelIds,
          removeLabelIds,
        });
        result.calls++;
      }
      result.messageIds += all.length;
      for (const [rowId, threads] of resolved) result.done.set(rowId, threads);
    } catch (error) {
      const failure = error instanceof Error ? error : new Error(String(error));
      for (const row of rows) result.failure.set(row.id, failure);
    }
  }
  return result;
}
