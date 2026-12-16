import type {
  MailMessageMetadata,
  MailSyncRequest,
  MailSyncResponse,
  MailSyncThread,
} from "../../shared/mail-local-types.js";
import {
  GmailReadError,
  invalidGmailResponse,
  requireMail2GmailReadConnection,
  type GmailConnection,
} from "./gmail-connection.js";
import type { getGmailInboxThreadMetadata } from "./gmail-inbox.js";
import {
  cancelTrashedGmailReminders,
  getScheduledGmailReminders,
  listScheduledGmailReminders,
} from "./gmail-outbox.js";
import {
  withDurableThreadMetadata,
  writeDurableThreadMetadata,
} from "./gmail-thread-metadata-cache.js";
import { withAiSplitMatches } from "./mail-ai-split.js";
import { readStoredCalendarMetadata } from "./mail-calendar-metadata.js";
import {
  decodePausedCursor,
  encodePausedCursor,
  isPausedPageCursor,
  markPausedPage,
  readPausedHistory,
  readPausedPage,
  readPausedProfile,
  readPausedThread,
  readPausedThreadsBatch,
  readSyncedAccountRow,
} from "./mail-paused-cache.js";
import {
  MailSplitSettingsInvalidError,
  readMailSplitSettings,
} from "./mail-split-settings.js";
import type { syncFolderPage } from "./mail-sync-kick.js";
import { ensureMail2Database } from "./mail2-database.js";

// Per-thread metadata cache keyed by thread id and validated against the
// thread's own historyId from the list call. A thread's metadata cannot change
// without its historyId changing, so a matching historyId lets a page reuse the
// previous read instead of paying one metadata request per row. Bounded by
// count and age; evicted wholesale when the bound is exceeded.
const THREAD_METADATA_CACHE_MAX = 400;
const threadMetadataCache = new Map<
  string,
  { historyId: string; thread: MailSyncThread; storedAt: number }
>();

function threadMetadataCacheKey(connection: GmailConnection, threadId: string) {
  return `${connection.accountId}\u0000${threadId}`;
}

function storeCachedThreadMetadata(
  connection: GmailConnection,
  thread: MailSyncThread,
) {
  const historyId = thread.historyId;
  if (!historyId) return;
  const key = threadMetadataCacheKey(connection, thread.item.threadId);
  threadMetadataCache.delete(key);
  threadMetadataCache.set(key, {
    historyId,
    thread,
    storedAt: Date.now(),
  });
  while (threadMetadataCache.size > THREAD_METADATA_CACHE_MAX) {
    const oldest = threadMetadataCache.keys().next();
    if (oldest.done) break;
    threadMetadataCache.delete(oldest.value);
  }
}

export function resetThreadMetadataCache() {
  threadMetadataCache.clear();
}

export class MailSyncTraversalLimitError extends Error {
  readonly errorCode = "mail_sync_traversal_limit";
  readonly statusCode = 409;

  constructor() {
    super(
      "Mail sync reached its bounded history traversal limit; the cursor was not advanced.",
    );
    this.name = "MailSyncTraversalLimitError";
  }
}

function normalizedEmail(value: string): string {
  return value.trim().toLowerCase();
}

function messageMetadata(
  threadId: string,
  messages: Awaited<ReturnType<typeof getGmailInboxThreadMetadata>>["messages"],
): MailMessageMetadata[] {
  return messages.map((message) => {
    if (message.labelIds === null) throw invalidGmailResponse();
    return {
      id: message.id,
      threadId,
      from: message.from,
      fromEmail: message.fromEmail,
      ...(message.sender !== undefined ? { sender: message.sender } : {}),
      ...(message.recipientContacts !== undefined
        ? { recipientContacts: message.recipientContacts }
        : {}),
      rawFrom: message.rawFrom,
      ...(message.triggeredReminderId !== undefined
        ? { triggeredReminderId: message.triggeredReminderId }
        : {}),
      ...(message.triggeredReminderLastMessageId !== undefined
        ? {
            triggeredReminderLastMessageId:
              message.triggeredReminderLastMessageId,
          }
        : {}),
      ...(message.splitEvidence
        ? { splitEvidence: message.splitEvidence }
        : {}),
      senderResolutionVersion: 1,
      reminderMetadataVersion: 1,
      toEmails: message.toEmails,
      ccEmails: message.ccEmails,
      ...(message.bccEmails ? { bccEmails: message.bccEmails } : {}),
      date: message.date,
      labelIds: message.labelIds,
    };
  });
}

