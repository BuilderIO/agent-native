import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";

import type {
  MailAutoLabelConfig,
  MailAutoLabelEntry,
} from "../../shared/mail-auto-label-settings.js";
import { parseMailIdentityAliases } from "../../shared/mail-identity.js";
import type {
  MailAutoLabelMapping,
  MailCalendarMetadata,
  MailHistoryPage,
  MailLabelReference,
  MailMessageMetadata,
  MailPendingHistoryThread,
  MailSplitConfiguration,
  MailSplitDefinition,
  MailSyncPage,
  MailSyncProfile,
  MailSyncThread,
} from "../../shared/mail-local-types.js";
import { priorityStatus } from "../../shared/mail-priority.js";
import { getDb } from "../db/index.js";
import {
  mailInboxThreads,
  mailSyncAccounts,
  mailThreadMessages,
} from "../db/schema.js";
import { requireMail2GmailReadConnection } from "./gmail-connection.js";
import { readCachedGmailSendAs } from "./gmail-durable-read-cache.js";
import {
  discoverAutoLabelMappings,
  findDefaultReminderUnreadLabel,
  readCachedGmailLabels,
} from "./gmail-labels.js";
import { readMailAutoLabelSettings } from "./mail-auto-label-settings.js";
import { readStoredCalendarMetadataBatch } from "./mail-calendar-metadata.js";
import {
  importantPartitionSql,
  otherPartitionSql,
} from "./mail-important-partition-sql.js";
import { projectMailSplitLabelMetadata } from "./mail-split-label-metadata.js";
import { readMailSplitSettings } from "./mail-split-settings.js";

type CachedGmailLabel = {
  id: string;
  name: string;
  type?: "system" | "user" | undefined;
  color?:
    | {
        backgroundColor?: string | undefined;
        textColor?: string | undefined;
      }
    | undefined;
};

type StoredCalendarEntry = {
  historyId: string;
  messages: Array<{
    messageId: string;
    isAutoreply: boolean;
    hidden: boolean;
    triggeredReminder: boolean;
    attachments: Array<{
      filename: string;
      mimeType: string;
      inline: boolean | null;
      calendarMethod: string | null;
    }>;
  }>;
};

function mergeAutoLabelEntries(
  configured: readonly MailAutoLabelEntry[],
  discovered: ReadonlyArray<{
    id: string;
    name: string;
    providerId: string | null;
  }>,
): MailAutoLabelEntry[] {
  const seenIds = new Set<string>();
  const merged: MailAutoLabelEntry[] = [];
  for (const entry of configured) {
    if (entry.id) seenIds.add(entry.id);
    merged.push(entry);
  }
  for (const entry of discovered) {
    if (!entry.id || seenIds.has(entry.id)) continue;
    seenIds.add(entry.id);
    merged.push(entry);
  }
  return merged;
}

async function readCachedLabelsIfAvailable(
  connectionId: string | null,
  accountEmail: string,
): Promise<CachedGmailLabel[] | null> {
  if (!connectionId) return null;
  return readCachedGmailLabels({ connectionId, accountEmail });
}

function resolveEffectiveAutoLabels(
  configured: readonly MailAutoLabelEntry[],
  cachedLabels: readonly CachedGmailLabel[] | null,
): MailAutoLabelEntry[] {
  if (!cachedLabels?.length) return [...configured];
  return mergeAutoLabelEntries(
    configured,
    discoverAutoLabelMappings(cachedLabels, configured),
  );
}

function toAutoLabelMappings(
  entries: readonly MailAutoLabelEntry[],
): MailAutoLabelMapping[] {
  return entries.flatMap((label) =>
    label.id ? [{ id: label.id, providerId: label.providerId }] : [],
  );
}

async function readStoredCalendarBatch(input: {
  ownerEmail: string;
  accountEmail: string;
  threadIds: readonly string[];
}): Promise<Map<string, StoredCalendarEntry>> {
  if (input.threadIds.length === 0) return new Map();
  return readStoredCalendarMetadataBatch(input);
}

function attachStoredCalendarToMessages(
  messages: MailMessageMetadata[],
  threadHistoryId: string | null,
  stored: StoredCalendarEntry | undefined,
): MailMessageMetadata[] {
  if (!stored || !threadHistoryId || stored.historyId !== threadHistoryId) {
    return messages;
  }
  const byMessageId = new Map<
    string,
    MailCalendarMetadata["messages"][number] & {
      hidden: boolean;
      triggeredReminder: boolean;
    }
  >(stored.messages.map((entry) => [entry.messageId, entry]));
  return messages.map((message) => {
    const calendar = byMessageId.get(message.id);
    if (!calendar) return message;
    return {
      ...message,
      calendar,
      splitEvidence: {
        ...message.splitEvidence,
        hidden: calendar.hidden,
        triggeredReminder: calendar.triggeredReminder,
      },
    };
  });
}

/**
 * Serves `syncMailCache` from the store while Gmail itself is refusing reads
 * (the account's read backoff after a 429/5xx). These readers never call the
 * provider, so a cold browser still opens on the rows `mail2_inbox_threads`
 * already holds, marked stale, instead of an empty pane.
 *
 * Known, deliberate limits while paused:
 * - previews stay empty (`snippet` is a privacy scrub, not stored);
 * - thread bodies are not served (they are not in the durable cache);
 * - Reminder and snooze memberships are read from the outbox by the caller.
 */

const PAUSED_PAGE_SIZE = 25;
const MAX_PAUSED_PAGE_SIZE = 100;
const MAX_PAUSED_CURSOR_LENGTH = 512;

/**
 * Label shape the pause fallback can produce. `MailLabelReference` carries the
 * fields the local store needs; `color` and `identity` are optional provider
 * extras a cached chip may still render when the split settings name them.
 */
export type PausedLabelReference = MailLabelReference;

