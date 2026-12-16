import type {
  InboxThreadItem,
  InboxThreadsResult,
} from "../../shared/inbox-threads.js";
import {
  mailChatThreadUrl,
  type MailChatFolder,
  type MailChatResult,
  type MailChatThread,
} from "../../shared/mail-chat-list.js";
import type { MailLabelReference } from "../../shared/mail-local-types.js";
import { priorityStatus } from "../../shared/mail-priority.js";
import type {
  InboxThreadDetailResult,
  InboxThreadMessage,
} from "../../shared/thread-detail.js";

const MAIL_SWR_CACHE_PREFIX = "mail-2:swr-cache:v1:";
const MAIL_SWR_DEFAULT_ACCOUNT_PREFIX = "mail-2:swr-default-account:v1:";
export const MAIL_SWR_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const MAIL_SWR_MAX_LISTS = 8;
const MAIL_SWR_MAX_THREADS_PER_LIST = 50;
const MAIL_SWR_MAX_THREAD_DETAILS = 12;
const MAIL_SWR_MAX_MESSAGES_PER_THREAD = 10;
const MAIL_SWR_MAX_BYTES = 512_000;
const MAX_FROM_CHARS = 200;
const MAX_EMAIL_CHARS = 254;
const MAX_SUBJECT_CHARS = 300;
const MAX_SNIPPET_CHARS = 240;
const MAX_BODY_TEXT_CHARS = 4_000;
const MAX_LABELS = 20;
const MAX_LABEL_CHARS = 80;
const DATA_URI_PATTERN =
  /data:[a-z0-9.+-]+\/[a-z0-9.+-]+;base64,[a-z0-9+/=\s]+/gi;

export interface MailSwrScope {
  ownerId: string | null | undefined;
  orgId: string | null | undefined;
  accountEmail?: string | null | undefined;
}

export interface MailSwrListQuery {
  folder: MailChatFolder;
  split?: string | null | undefined;
}

export interface MailSwrThreadSummary {
  threadId: string;
  from: string;
  fromEmail: string;
  subject: string;
  snippet: string;
  date: string;
  isUnread: boolean;
  isStarred: boolean;
  labels: string[];
  messageCount: number;
  participantCount: number;
  important?: boolean | null;
  priority?: InboxThreadItem["priority"];
  url?: string;
}

export interface MailSwrListSnapshot {
  listKey: string;
  folder: MailChatFolder;
  split: string;
  updatedAt: number;
  threads: MailSwrThreadSummary[];
}

export interface MailSwrThreadDetailSnapshot {
  threadId: string;
  updatedAt: number;
  detail: InboxThreadDetailResult;
}

interface StoredMailSwrEnvelope {
  version: 1;
  ownerId: string;
  orgId: string;
  accountEmail: string;
  lists: MailSwrListSnapshot[];
  threads: MailSwrThreadDetailSnapshot[];
}

interface StoredDefaultAccount {
  version: 1;
  ownerId: string;
  orgId: string;
  accountEmail: string;
  updatedAt: number;
}

function normalizeId(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeEmail(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return null;
  }
  return normalized;
}

function normalizeSplit(
  folder: MailChatFolder,
  split: string | null | undefined,
): string {
  if (folder !== "inbox" || typeof split !== "string") return "";
  const trimmed = split.trim();
  if (!trimmed || trimmed === "inbox") return "";
  return trimmed;
}

function labelStorageKey(scope: MailSwrScope): string | null {
  const ownerId = normalizeId(scope.ownerId);
  const orgId = normalizeId(scope.orgId);
  const accountEmail = normalizeEmail(scope.accountEmail);
  if (!ownerId || !orgId || !accountEmail) return null;
  return `${accountStorageKey(ownerId, orgId, accountEmail)}:labels`;
}

export function readMailSwrLabels(
  scope: MailSwrScope,
  now = Date.now(),
): MailLabelReference[] | undefined {
  const key = labelStorageKey(scope);
  if (!key || typeof window === "undefined") return undefined;
  try {
    const stored = JSON.parse(window.localStorage.getItem(key) ?? "null") as {
      updatedAt?: unknown;
      labels?: unknown;
    } | null;
    if (
      !stored ||
      typeof stored.updatedAt !== "number" ||
      stored.updatedAt < now - MAIL_SWR_MAX_AGE_MS ||
      !Array.isArray(stored.labels)
    ) {
      return undefined;
    }
    return stored.labels.filter(
      (label): label is MailLabelReference =>
        typeof label?.id === "string" && typeof label.name === "string",
    );
  } catch (cause) {
    console.warn("[mail-swr-cache] unable to read labels", cause);
    return undefined;
  }
}

