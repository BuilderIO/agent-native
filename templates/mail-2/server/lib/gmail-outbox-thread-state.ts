import { and, asc, eq, inArray } from "drizzle-orm";

import { GmailOutboxOperationSchema } from "../../shared/gmail-outbox.js";
import { getDb } from "../db/index.js";
import {
  mailGmailOutbox,
  mailInboxThreads,
  mailThreadMessages,
} from "../db/schema.js";
import {
  GmailReadError,
  requireMail2GmailReadAccess,
} from "./gmail-connection.js";

export async function getGmailOutboxThreadState(input: {
  ownerEmail: string;
  accountEmail: string;
  clientMutationId: string;
}) {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  const access = await requireMail2GmailReadAccess(ownerEmail, accountEmail);
  const { connection } = access;
  const [row] = await getDb()
    .select({
      connectionId: mailGmailOutbox.connectionId,
      operationType: mailGmailOutbox.operationType,
      status: mailGmailOutbox.status,
      createdAt: mailGmailOutbox.createdAt,
      payload: mailGmailOutbox.payload,
    })
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, ownerEmail),
        eq(mailGmailOutbox.accountEmail, accountEmail),
        eq(mailGmailOutbox.clientMutationId, input.clientMutationId),
      ),
    )
    .limit(1);
  if (
    !row ||
    row.connectionId !== connection.id ||
    !row.payload ||
    row.operationType === "send"
  ) {
    throw new GmailReadError(
      "The Gmail operation is unavailable.",
      "gmail_outbox_unavailable",
      404,
    );
  }
  const { autoArchiveGuard: _guard, ...payload } = row.payload;
  const operation = GmailOutboxOperationSchema.safeParse(payload);
  if (
    !operation.success ||
    operation.data.type === "send" ||
    operation.data.type !== row.operationType ||
    operation.data.threadIds.some((id) => !/^[A-Za-z0-9_-]+$/.test(id))
  ) {
    throw new GmailReadError(
      "The Gmail operation is unavailable.",
      "gmail_outbox_unavailable",
      404,
    );
  }
  const completedArchive =
    row.status === "completed" && row.operationType === "archive";
  const facts = [];
  // Request-path reads come from the synced local mailbox store, never Gmail.
  const db = getDb();
  const uniqueThreadIds = [...new Set(operation.data.threadIds)];
  const threadsById = new Map<string, { messageCount: number }>();
  const messagesByThreadId = new Map<
    string,
    Array<{ messageId: string; labelIds: string[] | null }>
  >();
  if (uniqueThreadIds.length > 0) {
    const [threadRows, messageRows] = await Promise.all([
      db
        .select({
          threadId: mailInboxThreads.threadId,
          messageCount: mailInboxThreads.messageCount,
        })
        .from(mailInboxThreads)
        .where(
          and(
            eq(mailInboxThreads.ownerEmail, ownerEmail),
            eq(mailInboxThreads.accountEmail, accountEmail),
            inArray(mailInboxThreads.threadId, uniqueThreadIds),
          ),
        ),
      db
        .select({
          threadId: mailThreadMessages.threadId,
          messageId: mailThreadMessages.messageId,
          labelIds: mailThreadMessages.labelIds,
        })
        .from(mailThreadMessages)
        .where(
          and(
            eq(mailThreadMessages.ownerEmail, ownerEmail),
            eq(mailThreadMessages.accountEmail, accountEmail),
            inArray(mailThreadMessages.threadId, uniqueThreadIds),
          ),
        )
        .orderBy(
          asc(mailThreadMessages.date),
          asc(mailThreadMessages.messageId),
        ),
    ]);
    for (const threadRow of threadRows) {
      threadsById.set(threadRow.threadId, {
        messageCount: threadRow.messageCount,
      });
    }
    for (const messageRow of messageRows) {
      const existing = messagesByThreadId.get(messageRow.threadId);
      if (existing) existing.push(messageRow);
      else messagesByThreadId.set(messageRow.threadId, [messageRow]);
    }
  }
  for (const threadId of operation.data.threadIds) {
    const thread = threadsById.get(threadId);
    if (!thread) {
      facts.push({
        threadId,
        exists: false,
        inInbox: false,
        discarded: false,
      });
      continue;
    }
    const rows = messagesByThreadId.get(threadId) ?? [];
    // Per-message labels are only trusted when the store holds every message.
    const complete =
      rows.length > 0 &&
      rows.length === thread.messageCount &&
      rows.every((row) => row.labelIds !== null);
    if (!complete) {
      facts.push({
        threadId,
        exists: true,
        inInbox: undefined,
        discarded: undefined,
      });
      continue;
    }
    const messageLabels = rows.map((row) => row.labelIds ?? []);
    const live = messageLabels.filter(
      (labels) =>
        !labels.some((label) => ["TRASH", "SPAM", "DRAFT"].includes(label)),
    );
    facts.push({
      threadId,
      exists: true,
      inInbox: live.some((labels) => labels.includes("INBOX")),
      discarded: live.length === 0,
      messageLabels,
      ...(completedArchive
        ? { messageIds: rows.map((row) => row.messageId) }
        : {}),
    });
  }
  const currentAccess = await requireMail2GmailReadAccess(
    ownerEmail,
    accountEmail,
  );
  if (
    currentAccess.connection.id !== connection.id ||
    currentAccess.grantId !== access.grantId
  )
    throw new GmailReadError(
      "The Gmail connection changed during verification.",
      "gmail_connection_unavailable",
      409,
    );
  const [currentRow] = await getDb()
    .select({ connectionId: mailGmailOutbox.connectionId })
    .from(mailGmailOutbox)
    .where(
      and(
        eq(mailGmailOutbox.ownerEmail, ownerEmail),
        eq(mailGmailOutbox.accountEmail, accountEmail),
        eq(mailGmailOutbox.clientMutationId, input.clientMutationId),
      ),
    )
    .limit(1);
  if (currentRow?.connectionId !== connection.id)
    throw new GmailReadError(
      "The Gmail operation is unavailable.",
      "gmail_outbox_unavailable",
      404,
    );
  return {
    accountEmail,
    clientMutationId: input.clientMutationId,
    connectionId: connection.id,
    ...(completedArchive ? { completedArchiveCreatedAt: row.createdAt } : {}),
    facts,
  };
}

