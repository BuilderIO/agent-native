import { getDbExec } from "@agent-native/core/db";
import { decodeGmailSnippet } from "@shared/gmail-snippet.js";
import {
  inboxFilterReadsFlag,
  type InboxFilterAccepts,
  type InboxFilterFlags,
} from "@shared/inbox-filters.js";
import {
  INBOX_MAX_PAGE_OFFSET,
  isReadableInboxPageOffset,
  type InboxThreadItem,
} from "@shared/inbox-threads.js";
import type { EmailMessage, Label } from "@shared/types.js";
import {
  and,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lt,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm";

import { getDb, schema } from "../db/index.js";

export type CachedGmailLabel = {
  id: string;
  name: string;
  type?: string;
  color?: string;
  messagesTotal?: number;
  messagesUnread?: number;
  threadsTotal?: number;
  threadsUnread?: number;
};

export type InboxThreadRow = {
  id: string;
  ownerEmail: string;
  accountEmail: string;
  threadId: string;
  historyId: string | null;
  inInbox: boolean;
  isUnread: boolean;
  isStarred: boolean;
  isImportant: boolean;
  isAutomated: boolean | null;
  classificationNeedsRefresh?: boolean;
  latestDate: number;
  latestMessageId: string | null;
  subject: string | null;
  snippet: string | null;
  fromName: string | null;
  fromEmail: string | null;
  to: Array<{ name: string; email: string }>;
  labelIds: string[];
  messageIds: string[];
  messageCount: number | null;
  unreadCount: number | null;
  hasAttachments: boolean;
  syncedAt: number;
  updatedAt: number;
};

/** Thread ids whose Gmail reads keep failing, and the latest failure kind. */
export type SyncDegraded = {
  hydrate: string[];
  verify: string[];
  kind: string | null;
  /**
   * Retry schedule per failing id, keyed `h:<id>` (hydrate) or `v:<id>`
   * (verify): attempts so far and when the next one is due. An id with no entry
   * is due now.
   */
  attempts?: Record<string, { count: number; nextAt: number }>;
};

// Sync-state columns that cannot be read are never "nothing pending": the
// unreadable column is recorded here with its raw value so status can say
// `corrupt_state` and the value stays available for inspection.
export type SyncCorrupt = Record<string, string>;
const CORRUPT_RAW_MAX = 2_048;

function readStateJson<T>(
  corrupt: SyncCorrupt,
  column: string,
  raw: string | null,
  read: (parsed: unknown) => T | null,
  empty: T,
): T {
  // Only SQL NULL means absent; '' or whitespace is a damaged value.
  if (raw === null || raw === undefined) return empty;
  const record = () => {
    corrupt[column] = raw.slice(0, CORRUPT_RAW_MAX);
    return empty;
  };
  try {
    const value = read(JSON.parse(raw));
    return value !== null ? value : record();
  } catch {
    return record();
  }
}

const readIdList = (parsed: unknown): string[] | null =>
  Array.isArray(parsed) && parsed.every((id) => typeof id === "string")
    ? (parsed as string[])
    : null;

const readDegraded = (parsed: unknown): SyncDegraded | null => {
  const value = parsed as Partial<SyncDegraded> | null;
  const hydrate = readIdList(value?.hydrate);
  const verify = readIdList(value?.verify);
  if (!hydrate || !verify) return null;
  const attempts: NonNullable<SyncDegraded["attempts"]> = {};
  if (value?.attempts !== undefined) {
    if (
      typeof value.attempts !== "object" ||
      value.attempts === null ||
      Array.isArray(value.attempts)
    ) {
      return null;
    }
    for (const [key, entry] of Object.entries(value.attempts)) {
      if (!Number.isFinite(entry?.count) || !Number.isFinite(entry?.nextAt)) {
        return null;
      }
      attempts[key] = { count: entry.count, nextAt: entry.nextAt };
    }
  }
  return {
    hydrate,
    verify,
    kind: typeof value?.kind === "string" ? value.kind : null,
    attempts,
  };
};

const HISTORY_ID = /^\d+$/;

// The stored corrupt record itself may be unreadable; that is recorded too.
function readCorruptRecord(raw: string | null): SyncCorrupt {
  if (raw === null || raw === undefined) return {};
  const unreadable = { sync_corrupt_json: raw.slice(0, CORRUPT_RAW_MAX) };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return unreadable;
  }
  return parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as SyncCorrupt)
    : unreadable;
}

export type SyncAccountRow = {
  id: string;
  ownerEmail: string;
  accountEmail: string;
  historyId: string | null;
  archiveHistoryId: string | null;
  fullSyncPageToken: string | null;
  fullSyncHistoryId: string | null;
  fullSyncStartedAt: number | null;
  fullSyncPhase: "reconcile" | null;
  fullSyncReconcilePageToken: string | null;
  fullSyncReconcilePendingIds: string[] | null;
  fullSyncReconcilePasses: number;
  fullSyncListedCount: number;
  archivePendingIds: string[];
  hydratePendingIds: string[];
  degraded: SyncDegraded;
  corrupt: SyncCorrupt;
  inboxCapped: boolean;
  archiveHistoryPending: boolean;
  status: "idle" | "syncing" | "error" | "needs_reauth";
  lastError: string | null;
  lastSyncedAt: number | null;
  lastPushGeneration: number;
  lastWatchRenewedAt: number | null;
  historyPending: boolean;
  syncClaimId: string | null;
  syncClaimedAt: number | null;
  labels: CachedGmailLabel[] | null;
  labelsUpdatedAt: number | null;
  createdAt: number;
  updatedAt: number;
};

function rowId(ownerEmail: string, accountEmail: string): string {
  return `${ownerEmail.toLowerCase()}:${accountEmail.toLowerCase()}`;
}

function threadRowId(
  ownerEmail: string,
  accountEmail: string,
  threadId: string,
): string {
  return `${ownerEmail.toLowerCase()}:${accountEmail.toLowerCase()}:${threadId}`;
}