export function writeMailSwrLabels(
  scope: MailSwrScope,
  labels: readonly MailLabelReference[],
  updatedAt = Date.now(),
): void {
  const key = labelStorageKey(scope);
  if (!key || typeof window === "undefined") return;
  const serialized = JSON.stringify({ updatedAt, labels });
  if (serialized.length > MAIL_SWR_MAX_BYTES) return;
  try {
    window.localStorage.setItem(key, serialized);
  } catch (cause) {
    console.warn("[mail-swr-cache] unable to persist labels", cause);
  }
}

export function mailSwrListKey(
  folder: MailChatFolder,
  split?: string | null,
): string {
  const normalizedSplit = normalizeSplit(folder, split);
  return normalizedSplit ? `${folder}:${normalizedSplit}` : folder;
}

export function mailListIdToSwrScope(
  listId: string,
): { folder: MailChatFolder; split: string } | null {
  const trimmed = listId.trim();
  if (!trimmed) return null;
  if (trimmed === "inbox") return { folder: "inbox", split: "" };
  if (trimmed.startsWith("folder:")) {
    const folder = trimmed.slice("folder:".length);
    if (
      folder === "all" ||
      folder === "sent" ||
      folder === "done" ||
      folder === "starred" ||
      folder === "drafts"
    ) {
      return { folder, split: "" };
    }
    return null;
  }
  return { folder: "inbox", split: trimmed };
}

function accountStorageKey(
  ownerId: string,
  orgId: string,
  accountEmail: string,
): string {
  return `${MAIL_SWR_CACHE_PREFIX}${encodeURIComponent(ownerId)}:${encodeURIComponent(orgId)}:${encodeURIComponent(accountEmail)}`;
}

function defaultAccountStorageKey(ownerId: string, orgId: string): string {
  return `${MAIL_SWR_DEFAULT_ACCOUNT_PREFIX}${encodeURIComponent(ownerId)}:${encodeURIComponent(orgId)}`;
}

function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  const cleaned = value.replace(DATA_URI_PATTERN, "").trim();
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
}

function sanitizeRelativeUrl(value: string | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return undefined;
  return trimmed.slice(0, 512);
}

function sanitizeLabels(labels: readonly string[]): string[] {
  const result: string[] = [];
  for (const label of labels) {
    if (result.length >= MAX_LABELS) break;
    if (typeof label !== "string") continue;
    const trimmed = label.trim();
    if (!trimmed) continue;
    result.push(trimmed.slice(0, MAX_LABEL_CHARS));
  }
  return result;
}

function cachedPriority(priority: unknown): Pick<InboxThreadItem, "priority"> {
  return priority === "high" ||
    priority === "medium" ||
    priority === "low" ||
    priority === "noise"
    ? { priority }
    : {};
}

function sanitizeSummary(
  summary: MailSwrThreadSummary,
): MailSwrThreadSummary | null {
  const threadId = normalizeId(summary.threadId);
  if (!threadId) return null;
  const url = sanitizeRelativeUrl(summary.url);
  return {
    threadId,
    from: sanitizeText(summary.from, MAX_FROM_CHARS),
    fromEmail: sanitizeText(summary.fromEmail, MAX_EMAIL_CHARS),
    subject: sanitizeText(summary.subject, MAX_SUBJECT_CHARS),
    snippet: sanitizeText(summary.snippet, MAX_SNIPPET_CHARS),
    date: typeof summary.date === "string" ? summary.date.slice(0, 80) : "",
    isUnread: Boolean(summary.isUnread),
    isStarred: Boolean(summary.isStarred),
    labels: sanitizeLabels(summary.labels),
    messageCount:
      typeof summary.messageCount === "number" &&
      Number.isFinite(summary.messageCount) &&
      summary.messageCount >= 1
        ? Math.trunc(summary.messageCount)
        : 1,
    participantCount:
      typeof summary.participantCount === "number" &&
      Number.isFinite(summary.participantCount) &&
      summary.participantCount >= 1
        ? Math.trunc(summary.participantCount)
        : 1,
    ...cachedPriority(summary.priority),
    ...(summary.important !== undefined
      ? { important: summary.important }
      : {}),
    ...(url ? { url } : {}),
  };
}

