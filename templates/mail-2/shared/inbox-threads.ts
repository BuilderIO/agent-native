import { z } from "zod";

import type { MailAutomation } from "./mail-automation.js";

export const INBOX_SPLIT_IDS = ["important", "other"] as const;

export type DefaultInboxSplitId = (typeof INBOX_SPLIT_IDS)[number];
export type InboxSplitId = string;

export const INBOX_SPLITS = [
  { id: "important", name: "Important" },
  { id: "other", name: "Other" },
] as const satisfies readonly { id: DefaultInboxSplitId; name: string }[];

export const INBOX_SPLIT_ID_PATTERN = /^(?!\s*$)[^\p{Cc}]{1,256}$/u;

export const INBOX_SEARCH_QUERY_MAX_LENGTH = 512;

export function isInboxSplitId(value: unknown): value is InboxSplitId {
  return typeof value === "string" && INBOX_SPLIT_ID_PATTERN.test(value);
}

export const INBOX_SPLIT_ID_SCHEMA = z
  .string()
  .trim()
  .min(1)
  .refine(isInboxSplitId)
  .meta({ maxLength: 256 });

export function isDefaultInboxSplitId(
  value: unknown,
): value is DefaultInboxSplitId {
  return (
    typeof value === "string" &&
    INBOX_SPLIT_IDS.includes(value as DefaultInboxSplitId)
  );
}

export interface InboxSplit {
  id: InboxSplitId;
  name: string;
  total: number;
  unread: number;
  complete?: boolean;
  hasMore?: boolean;
  capped?: boolean;
}

export interface InboxAttachmentMetadata {
  filename: string;
  mimeType?: string | null;
}

export type ThreadReminderState =
  | {
      kind: "scheduled";
      scheduledAt: string;
      replyRule?: "if-no-reply" | "regardless";
    }
  | { kind: "someday" }
  | { kind: "never" };

export interface InboxThreadSender {
  name: string;
  email: string;
}

export function distinctInboxSenders(
  senders: ReadonlyArray<{ from: string; fromEmail: string }>,
): InboxThreadSender[] {
  const keyOf = (sender: { from: string; fromEmail: string }) =>
    (sender.fromEmail || sender.from).toLowerCase();
  let ordered: ReadonlyArray<{ from: string; fromEmail: string }> = senders;
  if (senders.length > 2) {
    const seenTail = new Set<string>();
    const tail: Array<{ from: string; fromEmail: string }> = [];
    for (const sender of senders.slice(1).reverse()) {
      const key = keyOf(sender);
      if (seenTail.has(key)) continue;
      seenTail.add(key);
      tail.push(sender);
    }
    tail.reverse();
    ordered = [...senders.slice(0, 1), ...tail];
  }
  const seen = new Set<string>();
  const distinct: InboxThreadSender[] = [];
  for (const { from, fromEmail } of ordered) {
    const key = (fromEmail || from).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    distinct.push({ name: from, email: fromEmail });
  }
  return distinct;
}