const SYSTEM_LABELS: readonly PausedLabelReference[] = [
  { id: "INBOX", name: "Inbox", type: "system" },
  { id: "SENT", name: "Sent", type: "system" },
  { id: "DRAFT", name: "Drafts", type: "system" },
  { id: "TRASH", name: "Trash", type: "system" },
  { id: "SPAM", name: "Spam", type: "system" },
  { id: "STARRED", name: "Starred", type: "system" },
  { id: "UNREAD", name: "Unread", type: "system" },
  { id: "IMPORTANT", name: "Important", type: "system" },
  { id: "CATEGORY_PERSONAL", name: "Personal", type: "system" },
  { id: "CATEGORY_SOCIAL", name: "Social", type: "system" },
  { id: "CATEGORY_PROMOTIONS", name: "Promotions", type: "system" },
  { id: "CATEGORY_UPDATES", name: "Updates", type: "system" },
  { id: "CATEGORY_FORUMS", name: "Forums", type: "system" },
];

function normalizedEmail(value: string): string {
  return value.trim().toLowerCase();
}

type SyncAccountRow = {
  connectionId: string | null;
  historyId: string | null;
  status: string;
  coverage: "recent" | "complete" | null;
  lastSyncedAt: number | null;
  initialPageToken: string | null;
  historyPageToken: string | null;
  pendingHistoryId: string | null;
  pendingThreadIds: string[];
};

export function isMirrorComplete(
  row: Pick<
    SyncAccountRow,
    | "coverage"
    | "initialPageToken"
    | "historyPageToken"
    | "pendingHistoryId"
    | "pendingThreadIds"
  >,
): boolean {
  return (
    row.coverage === "complete" &&
    !row.initialPageToken &&
    !row.historyPageToken &&
    !row.pendingHistoryId &&
    row.pendingThreadIds.length === 0
  );
}

