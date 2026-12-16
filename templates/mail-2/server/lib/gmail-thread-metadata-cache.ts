import { and, eq, inArray, lt } from "drizzle-orm";

import type { MailSyncThread } from "../../shared/mail-local-types.js";
import { getDb } from "../db/index.js";
import { mailThreadMetadataCache } from "../db/schema.js";
import type { GmailInboxThreadMetadata } from "./gmail-inbox.js";

/**
 * Durable, cross-Lambda thread-metadata cache.
 *
 * The in-memory cache is per instance, so a cold Lambda (every deploy, every
 * scale-out) re-fetched every thread on a list page. With the client poll that
 * became a GetThread storm after each deploy. This stores the exact read keyed
 * by (account, threadId, historyId) so any instance reuses an unchanged thread
 * instead of calling the provider. A thread cannot change without its
 * historyId changing, so a matching historyId is a safe reuse — the local
 * store's write-consistency guard compares the same historyId.
 *
 * The cache is an accelerator only: a database error reads as a miss and the
 * caller fetches, so correctness never depends on it.
 */

const DELETED_PAYLOAD = "__mail2_thread_metadata_deleted__";
const INVALIDATED_THREAD_METADATA_PAYLOAD =
  "__mail2_thread_metadata_invalidated__";

// Keep only the server fields needed to restore a verified mirror row.
type MirrorFacts = Omit<GmailInboxThreadMetadata, "item" | "messages"> & {
  connectionId: string;
};
export type DurableThreadMetadata =
  | {
      historyId: string;
      thread: MailSyncThread;
      mirror?: MirrorFacts;
      deleted: false;
    }
  | { historyId: string; thread: null; deleted: true; invalidated?: boolean };

export async function readDurableThreadMetadata(input: {
  ownerEmail: string;
  accountEmail: string;
  threadIds: readonly string[];
  includeInvalidated?: boolean;
}): Promise<Map<string, DurableThreadMetadata>> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  if (!ownerEmail || !accountEmail || input.threadIds.length === 0) {
    return new Map();
  }
  try {
    const rows = await getDb()
      .select({
        threadId: mailThreadMetadataCache.threadId,
        historyId: mailThreadMetadataCache.historyId,
        payload: mailThreadMetadataCache.payload,
      })
      .from(mailThreadMetadataCache)
      .where(
        and(
          eq(mailThreadMetadataCache.ownerEmail, ownerEmail),
          eq(mailThreadMetadataCache.accountEmail, accountEmail),
          inArray(mailThreadMetadataCache.threadId, [...input.threadIds]),
        ),
      );
    const found = new Map<string, DurableThreadMetadata>();
    for (const row of rows) {
      if (row.payload === INVALIDATED_THREAD_METADATA_PAYLOAD) {
        if (input.includeInvalidated)
          found.set(row.threadId, {
            historyId: row.historyId,
            thread: null,
            deleted: true,
            invalidated: true,
          });
        continue;
      }
      if (row.payload === DELETED_PAYLOAD) {
        found.set(row.threadId, {
          historyId: row.historyId,
          thread: null,
          deleted: true,
        });
        continue;
      }
      try {
        const { mirror, ...thread } = JSON.parse(
          row.payload,
        ) as MailSyncThread & { mirror?: MirrorFacts };
        if (
          mirror &&
          (!Boolean(thread.item) ||
            !Array.isArray(thread.messages) ||
            !thread.messages.every(Boolean))
        )
          continue;
        found.set(row.threadId, {
          historyId: row.historyId,
          thread,
          ...(mirror ? { mirror } : {}),
          deleted: false,
        });
      } catch {
        // A corrupt row is a miss, never a crash.
      }
    }
    return found;
  } catch {
    console.warn("[mail-sync-durable-cache] read-failed");
    return new Map();
  }
}

export async function writeDurableThreadMetadata(input: {
  ownerEmail: string;
  accountEmail: string;
  thread: MailSyncThread;
  mirror?: MirrorFacts;
  readStartedAt?: number;
}): Promise<void> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  const historyId = input.thread.historyId;
  if (!ownerEmail || !accountEmail || !historyId) return;
  try {
    const payload = JSON.stringify({ ...input.thread, mirror: input.mirror });
    await getDb()
      .insert(mailThreadMetadataCache)
      .values({
        ownerEmail,
        accountEmail,
        threadId: input.thread.item.threadId,
        historyId,
        payload,
        updatedAt: Date.now(),
      })
      .onConflictDoUpdate({
        target: [
          mailThreadMetadataCache.ownerEmail,
          mailThreadMetadataCache.accountEmail,
          mailThreadMetadataCache.threadId,
        ],
        set: { historyId, payload, updatedAt: Date.now() },
        ...(input.readStartedAt !== undefined
          ? {
              setWhere: lt(
                mailThreadMetadataCache.updatedAt,
                input.readStartedAt,
              ),
            }
          : {}),
      });
  } catch {
    console.warn("[mail-sync-durable-cache] write-failed");
    // Best effort; a failed write just means the next reader fetches.
  }
}