function sanitizeThreadMessage(
  message: InboxThreadMessage,
): InboxThreadMessage | null {
  const id = normalizeId(message.id);
  if (!id) return null;
  const sanitized: InboxThreadMessage = {
    id,
    from: sanitizeText(message.from, MAX_FROM_CHARS),
    fromEmail: sanitizeText(message.fromEmail, MAX_EMAIL_CHARS),
    to: sanitizeText(message.to, MAX_EMAIL_CHARS * 4),
    date: typeof message.date === "string" ? message.date.slice(0, 80) : "",
    bodyText: sanitizeText(message.bodyText, MAX_BODY_TEXT_CHARS),
  };
  if (typeof message.subject === "string") {
    sanitized.subject = sanitizeText(message.subject, MAX_SUBJECT_CHARS);
  }
  if (typeof message.firstInThread === "boolean") {
    sanitized.firstInThread = message.firstInThread;
  }
  if (Array.isArray(message.labelIds)) {
    sanitized.labelIds = sanitizeLabels(message.labelIds);
  }
  if (typeof message.inSent === "boolean") {
    sanitized.inSent = message.inSent;
  }
  if (typeof message.cc === "string") {
    sanitized.cc = sanitizeText(message.cc, MAX_EMAIL_CHARS * 4);
  }
  if (typeof message.replyTo === "string") {
    sanitized.replyTo = sanitizeText(message.replyTo, MAX_EMAIL_CHARS);
  }
  if (typeof message.messageId === "string") {
    sanitized.messageId = sanitizeText(message.messageId, 300);
  }
  if (typeof message.references === "string") {
    sanitized.references = sanitizeText(message.references, 1_000);
  }
  if (typeof message.inReplyTo === "string") {
    sanitized.inReplyTo = sanitizeText(message.inReplyTo, 300);
  }
  return sanitized;
}

function sanitizeThreadDetail(
  detail: InboxThreadDetailResult,
): InboxThreadDetailResult | null {
  const threadId = normalizeId(detail.threadId);
  if (!threadId || !Array.isArray(detail.messages)) return null;
  const messages = detail.messages
    .slice(-MAIL_SWR_MAX_MESSAGES_PER_THREAD)
    .map(sanitizeThreadMessage)
    .filter((entry): entry is InboxThreadMessage => entry !== null);
  if (messages.length === 0) return null;
  return {
    threadId,
    messages,
  };
}

function isValidSummary(value: unknown): value is MailSwrThreadSummary {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<MailSwrThreadSummary>;
  return (
    typeof item.threadId === "string" &&
    item.threadId.length > 0 &&
    typeof item.from === "string" &&
    typeof item.fromEmail === "string" &&
    typeof item.subject === "string" &&
    typeof item.snippet === "string" &&
    typeof item.date === "string" &&
    typeof item.isUnread === "boolean" &&
    typeof item.isStarred === "boolean" &&
    Array.isArray(item.labels) &&
    item.labels.every((label) => typeof label === "string") &&
    typeof item.messageCount === "number" &&
    Number.isFinite(item.messageCount) &&
    typeof item.participantCount === "number" &&
    Number.isFinite(item.participantCount)
  );
}

function isValidListSnapshot(
  value: unknown,
  cutoff: number,
): value is MailSwrListSnapshot {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<MailSwrListSnapshot>;
  return (
    typeof record.listKey === "string" &&
    record.listKey.length > 0 &&
    typeof record.folder === "string" &&
    typeof record.split === "string" &&
    typeof record.updatedAt === "number" &&
    Number.isFinite(record.updatedAt) &&
    record.updatedAt >= cutoff &&
    Array.isArray(record.threads) &&
    record.threads.every(isValidSummary)
  );
}

function isValidThreadDetailSnapshot(
  value: unknown,
  cutoff: number,
): value is MailSwrThreadDetailSnapshot {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<MailSwrThreadDetailSnapshot>;
  const detail: unknown = record.detail;
  if (!detail || typeof detail !== "object") return false;
  const candidate = detail as Partial<InboxThreadDetailResult>;
  return (
    typeof record.threadId === "string" &&
    record.threadId.length > 0 &&
    typeof record.updatedAt === "number" &&
    Number.isFinite(record.updatedAt) &&
    record.updatedAt >= cutoff &&
    candidate.threadId === record.threadId &&
    Array.isArray(candidate.messages) &&
    candidate.messages.length > 0
  );
}