/** Options that make a thread read complete enough to serve every cache reader. */
export const SYNC_THREAD_READ_OPTIONS = {
  includeSnippet: true,
  includeFirstSubject: true,
  requireMessageHeaders: true,
} as const;

/**
 * Stores a thread read made with SYNC_THREAD_READ_OPTIONS in the shared caches
 * so no later reader of the same (thread, historyId) asks Gmail again.
 */
export function isCacheableSyncThreadRead(
  metadata: Awaited<ReturnType<typeof getGmailInboxThreadMetadata>>,
): boolean {
  return (
    metadata.historyId !== undefined &&
    /^\d+$/.test(metadata.historyId) &&
    metadata.messages.every((message) => message.labelIds !== null)
  );
}

export async function storeSyncThreadRead(
  connection: GmailConnection,
  metadata: Awaited<ReturnType<typeof getGmailInboxThreadMetadata>>,
  ownerEmail?: string,
  readStartedAt?: number,
): Promise<MailSyncThread> {
  if (!metadata.historyId || !/^\d+$/.test(metadata.historyId))
    throw invalidGmailResponse();
  const thread: MailSyncThread = {
    ...(metadata.classification !== undefined
      ? { classification: metadata.classification }
      : {}),
    item: metadata.item,
    ...(metadata.firstMessageSubject !== undefined
      ? { firstMessageSubject: metadata.firstMessageSubject }
      : {}),
    messages: messageMetadata(metadata.item.threadId, metadata.messages),
    historyId: metadata.historyId,
  };
  storeCachedThreadMetadata(connection, thread);
  if (ownerEmail) {
    const { item: _item, messages: _messages, ...facts } = metadata;
    await writeDurableThreadMetadata({
      mirror: {
        ...facts,
        connectionId: connection.id,
      },
      ownerEmail,
      accountEmail: connection.accountId,
      thread,
      ...(readStartedAt !== undefined ? { readStartedAt } : {}),
    });
  }
  return thread;
}

function isDiscardedThread(thread: MailSyncThread): boolean {
  const messages = thread.messages.filter(
    (message) => !message.labelIds.includes("DRAFT"),
  );
  return (
    messages.length > 0 &&
    messages.every((message) =>
      message.labelIds.some((label) => label === "TRASH" || label === "SPAM"),
    )
  );
}

async function withScheduledReminders(
  ownerEmail: string,
  accountEmail: string,
  threads: MailSyncThread[],
): Promise<MailSyncThread[]> {
  if (threads.length === 0) return threads;
  await ensureMail2Database();
  const replyRules = new Map<string, "if-no-reply" | "regardless">();
  const reminders = await getScheduledGmailReminders({
    ownerEmail,
    accountEmail,
    threadIds: threads.map((thread) => thread.item.threadId),
    replyRules,
  });
  const discarded = threads.filter(
    (thread) =>
      reminders.has(thread.item.threadId) && isDiscardedThread(thread),
  );
  if (discarded.length) {
    const cancelled = await cancelTrashedGmailReminders({
      ownerEmail,
      accountEmail,
      threadIds: discarded.map((thread) => thread.item.threadId),
    });
    for (const id of cancelled) reminders.delete(id);
  }
  return threads.map((thread) => {
    const scheduledAt = reminders.get(thread.item.threadId);
    const replyRule = replyRules.get(thread.item.threadId);
    return {
      ...thread,
      item: {
        ...thread.item,
        reminder: scheduledAt
          ? {
              kind: "scheduled",
              scheduledAt,
              ...(replyRule ? { replyRule } : {}),
            }
          : null,
        reminderAt: scheduledAt ?? null,
      },
    };
  });
}

/**
 * The local store's sync endpoint reads the synced mailbox only. The per-mailbox
 * sync worker is the one Gmail reader; this request path answers profile, list
 * pages, threads and history from mail2_sync_accounts, mail2_inbox_threads and
 * mail2_thread_messages, so a tab's poll costs no Gmail call. A mailbox the
 * worker has not synced yet answers a typed "syncing" refusal, never an empty
 * inbox.
 */
/**
 * The mailbox rows carry the list fields; a thread the sync stored in full
 * (sender detail, split evidence, reminder ids) at the same history id is
 * served in that richer form. Both are local reads.
 */
