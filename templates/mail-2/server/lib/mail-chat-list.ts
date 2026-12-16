import { createHash } from "node:crypto";

import { getAppBasePath } from "@agent-native/core/server";
import {
  and,
  asc,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  lt,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import type {
  InboxThreadItem,
  InboxThreadSender,
} from "../../shared/inbox-threads.js";
import type { MailAutomation } from "../../shared/mail-automation.js";
import {
  mailChatThreadUrl,
  type MailChatThread,
} from "../../shared/mail-chat-list.js";
import type { MailSyncThread } from "../../shared/mail-local-types.js";
import { priorityStatus } from "../../shared/mail-priority.js";
import { includesWordBounded } from "../../shared/mail-search-tokens.js";
import {
  deriveRecipientSuggestions,
  type RecipientSuggestion,
} from "../../shared/recipient-suggestions.js";
import { getDb } from "../db/index.js";
import { mailInboxThreads, mailThreadMetadataCache } from "../db/schema.js";
import { readDurableThreadMetadata } from "./gmail-thread-metadata-cache.js";
import {
  importantPartitionSql,
  otherPartitionSql,
} from "./mail-important-partition-sql.js";
import { readMailSplitSettings } from "./mail-split-settings.js";

const SNIPPET_CHARS = 240;
const SUBJECT_CHARS = 300;
const MAX_LABELS = 20;
const MAX_TERMS = 8;
const DAY_MS = 86_400_000;
// The per-thread cache rows the live sync most recently wrote. Bounded: chat
// questions are about recent mail, and a full-account scan is not.
const THREAD_CACHE_CANDIDATES = 400;
const THREAD_CACHE_DELETED = "__mail2_thread_metadata_deleted__";
const THREAD_CACHE_INVALIDATED = "__mail2_thread_metadata_invalidated__";

export class MailChatCursorError extends Error {
  readonly errorCode = "gmail_invalid_cursor";
  readonly statusCode = 400;
  constructor() {
    super("This page cursor is no longer valid. Start the list again.");
  }
}

type Clause =
  | { kind: "text"; value: string }
  | { kind: "from" | "to" | "subject"; value: string }
  | { kind: "flag"; value: "unread" | "read" | "starred" | "important" }
  | { kind: "after" | "before"; at: number };

export type ParsedMirrorQuery =
  | { satisfiable: true; clauses: Clause[]; hasText: boolean }
  | { satisfiable: false };

const UNSATISFIABLE: ParsedMirrorQuery = { satisfiable: false };

function parseDate(value: string): number | null {
  const match = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(value);
  if (!match) return null;
  const at = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isFinite(at) ? at : null;
}

function parseAge(value: string): number | null {
  const match = /^(\d{1,4})([hdwmy])$/i.exec(value);
  if (!match) return null;
  const unit = {
    h: DAY_MS / 24,
    d: DAY_MS,
    w: 7 * DAY_MS,
    m: 30 * DAY_MS,
    y: 365 * DAY_MS,
  }[match[2]!.toLowerCase() as "h" | "d" | "w" | "m" | "y"];
  return Number(match[1]) * unit;
}

/**
 * Whether the mirror can answer a Gmail-style query. It handles words, quoted
 * phrases, from:/to:/subject:, is:unread|read|starred|important, in:inbox,
 * newer_than:/older_than: and after:/before:. Anything else (OR, grouping,
 * negation, label:, has:, category:) is unsatisfiable here and goes to Gmail,
 * so a partial reading never narrows the answer silently.
 */
export function parseMirrorQuery(
  query: string | undefined,
  now: number = Date.now(),
  accountEmail?: string,
): ParsedMirrorQuery {
  const text = query?.trim() ?? "";
  if (!text) return { satisfiable: true, clauses: [], hasText: false };
  if (/[(){}]/.test(text)) return UNSATISFIABLE;
  const clauses: Clause[] = [];
  const token = /(-?)(?:([A-Za-z_]+):)?(?:"([^"]*)"|(\S+))/g;
  for (const match of text.matchAll(token)) {
    const [, negated, operator, quoted, bare] = match;
    const value = (quoted ?? bare ?? "").trim();
    if (
      negated &&
      operator?.toLowerCase() === "in" &&
      /^(?:draft|drafts|chat|chats|spam|trash)$/i.test(value)
    )
      continue;
    if (negated || !value) return UNSATISFIABLE;
    if (!operator) {
      if (!quoted && /^[A-Za-z_]+:$/.test(value)) return UNSATISFIABLE;
      if (!quoted && /^(?:OR|AND)$/.test(value)) {
        if (value === "AND") continue;
        return UNSATISFIABLE;
      }
      clauses.push({ kind: "text", value });
      continue;
    }
    switch (operator.toLowerCase()) {
      case "from":
      case "to":
      case "subject": {
        const kind = operator.toLowerCase() as "from" | "to" | "subject";
        clauses.push({
          kind,
          value:
            kind === "to" && value.toLowerCase() === "me" && accountEmail
              ? accountEmail
              : value,
        });
        break;
      }
      case "is": {
        const flag = value.toLowerCase();
        if (!["unread", "read", "starred", "important"].includes(flag))
          return UNSATISFIABLE;
        clauses.push({ kind: "flag", value: flag as "unread" });
        break;
      }
      case "in":
        if (value.toLowerCase() !== "inbox") return UNSATISFIABLE;
        break;
      case "newer_than":
      case "older_than": {
        const age = parseAge(value);
        if (age === null) return UNSATISFIABLE;
        clauses.push(
          operator.toLowerCase() === "newer_than"
            ? { kind: "after", at: now - age }
            : { kind: "before", at: now - age },
        );
        break;
      }
      case "after":
      case "before": {
        const at = parseDate(value);
        if (at === null) return UNSATISFIABLE;
        clauses.push({
          kind: operator.toLowerCase() as "after" | "before",
          at,
        });
        break;
      }
      default:
        return UNSATISFIABLE;
    }
  }
  if (clauses.length > MAX_TERMS) return UNSATISFIABLE;
  return {
    satisfiable: true,
    clauses,
    hasText: clauses.some((clause) =>
      ["text", "from", "to", "subject"].includes(clause.kind),
    ),
  };
}