function readEnvelope(
  ownerId: string,
  orgId: string,
  accountEmail: string,
  now: number,
):
  | { status: "ok"; envelope: StoredMailSwrEnvelope }
  | { status: "unavailable"; cause?: unknown } {
  if (typeof window === "undefined") return { status: "unavailable" };
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(
      accountStorageKey(ownerId, orgId, accountEmail),
    );
  } catch (cause) {
    return { status: "unavailable", cause };
  }
  if (!raw) {
    return {
      status: "ok",
      envelope: {
        version: 1,
        ownerId,
        orgId,
        accountEmail,
        lists: [],
        threads: [],
      },
    };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (cause) {
    return { status: "unavailable", cause };
  }
  if (!parsed || typeof parsed !== "object") return { status: "unavailable" };
  const envelope = parsed as Partial<StoredMailSwrEnvelope>;
  if (
    envelope.version !== 1 ||
    envelope.ownerId !== ownerId ||
    envelope.orgId !== orgId ||
    envelope.accountEmail !== accountEmail ||
    !Array.isArray(envelope.lists) ||
    !Array.isArray(envelope.threads)
  ) {
    return { status: "unavailable" };
  }
  const cutoff = now - MAIL_SWR_MAX_AGE_MS;
  const lists = envelope.lists.filter((item): item is MailSwrListSnapshot =>
    isValidListSnapshot(item, cutoff),
  );
  const threads = envelope.threads.filter(
    (item): item is MailSwrThreadDetailSnapshot =>
      isValidThreadDetailSnapshot(item, cutoff),
  );
  return {
    status: "ok",
    envelope: {
      version: 1,
      ownerId,
      orgId,
      accountEmail,
      lists,
      threads,
    },
  };
}

function persistEnvelope(envelope: StoredMailSwrEnvelope): boolean {
  if (typeof window === "undefined") return false;
  const lists = [...envelope.lists]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAIL_SWR_MAX_LISTS);
  const threads = [...envelope.threads]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAIL_SWR_MAX_THREAD_DETAILS);
  const key = accountStorageKey(
    envelope.ownerId,
    envelope.orgId,
    envelope.accountEmail,
  );
  while (lists.length > 0 || threads.length > 0) {
    const serialized = JSON.stringify({
      version: 1,
      ownerId: envelope.ownerId,
      orgId: envelope.orgId,
      accountEmail: envelope.accountEmail,
      lists,
      threads,
    } satisfies StoredMailSwrEnvelope);
    if (serialized.length <= MAIL_SWR_MAX_BYTES) {
      try {
        window.localStorage.setItem(key, serialized);
        return true;
      } catch (cause) {
        if (threads.length > 0) {
          threads.pop();
          continue;
        }
        if (lists.length > 1) {
          lists.pop();
          continue;
        }
        console.warn("[mail-swr-cache] unable to persist snapshot", cause);
        return false;
      }
    }
    if (threads.length > 0) {
      threads.pop();
    } else {
      lists.pop();
    }
  }
  return false;
}

function readDefaultAccountRecord(
  ownerId: string,
  orgId: string,
  now: number,
):
  | { status: "ok"; accountEmail: string | null }
  | { status: "unavailable"; cause?: unknown } {
  if (typeof window === "undefined") return { status: "unavailable" };
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(defaultAccountStorageKey(ownerId, orgId));
  } catch (cause) {
    return { status: "unavailable", cause };
  }
  if (!raw) return { status: "ok", accountEmail: null };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (cause) {
    return { status: "unavailable", cause };
  }
  if (!parsed || typeof parsed !== "object") return { status: "unavailable" };
  const record = parsed as Partial<StoredDefaultAccount>;
  if (
    record.version !== 1 ||
    record.ownerId !== ownerId ||
    record.orgId !== orgId ||
    typeof record.updatedAt !== "number" ||
    !Number.isFinite(record.updatedAt) ||
    record.updatedAt < now - MAIL_SWR_MAX_AGE_MS
  ) {
    return { status: "unavailable" };
  }
  return { status: "ok", accountEmail: normalizeEmail(record.accountEmail) };
}