const withDurableMetadata = withDurableThreadMetadata;

async function withReminderAndAiSplits(
  ownerEmail: string,
  accountEmail: string,
  threads: MailSyncThread[],
): Promise<MailSyncThread[]> {
  return withAiSplitMatches(
    ownerEmail,
    accountEmail,
    await withScheduledReminders(ownerEmail, accountEmail, threads),
  );
}

/** Most scheduled reminders one store page lists. */
const MAX_REMINDER_PAGE = 100;

/**
 * Scheduled reminders are rows in the outbox; their threads come from the
 * synced mailbox. A reminder whose thread is not synced yet is left out of
 * this page and appears once the worker writes it.
 */
async function readReminderPage(
  ownerEmail: string,
  request: Extract<MailSyncRequest, { mode: "page" }>,
): Promise<MailSyncResponse> {
  const empty = await readPausedPage({
    ownerEmail,
    accountEmail: request.accountEmail,
    listId: request.listId,
  });
  if (!empty) throw mailboxSyncing();
  await ensureMail2Database();
  const snoozedOnly = request.listId === "folder:snoozed";
  const cursor =
    snoozedOnly && request.pageToken
      ? decodePausedCursor(request.pageToken, request.listId)
      : null;
  const scheduled = await listScheduledGmailReminders({
    ownerEmail,
    accountEmail: request.accountEmail,
    ...(snoozedOnly ? { snoozedOnly } : {}),
  });
  const remaining = cursor
    ? scheduled.filter(({ scheduledAt, threadId }) => {
        const time = Date.parse(scheduledAt);
        return (
          time > cursor.latestDate ||
          (time === cursor.latestDate && threadId > cursor.threadId)
        );
      })
    : scheduled;
  const reminders = remaining.slice(0, MAX_REMINDER_PAGE);
  const last = reminders.at(-1);
  const threads = await readPausedThreadsBatch({
    ownerEmail,
    accountEmail: request.accountEmail,
    threadIds: reminders.map(({ threadId }) => threadId),
    accountVerified: true,
  });
  return {
    ...empty,
    threads: await withReminderAndAiSplits(
      ownerEmail,
      request.accountEmail,
      await withDurableMetadata(ownerEmail, request.accountEmail, threads),
    ),
    nextPageToken:
      snoozedOnly && last && remaining.length > MAX_REMINDER_PAGE
        ? encodePausedCursor({
            listId: request.listId,
            latestDate: Date.parse(last.scheduledAt),
            threadId: last.threadId,
          })
        : null,
    resultSizeEstimate: threads.length,
  };
}

const MIRROR_CONTINUATION_PAGE_SIZE = 100;

export function mailboxSyncing(): GmailReadError {
  return new GmailReadError(
    "Mail is syncing this mailbox. It will appear in a moment.",
    "gmail_background_deferred",
    503,
    5_000,
  );
}

export async function readSyncedFolderPage(
  page: Awaited<ReturnType<typeof syncFolderPage>>,
): Promise<MailSyncResponse> {
  if ("paused" in page) {
    const cached = await runSyncMailCache(page.ownerEmail, {
      mode: "page",
      accountEmail: page.accountEmail,
      listId: page.listId,
    });
    if (cached.kind !== "page") throw mailboxSyncing();
    return markPausedPage({
      ...cached,
      mirrorComplete: false,
      nextPageToken: null,
    });
  }
  const { ownerEmail, accountEmail, threadIds, ...result } = page;
  const [threads, settings] = await Promise.all([
    readPausedThreadsBatch({
      ownerEmail,
      accountEmail,
      threadIds,
      accountVerified: true,
    }),
    readMailSplitSettings(ownerEmail, accountEmail),
  ]);
  if (threads.length !== threadIds.length) throw mailboxSyncing();
  return {
    kind: "page",
    accountEmail,
    ...result,
    settingsRevision: settings.revision,
    threads: await withReminderAndAiSplits(
      ownerEmail,
      accountEmail,
      await withDurableMetadata(ownerEmail, accountEmail, threads),
    ),
  };
}