function like(value: string): string {
  return `%${value.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

function clauseCondition(clause: Clause): SQL {
  switch (clause.kind) {
    case "text": {
      const pattern = like(clause.value);
      return or(
        ilike(mailInboxThreads.subject, pattern),
        ilike(mailInboxThreads.snippet, pattern),
        ilike(mailInboxThreads.fromName, pattern),
        ilike(mailInboxThreads.fromEmail, pattern),
      )!;
    }
    case "from": {
      const pattern = like(clause.value);
      return or(
        ilike(mailInboxThreads.fromEmail, pattern),
        ilike(mailInboxThreads.fromName, pattern),
      )!;
    }
    case "to":
      return sql`${mailInboxThreads.toEmails}::text ILIKE ${like(clause.value)}`;
    case "subject":
      return ilike(mailInboxThreads.subject, like(clause.value));
    case "flag":
      return clause.value === "unread"
        ? eq(mailInboxThreads.isUnread, true)
        : clause.value === "read"
          ? eq(mailInboxThreads.isUnread, false)
          : clause.value === "starred"
            ? eq(mailInboxThreads.isStarred, true)
            : importantPartitionSql();
    case "after":
      return gt(mailInboxThreads.latestDate, clause.at);
    case "before":
      return lt(mailInboxThreads.latestDate, clause.at);
  }
}

function fingerprint(split: string | null, query: string): string {
  return createHash("sha256")
    .update(JSON.stringify([split, query.trim()]))
    .digest("hex")
    .slice(0, 16);
}

type MirrorCursor = {
  owner: string;
  account: string;
  fp: string;
  date: number;
  id: string;
};

export function encodeMirrorCursor(cursor: MirrorCursor): string {
  return `m:${Buffer.from(JSON.stringify({ v: 1, ...cursor })).toString("base64url")}`;
}

/** A cursor only resumes the exact owner, account, split and query it came from. */
export function decodeMirrorCursor(
  value: string,
  scope: { owner: string; account: string; fp: string },
): MirrorCursor {
  try {
    const parsed = JSON.parse(
      Buffer.from(value.replace(/^m:/, ""), "base64url").toString("utf8"),
    ) as Partial<MirrorCursor> & { v?: number };
    if (
      parsed.v !== 1 ||
      parsed.owner !== scope.owner ||
      parsed.account !== scope.account ||
      parsed.fp !== scope.fp ||
      typeof parsed.date !== "number" ||
      typeof parsed.id !== "string" ||
      !parsed.id
    ) {
      throw new MailChatCursorError();
    }
    return {
      owner: parsed.owner,
      account: parsed.account,
      fp: parsed.fp,
      date: parsed.date,
      id: parsed.id,
    };
  } catch {
    throw new MailChatCursorError();
  }
}

async function excludedSplitLabels(
  ownerEmail: string,
  accountEmail: string,
): Promise<string[]> {
  const settings = await readMailSplitSettings(ownerEmail, accountEmail);
  const labels = new Set<string>();
  for (const split of settings?.splits ?? []) {
    if (split.isDisabled || split.leaveThreadsInImportantOther) continue;
    if (split.type !== "custom" && split.type !== "reminders") continue;
    for (const label of split.labelIds) labels.add(label);
  }
  return [...labels];
}

export type MirrorQueryResult =
  | { ok: false }
  | {
      ok: true;
      threads: MailChatThread[];
      nextCursor: string | null;
      hasText: boolean;
      /** Newest write among the rows answered from; null when unknown. */
      syncedAt: number | null;
    };

type CandidateRow = {
  threadId: string;
  fromName: string;
  fromEmail: string;
  senders?: InboxThreadSender[];
  toEmails: string[];
  subject: string;
  snippet: string;
  latestDate: number;
  isUnread: boolean;
  isStarred: boolean;
  isImportant: boolean;
  classification?: MailAutomation | null;
  priorityReason?: string | null;
  labelIds: string[];
  messageCount: number;
  item?: InboxThreadItem;
};

function includesText(haystack: string, needle: string): boolean {
  return haystack.toLowerCase().includes(needle.toLowerCase());
}

function rowMatches(row: CandidateRow, clause: Clause): boolean {
  switch (clause.kind) {
    case "text":
      return (
        [row.subject, row.snippet, row.fromName, row.fromEmail].some((field) =>
          includesText(field, clause.value),
        ) ||
        (row.senders ?? []).some(
          (sender) =>
            includesText(sender.name, clause.value) ||
            includesText(sender.email, clause.value),
        )
      );
    case "from":
      return (
        includesText(row.fromEmail, clause.value) ||
        includesText(row.fromName, clause.value) ||
        (row.senders ?? []).some(
          (sender) =>
            includesText(sender.email, clause.value) ||
            includesText(sender.name, clause.value),
        )
      );
    case "to":
      return row.toEmails.some((email) => includesText(email, clause.value));
    case "subject":
      return includesWordBounded(
        row.subject.toLowerCase(),
        clause.value.toLowerCase(),
      );
    case "flag":
      return clause.value === "unread"
        ? row.isUnread
        : clause.value === "read"
          ? !row.isUnread
          : clause.value === "starred"
            ? row.isStarred
            : row.isImportant;
    case "after":
      return row.latestDate > clause.at;
    case "before":
      return row.latestDate < clause.at;
  }
}

/**
 * Inbox threads from the per-thread cache the background sync writes beside
 * mail2_inbox_threads. It is read first because it carries snippets, which the
 * inbox rows store blank; the inbox rows are the fallback. Store only: no
 * provider call is made here.
 */
async function readThreadCacheCandidates(
  ownerEmail: string,
  accountEmail: string,
): Promise<{
  rows: CandidateRow[];
  syncedAt: number | null;
  truncated: boolean;
  invalidatedThreadIds: string[];
}> {
  const stored = await getDb()
    .select({
      threadId: mailThreadMetadataCache.threadId,
      payload: mailThreadMetadataCache.payload,
      updatedAt: mailThreadMetadataCache.updatedAt,
      sortedImportant: sql<boolean | null>`${importantPartitionSql()}`,
      priorityReason: mailInboxThreads.priorityReason,
      hasMirrorRow: sql<boolean>`${mailInboxThreads.threadId} IS NOT NULL`,
    })
    .from(mailThreadMetadataCache)
    .leftJoin(
      mailInboxThreads,
      and(
        eq(mailInboxThreads.ownerEmail, mailThreadMetadataCache.ownerEmail),
        eq(mailInboxThreads.accountEmail, mailThreadMetadataCache.accountEmail),
        eq(mailInboxThreads.threadId, mailThreadMetadataCache.threadId),
        eq(mailInboxThreads.historyId, mailThreadMetadataCache.historyId),
      ),
    )
    .where(
      and(
        eq(mailThreadMetadataCache.ownerEmail, ownerEmail),
        eq(mailThreadMetadataCache.accountEmail, accountEmail),
      ),
    )
    .orderBy(desc(mailThreadMetadataCache.updatedAt))
    .limit(THREAD_CACHE_CANDIDATES);
  const rows: CandidateRow[] = [];
  const invalidatedThreadIds: string[] = [];
  for (const entry of stored) {
    if (entry.payload === THREAD_CACHE_DELETED) continue;
    if (entry.payload === THREAD_CACHE_INVALIDATED) {
      invalidatedThreadIds.push(entry.threadId);
      continue;
    }
    let thread: MailSyncThread;
    try {
      thread = JSON.parse(entry.payload) as MailSyncThread;
    } catch {
      continue;
    }
    const item = thread?.item;
    const labels = Array.isArray(item?.labels) ? item.labels : [];
    if (
      !item?.threadId ||
      !labels.includes("INBOX") ||
      labels.includes("TRASH") ||
      labels.includes("SPAM")
    )
      continue;
    const latestDate = Date.parse(item.date);
    if (!Number.isFinite(latestDate)) continue;
    rows.push({
      threadId: item.threadId,
      fromName: item.from ?? "",
      fromEmail: item.fromEmail ?? "",
      ...(Array.isArray(item.senders) ? { senders: item.senders } : {}),
      toEmails: item.toEmails ?? [],
      subject: item.subject ?? "",
      snippet: item.snippet ?? "",
      latestDate,
      isUnread: item.isUnread === true,
      isStarred: item.isStarred === true,
      isImportant: entry.hasMirrorRow
        ? entry.sortedImportant === true
        : thread.classification === "personal" ||
          (thread.classification === "automated" &&
            labels.includes("CATEGORY_PERSONAL")) ||
          (thread.classification === undefined && labels.includes("IMPORTANT")),
      classification: thread.classification ?? null,
      priorityReason: entry.priorityReason,
      labelIds: labels,
      messageCount: item.messageCount ?? 1,
      item,
    });
  }
  return {
    rows,
    syncedAt: stored[0]?.updatedAt ?? null,
    truncated: stored.length >= THREAD_CACHE_CANDIDATES,
    invalidatedThreadIds,
  };
}

async function readMirrorRowsByThreadIds(input: {
  ownerEmail: string;
  accountEmail: string;
  threadIds: readonly string[];
}): Promise<CandidateRow[]> {
  if (input.threadIds.length === 0) return [];
  const rows = await getDb()
    .select({
      threadId: mailInboxThreads.threadId,
      fromName: mailInboxThreads.fromName,
      fromEmail: mailInboxThreads.fromEmail,
      toEmails: mailInboxThreads.toEmails,
      subject: mailInboxThreads.subject,
      snippet: mailInboxThreads.snippet,
      latestDate: mailInboxThreads.latestDate,
      isUnread: mailInboxThreads.isUnread,
      isStarred: mailInboxThreads.isStarred,
      isImportant: sql<boolean>`coalesce(${importantPartitionSql()}, false)`,
      classification: mailInboxThreads.classification,
      priorityReason: mailInboxThreads.priorityReason,
      labelIds: mailInboxThreads.labelIds,
      messageCount: mailInboxThreads.messageCount,
    })
    .from(mailInboxThreads)
    .where(
      and(
        eq(mailInboxThreads.ownerEmail, input.ownerEmail),
        eq(mailInboxThreads.accountEmail, input.accountEmail),
        eq(mailInboxThreads.inInbox, true),
        inArray(mailInboxThreads.threadId, [...input.threadIds]),
      ),
    )
    .orderBy(desc(mailInboxThreads.latestDate), asc(mailInboxThreads.threadId))
    .limit(input.threadIds.length);
  return rows;
}

/**
 * Inbox rows from the per-thread cache that match a search, in the inbox list's
 * own row shape. Null when the query uses syntax the cache cannot answer, so a
 * caller never presents a partial reading as the search result.
 */
export async function searchCachedInboxItems(input: {
  ownerEmail: string;
  accountEmail: string;
  query: string;
  limit: number;
  now?: number;
}): Promise<{ items: InboxThreadItem[]; syncedAt: number | null } | null> {
  const parsed = parseMirrorQuery(input.query, input.now, input.accountEmail);
  if (!parsed.satisfiable) return null;
  const cache = await readThreadCacheCandidates(
    input.ownerEmail.trim().toLowerCase(),
    input.accountEmail.trim().toLowerCase(),
  );
  if (cache.truncated) return null;
  const items = cache.rows
    .filter((row) => parsed.clauses.every((clause) => rowMatches(row, clause)))
    .sort(
      (left, right) =>
        right.latestDate - left.latestDate ||
        left.threadId.localeCompare(right.threadId),
    )
    .slice(0, input.limit)
    .flatMap((row) => (row.item ? [row.item] : []));
  return { items, syncedAt: cache.syncedAt };
}

/**
 * Read the account's inbox rows from the server mirror, scoped to one owner and
 * one of their accounts. No provider call is made here.
 */
export async function queryMailMirror(input: {
  ownerEmail: string;
  accountEmail: string;
  split?: string | undefined;
  query?: string | undefined;
  limit: number;
  cursor?: string | undefined;
  now?: number;
}): Promise<MirrorQueryResult> {
  const parsed = parseMirrorQuery(input.query, input.now, input.accountEmail);
  if (!parsed.satisfiable) return { ok: false };
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  const split = input.split ?? null;
  const scope = {
    owner: ownerEmail,
    account: accountEmail,
    fp: fingerprint(split, input.query ?? ""),
  };
  const cursor = input.cursor
    ? decodeMirrorCursor(input.cursor, scope)
    : undefined;

  const cache = await readThreadCacheCandidates(ownerEmail, accountEmail);
  if (cache.rows.length > 0 && !cache.truncated) {
    const excluded =
      split === "important" || split === "other"
        ? await excludedSplitLabels(ownerEmail, accountEmail)
        : [];
    const candidates = cache.invalidatedThreadIds.length
      ? [
          ...cache.rows,
          ...(await readMirrorRowsByThreadIds({
            ownerEmail,
            accountEmail,
            threadIds: cache.invalidatedThreadIds,
          })),
        ]
      : cache.rows;
    const matching = candidates
      .filter((row) =>
        parsed.clauses.every((clause) => rowMatches(row, clause)),
      )
      .filter((row) =>
        split === "important" || split === "other"
          ? row.isImportant === (split === "important") &&
            !excluded.some((label) => row.labelIds.includes(label))
          : split
            ? row.labelIds.includes(split)
            : true,
      )
      .filter(
        (row) =>
          !cursor ||
          row.latestDate < cursor.date ||
          (row.latestDate === cursor.date && row.threadId > cursor.id),
      )
      .sort(
        (left, right) =>
          right.latestDate - left.latestDate ||
          left.threadId.localeCompare(right.threadId),
      );
    return pageResult(
      matching,
      input.limit,
      scope,
      parsed.hasText,
      cache.syncedAt,
    );
  }

  const conditions: SQL[] = [
    eq(mailInboxThreads.ownerEmail, ownerEmail),
    eq(mailInboxThreads.accountEmail, accountEmail),
    eq(mailInboxThreads.inInbox, true),
    ...parsed.clauses.map(clauseCondition),
  ];
  if (split === "important" || split === "other") {
    conditions.push(
      split === "important" ? importantPartitionSql() : otherPartitionSql(),
    );
    for (const label of await excludedSplitLabels(ownerEmail, accountEmail)) {
      conditions.push(
        sql`NOT (${mailInboxThreads.labelIds} @> ${JSON.stringify([label])}::jsonb)`,
      );
    }
  } else if (split) {
    conditions.push(
      sql`${mailInboxThreads.labelIds} @> ${JSON.stringify([split])}::jsonb`,
    );
  }
  if (cursor) {
    conditions.push(
      or(
        lt(mailInboxThreads.latestDate, cursor.date),
        and(
          eq(mailInboxThreads.latestDate, cursor.date),
          gt(mailInboxThreads.threadId, cursor.id),
        ),
      )!,
    );
  }

  const rows = await getDb()
    .select({
      threadId: mailInboxThreads.threadId,
      fromName: mailInboxThreads.fromName,
      fromEmail: mailInboxThreads.fromEmail,
      toEmails: mailInboxThreads.toEmails,
      subject: mailInboxThreads.subject,
      snippet: mailInboxThreads.snippet,
      latestDate: mailInboxThreads.latestDate,
      isUnread: mailInboxThreads.isUnread,
      isStarred: mailInboxThreads.isStarred,
      isImportant: sql<boolean>`coalesce(${importantPartitionSql()}, false)`,
      classification: mailInboxThreads.classification,
      priorityReason: mailInboxThreads.priorityReason,
      labelIds: mailInboxThreads.labelIds,
      messageCount: mailInboxThreads.messageCount,
    })
    .from(mailInboxThreads)
    .where(and(...conditions))
    .orderBy(desc(mailInboxThreads.latestDate), asc(mailInboxThreads.threadId))
    .limit(input.limit + 1);

  return pageResult(rows, input.limit, scope, parsed.hasText, null, {
    ownerEmail,
    accountEmail,
  });
}

async function pageResult(
  rows: CandidateRow[],
  limit: number,
  scope: { owner: string; account: string; fp: string },
  hasText: boolean,
  syncedAt: number | null,
  fillBlankSnippets?: { ownerEmail: string; accountEmail: string },
): Promise<MirrorQueryResult> {
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  const nextCursor =
    rows.length > limit && last
      ? encodeMirrorCursor({
          ...scope,
          date: last.latestDate,
          id: last.threadId,
        })
      : null;
  // A mirror row the sync wrote without a snippet may still have one in the
  // durable thread cache; read it before reporting the preview as blank.
  const blank = fillBlankSnippets
    ? page.filter((row) => !row.snippet).map((row) => row.threadId)
    : [];
  const durable =
    blank.length && fillBlankSnippets
      ? await readDurableThreadMetadata({
          ...fillBlankSnippets,
          threadIds: blank,
        })
      : new Map();
  return {
    ok: true,
    hasText,
    nextCursor,
    syncedAt,
    threads: page.map((row) => {
      const stored = durable.get(row.threadId);
      const snippet =
        row.snippet ||
        (stored && !stored.deleted && stored.thread
          ? stored.thread.item.snippet
          : "");
      return {
        threadId: row.threadId,
        url: mailChatThreadUrl(row.threadId, getAppBasePath(), scope.account),
        from: { name: row.fromName, email: row.fromEmail },
        subject: row.subject.slice(0, SUBJECT_CHARS),
        date: new Date(row.latestDate).toISOString(),
        snippet: snippet.slice(0, SNIPPET_CHARS),
        unread: row.isUnread,
        starred: row.isStarred,
        important: row.isImportant,
        ...(row.classification ? { automation: row.classification } : {}),
        priorityStatus: priorityStatus(row.priorityReason),
        ...(row.priorityReason && priorityStatus(row.priorityReason) === "ok"
          ? { priorityReason: row.priorityReason }
          : {}),
        labels: row.labelIds.slice(0, MAX_LABELS),
        messageCount: row.messageCount,
      };
    }),
  };
}

/**
 * People from the account's cached threads whose name or address contains the
 * query, in the compose autocomplete's shape. Read from the per-thread cache
 * only, so typing in a recipient field never costs a Gmail call.
 */
export async function searchCachedContacts(input: {
  ownerEmail: string;
  accountEmail: string;
  query: string;
  limit: number;
}): Promise<{ contacts: RecipientSuggestion[]; syncedAt: number | null }> {
  const needle = input.query.trim().toLowerCase();
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  if (!needle) return { contacts: [], syncedAt: null };
  const cache = await readThreadCacheCandidates(ownerEmail, accountEmail);
  const people = deriveRecipientSuggestions(
    cache.rows.flatMap((row) => (row.item ? [row.item] : [])),
    [ownerEmail, accountEmail],
  );
  const contacts = people
    .filter(({ email, name }) =>
      `${name ?? ""} ${email}`.toLowerCase().includes(needle),
    )
    .slice(0, input.limit);
  return { contacts, syncedAt: cache.syncedAt };
}

/** The synced mirror could not be read; this is not "no thread is synced". */
export class MailMirrorReadError extends Error {
  readonly errorCode = "mail_mirror_unavailable";
  readonly statusCode = 503;
  constructor(cause: unknown) {
    super("Mail's synced copy could not be read. Try again shortly.", {
      cause,
    });
  }
}

/**
 * Inbox rows for exact thread ids from the synced mirror, so search results
 * hydrate without a provider read. Ids the mirror lacks are absent from the
 * map; a failed read throws MailMirrorReadError rather than reading as absent.
 */
export async function readMirrorInboxItems(input: {
  ownerEmail: string;
  accountEmail: string;
  threadIds: readonly string[];
}): Promise<Map<string, InboxThreadItem>> {
  const found = new Map<string, InboxThreadItem>();
  if (input.threadIds.length === 0) return found;
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  let rows: Array<typeof mailInboxThreads.$inferSelect>;
  let cached: Awaited<ReturnType<typeof readDurableThreadMetadata>>;
  try {
    [rows, cached] = await Promise.all([
      getDb()
        .select()
        .from(mailInboxThreads)
        .where(
          and(
            eq(mailInboxThreads.ownerEmail, ownerEmail),
            eq(mailInboxThreads.accountEmail, accountEmail),
            inArray(mailInboxThreads.threadId, [...input.threadIds]),
          ),
        ),
      readDurableThreadMetadata({
        ownerEmail,
        accountEmail,
        threadIds: input.threadIds,
      }),
    ]);
  } catch (error) {
    throw new MailMirrorReadError(error);
  }
  for (const row of rows) {
    const stored = cached.get(row.threadId);
    // The inbox rows store snippets blank; the per-thread cache carries them.
    const snippet =
      stored && !stored.deleted ? (stored.thread.item.snippet ?? "") : "";
    found.set(row.threadId, {
      classification: row.classification,
      id: row.threadId,
      threadId: row.threadId,
      from: row.fromName,
      fromEmail: row.fromEmail,
      ...(stored && !stored.deleted && Array.isArray(stored.thread.item.senders)
        ? { senders: stored.thread.item.senders }
        : {}),
      toEmails: row.toEmails,
      ccEmails: row.ccEmails,
      participantCount: row.participantCount,
      messageCount: row.messageCount,
      subject: row.subject,
      snippet,
      date: new Date(row.latestDate).toISOString(),
      isUnread: row.isUnread,
      isStarred: row.isStarred,
      listIdsByMessage: row.listIdsByMessage,
      rfc822MessageIdsByMessage: row.rfc822MessageIdsByMessage,
      messageSizeEstimatesBytes: row.messageSizeEstimatesBytes,
      labels: row.labelIds,
    });
  }
  return found;
}