export function readMailSwrDefaultAccount(
  scope: Pick<MailSwrScope, "ownerId" | "orgId">,
  now = Date.now(),
): string | null {
  const ownerId = normalizeId(scope.ownerId);
  const orgId = normalizeId(scope.orgId);
  if (!ownerId || !orgId) return null;
  const read = readDefaultAccountRecord(ownerId, orgId, now);
  return read.status === "ok" ? read.accountEmail : null;
}

export function writeMailSwrDefaultAccount(
  scope: Pick<MailSwrScope, "ownerId" | "orgId">,
  accountEmail: string | null | undefined,
  updatedAt = Date.now(),
): boolean {
  if (typeof window === "undefined") return false;
  const ownerId = normalizeId(scope.ownerId);
  const orgId = normalizeId(scope.orgId);
  const normalizedAccount = normalizeEmail(accountEmail);
  if (!ownerId || !orgId || !normalizedAccount) return false;
  try {
    window.localStorage.setItem(
      defaultAccountStorageKey(ownerId, orgId),
      JSON.stringify({
        version: 1,
        ownerId,
        orgId,
        accountEmail: normalizedAccount,
        updatedAt,
      } satisfies StoredDefaultAccount),
    );
    return true;
  } catch (cause) {
    console.warn("[mail-swr-cache] unable to persist default account", cause);
    return false;
  }
}

export function readMailSwrList(
  scope: MailSwrScope,
  query: MailSwrListQuery,
  now = Date.now(),
): { snapshot: MailSwrListSnapshot; accountEmail: string } | undefined {
  const ownerId = normalizeId(scope.ownerId);
  const orgId = normalizeId(scope.orgId);
  if (!ownerId || !orgId) return undefined;
  const accountEmail =
    normalizeEmail(scope.accountEmail) ??
    readMailSwrDefaultAccount({ ownerId, orgId }, now);
  if (!accountEmail) return undefined;
  const read = readEnvelope(ownerId, orgId, accountEmail, now);
  if (read.status !== "ok" || read.envelope.lists.length === 0) {
    return undefined;
  }
  const targetKey = mailSwrListKey(query.folder, query.split);
  const snapshot = read.envelope.lists.find(
    (entry) => entry.listKey === targetKey,
  );
  return snapshot ? { snapshot, accountEmail } : undefined;
}

export function writeMailSwrList(
  scope: MailSwrScope,
  query: MailSwrListQuery,
  summaries: readonly MailSwrThreadSummary[],
  updatedAt = Date.now(),
  options?: { updateDefaultAccount?: boolean },
): boolean {
  if (typeof window === "undefined") return false;
  const ownerId = normalizeId(scope.ownerId);
  const orgId = normalizeId(scope.orgId);
  const accountEmail = normalizeEmail(scope.accountEmail);
  if (!ownerId || !orgId || !accountEmail) return false;

  const sanitized = summaries
    .slice(0, MAIL_SWR_MAX_THREADS_PER_LIST)
    .map(sanitizeSummary)
    .filter((entry): entry is MailSwrThreadSummary => entry !== null);
  const split = normalizeSplit(query.folder, query.split);
  const listKey = mailSwrListKey(query.folder, split);
  const read = readEnvelope(ownerId, orgId, accountEmail, updatedAt);
  const existingLists = read.status === "ok" ? read.envelope.lists : [];
  const existingThreads = read.status === "ok" ? read.envelope.threads : [];

  const nextSnapshot: MailSwrListSnapshot = {
    listKey,
    folder: query.folder,
    split,
    updatedAt,
    threads: sanitized,
  };
  const nextLists = [
    nextSnapshot,
    ...existingLists.filter((entry) => entry.listKey !== listKey),
  ];
  const saved = persistEnvelope({
    version: 1,
    ownerId,
    orgId,
    accountEmail,
    lists: nextLists,
    threads: existingThreads,
  });
  if (saved && options?.updateDefaultAccount !== false) {
    writeMailSwrDefaultAccount({ ownerId, orgId }, accountEmail, updatedAt);
  }
  return saved;
}