export type MirrorThreadMessage = {
  id: string;
  date: number;
  labelIds: string[];
};

/**
 * The thread's messages as the synced mirror holds them, or null when the mirror cannot answer
 * for the whole thread (unknown thread, a message missing, or labels never stored). Null sends the
 * caller to Gmail; a partial list must never stand in for the thread.
 */
export async function readMirrorThreadMessages(input: {
  ownerEmail: string;
  accountEmail: string;
  threadId: string;
}): Promise<MirrorThreadMessage[] | null> {
  try {
    return await queryMirrorThreadMessages(input);
  } catch (error) {
    throw mirrorUnreadable(error);
  }
}

export async function readMirrorThreadMessagesBatch(input: {
  ownerEmail: string;
  accountEmail: string;
  threadIds: readonly string[];
}): Promise<Map<string, MirrorThreadMessage[] | null>> {
  const uniqueThreadIds = [...new Set(input.threadIds)];
  if (uniqueThreadIds.length === 0) return new Map();
  try {
    const db = getDb();
    const [threads, messageRows] = await Promise.all([
      db
        .select({
          threadId: mailInboxThreads.threadId,
          messageCount: mailInboxThreads.messageCount,
        })
        .from(mailInboxThreads)
        .where(
          and(
            eq(mailInboxThreads.ownerEmail, input.ownerEmail),
            eq(mailInboxThreads.accountEmail, input.accountEmail),
            inArray(mailInboxThreads.threadId, uniqueThreadIds),
          ),
        ),
      db
        .select({
          threadId: mailThreadMessages.threadId,
          messageId: mailThreadMessages.messageId,
          date: mailThreadMessages.date,
          labelIds: mailThreadMessages.labelIds,
        })
        .from(mailThreadMessages)
        .where(
          and(
            eq(mailThreadMessages.ownerEmail, input.ownerEmail),
            eq(mailThreadMessages.accountEmail, input.accountEmail),
            inArray(mailThreadMessages.threadId, uniqueThreadIds),
          ),
        )
        .orderBy(
          asc(mailThreadMessages.date),
          asc(mailThreadMessages.messageId),
        ),
    ]);
    const countByThread = new Map(
      threads.map((thread) => [thread.threadId, thread.messageCount]),
    );
    const rowsByThread = new Map<string, typeof messageRows>();
    for (const row of messageRows) {
      const list = rowsByThread.get(row.threadId) ?? [];
      list.push(row);
      rowsByThread.set(row.threadId, list);
    }
    const result = new Map<string, MirrorThreadMessage[] | null>();
    for (const threadId of uniqueThreadIds) {
      const expectedCount = countByThread.get(threadId);
      const rows = rowsByThread.get(threadId) ?? [];
      if (
        expectedCount === undefined ||
        rows.length === 0 ||
        rows.length !== expectedCount ||
        rows.some((row) => row.labelIds === null)
      ) {
        result.set(threadId, null);
      } else {
        result.set(
          threadId,
          rows.map((row) => ({
            id: row.messageId,
            date: row.date,
            labelIds: row.labelIds ?? [],
          })),
        );
      }
    }
    return result;
  } catch (error) {
    throw mirrorUnreadable(error);
  }
}

