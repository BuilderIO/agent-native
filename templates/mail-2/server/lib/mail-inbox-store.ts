import { recordChange } from "@agent-native/core/server";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  lt,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { z } from "zod";

import type {
  DefaultInboxSplitId,
  InboxPage,
  InboxSplit,
  InboxSplitId,
  InboxThreadItem,
  InboxThreadSender,
  InboxSyncMetadata,
} from "../../shared/inbox-threads.js";
import {
  distinctInboxSenders,
  INBOX_SPLITS,
  parseDraftRecipientList,
} from "../../shared/inbox-threads.js";
import { isSystemReminderSender } from "../../shared/mail-message-eligibility.js";
import { priorityStatus } from "../../shared/mail-priority.js";
import { getDb } from "../db/index.js";
import {
  mailInboxPushInvalidations,
  mailInboxThreads,
  mailThreadMessages,
} from "../db/schema.js";
import { GmailReadError } from "./gmail-connection.js";
import { decodeHtmlApostrophes } from "./inbox-text.js";
import {
  importantPartitionSql,
  otherPartitionSql,
} from "./mail-important-partition-sql.js";
import { displayNameWithoutNote } from "./sender-header.js";

const PAGE_SIZE = 50;

const CursorSchema = z
  .object({
    version: z.literal(1),
    ownerEmail: z.string().email(),
    accountEmail: z.string().email(),
    splitId: z.string(),
    latestDate: z.number().int().positive(),
    threadId: z.string().min(1).max(256),
  })
  .strict();

function invalidCursor(): GmailReadError {
  return new GmailReadError(
    "This inbox page is no longer valid. Reload the inbox to continue.",
    "gmail_invalid_cursor",
    400,
  );
}

function normalizedEmail(value: string): string {
  return value.trim().toLowerCase();
}

function encodeCursor(input: {
  ownerEmail: string;
  accountEmail: string;
  splitId: InboxSplitId;
  latestDate: number;
  threadId: string;
}): string {
  return Buffer.from(JSON.stringify({ version: 1, ...input })).toString(
    "base64url",
  );
}

function decodeCursor(
  value: string,
  scope: { ownerEmail: string; accountEmail: string; splitId: InboxSplitId },
) {
  try {
    const parsed = CursorSchema.safeParse(
      JSON.parse(Buffer.from(value, "base64url").toString("utf8")),
    );
    if (!parsed.success) throw invalidCursor();
    const cursor = parsed.data;
    if (
      normalizedEmail(cursor.ownerEmail) !== scope.ownerEmail ||
      normalizedEmail(cursor.accountEmail) !== scope.accountEmail ||
      cursor.splitId !== scope.splitId
    ) {
      throw invalidCursor();
    }
    return cursor;
  } catch (error) {
    if (error instanceof GmailReadError) throw error;
    throw invalidCursor();
  }
}

/**
 * The labels of custom splits whose threads leave Important and Other. A split
 * with `leaveThreadsInImportantOther` false claims its matching threads out of
 * both default partitions; the provider query and the mirror must agree on the
 * same exclusion, so this is the one predicate both paths read.
 */
function excludedLabelsPredicate(
  labels: readonly string[] | undefined,
): SQL | undefined {
  const excluded = (labels ?? []).filter((label) => label.length > 0);
  if (excluded.length === 0) return undefined;
  return and(
    ...excluded.map(
      (label) =>
        sql`NOT (${mailInboxThreads.labelIds} @> ${JSON.stringify([label])}::jsonb)`,
    ),
  );
}

function countForSplit(
  splitId: InboxSplitId,
  alias: string,
  unread = false,
  excludedLabels: readonly string[] = [],
): SQL.Aliased<number> {
  const splitFilter =
    splitId === "important"
      ? importantPartitionSql()
      : splitId === "other"
        ? otherPartitionSql()
        : sql`${mailInboxThreads.labelIds} @> ${JSON.stringify([splitId])}::jsonb`;
  const exclusion =
    splitId === "important" || splitId === "other"
      ? excludedLabelsPredicate(excludedLabels)
      : undefined;
  const predicate = unread
    ? and(splitFilter, eq(mailInboxThreads.isUnread, true), exclusion)!
    : and(splitFilter, exclusion)!;
  return sql<number>`count(*) FILTER (WHERE ${predicate})`
    .mapWith(Number)
    .as(alias);
}