function parseJsonArray<T>(raw: string | null, fallback: T[]): T[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function toInboxThreadRow(
  row: typeof schema.mailInboxThreads.$inferSelect,
): InboxThreadRow {
  const labelIds = parseJsonArray<string>(row.labelIdsJson, []);
  return {
    id: row.id,
    ownerEmail: row.ownerEmail,
    accountEmail: row.accountEmail,
    threadId: row.threadId,
    historyId: row.historyId,
    inInbox: row.inInbox === 1,
    isUnread: row.isUnread === 1,
    isStarred: row.isStarred === 1,
    isImportant: row.isImportant === 1,
    isAutomated:
      row.isAutomated === 1 ? true : row.isAutomated === 2 ? false : null,
    classificationNeedsRefresh: row.isAutomated === 0,
    latestDate: row.latestDate,
    latestMessageId: row.latestMessageId,
    subject: row.subject,
    snippet: row.snippet,
    fromName: row.fromName,
    fromEmail: row.fromEmail,
    to: parseJsonArray<{ name: string; email: string }>(row.toJson, []),
    labelIds,
    messageIds: parseJsonArray<string>(row.messageIdsJson, []),
    messageCount: row.messageCount,
    unreadCount: row.unreadCount,
    hasAttachments: row.hasAttachments === 1,
    syncedAt: row.syncedAt,
    updatedAt: row.updatedAt,
  };
}

function toSyncAccountRow(
  row: typeof schema.mailSyncAccounts.$inferSelect,
): SyncAccountRow {
  // Columns recorded as corrupt earlier stay recorded until a resync clears them.
  const corrupt: SyncCorrupt = readCorruptRecord(row.syncCorruptJson);
  for (const [column, value] of [
    ["history_id", row.historyId],
    ["archive_history_id", row.archiveHistoryId],
  ] as const) {
    if (value != null && !HISTORY_ID.test(value)) {
      corrupt[column] = value.slice(0, CORRUPT_RAW_MAX);
    }
  }
  const reconcilePending = readStateJson<string[] | null>(
    corrupt,
    "full_sync_reconcile_pending_ids_json",
    row.fullSyncReconcilePendingIdsJson,
    readIdList,
    null,
  );
  const archivePendingIds = readStateJson<string[]>(
    corrupt,
    "archive_pending_ids_json",
    row.archivePendingIdsJson,
    readIdList,
    [],
  );
  const hydratePendingIds = readStateJson<string[]>(
    corrupt,
    "hydrate_pending_ids_json",
    row.hydratePendingIdsJson,
    readIdList,
    [],
  );
  const degraded = readStateJson<SyncDegraded>(
    corrupt,
    "sync_degraded_json",
    row.syncDegradedJson,
    readDegraded,
    { hydrate: [], verify: [], kind: null },
  );
  return {
    id: row.id,
    ownerEmail: row.ownerEmail,
    accountEmail: row.accountEmail,
    historyId: row.historyId,
    archiveHistoryId: row.archiveHistoryId,
    fullSyncPageToken: row.fullSyncPageToken,
    fullSyncHistoryId: row.fullSyncHistoryId,
    fullSyncStartedAt: row.fullSyncStartedAt,
    fullSyncPhase: row.fullSyncPhase,
    fullSyncReconcilePageToken: row.fullSyncReconcilePageToken,
    fullSyncReconcilePendingIds: reconcilePending,
    fullSyncReconcilePasses: row.fullSyncReconcilePasses,
    fullSyncListedCount: row.fullSyncListedCount,
    archivePendingIds,
    hydratePendingIds,
    degraded,
    corrupt,
    inboxCapped: row.inboxCapped === 1,
    archiveHistoryPending: row.archiveHistoryPending === 1,
    status: row.status as SyncAccountRow["status"],
    lastError: row.lastError,
    lastSyncedAt: row.lastSyncedAt,
    lastPushGeneration: row.lastPushGeneration,
    lastWatchRenewedAt: row.lastWatchRenewedAt,
    historyPending: row.historyPending === 1,
    syncClaimId: row.syncClaimId,
    syncClaimedAt: row.syncClaimedAt,
    // Unreadable labels are recorded as corrupt and read as absent, so the next
    // sync refetches them rather than showing an empty label list.
    labels: readStateJson<CachedGmailLabel[] | null>(
      corrupt,
      "labels_json",
      row.labelsJson,
      (parsed) =>
        Array.isArray(parsed) ? (parsed as CachedGmailLabel[]) : null,
      null,
    ),
    labelsUpdatedAt: row.labelsUpdatedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function readInboxThreads(
  ownerEmail: string,
  opts?: { accountEmails?: string[] },
): Promise<InboxThreadRow[]> {
  const conditions = [
    eq(schema.mailInboxThreads.ownerEmail, ownerEmail.toLowerCase()),
    eq(schema.mailInboxThreads.inInbox, 1),
  ];
  if (opts?.accountEmails?.length) {
    conditions.push(
      inArray(
        schema.mailInboxThreads.accountEmail,
        opts.accountEmails.map((e) => e.toLowerCase()),
      ),
    );
  }
  const rows = await getDb()
    .select()
    .from(schema.mailInboxThreads)
    .where(and(...conditions))
    .orderBy(
      desc(schema.mailInboxThreads.latestDate),
      desc(schema.mailInboxThreads.latestMessageId),
      desc(schema.mailInboxThreads.id),
    );
  return rows.map(toInboxThreadRow);
}

export async function readRecentLegacyThreadIds(
  ownerEmail: string,
  accountEmail: string,
  includeOlder = false,
): Promise<string[]> {
  const rows = await getDb()
    .select({
      threadId: schema.mailInboxThreads.threadId,
      isAutomated: schema.mailInboxThreads.isAutomated,
    })
    .from(schema.mailInboxThreads)
    .where(
      and(
        eq(schema.mailInboxThreads.ownerEmail, ownerEmail.toLowerCase()),
        eq(schema.mailInboxThreads.accountEmail, accountEmail.toLowerCase()),
        eq(schema.mailInboxThreads.inInbox, 1),
        ...(includeOlder ? [eq(schema.mailInboxThreads.isAutomated, 0)] : []),
      ),
    )
    .orderBy(
      desc(schema.mailInboxThreads.latestDate),
      desc(schema.mailInboxThreads.latestMessageId),
      desc(schema.mailInboxThreads.id),
    )
    .limit(includeOlder ? 50 : 74);
  return rows
    .filter((row) => row.isAutomated === 0)
    .slice(0, 50)
    .map((row) => row.threadId);
}

export type InboxTabWindowSpec = { id: string; kind: string };

export type InboxTabWindows = {
  counts: Map<string, { total: number; unread: number }>;
  page: InboxThreadRow[];
  pageTotal: number;
  previews: Map<string, InboxThreadRow[]>;
  hasUnclassified: boolean;
  hasLegacyClassification: boolean;
};

const AUTOMATED_GROUP_BIT = 2;
const UNCLASSIFIED_GROUP_BIT = 4;
const LEGACY_GROUP_BIT = 8;
const UNREAD_GROUP_BIT = 1;
const STARRED_GROUP_BIT = 16;
const GROUP_COUNT = 32;

function groupFlags(group: number): InboxFilterFlags {
  return {
    unread: (group & UNREAD_GROUP_BIT) !== 0,
    starred: (group & STARRED_GROUP_BIT) !== 0,
  };
}

function tabAcceptsGroup(kind: string, group: number): boolean {
  const automated =
    (group & (AUTOMATED_GROUP_BIT | UNCLASSIFIED_GROUP_BIT)) !== 0;
  switch (kind) {
    case "all":
    case "inbox":
      return true;
    case "important":
      return !automated;
    case "other":
      return automated;
    default:
      throw new Error(`inbox tab "${kind}" needs the in-memory partition`);
  }
}

/**
 * Per-tab counts and bounded row windows for the built-in tab set, from one
 * statement. Every row is ranked in list order, then ranked again inside its
 * group, and each group returns only its first `rankLimit` rows. Merging
 * windows in JS compares those integer ranks, never SQL string collation.
 */
export async function readInboxTabWindows(params: {
  ownerEmail: string;
  accountEmails: readonly string[];
  tabs: readonly InboxTabWindowSpec[];
  pageTabId: string;
  pageOffset: number;
  pageLimit: number;
  pageAccepts?: InboxFilterAccepts | undefined;
  previewLimit: number;
}): Promise<InboxTabWindows> {
  const accounts = params.accountEmails.map((e) => e.toLowerCase());
  if (accounts.length === 0) {
    throw new Error("readInboxTabWindows needs at least one account");
  }
  if (!isReadableInboxPageOffset(params.pageOffset)) {
    throw new Error(
      `inbox page offset ${params.pageOffset} is past the readable range (below ${INBOX_MAX_PAGE_OFFSET})`,
    );
  }
  const pageTab = params.tabs.find((tab) => tab.id === params.pageTabId);
  if (!pageTab) throw new Error(`unknown inbox tab "${params.pageTabId}"`);

  const pageAccepts = params.pageAccepts;
  const pageKeepsGroup = (group: number) =>
    tabAcceptsGroup(pageTab.kind, group) &&
    (!pageAccepts || pageAccepts(groupFlags(group)));

  const args: unknown[] = [];
  const bind = (value: unknown) => {
    args.push(value);
    return `$${args.length}`;
  };
  const ownerParam = bind(params.ownerEmail.toLowerCase());
  const accountParams = accounts.map((account) => bind(account));
  const starredGroups =
    params.pageAccepts !== undefined &&
    inboxFilterReadsFlag(params.pageAccepts, "starred");

  const groupTotal = new Map<number, number>();
  let pageRows: InboxThreadRow[];
  const previews = new Map<string, InboxThreadRow[]>();

  if (params.previewLimit <= 0) {
    const pageGroups: number[] = [];
    for (let group = 0; group < GROUP_COUNT; group += 1) {
      if (pageKeepsGroup(group)) pageGroups.push(group);
    }
    const pageGroupFilter =
      pageGroups.length > 0
        ? `c.grp IN (${pageGroups.map((group) => bind(group)).join(", ")})`
        : "FALSE";
    const pageOffsetParam = bind(params.pageOffset);
    const pageLimitParam = bind(params.pageLimit);
    // raw-sql-ok: Account values, group ids, offset, and limit use bound parameters; interpolated bits are constants.
    const { rows } = await getDbExec().execute({
      // guard:allow-unbounded-read — counts aggregate by group (at most 32 integers) and page_ids returns only pageLimit rows
      sql: `
        WITH keys AS (
          SELECT t.id, t.latest_date, t.latest_message_id, t.is_automated, t.unread_count${starredGroups ? ", t.is_starred" : ""}
          FROM mail_inbox_threads t
          WHERE t.owner_email = ${ownerParam} AND t.in_inbox = 1
            AND t.account_email IN (${accountParams.join(", ")})
        ),
        classified AS (
          SELECT k.id, k.latest_date, k.latest_message_id,
            (CASE WHEN k.is_automated = 1 THEN ${AUTOMATED_GROUP_BIT} WHEN k.is_automated = 2 THEN 0 WHEN k.is_automated = 0 THEN ${UNCLASSIFIED_GROUP_BIT + LEGACY_GROUP_BIT} ELSE ${UNCLASSIFIED_GROUP_BIT} END
              + CASE WHEN coalesce(k.unread_count, 0) > 0 THEN ${UNREAD_GROUP_BIT} ELSE 0 END${
                starredGroups
                  ? `
              + CASE WHEN coalesce(k.is_starred, 0) = 1 THEN ${STARRED_GROUP_BIT} ELSE 0 END`
                  : ""
              }) AS grp
          FROM keys k
        ),
        counts AS (
          SELECT grp, count(*)::int AS grp_total
          FROM classified
          GROUP BY grp
        ),
        count_summary AS (
          SELECT coalesce(
            json_agg(json_build_object('grp', grp, 'grp_total', grp_total)),
            '[]'::json
          )::text AS group_counts_json
          FROM counts
        ),
        page_ids AS (
          SELECT c.id, c.grp,
            row_number() OVER (ORDER BY c.latest_date DESC, c.latest_message_id DESC, c.id DESC) AS r
          FROM classified c
          WHERE ${pageGroupFilter}
          ORDER BY c.latest_date DESC, c.latest_message_id DESC, c.id DESC
          OFFSET ${pageOffsetParam}
          LIMIT ${pageLimitParam}
        )
        SELECT t.*, p.grp, p.r, cs.group_counts_json
        FROM count_summary cs
        LEFT JOIN page_ids p ON true
        LEFT JOIN mail_inbox_threads t ON t.id = p.id
        ORDER BY p.r`,
      args,
    });
    const rawCounts = rows[0]?.group_counts_json;
    const parsedCounts =
      typeof rawCounts === "string"
        ? (JSON.parse(rawCounts) as Array<{ grp: number; grp_total: number }>)
        : Array.isArray(rawCounts)
          ? (rawCounts as Array<{ grp: number; grp_total: number }>)
          : [];
    for (const entry of parsedCounts) {
      groupTotal.set(Number(entry.grp), Number(entry.grp_total));
    }
    pageRows = rows
      .filter((raw) => raw.id != null)
      .map((raw) => windowRowFromSql({ ...raw, gr: 1, grp_total: 0 }));
  } else {
    const rankLimit = Math.max(
      params.previewLimit,
      params.pageOffset + params.pageLimit,
    );
    const rankLimitParam = bind(rankLimit);

    // raw-sql-ok: Account values and window limits use bound parameters; interpolated bits are constants.
    const { rows } = await getDbExec().execute({
      // guard:allow-unbounded-read — the owner/account scope bounds the keys CTE, and only the top rows of each group (at most 16 × rankLimit, 32 × when the page filter reads Starred) return to JS
      sql: `
        WITH keys AS (
          SELECT t.id, t.latest_date, t.latest_message_id, t.is_automated, t.unread_count${starredGroups ? ", t.is_starred" : ""}
          FROM mail_inbox_threads t
          WHERE t.owner_email = ${ownerParam} AND t.in_inbox = 1
            AND t.account_email IN (${accountParams.join(", ")})
        ),
        ordered AS (
          SELECT k.id,
            row_number() OVER (ORDER BY k.latest_date DESC, k.latest_message_id DESC, k.id DESC) AS r,
            (CASE WHEN k.is_automated = 1 THEN ${AUTOMATED_GROUP_BIT} WHEN k.is_automated = 2 THEN 0 WHEN k.is_automated = 0 THEN ${UNCLASSIFIED_GROUP_BIT + LEGACY_GROUP_BIT} ELSE ${UNCLASSIFIED_GROUP_BIT} END
              + CASE WHEN coalesce(k.unread_count, 0) > 0 THEN ${UNREAD_GROUP_BIT} ELSE 0 END${
                starredGroups
                  ? `
              + CASE WHEN coalesce(k.is_starred, 0) = 1 THEN ${STARRED_GROUP_BIT} ELSE 0 END`
                  : ""
              }) AS grp
          FROM keys k
        ),
        grouped AS (
          SELECT o.id, o.r, o.grp,
            row_number() OVER (PARTITION BY o.grp ORDER BY o.r) AS gr,
            count(*) OVER (PARTITION BY o.grp) AS grp_total
          FROM ordered o
        )
        SELECT t.*, g.grp, g.gr, g.grp_total
        FROM grouped g
        JOIN mail_inbox_threads t ON t.id = g.id
        WHERE g.gr <= ${rankLimitParam}
        ORDER BY g.r`,
      args,
    });

    const windowRows = rows.map(windowRowFromSql);
    for (const row of windowRows) {
      if (row.groupRank === 1) groupTotal.set(row.group, row.groupTotal);
    }
    for (const tab of params.tabs) {
      previews.set(
        tab.id,
        windowRows
          .filter((row) => tabAcceptsGroup(tab.kind, row.group))
          .slice(0, params.previewLimit),
      );
    }
    pageRows = windowRows
      .filter((row) => pageKeepsGroup(row.group))
      .slice(params.pageOffset, params.pageOffset + params.pageLimit);
  }

  const counts = new Map<string, { total: number; unread: number }>();
  let pageTotal = 0;
  for (let group = 0; group < GROUP_COUNT; group += 1) {
    if (pageKeepsGroup(group)) pageTotal += groupTotal.get(group) ?? 0;
  }
  for (const tab of params.tabs) {
    let total = 0;
    let unread = 0;
    for (let group = 0; group < GROUP_COUNT; group += 1) {
      if (!tabAcceptsGroup(tab.kind, group)) continue;
      const n = groupTotal.get(group) ?? 0;
      total += n;
      if ((group & UNREAD_GROUP_BIT) !== 0) unread += n;
    }
    counts.set(tab.id, { total, unread });
  }
  return {
    counts,
    hasUnclassified: [...groupTotal].some(
      ([group, total]) => (group & UNCLASSIFIED_GROUP_BIT) !== 0 && total > 0,
    ),
    hasLegacyClassification: [...groupTotal].some(
      ([group, total]) => (group & LEGACY_GROUP_BIT) !== 0 && total > 0,
    ),
    page: pageRows,
    pageTotal,
    previews,
  };
}

type WindowRow = InboxThreadRow & {
  group: number;
  groupRank: number;
  groupTotal: number;
};

function windowRowFromSql(raw: Record<string, unknown>): WindowRow {
  const nullableNumber = (value: unknown) =>
    value == null ? null : Number(value);
  const row = toInboxThreadRow({
    id: String(raw.id),
    ownerEmail: String(raw.owner_email),
    accountEmail: String(raw.account_email),
    threadId: String(raw.thread_id),
    historyId: raw.history_id == null ? null : String(raw.history_id),
    inInbox: Number(raw.in_inbox),
    isUnread: nullableNumber(raw.is_unread),
    isStarred: nullableNumber(raw.is_starred),
    isImportant: nullableNumber(raw.is_important),
    isAutomated: nullableNumber(raw.is_automated),
    latestDate: Number(raw.latest_date),
    latestMessageId:
      raw.latest_message_id == null ? null : String(raw.latest_message_id),
    subject: raw.subject == null ? null : String(raw.subject),
    snippet: raw.snippet == null ? null : String(raw.snippet),
    fromName: raw.from_name == null ? null : String(raw.from_name),
    fromEmail: raw.from_email == null ? null : String(raw.from_email),
    toJson: raw.to_json == null ? null : String(raw.to_json),
    labelIdsJson: String(raw.label_ids_json),
    messageIdsJson: String(raw.message_ids_json),
    messageCount: nullableNumber(raw.message_count),
    unreadCount: nullableNumber(raw.unread_count),
    hasAttachments: nullableNumber(raw.has_attachments),
    syncedAt: Number(raw.synced_at),
    updatedAt: Number(raw.updated_at),
  } as typeof schema.mailInboxThreads.$inferSelect);
  return {
    ...row,
    group: Number(raw.grp),
    groupRank: Number(raw.gr),
    groupTotal: Number(raw.grp_total),
  };
}

export async function countInboxThreads(
  ownerEmail: string,
  accountEmail: string,
): Promise<number> {
  const rows = await getDb()
    .select({ count: sql<number>`count(*)` })
    .from(schema.mailInboxThreads)
    .where(
      and(
        eq(schema.mailInboxThreads.ownerEmail, ownerEmail.toLowerCase()),
        eq(schema.mailInboxThreads.accountEmail, accountEmail.toLowerCase()),
        eq(schema.mailInboxThreads.inInbox, 1),
      ),
    );
  return Number(rows[0]?.count ?? 0);
}

export async function readInboxThreadIds(
  ownerEmail: string,
  accountEmail: string,
  threadIds: readonly string[],
): Promise<Set<string>> {
  const ids = [...new Set(threadIds.filter(Boolean))];
  if (ids.length === 0) return new Set();
  const rows = await getDb()
    .select({ threadId: schema.mailInboxThreads.threadId })
    .from(schema.mailInboxThreads)
    .where(
      and(
        eq(schema.mailInboxThreads.ownerEmail, ownerEmail.toLowerCase()),
        eq(schema.mailInboxThreads.accountEmail, accountEmail.toLowerCase()),
        eq(schema.mailInboxThreads.inInbox, 1),
        inArray(schema.mailInboxThreads.threadId, ids),
      ),
    );
  return new Set(rows.map((row) => row.threadId));
}

export async function readSyncAccounts(
  ownerEmail: string,
): Promise<SyncAccountRow[]> {
  const rows = await getDb()
    .select()
    .from(schema.mailSyncAccounts)
    .where(eq(schema.mailSyncAccounts.ownerEmail, ownerEmail.toLowerCase()));
  return rows.map(toSyncAccountRow);
}

const SYSTEM_LABELS: Record<string, { id: string; name: string }> = {
  INBOX: { id: "inbox", name: "Inbox" },
  STARRED: { id: "starred", name: "Starred" },
  SENT: { id: "sent", name: "Sent" },
  DRAFT: { id: "drafts", name: "Drafts" },
  TRASH: { id: "trash", name: "Trash" },
  IMPORTANT: { id: "important", name: "Important" },
  CATEGORY_PERSONAL: { id: "personal", name: "Primary" },
  CATEGORY_SOCIAL: { id: "social", name: "Social" },
  CATEGORY_UPDATES: { id: "updates", name: "Updates" },
  CATEGORY_PROMOTIONS: { id: "promotions", name: "Promotions" },
  CATEGORY_FORUMS: { id: "forums", name: "Forums" },
};

const CATEGORY_NAMES: Record<string, string> = {
  important: "Important",
  "note-to-self": "Note to Self",
  promotions: "Promotions",
  social: "Social",
  updates: "Updates",
  forums: "Forums",
};

export async function readCachedLabels(
  ownerEmail: string,
  accountEmails?: string[],
  preloadedAccounts?: readonly SyncAccountRow[],
): Promise<{
  labels: Label[];
  labelMapByAccount: Map<string, Map<string, string>>;
}> {
  const accounts = preloadedAccounts ?? (await readSyncAccounts(ownerEmail));
  const requested = accountEmails?.length
    ? new Set(accountEmails.map((e) => e.toLowerCase()))
    : null;

  const labelsById = new Map<string, Label>();
  const labelMapByAccount = new Map<string, Map<string, string>>();

  for (const account of accounts) {
    if (requested && !requested.has(account.accountEmail)) continue;
    const rawLabelMap = new Map<string, string>();
    labelMapByAccount.set(account.accountEmail, rawLabelMap);
    for (const label of account.labels ?? []) {
      if (!label.id || !label.name) continue;
      rawLabelMap.set(label.id, label.name);
      const systemLabel = SYSTEM_LABELS[label.id];
      const id = systemLabel?.id ?? label.name.toLowerCase().replace(/_/g, " ");
      const current = labelsById.get(id);
      const next: Label = {
        id,
        name: systemLabel?.name ?? label.name.replace(/_/g, " "),
        type: label.id.startsWith("Label_") ? "user" : "system",
        unreadCount:
          Number(label.threadsUnread ?? label.messagesUnread ?? 0) || 0,
        totalCount: Number(label.threadsTotal ?? label.messagesTotal ?? 0) || 0,
      };
      labelsById.set(
        id,
        current
          ? {
              ...current,
              unreadCount: (current.unreadCount ?? 0) + (next.unreadCount ?? 0),
              totalCount: (current.totalCount ?? 0) + (next.totalCount ?? 0),
            }
          : next,
      );
    }
  }

  for (const email of requested ?? []) {
    if (!labelMapByAccount.has(email)) labelMapByAccount.set(email, new Map());
  }

  for (const [id, name] of Object.entries(CATEGORY_NAMES)) {
    const label = labelsById.get(id);
    if (label) label.name = name;
    else
      labelsById.set(id, {
        id,
        name,
        type: "system",
        unreadCount: 0,
        totalCount: 0,
      });
  }

  return { labels: [...labelsById.values()], labelMapByAccount };
}

export async function addCachedGmailLabel(
  ownerEmail: string,
  accountEmail: string,
  label: CachedGmailLabel,
): Promise<void> {
  const conditions = [
    eq(schema.mailSyncAccounts.id, rowId(ownerEmail, accountEmail)),
  ];
  await getDb().transaction(async (tx) => {
    const rows = await tx
      .select({ labelsJson: schema.mailSyncAccounts.labelsJson })
      .from(schema.mailSyncAccounts)
      .where(and(...conditions))
      .for("update")
      .limit(1);
    const row = rows.length > 0 ? rows[0] : undefined;
    const labels = readStateJson<CachedGmailLabel[] | null>(
      {},
      "labels_json",
      row ? row.labelsJson : null,
      (parsed) =>
        Array.isArray(parsed) ? (parsed as CachedGmailLabel[]) : null,
      null,
    );
    if (!labels || labels.some((existing) => existing.id === label.id)) return;
    await applySyncPatch(tx, conditions, { labels: [...labels, label] });
  });
}

export type LocalLabelDelta = {
  add?: string[];
  remove?: string[];
  providerHistoryId?: string;
  scope?: "thread" | "message";
  messageIds?: string[];
};

const LOCAL_MUTATION_INBOX = 1;
const LOCAL_MUTATION_UNREAD = 2;
const LOCAL_MUTATION_STARRED = 4;
const LOCAL_MUTATION_IMPORTANT = 8;
const LOCAL_MUTATION_LABELS = 16;
const LOCAL_MUTATION_LABEL_NAMES = new Set([
  "INBOX",
  "TRASH",
  "UNREAD",
  "STARRED",
  "IMPORTANT",
]);

function numericHistoryId(value: string | null | undefined): string | null {
  return value && /^\d+$/.test(value) ? value : null;
}

function newestHistoryId(
  current: string | null | undefined,
  next: string | undefined,
): string | null {
  const currentId = numericHistoryId(current);
  const nextId = numericHistoryId(next);
  if (!currentId) return nextId;
  if (!nextId) return currentId;
  return BigInt(nextId) > BigInt(currentId) ? nextId : currentId;
}

export async function applyLocalLabelDelta(
  ownerEmail: string,
  accountEmail: string,
  threadIds: string[],
  delta: LocalLabelDelta,
): Promise<void> {
  if (threadIds.length === 0) return;
  const ids = threadIds.map((t) => threadRowId(ownerEmail, accountEmail, t));
  await getDb().transaction(async (tx) => {
    const rows = await tx
      .select({
        id: schema.mailInboxThreads.id,
        labelIdsJson: schema.mailInboxThreads.labelIdsJson,
        messageIdsJson: schema.mailInboxThreads.messageIdsJson,
        localMutationHistoryId: schema.mailInboxThreads.localMutationHistoryId,
        localMutationFields: schema.mailInboxThreads.localMutationFields,
      })
      .from(schema.mailInboxThreads)
      .where(inArray(schema.mailInboxThreads.id, ids))
      .orderBy(schema.mailInboxThreads.id)
      .for("update");
    if (rows.length === 0) return;

    const add = delta.add ?? [];
    const remove = new Set(delta.remove ?? []);
    const now = Date.now();
    const messageScoped = delta.scope === "message";
    let mutationFields = 0;
    if (
      add.includes("INBOX") ||
      add.includes("TRASH") ||
      remove.has("INBOX") ||
      remove.has("TRASH")
    )
      mutationFields |= LOCAL_MUTATION_INBOX;
    if (add.includes("UNREAD") || remove.has("UNREAD"))
      mutationFields |= LOCAL_MUTATION_UNREAD;
    if (add.includes("STARRED") || remove.has("STARRED"))
      mutationFields |= LOCAL_MUTATION_STARRED;
    if (add.includes("IMPORTANT") || remove.has("IMPORTANT"))
      mutationFields |= LOCAL_MUTATION_IMPORTANT;
    if (
      [...add, ...remove].some(
        (label) => !LOCAL_MUTATION_LABEL_NAMES.has(label),
      ) ||
      add.includes("TRASH") ||
      remove.has("TRASH")
    )
      mutationFields |= LOCAL_MUTATION_LABELS;
    if (messageScoped && add.includes("STARRED"))
      mutationFields |= LOCAL_MUTATION_LABELS;

    for (const row of rows) {
      const labels = new Set(parseJsonArray<string>(row.labelIdsJson, []));
      // UNREAD/STARRED are handled separately below, not applied blindly
      // here: at message scope the delta only describes the last-touched
      // message, not the thread's whole state, so the union must be derived
      // from the recomputed unread count / an add-only star rule instead.
      for (const l of remove)
        if (!messageScoped || (l !== "UNREAD" && l !== "STARRED"))
          labels.delete(l);
      for (const l of add)
        if (!messageScoped || (l !== "UNREAD" && l !== "STARRED"))
          labels.add(l);

      const set: Record<string, unknown> = {
        inInbox: labels.has("INBOX") && !labels.has("TRASH") ? 1 : 0,
        isImportant: labels.has("IMPORTANT") ? 1 : 0,
        updatedAt: now,
      };

      const localMutationFields =
        (row.localMutationFields ?? 0) | mutationFields;
      if (localMutationFields > 0) {
        set.localMutationAt = now;
        const providerHistoryId = numericHistoryId(delta.providerHistoryId);
        const priorFields = row.localMutationFields ?? 0;
        const priorFenceLost = priorFields > 0 && !row.localMutationHistoryId;
        set.localMutationHistoryId =
          providerHistoryId && !priorFenceLost
            ? newestHistoryId(row.localMutationHistoryId, providerHistoryId)
            : null;
        set.localMutationFields = localMutationFields;
      }

      if (!messageScoped) {
        set.isUnread = labels.has("UNREAD") ? 1 : 0;
        set.isStarred = labels.has("STARRED") ? 1 : 0;
        if (mutationFields & LOCAL_MUTATION_UNREAD) {
          const messageCount = parseJsonArray<string>(
            row.messageIdsJson,
            [],
          ).length;
          set.unreadCount = labels.has("UNREAD") ? messageCount : 0;
        }
      } else {
        if (delta.add?.includes("STARRED")) {
          set.isStarred = 1;
          labels.add("STARRED");
        }
        // Removing STARRED at message scope is intentionally a no-op — for
        // isStarred and for the union label set: we don't track which
        // individual message(s) hold the star, so we can't tell whether
        // another message in the thread is still starred. The next history
        // sync (within the 15s freshness window) refetches the thread from
        // Gmail and corrects it.
      }

      set.labelIdsJson = JSON.stringify([...labels]);
      await tx
        .update(schema.mailInboxThreads)
        .set(set)
        .where(eq(schema.mailInboxThreads.id, row.id));
    }
  });
}

export async function findThreadIdsByMessageIds(
  ownerEmail: string,
  accountEmail: string,
  messageIds: readonly string[],
): Promise<Map<string, string>> {
  const wanted = new Set(messageIds);
  const result = new Map<string, string>();
  if (wanted.size === 0) return result;

  const rows = await getDb()
    .select({
      threadId: schema.mailInboxThreads.threadId,
      messageIdsJson: schema.mailInboxThreads.messageIdsJson,
    })
    .from(schema.mailInboxThreads)
    .where(
      and(
        eq(schema.mailInboxThreads.ownerEmail, ownerEmail.toLowerCase()),
        eq(schema.mailInboxThreads.accountEmail, accountEmail.toLowerCase()),
      ),
    );
  for (const row of rows) {
    for (const id of parseJsonArray<string>(row.messageIdsJson, [])) {
      if (wanted.has(id)) result.set(id, row.threadId);
    }
  }
  return result;
}

/**
 * Resolves which connected account owns a thread, for callers (message/thread
 * mutations) that need an accountEmail to fetch a token but only have a
 * threadId. Best-effort like {@link findThreadIdsByMessageIds}: returns null
 * when the store hasn't synced the thread yet, never throws.
 */
export async function findAccountForThread(
  ownerEmail: string,
  threadId: string,
): Promise<string | null> {
  const rows = await getDb()
    .select({ accountEmail: schema.mailInboxThreads.accountEmail })
    .from(schema.mailInboxThreads)
    .where(
      and(
        eq(schema.mailInboxThreads.ownerEmail, ownerEmail.toLowerCase()),
        eq(schema.mailInboxThreads.threadId, threadId),
      ),
    )
    .limit(1);
  return rows[0]?.accountEmail ?? null;
}

/**
 * Maps many thread and message ids to their owning accounts in one query over
 * the owner's rows, for bulk mutations. Ids the store has no row for are
 * absent from the result; callers resolve those another way.
 */
export async function findAccountsForTargets(
  ownerEmail: string,
  targets: { threadIds: readonly string[]; messageIds: readonly string[] },
): Promise<{
  byThread: Map<string, string>;
  byMessage: Map<string, string>;
}> {
  const byThread = new Map<string, string>();
  const byMessage = new Map<string, string>();
  const threadIds = [...new Set(targets.threadIds.filter(Boolean))];
  const messageIds = [...new Set(targets.messageIds.filter(Boolean))];
  if (threadIds.length === 0 && messageIds.length === 0) {
    return { byThread, byMessage };
  }
  const { rows } = await getDbExec().execute({
    sql: `SELECT t.account_email, t.thread_id, t.message_ids_json
      FROM mail_inbox_threads t
      WHERE t.owner_email = $1
        AND (
          EXISTS (
            SELECT 1 FROM jsonb_array_elements_text($2::jsonb) w
            WHERE w = t.thread_id
          )
          OR EXISTS (
            SELECT 1
            FROM jsonb_array_elements_text(COALESCE(t.message_ids_json, '[]')::jsonb) m
            JOIN jsonb_array_elements_text($3::jsonb) w ON w = m
          )
        )`,
    args: [
      ownerEmail.toLowerCase(),
      JSON.stringify(threadIds),
      JSON.stringify(messageIds),
    ],
  });
  const wantedThreads = new Set(threadIds);
  const wantedMessages = new Set(messageIds);
  for (const row of rows as any[]) {
    const account = String(row.account_email);
    const threadId = String(row.thread_id);
    if (wantedThreads.has(threadId) && !byThread.has(threadId)) {
      byThread.set(threadId, account);
    }
    for (const id of parseJsonArray<string>(row.message_ids_json ?? null, [])) {
      if (wantedMessages.has(id) && !byMessage.has(id))
        byMessage.set(id, account);
    }
  }
  return { byThread, byMessage };
}

/**
 * How many cached rows each of the owner's accounts has, so a lookup can try
 * the account most likely to own an unknown thread first.
 */
export async function readAccountRowCounts(
  ownerEmail: string,
): Promise<Map<string, number>> {
  const rows = await getDb()
    .select({
      accountEmail: schema.mailInboxThreads.accountEmail,
      count: sql<number>`count(*)::int`,
    })
    .from(schema.mailInboxThreads)
    .where(eq(schema.mailInboxThreads.ownerEmail, ownerEmail.toLowerCase()))
    .groupBy(schema.mailInboxThreads.accountEmail);
  return new Map(rows.map((row) => [row.accountEmail, Number(row.count)]));
}

export async function findAccountForMessage(
  ownerEmail: string,
  messageId: string,
): Promise<string | null> {
  const rows = await getDb()
    .select({
      accountEmail: schema.mailInboxThreads.accountEmail,
      messageIdsJson: schema.mailInboxThreads.messageIdsJson,
    })
    .from(schema.mailInboxThreads)
    .where(eq(schema.mailInboxThreads.ownerEmail, ownerEmail.toLowerCase()));
  for (const row of rows) {
    if (parseJsonArray<string>(row.messageIdsJson, []).includes(messageId)) {
      return row.accountEmail;
    }
  }
  return null;
}

const CATEGORY_MAP: Record<string, string> = {
  IMPORTANT: "important",
  CATEGORY_PERSONAL: "personal",
  CATEGORY_SOCIAL: "social",
  CATEGORY_UPDATES: "updates",
  CATEGORY_PROMOTIONS: "promotions",
  CATEGORY_FORUMS: "forums",
};

export function inboxRowToItem(
  row: InboxThreadRow,
  labelMap: Map<string, string> | undefined,
): InboxThreadItem {
  const labelIds = row.labelIds
    .filter((l) => l !== "UNREAD" && l !== "STARRED")
    .map((l) => {
      if (CATEGORY_MAP[l]) return CATEGORY_MAP[l];
      const name = labelMap?.get(l) || l;
      return name.replace(/_/g, " ").toLowerCase();
    });

  const item: EmailMessage = {
    id: row.latestMessageId || row.threadId,
    threadId: row.threadId,
    from: { name: row.fromName ?? "", email: row.fromEmail ?? "" },
    to: row.to,
    subject: row.subject ?? "",
    snippet: decodeGmailSnippet(row.snippet ?? ""),
    body: "",
    bodyHtml: undefined,
    date: new Date(row.latestDate).toISOString(),
    isRead: !row.isUnread,
    isStarred: row.isStarred,
    isArchived: !row.inInbox,
    isTrashed: row.labelIds.includes("TRASH"),
    labelIds,
    accountEmail: row.accountEmail,
  };

  return {
    ...item,
    messageCount: row.messageCount ?? row.messageIds.length,
    unreadCount: row.unreadCount ?? 0,
    messageIds: row.messageIds,
    isAutomated: row.isAutomated,
    classificationNeedsRefresh: row.classificationNeedsRefresh,
  };
}

export type ThreadUpsertInput = {
  ownerEmail: string;
  accountEmail: string;
  threadId: string;
  historyId?: string | null;
  inInbox: boolean;
  isUnread: boolean;
  isStarred: boolean;
  isImportant: boolean;
  isAutomated: boolean | null;
  latestDate: number;
  latestMessageId: string | null;
  subject: string;
  snippet: string;
  fromName: string;
  fromEmail: string;
  to: Array<{ name: string; email: string }>;
  labelIds: string[];
  messageIds: string[];
  messageCount: number;
  unreadCount: number;
  hasAttachments: boolean;
  syncedAt: number;
};

export async function upsertInboxThreadRows(
  rows: ThreadUpsertInput[],
  db: any = getDb(),
): Promise<void> {
  if (rows.length === 0) return;
  const now = Date.now();
  const values = [...rows]
    .sort((a, b) =>
      threadRowId(a.ownerEmail, a.accountEmail, a.threadId).localeCompare(
        threadRowId(b.ownerEmail, b.accountEmail, b.threadId),
      ),
    )
    .map((r) => ({
      id: threadRowId(r.ownerEmail, r.accountEmail, r.threadId),
      ownerEmail: r.ownerEmail.toLowerCase(),
      accountEmail: r.accountEmail.toLowerCase(),
      threadId: r.threadId,
      historyId: r.historyId ?? null,
      inInbox: r.inInbox ? 1 : 0,
      isUnread: r.isUnread ? 1 : 0,
      isStarred: r.isStarred ? 1 : 0,
      isImportant: r.isImportant ? 1 : 0,
      isAutomated: r.isAutomated == null ? null : r.isAutomated ? 1 : 2,
      latestDate: r.latestDate,
      latestMessageId: r.latestMessageId,
      subject: r.subject,
      snippet: r.snippet,
      fromName: r.fromName,
      fromEmail: r.fromEmail,
      toJson: JSON.stringify(r.to),
      labelIdsJson: JSON.stringify(r.labelIds),
      messageIdsJson: JSON.stringify(r.messageIds),
      messageCount: r.messageCount,
      unreadCount: r.unreadCount,
      hasAttachments: r.hasAttachments ? 1 : 0,
      syncedAt: r.syncedAt,
      updatedAt: now,
      localMutationAt: null,
      localMutationHistoryId: null,
      localMutationFields: null,
    }));

  await db
    .insert(schema.mailInboxThreads)
    .values(values)
    .onConflictDoUpdate({
      target: schema.mailInboxThreads.id,
      set: {
        historyId: sql`excluded.history_id`,
        inInbox: sql`excluded.in_inbox`,
        isUnread: sql`excluded.is_unread`,
        isStarred: sql`excluded.is_starred`,
        isImportant: sql`excluded.is_important`,
        isAutomated: sql`excluded.is_automated`,
        latestDate: sql`excluded.latest_date`,
        latestMessageId: sql`excluded.latest_message_id`,
        subject: sql`excluded.subject`,
        snippet: sql`excluded.snippet`,
        fromName: sql`excluded.from_name`,
        fromEmail: sql`excluded.from_email`,
        toJson: sql`excluded.to_json`,
        labelIdsJson: sql`excluded.label_ids_json`,
        messageIdsJson: sql`excluded.message_ids_json`,
        messageCount: sql`excluded.message_count`,
        unreadCount: sql`excluded.unread_count`,
        hasAttachments: sql`excluded.has_attachments`,
        syncedAt: sql`excluded.synced_at`,
        updatedAt: sql`excluded.updated_at`,
        localMutationAt: sql`excluded.local_mutation_at`,
        localMutationHistoryId: sql`excluded.local_mutation_history_id`,
        localMutationFields: sql`excluded.local_mutation_fields`,
      },
      setWhere: sql`
        excluded.synced_at > ${schema.mailInboxThreads.updatedAt}
        AND (
          ${schema.mailInboxThreads.localMutationAt} IS NULL
          OR (
            ${schema.mailInboxThreads.localMutationFields} IS NOT NULL
            AND (
              (
                (${schema.mailInboxThreads.localMutationFields} & ${LOCAL_MUTATION_INBOX}) = 0
                OR excluded.in_inbox = ${schema.mailInboxThreads.inInbox}
              )
              AND (
                (${schema.mailInboxThreads.localMutationFields} & ${LOCAL_MUTATION_UNREAD}) = 0
                OR (
                  excluded.is_unread IS NOT DISTINCT FROM ${schema.mailInboxThreads.isUnread}
                  AND excluded.unread_count IS NOT DISTINCT FROM ${schema.mailInboxThreads.unreadCount}
                )
              )
              AND (
                (${schema.mailInboxThreads.localMutationFields} & ${LOCAL_MUTATION_STARRED}) = 0
                OR excluded.is_starred IS NOT DISTINCT FROM ${schema.mailInboxThreads.isStarred}
              )
              AND (
                (${schema.mailInboxThreads.localMutationFields} & ${LOCAL_MUTATION_IMPORTANT}) = 0
                OR excluded.is_important IS NOT DISTINCT FROM ${schema.mailInboxThreads.isImportant}
              )
              AND (
                (${schema.mailInboxThreads.localMutationFields} & ${LOCAL_MUTATION_LABELS}) = 0
                OR excluded.label_ids_json = ${schema.mailInboxThreads.labelIdsJson}
              )
            )
          )
        )
      `,
    });
}

/**
 * "removed": the row is gone (deleted now, or already absent).
 * "skipped": a row written after `readStartedAt` survived the guard, so the
 * caller must keep the thread queued; dropping it leaves the row cached.
 */
export type DeleteOutcome = "removed" | "skipped";

export async function tryDeleteInboxThreadRow(
  ownerEmail: string,
  accountEmail: string,
  threadId: string,
  readStartedAt?: number,
  db: any = getDb(),
): Promise<DeleteOutcome> {
  const id = threadRowId(ownerEmail, accountEmail, threadId);
  const conditions = [eq(schema.mailInboxThreads.id, id)];
  if (readStartedAt !== undefined) {
    conditions.push(lt(schema.mailInboxThreads.updatedAt, readStartedAt));
  }
  const deleted = await db
    .delete(schema.mailInboxThreads)
    .where(and(...conditions))
    .returning({ id: schema.mailInboxThreads.id });
  if (deleted.length > 0) return "removed";
  const remaining = await db
    .select({ id: schema.mailInboxThreads.id })
    .from(schema.mailInboxThreads)
    .where(eq(schema.mailInboxThreads.id, id))
    .limit(1);
  return remaining.length === 0 ? "removed" : "skipped";
}

/**
 * Queues thread ids for hydration on a later step, merged into the stored
 * pending list under the sync claim fence.
 */
export async function appendHydratePendingIds(
  ownerEmail: string,
  accountEmail: string,
  claimId: string,
  threadIds: readonly string[],
): Promise<void> {
  if (threadIds.length === 0) return;
  await withSyncClaim(ownerEmail, accountEmail, claimId, async (tx) => {
    const id = rowId(ownerEmail, accountEmail);
    const [current] = await tx
      .select({ json: schema.mailSyncAccounts.hydratePendingIdsJson })
      .from(schema.mailSyncAccounts)
      .where(eq(schema.mailSyncAccounts.id, id))
      .limit(1);
    // A damaged stored list starts the new one empty; applySyncPatch records
    // its raw value before replacing it.
    const stored = readStateJson<string[]>(
      {},
      "hydrate_pending_ids_json",
      current?.json ?? null,
      readIdList,
      [],
    );
    await applySyncPatch(tx, [eq(schema.mailSyncAccounts.id, id)], {
      hydratePendingIds: [...new Set([...stored, ...threadIds])],
    });
  });
}

export async function markThreadsOutOfInboxBeforeSync(
  ownerEmail: string,
  accountEmail: string,
  cutoffSyncedAt: number,
  db: any = getDb(),
): Promise<void> {
  await db
    .update(schema.mailInboxThreads)
    .set({ inInbox: 0, updatedAt: Date.now() })
    .where(
      and(
        eq(schema.mailInboxThreads.ownerEmail, ownerEmail.toLowerCase()),
        eq(schema.mailInboxThreads.accountEmail, accountEmail.toLowerCase()),
        eq(schema.mailInboxThreads.inInbox, 1),
        lt(schema.mailInboxThreads.syncedAt, cutoffSyncedAt),
        lt(schema.mailInboxThreads.updatedAt, cutoffSyncedAt),
      ),
    );
}

// Cap on in-inbox threads per owner+account, newest by latest_date. A full or
// reconcile listing stops at this count, and the trim deletes in-inbox rows past
// it. Archived rows never count against it.
export const INBOX_THREAD_CAP = 2_000;

// How long an archived (in_inbox = 0) row may stay after its last write or
// local mutation. Local-mutation fences only hold until a sync confirms the
// change, and Gmail is the source of truth after this window.
export const ARCHIVED_THREAD_GRACE_MS = 10 * 60_000;

// Deletes archived rows whose last write and local mutation are both older
// than the grace window. Returns the number deleted.
export async function purgeArchivedInboxThreadRows(
  ownerEmail: string,
  accountEmail: string,
  now: number = Date.now(),
  db: any = getDb(),
): Promise<number> {
  const cutoff = now - ARCHIVED_THREAD_GRACE_MS;
  const deleted = await db
    .delete(schema.mailInboxThreads)
    .where(
      and(
        eq(schema.mailInboxThreads.ownerEmail, ownerEmail.toLowerCase()),
        eq(schema.mailInboxThreads.accountEmail, accountEmail.toLowerCase()),
        eq(schema.mailInboxThreads.inInbox, 0),
        lt(schema.mailInboxThreads.updatedAt, cutoff),
        or(
          isNull(schema.mailInboxThreads.localMutationAt),
          lt(schema.mailInboxThreads.localMutationAt, cutoff),
        ),
      ),
    )
    .returning({ id: schema.mailInboxThreads.id });
  return deleted.length;
}

// Keeps the INBOX_THREAD_CAP newest in-inbox rows for one owner+account and
// returns how many were deleted: the in-inbox rows past the first `keep` under
// (latest_date, id) descending.
export async function trimInboxThreadRows(
  ownerEmail: string,
  accountEmail: string,
  keep: number = INBOX_THREAD_CAP,
  db: any = getDb(),
): Promise<number> {
  // One statement, so the overflow set and the delete see the same rows.
  const overflow = db
    .select({ id: schema.mailInboxThreads.id })
    .from(schema.mailInboxThreads)
    .where(
      and(
        eq(schema.mailInboxThreads.ownerEmail, ownerEmail.toLowerCase()),
        eq(schema.mailInboxThreads.accountEmail, accountEmail.toLowerCase()),
        eq(schema.mailInboxThreads.inInbox, 1),
      ),
    )
    .orderBy(
      desc(schema.mailInboxThreads.latestDate),
      desc(schema.mailInboxThreads.id),
    )
    .offset(keep);
  const deleted = await db
    .delete(schema.mailInboxThreads)
    .where(inArray(schema.mailInboxThreads.id, overflow))
    .returning({ id: schema.mailInboxThreads.id });
  return deleted.length;
}

export async function ensureSyncAccountRow(
  ownerEmail: string,
  accountEmail: string,
): Promise<SyncAccountRow> {
  const owner = ownerEmail.toLowerCase();
  const account = accountEmail.toLowerCase();
  const id = rowId(owner, account);
  const now = Date.now();
  await getDb()
    .insert(schema.mailSyncAccounts)
    .values({
      id,
      ownerEmail: owner,
      accountEmail: account,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing({ target: schema.mailSyncAccounts.id });
  const rows = await getDb()
    .select()
    .from(schema.mailSyncAccounts)
    .where(eq(schema.mailSyncAccounts.id, id))
    .limit(1);
  const row = rows[0];
  if (!row)
    throw new Error(`Failed to create mail_sync_accounts row for ${id}`);
  return toSyncAccountRow(row);
}

export type GmailQuotaLane = "interactive" | "incremental" | "backfill";

// ponytail: fixed windows can burst across boundaries; switch to a token bucket if that becomes observable.
const GMAIL_QUOTA_WINDOW_MS = 60_000;
const GMAIL_QUOTA_UNITS_PER_MINUTE = 6_000;
const GMAIL_BACKGROUND_UNITS_PER_MINUTE = 3_000;
const GMAIL_BACKFILL_UNITS_PER_MINUTE = 2_000;

export async function reserveGmailQuota(
  ownerEmail: string,
  accountEmail: string,
  units: number,
  lane: GmailQuotaLane,
  now = Date.now(),
): Promise<{ retryAfterMs: number; quotaCooldownAttempts: number }> {
  if (!Number.isSafeInteger(units) || units < 0) {
    throw new Error(`Invalid Gmail quota cost: ${units}`);
  }
  if (units === 0) return { retryAfterMs: 0, quotaCooldownAttempts: 0 };
  const laneLimit =
    lane === "interactive"
      ? GMAIL_QUOTA_UNITS_PER_MINUTE
      : lane === "backfill"
        ? GMAIL_BACKFILL_UNITS_PER_MINUTE
        : GMAIL_BACKGROUND_UNITS_PER_MINUTE;
  if (units > laneLimit) {
    throw new Error(`Gmail quota request exceeds the ${lane} lane limit`);
  }

  const budgets = schema.mailGmailQuotaBudgets;
  const owner = ownerEmail.toLowerCase();
  const account = accountEmail.toLowerCase();
  const id = account;
  const expired = sql`(${budgets.quotaWindowStartedAt} = 0 OR ${budgets.quotaWindowStartedAt} <= ${now - GMAIL_QUOTA_WINDOW_MS})`;
  const used = sql`CASE WHEN ${expired} THEN 0 ELSE ${budgets.quotaUnitsUsed} END`;
  const backgroundUsed = sql`CASE WHEN ${expired} THEN 0 ELSE ${budgets.quotaBackgroundUnitsUsed} END`;
  const backfillUsed = sql`CASE WHEN ${expired} THEN 0 ELSE ${budgets.quotaBackfillUnitsUsed} END`;
  const backgroundLane = lane !== "interactive";
  const backfillLane = lane === "backfill";
  const rows = await getDb()
    .insert(budgets)
    .values({
      id,
      ownerEmail: owner,
      accountEmail: account,
      quotaWindowStartedAt: now,
      quotaUnitsUsed: units,
      quotaBackgroundUnitsUsed: backgroundLane ? units : 0,
      quotaBackfillUnitsUsed: backfillLane ? units : 0,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: budgets.id,
      set: {
        ownerEmail: owner,
        accountEmail: account,
        quotaWindowStartedAt: sql`CASE WHEN ${expired} THEN ${now} ELSE ${budgets.quotaWindowStartedAt} END`,
        quotaUnitsUsed: sql`CASE WHEN ${expired} THEN ${units} ELSE ${budgets.quotaUnitsUsed} + ${units} END`,
        quotaBackgroundUnitsUsed: sql`CASE WHEN ${expired} THEN ${backgroundLane ? units : 0} ELSE ${budgets.quotaBackgroundUnitsUsed} + ${backgroundLane ? units : 0} END`,
        quotaBackfillUnitsUsed: sql`CASE WHEN ${expired} THEN ${backfillLane ? units : 0} ELSE ${budgets.quotaBackfillUnitsUsed} + ${backfillLane ? units : 0} END`,
        quotaCooldownUntil: sql`CASE WHEN ${budgets.quotaCooldownUntil} <= ${now} THEN NULL ELSE ${budgets.quotaCooldownUntil} END`,
        updatedAt: now,
      },
      setWhere: and(
        or(
          isNull(budgets.quotaCooldownUntil),
          lte(budgets.quotaCooldownUntil, now),
        ),
        sql`${used} + ${units} <= ${GMAIL_QUOTA_UNITS_PER_MINUTE}`,
        ...(backgroundLane
          ? [
              sql`${backgroundUsed} + ${units} <= ${GMAIL_BACKGROUND_UNITS_PER_MINUTE}`,
            ]
          : []),
        ...(backfillLane
          ? [
              sql`${backfillUsed} + ${units} <= ${GMAIL_BACKFILL_UNITS_PER_MINUTE}`,
            ]
          : []),
      ),
    })
    .returning({ quotaCooldownAttempts: budgets.quotaCooldownAttempts });
  if (rows.length > 0) {
    return {
      retryAfterMs: 0,
      quotaCooldownAttempts: rows[0].quotaCooldownAttempts,
    };
  }

  const current = await getDb()
    .select({
      quotaWindowStartedAt: budgets.quotaWindowStartedAt,
      quotaCooldownUntil: budgets.quotaCooldownUntil,
      quotaCooldownAttempts: budgets.quotaCooldownAttempts,
    })
    .from(budgets)
    .where(eq(budgets.id, id))
    .limit(1);
  const row = current[0];
  if (!row) throw new Error(`Missing Gmail quota budget row for ${id}`);
  if (row.quotaCooldownUntil != null && row.quotaCooldownUntil > now) {
    return {
      retryAfterMs: row.quotaCooldownUntil - now,
      quotaCooldownAttempts: row.quotaCooldownAttempts,
    };
  }
  return {
    retryAfterMs: Math.max(
      1,
      row.quotaWindowStartedAt + GMAIL_QUOTA_WINDOW_MS - now,
    ),
    quotaCooldownAttempts: row.quotaCooldownAttempts,
  };
}

export async function recordGmailQuotaCooldown(
  ownerEmail: string,
  accountEmail: string,
  retryAfterMs: number | undefined,
  now = Date.now(),
): Promise<number> {
  const budgets = schema.mailGmailQuotaBudgets;
  const owner = ownerEmail.toLowerCase();
  const account = accountEmail.toLowerCase();
  const id = account;
  const retryAfter = Math.max(0, Math.ceil(retryAfterMs ?? 0));
  const jitter = 1 + Math.random();
  const remainingWindow = sql`GREATEST(1, ${budgets.quotaWindowStartedAt} + ${GMAIL_QUOTA_WINDOW_MS} - ${now})`;
  const exponentialDelay = sql`(LEAST(60000, 1000 * POWER(2, LEAST(${budgets.quotaCooldownAttempts}, 6))) * ${jitter})::bigint`;
  const cooldownDelay = sql`GREATEST(${retryAfter}, ${remainingWindow}) + ${exponentialDelay}`;
  const rows = await getDb()
    .insert(budgets)
    .values({
      id,
      ownerEmail: owner,
      accountEmail: account,
      quotaWindowStartedAt: now,
      quotaCooldownUntil: now + retryAfter + Math.ceil(1_000 * jitter),
      quotaCooldownAttempts: 1,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: budgets.id,
      set: {
        ownerEmail: owner,
        accountEmail: account,
        quotaCooldownUntil: sql`GREATEST(COALESCE(${budgets.quotaCooldownUntil}, 0), ${now} + (${cooldownDelay})::bigint)`,
        quotaCooldownAttempts: sql`${budgets.quotaCooldownAttempts} + 1`,
        updatedAt: now,
      },
    })
    .returning({ quotaCooldownUntil: budgets.quotaCooldownUntil });
  const until = rows[0]?.quotaCooldownUntil;
  if (until == null)
    throw new Error(`Failed to record Gmail cooldown for ${id}`);
  return until - now;
}

export async function clearGmailQuotaCooldownAfterSuccess(
  accountEmail: string,
  now = Date.now(),
): Promise<void> {
  const budgets = schema.mailGmailQuotaBudgets;
  await getDb()
    .update(budgets)
    .set({ quotaCooldownUntil: null, quotaCooldownAttempts: 0, updatedAt: now })
    .where(
      and(
        eq(budgets.id, accountEmail.toLowerCase()),
        sql`${budgets.quotaCooldownAttempts} > 0`,
        or(
          isNull(budgets.quotaCooldownUntil),
          lte(budgets.quotaCooldownUntil, now),
        ),
      ),
    );
}

/**
 * Active cooldown deadline per account; accounts not cooling down are absent.
 * Scope by account ids, or by owner for a single indexed read on a hot path.
 */
export async function readGmailQuotaCooldowns(
  scope: { accountEmails: readonly string[] } | { ownerEmail: string },
  now = Date.now(),
): Promise<Map<string, number>> {
  const budgets = schema.mailGmailQuotaBudgets;
  let target;
  if ("ownerEmail" in scope) {
    target = eq(budgets.ownerEmail, scope.ownerEmail.toLowerCase());
  } else {
    const ids = [
      ...new Set(scope.accountEmails.map((email) => email.toLowerCase())),
    ];
    if (ids.length === 0) return new Map();
    target = inArray(budgets.id, ids);
  }
  const rows = await getDb()
    .select({
      accountEmail: budgets.accountEmail,
      quotaCooldownUntil: budgets.quotaCooldownUntil,
    })
    .from(budgets)
    .where(and(target, gt(budgets.quotaCooldownUntil, now)));
  const cooldowns = new Map<string, number>();
  for (const row of rows) {
    if (row.quotaCooldownUntil != null) {
      cooldowns.set(row.accountEmail.toLowerCase(), row.quotaCooldownUntil);
    }
  }
  return cooldowns;
}

export type GmailTokenAccount = {
  ownerEmail: string;
  accountEmail: string;
  expiresAt: number;
};

export async function saveGmailTokenAccount(
  tokenHash: string,
  account: GmailTokenAccount,
  now = Date.now(),
): Promise<void> {
  const tokens = schema.mailGmailTokenAccounts;
  const values = {
    ownerEmail: account.ownerEmail.toLowerCase(),
    accountEmail: account.accountEmail.toLowerCase(),
    expiresAt: account.expiresAt,
  };
  await getDb()
    .insert(tokens)
    .values({ tokenHash, ...values, createdAt: now })
    .onConflictDoUpdate({ target: tokens.tokenHash, set: values });
  // Rows only matter while their token is live; prune here, where they grow.
  await getDb().delete(tokens).where(lt(tokens.expiresAt, now));
}

export async function readGmailTokenAccount(
  tokenHash: string,
  now = Date.now(),
): Promise<GmailTokenAccount | undefined> {
  const tokens = schema.mailGmailTokenAccounts;
  const rows = await getDb()
    .select({
      ownerEmail: tokens.ownerEmail,
      accountEmail: tokens.accountEmail,
      expiresAt: tokens.expiresAt,
    })
    .from(tokens)
    .where(and(eq(tokens.tokenHash, tokenHash), gt(tokens.expiresAt, now)))
    .limit(1);
  return rows[0];
}

export class SyncClaimLostError extends Error {
  constructor(accountEmail: string) {
    super(`Sync claim for ${accountEmail} was lost to another worker`);
    this.name = "SyncClaimLostError";
  }
}

export async function withSyncClaim<T>(
  ownerEmail: string,
  accountEmail: string,
  claimId: string,
  write: (tx: any) => Promise<T>,
): Promise<T> {
  return getDb().transaction(async (tx: any) => {
    const rows = await tx
      .select({ syncClaimId: schema.mailSyncAccounts.syncClaimId })
      .from(schema.mailSyncAccounts)
      .where(eq(schema.mailSyncAccounts.id, rowId(ownerEmail, accountEmail)))
      .for("update")
      .limit(1);
    if (rows[0]?.syncClaimId !== claimId)
      throw new SyncClaimLostError(accountEmail);

    return write(tx);
  });
}

export async function claimSyncAccount(
  ownerEmail: string,
  accountEmail: string,
  claimTtlMs: number,
): Promise<{ claimId: string; row: SyncAccountRow } | null> {
  const owner = ownerEmail.toLowerCase();
  const account = accountEmail.toLowerCase();
  const claimId = crypto.randomUUID();
  const now = Date.now();
  const staleBefore = now - claimTtlMs;
  const rows = await getDb()
    .update(schema.mailSyncAccounts)
    .set({
      syncClaimId: claimId,
      syncClaimedAt: now,
      status: "syncing",
      updatedAt: now,
    })
    .where(
      and(
        eq(schema.mailSyncAccounts.id, rowId(owner, account)),
        ne(schema.mailSyncAccounts.status, "needs_reauth"),
        or(
          isNull(schema.mailSyncAccounts.syncClaimId),
          lt(schema.mailSyncAccounts.syncClaimedAt, staleBefore),
        ),
      ),
    )
    .returning();
  const row = rows[0];
  return row ? { claimId, row: toSyncAccountRow(row) } : null;
}

/** Reconnecting hands the account a fresh credential: let sync try again. */
export async function clearSyncAccountReauth(
  ownerEmail: string,
  accountEmail: string,
): Promise<void> {
  await getDb()
    .update(schema.mailSyncAccounts)
    .set({ status: "idle", lastError: null, updatedAt: Date.now() })
    .where(
      and(
        eq(schema.mailSyncAccounts.id, rowId(ownerEmail, accountEmail)),
        or(
          eq(schema.mailSyncAccounts.status, "needs_reauth"),
          eq(schema.mailSyncAccounts.status, "error"),
        ),
      ),
    );
}

export async function releaseSyncAccount(
  ownerEmail: string,
  accountEmail: string,
  claimId: string,
  status: SyncAccountRow["status"],
): Promise<void> {
  await getDb()
    .update(schema.mailSyncAccounts)
    .set({
      syncClaimId: null,
      syncClaimedAt: null,
      status,
      updatedAt: Date.now(),
    })
    .where(
      and(
        eq(schema.mailSyncAccounts.id, rowId(ownerEmail, accountEmail)),
        eq(schema.mailSyncAccounts.syncClaimId, claimId),
      ),
    );
}

export type SyncAccountPatch = Partial<{
  historyId: string | null;
  archiveHistoryId: string | null;
  historyPending: boolean;
  fullSyncPageToken: string | null;
  fullSyncHistoryId: string | null;
  fullSyncStartedAt: number | null;
  fullSyncPhase: "reconcile" | null;
  fullSyncReconcilePageToken: string | null;
  fullSyncReconcilePendingIds: string[] | null;
  fullSyncReconcilePasses: number;
  fullSyncListedCount: number;
  archivePendingIds: string[] | null;
  hydratePendingIds: string[] | null;
  degraded: SyncDegraded | null;
  corrupt: SyncCorrupt | null;
  inboxCapped: boolean | null;
  archiveHistoryPending: boolean | null;
  status: SyncAccountRow["status"];
  lastError: string | null;
  lastSyncedAt: number | null;
  lastPushGeneration: number;
  syncClaimId: string | null;
  syncClaimedAt: number | null;
  labels: CachedGmailLabel[];
  labelsUpdatedAt: number;
}>;

export async function recordInboxPushInvalidation(
  ownerEmail: string,
  accountEmail: string,
): Promise<void> {
  await getDb()
    .insert(schema.mailInboxPushInvalidations)
    .values({
      id: rowId(ownerEmail, accountEmail),
      ownerEmail: ownerEmail.toLowerCase(),
      accountEmail: accountEmail.toLowerCase(),
      generation: 1,
    })
    .onConflictDoUpdate({
      target: schema.mailInboxPushInvalidations.id,
      set: {
        generation: sql`${schema.mailInboxPushInvalidations.generation} + 1`,
      },
    });
}

export async function readInboxPushGeneration(
  ownerEmail: string,
  accountEmail: string,
): Promise<number> {
  const rows = await getDb()
    .select({ generation: schema.mailInboxPushInvalidations.generation })
    .from(schema.mailInboxPushInvalidations)
    .where(
      and(
        eq(
          schema.mailInboxPushInvalidations.ownerEmail,
          ownerEmail.toLowerCase(),
        ),
        eq(
          schema.mailInboxPushInvalidations.accountEmail,
          accountEmail.toLowerCase(),
        ),
      ),
    );
  return rows.reduce((total, row) => total + row.generation, 0);
}

// Sync-state columns a patch can overwrite, with how to tell a readable stored
// value from a damaged one. Every write to them goes through applySyncPatch,
// which records a damaged value in sync_corrupt_json before replacing it, so no
// writer (full sync, reconcile, incremental, retention, append) can erase the
// evidence.
const GUARDED_STATE: ReadonlyArray<{
  key: keyof SyncAccountPatch;
  column: string;
  field:
    | "historyId"
    | "archiveHistoryId"
    | "labelsJson"
    | "fullSyncReconcilePendingIdsJson"
    | "archivePendingIdsJson"
    | "hydratePendingIdsJson"
    | "syncDegradedJson";
  readable: (raw: string) => boolean;
}> = [
  {
    key: "historyId",
    column: "history_id",
    field: "historyId",
    readable: (raw) => HISTORY_ID.test(raw),
  },
  {
    key: "archiveHistoryId",
    column: "archive_history_id",
    field: "archiveHistoryId",
    readable: (raw) => HISTORY_ID.test(raw),
  },
  {
    key: "labels",
    column: "labels_json",
    field: "labelsJson",
    readable: (raw) => isReadableJson(raw, (v) => Array.isArray(v)),
  },
  {
    key: "fullSyncReconcilePendingIds",
    column: "full_sync_reconcile_pending_ids_json",
    field: "fullSyncReconcilePendingIdsJson",
    readable: (raw) => isReadableJson(raw, (v) => readIdList(v) !== null),
  },
  {
    key: "archivePendingIds",
    column: "archive_pending_ids_json",
    field: "archivePendingIdsJson",
    readable: (raw) => isReadableJson(raw, (v) => readIdList(v) !== null),
  },
  {
    key: "hydratePendingIds",
    column: "hydrate_pending_ids_json",
    field: "hydratePendingIdsJson",
    readable: (raw) => isReadableJson(raw, (v) => readIdList(v) !== null),
  },
  {
    key: "degraded",
    column: "sync_degraded_json",
    field: "syncDegradedJson",
    readable: (raw) => isReadableJson(raw, (v) => readDegraded(v) !== null),
  },
];

function isReadableJson(raw: string, ok: (parsed: unknown) => boolean) {
  try {
    return ok(JSON.parse(raw));
  } catch {
    // coercion-ok: false marks the value damaged; applySyncPatch records it as corrupt evidence
    return false;
  }
}

function buildSyncSet(patch: SyncAccountPatch): Record<string, unknown> {
  const { labels, ...rest } = patch;
  const set: Record<string, unknown> = { ...rest, updatedAt: Date.now() };
  if (labels !== undefined) set.labelsJson = JSON.stringify(labels);
  if (patch.historyPending !== undefined) {
    set.historyPending = patch.historyPending ? 1 : 0;
  }
  if (patch.inboxCapped !== undefined) {
    set.inboxCapped = patch.inboxCapped ? 1 : null;
  }
  if (patch.fullSyncReconcilePendingIds !== undefined) {
    set.fullSyncReconcilePendingIdsJson = patch.fullSyncReconcilePendingIds
      ? JSON.stringify(patch.fullSyncReconcilePendingIds)
      : null;
    delete set.fullSyncReconcilePendingIds;
  }
  if (patch.archivePendingIds !== undefined) {
    set.archivePendingIdsJson =
      patch.archivePendingIds && patch.archivePendingIds.length > 0
        ? JSON.stringify(patch.archivePendingIds)
        : null;
    delete set.archivePendingIds;
  }
  if (patch.corrupt !== undefined) {
    // Only a resync passes this (null): it is the one thing allowed to drop
    // the evidence.
    set.syncCorruptJson =
      patch.corrupt && Object.keys(patch.corrupt).length > 0
        ? JSON.stringify(patch.corrupt)
        : null;
    delete set.corrupt;
  }
  if (patch.archiveHistoryPending !== undefined) {
    set.archiveHistoryPending = patch.archiveHistoryPending ? 1 : null;
  }
  if (patch.degraded !== undefined) {
    set.syncDegradedJson =
      patch.degraded &&
      (patch.degraded.hydrate.length > 0 || patch.degraded.verify.length > 0)
        ? JSON.stringify(patch.degraded)
        : null;
    delete set.degraded;
  }
  if (patch.hydratePendingIds !== undefined) {
    set.hydratePendingIdsJson =
      patch.hydratePendingIds && patch.hydratePendingIds.length > 0
        ? JSON.stringify(patch.hydratePendingIds)
        : null;
    delete set.hydratePendingIds;
  }
  return set;
}

// The one write path for mail_sync_accounts sync state. Inside the caller's
// transaction it reads the columns the patch is about to overwrite and folds
// any damaged value into sync_corrupt_json first.
async function applySyncPatch(
  db: any,
  conditions: any[],
  patch: SyncAccountPatch,
): Promise<boolean> {
  const set = buildSyncSet(patch);
  const touched =
    patch.corrupt === undefined
      ? GUARDED_STATE.filter(({ key }) => patch[key] !== undefined)
      : [];
  if (touched.length > 0) {
    const [current] = await db
      .select({
        syncCorruptJson: schema.mailSyncAccounts.syncCorruptJson,
        ...Object.fromEntries(
          touched.map(({ field }) => [field, schema.mailSyncAccounts[field]]),
        ),
      })
      .from(schema.mailSyncAccounts)
      .where(and(...conditions))
      .for("update")
      .limit(1);
    if (!current) return false;
    const corrupt = readCorruptRecord(current.syncCorruptJson ?? null);
    for (const { field, column, readable } of touched) {
      const raw = current[field];
      if (raw !== null && raw !== undefined && !readable(raw)) {
        corrupt[column] = raw.slice(0, CORRUPT_RAW_MAX);
      }
    }
    if (Object.keys(corrupt).length > 0) {
      set.syncCorruptJson = JSON.stringify(corrupt);
    }
  }
  const rows = await db
    .update(schema.mailSyncAccounts)
    .set(set)
    .where(and(...conditions))
    .returning({ id: schema.mailSyncAccounts.id });
  return rows.length > 0;
}

export async function patchSyncAccount(
  ownerEmail: string,
  accountEmail: string,
  patch: SyncAccountPatch,
  opts?: { claimId?: string },
): Promise<boolean> {
  const conditions = [
    eq(schema.mailSyncAccounts.id, rowId(ownerEmail, accountEmail)),
  ];
  if (opts?.claimId) {
    conditions.push(eq(schema.mailSyncAccounts.syncClaimId, opts.claimId));
  }
  const guarded =
    patch.corrupt === undefined &&
    GUARDED_STATE.some(({ key }) => patch[key] !== undefined);
  return guarded
    ? getDb().transaction((tx: any) => applySyncPatch(tx, conditions, patch))
    : applySyncPatch(getDb(), conditions, patch);
}

export async function resetSyncAccountProgress(
  ownerEmail: string,
  accountEmail: string,
  opts?: { claimId?: string },
): Promise<boolean> {
  return patchSyncAccount(
    ownerEmail,
    accountEmail,
    {
      historyId: null,
      archiveHistoryId: null,
      historyPending: false,
      fullSyncPageToken: null,
      fullSyncHistoryId: null,
      fullSyncStartedAt: null,
      fullSyncPhase: null,
      fullSyncReconcilePageToken: null,
      fullSyncReconcilePendingIds: null,
      fullSyncReconcilePasses: 0,
      fullSyncListedCount: 0,
      archivePendingIds: null,
      hydratePendingIds: null,
      degraded: null,
      corrupt: null,
      inboxCapped: null,
      archiveHistoryPending: null,
      status: "idle",
      lastError: null,
      syncClaimId: null,
      syncClaimedAt: null,
    },
    opts,
  );
}