async function runSyncMailCache(
  ownerEmail: string,
  request: MailSyncRequest,
): Promise<MailSyncResponse> {
  if (request.mode === "profile") {
    const profile = await readPausedProfile(ownerEmail, request.accountEmail);
    if (!profile) throw mailboxSyncing();
    return profile;
  }
  if (
    request.mode === "page" &&
    (request.listId === "folder:reminders" ||
      request.listId === "folder:snoozed")
  ) {
    return readReminderPage(ownerEmail, request);
  }
  if (request.mode === "page") {
    // A cursor from before the store-only read path is a provider page token;
    // the store restarts that list from its first page.
    const pageToken =
      request.pageToken && isPausedPageCursor(request.pageToken, request.listId)
        ? request.pageToken
        : undefined;
    const page = await readPausedPage({
      ownerEmail,
      accountEmail: request.accountEmail,
      listId: request.listId,
      ...(pageToken
        ? { pageToken, pageSize: MIRROR_CONTINUATION_PAGE_SIZE }
        : {}),
    });
    if (!page) throw mailboxSyncing();
    return {
      ...page,
      threads: await withReminderAndAiSplits(
        ownerEmail,
        request.accountEmail,
        await withDurableMetadata(
          ownerEmail,
          request.accountEmail,
          page.threads,
        ),
      ),
    };
  }
  if (request.mode === "thread") {
    const connection = await requireMail2GmailReadConnection(
      ownerEmail,
      request.accountEmail,
    );
    // An unsynced mailbox answers "syncing": a null thread would read as a
    // deletion and drop the client's copy.
    if (
      !(await readSyncedAccountRow(
        normalizedEmail(ownerEmail),
        normalizedEmail(request.accountEmail),
      ))
    )
      throw mailboxSyncing();
    const thread = await readPausedThread({
      ownerEmail,
      accountEmail: request.accountEmail,
      threadId: request.threadId,
    });
    return {
      kind: "thread",
      accountEmail: request.accountEmail,
      connectionId: connection.id,
      threadId: request.threadId,
      thread: thread
        ? (
            await withReminderAndAiSplits(
              ownerEmail,
              request.accountEmail,
              await withDurableMetadata(ownerEmail, request.accountEmail, [
                thread,
              ]),
            )
          )[0]!
        : null,
    };
  }
  if (request.mode === "calendar-metadata") {
    const connection = await requireMail2GmailReadConnection(
      ownerEmail,
      request.accountEmail,
    );
    const scope = {
      accountEmail: normalizedEmail(connection.accountId),
      connectionId: connection.id,
      threadId: request.threadId,
    };
    const metadata = await readStoredCalendarMetadata({
      ownerEmail,
      connection,
      threadId: request.threadId,
    });
    if (metadata) return { kind: "calendar-metadata", ...scope, ...metadata };
    if (request.acceptPending)
      return { kind: "calendar-metadata-pending", ...scope };
    throw mailboxSyncing();
  }
  const history = await readPausedHistory({
    ownerEmail,
    accountEmail: request.accountEmail,
    startHistoryId: request.startHistoryId,
    ...(request.cachedThreadIds
      ? { cachedThreadIds: request.cachedThreadIds }
      : {}),
    ...(request.unscoredThreadIds
      ? { unscoredThreadIds: request.unscoredThreadIds }
      : {}),
    ...(request.pendingThreads
      ? { pendingThreads: request.pendingThreads }
      : {}),
  });
  if (!history) throw mailboxSyncing();
  return {
    ...history,
    threads: await withReminderAndAiSplits(
      ownerEmail,
      request.accountEmail,
      await withDurableMetadata(
        ownerEmail,
        request.accountEmail,
        history.threads,
      ),
    ),
  };
}

export async function syncMailCache(
  ownerEmail: string,
  request: MailSyncRequest,
): Promise<MailSyncResponse> {
  try {
    return await runSyncMailCache(ownerEmail, request);
  } catch (error) {
    // A mailbox the store has not synced: hand it to the background owner
    // so the client's next poll finds rows. No Gmail call on this path.
    if (
      error instanceof GmailReadError &&
      error.errorCode === "gmail_background_deferred" &&
      request.mode !== "calendar-metadata"
    ) {
      const connection = await requireMail2GmailReadConnection(
        ownerEmail,
        request.accountEmail,
      ).catch(() => null);
      if (
        connection &&
        !(await readSyncedAccountRow(
          normalizedEmail(ownerEmail),
          normalizedEmail(connection.accountId),
        ))
      ) {
        const { startInitialMailboxSync } =
          await import("./mail-initial-sync.js");
        startInitialMailboxSync(ownerEmail, connection);
      }
    }
    throw error;
  }
}

export { MailSplitSettingsInvalidError };