function splitCounts(row: {
  importantTotal: number;
  importantUnread: number;
  otherTotal: number;
  otherUnread: number;
}): InboxSplit[] {
  const counts: Record<DefaultInboxSplitId, { total: number; unread: number }> =
    {
      important: { total: row.importantTotal, unread: row.importantUnread },
      other: { total: row.otherTotal, unread: row.otherUnread },
    };
  return INBOX_SPLITS.map((split) => ({ ...split, ...counts[split.id] }));
}

function latestDraftRecipients(
  messages: readonly { labelIds: string[] | null; to: string }[],
): {
  draftRecipient?: string;
  draftRecipientContacts?: InboxThreadSender[];
} {
  let latestDraftTo: string | undefined;
  for (const message of messages) {
    if (message.labelIds?.includes("DRAFT")) latestDraftTo = message.to;
  }

  if (!latestDraftTo) return {};
  const contacts = parseDraftRecipientList(
    decodeHtmlApostrophes(latestDraftTo),
  );
  if (!contacts.length) return {};
  return {
    draftRecipient: contacts.map((contact) => contact.email).join(", "),
    ...(contacts.some((contact) => Boolean(contact.name))
      ? { draftRecipientContacts: contacts }
      : {}),
  };
}

type CachedInboxItemRow = Pick<
  typeof mailInboxThreads.$inferSelect,
  | "threadId"
  | "fromName"
  | "fromEmail"
  | "toEmails"
  | "ccEmails"
  | "participantCount"
  | "messageCount"
  | "subject"
  | "latestDate"
  | "isUnread"
  | "isStarred"
  | "listIdsByMessage"
  | "rfc822MessageIdsByMessage"
  | "messageSizeEstimatesBytes"
  | "labelIds"
  | "priority"
  | "priorityScore"
  | "priorityReason"
  | "isImportant"
>;

function cachedSenderName(name: string, email: string): string {
  const decoded = decodeHtmlApostrophes(name);
  return decoded.includes("(")
    ? displayNameWithoutNote(decoded) || email || decoded
    : decoded;
}

function toInboxItem(
  row: CachedInboxItemRow,
  messageIdsByMessage: string[] | null,
  messageLabelIdsByMessage: Array<string[] | null> | null,
  messageDatesByMessage: Array<string | null> | null,
  draftRecipient?: string,
  senders?: InboxThreadSender[],
  draftRecipientContacts?: InboxThreadSender[],
  isReminderUnread?: boolean,
): InboxThreadItem {
  return {
    id: row.threadId,
    threadId: row.threadId,
    from: cachedSenderName(row.fromName, row.fromEmail),
    fromEmail: row.fromEmail,
    toEmails: row.toEmails,
    ccEmails: row.ccEmails,
    ...(draftRecipient ? { draftRecipient } : {}),
    ...(draftRecipientContacts ? { draftRecipientContacts } : {}),
    ...(senders ? { senders } : {}),
    participantCount: row.participantCount,
    messageCount: row.messageCount,
    subject: decodeHtmlApostrophes(row.subject),
    snippet: "",
    date: new Date(row.latestDate).toISOString(),
    isUnread: row.isUnread,
    ...(isReminderUnread ? { isReminderUnread: true } : {}),
    isStarred: row.isStarred,
    listIdsByMessage: row.listIdsByMessage,
    rfc822MessageIdsByMessage: row.rfc822MessageIdsByMessage,
    messageDatesByMessage,
    messageIdsByMessage,
    messageLabelIdsByMessage,
    messageSizeEstimatesBytes: row.messageSizeEstimatesBytes,
    labels: row.labelIds,
    ...(row.priorityReason ? { priorityReason: row.priorityReason } : {}),
    ...(priorityStatus(row.priorityReason) === "ok" && row.priority
      ? {
          priority: row.priority,
          sortingImportant: row.isImportant,
          ...(row.priorityScore === null
            ? {}
            : { priorityScore: row.priorityScore }),
        }
      : {}),
  };
}