export async function readSyncAccountRow(
  ownerEmail: string,
  accountEmail: string,
): Promise<SyncAccountRow | undefined> {
  const [row] = await getDb()
    .select({
      connectionId: mailSyncAccounts.connectionId,
      historyId: mailSyncAccounts.historyId,
      status: mailSyncAccounts.status,
      coverage: mailSyncAccounts.coverage,
      lastSyncedAt: mailSyncAccounts.lastSyncedAt,
      initialPageToken: mailSyncAccounts.initialPageToken,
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
  return row;
}

/**
 * The mailbox row once a sync has completed. A registered mailbox the worker
 * has not synced yet has a row but no `lastSyncedAt`; it is absent here, so
 * readers answer "syncing" rather than an empty mailbox.
 */
export async function readSyncedAccountRow(
  ownerEmail: string,
  accountEmail: string,
): Promise<SyncAccountRow | undefined> {
  const row = await readSyncAccountRow(ownerEmail, accountEmail);
  return row && row.lastSyncedAt !== null ? row : undefined;
}

export function encodePausedCursor(value: {
  listId: string;
  latestDate: number;
  threadId: string;
}): string {
  const encoded = Buffer.from(
    JSON.stringify({ v: 1, ...value }),
    "utf8",
  ).toString("base64url");
  if (encoded.length > MAX_PAUSED_CURSOR_LENGTH) {
    throw new Error("The paused Mail cursor is too long.");
  }
  return encoded;
}

/** True when `token` is a cursor a paused page handed out for this list. */
export function isPausedPageCursor(token: string, listId: string): boolean {
  return decodePausedCursor(token, listId) !== null;
}

export function decodePausedCursor(
  cursor: string,
  listId: string,
): { latestDate: number; threadId: string } | null {
  try {
    const parsed = JSON.parse(
      Buffer.from(cursor, "base64url").toString("utf8"),
    ) as {
      v?: unknown;
      listId?: unknown;
      latestDate?: unknown;
      threadId?: unknown;
    };
    if (
      parsed.v !== 1 ||
      parsed.listId !== listId ||
      typeof parsed.latestDate !== "number" ||
      !Number.isFinite(parsed.latestDate) ||
      typeof parsed.threadId !== "string" ||
      !parsed.threadId
    )
      return null;
    return { latestDate: parsed.latestDate, threadId: parsed.threadId };
  } catch {
    return null;
  }
}

/**
 * The split membership the cached row already carries. The client routes the
 * returned page through its own `routeThreadToLists`, so a custom split page
 * only needs to be a slice of the inbox: the local store decides membership
 * from the split query and the label metadata.
 */
function pausedListCondition(listId: string) {
  const inInbox = eq(mailInboxThreads.inInbox, true);
  if (listId === "inbox") return inInbox;
  if (listId === "important")
    return sql`${inInbox} AND ${importantPartitionSql()}`;
  if (listId === "other") return sql`${inInbox} AND ${otherPartitionSql()}`;
  const notTrashOrSpam = sql`NOT (${mailInboxThreads.labelIds} @> '["TRASH"]'::jsonb OR ${mailInboxThreads.labelIds} @> '["SPAM"]'::jsonb)`;
  if (listId === "folder:all") return notTrashOrSpam;
  if (listId === "folder:starred")
    return sql`${eq(mailInboxThreads.isStarred, true)} AND ${notTrashOrSpam}`;
  if (listId === "folder:sent")
    return sql`${mailInboxThreads.labelIds} @> '["SENT"]'::jsonb AND ${notTrashOrSpam}`;
  if (listId === "folder:trash")
    return and(
      eq(mailInboxThreads.inInbox, false),
      sql`${mailInboxThreads.labelIds} @> '["TRASH"]'::jsonb`,
    )!;
  if (listId === "folder:spam")
    return and(
      eq(mailInboxThreads.inInbox, false),
      sql`${mailInboxThreads.labelIds} @> '["SPAM"]'::jsonb`,
    )!;
  if (listId === "folder:drafts")
    return sql`${mailInboxThreads.labelIds} @> '["DRAFT"]'::jsonb AND NOT (${mailInboxThreads.labelIds} @> '["TRASH"]'::jsonb OR ${mailInboxThreads.labelIds} @> '["SPAM"]'::jsonb)`;
  if (listId === "folder:done")
    return and(
      eq(mailInboxThreads.inInbox, false),
      sql`NOT (${mailInboxThreads.labelIds} @> '["TRASH"]'::jsonb OR ${mailInboxThreads.labelIds} @> '["SPAM"]'::jsonb OR ${mailInboxThreads.labelIds} @> '["DRAFT"]'::jsonb)`,
    )!;
  // Any configured split (or an unknown label split) pages the inbox slice and
  // lets the local store's own routing decide membership.
  return inInbox;
}

function extractEmails(value: string): string[] {
  const matches = value.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi) ?? [];
  return [...new Set(matches.map((email) => email.toLowerCase()))];
}

function parseRecipientContacts(
  toHeader: string,
  toEmails: readonly string[],
): Array<{ name: string; email: string }> {
  const namesByEmail = new Map<string, string>();
  for (const part of toHeader.split(",")) {
    const match = /^(.*?)<([\w.+-]+@[\w.-]+\.[a-z]{2,})>/i.exec(part.trim());
    const matchedEmail = match?.[2];
    if (!matchedEmail) continue;
    const email = matchedEmail.toLowerCase();
    const rawName = match[1]?.trim() ?? "";
    const name = rawName.replace(/^"(.*)"$/, "$1").trim();
    if (!namesByEmail.has(email)) namesByEmail.set(email, name);
  }
  return toEmails.map((email) => ({
    name: namesByEmail.get(email) ?? "",
    email,
  }));
}

function messageMetadataFromRow(row: {
  messageId: string;
  threadId: string;
  fromName: string;
  fromEmail: string;
  to: string;
  date: number;
  labelIds: string[] | null;
}): MailMessageMetadata {
  const toEmails = extractEmails(row.to);
  return {
    id: row.messageId,
    threadId: row.threadId,
    from: row.fromName,
    fromEmail: row.fromEmail,
    rawFrom: row.fromName
      ? `${row.fromName} <${row.fromEmail}>`
      : row.fromEmail,
    senderResolutionVersion: 1,
    reminderMetadataVersion: 1,
    splitEvidence: {
      hidden: false,
      triggeredReminder: /^reminder@/i.test(row.fromEmail),
    },
    toEmails,
    ccEmails: [],
    bccEmails: [],
    recipientContacts: parseRecipientContacts(row.to, toEmails),
    date: new Date(row.date).toISOString(),
    labelIds: row.labelIds ?? [],
  };
}

/**
 * Label references without a provider read. The provider's own label list needs
 * a Gmail call, so the pause fallback reconstructs what the split settings
 * already name: system labels, plus each split's configured label ids under the
 * split's name. Chips for labels outside those keep their raw id until the pause
 * clears and the provider list is read again.
 */
export function pausedLabelReferences(settings: {
  splits: readonly MailSplitDefinition[];
}): PausedLabelReference[] {
  const labels = new Map<string, MailLabelReference>();
  for (const label of SYSTEM_LABELS) labels.set(label.id, label);
  for (const split of settings.splits) {
    for (const labelId of split.labelIds ?? []) {
      if (!labelId || labels.has(labelId)) continue;
      labels.set(labelId, {
        id: labelId,
        name: split.name,
        type: "user",
      });
    }
  }
  return [...labels.values()];
}

export async function readPausedProfile(
  ownerEmail: string,
  accountEmail: string,
): Promise<MailSyncProfile | null> {
  const row = await readSyncedAccountRow(
    normalizedEmail(ownerEmail),
    normalizedEmail(accountEmail),
  );
  if (!row) return null;
  const connection = await requireMail2GmailReadConnection(
    ownerEmail,
    accountEmail,
  );
  const account = normalizedEmail(connection.accountId ?? accountEmail);
  const connectionId = row.connectionId ?? connection.id;
  const cachedAliases =
    (await readCachedGmailSendAs({ connectionId, accountEmail: account })) ??
    (connectionId !== connection.id
      ? await readCachedGmailSendAs({
          connectionId: connection.id,
          accountEmail: account,
        })
      : null);
  const verifiedAliases = cachedAliases
    ? parseMailIdentityAliases(cachedAliases, account)
    : null;
  return {
    kind: "profile",
    aliases: verifiedAliases
      ? [...verifiedAliases]
      : [
          {
            email: account,
            isPrimary: true,
            isDefault: true,
            treatAsAlias: true,
            active: true,
            verificationStatus: "accepted",
          },
        ],
    accountEmail: account,
    connectionId,
    historyId: row.historyId ?? "",
  };
}

/**
 * A page answered from the SQL mirror because Gmail is paused or backing off.
 * The marker is what tells a caller this is cached mail, not a live read that
 * happened to find nothing new; the profile carries the same flag.
 */
export type MailSyncPausedPage = MailSyncPage & { backgroundPaused: true };

export function markPausedPage(
  page: MailSyncPage,
  pauseCause: "provider" | "deployment" = "provider",
): MailSyncPausedPage {
  return { ...page, backgroundPaused: true, pauseCause };
}

export async function readPausedPage(input: {
  ownerEmail: string;
  accountEmail: string;
  listId: string;
  pageToken?: string;
  pageSize?: number;
  /**
   * Already-resolved inputs for a caller that walks several pages in one
   * request; both are local reads (grant and settings rows), not Gmail calls.
   */
  connectionId?: string;
  settings?: { revision: number };
}): Promise<MailSyncPage | null> {
  const ownerEmail = normalizedEmail(input.ownerEmail);
  const accountEmail = normalizedEmail(input.accountEmail);
  const row = await readSyncedAccountRow(ownerEmail, accountEmail);
  if (!row) return null;
  // A caller that passes `connectionId` has already authorized the read.
  const authorizedConnectionId =
    input.connectionId ??
    (
      await requireMail2GmailReadConnection(
        input.ownerEmail,
        input.accountEmail,
      )
    ).id;
  const connectionId = row.connectionId ?? authorizedConnectionId;
  const [legacy] = await getDb()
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
    .limit(1);
  const mirrorComplete = isMirrorComplete(row) && !legacy;
  const [settings, autoLabelSettings, cachedLabels] = await Promise.all([
    input.settings
      ? Promise.resolve(input.settings)
      : readMailSplitSettings(input.ownerEmail, input.accountEmail),
    readMailAutoLabelSettings(input.ownerEmail, input.accountEmail),
    readCachedLabelsIfAvailable(connectionId, accountEmail),
  ]);
  const pageAutoLabels = toAutoLabelMappings(
    resolveEffectiveAutoLabels(autoLabelSettings.labels, cachedLabels),
  );
  const listId = input.listId;
  if (listId === "folder:reminders" || listId === "folder:snoozed") {
    return {
      kind: "page",
      accountEmail,
      connectionId,
      listId,
      settingsRevision: settings.revision,
      autoLabels: pageAutoLabels,
      mirrorComplete,
      threads: [],
      deletedThreadIds: [],
      nextPageToken: null,
      resultSizeEstimate: 0,
    };
  }
  const cursor = input.pageToken
    ? decodePausedCursor(input.pageToken, listId)
    : null;
  if (input.pageToken && !cursor) {
    throw new Error("The paused Mail page cursor is invalid.");
  }
  const conditions = [
    eq(mailInboxThreads.ownerEmail, ownerEmail),
    eq(mailInboxThreads.accountEmail, accountEmail),
    pausedListCondition(listId),
  ];
  if (cursor) {
    conditions.push(
      sql`(${mailInboxThreads.latestDate} < ${cursor.latestDate} OR (${mailInboxThreads.latestDate} = ${cursor.latestDate} AND ${mailInboxThreads.threadId} < ${cursor.threadId}))`,
    );
  }
  const pageSize =
    input.pageSize !== undefined && Number.isFinite(input.pageSize)
      ? Math.max(1, Math.min(MAX_PAUSED_PAGE_SIZE, Math.trunc(input.pageSize)))
      : PAUSED_PAGE_SIZE;
  const rows = await getDb()
    .select({
      threadId: mailInboxThreads.threadId,
      classification: mailInboxThreads.classification,
      historyId: mailInboxThreads.historyId,
      labelIds: mailInboxThreads.labelIds,
      inInbox: mailInboxThreads.inInbox,
      isUnread: mailInboxThreads.isUnread,
      isStarred: mailInboxThreads.isStarred,
      latestDate: mailInboxThreads.latestDate,
      subject: mailInboxThreads.subject,
      fromName: mailInboxThreads.fromName,
      fromEmail: mailInboxThreads.fromEmail,
      toEmails: mailInboxThreads.toEmails,
      ccEmails: mailInboxThreads.ccEmails,
      participantCount: mailInboxThreads.participantCount,
      messageCount: mailInboxThreads.messageCount,
      listIdsByMessage: mailInboxThreads.listIdsByMessage,
      rfc822MessageIdsByMessage: mailInboxThreads.rfc822MessageIdsByMessage,
      messageSizeEstimatesBytes: mailInboxThreads.messageSizeEstimatesBytes,
      sortingImportant: mailInboxThreads.isImportant,
      priorityReason: mailInboxThreads.priorityReason,
      priority: mailInboxThreads.priority,
      priorityScore: mailInboxThreads.priorityScore,
    })
    .from(mailInboxThreads)
    .where(and(...conditions))
    .orderBy(
      sql`${mailInboxThreads.latestDate} DESC`,
      sql`${mailInboxThreads.threadId} DESC`,
    )
    .limit(pageSize + 1);
  const hasMore = rows.length > pageSize;
  const pageRows = rows.slice(0, pageSize);
  const threadIds = pageRows.map((row) => row.threadId);
  const [messageRows, calendarByThread] = threadIds.length
    ? await Promise.all([
        getDb()
          .select({
            threadId: mailThreadMessages.threadId,
            messageId: mailThreadMessages.messageId,
            fromName: mailThreadMessages.fromName,
            fromEmail: mailThreadMessages.fromEmail,
            to: mailThreadMessages.to,
            date: mailThreadMessages.date,
            labelIds: mailThreadMessages.labelIds,
          })
          .from(mailThreadMessages)
          .where(
            and(
              eq(mailThreadMessages.ownerEmail, ownerEmail),
              eq(mailThreadMessages.accountEmail, accountEmail),
              inArray(mailThreadMessages.threadId, threadIds),
            ),
          )
          .orderBy(
            sql`${mailThreadMessages.threadId} ASC`,
            sql`${mailThreadMessages.date} ASC`,
            sql`${mailThreadMessages.messageId} ASC`,
          ),
        readStoredCalendarBatch({ ownerEmail, accountEmail, threadIds }),
      ])
    : [[], new Map<string, StoredCalendarEntry>()];
  const messagesByThread = new Map<string, MailMessageMetadata[]>();
  for (const message of messageRows) {
    const list = messagesByThread.get(message.threadId) ?? [];
    list.push(messageMetadataFromRow(message));
    messagesByThread.set(message.threadId, list);
  }
  const threads: MailSyncThread[] = pageRows.map((threadRow) => ({
    classification: threadRow.classification,
    item: {
      id: threadRow.threadId,
      threadId: threadRow.threadId,
      from: threadRow.fromName,
      fromEmail: threadRow.fromEmail,
      toEmails: threadRow.toEmails,
      ccEmails: threadRow.ccEmails,
      participantCount: threadRow.participantCount,
      messageCount: threadRow.messageCount,
      subject: threadRow.subject,
      snippet: "",
      date: new Date(threadRow.latestDate).toISOString(),
      isUnread: threadRow.isUnread,
      isStarred: threadRow.isStarred,
      listIdsByMessage: threadRow.listIdsByMessage,
      rfc822MessageIdsByMessage: threadRow.rfc822MessageIdsByMessage,
      messageSizeEstimatesBytes: threadRow.messageSizeEstimatesBytes,
      labels: threadRow.labelIds,
      ...(threadRow.priorityReason
        ? { priorityReason: threadRow.priorityReason }
        : {}),
      ...(priorityStatus(threadRow.priorityReason) === "ok" &&
      threadRow.priority
        ? {
            priority: threadRow.priority,
            sortingImportant: threadRow.sortingImportant,
            ...(threadRow.priorityScore !== null
              ? { priorityScore: threadRow.priorityScore }
              : {}),
          }
        : {}),
    },
    messages: attachStoredCalendarToMessages(
      messagesByThread.get(threadRow.threadId) ?? [],
      threadRow.historyId,
      calendarByThread.get(threadRow.threadId),
    ),
    historyId: threadRow.historyId,
  }));
  const last = pageRows[pageRows.length - 1];
  return {
    kind: "page",
    accountEmail,
    connectionId,
    listId,
    settingsRevision: settings.revision,
    autoLabels: pageAutoLabels,
    mirrorComplete,
    threads,
    deletedThreadIds: [],
    nextPageToken:
      hasMore && last
        ? encodePausedCursor({
            listId,
            latestDate: last.latestDate,
            threadId: last.threadId,
          })
        : null,
    resultSizeEstimate: pageRows.length,
  };
}

export async function readPausedThreadsBatch(input: {
  ownerEmail: string;
  accountEmail: string;
  threadIds: string[];
  accountVerified?: boolean;
}): Promise<MailSyncThread[]> {
  const uniqueIds = Array.from(new Set(input.threadIds));
  if (uniqueIds.length === 0) return [];
  const ownerEmail = normalizedEmail(input.ownerEmail);
  const accountEmail = normalizedEmail(input.accountEmail);
  if (!input.accountVerified) {
    const row = await readSyncedAccountRow(ownerEmail, accountEmail);
    if (!row) return [];
  }
  const [threadRows, messageRows, calendarByThread] = await Promise.all([
    getDb()
      .select({
        threadId: mailInboxThreads.threadId,
        classification: mailInboxThreads.classification,
        historyId: mailInboxThreads.historyId,
        labelIds: mailInboxThreads.labelIds,
        isUnread: mailInboxThreads.isUnread,
        isStarred: mailInboxThreads.isStarred,
        sortingImportant: mailInboxThreads.isImportant,
        priorityReason: mailInboxThreads.priorityReason,
        priority: mailInboxThreads.priority,
        priorityScore: mailInboxThreads.priorityScore,
        latestDate: mailInboxThreads.latestDate,
        subject: mailInboxThreads.subject,
        fromName: mailInboxThreads.fromName,
        fromEmail: mailInboxThreads.fromEmail,
        toEmails: mailInboxThreads.toEmails,
        ccEmails: mailInboxThreads.ccEmails,
        participantCount: mailInboxThreads.participantCount,
        messageCount: mailInboxThreads.messageCount,
        listIdsByMessage: mailInboxThreads.listIdsByMessage,
        rfc822MessageIdsByMessage: mailInboxThreads.rfc822MessageIdsByMessage,
        messageSizeEstimatesBytes: mailInboxThreads.messageSizeEstimatesBytes,
      })
      .from(mailInboxThreads)
      .where(
        and(
          eq(mailInboxThreads.ownerEmail, ownerEmail),
          eq(mailInboxThreads.accountEmail, accountEmail),
          inArray(mailInboxThreads.threadId, uniqueIds),
        ),
      ),
    getDb()
      .select({
        threadId: mailThreadMessages.threadId,
        messageId: mailThreadMessages.messageId,
        fromName: mailThreadMessages.fromName,
        fromEmail: mailThreadMessages.fromEmail,
        to: mailThreadMessages.to,
        date: mailThreadMessages.date,
        labelIds: mailThreadMessages.labelIds,
      })
      .from(mailThreadMessages)
      .where(
        and(
          eq(mailThreadMessages.ownerEmail, ownerEmail),
          eq(mailThreadMessages.accountEmail, accountEmail),
          inArray(mailThreadMessages.threadId, uniqueIds),
        ),
      )
      .orderBy(
        sql`${mailThreadMessages.date} ASC`,
        sql`${mailThreadMessages.messageId} ASC`,
      ),
    readStoredCalendarBatch({
      ownerEmail,
      accountEmail,
      threadIds: uniqueIds,
    }),
  ]);
  const messagesByThread = new Map<string, MailMessageMetadata[]>();
  for (const message of messageRows) {
    const list = messagesByThread.get(message.threadId) ?? [];
    list.push(messageMetadataFromRow(message));
    messagesByThread.set(message.threadId, list);
  }
  const threadById = new Map<string, MailSyncThread>();
  for (const threadRow of threadRows) {
    threadById.set(threadRow.threadId, {
      classification: threadRow.classification,
      item: {
        id: threadRow.threadId,
        threadId: threadRow.threadId,
        from: threadRow.fromName,
        fromEmail: threadRow.fromEmail,
        toEmails: threadRow.toEmails,
        ccEmails: threadRow.ccEmails,
        participantCount: threadRow.participantCount,
        messageCount: threadRow.messageCount,
        subject: threadRow.subject,
        snippet: "",
        date: new Date(threadRow.latestDate).toISOString(),
        isUnread: threadRow.isUnread,
        isStarred: threadRow.isStarred,
        listIdsByMessage: threadRow.listIdsByMessage,
        rfc822MessageIdsByMessage: threadRow.rfc822MessageIdsByMessage,
        messageSizeEstimatesBytes: threadRow.messageSizeEstimatesBytes,
        labels: threadRow.labelIds,
        ...(threadRow.priorityReason
          ? { priorityReason: threadRow.priorityReason }
          : {}),
        ...(priorityStatus(threadRow.priorityReason) === "ok" &&
        threadRow.priority
          ? {
              priority: threadRow.priority,
              sortingImportant: threadRow.sortingImportant,
              ...(threadRow.priorityScore !== null
                ? { priorityScore: threadRow.priorityScore }
                : {}),
            }
          : {}),
      },
      messages: attachStoredCalendarToMessages(
        messagesByThread.get(threadRow.threadId) ?? [],
        threadRow.historyId,
        calendarByThread.get(threadRow.threadId),
      ),
      historyId: threadRow.historyId,
    });
  }
  const ordered: MailSyncThread[] = [];
  for (const threadId of input.threadIds) {
    const thread = threadById.get(threadId);
    if (thread) ordered.push(thread);
  }
  return ordered;
}

export async function readPausedThread(input: {
  ownerEmail: string;
  accountEmail: string;
  threadId: string;
}): Promise<MailSyncThread | null> {
  const ownerEmail = normalizedEmail(input.ownerEmail);
  const accountEmail = normalizedEmail(input.accountEmail);
  const row = await readSyncedAccountRow(ownerEmail, accountEmail);
  if (!row) return null;
  const [threadRow] = await getDb()
    .select({
      threadId: mailInboxThreads.threadId,
      classification: mailInboxThreads.classification,
      historyId: mailInboxThreads.historyId,
      labelIds: mailInboxThreads.labelIds,
      isUnread: mailInboxThreads.isUnread,
      isStarred: mailInboxThreads.isStarred,
      sortingImportant: mailInboxThreads.isImportant,
      priorityReason: mailInboxThreads.priorityReason,
      priority: mailInboxThreads.priority,
      priorityScore: mailInboxThreads.priorityScore,
      latestDate: mailInboxThreads.latestDate,
      subject: mailInboxThreads.subject,
      fromName: mailInboxThreads.fromName,
      fromEmail: mailInboxThreads.fromEmail,
      toEmails: mailInboxThreads.toEmails,
      ccEmails: mailInboxThreads.ccEmails,
      participantCount: mailInboxThreads.participantCount,
      messageCount: mailInboxThreads.messageCount,
      listIdsByMessage: mailInboxThreads.listIdsByMessage,
      rfc822MessageIdsByMessage: mailInboxThreads.rfc822MessageIdsByMessage,
      messageSizeEstimatesBytes: mailInboxThreads.messageSizeEstimatesBytes,
    })
    .from(mailInboxThreads)
    .where(
      and(
        eq(mailInboxThreads.ownerEmail, ownerEmail),
        eq(mailInboxThreads.accountEmail, accountEmail),
        eq(mailInboxThreads.threadId, input.threadId),
      ),
    )
    .limit(1);
  if (!threadRow) return null;
  const [messageRows, calendarByThread] = await Promise.all([
    getDb()
      .select({
        threadId: mailThreadMessages.threadId,
        messageId: mailThreadMessages.messageId,
        fromName: mailThreadMessages.fromName,
        fromEmail: mailThreadMessages.fromEmail,
        to: mailThreadMessages.to,
        date: mailThreadMessages.date,
        labelIds: mailThreadMessages.labelIds,
      })
      .from(mailThreadMessages)
      .where(
        and(
          eq(mailThreadMessages.ownerEmail, ownerEmail),
          eq(mailThreadMessages.accountEmail, accountEmail),
          eq(mailThreadMessages.threadId, input.threadId),
        ),
      )
      .orderBy(
        sql`${mailThreadMessages.date} ASC`,
        sql`${mailThreadMessages.messageId} ASC`,
      ),
    readStoredCalendarBatch({
      ownerEmail,
      accountEmail,
      threadIds: [threadRow.threadId],
    }),
  ]);
  return {
    classification: threadRow.classification,
    item: {
      id: threadRow.threadId,
      threadId: threadRow.threadId,
      from: threadRow.fromName,
      fromEmail: threadRow.fromEmail,
      toEmails: threadRow.toEmails,
      ccEmails: threadRow.ccEmails,
      participantCount: threadRow.participantCount,
      messageCount: threadRow.messageCount,
      subject: threadRow.subject,
      snippet: "",
      date: new Date(threadRow.latestDate).toISOString(),
      isUnread: threadRow.isUnread,
      isStarred: threadRow.isStarred,
      listIdsByMessage: threadRow.listIdsByMessage,
      rfc822MessageIdsByMessage: threadRow.rfc822MessageIdsByMessage,
      messageSizeEstimatesBytes: threadRow.messageSizeEstimatesBytes,
      labels: threadRow.labelIds,
      ...(threadRow.priorityReason
        ? { priorityReason: threadRow.priorityReason }
        : {}),
      ...(priorityStatus(threadRow.priorityReason) === "ok" &&
      threadRow.priority
        ? {
            priority: threadRow.priority,
            sortingImportant: threadRow.sortingImportant,
            ...(threadRow.priorityScore !== null
              ? { priorityScore: threadRow.priorityScore }
              : {}),
          }
        : {}),
    },
    messages: attachStoredCalendarToMessages(
      messageRows.map(messageMetadataFromRow),
      threadRow.historyId,
      calendarByThread.get(threadRow.threadId),
    ),
    historyId: threadRow.historyId,
  };
}

/** Most changed threads one store history answer carries before a reset. */
const STORE_HISTORY_MAX_CHANGES = 200;

/**
 * Most cached thread ids one history answer checks for removal. It sits above
 * the sync worker cap on stored inbox threads (10,000) so every id a client can
 * hold for this mailbox gets a verdict; a smaller cap left the ids past it in
 * the client forever after the thread left the inbox.
 */
const STORE_HISTORY_MAX_CACHED_IDS = 20_000;

/**
 * History from the synced mailbox, never from Gmail. The sync worker advances
 * `mail2_sync_accounts.history_id` and stamps each thread row with the history
 * id it was written at, so the changes since a client's cursor are the rows
 * stamped after it. A thread the client holds that the mailbox no longer has
 * was deleted or aged out of the synced window. More changes than one answer
 * carries, or a cursor the store cannot compare, asks the client to re-page.
 */
export async function readPausedHistory(input: {
  ownerEmail: string;
  accountEmail: string;
  startHistoryId: string;
  cachedThreadIds?: readonly string[];
  unscoredThreadIds?: readonly string[];
  pendingThreads?: readonly MailPendingHistoryThread[];
}): Promise<MailHistoryPage | null> {
  const ownerEmail = normalizedEmail(input.ownerEmail);
  const accountEmail = normalizedEmail(input.accountEmail);
  const row = await readSyncedAccountRow(ownerEmail, accountEmail);
  if (!row) return null;
  const connection = await requireMail2GmailReadConnection(
    input.ownerEmail,
    input.accountEmail,
  );
  const connectionId = row.connectionId ?? connection.id;
  const storeHistoryId = row.historyId ?? "";
  const canCompare = /^\d{1,30}$/.test(storeHistoryId);
  const unresolved = new Set(
    (input.pendingThreads ?? [])
      .filter(
        (pending) =>
          !canCompare ||
          !/^\d{1,30}$/.test(pending.historyId) ||
          BigInt(pending.historyId) > BigInt(storeHistoryId),
      )
      .map((pending) => pending.threadId),
  );
  const resolvedPending = (input.pendingThreads ?? []).filter(
    (pending) => !unresolved.has(pending.threadId),
  );
  const cachedThreadIds = [
    ...new Set([
      ...(input.cachedThreadIds ?? []).filter((id) => !unresolved.has(id)),
      ...resolvedPending.map((pending) => pending.threadId),
    ]),
  ];
  const pendingRows = await readPausedThreadsBatch({
    ownerEmail,
    accountEmail,
    threadIds: resolvedPending.map((pending) => pending.threadId),
    accountVerified: true,
  });
  const eligiblePendingRows = pendingRows.filter((thread) => {
    const pending = resolvedPending.find(
      (entry) => entry.threadId === thread.item.threadId,
    );
    return (
      pending &&
      thread.historyId !== null &&
      /^\d{1,30}$/.test(thread.historyId) &&
      BigInt(thread.historyId) >= BigInt(pending.historyId)
    );
  });
  const unscoredIds = [
    ...new Set(
      (input.unscoredThreadIds ?? []).filter((id) => !unresolved.has(id)),
    ),
  ].slice(0, STORE_HISTORY_MAX_CHANGES);
  let newlyScoredRows: MailSyncThread[] = [];
  if (unscoredIds.length > 0) {
    const scoredIds = await getDb()
      .select({ threadId: mailInboxThreads.threadId })
      .from(mailInboxThreads)
      .where(
        and(
          eq(mailInboxThreads.ownerEmail, ownerEmail),
          eq(mailInboxThreads.accountEmail, accountEmail),
          inArray(mailInboxThreads.threadId, unscoredIds),
          isNotNull(mailInboxThreads.priority),
          inArray(mailInboxThreads.priorityReason, [
            "decision_score",
            "provider_draft",
          ]),
        ),
      )
      .limit(STORE_HISTORY_MAX_CHANGES);
    if (scoredIds.length > 0) {
      newlyScoredRows = await readPausedThreadsBatch({
        ownerEmail,
        accountEmail,
        threadIds: scoredIds.map(({ threadId }) => threadId),
        accountVerified: true,
      });
    }
  }
  const base = {
    kind: "history" as const,
    accountEmail,
    connectionId,
    nextPageToken: null,
    historyId: storeHistoryId || input.startHistoryId,
  };
  if (storeHistoryId === input.startHistoryId) {
    const midCatchUp =
      row.pendingThreadIds.length > 0 ||
      Boolean(row.historyPageToken) ||
      Boolean(row.pendingHistoryId);
    let partialThreads: MailSyncThread[] = [];
    if (midCatchUp && canCompare && /^\d{1,30}$/.test(input.startHistoryId)) {
      const partialIds = await getDb()
        .select({ threadId: mailInboxThreads.threadId })
        .from(mailInboxThreads)
        .where(
          and(
            eq(mailInboxThreads.ownerEmail, ownerEmail),
            eq(mailInboxThreads.accountEmail, accountEmail),
            sql`${mailInboxThreads.historyId} ~ '^[0-9]{1,30}$'`,
            sql`${mailInboxThreads.historyId}::numeric > ${input.startHistoryId}::numeric`,
          ),
        )
        .orderBy(
          sql`${mailInboxThreads.latestDate} DESC`,
          sql`${mailInboxThreads.threadId} DESC`,
        )
        .limit(STORE_HISTORY_MAX_CHANGES);
      if (partialIds.length > 0) {
        partialThreads = await readPausedThreadsBatch({
          ownerEmail,
          accountEmail,
          threadIds: partialIds.map(({ threadId }) => threadId),
          accountVerified: true,
        });
      }
    }
    const mergedThreads = new Map(
      [...partialThreads, ...newlyScoredRows, ...eligiblePendingRows].map(
        (thread) => [thread.item.threadId, thread],
      ),
    );
    return {
      ...base,
      threads: [...mergedThreads.values()],
      deletedThreadIds: await missingCachedThreadIds(
        ownerEmail,
        accountEmail,
        cachedThreadIds,
      ),
      resetRequired: false,
    };
  }
  if (
    !/^\d{1,30}$/.test(input.startHistoryId) ||
    !/^\d{1,30}$/.test(storeHistoryId)
  ) {
    return { ...base, threads: [], deletedThreadIds: [], resetRequired: true };
  }
  if (BigInt(storeHistoryId) < BigInt(input.startHistoryId)) {
    // The client saw a newer mailbox than the store holds (an older provider
    // cursor): re-page from the store rather than move its cursor backwards.
    return { ...base, threads: [], deletedThreadIds: [], resetRequired: true };
  }
  const changedIds = await getDb()
    .select({ threadId: mailInboxThreads.threadId })
    .from(mailInboxThreads)
    .where(
      and(
        eq(mailInboxThreads.ownerEmail, ownerEmail),
        eq(mailInboxThreads.accountEmail, accountEmail),
        sql`${mailInboxThreads.historyId} ~ '^[0-9]{1,30}$'`,
        sql`${mailInboxThreads.historyId}::numeric > ${input.startHistoryId}::numeric`,
      ),
    )
    .limit(STORE_HISTORY_MAX_CHANGES + 1);
  if (changedIds.length > STORE_HISTORY_MAX_CHANGES) {
    return { ...base, threads: [], deletedThreadIds: [], resetRequired: true };
  }
  const threads = await readPausedThreadsBatch({
    ownerEmail,
    accountEmail,
    threadIds: changedIds.map(({ threadId }) => threadId),
    accountVerified: true,
  });
  const deletedThreadIds = await missingCachedThreadIds(
    ownerEmail,
    accountEmail,
    cachedThreadIds,
  );
  const requestedPendingIds = new Set(
    (input.pendingThreads ?? []).map((pending) => pending.threadId),
  );
  const eligiblePendingIds = new Set(
    eligiblePendingRows.map((thread) => thread.item.threadId),
  );
  const combinedThreads = new Map(
    [
      ...threads.filter(
        (thread) =>
          !requestedPendingIds.has(thread.item.threadId) ||
          eligiblePendingIds.has(thread.item.threadId),
      ),
      ...newlyScoredRows,
      ...eligiblePendingRows,
    ].map((thread) => [thread.item.threadId, thread]),
  );
  return {
    ...base,
    threads: [...combinedThreads.values()],
    deletedThreadIds,
    resetRequired: false,
  };
}

/** Cached ids the synced mailbox no longer holds (left the inbox or aged out). */
async function missingCachedThreadIds(
  ownerEmail: string,
  accountEmail: string,
  cachedThreadIds: readonly string[] | undefined,
): Promise<string[]> {
  const cached = [...new Set(cachedThreadIds ?? [])].slice(
    0,
    STORE_HISTORY_MAX_CACHED_IDS,
  );
  if (cached.length === 0) return [];
  const present = new Set<string>();
  for (let index = 0; index < cached.length; index += 2_000) {
    const rows = await getDb()
      .select({ threadId: mailInboxThreads.threadId })
      .from(mailInboxThreads)
      .where(
        and(
          eq(mailInboxThreads.ownerEmail, ownerEmail),
          eq(mailInboxThreads.accountEmail, accountEmail),
          inArray(
            mailInboxThreads.threadId,
            cached.slice(index, index + 2_000),
          ),
        ),
      );
    for (const found of rows) present.add(found.threadId);
  }
  return cached.filter((threadId) => !present.has(threadId));
}

export async function readPausedConfiguration(input: {
  ownerEmail: string;
  accountEmail: string;
  connectionId?: string;
  autoLabelConfig?: MailAutoLabelConfig | undefined;
  /** False answers from the settings even before the first sync. */
  requireSyncedAccount?: boolean;
}): Promise<MailSplitConfiguration | null> {
  const ownerEmail = normalizedEmail(input.ownerEmail);
  const accountEmail = normalizedEmail(input.accountEmail);
  let row: SyncAccountRow | undefined;
  if (input.requireSyncedAccount !== false) {
    row = await readSyncedAccountRow(ownerEmail, accountEmail);
    if (!row) return null;
  } else if (!input.connectionId) {
    row = await readSyncAccountRow(ownerEmail, accountEmail);
  }
  const connectionId = input.connectionId ?? row?.connectionId ?? null;
  const [settings, autoLabels, cachedLabels] = await Promise.all([
    readMailSplitSettings(input.ownerEmail, input.accountEmail),
    input.autoLabelConfig
      ? Promise.resolve(input.autoLabelConfig)
      : readMailAutoLabelSettings(input.ownerEmail, input.accountEmail),
    readCachedLabelsIfAvailable(connectionId, accountEmail),
  ]);
  if (cachedLabels && cachedLabels.length > 0) {
    const taggedCachedLabels: PausedLabelReference[] = cachedLabels.map(
      (label) => ({ ...label }),
    );
    if (
      !taggedCachedLabels.some((label) => label.identity === "reminder-unread")
    ) {
      const defaultReminder =
        findDefaultReminderUnreadLabel(taggedCachedLabels);
      if (defaultReminder) {
        defaultReminder.identity = "reminder-unread";
      }
    }
    const effectiveAutoLabels = resolveEffectiveAutoLabels(
      autoLabels.labels,
      cachedLabels,
    );
    const internalAutoLabelIds = new Set(
      effectiveAutoLabels.flatMap((label) =>
        label.providerId ? [label.providerId] : [],
      ),
    );
    const projected = projectMailSplitLabelMetadata(
      taggedCachedLabels,
      internalAutoLabelIds,
    );
    const seenIds = new Set(projected.map((label) => label.id));
    const fallbackExtras = pausedLabelReferences(settings)
      .filter((label) => !seenIds.has(label.id))
      .map((label) => ({
        ...label,
        ...(internalAutoLabelIds.has(label.id) ? { hidden: true } : {}),
      }));
    return {
      accountEmail,
      settings,
      canUseAutoLabels:
        autoLabels.canUseAutoLabels || effectiveAutoLabels.length > 0,
      labels: [...projected, ...fallbackExtras],
      autoLabels: toAutoLabelMappings(effectiveAutoLabels),
    };
  }
  const internalAutoLabelIds = new Set(
    autoLabels.labels.flatMap((label) =>
      label.providerId ? [label.providerId] : [],
    ),
  );
  return {
    accountEmail,
    settings,
    canUseAutoLabels: autoLabels.canUseAutoLabels,
    labels: pausedLabelReferences(settings).map((label) => ({
      ...label,
      ...(internalAutoLabelIds.has(label.id) ? { hidden: true } : {}),
    })),
    autoLabels: toAutoLabelMappings(autoLabels.labels),
  };
}