/**
 * A 404 from the provider means the thread is gone: remember it so the next
 * poll skips it instead of re-asking every time (the 404 retry loop).
 */
export async function writeDurableThreadDeleted(input: {
  ownerEmail: string;
  accountEmail: string;
  threadId: string;
  historyId?: string;
}): Promise<void> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  if (!ownerEmail || !accountEmail || !input.threadId) return;
  try {
    await getDb()
      .insert(mailThreadMetadataCache)
      .values({
        ownerEmail,
        accountEmail,
        threadId: input.threadId,
        historyId: input.historyId ?? "",
        payload: DELETED_PAYLOAD,
        updatedAt: Date.now(),
      })
      .onConflictDoUpdate({
        target: [
          mailThreadMetadataCache.ownerEmail,
          mailThreadMetadataCache.accountEmail,
          mailThreadMetadataCache.threadId,
        ],
        set: {
          historyId: input.historyId ?? "",
          payload: DELETED_PAYLOAD,
          updatedAt: Date.now(),
        },
      });
  } catch {
    // Best effort.
  }
}

export async function deleteDurableThreadMetadata(input: {
  ownerEmail: string;
  accountEmail: string;
  threadId: string;
}): Promise<void> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  if (!ownerEmail || !accountEmail || !input.threadId) return;
  const updatedAt = Date.now();
  try {
    await getDb()
      .insert(mailThreadMetadataCache)
      .values({
        ownerEmail,
        accountEmail,
        threadId: input.threadId,
        historyId: "",
        payload: INVALIDATED_THREAD_METADATA_PAYLOAD,
        updatedAt,
      })
      .onConflictDoUpdate({
        target: [
          mailThreadMetadataCache.ownerEmail,
          mailThreadMetadataCache.accountEmail,
          mailThreadMetadataCache.threadId,
        ],
        set: {
          historyId: "",
          payload: INVALIDATED_THREAD_METADATA_PAYLOAD,
          updatedAt,
        },
      });
  } catch {
    // Best effort.
  }
}

export async function withDurableThreadMetadata(
  ownerEmail: string,
  accountEmail: string,
  threads: MailSyncThread[],
): Promise<MailSyncThread[]> {
  if (threads.length === 0) return threads;
  const durable = await readDurableThreadMetadata({
    ownerEmail,
    accountEmail,
    threadIds: threads.map((thread) => thread.item.threadId),
  });
  const enriched = threads.map((thread) => {
    const stored = durable.get(thread.item.threadId);
    if (!stored || stored.deleted || !/^\d+$/.test(thread.historyId ?? ""))
      return thread;
    const rowLabels = new Map(
      thread.messages.map((message) => [message.id, message.labelIds]),
    );
    const rowCalendar = new Map(
      thread.messages.flatMap((message) =>
        message.calendar ? [[message.id, message.calendar] as const] : [],
      ),
    );
    const sameMessages =
      stored.thread.messages.length === thread.messages.length &&
      stored.thread.messages.every((message) => rowLabels.has(message.id));
    if (!sameMessages) return thread;
    const {
      priority: _priority,
      priorityScore: _priorityScore,
      priorityReason: _priorityReason,
      sortingImportant: _sortingImportant,
      ...cachedItem
    } = stored.thread.item;
    const { priority, priorityScore, priorityReason, sortingImportant } =
      thread.item;
    return {
      ...stored.thread,
      ...(thread.classification !== undefined
        ? { classification: thread.classification }
        : {}),
      historyId: thread.historyId,
      item: {
        ...cachedItem,
        ...(priority !== undefined ? { priority } : {}),
        ...(priorityScore !== undefined ? { priorityScore } : {}),
        ...(priorityReason !== undefined ? { priorityReason } : {}),
        ...(sortingImportant !== undefined ? { sortingImportant } : {}),
        isUnread: thread.item.isUnread,
        isStarred: thread.item.isStarred,
        labels: thread.item.labels,
        ...(thread.item.priorityReason !== undefined
          ? {
              priorityReason: thread.item.priorityReason,
              ...(thread.item.priority !== undefined
                ? { priority: thread.item.priority }
                : {}),
              ...(thread.item.sortingImportant !== undefined
                ? { sortingImportant: thread.item.sortingImportant }
                : {}),
              ...(thread.item.priorityScore !== undefined
                ? { priorityScore: thread.item.priorityScore }
                : {}),
            }
          : {}),
      },
      messages: stored.thread.messages.map((message) => {
        const calendar = rowCalendar.get(message.id) ?? message.calendar;
        return {
          ...message,
          ...(calendar ? { calendar } : {}),
          labelIds: rowLabels.get(message.id) ?? message.labelIds,
        };
      }),
    };
  });
  return enriched.map((thread) => {
    if (thread.messages.length !== thread.item.messageCount) return thread;
    return {
      ...thread,
      item: {
        ...thread.item,
        messageIdsByMessage: thread.messages.map((message) => message.id),
        messageLabelIdsByMessage: thread.messages.map(
          (message) => message.labelIds,
        ),
      },
    };
  });
}