// A mirror that cannot be read is not a mirror that lacks the thread: the first fails the write,
// only the second sends the caller to Gmail.
function mirrorUnreadable(cause: unknown): GmailReadError {
  const error = new GmailReadError(
    "The synced mailbox could not be read.",
    "gmail_outbox_unavailable",
    503,
  );
  (error as { cause?: unknown }).cause = cause;
  return error;
}

async function queryMirrorThreadMessages(input: {
  ownerEmail: string;
  accountEmail: string;
  threadId: string;
}): Promise<MirrorThreadMessage[] | null> {
  const db = getDb();
  const [thread] = await db
    .select({ messageCount: mailInboxThreads.messageCount })
    .from(mailInboxThreads)
    .where(
      and(
        eq(mailInboxThreads.ownerEmail, input.ownerEmail),
        eq(mailInboxThreads.accountEmail, input.accountEmail),
        eq(mailInboxThreads.threadId, input.threadId),
      ),
    )
    .limit(1);
  if (!thread) return null;
  const rows = await db
    .select({
      messageId: mailThreadMessages.messageId,
      date: mailThreadMessages.date,
      labelIds: mailThreadMessages.labelIds,
    })
    .from(mailThreadMessages)
    .where(
      and(
        eq(mailThreadMessages.ownerEmail, input.ownerEmail),
        eq(mailThreadMessages.accountEmail, input.accountEmail),
        eq(mailThreadMessages.threadId, input.threadId),
      ),
    )
    .orderBy(asc(mailThreadMessages.date), asc(mailThreadMessages.messageId));
  if (
    rows.length === 0 ||
    rows.length !== thread.messageCount ||
    rows.some((row) => row.labelIds === null)
  )
    return null;
  return rows.map((row) => ({
    id: row.messageId,
    date: row.date,
    labelIds: row.labelIds ?? [],
  }));
}

/**
 * Applies a landed write's label delta to the mirror instead of re-reading the thread. `messageIds`
 * limits the delta to those messages; omitted, it covers every stored message of the thread. The
 * thread row's labels and unread flag follow the messages when the mirror holds them all.
 */