export function parseDraftRecipientList(value: string): InboxThreadSender[] {
  const segments: string[] = [];
  let current = "";
  let inQuotes = false;
  let escaped = false;
  let inAngle = false;
  for (const ch of value) {
    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }
    if (inQuotes && ch === "\\") {
      current += ch;
      escaped = true;
      continue;
    }
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && ch === "<") inAngle = true;
    else if (!inQuotes && ch === ">") inAngle = false;
    if (!inQuotes && !inAngle && ch === ",") {
      if (current.trim()) segments.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) segments.push(current.trim());

  const byEmail = new Map<string, InboxThreadSender>();
  for (const segment of segments) {
    const bracketed = segment.match(
      /^(.*?)\s*<([\w.+'!#$%&*/=?^`{|}~-]+@[\w.-]+\.[a-z]{2,})>\s*$/i,
    );
    if (bracketed) {
      const [, nameGroup = "", emailGroup = ""] = bracketed;
      const email = emailGroup.toLowerCase();
      const rawName = nameGroup
        .trim()
        .replace(/^"|"$/g, "")
        .replace(/\\(.)/g, "$1")
        .trim();
      const name = rawName.toLowerCase() === email ? "" : rawName;
      const existing = byEmail.get(email);
      if (!existing) byEmail.set(email, { name, email });
      else if (!existing.name && name) byEmail.set(email, { name, email });
      continue;
    }
    for (const emailMatch of segment.match(
      /[\w.+'!#$%&*/=?^`{|}~-]+@[\w.-]+\.[a-z]{2,}/gi,
    ) ?? []) {
      const email = emailMatch.toLowerCase();
      if (!byEmail.has(email)) byEmail.set(email, { name: "", email });
    }
  }
  return [...byEmail.values()];
}

export interface InboxThreadItem {
  classification?: MailAutomation | null | undefined;
  id: string;
  threadId: string;
  from: string;
  fromEmail: string;
  toEmails?: string[];
  ccEmails?: string[];
  draftRecipient?: string;
  draftRecipientContacts?: InboxThreadSender[];
  senders?: InboxThreadSender[];
  bccEmails?: string[] | null;
  replyToEmails?: string[] | null;
  deliveredToEmails?: string[] | null;
  participantCount: number;
  messageCount: number;
  displayLabel?: string;
  subject: string;
  copyableSubject?: string;
  snippet: string;
  date: string;
  isUnread: boolean;
  /** Unread set by an explicit user/agent action, not incoming mail. */
  isUnreadExplicit?: boolean;
  isReminderUnread?: boolean;
  isStarred: boolean;
  reminder?: ThreadReminderState | null;
  reminderAt?: string | null;
  hasAttachments?: boolean | null;
  attachmentMetadata?: InboxAttachmentMetadata[] | null;
  listIdsByMessage?: Array<string[] | null> | null;
  rfc822MessageIdsByMessage?: Array<string[] | null> | null;
  messageDatesByMessage?: Array<string | null> | null;
  messageIdsByMessage?: string[] | null;
  messageLabelIdsByMessage?: Array<string[] | null> | null;
  sizeBytes?: number | null;
  messageSizeEstimatesBytes?: Array<number | null> | null;
  categories?: string[] | null;
  labels: string[];
  priority?: "high" | "medium" | "low" | "noise";
  priorityScore?: number;
  priorityReason?: string;
  sortingImportant?: boolean;
}

export function hasThreadReminder(
  item: Pick<InboxThreadItem, "reminder" | "reminderAt">,
): boolean {
  return item.reminder !== undefined
    ? item.reminder !== null
    : Boolean(item.reminderAt?.trim());
}

export interface InboxPage {
  nextCursor: string | null;
  hasMore: boolean;
}

export interface InboxSyncMetadata {
  backgroundPaused?: boolean;
  status: "initial" | "syncing" | "ready" | "error" | "needs_reauth";
  coverage: "recent" | "complete" | null;
  hasMore: boolean | null;
  lastSyncedAt: number | null;
  errorCode?: string;
  /** Who refused: Google (provider/core_cooldown) or our own request budgets. */
  errorSource?: string;
  /**
   * Whether a Gmail push watch is active for this account. When active, the
   * client polls only as a fallback and relies on realtime invalidation for
   * near-immediate updates. When fallback, the client uses the short poll.
   */
  pushWatch?: "active" | "fallback";
  /** A Gmail push arrived that the last sync had not covered yet. */
  pushPending?: boolean;
  /**
   * The durable provider-read allowance refused this run's debit, so the sync
   * read nothing and left its cursor in place. A background continuation reports
   * the window as spent instead of treating an empty page as progress.
   */
  budgetExhausted?: boolean;
  /**
   * The newest-first backfill still has pages to fetch. `conversationsSynced`
   * is how many conversations the mirror holds so far, so the UI can show the
   * fill moving between pages instead of a static "recent" coverage.
   */
  backfill?: { conversationsSynced: number };
  catchUp?: InboxCatchUp;
}

export type InboxCatchUpStallReason = "no_progress" | "connection_unavailable";

export interface InboxCatchUp {
  state: "catching-up" | "stalled";
  lagIds: number | null;
  pagesProcessed: number;
  threadsRemaining: number;
  stalledReason?: InboxCatchUpStallReason;
}

/**
 * Poll cadence for inbox sync, shared by the server and the client.
 * A steady account with an active push watch polls rarely (the watch pushes
 * invalidations); without a watch, or with a lapsed one, it polls at the
 * fallback cadence.
 */
export const INBOX_SYNC_POLL_MS = {
  /** First sync, backfill, or pending push/work: keep the fast cadence. */
  pending: 3_000,
  /** Steady account with an active push watch. */
  pushActive: 60_000,
  /** Steady account without a push watch, or with a lapsed one. */
  fallback: 20_000,
} as const;

export type InboxPushWatch = "active" | "fallback";

export interface InboxConnectionAccount {
  email: string;
  avatarUrl?: string;
  status: "connected" | "needs_reauth";
  reconnectByHintOnly?: boolean;
}

export type InboxConnection =
  | {
      status: "connected";
      accountEmail: string;
      accounts: InboxConnectionAccount[];
      canWrite?: boolean;
      availability?: "online" | "offline" | "checking";
    }
  | { status: "not_connected" }
  | { status: "selection_required"; accounts: InboxConnectionAccount[] }
  | {
      status: "needs_reauth";
      accountEmail: string;
      accounts: InboxConnectionAccount[];
    };

export interface InboxThreadsResult {
  source: "gmail" | "sample";
  connection: InboxConnection;
  splits: InboxSplit[];
  activeSplitId: InboxSplitId;
  items: InboxThreadItem[];
  searchHydration?: {
    unhydrated: number;
    retryMessages: Array<{ id: string; threadId: string }>;
  };
  page?: InboxPage;
  sync?: InboxSyncMetadata;
  /**
   * Present when the page is served from the mirror because the refresh failed.
   * The rows are real but may be older than the failure, so the UI shows the
   * reason and the age instead of pretending the read is live. Throttling is a
   * stale window, not a reason to retry inside the request.
   */
  stale?: { code: string; since: number | null };
}

/**
 * Split totals are only exact when the mirror's history is reconciled. While a
 * page token, a pending history id or pending thread ids remain, the stored
 * counts are an undercount, so every split keeps `complete: false` and the tab
 * and badge counts render "N+" (the same convention a capped count uses) rather
 * than presenting a number nobody can stand behind.
 */
export function withholdUnreconciledCounts<T extends { complete?: boolean }>(
  splits: readonly T[],
  reconciled: boolean,
): T[] {
  return reconciled
    ? [...splits]
    : splits.map((split) => ({ ...split, complete: false }));
}