export async function listCachedInboxPage(input: {
  ownerEmail: string;
  accountEmail: string;
  splitId: InboxSplitId;
  cursor?: string;
  sync: InboxSyncMetadata;
  /**
   * Labels of custom splits whose threads leave Important and Other. The default
   * partitions exclude them so the mirror's rows and counts match the provider
   * query's negated-split group.
   */
  excludedLabels?: readonly string[];
}): Promise<{
  items: InboxThreadItem[];
  splits: InboxSplit[];
  page: InboxPage;
}> {
  const ownerEmail = normalizedEmail(input.ownerEmail);
  const accountEmail = normalizedEmail(input.accountEmail);
  const scope = { ownerEmail, accountEmail, splitId: input.splitId };
  const cursor = input.cursor ? decodeCursor(input.cursor, scope) : undefined;
  const exclusion =
    input.splitId === "important" || input.splitId === "other"
      ? excludedLabelsPredicate(input.excludedLabels)
      : undefined;
  const conditions = [
    eq(mailInboxThreads.ownerEmail, ownerEmail),
    eq(mailInboxThreads.accountEmail, accountEmail),
    eq(mailInboxThreads.inInbox, true),
  ];
  if (input.splitId !== "inbox")
    conditions.push(
      input.splitId === "important"
        ? importantPartitionSql()
        : input.splitId === "other"
          ? otherPartitionSql()
          : sql`${mailInboxThreads.labelIds} @> ${JSON.stringify([input.splitId])}::jsonb`,
    );
  if (exclusion) conditions.push(exclusion);
  if (cursor) {
    conditions.push(
      or(
        lt(mailInboxThreads.latestDate, cursor.latestDate),
        and(
          eq(mailInboxThreads.latestDate, cursor.latestDate),
          lt(mailInboxThreads.threadId, cursor.threadId),
        ),
      )!,
    );
  }

  try {
    const db = getDb();
    const counts = db.$with("split_counts").as(
      db
        .select({
          importantTotal: countForSplit(
            "important",
            "importantTotal",
            false,
            input.excludedLabels,
          ),
          importantUnread: countForSplit(
            "important",
            "importantUnread",
            true,
            input.excludedLabels,
          ),
          otherTotal: countForSplit(
            "other",
            "otherTotal",
            false,
            input.excludedLabels,
          ),
          otherUnread: countForSplit(
            "other",
            "otherUnread",
            true,
            input.excludedLabels,
          ),
        })
        .from(mailInboxThreads)
        .where(
          and(
            eq(mailInboxThreads.ownerEmail, ownerEmail),
            eq(mailInboxThreads.accountEmail, accountEmail),
            eq(mailInboxThreads.inInbox, true),
          ),
        ),
    );
    const pageCte = db.$with("page_rows").as(
      db
        .select({
          ownerEmail: mailInboxThreads.ownerEmail,
          accountEmail: mailInboxThreads.accountEmail,
          threadId: mailInboxThreads.threadId,
          historyId: mailInboxThreads.historyId,
          splitId: mailInboxThreads.splitId,
          inInbox: mailInboxThreads.inInbox,
          isUnread: mailInboxThreads.isUnread,
          isStarred: mailInboxThreads.isStarred,
          isImportant: mailInboxThreads.isImportant,
          priority: mailInboxThreads.priority,
          priorityScore: mailInboxThreads.priorityScore,
          priorityReason: mailInboxThreads.priorityReason,
          isAutomated: mailInboxThreads.isAutomated,
          latestDate: mailInboxThreads.latestDate,
          latestMessageId: mailInboxThreads.latestMessageId,
          subject: mailInboxThreads.subject,
          snippet: mailInboxThreads.snippet,
          fromName: mailInboxThreads.fromName,
          fromEmail: mailInboxThreads.fromEmail,
          toEmails: mailInboxThreads.toEmails,
          ccEmails: mailInboxThreads.ccEmails,
          participantCount: mailInboxThreads.participantCount,
          messageCount: mailInboxThreads.messageCount,
          labelIds: mailInboxThreads.labelIds,
          listIdsByMessage: mailInboxThreads.listIdsByMessage,
          rfc822MessageIdsByMessage: mailInboxThreads.rfc822MessageIdsByMessage,
          messageSizeEstimatesBytes: mailInboxThreads.messageSizeEstimatesBytes,
          syncedAt: mailInboxThreads.syncedAt,
          updatedAt: mailInboxThreads.updatedAt,
        })
        .from(mailInboxThreads)
        .where(and(...conditions))
        .orderBy(
          desc(mailInboxThreads.latestDate),
          desc(mailInboxThreads.threadId),
        )
        .limit(PAGE_SIZE + 1),
    );
    const results = await db
      .with(counts, pageCte)
      .select({
        ownerEmail: pageCte.ownerEmail,
        accountEmail: pageCte.accountEmail,
        threadId: pageCte.threadId,
        historyId: pageCte.historyId,
        splitId: pageCte.splitId,
        inInbox: pageCte.inInbox,
        isUnread: pageCte.isUnread,
        isStarred: pageCte.isStarred,
        isImportant: pageCte.isImportant,
        priority: pageCte.priority,
        priorityScore: pageCte.priorityScore,
        priorityReason: pageCte.priorityReason,
        isAutomated: pageCte.isAutomated,
        latestDate: pageCte.latestDate,
        latestMessageId: pageCte.latestMessageId,
        subject: pageCte.subject,
        fromName: pageCte.fromName,
        fromEmail: pageCte.fromEmail,
        toEmails: pageCte.toEmails,
        ccEmails: pageCte.ccEmails,
        participantCount: pageCte.participantCount,
        messageCount: pageCte.messageCount,
        labelIds: pageCte.labelIds,
        listIdsByMessage: pageCte.listIdsByMessage,
        rfc822MessageIdsByMessage: pageCte.rfc822MessageIdsByMessage,
        messageSizeEstimatesBytes: pageCte.messageSizeEstimatesBytes,
        syncedAt: pageCte.syncedAt,
        updatedAt: pageCte.updatedAt,
        importantTotal: counts.importantTotal,
        importantUnread: counts.importantUnread,
        otherTotal: counts.otherTotal,
        otherUnread: counts.otherUnread,
      })
      .from(counts)
      .leftJoin(pageCte, sql`true`)
      .orderBy(desc(pageCte.latestDate), desc(pageCte.threadId))
      .limit(PAGE_SIZE + 1);
    const countRow = results[0];
    if (!countRow) throw new Error("Inbox split counts were not returned");
    const rows = results.filter((result) => result.threadId !== null);
    const hasCachedMore = rows.length > PAGE_SIZE;
    const pageRows = rows.slice(0, PAGE_SIZE);
    const pageThreadIds = pageRows
      .map((row) => row.threadId)
      .filter((threadId): threadId is string => threadId !== null);
    const messageRows = pageThreadIds.length
      ? await db
          .select({
            threadId: mailThreadMessages.threadId,
            messageId: mailThreadMessages.messageId,
            labelIds: mailThreadMessages.labelIds,
            date: mailThreadMessages.date,
            to: mailThreadMessages.to,
            fromName: mailThreadMessages.fromName,
            fromEmail: mailThreadMessages.fromEmail,
          })
          .from(mailThreadMessages)
          .where(
            and(
              eq(mailThreadMessages.ownerEmail, ownerEmail),
              eq(mailThreadMessages.accountEmail, accountEmail),
              inArray(mailThreadMessages.threadId, pageThreadIds),
            ),
          )
          .orderBy(
            asc(mailThreadMessages.threadId),
            asc(mailThreadMessages.date),
            asc(mailThreadMessages.messageId),
          )
      : [];
    const idsByThread = new Map<string, string[]>();
    const labelsByThread = new Map<string, Array<string[] | null>>();
    const datesByThread = new Map<string, Array<string | null>>();
    const messagesByThread = new Map<
      string,
      Array<{
        labelIds: string[] | null;
        date: number;
        to: string;
        fromName: string;
        fromEmail: string;
      }>
    >();
    for (const message of messageRows) {
      const ids = idsByThread.get(message.threadId) ?? [];
      ids.push(message.messageId);
      idsByThread.set(message.threadId, ids);

      const labels = labelsByThread.get(message.threadId) ?? [];
      labels.push(message.labelIds);
      labelsByThread.set(message.threadId, labels);

      const dates = datesByThread.get(message.threadId) ?? [];
      const messageDate = new Date(message.date);
      dates.push(
        Number.isFinite(messageDate.getTime())
          ? messageDate.toISOString()
          : null,
      );
      datesByThread.set(message.threadId, dates);

      const messages = messagesByThread.get(message.threadId) ?? [];
      messages.push({
        labelIds: message.labelIds,
        date: message.date,
        to: message.to,
        fromName: message.fromName,
        fromEmail: message.fromEmail,
      });
      messagesByThread.set(message.threadId, messages);
    }
    const hasMore = hasCachedMore || input.sync.hasMore === true;
    const last = pageRows[pageRows.length - 1];
    const nextCursor = hasMore
      ? encodeCursor({
          ownerEmail,
          accountEmail,
          splitId: input.splitId,
          latestDate: last?.latestDate ?? Number.MAX_SAFE_INTEGER,
          threadId: last?.threadId ?? "!",
        })
      : null;
    return {
      // A non-null threadId means the LEFT JOIN returned the selected inbox row.
      items: pageRows.map((row) => {
        const messageIds = idsByThread.get(row.threadId ?? "");
        const messageLabels = labelsByThread.get(row.threadId ?? "");
        const messageDates = datesByThread.get(row.threadId ?? "");
        const threadMessages = messagesByThread.get(row.threadId ?? "");
        const { draftRecipient, draftRecipientContacts } =
          threadMessages?.length === row.messageCount &&
          threadMessages.every((message) => message.labelIds !== null)
            ? latestDraftRecipients(threadMessages)
            : {};
        let senders: InboxThreadSender[] | undefined;
        let isReminderUnread = false;
        if (threadMessages?.length === row.messageCount) {
          const allDrafts =
            threadMessages.length > 0 &&
            threadMessages.every((message) =>
              message.labelIds?.includes("DRAFT"),
            );
          const eligibleMessages = threadMessages.filter((message) => {
            const isDraft = Boolean(message.labelIds?.includes("DRAFT"));
            return (
              !isSystemReminderSender(message.fromEmail) &&
              (allDrafts || !isDraft)
            );
          });
          const senderMessages =
            eligibleMessages.length > 0 ? eligibleMessages : threadMessages;
          senders = distinctInboxSenders(
            senderMessages.map((message) => ({
              from: cachedSenderName(message.fromName, message.fromEmail),
              fromEmail: message.fromEmail,
            })),
          );
          const latestReminder = [...threadMessages]
            .reverse()
            .find(
              (message) =>
                !message.labelIds?.includes("DRAFT") &&
                isSystemReminderSender(message.fromEmail),
            );
          isReminderUnread = Boolean(
            latestReminder &&
            latestReminder.date === row.latestDate &&
            latestReminder.labelIds?.includes("UNREAD"),
          );
        }
        return toInboxItem(
          row as unknown as CachedInboxItemRow,
          messageIds?.length === row.messageCount ? messageIds : null,
          messageLabels?.length === row.messageCount ? messageLabels : null,
          messageDates?.length === row.messageCount ? messageDates : null,
          draftRecipient,
          senders,
          draftRecipientContacts,
          isReminderUnread,
        );
      }),
      splits: splitCounts(countRow),
      page: { nextCursor, hasMore },
    };
  } catch (error) {
    if (error instanceof GmailReadError) throw error;
    throw new GmailReadError(
      "The local Gmail cache is temporarily unavailable. Try again shortly.",
      "gmail_cache_unavailable",
      503,
    );
  }
}

