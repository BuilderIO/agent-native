import { createHash, randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

import {
  and,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm";
import { z } from "zod";

import type {
  InboxCatchUp,
  InboxSyncMetadata,
} from "../../shared/inbox-threads.js";
import type { MailSyncThreadResult } from "../../shared/mail-local-types.js";
import { mailboxFolderQueries } from "../../shared/mail-provider-query.js";
import { getDb } from "../db/index.js";
import {
  mailInboxThreads,
  mailSyncAccounts,
  mailThreadCalendarMetadata,
  mailThreadMessages,
} from "../db/schema.js";
import {
  currentGmailCallScope,
  runWithGmailCallScope,
} from "./gmail-call-source.js";
import {
  GMAIL_BATCH_MAX_THREADS,
  GmailReadError,
  invalidGmailResponse,
  invalidGmailPayload,
  requestGmailJson,
  type GmailConnection,
} from "./gmail-connection.js";
import {
  getGmailInboxThreadMetadata,
  getGmailInboxThreadMetadataBatch,
  type GmailInboxThreadMetadata,
} from "./gmail-inbox.js";
import {
  cancelRepliedGmailReminders,
  pendingInboxRemovalThreadIds,
} from "./gmail-outbox.js";
import {
  clearGmailQuotaExceeded,
  gmailSyncRunsSerially,
  markGmailQuotaExceeded,
} from "./gmail-rate-state.js";
import { gmailThreadConcurrencyKey } from "./gmail-thread-concurrency.js";
import { readDurableThreadMetadata } from "./gmail-thread-metadata-cache.js";
import { syncGmailThreadMessageMetadata } from "./gmail-thread-metadata.js";
import { pushWatchState } from "./inbox-push-watch.js";
import {
  SYNC_THREAD_READ_OPTIONS,
  isCacheableSyncThreadRead,
  mailboxSyncing,
  storeSyncThreadRead,
} from "./mail-cache-sync.js";
import {
  CalendarMetadataIncompleteError,
  storeCalendarMetadata,
  storeUnreadableCalendarMetadata,
} from "./mail-calendar-metadata.js";
import { readInboxPushGeneration } from "./mail-inbox-store.js";
import { freshnessStampFromRow } from "./mail-read-freshness.js";
import { readMailSplitSettings } from "./mail-split-settings.js";

const SYNC_LEASE_MS = 30_000;
const SYNC_POLL_INTERVAL_MS = 60_000;
const MAX_SYNC_RETRY_AFTER_MS = 15 * 60_000;
const SYNC_RETRY_JITTER_MAX_MS = 250;
const THREAD_PAGE_SIZE = 50;
const CALENDAR_METADATA_BATCH = 25;
const MAX_HISTORY_THREADS_PER_SYNC = 50;
const MAX_HISTORY_RESPONSE_BYTES = 512 * 1024;
const READ_STATE_REPAIR_INTERVAL_MS = 25_000;
const HYDRATE_CONCURRENCY = 3;
const HYDRATE_SERIAL_CONCURRENCY = 1;
export const MAX_STORED_INBOX_THREADS = 2_000;
const SYNC_LIST_QUERY = "in:inbox";
const RECONCILE_PAGE_SIZE = 500;
const MAX_HISTORY_LAG_IDS = 100_000;
const MAX_CATCHUP_PAGES = 40;
const MAX_CATCHUP_MS = 30 * 60_000;
const CATCHUP_STALL_MS = 10 * 60_000;
/** One leased sync stops starting new steps this close to its deadline. */
const SYNC_DEADLINE_MARGIN_MS = 2_000;
/** A caller that names no deadline gets this much time under the lease. */
const DEFAULT_SYNC_BUDGET_MS = 20_000;

const ProfileSchema = z.object({ historyId: z.string().min(1) }).passthrough();
const ThreadListSchema = z
  .object({
    resultSizeEstimate: z.number().int().nonnegative(),
    nextPageToken: z.string().min(1).optional(),
    threads: z
      .array(
        z
          .object({
            id: z.string().min(1),
            historyId: z.string().min(1).optional(),
          })
          .strict(),
      )
      .max(100)
      .optional(),
  })
  .strict();

const ReconcileListSchema = z
  .object({
    nextPageToken: z.string().min(1).optional(),
    threads: z
      .array(
        z
          .object({
            id: z.string().min(1),
            historyId: z.string().min(1).optional(),
          })
          .passthrough(),
      )
      .max(RECONCILE_PAGE_SIZE)
      .optional(),
  })
  .passthrough();

const HistoryMessageSchema = z
  .object({
    id: z.string().min(1).optional(),
    threadId: z.string().min(1),
    labelIds: z.array(z.string().min(1)).optional(),
  })
  .passthrough();

const HistoryLabelChangeSchema = z
  .object({
    message: HistoryMessageSchema,
    labelIds: z.array(z.string().min(1)),
  })
  .passthrough();

const HistoryRecordSchema = z
  .object({
    id: z.string().optional(),
    threadsAdded: z
      .array(
        z
          .object({ thread: z.object({ id: z.string().min(1) }).passthrough() })
          .passthrough(),
      )
      .optional(),
    threadsDeleted: z
      .array(
        z
          .object({ thread: z.object({ id: z.string().min(1) }).passthrough() })
          .passthrough(),
      )
      .optional(),
    messagesAdded: z
      .array(
        z
          .object({
            message: HistoryMessageSchema,
          })
          .passthrough(),
      )
      .optional(),
    messagesDeleted: z
      .array(
        z
          .object({
            message: HistoryMessageSchema,
          })
          .passthrough(),
      )
      .optional(),
    labelsAdded: z.array(HistoryLabelChangeSchema).optional(),
    labelsRemoved: z.array(HistoryLabelChangeSchema).optional(),
  })
  .passthrough();

const HistoryListSchema = z
  .object({
    historyId: z.string().min(1),
    nextPageToken: z.string().min(1).optional(),
    history: z.array(HistoryRecordSchema).max(1000).optional(),
  })
  .passthrough();

type SyncAccount = typeof mailSyncAccounts.$inferSelect;
type Mail2Transaction = Parameters<
  Parameters<ReturnType<typeof getDb>["transaction"]>[0]
>[0];

class SyncLeaseLost extends Error {}

class HistoryTooFarBehind extends Error {}

function historyLagIds(
  cursor: string | null,
  current: string | null,
): number | null {
  if (!cursor || !current) return null;
  const lag = Number(current) - Number(cursor);
  return Number.isFinite(lag) && lag >= 0 ? lag : null;
}

/** What one leased sync changed, so the worker knows whether to notify clients. */
export type SyncStats = {
  threadsWritten: number;
  historyRecords: number;
  threadsSkipped: number;
};

function emptyStats(): SyncStats {
  return { threadsWritten: 0, historyRecords: 0, threadsSkipped: 0 };
}

function inSyncPhase<T>(phase: string, work: () => Promise<T>): Promise<T> {
  const outer = currentGmailCallScope();
  const trigger = outer?.kind === "worker" ? outer.source : "sync";
  return runWithGmailCallScope(
    { kind: "worker", source: `${trigger}:${phase}` },
    work,
  );
}

const PER_THREAD_FAILURES = new Set<string>([
  "gmail_invalid_response",
  "gmail_response_truncated",
  "gmail_response_too_large",
]);

function isPerThreadFailure(error: unknown): error is GmailReadError {
  return (
    error instanceof GmailReadError && PER_THREAD_FAILURES.has(error.errorCode)
  );
}

function syncUnavailable(): GmailReadError {
  return new GmailReadError(
    "The local Gmail cache is temporarily unavailable. Try again shortly.",
    "gmail_cache_unavailable",
    503,
  );
}

function normalizedEmail(value: string): string {
  const normalized = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new GmailReadError(
      "The Gmail cache owner or account is invalid.",
      "gmail_cache_unavailable",
      400,
    );
  }
  return normalized;
}

async function syncMetadata(
  row: SyncAccount | undefined,
): Promise<InboxSyncMetadata> {
  if (!row) {
    return {
      status: "initial",
      coverage: null,
      hasMore: null,
      lastSyncedAt: null,
    };
  }
  // A push that arrived after the last completed sync is still pending, so the
  // client should sync now instead of waiting for its steady poll window.
  let pushPending = false;
  try {
    const generation = await readInboxPushGeneration(
      row.ownerEmail,
      row.accountEmail,
    );
    pushPending = generation > row.lastPushGeneration;
  } catch {
    // A push read must never make the sync status unreadable.
  }
  const now = Date.now();
  // A stored worker state is not proof that a worker still owns the sync.
  // Preserve the cached coverage; the next refresh can reclaim this lease.
  const interrupted =
    row.status === "syncing" &&
    (row.claimId === null ||
      row.claimExpiresAt === null ||
      row.claimExpiresAt <= now);
  const errorCode = interrupted ? "gmail_cache_unavailable" : row.lastErrorCode;
  const backfill = row.initialPageToken
    ? {
        conversationsSynced: await countStoredInboxThreads(
          row.ownerEmail,
          row.accountEmail,
        ),
      }
    : null;
  const catchUp = catchUpMetadata(row, now);
  const [legacy] = await getDb()
    .select({ threadId: mailInboxThreads.threadId })
    .from(mailInboxThreads)
    .where(
      and(
        eq(mailInboxThreads.ownerEmail, row.ownerEmail),
        eq(mailInboxThreads.accountEmail, row.accountEmail),
        eq(mailInboxThreads.inInbox, true),
        isNull(mailInboxThreads.classification),
      ),
    )
    .limit(1);
  return {
    status: interrupted ? "error" : row.status,
    coverage:
      row.coverage === null
        ? null
        : catchUp || legacy
          ? "recent"
          : row.coverage,
    hasMore: row.hasMore || Boolean(legacy),
    lastSyncedAt: row.lastSyncedAt,
    pushWatch: pushWatchState(row, now),
    ...(pushPending ? { pushPending: true } : {}),
    ...(errorCode ? { errorCode } : {}),
    ...(backfill ? { backfill } : {}),
    ...(catchUp ? { catchUp } : {}),
  };
}

function catchUpMetadata(row: SyncAccount, now: number): InboxCatchUp | null {
  const incomplete =
    row.pendingThreadIds.length > 0 ||
    Boolean(row.historyPageToken) ||
    Boolean(row.pendingHistoryId);
  if (!incomplete && !row.stallReason) return null;
  const base = {
    lagIds: historyLagIds(row.historyId, row.pendingHistoryId),
    pagesProcessed: row.catchupPages,
    threadsRemaining: row.pendingThreadIds.length,
  };
  if (row.stallReason === "connection_unavailable") {
    return { ...base, state: "stalled", stalledReason: row.stallReason };
  }
  const leased = row.claimExpiresAt !== null && row.claimExpiresAt > now;
  if (
    incomplete &&
    !leased &&
    row.historyProgressAt !== null &&
    now - row.historyProgressAt > CATCHUP_STALL_MS
  ) {
    return { ...base, state: "stalled", stalledReason: "no_progress" };
  }
  return incomplete ? { ...base, state: "catching-up" } : null;
}

/**
 * When this mailbox's mirror was last COMPLETED by a sync (epoch milliseconds),
 * for the read path's freshness window (server/lib/mail-read-freshness.ts). A
 * read that lands inside the window serves the mirror and costs no provider
 * call.
 *
 * `last_synced_at` is set when a sync finishes, so a failed attempt does not
 * make a stale mirror look fresh. An account must be named: borrowing another
 * mailbox's stamp would open the gate for a mirror that was never refreshed.
 */
export async function readMailMirrorSyncedAt(
  ownerEmail: string,
  accountEmail: string | undefined,
): Promise<number | null> {
  if (accountEmail === undefined) return null;
  const [row] = await getDb()
    .select({ lastSyncedAt: mailSyncAccounts.lastSyncedAt })
    .from(mailSyncAccounts)
    .where(
      and(
        eq(mailSyncAccounts.ownerEmail, ownerEmail),
        eq(mailSyncAccounts.accountEmail, accountEmail),
      ),
    )
    .limit(1);
  return freshnessStampFromRow(row?.lastSyncedAt);
}

/**
 * Whether this mailbox's history is fully reconciled: no page token mid-sync,
 * no pending history id, no ids waiting to be applied.
 *
 * The read window deliberately ignores all three (a pending history token must
 * not end the 60 s window, or every read during a catch-up goes back to Gmail).
 * Exact counts are a different question: while history is still pending the
 * stored totals are an undercount, so the count badge reads this instead of
 * presenting a number it cannot stand behind.
 */
export async function readMailMirrorReconciled(
  ownerEmail: string,
  accountEmail: string | undefined,
): Promise<boolean> {
  if (accountEmail === undefined) return false;
  const [row] = await getDb()
    .select({
      historyPageToken: mailSyncAccounts.historyPageToken,
      pendingHistoryId: mailSyncAccounts.pendingHistoryId,
      pendingThreadIds: mailSyncAccounts.pendingThreadIds,
    })
    .from(mailSyncAccounts)
    .where(
      and(
        eq(mailSyncAccounts.ownerEmail, ownerEmail),
        eq(mailSyncAccounts.accountEmail, accountEmail),
      ),
    )
    .limit(1);
  if (!row) return false;
  const pendingIds = Array.isArray(row.pendingThreadIds)
    ? row.pendingThreadIds
    : [];
  return (
    !row.historyPageToken && !row.pendingHistoryId && pendingIds.length === 0
  );
}

async function readSyncAccount(
  ownerEmail: string,
  accountEmail: string,
): Promise<SyncAccount | undefined> {
  const [row] = await getDb()
    .select()
    .from(mailSyncAccounts)
    .where(
      and(
        eq(mailSyncAccounts.ownerEmail, ownerEmail),
        eq(mailSyncAccounts.accountEmail, accountEmail),
      ),
    )
    .limit(1);
  return row;
}

async function renewSyncLease(
  tx: Mail2Transaction,
  ownerEmail: string,
  accountEmail: string,
  claimId: string,
): Promise<void> {
  const now = Date.now();
  const [claim] = await tx
    .update(mailSyncAccounts)
    .set({ claimExpiresAt: now + SYNC_LEASE_MS, updatedAt: now })
    .where(
      and(
        eq(mailSyncAccounts.ownerEmail, ownerEmail),
        eq(mailSyncAccounts.accountEmail, accountEmail),
        eq(mailSyncAccounts.claimId, claimId),
        gt(mailSyncAccounts.claimExpiresAt, now),
      ),
    )
    .returning({ claimId: mailSyncAccounts.claimId });
  if (!claim) throw new SyncLeaseLost();
}

async function updateSyncAccount(
  ownerEmail: string,
  accountEmail: string,
  claimId: string,
  values: Partial<typeof mailSyncAccounts.$inferInsert>,
): Promise<void> {
  const now = Date.now();
  const [updated] = await getDb()
    .update(mailSyncAccounts)
    .set({
      ...values,
      claimExpiresAt: now + SYNC_LEASE_MS,
      updatedAt: now,
    })
    .where(
      and(
        eq(mailSyncAccounts.ownerEmail, ownerEmail),
        eq(mailSyncAccounts.accountEmail, accountEmail),
        eq(mailSyncAccounts.claimId, claimId),
        gt(mailSyncAccounts.claimExpiresAt, now),
      ),
    )
    .returning({ claimId: mailSyncAccounts.claimId });
  if (!updated) throw new SyncLeaseLost();
}

async function deleteThreadMetadata(
  tx: Mail2Transaction,
  ownerEmail: string,
  accountEmail: string,
  threadId: string,
): Promise<void> {
  const scope = and(
    eq(mailThreadMessages.ownerEmail, ownerEmail),
    eq(mailThreadMessages.accountEmail, accountEmail),
    eq(mailThreadMessages.threadId, threadId),
  );
  await tx.delete(mailThreadMessages).where(scope);
  await tx
    .delete(mailInboxThreads)
    .where(
      and(
        eq(mailInboxThreads.ownerEmail, ownerEmail),
        eq(mailInboxThreads.accountEmail, accountEmail),
        eq(mailInboxThreads.threadId, threadId),
      ),
    );
}

async function purgeCachedDraftOnlyThreads(
  ownerEmail: string,
  accountEmail: string,
): Promise<void> {
  const rows = await getDb()
    .select({ threadId: mailInboxThreads.threadId })
    .from(mailInboxThreads)
    .where(
      and(
        eq(mailInboxThreads.ownerEmail, ownerEmail),
        eq(mailInboxThreads.accountEmail, accountEmail),
        eq(mailInboxThreads.inInbox, true),
        sql`${mailInboxThreads.labelIds} @> '["DRAFT"]'::jsonb`,
        sql`not (${mailInboxThreads.labelIds} @> '["INBOX"]'::jsonb)`,
      ),
    );
  if (!rows.length) return;
  const threadIds = rows.map((row) => row.threadId);
  await getDb().transaction(async (tx) => {
    await tx
      .delete(mailThreadMessages)
      .where(
        and(
          eq(mailThreadMessages.ownerEmail, ownerEmail),
          eq(mailThreadMessages.accountEmail, accountEmail),
          inArray(mailThreadMessages.threadId, threadIds),
        ),
      );
    await tx
      .delete(mailInboxThreads)
      .where(
        and(
          eq(mailInboxThreads.ownerEmail, ownerEmail),
          eq(mailInboxThreads.accountEmail, accountEmail),
          inArray(mailInboxThreads.threadId, threadIds),
        ),
      );
  });
}

async function saveThreadMetadata(
  ownerEmail: string,
  accountEmail: string,
  connection: GmailConnection,
  threadId: string,
  claimId: string | null,
  metadata: GmailInboxThreadMetadata,
  readStartedAt: number,
) {
  // One read serves the mirror and the shared thread cache, so the cache sync
  // that follows in the same pass finds this thread instead of fetching it again.
  const cached = isCacheableSyncThreadRead(metadata)
    ? await storeSyncThreadRead(connection, metadata, ownerEmail, readStartedAt)
    : null;
  const stored = await getDb().transaction(async (tx) => {
    if (claimId) await renewSyncLease(tx, ownerEmail, accountEmail, claimId);
    // Gmail listed the thread because the archive that removes it had not landed
    // when this read began; writing that read would put it back in every cached
    // list, and a history sync that already passed the archive never repairs it.
    // The check runs here, beside the write, because an archive enqueued after
    // an earlier check and before this write is just as stale; the conflict
    // guard below covers one enqueued after this check.
    const pendingRemoval = await pendingInboxRemovalThreadIds({
      ownerEmail,
      accountEmail,
      threadIds: [threadId],
      settledSince: readStartedAt,
      executor: tx,
    });
    return writeThreadMetadata(
      tx,
      ownerEmail,
      accountEmail,
      threadId,
      metadata,
      readStartedAt,
      pendingRemoval,
    );
  });
  return stored ? cached : null;
}

export async function storeThreadMetadataBatch(
  scope: { ownerEmail: string; accountEmail: string; inboxRestore?: boolean },
  threads: readonly GmailInboxThreadMetadata[],
  readStartedAt: number,
  folderClaim?: string,
): Promise<GmailInboxThreadMetadata[]> {
  if (!threads.length && !folderClaim) return [];
  const { ownerEmail, accountEmail } = scope;
  return getDb().transaction(async (tx) => {
    const [lease] = await tx
      .select({
        claimId: mailSyncAccounts.claimId,
        expires: mailSyncAccounts.claimExpiresAt,
      })
      .from(mailSyncAccounts)
      .where(
        and(
          eq(mailSyncAccounts.ownerEmail, ownerEmail),
          eq(mailSyncAccounts.accountEmail, accountEmail),
        ),
      )
      .for("update");
    // The row lock protects the whole page. A lost lease or a stale row
    // must roll it back before any of its metadata reaches the cache.
    if (
      folderClaim &&
      (lease?.claimId !== folderClaim || (lease.expires ?? 0) <= Date.now())
    )
      throw mailboxSyncing();
    if (!threads.length) return [];
    const written: GmailInboxThreadMetadata[] = [];
    const pendingRemoval = await pendingInboxRemovalThreadIds({
      ...scope,
      threadIds: threads.map(({ item }) => item.threadId),
      settledSince: readStartedAt,
      executor: tx,
    });
    const restored = scope.inboxRestore
      ? await unchangedInboxRestores(tx, scope, threads)
      : undefined;
    for (const metadata of threads) {
      const stored = await writeThreadMetadata(
        tx,
        ownerEmail,
        accountEmail,
        metadata.item.threadId,
        metadata,
        readStartedAt,
        pendingRemoval,
        restored?.get(metadata.item.threadId),
      );
      if (stored) written.push(metadata);
      else if (folderClaim) {
        const { item } = metadata;
        const { threadId } = item;
        if (pendingRemoval.has(threadId)) throw mailboxSyncing();
        // Older label-only syncs stamped the mailbox head on the thread.
        // Keep that row without writing either cache if membership agrees.
        const scoped = (
          table: typeof mailInboxThreads | typeof mailThreadMessages,
        ) =>
          and(
            eq(table.ownerEmail, ownerEmail),
            eq(table.accountEmail, accountEmail),
            eq(table.threadId, threadId),
          );
        const rows = await tx
          .select({
            id: mailThreadMessages.messageId,
            labels: mailThreadMessages.labelIds,
            threadLabels: mailInboxThreads.labelIds,
          })
          .from(mailInboxThreads)
          .innerJoin(mailThreadMessages, scoped(mailThreadMessages))
          .where(
            and(
              scoped(mailInboxThreads),
              gt(mailInboxThreads.updatedAt, mailInboxThreads.syncedAt),
              lte(mailInboxThreads.updatedAt, readStartedAt),
              eq(mailInboxThreads.inInbox, metadata.inInbox),
              eq(mailInboxThreads.isStarred, item.isStarred),
              eq(mailInboxThreads.isUnread, item.isUnread),
              eq(mailInboxThreads.latestMessageId, metadata.latestMessageId),
              eq(mailInboxThreads.messageCount, metadata.messages.length),
            ),
          );
        const expected = new Map(
          metadata.messages.map((m) => [m.id, m.labelIds]),
        );
        const sameLabels = (
          a: string[] | null | undefined,
          b: string[] | null | undefined,
        ) =>
          a &&
          b &&
          a.length === b.length &&
          a.every((label) => b.includes(label));
        if (
          rows.length !== metadata.messages.length ||
          !sameLabels(rows[0]?.threadLabels, item.labels) ||
          !rows.every(({ id, labels }) => sameLabels(labels, expected.get(id)))
        )
          throw mailboxSyncing();
      }
    }
    return written;
  });
}

// Undo changes Gmail history even when it only puts the same messages back
// in the Inbox. Keep their scored split visible until the next priority pass.
async function unchangedInboxRestores(
  tx: Mail2Transaction,
  scope: { ownerEmail: string; accountEmail: string },
  threads: readonly GmailInboxThreadMetadata[],
) {
  const rows = await tx
    .select({
      threadId: mailInboxThreads.threadId,
      historyId: mailInboxThreads.historyId,
      messageCount: mailInboxThreads.messageCount,
      messageId: mailThreadMessages.messageId,
      labels: mailThreadMessages.labelIds,
    })
    .from(mailInboxThreads)
    .innerJoin(
      mailThreadMessages,
      and(
        eq(mailThreadMessages.ownerEmail, mailInboxThreads.ownerEmail),
        eq(mailThreadMessages.accountEmail, mailInboxThreads.accountEmail),
        eq(mailThreadMessages.threadId, mailInboxThreads.threadId),
      ),
    )
    .where(
      and(
        eq(mailInboxThreads.ownerEmail, scope.ownerEmail),
        eq(mailInboxThreads.accountEmail, scope.accountEmail),
        inArray(
          mailInboxThreads.threadId,
          threads.map((t) => t.item.threadId),
        ),
        eq(mailInboxThreads.priorityReason, "decision_score"),
      ),
    );
  const prior = new Map<
    string,
    {
      historyId: string;
      messageCount: number;
      messages: Map<string, Set<string>>;
    }
  >();
  const withoutInbox = (labels: string[]) =>
    new Set(labels.filter((label) => label !== "INBOX"));
  for (const { threadId, historyId, messageCount, messageId, labels } of rows) {
    if (!historyId || !labels) continue;
    const thread = prior.get(threadId) ?? {
      historyId,
      messageCount,
      messages: new Map<string, Set<string>>(),
    };
    thread.messages.set(messageId, withoutInbox(labels));
    prior.set(threadId, thread);
  }
  const revisions = new Map<string, string>();
  for (const { item, messages, inInbox } of threads) {
    const thread = prior.get(item.threadId);
    if (
      !inInbox ||
      !thread ||
      thread.messageCount !== messages.length ||
      thread.messages.size !== messages.length
    )
      continue;
    if (
      messages.every(
        ({ id, labelIds }) =>
          labelIds &&
          isDeepStrictEqual(thread.messages.get(id), withoutInbox(labelIds)),
      )
    )
      revisions.set(item.threadId, thread.historyId);
  }
  return revisions;
}

async function writeThreadMetadata(
  tx: Mail2Transaction,
  ownerEmail: string,
  accountEmail: string,
  threadId: string,
  metadata: GmailInboxThreadMetadata,
  readStartedAt: number,
  pendingRemoval: ReadonlySet<string>,
  restoredRevision?: string,
): Promise<boolean> {
  const now = Date.now();
  const item = metadata.item;
  const historyId = metadata.historyId;
  const revisionWouldNotGoBackwards =
    historyId && /^\d+$/.test(historyId)
      ? sql`case when ${mailInboxThreads.historyId} ~ '^[0-9]+$'
          then ${mailInboxThreads.historyId}::numeric <= ${historyId}::numeric
          else true end`
      : sql`true`;
  if (
    !metadata.inInbox &&
    (!isCacheableSyncThreadRead(metadata) ||
      metadata.messages.every((message) =>
        message.labelIds?.includes("DRAFT"),
      )) &&
    !hasDiscardedLabel(item.labels) &&
    !item.labels.includes("SENT")
  ) {
    const [newer] = await tx
      .select({ threadId: mailInboxThreads.threadId })
      .from(mailInboxThreads)
      .where(
        and(
          eq(mailInboxThreads.ownerEmail, ownerEmail),
          eq(mailInboxThreads.accountEmail, accountEmail),
          eq(mailInboxThreads.threadId, threadId),
          or(
            gt(mailInboxThreads.updatedAt, readStartedAt),
            sql`not (${revisionWouldNotGoBackwards})`,
          ),
        ),
      );
    if (!newer)
      await deleteThreadMetadata(tx, ownerEmail, accountEmail, threadId);
    return false;
  }
  if (pendingRemoval.has(threadId)) return false;
  const sameHistory = sql`${mailInboxThreads.historyId} IS NOT DISTINCT FROM ${historyId ?? null}`;
  const keepPriority = restoredRevision
    ? sql`(${sameHistory} OR (${mailInboxThreads.historyId} = ${restoredRevision} AND ${mailInboxThreads.priorityReason} = 'decision_score'))`
    : sql`(${sameHistory} AND ${mailInboxThreads.isImportant} = ${metadata.isImportant})`;
  const [written] = await tx
    .insert(mailInboxThreads)
    .values({
      ownerEmail,
      accountEmail,
      threadId,
      historyId: metadata.historyId ?? null,
      splitId: metadata.splitId,
      inInbox: metadata.inInbox,
      isUnread: item.isUnread,
      isStarred: item.isStarred,
      isImportant: metadata.isImportant,
      isAutomated: metadata.isAutomated,
      sortSender: metadata.sortSender ?? null,
      sortBulk: metadata.sortBulk ?? null,
      sortCalendar: metadata.sortCalendar ?? null,
      classification: metadata.classification ?? "unclassified",
      latestDate: Date.parse(item.date),
      latestMessageId: metadata.latestMessageId,
      subject: item.subject,
      snippet: "",
      fromName: item.from,
      fromEmail: item.fromEmail,
      toEmails: item.toEmails ?? [],
      ccEmails: item.ccEmails ?? [],
      participantCount: item.participantCount,
      messageCount: item.messageCount,
      labelIds: item.labels,
      listIdsByMessage: item.listIdsByMessage ?? null,
      rfc822MessageIdsByMessage: item.rfc822MessageIdsByMessage ?? null,
      messageSizeEstimatesBytes: item.messageSizeEstimatesBytes ?? null,
      readStateVerifiedAt: now,
      syncedAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [
        mailInboxThreads.ownerEmail,
        mailInboxThreads.accountEmail,
        mailInboxThreads.threadId,
      ],
      setWhere: sql`not (${mailInboxThreads.inInbox} = false and ${mailInboxThreads.updatedAt} > ${readStartedAt})
        and ${revisionWouldNotGoBackwards}`,
      set: {
        historyId: metadata.historyId ?? null,
        splitId: metadata.splitId,
        inInbox: metadata.inInbox,
        isUnread: item.isUnread,
        isStarred: item.isStarred,
        isImportant: sql`CASE WHEN ${mailInboxThreads.priorityReason} IN ('decision_score', 'provider_draft') AND ${keepPriority} THEN ${mailInboxThreads.isImportant} ELSE ${metadata.isImportant} END`,
        isAutomated: metadata.isAutomated,
        sortSender: metadata.sortSender ?? null,
        sortBulk: metadata.sortBulk ?? null,
        sortCalendar: metadata.sortCalendar ?? null,
        priorityReason: sql`CASE WHEN ${keepPriority} THEN ${mailInboxThreads.priorityReason} ELSE NULL END`,
        classification: metadata.classification ?? "unclassified",
        priority: sql`CASE WHEN ${keepPriority} THEN ${mailInboxThreads.priority} ELSE NULL END`,
        priorityScore: sql`CASE WHEN ${keepPriority} THEN ${mailInboxThreads.priorityScore} ELSE NULL END`,
        priorityPromptHash: sql`CASE WHEN ${keepPriority} THEN ${mailInboxThreads.priorityPromptHash} ELSE NULL END`,
        priorityHistoryId: sql`CASE WHEN ${mailInboxThreads.historyId} IS DISTINCT FROM ${metadata.historyId ?? null} THEN NULL ELSE ${mailInboxThreads.priorityHistoryId} END`,
        latestDate: Date.parse(item.date),
        latestMessageId: metadata.latestMessageId,
        subject: item.subject,
        snippet: "",
        fromName: item.from,
        fromEmail: item.fromEmail,
        toEmails: item.toEmails ?? [],
        ccEmails: item.ccEmails ?? [],
        participantCount: item.participantCount,
        messageCount: item.messageCount,
        labelIds: item.labels,
        listIdsByMessage: item.listIdsByMessage ?? null,
        rfc822MessageIdsByMessage: item.rfc822MessageIdsByMessage ?? null,
        messageSizeEstimatesBytes: item.messageSizeEstimatesBytes ?? null,
        readStateVerifiedAt: now,
        syncedAt: now,
        updatedAt: now,
      },
    })
    .returning({ threadId: mailInboxThreads.threadId });
  if (!written) return false;
  await syncGmailThreadMessageMetadata({
    ownerEmail,
    accountEmail,
    threadId,
    messages: metadata.messages,
    transaction: tx,
  });
  return true;
}

export async function storeConfirmedSentThread(
  ownerEmail: string,
  connection: GmailConnection,
  threadId: string,
  messageId: string,
): Promise<MailSyncThreadResult | null> {
  const readStartedAt = Date.now();
  const metadata = await getGmailInboxThreadMetadata(
    connection,
    threadId,
    SYNC_THREAD_READ_OPTIONS,
  );
  if (
    !isCacheableSyncThreadRead(metadata) ||
    !metadata.messages.some(
      (message) =>
        message.id === messageId && message.labelIds?.includes("SENT"),
    )
  )
    return null;
  const thread = await saveThreadMetadata(
    ownerEmail,
    connection.accountId,
    connection,
    threadId,
    null,
    metadata,
    readStartedAt,
  );
  return thread
    ? {
        kind: "thread",
        accountEmail: connection.accountId,
        connectionId: connection.id,
        threadId,
        thread,
      }
    : null;
}

/**
 * Reads and stores thread metadata for every id, HYDRATE_CONCURRENCY at a time (one at a
 * time after a quota error).
 * Only the leased sync owner calls this, so the provider work per mailbox is
 * bounded by the one lease rather than by request traffic.
 */
async function hydrateThreadIds(
  ownerEmail: string,
  accountEmail: string,
  connection: GmailConnection,
  threadIds: string[],
  claimId: string,
  stats: SyncStats,
): Promise<void> {
  const concurrency = gmailSyncRunsSerially(
    gmailThreadConcurrencyKey(connection),
  )
    ? HYDRATE_SERIAL_CONCURRENCY
    : HYDRATE_CONCURRENCY;
  let skipped = 0;
  let firstSkip: GmailReadError | undefined;
  for (let start = 0; start < threadIds.length; start += concurrency) {
    const readStartedAt = Date.now();
    const batch = await getGmailInboxThreadMetadataBatch(
      connection,
      threadIds.slice(start, start + concurrency),
      SYNC_THREAD_READ_OPTIONS,
    );
    await Promise.all(
      batch.map(async ({ id: threadId, metadata, error: readError }) => {
        try {
          if (readError) throw readError;
          if (!metadata)
            throw new GmailReadError(
              "Gmail returned an invalid response.",
              "gmail_invalid_response",
              502,
            );
          await saveThreadMetadata(
            ownerEmail,
            accountEmail,
            connection,
            threadId,
            claimId,
            metadata,
            readStartedAt,
          );
          stats.threadsWritten += 1;
        } catch (error) {
          if (
            error instanceof GmailReadError &&
            error.errorCode === "gmail_resource_not_found"
          ) {
            await getDb().transaction(async (tx) => {
              await renewSyncLease(tx, ownerEmail, accountEmail, claimId);
              await deleteThreadMetadata(
                tx,
                ownerEmail,
                accountEmail,
                threadId,
              );
            });
            stats.threadsWritten += 1;
            return;
          }
          if (isPerThreadFailure(error)) {
            skipped += 1;
            firstSkip ??= error;
            console.warn("[gmail-sync] thread skipped", {
              errorCode: error.errorCode,
              statusCode: error.statusCode,
            });
            return;
          }
          throw error;
        }
      }),
    );
  }
  if (firstSkip && skipped === threadIds.length) throw firstSkip;
  stats.threadsSkipped += skipped;
}

const calendarMetadataOlderThanThread = sql<boolean>`(
  length(${mailThreadCalendarMetadata.historyId}) < length(${mailInboxThreads.historyId})
  OR (
    length(${mailThreadCalendarMetadata.historyId}) = length(${mailInboxThreads.historyId})
    AND ${mailThreadCalendarMetadata.historyId} < ${mailInboxThreads.historyId}
  )
)`;

async function hydrateCalendarMetadata(
  ownerEmail: string,
  accountEmail: string,
  connection: GmailConnection,
  claimId: string,
): Promise<void> {
  const settings = await readMailSplitSettings(ownerEmail, accountEmail).catch(
    (error: unknown) => {
      console.warn("[gmail-sync] calendar split settings unreadable", {
        error: error instanceof Error ? error.message.slice(0, 160) : "unknown",
      });
      return null;
    },
  );
  if (
    !settings?.splits.some(
      (split) =>
        split.type === "custom" &&
        split.calendarClassification === true &&
        !split.isDisabled,
    )
  )
    return;
  const pending = await getDb()
    .select({
      threadId: mailInboxThreads.threadId,
      historyId: mailInboxThreads.historyId,
    })
    .from(mailInboxThreads)
    .leftJoin(
      mailThreadCalendarMetadata,
      and(
        eq(mailThreadCalendarMetadata.ownerEmail, mailInboxThreads.ownerEmail),
        eq(
          mailThreadCalendarMetadata.accountEmail,
          mailInboxThreads.accountEmail,
        ),
        eq(mailThreadCalendarMetadata.threadId, mailInboxThreads.threadId),
      ),
    )
    .where(
      and(
        eq(mailInboxThreads.ownerEmail, ownerEmail),
        eq(mailInboxThreads.accountEmail, accountEmail),
        eq(mailInboxThreads.inInbox, true),
        or(
          isNull(mailThreadCalendarMetadata.threadId),
          calendarMetadataOlderThanThread,
        ),
      ),
    )
    .orderBy(desc(mailInboxThreads.latestDate), desc(mailInboxThreads.threadId))
    .limit(CALENDAR_METADATA_BATCH);
  const markCalendarMetadataUnreadable = async (
    row: { threadId: string; historyId: string | null },
    errorCode: string,
  ) => {
    if (row.historyId === null) return;
    await storeUnreadableCalendarMetadata({
      ownerEmail,
      accountEmail,
      threadId: row.threadId,
      historyId: row.historyId,
      errorCode,
    });
  };
  for (let start = 0; start < pending.length; start += HYDRATE_CONCURRENCY) {
    await getDb().transaction((tx) =>
      renewSyncLease(tx, ownerEmail, accountEmail, claimId),
    );
    await Promise.all(
      pending.slice(start, start + HYDRATE_CONCURRENCY).map(async (row) => {
        try {
          await storeCalendarMetadata({
            ownerEmail,
            connection,
            threadId: row.threadId,
          });
        } catch (error) {
          if (error instanceof CalendarMetadataIncompleteError) {
            console.warn("[gmail-sync] calendar metadata unusable", {
              threadId: row.threadId,
              error: error.message,
            });
            await markCalendarMetadataUnreadable(row, error.errorCode);
            return;
          }
          if (isPerThreadFailure(error)) {
            console.warn("[gmail-sync] calendar metadata skipped", {
              threadId: row.threadId,
              errorCode: error.errorCode,
              statusCode: error.statusCode,
            });
            await markCalendarMetadataUnreadable(row, error.errorCode);
            return;
          }
          throw error;
        }
      }),
    );
  }
}

async function hydrateUnverifiedReadState(
  ownerEmail: string,
  accountEmail: string,
  connection: GmailConnection,
  claimId: string,
  stats: SyncStats,
): Promise<void> {
  const state = await readSyncAccount(ownerEmail, accountEmail);
  if (
    !state ||
    (state.readStateRepairAfter !== null &&
      state.readStateRepairAfter > Date.now())
  ) {
    return;
  }

  const pending = await getDb()
    .select({ threadId: mailInboxThreads.threadId })
    .from(mailInboxThreads)
    .where(
      and(
        eq(mailInboxThreads.ownerEmail, ownerEmail),
        eq(mailInboxThreads.accountEmail, accountEmail),
        eq(mailInboxThreads.inInbox, true),
        isNull(mailInboxThreads.readStateVerifiedAt),
      ),
    )
    .orderBy(desc(mailInboxThreads.latestDate), desc(mailInboxThreads.threadId))
    .limit(THREAD_PAGE_SIZE);

  if (!pending.length) return;

  await updateSyncAccount(ownerEmail, accountEmail, claimId, {
    readStateRepairAfter: Date.now() + READ_STATE_REPAIR_INTERVAL_MS,
  });

  await hydrateThreadIds(
    ownerEmail,
    accountEmail,
    connection,
    pending.map((row) => row.threadId),
    claimId,
    stats,
  );
}

async function listRecentPage(
  connection: GmailConnection,
  pageToken?: string | null,
  pageSize = THREAD_PAGE_SIZE,
  q = SYNC_LIST_QUERY,
) {
  const json = await requestGmailJson(connection, "/users/me/threads", {
    q,
    ...(q === "in:spam" || q === "in:trash" ? { includeSpamTrash: true } : {}),
    maxResults: pageSize,
    fields:
      q === SYNC_LIST_QUERY
        ? "resultSizeEstimate,nextPageToken,threads(id)"
        : "resultSizeEstimate,nextPageToken,threads(id,historyId)",
    ...(pageToken ? { pageToken } : {}),
  });
  const result = invalidGmailPayload(ThreadListSchema, json);
  if (result.resultSizeEstimate > 0 && !result.threads?.length) {
    throw new GmailReadError(
      "Gmail returned an invalid response.",
      "gmail_invalid_response",
      502,
    );
  }
  return result;
}

function availableMailboxLease(
  ownerEmail: string,
  accountEmail: string,
  now: number,
) {
  return and(
    eq(mailSyncAccounts.ownerEmail, ownerEmail),
    eq(mailSyncAccounts.accountEmail, accountEmail),
    or(
      isNull(mailSyncAccounts.claimId),
      isNull(mailSyncAccounts.claimExpiresAt),
      lte(mailSyncAccounts.claimExpiresAt, now),
    ),
    ...(currentGmailCallScope()?.kind === "worker"
      ? [
          or(
            sql`${mailSyncAccounts.status} <> 'error'`,
            isNull(mailSyncAccounts.lastAttemptAt),
            lte(mailSyncAccounts.lastAttemptAt, now - SYNC_POLL_INTERVAL_MS),
          ),
        ]
      : []),
  );
}

// A folder is an independent Gmail traversal. Borrow the mailbox lease without
// moving inbox history, the backfill cursor, or its successful sync timestamp.
export async function syncGmailFolderPage(input: {
  ownerEmail: string;
  connection: GmailConnection;
  listId: string;
  pageToken?: string | undefined;
}) {
  const { connection, listId } = input;
  const ownerEmail = normalizedEmail(input.ownerEmail);
  const accountEmail = normalizedEmail(connection.accountId);
  const q = mailboxFolderQueries.get(listId);
  const invalidCursor = () =>
    new GmailReadError("Invalid folder page.", "gmail_invalid_cursor", 400);
  if (!q) throw invalidCursor();
  const prefix =
    createHash("sha256")
      .update(
        JSON.stringify([ownerEmail, accountEmail, connection.id, listId, q]),
      )
      .digest("base64url") + ".";
  const token = input.pageToken?.slice(prefix.length);
  if (input.pageToken && (!input.pageToken.startsWith(prefix) || !token))
    throw invalidCursor();

  const now = Date.now();
  const claimId = randomUUID();
  const db = getDb();
  const [claim] = await db
    .update(mailSyncAccounts)
    .set({ claimId, claimExpiresAt: now + SYNC_LEASE_MS })
    .where(
      and(
        availableMailboxLease(ownerEmail, accountEmail, now),
        eq(mailSyncAccounts.connectionId, connection.id),
        isNotNull(mailSyncAccounts.lastSyncedAt),
      ),
    )
    .returning({ id: mailSyncAccounts.claimId });
  if (!claim) throw mailboxSyncing();
  try {
    const rateKey = gmailThreadConcurrencyKey(connection);
    const size = gmailSyncRunsSerially(rateKey) ? 1 : GMAIL_BATCH_MAX_THREADS;
    const readStartedAt = Date.now();
    const page = await listRecentPage(connection, token, size, q).catch(
      (error: unknown) => {
        if (
          token &&
          error instanceof GmailReadError &&
          error.statusCode === 400
        )
          throw invalidCursor();
        throw error;
      },
    );
    const ids = (page.threads ?? []).map((row) => row.id);
    const nextPageToken = page.nextPageToken
      ? prefix + page.nextPageToken
      : null;
    if (
      ids.length > size ||
      new Set(ids).size !== ids.length ||
      (nextPageToken &&
        (nextPageToken === input.pageToken || nextPageToken.length > 16384))
    )
      throw invalidGmailResponse();
    const cached = await readDurableThreadMetadata({
      ownerEmail,
      accountEmail,
      threadIds: ids,
    });
    const hits = new Map<string, GmailInboxThreadMetadata>();
    for (const { id, historyId } of page.threads ?? []) {
      const entry = cached.get(id);
      if (
        !entry ||
        entry.deleted ||
        !entry.mirror ||
        !historyId ||
        !/^\d+$/.test(historyId) ||
        entry.historyId !== historyId
      )
        continue;
      const { mirror, thread } = entry;
      const { connectionId, ...facts } = mirror;
      const { item, messages } = thread;
      if (
        connectionId !== connection.id ||
        facts.historyId !== historyId ||
        thread.historyId !== historyId ||
        item.threadId !== id ||
        !Array.isArray(messages) ||
        !messages.length ||
        messages.length !== item.messageCount ||
        !messages.some((m) => m.id === facts.latestMessageId) ||
        !messages.every(
          (m) =>
            m.threadId === id &&
            Array.isArray(m.labelIds) &&
            Array.isArray(m.toEmails) &&
            m.toEmails.every((email) => typeof email === "string") &&
            (m.recipientContacts === undefined ||
              (Array.isArray(m.recipientContacts) &&
                m.recipientContacts.every(Boolean))),
        )
      )
        continue;
      hits.set(id, {
        ...facts,
        item,
        messages: messages.map((m) => ({
          ...m,
          rawFrom: m.rawFrom ?? null,
          // Contacts include Cc and Bcc. Only use names for To addresses.
          to: m.toEmails
            .map((email) => {
              const name = m.recipientContacts?.find(
                (c) => c.email === email,
              )?.name;
              return name ? JSON.stringify(name) + " <" + email + ">" : email;
            })
            .join(", "),
        })) as GmailInboxThreadMetadata["messages"],
      });
    }
    const missing = ids.filter((id) => !hits.has(id));
    const batch = missing.length
      ? await getGmailInboxThreadMetadataBatch(
          connection,
          missing,
          SYNC_THREAD_READ_OPTIONS,
        )
      : [];
    if (batch.length !== missing.length) throw invalidGmailResponse();
    const threads = ids.flatMap((id) => {
      const fresh = hits.has(id) ? undefined : batch.shift();
      if (fresh?.error) throw fresh.error;
      const metadata = hits.get(id) ?? fresh?.metadata;
      if (
        !metadata ||
        (fresh && fresh.id !== id) ||
        metadata.item.threadId !== id ||
        !metadata.messages.length ||
        !isCacheableSyncThreadRead(metadata)
      )
        throw invalidGmailResponse();
      return metadata.messages.every((message) =>
        message.labelIds?.includes("DRAFT"),
      )
        ? []
        : [metadata];
    });
    const written = await storeThreadMetadataBatch(
      { ownerEmail, accountEmail },
      threads,
      readStartedAt,
      claimId,
    );
    await Promise.all(
      written
        .filter(({ item }) => !hits.has(item.threadId))
        .map((metadata) =>
          storeSyncThreadRead(connection, metadata, ownerEmail, readStartedAt),
        ),
    );
    const threadIds = threads.map(({ item }) => item.threadId);
    clearGmailQuotaExceeded(rateKey);
    return {
      ownerEmail,
      accountEmail,
      listId,
      connectionId: connection.id,
      threadIds,
      nextPageToken,
      resultSizeEstimate: page.resultSizeEstimate,
    };
  } catch (error) {
    if (
      error instanceof GmailReadError &&
      error.errorCode === "gmail_rate_limited"
    )
      markGmailQuotaExceeded(gmailThreadConcurrencyKey(connection));
    if (error instanceof SyncLeaseLost) throw mailboxSyncing();
    throw error;
  } finally {
    await db
      .update(mailSyncAccounts)
      .set({ claimId: null, claimExpiresAt: null })
      .where(
        and(
          eq(mailSyncAccounts.ownerEmail, ownerEmail),
          eq(mailSyncAccounts.accountEmail, accountEmail),
          eq(mailSyncAccounts.claimId, claimId),
        ),
      );
  }
}

async function runInitialSync(
  ownerEmail: string,
  accountEmail: string,
  connection: GmailConnection,
  claimId: string,
  stats: SyncStats,
): Promise<void> {
  const profile = invalidGmailPayload(
    ProfileSchema,
    await requestGmailJson(connection, "/users/me/profile", {
      fields: "historyId",
    }),
  );
  const page = await listRecentPage(connection);
  const ids = (page.threads ?? []).map((thread) => thread.id);
  await hydrateThreadIds(
    ownerEmail,
    accountEmail,
    connection,
    ids,
    claimId,
    stats,
  );

  await updateSyncAccount(ownerEmail, accountEmail, claimId, {
    historyId: profile.historyId,
    historyPageToken: null,
    initialPageToken: page.nextPageToken ?? null,
    pendingHistoryId: null,
    pendingHistorySafe: false,
    pendingThreadIds: [],
    status: "ready",
    coverage: page.nextPageToken ? "recent" : "complete",
    hasMore: Boolean(page.nextPageToken),
    lastErrorCode: null,
    stallReason: null,
    lastSyncedAt: Date.now(),
  });
}

async function countStoredInboxThreads(
  ownerEmail: string,
  accountEmail: string,
): Promise<number> {
  const [row] = await getDb()
    .select({ total: count() })
    .from(mailInboxThreads)
    .where(
      and(
        eq(mailInboxThreads.ownerEmail, ownerEmail),
        eq(mailInboxThreads.accountEmail, accountEmail),
        eq(mailInboxThreads.inInbox, true),
      ),
    );
  return Number(row?.total ?? 0);
}

async function refreshLegacyClassifications(
  ownerEmail: string,
  accountEmail: string,
  connection: GmailConnection,
  claimId: string,
  stats: SyncStats,
): Promise<void> {
  const rows = await getDb()
    .select({ threadId: mailInboxThreads.threadId })
    .from(mailInboxThreads)
    .where(
      and(
        eq(mailInboxThreads.ownerEmail, ownerEmail),
        eq(mailInboxThreads.accountEmail, accountEmail),
        eq(mailInboxThreads.inInbox, true),
        isNull(mailInboxThreads.classification),
      ),
    )
    .orderBy(desc(mailInboxThreads.latestDate), desc(mailInboxThreads.threadId))
    .limit(50);
  const ids = rows.map((row) => row.threadId);
  if (ids.length) {
    await updateSyncAccount(ownerEmail, accountEmail, claimId, {
      readStateRepairAfter: Date.now() + READ_STATE_REPAIR_INTERVAL_MS,
    });
    await hydrateThreadIds(
      ownerEmail,
      accountEmail,
      connection,
      ids,
      claimId,
      stats,
    );
  }
}

/**
 * One backfill page: the next newest-first inbox page after the stored
 * cursor. The backfill stops at MAX_STORED_INBOX_THREADS and then reports
 * "recent" coverage, so a huge inbox never grows the store without bound.
 */
async function continueInitialSync(
  ownerEmail: string,
  accountEmail: string,
  connection: GmailConnection,
  state: SyncAccount,
  claimId: string,
  stats: SyncStats,
): Promise<void> {
  if (!state.initialPageToken) return;
  const storedCount = await countStoredInboxThreads(ownerEmail, accountEmail);
  if (storedCount >= MAX_STORED_INBOX_THREADS) {
    await updateSyncAccount(ownerEmail, accountEmail, claimId, {
      initialPageToken: null,
      coverage: "recent",
      hasMore: true,
      status: "ready",
      lastErrorCode: null,
      lastSyncedAt: Date.now(),
    });
    return;
  }
  const page = await listRecentPage(
    connection,
    state.initialPageToken,
    Math.min(THREAD_PAGE_SIZE, MAX_STORED_INBOX_THREADS - storedCount),
  );
  await hydrateThreadIds(
    ownerEmail,
    accountEmail,
    connection,
    (page.threads ?? []).map((thread) => thread.id),
    claimId,
    stats,
  );
  await updateSyncAccount(ownerEmail, accountEmail, claimId, {
    initialPageToken: page.nextPageToken ?? null,
    status: "ready",
    coverage: page.nextPageToken ? "recent" : "complete",
    hasMore: Boolean(page.nextPageToken),
    lastErrorCode: null,
    lastSyncedAt: Date.now(),
  });
}

type HistoryRecord = z.infer<typeof HistoryRecordSchema>;
type HistoryMessage = z.infer<typeof HistoryMessageSchema>;
type HistoryLabelChange = z.infer<typeof HistoryLabelChangeSchema>;

function historyThreadIds(history: HistoryRecord[]): string[] {
  const ids = new Set<string>();
  for (const record of history) {
    for (const change of record.threadsAdded ?? []) ids.add(change.thread.id);
    for (const change of record.threadsDeleted ?? []) ids.add(change.thread.id);
    for (const change of record.messagesAdded ?? [])
      ids.add(change.message.threadId);
    for (const change of record.messagesDeleted ?? [])
      ids.add(change.message.threadId);
    for (const change of record.labelsAdded ?? [])
      ids.add(change.message.threadId);
    for (const change of record.labelsRemoved ?? [])
      ids.add(change.message.threadId);
  }
  return [...ids];
}

function hasInboxLabel(labelIds: string[] | null | undefined): boolean {
  return labelIds?.includes("INBOX") ?? false;
}

function hasListLabel(labelIds: string[] | null | undefined): boolean {
  return (
    hasInboxLabel(labelIds) ||
    (labelIds?.some((label) => label === "DRAFT" || label === "SENT") ?? false)
  );
}

function hasDiscardedLabel(labelIds: string[] | null | undefined): boolean {
  return (
    labelIds?.some((label) => label === "TRASH" || label === "SPAM") ?? false
  );
}

function isListMembershipLabel(label: string): boolean {
  return (
    label === "INBOX" ||
    label === "SENT" ||
    label === "TRASH" ||
    label === "SPAM"
  );
}

function requiresHydrationForLabel(label: string): boolean {
  return (
    label === "DRAFT" || label === "IMPORTANT" || label.startsWith("CATEGORY_")
  );
}

// A quick Archive followed by Undo can be reported in one history page.
// Trust only a pure INBOX move whose provider labels match the original
// messages with that single label toggled. Unknown labels still need a read.
function verifiedInboxMove(
  changes: readonly HistoryLabelChange[],
  original: ReadonlyMap<string, string[] | null>,
  restoring: boolean,
) {
  const ids = new Set<string>();
  for (const { message, labelIds } of changes) {
    const id = message.id;
    if (!id || ids.has(id) || labelIds.length !== 1 || labelIds[0] !== "INBOX")
      return;
    const labels = original.get(id);
    if (
      !labels?.includes("INBOX") ||
      hasDiscardedLabel(labels) ||
      !message.labelIds
    )
      return;
    const expected = restoring
      ? labels
      : labels.filter((label) => label !== "INBOX");
    if (!isDeepStrictEqual(new Set(message.labelIds), new Set(expected)))
      return;
    ids.add(id);
  }
  return ids;
}

async function prepareHistoryThreadIds(
  ownerEmail: string,
  accountEmail: string,
  claimId: string,
  history: HistoryRecord[],
): Promise<{ hydrateIds: string[]; updatedCount: number }> {
  const changedThreadIds = historyThreadIds(history);
  if (!changedThreadIds.length) return { hydrateIds: [], updatedCount: 0 };

  return getDb().transaction(async (tx) => {
    await renewSyncLease(tx, ownerEmail, accountEmail, claimId);
    const cachedThreads = await tx
      .select()
      .from(mailInboxThreads)
      .where(
        and(
          eq(mailInboxThreads.ownerEmail, ownerEmail),
          eq(mailInboxThreads.accountEmail, accountEmail),
          inArray(mailInboxThreads.threadId, changedThreadIds),
        ),
      );
    const cachedMessages = await tx
      .select()
      .from(mailThreadMessages)
      .where(
        and(
          eq(mailThreadMessages.ownerEmail, ownerEmail),
          eq(mailThreadMessages.accountEmail, accountEmail),
          inArray(mailThreadMessages.threadId, changedThreadIds),
        ),
      );
    const cachedThreadById = new Map(
      cachedThreads.map((thread) => [thread.threadId, thread]),
    );
    const inboxByThread = new Map(
      cachedThreads.map((thread) => [thread.threadId, thread.inInbox]),
    );
    const messagesByThread = new Map<string, Map<string, string[] | null>>();
    const originalMessagesByThread = new Map<string, Set<string>>();
    const originalLabelsByThread = new Map<
      string,
      Map<string, string[] | null>
    >();
    for (const message of cachedMessages) {
      const messages = messagesByThread.get(message.threadId) ?? new Map();
      messages.set(message.messageId, message.labelIds);
      messagesByThread.set(message.threadId, messages);

      const originalIds =
        originalMessagesByThread.get(message.threadId) ?? new Set<string>();
      originalIds.add(message.messageId);
      originalMessagesByThread.set(message.threadId, originalIds);

      const originalLabels =
        originalLabelsByThread.get(message.threadId) ?? new Map();
      originalLabels.set(message.messageId, message.labelIds);
      originalLabelsByThread.set(message.threadId, originalLabels);
    }

    const hydrate = new Set<string>();
    const evicted = new Set<string>();
    const locallyUpdated = new Map<string, string>();
    const hadStructuralEvent = new Set<string>();
    const hadAmbiguousLabelChange = new Set<string>();
    const inboxRemovals = new Map<string, { id: string; ids: Set<string> }>();
    const now = Date.now();
    const messagesFor = (threadId: string) => {
      let messages = messagesByThread.get(threadId);
      if (!messages) {
        messages = new Map();
        messagesByThread.set(threadId, messages);
      }
      return messages;
    };
    const deleteCachedThread = async (threadId: string) => {
      await deleteThreadMetadata(tx, ownerEmail, accountEmail, threadId);
      cachedThreadById.delete(threadId);
      inboxByThread.delete(threadId);
      messagesByThread.delete(threadId);
      originalMessagesByThread.delete(threadId);
      originalLabelsByThread.delete(threadId);
      hydrate.delete(threadId);
      locallyUpdated.delete(threadId);
      hadStructuralEvent.delete(threadId);
      hadAmbiguousLabelChange.delete(threadId);
      evicted.add(threadId);
    };
    const collect = (
      target: Map<string, HistoryMessage[]>,
      message: HistoryMessage,
      recordThreadIds: Set<string>,
    ) => {
      recordThreadIds.add(message.threadId);
      const list = target.get(message.threadId) ?? [];
      list.push(message);
      target.set(message.threadId, list);
    };
    const collectLabelChange = (
      target: Map<string, HistoryLabelChange[]>,
      change: HistoryLabelChange,
      recordThreadIds: Set<string>,
    ) => {
      const list = target.get(change.message.threadId) ?? [];
      recordThreadIds.add(change.message.threadId);
      list.push(change);
      target.set(change.message.threadId, list);
    };
    const addLabels = (
      threadId: string,
      message: HistoryMessage,
      addedLabels: string[],
    ) => {
      if (!message.id) return;
      const messages = messagesFor(threadId);
      const previous = messages.get(message.id);
      if (previous === undefined || previous === null) {
        if (message.labelIds) {
          messages.set(message.id, message.labelIds);
        } else if (addedLabels.includes("INBOX")) {
          messages.set(message.id, ["INBOX"]);
        } else if (addedLabels.includes("DRAFT")) {
          messages.set(message.id, ["DRAFT"]);
        }
        return;
      }
      messages.set(
        message.id,
        Array.from(new Set([...previous, ...addedLabels])),
      );
    };
    const removeLabels = (
      threadId: string,
      message: HistoryMessage,
      removedLabels: string[],
    ) => {
      if (!message.id) return;
      const messages = messagesFor(threadId);
      const previous = messages.get(message.id);
      if (previous === undefined || previous === null) {
        if (message.labelIds) {
          messages.set(message.id, message.labelIds);
        } else if (
          removedLabels.includes("INBOX") ||
          removedLabels.includes("DRAFT")
        ) {
          messages.set(message.id, []);
        }
        return;
      }
      messages.set(
        message.id,
        previous.filter((label) => !removedLabels.includes(label)),
      );
    };

    for (const record of history) {
      const recordThreadIds = new Set<string>();
      const threadsAdded = new Set<string>();
      const threadsDeleted = new Set<string>();
      const messagesAdded = new Map<string, HistoryMessage[]>();
      const messagesDeleted = new Map<string, HistoryMessage[]>();
      const labelsAdded = new Map<string, HistoryLabelChange[]>();
      const labelsRemoved = new Map<string, HistoryLabelChange[]>();
      for (const change of record.threadsAdded ?? []) {
        recordThreadIds.add(change.thread.id);
        threadsAdded.add(change.thread.id);
      }
      for (const change of record.threadsDeleted ?? []) {
        recordThreadIds.add(change.thread.id);
        threadsDeleted.add(change.thread.id);
      }
      for (const change of record.messagesAdded ?? [])
        collect(messagesAdded, change.message, recordThreadIds);
      for (const change of record.messagesDeleted ?? [])
        collect(messagesDeleted, change.message, recordThreadIds);
      for (const change of record.labelsAdded ?? [])
        collectLabelChange(labelsAdded, change, recordThreadIds);
      for (const change of record.labelsRemoved ?? [])
        collectLabelChange(labelsRemoved, change, recordThreadIds);

      const recordId = record.id;
      for (const threadId of recordThreadIds) {
        const cachedRevision = cachedThreadById.get(threadId)?.historyId;
        const comparableRevision =
          cachedRevision &&
          recordId &&
          /^\d+$/.test(cachedRevision) &&
          /^\d+$/.test(recordId);
        if (comparableRevision && BigInt(cachedRevision) >= BigInt(recordId))
          continue;
        if (threadsAdded.has(threadId)) hadStructuralEvent.add(threadId);
        if (threadsDeleted.has(threadId)) {
          await deleteCachedThread(threadId);
          continue;
        }

        let inboxAdded = false;
        let inboxInvalidated = false;
        let inboxMembershipAmbiguous = false;
        const addedMessages = messagesAdded.get(threadId) ?? [];
        const deletedMessages = messagesDeleted.get(threadId) ?? [];
        if (addedMessages.length > 0 || deletedMessages.length > 0) {
          hadStructuralEvent.add(threadId);
        }
        for (const message of addedMessages) {
          if (message.id) {
            const messages = messagesFor(threadId);
            const previous = messages.get(message.id);
            if (message.labelIds || previous === undefined) {
              messages.set(message.id, message.labelIds ?? null);
            }
          }
          inboxAdded = hasListLabel(message.labelIds) || inboxAdded;
        }
        for (const change of labelsAdded.get(threadId) ?? []) {
          const previousLabels = change.message.id
            ? messagesByThread.get(threadId)?.get(change.message.id)
            : undefined;
          const changesListMembership = change.labelIds.some(
            (label) =>
              isListMembershipLabel(label) &&
              (!previousLabels || !previousLabels.includes(label)),
          );
          if (
            !change.message.id ||
            !originalMessagesByThread.get(threadId)?.has(change.message.id) ||
            change.labelIds.some(requiresHydrationForLabel) ||
            changesListMembership
          ) {
            hadAmbiguousLabelChange.add(threadId);
          }
          inboxAdded =
            hasListLabel(change.message.labelIds) ||
            hasListLabel(change.labelIds) ||
            inboxAdded;
          addLabels(threadId, change.message, change.labelIds);
        }
        for (const change of labelsRemoved.get(threadId) ?? []) {
          const { message, labelIds } = change;
          const previousLabels = message.id
            ? messagesByThread.get(threadId)?.get(message.id)
            : undefined;
          const changesListMembership = labelIds.some(
            (label) =>
              isListMembershipLabel(label) &&
              (previousLabels === undefined ||
                previousLabels === null ||
                previousLabels.includes(label)),
          );
          if (
            !message.id ||
            !originalMessagesByThread.get(threadId)?.has(message.id) ||
            labelIds.some(requiresHydrationForLabel) ||
            changesListMembership
          ) {
            hadAmbiguousLabelChange.add(threadId);
          }
          inboxMembershipAmbiguous ||= !message.id;
          inboxInvalidated =
            labelIds.includes("INBOX") ||
            labelIds.includes("DRAFT") ||
            labelIds.includes("SENT") ||
            hasDiscardedLabel(labelIds) ||
            inboxInvalidated;
          removeLabels(threadId, message, labelIds);
        }
        for (const message of deletedMessages) {
          inboxInvalidated = true;
          inboxMembershipAmbiguous ||= !message.id;
          if (message.id) messagesFor(threadId).delete(message.id);
        }

        const hasCachedInboxMessage = Array.from(
          messagesFor(threadId).values(),
        ).some(hasListLabel);
        const keepsFolderRow =
          inboxByThread.has(threadId) &&
          messagesFor(threadId).size > 0 &&
          // A revisioned row can follow an archive into Done.
          ((cachedRevision && /^\d+$/.test(cachedRevision)) ||
            inboxByThread.get(threadId) === false ||
            Array.from(messagesFor(threadId).values()).some(hasDiscardedLabel));
        if (
          inboxMembershipAmbiguous ||
          (inboxInvalidated && !hasCachedInboxMessage && !keepsFolderRow)
        ) {
          await deleteCachedThread(threadId);
          continue;
        }
        if (
          inboxAdded ||
          hasCachedInboxMessage ||
          keepsFolderRow ||
          (!inboxInvalidated && inboxByThread.get(threadId) === true)
        ) {
          evicted.delete(threadId);
          const cachedThread = cachedThreadById.get(threadId);
          const currentMessages = messagesByThread.get(threadId);
          const hasCompleteCache =
            cachedThread !== undefined &&
            currentMessages !== undefined &&
            currentMessages.size > 0 &&
            currentMessages.size === cachedThread.messageCount &&
            Array.from(currentMessages.values()).every(
              (labels): labels is string[] => labels !== null,
            );
          // Any intervening change to this thread ends the match. Never
          // cancel a refresh queued before the removal or by another page.
          const archive = inboxRemovals.get(threadId);
          if (archive) inboxRemovals.delete(threadId);
          let restored = false;
          const original = originalLabelsByThread.get(threadId);
          if (
            hasCompleteCache &&
            cachedThread.inInbox &&
            !hadStructuralEvent.has(threadId) &&
            original &&
            comparableRevision
          ) {
            const added = labelsAdded.get(threadId);
            const removed = labelsRemoved.get(threadId);
            if (
              archive &&
              added &&
              !removed &&
              BigInt(recordId) > BigInt(archive.id)
            ) {
              restored = isDeepStrictEqual(
                verifiedInboxMove(added, original, true),
                archive.ids,
              );
            } else if (
              removed &&
              !added &&
              !hydrate.has(threadId) &&
              !locallyUpdated.has(threadId)
            ) {
              const ids = verifiedInboxMove(removed, original, false);
              if (ids) inboxRemovals.set(threadId, { id: recordId, ids });
            }
          }
          const canUpdateLocally =
            hasCompleteCache &&
            !hadStructuralEvent.has(threadId) &&
            !hadAmbiguousLabelChange.has(threadId) &&
            !(inboxAdded && !cachedThread.inInbox);
          if ((canUpdateLocally || restored) && recordId) {
            if (restored) hydrate.delete(threadId);
            // The mailbox head can include later changes to other threads.
            // Stamping it here would make a fresh thread read look stale.
            locallyUpdated.set(threadId, recordId);
          } else {
            locallyUpdated.delete(threadId);
            hydrate.add(threadId);
          }
        }
      }
    }

    const deletionsByThread = new Map<string, string[]>();
    const labelUpdatesByKey = new Map<
      string,
      {
        labelIds: string[] | null;
        pairs: Array<{ threadId: string; messageId: string }>;
      }
    >();
    for (const [threadId, originalIds] of originalMessagesByThread) {
      if (evicted.has(threadId)) continue;
      const currentMessages = messagesByThread.get(threadId);
      for (const messageId of originalIds) {
        if (!currentMessages?.has(messageId)) {
          const ids = deletionsByThread.get(threadId) ?? [];
          ids.push(messageId);
          deletionsByThread.set(threadId, ids);
          continue;
        }
        const labelIds = currentMessages.get(messageId) ?? null;
        const original = originalLabelsByThread.get(threadId)?.get(messageId);
        const serialized = JSON.stringify(labelIds);
        if (serialized === JSON.stringify(original)) continue;
        const group = labelUpdatesByKey.get(serialized) ?? {
          labelIds,
          pairs: [],
        };
        group.pairs.push({ threadId, messageId });
        labelUpdatesByKey.set(serialized, group);
      }
    }

    const deleteConditions = [...deletionsByThread.entries()].map(
      ([threadId, messageIds]) =>
        and(
          eq(mailThreadMessages.threadId, threadId),
          inArray(mailThreadMessages.messageId, messageIds),
        ),
    );
    const messageOps: Promise<unknown>[] = [];
    if (deleteConditions.length) {
      messageOps.push(
        tx
          .delete(mailThreadMessages)
          .where(
            and(
              eq(mailThreadMessages.ownerEmail, ownerEmail),
              eq(mailThreadMessages.accountEmail, accountEmail),
              or(...deleteConditions),
            ),
          ),
      );
    }
    for (const group of labelUpdatesByKey.values()) {
      const byThread = new Map<string, string[]>();
      for (const { threadId, messageId } of group.pairs) {
        const ids = byThread.get(threadId) ?? [];
        ids.push(messageId);
        byThread.set(threadId, ids);
      }
      const matchConditions = [...byThread.entries()].map(
        ([threadId, messageIds]) =>
          and(
            eq(mailThreadMessages.threadId, threadId),
            inArray(mailThreadMessages.messageId, messageIds),
          ),
      );
      messageOps.push(
        tx
          .update(mailThreadMessages)
          .set({ labelIds: group.labelIds, updatedAt: now })
          .where(
            and(
              eq(mailThreadMessages.ownerEmail, ownerEmail),
              eq(mailThreadMessages.accountEmail, accountEmail),
              or(...matchConditions),
            ),
          ),
      );
    }

    let updatedCount = 0;
    const threadUpdatesByKey = new Map<
      string,
      {
        labels: string[];
        inInbox: boolean;
        threadIds: string[];
        historyId: string;
      }
    >();
    for (const [threadId, historyId] of locallyUpdated) {
      if (evicted.has(threadId) || hydrate.has(threadId)) continue;
      const currentMessages = messagesByThread.get(threadId);
      if (!currentMessages) continue;
      const allMessageLabels = Array.from(currentMessages.values()).filter(
        (labels): labels is string[] => labels !== null,
      );
      const labels = Array.from(new Set(allMessageLabels.flat()));
      const inInbox = allMessageLabels.some(
        (ids) =>
          ids.includes("INBOX") &&
          !ids.includes("TRASH") &&
          !ids.includes("SPAM"),
      );
      const key = JSON.stringify([historyId, inInbox, labels]);
      const group = threadUpdatesByKey.get(key) ?? {
        historyId,
        labels,
        inInbox,
        threadIds: [],
      };
      group.threadIds.push(threadId);
      threadUpdatesByKey.set(key, group);
      updatedCount += 1;
    }
    const threadOps = [...threadUpdatesByKey.values()].map((group) =>
      tx
        .update(mailInboxThreads)
        .set({
          labelIds: group.labels,
          inInbox: group.inInbox,
          isUnread: group.labels.includes("UNREAD"),
          isStarred: group.labels.includes("STARRED"),
          historyId: group.historyId,
          updatedAt: now,
        })
        .where(
          and(
            eq(mailInboxThreads.ownerEmail, ownerEmail),
            eq(mailInboxThreads.accountEmail, accountEmail),
            inArray(mailInboxThreads.threadId, group.threadIds),
          ),
        ),
    );
    await Promise.all([...messageOps, ...threadOps]);

    return { hydrateIds: [...hydrate], updatedCount };
  });
}

async function requestHistoryPage(
  connection: GmailConnection,
  state: SyncAccount,
) {
  const json = await requestGmailJson(
    connection,
    "/users/me/history",
    {
      startHistoryId: state.historyId,
      maxResults: 100,
      fields:
        "historyId,nextPageToken,history(id,messagesAdded(message(id,threadId,labelIds)),messagesDeleted(message(id,threadId)),labelsAdded(message(id,threadId,labelIds),labelIds),labelsRemoved(message(id,threadId,labelIds),labelIds))",
      ...(state.historyPageToken ? { pageToken: state.historyPageToken } : {}),
    },
    MAX_HISTORY_RESPONSE_BYTES,
  );
  return invalidGmailPayload(HistoryListSchema, json);
}

async function runHistorySync(
  ownerEmail: string,
  accountEmail: string,
  connection: GmailConnection,
  state: SyncAccount,
  claimId: string,
  stats: SyncStats,
): Promise<void> {
  let pendingIds = state.pendingThreadIds;
  let pendingHistoryId = state.pendingHistoryId;
  let historyPageToken = state.historyPageToken;

  if (
    !state.pendingHistorySafe &&
    (pendingIds.length > 0 || pendingHistoryId || historyPageToken)
  ) {
    pendingIds = [];
    pendingHistoryId = null;
    historyPageToken = null;
    await updateSyncAccount(ownerEmail, accountEmail, claimId, {
      pendingHistoryId: null,
      pendingHistorySafe: false,
      pendingThreadIds: [],
      historyPageToken: null,
    });
  }

  if (pendingIds.length === 0) {
    const catchupAge = state.catchupStartedAt
      ? Date.now() - state.catchupStartedAt
      : 0;
    if (
      state.catchupPages >= MAX_CATCHUP_PAGES ||
      catchupAge > MAX_CATCHUP_MS
    ) {
      throw new HistoryTooFarBehind();
    }
    const page = await requestHistoryPage(connection, {
      ...state,
      historyPageToken,
    });
    // A restored or reset mailbox can answer with a head older than the cursor
    // we asked from. Accepting that page would move the mirror's cursor
    // backward without re-reading the rows it already holds, so the stale rows
    // would never converge. Reconcile against the provider's current listing.
    if (
      state.historyId !== null &&
      /^\d{1,32}$/.test(state.historyId) &&
      /^\d{1,32}$/.test(page.historyId) &&
      BigInt(page.historyId) < BigInt(state.historyId)
    ) {
      throw new HistoryTooFarBehind();
    }
    const lagIds = historyLagIds(state.historyId, page.historyId);
    if (lagIds !== null && lagIds > MAX_HISTORY_LAG_IDS) {
      throw new HistoryTooFarBehind();
    }
    await cancelRepliedGmailReminders({
      ownerEmail,
      accountEmail,
      connectionId: connection.id,
      messages: (page.history ?? []).flatMap((record) =>
        (record.messagesAdded ?? []).map(({ message }) => message),
      ),
    });
    stats.historyRecords += page.history?.length ?? 0;
    const prepared = await prepareHistoryThreadIds(
      ownerEmail,
      accountEmail,
      claimId,
      page.history ?? [],
    );
    pendingIds = prepared.hydrateIds;
    stats.threadsWritten += prepared.updatedCount;
    pendingHistoryId = page.historyId;
    historyPageToken = page.nextPageToken ?? null;
    await updateSyncAccount(ownerEmail, accountEmail, claimId, {
      pendingHistoryId,
      pendingHistorySafe: true,
      pendingThreadIds: pendingIds,
      historyPageToken,
      catchupPages: state.catchupPages + 1,
      catchupStartedAt: state.catchupStartedAt ?? Date.now(),
      historyProgressAt: Date.now(),
      stallReason: null,
    });
  }

  const batch = pendingIds.slice(0, MAX_HISTORY_THREADS_PER_SYNC);
  await hydrateThreadIds(
    ownerEmail,
    accountEmail,
    connection,
    batch,
    claimId,
    stats,
  );
  const remainingIds = pendingIds.slice(batch.length);
  const isHistoryComplete = remainingIds.length === 0 && !historyPageToken;
  await updateSyncAccount(ownerEmail, accountEmail, claimId, {
    pendingThreadIds: remainingIds,
    pendingHistorySafe: !isHistoryComplete,
    ...(isHistoryComplete
      ? {
          historyId: pendingHistoryId ?? state.historyId,
          pendingHistoryId: null,
          historyPageToken: null,
          catchupPages: 0,
          catchupStartedAt: null,
        }
      : {}),
    historyProgressAt: Date.now(),
    status: "ready",
    lastErrorCode: null,
    lastSyncedAt: Date.now(),
  });
}

/**
 * Bounded full resync for an expired history cursor (history.list 404).
 *
 * Instead of wiping the mirror and refetching every thread, list the inbox's
 * thread ids with their historyIds (500 per call, ids only). Queue new and
 * changed threads plus cached rows whose membership the inbox listing
 * cannot confirm for hydration through the replay-safe pending queue. The profile
 * historyId read BEFORE the listing becomes the cursor only once that queue is
 * hydrated (runHistorySync's completion), so a change that lands while the
 * listing runs is replayed by the next history pass, and a client reading the
 * store cursor mid-hydration is never handed a cursor newer than threads still
 * to be written (their Gmail historyIds are at most that cursor, so the store
 * history read would skip them). Cached rows stay visible throughout.
 */
async function reconcileExpiredHistory(
  ownerEmail: string,
  accountEmail: string,
  connection: GmailConnection,
  claimId: string,
  stats: SyncStats,
): Promise<void> {
  const readStartedAt = Date.now();
  const profile = invalidGmailPayload(
    ProfileSchema,
    await requestGmailJson(connection, "/users/me/profile", {
      fields: "historyId",
    }),
  );
  const listed = new Map<string, string | undefined>();
  let pageToken: string | undefined;
  let capped = false;
  do {
    const page = invalidGmailPayload(
      ReconcileListSchema,
      await requestGmailJson(
        connection,
        "/users/me/threads",
        {
          q: SYNC_LIST_QUERY,
          maxResults: RECONCILE_PAGE_SIZE,
          fields: "nextPageToken,threads(id,historyId)",
          ...(pageToken ? { pageToken } : {}),
        },
        256 * 1024,
      ),
    );
    for (const thread of page.threads ?? []) {
      if (!listed.has(thread.id)) listed.set(thread.id, thread.historyId);
    }
    pageToken = page.nextPageToken;
    if (listed.size >= MAX_STORED_INBOX_THREADS && pageToken) {
      capped = true;
      break;
    }
  } while (pageToken);

  await getDb().transaction(async (tx) => {
    await renewSyncLease(tx, ownerEmail, accountEmail, claimId);
    const stored = await tx
      .select({
        threadId: mailInboxThreads.threadId,
        historyId: mailInboxThreads.historyId,
        updatedAt: mailInboxThreads.updatedAt,
        inInbox: mailInboxThreads.inInbox,
      })
      .from(mailInboxThreads)
      .where(
        and(
          eq(mailInboxThreads.ownerEmail, ownerEmail),
          eq(mailInboxThreads.accountEmail, accountEmail),
        ),
      );
    const storedHistory = new Map(
      stored.map((row) => [row.threadId, row.historyId]),
    );
    for (const row of stored) {
      if (
        listed.has(row.threadId) ||
        row.updatedAt > readStartedAt ||
        (capped && row.inInbox)
      )
        continue;
      // Inbox absence cannot distinguish an archive from a deletion. Refresh
      // revisioned rows and previously cached folder rows before advancing.
      if (!row.inInbox || (row.historyId && /^\d+$/.test(row.historyId))) {
        listed.set(row.threadId, undefined);
        continue;
      }
      await deleteThreadMetadata(tx, ownerEmail, accountEmail, row.threadId);
      stats.threadsWritten += 1;
    }
    const changed = [...listed]
      .filter(
        ([threadId, historyId]) =>
          historyId === undefined || storedHistory.get(threadId) !== historyId,
      )
      .map(([threadId]) => threadId);
    const now = Date.now();
    await tx
      .update(mailSyncAccounts)
      .set({
        // Nothing to hydrate: the cursor moves now. Otherwise it waits in
        // pendingHistoryId until the queued threads are stored.
        ...(changed.length > 0
          ? { pendingHistoryId: profile.historyId }
          : { historyId: profile.historyId, pendingHistoryId: null }),
        historyPageToken: null,
        pendingHistorySafe: changed.length > 0,
        pendingThreadIds: changed,
        catchupPages: 0,
        catchupStartedAt: null,
        historyProgressAt: now,
        stallReason: null,
        initialPageToken: null,
        status: "ready",
        coverage: capped ? "recent" : "complete",
        hasMore: capped,
        lastErrorCode: null,
        claimExpiresAt: now + SYNC_LEASE_MS,
        updatedAt: now,
      })
      .where(
        and(
          eq(mailSyncAccounts.ownerEmail, ownerEmail),
          eq(mailSyncAccounts.accountEmail, accountEmail),
          eq(mailSyncAccounts.claimId, claimId),
        ),
      );
  });
}

function historyIncomplete(state: SyncAccount): boolean {
  return (
    state.pendingThreadIds.length > 0 ||
    Boolean(state.historyPageToken) ||
    Boolean(state.pendingHistoryId)
  );
}

export type MailboxSyncResult = {
  /** False when another owner held this mailbox's lease; nothing ran. */
  claimed: boolean;
  /** Whether this sync wrote or removed any stored thread. */
  changed: boolean;
  /** Work still queued when the deadline ended this run. */
  morePending: boolean;
  metadata: InboxSyncMetadata;
};

/**
 * The one sync owner for a mailbox. Takes the mailbox's DB lease
 * (mail2_sync_accounts.claim_id), then within `deadlineAt`:
 *   1. bootstraps an unsynced mailbox (profile historyId + first inbox page);
 *   2. drains history.list from the stored historyId, page by page, hydrating
 *      only changed threads; an expired cursor (404) runs a bounded reconcile;
 *   3. with `backfill`, continues the newest-first inbox backfill;
 *   4. re-verifies read state for rows that were never verified.
 * A second caller while the lease is held returns `claimed: false` at once.
 */
export async function syncGmailMailbox(input: {
  ownerEmail: string;
  connection: GmailConnection;
  deadlineAt?: number;
  backfill?: boolean;
  now?: number;
}): Promise<MailboxSyncResult> {
  const ownerEmail = normalizedEmail(input.ownerEmail);
  const accountEmail = normalizedEmail(input.connection.accountId);
  const now = input.now ?? Date.now();
  const deadlineAt = input.deadlineAt ?? Date.now() + DEFAULT_SYNC_BUDGET_MS;
  const timeLeft = () => Date.now() < deadlineAt - SYNC_DEADLINE_MARGIN_MS;
  const claimId = randomUUID();
  const db = getDb();
  const stats = emptyStats();

  try {
    await db
      .insert(mailSyncAccounts)
      .values({
        ownerEmail,
        accountEmail,
        connectionId: input.connection.id,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing({
        target: [mailSyncAccounts.ownerEmail, mailSyncAccounts.accountEmail],
      });

    const priorAccount = await readSyncAccount(ownerEmail, accountEmail);

    const [claimed] = await db
      .update(mailSyncAccounts)
      .set({
        claimId,
        claimExpiresAt: now + SYNC_LEASE_MS,
        connectionId: input.connection.id,
        status: "syncing",
        lastErrorCode: null,
        lastAttemptAt: null,
        // The connection resolved, so an earlier "connection unavailable"
        // stall is disproved: the list must not keep saying Mail cannot reach
        // a connection that is connected while this sync runs.
        stallReason: null,
        updatedAt: now,
      })
      .where(availableMailboxLease(ownerEmail, accountEmail, now))
      .returning();

    if (!claimed) {
      return {
        claimed: false,
        changed: false,
        morePending: false,
        metadata: await syncMetadata(
          await readSyncAccount(ownerEmail, accountEmail),
        ),
      };
    }

    // The generation this sync will cover. A push that lands while the sync
    // runs stays above it, so pushPending keeps reporting it afterwards.
    await purgeCachedDraftOnlyThreads(ownerEmail, accountEmail);
    const pushGenerationAtStart = await readInboxPushGeneration(
      ownerEmail,
      accountEmail,
    );

    try {
      let state = await readSyncAccount(ownerEmail, accountEmail);
      if (!state) throw syncUnavailable();
      if (!state.historyId) {
        await inSyncPhase("initial", () =>
          runInitialSync(
            ownerEmail,
            accountEmail,
            input.connection,
            claimId,
            stats,
          ),
        );
      } else {
        try {
          let first = true;
          while (first || (historyIncomplete(state) && timeLeft())) {
            first = false;
            const current = state;
            await inSyncPhase("history", () =>
              runHistorySync(
                ownerEmail,
                accountEmail,
                input.connection,
                current,
                claimId,
                stats,
              ),
            );
            state = await readSyncAccount(ownerEmail, accountEmail);
            if (!state) throw syncUnavailable();
          }
        } catch (error) {
          if (
            error instanceof HistoryTooFarBehind ||
            (error instanceof GmailReadError &&
              error.errorCode === "gmail_resource_not_found")
          ) {
            await inSyncPhase("reconcile", () =>
              reconcileExpiredHistory(
                ownerEmail,
                accountEmail,
                input.connection,
                claimId,
                stats,
              ),
            );
          } else {
            throw error;
          }
        }
      }
      state = await readSyncAccount(ownerEmail, accountEmail);
      if (!state) throw syncUnavailable();
      // Pending ids queued by a reconcile drain before the backfill continues.
      while (historyIncomplete(state) && timeLeft()) {
        const current = state;
        await inSyncPhase("history", () =>
          runHistorySync(
            ownerEmail,
            accountEmail,
            input.connection,
            current,
            claimId,
            stats,
          ),
        );
        state = await readSyncAccount(ownerEmail, accountEmail);
        if (!state) throw syncUnavailable();
      }
      let readOlderPage = false;
      if (input.backfill === true && state.initialPageToken && timeLeft()) {
        const current = state;
        await inSyncPhase("backfill", () =>
          continueInitialSync(
            ownerEmail,
            accountEmail,
            input.connection,
            current,
            claimId,
            stats,
          ),
        );
        state = await readSyncAccount(ownerEmail, accountEmail);
        if (!state) throw syncUnavailable();
        readOlderPage = true;
      }
      if (
        !readOlderPage &&
        !historyIncomplete(state) &&
        stats.threadsWritten === 0 &&
        timeLeft()
      ) {
        await refreshLegacyClassifications(
          ownerEmail,
          accountEmail,
          input.connection,
          claimId,
          stats,
        );
      }
      if (timeLeft()) {
        await inSyncPhase("calendar", () =>
          hydrateCalendarMetadata(
            ownerEmail,
            accountEmail,
            input.connection,
            claimId,
          ),
        );
      }
      if (timeLeft()) {
        await inSyncPhase("read-state", () =>
          hydrateUnverifiedReadState(
            ownerEmail,
            accountEmail,
            input.connection,
            claimId,
            stats,
          ),
        );
      }
      await db
        .update(mailSyncAccounts)
        .set({
          lastPushGeneration: pushGenerationAtStart,
          status: "ready",
          lastErrorCode: null,
          stallReason: null,
          lastSyncedAt: Date.now(),
        })
        .where(
          and(
            eq(mailSyncAccounts.ownerEmail, ownerEmail),
            eq(mailSyncAccounts.accountEmail, accountEmail),
            eq(mailSyncAccounts.claimId, claimId),
          ),
        );
      clearGmailQuotaExceeded(gmailThreadConcurrencyKey(input.connection));
      const refreshed = await readSyncAccount(ownerEmail, accountEmail);
      return {
        claimed: true,
        changed: stats.threadsWritten > 0,
        morePending: Boolean(
          refreshed &&
          (historyIncomplete(refreshed) ||
            (input.backfill === true && refreshed.initialPageToken)),
        ),
        metadata: await syncMetadata(refreshed),
      };
    } catch (error) {
      if (error instanceof SyncLeaseLost) {
        return {
          claimed: true,
          changed: stats.threadsWritten > 0,
          morePending: true,
          metadata: await syncMetadata(
            await readSyncAccount(ownerEmail, accountEmail),
          ),
        };
      }
      const failure =
        error instanceof GmailReadError ? error : syncUnavailable();
      // Original: A:136436 quota error sets _lastExceededQuotaErrorAt.
      if (failure.errorCode === "gmail_rate_limited") {
        markGmailQuotaExceeded(gmailThreadConcurrencyKey(input.connection));
      }
      const failedAt = Date.now();
      const rawRetryAfterMs =
        failure.retryAfterMs !== undefined &&
        Number.isFinite(failure.retryAfterMs) &&
        failure.retryAfterMs > 0
          ? Math.min(failure.retryAfterMs, MAX_SYNC_RETRY_AFTER_MS)
          : 0;
      const consecutiveBackoffMs =
        priorAccount?.status === "error"
          ? Math.min(
              MAX_SYNC_RETRY_AFTER_MS,
              Math.max(
                SYNC_POLL_INTERVAL_MS,
                priorAccount.lastAttemptAt !== null &&
                  priorAccount.updatedAt !== null
                  ? priorAccount.lastAttemptAt -
                      priorAccount.updatedAt +
                      SYNC_POLL_INTERVAL_MS
                  : SYNC_POLL_INTERVAL_MS,
              ) * 2,
            )
          : rawRetryAfterMs === 0 &&
              (failure.errorCode === "gmail_rate_limited" ||
                failure.errorCode === "gmail_background_deferred")
            ? Math.min(MAX_SYNC_RETRY_AFTER_MS, SYNC_POLL_INTERVAL_MS * 2)
            : SYNC_POLL_INTERVAL_MS;
      const backoffMs = Math.min(
        MAX_SYNC_RETRY_AFTER_MS,
        Math.max(rawRetryAfterMs, consecutiveBackoffMs),
      );
      const retryAnchorAt =
        backoffMs > SYNC_POLL_INTERVAL_MS
          ? failedAt +
            (backoffMs - SYNC_POLL_INTERVAL_MS) +
            Math.floor(Math.random() * SYNC_RETRY_JITTER_MAX_MS)
          : failedAt;
      const [updated] = await db
        .update(mailSyncAccounts)
        .set({
          claimId: null,
          claimExpiresAt: null,
          status:
            failure.errorCode === "gmail_reconnect_required"
              ? "needs_reauth"
              : "error",
          lastErrorCode: failure.errorCode,
          lastAttemptAt: retryAnchorAt,
          updatedAt: failedAt,
        })
        .where(
          and(
            eq(mailSyncAccounts.ownerEmail, ownerEmail),
            eq(mailSyncAccounts.accountEmail, accountEmail),
            eq(mailSyncAccounts.claimId, claimId),
            gt(mailSyncAccounts.claimExpiresAt, Date.now()),
          ),
        )
        .returning({ claimId: mailSyncAccounts.claimId });
      if (!updated) {
        return {
          claimed: true,
          changed: stats.threadsWritten > 0,
          morePending: true,
          metadata: await syncMetadata(
            await readSyncAccount(ownerEmail, accountEmail),
          ),
        };
      }
      throw failure;
    } finally {
      await db
        .update(mailSyncAccounts)
        .set({ claimId: null, claimExpiresAt: null, updatedAt: Date.now() })
        .where(
          and(
            eq(mailSyncAccounts.ownerEmail, ownerEmail),
            eq(mailSyncAccounts.accountEmail, accountEmail),
            eq(mailSyncAccounts.claimId, claimId),
          ),
        );
    }
  } catch (error) {
    if (error instanceof GmailReadError) throw error;
    throw syncUnavailable();
  }
}

/**
 * Compatibility wrapper returning only the sync metadata. Request paths should
 * not call this (it reads Gmail); the background worker owns sync.
 */
export async function syncGmailInbox(input: {
  ownerEmail: string;
  connection: GmailConnection;
  continueInitialPage?: boolean;
  now?: number;
  deadlineAt?: number;
}): Promise<InboxSyncMetadata> {
  const result = await syncGmailMailbox({
    ownerEmail: input.ownerEmail,
    connection: input.connection,
    backfill: input.continueInitialPage === true,
    ...(input.now !== undefined ? { now: input.now } : {}),
    ...(input.deadlineAt !== undefined ? { deadlineAt: input.deadlineAt } : {}),
  });
  return result.metadata;
}

/**
 * Register a mailbox with the sync worker. Database only, no Gmail call: the
 * next sweep (at most a minute) or push claims it and runs the first sync.
 */
export async function registerMailboxSync(input: {
  ownerEmail: string;
  accountEmail: string;
  connectionId: string;
}): Promise<void> {
  const ownerEmail = normalizedEmail(input.ownerEmail);
  const accountEmail = normalizedEmail(input.accountEmail);
  const now = Date.now();
  await getDb()
    .insert(mailSyncAccounts)
    .values({
      ownerEmail,
      accountEmail,
      connectionId: input.connectionId,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing({
      target: [mailSyncAccounts.ownerEmail, mailSyncAccounts.accountEmail],
    });
}

/** Alias the read path uses: register a mailbox with the sync worker (DB only). */
export const ensureMailboxSyncRegistered = registerMailboxSync;

export async function getGmailSyncMetadata(input: {
  ownerEmail: string;
  accountEmail: string;
}): Promise<InboxSyncMetadata> {
  try {
    const ownerEmail = normalizedEmail(input.ownerEmail);
    const accountEmail = normalizedEmail(input.accountEmail);
    return syncMetadata(await readSyncAccount(ownerEmail, accountEmail));
  } catch (error) {
    if (error instanceof GmailReadError) throw error;
    throw syncUnavailable();
  }
}