export function readMailSwrThreadDetail(
  scope: MailSwrScope,
  threadId: string | null | undefined,
  now = Date.now(),
): MailSwrThreadDetailSnapshot | undefined {
  const ownerId = normalizeId(scope.ownerId);
  const orgId = normalizeId(scope.orgId);
  const normalizedThreadId = normalizeId(threadId);
  if (!ownerId || !orgId || !normalizedThreadId) return undefined;
  const accountEmail =
    normalizeEmail(scope.accountEmail) ??
    readMailSwrDefaultAccount({ ownerId, orgId }, now);
  if (!accountEmail) return undefined;
  const read = readEnvelope(ownerId, orgId, accountEmail, now);
  if (read.status !== "ok" || read.envelope.threads.length === 0) {
    return undefined;
  }
  return read.envelope.threads.find(
    (entry) => entry.threadId === normalizedThreadId,
  );
}

export function writeMailSwrThreadDetail(
  scope: MailSwrScope,
  detail: InboxThreadDetailResult,
  updatedAt = Date.now(),
): boolean {
  if (typeof window === "undefined") return false;
  const ownerId = normalizeId(scope.ownerId);
  const orgId = normalizeId(scope.orgId);
  const accountEmail = normalizeEmail(scope.accountEmail);
  if (!ownerId || !orgId || !accountEmail) return false;
  const sanitized = sanitizeThreadDetail(detail);
  if (!sanitized) return false;

  const read = readEnvelope(ownerId, orgId, accountEmail, updatedAt);
  const existingLists = read.status === "ok" ? read.envelope.lists : [];
  const existingThreads = read.status === "ok" ? read.envelope.threads : [];
  const nextThreads: MailSwrThreadDetailSnapshot[] = [
    {
      threadId: sanitized.threadId,
      updatedAt,
      detail: sanitized,
    },
    ...existingThreads.filter((entry) => entry.threadId !== sanitized.threadId),
  ];
  return persistEnvelope({
    version: 1,
    ownerId,
    orgId,
    accountEmail,
    lists: existingLists,
    threads: nextThreads,
  });
}

function collectMatchingStorageKeys(prefix: string): string[] {
  const matches: string[] = [];
  const store = window.localStorage;
  if (typeof store.length === "number" && typeof store.key === "function") {
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index);
      if (key && key.startsWith(prefix)) matches.push(key);
    }
    return matches;
  }
  for (const key of Object.keys(store)) {
    if (key.startsWith(prefix)) matches.push(key);
  }
  return matches;
}

export function clearMailSwrCache(
  ownerId: string | null | undefined,
  orgId?: string | null | undefined,
  accountEmail?: string | null | undefined,
): void {
  if (typeof window === "undefined") return;
  const normalizedOwner = normalizeId(ownerId);
  if (!normalizedOwner) return;
  const normalizedOrg = normalizeId(orgId);
  const normalizedAccount = normalizeEmail(accountEmail);
  try {
    if (normalizedOrg && normalizedAccount) {
      const accountKey = accountStorageKey(
        normalizedOwner,
        normalizedOrg,
        normalizedAccount,
      );
      window.localStorage.removeItem(accountKey);
      window.localStorage.removeItem(`${accountKey}:labels`);
      if (
        readMailSwrDefaultAccount({
          ownerId: normalizedOwner,
          orgId: normalizedOrg,
        }) === normalizedAccount
      ) {
        window.localStorage.removeItem(
          defaultAccountStorageKey(normalizedOwner, normalizedOrg),
        );
      }
      return;
    }
    if (normalizedOrg) {
      const prefix = `${MAIL_SWR_CACHE_PREFIX}${encodeURIComponent(normalizedOwner)}:${encodeURIComponent(normalizedOrg)}:`;
      for (const key of collectMatchingStorageKeys(prefix)) {
        window.localStorage.removeItem(key);
      }
      window.localStorage.removeItem(
        defaultAccountStorageKey(normalizedOwner, normalizedOrg),
      );
      return;
    }
    const ownerCachePrefix = `${MAIL_SWR_CACHE_PREFIX}${encodeURIComponent(normalizedOwner)}:`;
    const ownerDefaultPrefix = `${MAIL_SWR_DEFAULT_ACCOUNT_PREFIX}${encodeURIComponent(normalizedOwner)}:`;
    for (const key of [
      ...collectMatchingStorageKeys(ownerCachePrefix),
      ...collectMatchingStorageKeys(ownerDefaultPrefix),
    ]) {
      window.localStorage.removeItem(key);
    }
  } catch (cause) {
    console.warn("[mail-swr-cache] unable to clear snapshot", cause);
  }
}