/**
 * Record that Gmail pushed a change for an account. The generation counter
 * lets open clients see a fresh invalidation without re-reading the whole
 * account row. Publish its owner-scoped notification after the write succeeds.
 */
export async function recordInboxPushInvalidation(
  ownerEmail: string,
  accountEmail: string,
): Promise<void> {
  const owner = normalizedEmail(ownerEmail);
  const account = normalizedEmail(accountEmail);
  const id = `${owner}::${account}`;
  await getDb()
    .insert(mailInboxPushInvalidations)
    .values({
      id,
      ownerEmail: owner,
      accountEmail: account,
      generation: 1,
    })
    .onConflictDoUpdate({
      target: mailInboxPushInvalidations.id,
      set: {
        generation: sql`${mailInboxPushInvalidations.generation} + 1`,
      },
    });
  recordChange({
    source: "mail-inbox-push",
    type: "change",
    key: account,
    owner,
    accountEmail: account,
  });
}

/** Read the total invalidation generations for an account. */
export async function readInboxPushGeneration(
  ownerEmail: string,
  accountEmail: string,
): Promise<number> {
  const rows = await getDb()
    .select({ generation: mailInboxPushInvalidations.generation })
    .from(mailInboxPushInvalidations)
    .where(
      and(
        eq(mailInboxPushInvalidations.ownerEmail, ownerEmail.toLowerCase()),
        eq(mailInboxPushInvalidations.accountEmail, accountEmail.toLowerCase()),
      ),
    );
  return rows.reduce((total, row) => total + row.generation, 0);
}