export async function applyMirrorLabelDelta(input: {
  ownerEmail: string;
  accountEmail: string;
  threadId: string;
  addLabelIds?: readonly string[];
  removeLabelIds?: readonly string[];
  messageIds?: readonly string[];
}): Promise<void> {
  const add = input.addLabelIds ?? [];
  const remove = new Set(input.removeLabelIds ?? []);
  const apply = (labels: readonly string[]) => [
    ...new Set([...labels.filter((label) => !remove.has(label)), ...add]),
  ];
  const now = Date.now();
  await getDb().transaction(async (db) => {
    const messageScope = and(
      eq(mailThreadMessages.ownerEmail, input.ownerEmail),
      eq(mailThreadMessages.accountEmail, input.accountEmail),
      eq(mailThreadMessages.threadId, input.threadId),
    );
    const messages = await db
      .select({
        messageId: mailThreadMessages.messageId,
        labelIds: mailThreadMessages.labelIds,
      })
      .from(mailThreadMessages)
      .where(messageScope);
    const targets = new Set(
      input.messageIds ?? messages.map((m) => m.messageId),
    );
    const updatesByLabels = new Map<
      string,
      { labelIds: string[]; messageIds: string[] }
    >();
    for (const message of messages) {
      if (!targets.has(message.messageId) || message.labelIds === null)
        continue;
      const nextLabels = apply(message.labelIds);
      const key = JSON.stringify(nextLabels);
      const group = updatesByLabels.get(key);
      if (group) group.messageIds.push(message.messageId);
      else
        updatesByLabels.set(key, {
          labelIds: nextLabels,
          messageIds: [message.messageId],
        });
    }
    await Promise.all(
      [...updatesByLabels.values()].map(({ labelIds, messageIds }) =>
        db
          .update(mailThreadMessages)
          .set({ labelIds, updatedAt: now })
          .where(
            and(
              messageScope,
              inArray(mailThreadMessages.messageId, messageIds),
            ),
          ),
      ),
    );
    const [thread] = await db
      .select({
        labelIds: mailInboxThreads.labelIds,
        messageCount: mailInboxThreads.messageCount,
      })
      .from(mailInboxThreads)
      .where(
        and(
          eq(mailInboxThreads.ownerEmail, input.ownerEmail),
          eq(mailInboxThreads.accountEmail, input.accountEmail),
          eq(mailInboxThreads.threadId, input.threadId),
        ),
      )
      .limit(1);
    if (!thread) return;
    const after = messages.map((message) =>
      message.labelIds === null || !targets.has(message.messageId)
        ? message.labelIds
        : apply(message.labelIds),
    );
    const complete =
      after.length === thread.messageCount && after.every((l) => l !== null);
    const unread = complete
      ? after.some((labels) => labels?.includes("UNREAD") === true)
      : input.messageIds === undefined &&
          (add.includes("UNREAD") || remove.has("UNREAD"))
        ? add.includes("UNREAD")
        : undefined;
    const starred = complete
      ? after.some((labels) => labels?.includes("STARRED") === true)
      : input.messageIds === undefined &&
          (add.includes("STARRED") || remove.has("STARRED"))
        ? add.includes("STARRED")
        : undefined;
    let nextLabels =
      unread === undefined
        ? apply(thread.labelIds)
        : apply(thread.labelIds).filter(
            (label) => label !== "UNREAD" || unread,
          );
    if (starred !== undefined) {
      nextLabels = nextLabels.filter((label) => label !== "STARRED");
      if (starred) nextLabels.push("STARRED");
    }
    const nextInInbox = complete
      ? after.some(
          (labels) =>
            labels?.includes("INBOX") === true &&
            !labels.includes("TRASH") &&
            !labels.includes("SPAM"),
        )
      : input.messageIds === undefined &&
          (add.includes("INBOX") ||
            remove.has("INBOX") ||
            add.includes("TRASH") ||
            add.includes("SPAM"))
        ? nextLabels.includes("INBOX") &&
          !nextLabels.includes("TRASH") &&
          !nextLabels.includes("SPAM")
        : undefined;
    await db
      .update(mailInboxThreads)
      .set({
        labelIds: nextLabels,
        ...(nextInInbox === undefined ? {} : { inInbox: nextInInbox }),
        ...(unread === undefined ? {} : { isUnread: unread }),
        ...(starred === undefined ? {} : { isStarred: starred }),
        updatedAt: now,
      })
      .where(
        and(
          eq(mailInboxThreads.ownerEmail, input.ownerEmail),
          eq(mailInboxThreads.accountEmail, input.accountEmail),
          eq(mailInboxThreads.threadId, input.threadId),
        ),
      );
  });
}