export function toMailSwrInboxSummaries(
  items: readonly InboxThreadItem[],
  accountEmail: string,
  basePath: string,
): MailSwrThreadSummary[] {
  // Only these positions reach storage, even if a later sanitizer drops a row.
  return items
    .slice(0, MAIL_SWR_MAX_THREADS_PER_LIST)
    .map((item) => toMailSwrSummaryFromInboxItem(item, accountEmail, basePath));
}

export function toMailSwrSummaryFromInboxItem(
  item: InboxThreadItem,
  accountEmail: string,
  basePath = "",
): MailSwrThreadSummary {
  return {
    threadId: item.threadId,
    from: item.from,
    fromEmail: item.fromEmail,
    subject: item.subject,
    snippet: item.snippet,
    date: item.date,
    isUnread: item.isUnread,
    isStarred: item.isStarred,
    labels: [...item.labels],
    messageCount: item.messageCount,
    participantCount: item.participantCount,
    // Keep the same sections when a scored list gives way to its local preview.
    // An incomplete score must stay unclassified, even if it has a default tier.
    ...(!item.priorityReason || priorityStatus(item.priorityReason) === "ok"
      ? cachedPriority(item.priority)
      : {}),
    url: mailChatThreadUrl(item.threadId, basePath, accountEmail),
  };
}

export function toMailSwrSummaryFromChatThread(
  thread: MailChatThread,
): MailSwrThreadSummary {
  return {
    threadId: thread.threadId,
    from: thread.from.name,
    fromEmail: thread.from.email,
    subject: thread.subject,
    snippet: thread.snippet,
    date: thread.date,
    isUnread: thread.unread,
    isStarred: thread.starred,
    labels: [...thread.labels],
    messageCount: thread.messageCount,
    participantCount: 1,
    important: thread.important,
    url: thread.url,
  };
}

export function toInboxThreadItemsFromSwr(
  summaries: readonly MailSwrThreadSummary[],
): InboxThreadItem[] {
  return summaries.map((summary) => ({
    id: summary.threadId,
    threadId: summary.threadId,
    from: summary.from,
    fromEmail: summary.fromEmail,
    participantCount: summary.participantCount,
    messageCount: summary.messageCount,
    subject: summary.subject,
    snippet: summary.snippet,
    date: summary.date,
    isUnread: summary.isUnread,
    isStarred: summary.isStarred,
    labels: [...summary.labels],
    ...cachedPriority(summary.priority),
  }));
}

export function toMailChatResultFromSwr(
  snapshot: MailSwrListSnapshot,
  accountEmail: string,
  options: {
    folder: MailChatFolder;
    split: string | null;
    limit: number;
    basePath?: string;
  },
): MailChatResult {
  const limited = snapshot.threads.slice(0, Math.max(1, options.limit));
  return {
    status: "ok",
    accountEmail,
    source: "mirror",
    syncedAt: snapshot.updatedAt,
    syncedAtIso: new Date(snapshot.updatedAt).toISOString(),
    filters: {
      folder: options.folder,
      split: options.split,
      query: null,
      splitApplied: true,
      searchScope: "metadata",
    },
    threads: limited.map((summary) => ({
      threadId: summary.threadId,
      url:
        summary.url ??
        mailChatThreadUrl(
          summary.threadId,
          options.basePath ?? "",
          accountEmail,
        ),
      from: {
        name: summary.from,
        email: summary.fromEmail,
      },
      subject: summary.subject,
      date: summary.date,
      snippet: summary.snippet,
      unread: summary.isUnread,
      starred: summary.isStarred,
      important:
        summary.important !== undefined
          ? summary.important
          : options.split === "important"
            ? true
            : options.split === "other"
              ? false
              : null,
      labels: [...summary.labels],
      messageCount: summary.messageCount,
    })),
    page: {
      nextCursor: null,
      hasMore: snapshot.threads.length > limited.length,
    },
  };
}

export function toInboxThreadsResultFromSwr(
  snapshot: MailSwrListSnapshot,
  accountEmail: string,
  splitId: string,
): InboxThreadsResult {
  return {
    source: "gmail",
    connection: {
      status: "connected",
      accountEmail,
      accounts: [{ email: accountEmail, status: "connected" }],
    },
    splits: [],
    activeSplitId: splitId,
    items: toInboxThreadItemsFromSwr(snapshot.threads),
  };
}
