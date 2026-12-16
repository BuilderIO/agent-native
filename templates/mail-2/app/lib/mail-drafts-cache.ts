import type { listGmailDrafts } from "../../server/lib/gmail-draft-list.js";
import { isViewerQueryKeyScopeReady } from "./viewer-query-scope";

export type MailDraftsPage = Awaited<ReturnType<typeof listGmailDrafts>>;

const VERSION = 2;
const PREFIX = `mail2.drafts.first-page.v${VERSION}.`;
const MAX_BYTES = 256 * 1024;
// A readable page can be stale if the browser refused both writing and removing it.
const failedRemovals = new Set<string>();

export function draftListKey(
  accountEmail: string | null | undefined,
  viewerScope: readonly string[],
  destination: string,
) {
  if (!accountEmail || !isViewerQueryKeyScopeReady(viewerScope)) return;
  return [
    "action",
    "list-gmail-drafts",
    { accountEmail },
    ...viewerScope,
    destination,
  ] as const;
}

type ListKey = ReturnType<typeof draftListKey>;

function keyFor(key: NonNullable<ListKey>): string {
  const [, , { accountEmail }, ...scope] = key;
  return PREFIX + JSON.stringify([accountEmail.trim().toLowerCase(), ...scope]);
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * The last drafts page the browser saw, kept so opening Drafts paints at once
 * instead of blocking on a provider round trip (sprint-mail-2#533). Draft
 * metadata only: a draft's body is fetched when the reader opens it.
 */
export function readCachedDraftsPage(
  list: ListKey,
): MailDraftsPage | undefined {
  const cached = readFallbackDraftsPage(list);
  return cached?.invalidated ? undefined : cached?.page;
}

export function readFallbackDraftsPage(
  list: ListKey,
): { page: MailDraftsPage; invalidated: boolean } | undefined {
  if (!list) return undefined;
  const store = storage();
  if (!store) return undefined;
  try {
    const key = keyFor(list);
    if (failedRemovals.has(key)) return undefined;
    const raw = store.getItem(key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as {
      version?: number;
      page?: MailDraftsPage;
      invalidated?: boolean;
    };
    if (parsed.version !== VERSION) return undefined;
    const page = parsed.page;
    if (!page || !Array.isArray(page.drafts)) return undefined;
    return { page, invalidated: parsed.invalidated === true };
  } catch {
    return undefined;
  }
}

export function writeCachedDraftsPage(
  list: ListKey,
  page: MailDraftsPage | undefined,
  invalidated = false,
): void {
  if (!list || !page) return;
  const store = storage();
  if (!store) return;
  try {
    const payload = JSON.stringify({
      version: VERSION,
      page,
      ...(invalidated ? { invalidated: true } : {}),
    });
    // Measure bytes, not characters, so a page of non-ASCII subjects is bounded too.
    if (new TextEncoder().encode(payload).length > MAX_BYTES) {
      clearCachedDraftsPage(list);
      return;
    }
    const key = keyFor(list);
    store.setItem(key, payload);
    failedRemovals.delete(key);
  } catch {
    clearCachedDraftsPage(list);
  }
}

export function clearCachedDraftsPage(list: ListKey): void {
  if (!list) return;
  const key = keyFor(list);
  try {
    const store = storage();
    if (!store) return;
    store.removeItem(key);
    failedRemovals.delete(key);
  } catch {
    failedRemovals.add(key);
  }
}

const DRAFT_MEMBERSHIP_ACTIONS = new Set([
  "manage-gmail-draft",
  "send-gmail-draft",
  "send-gmail-message",
  "flush-gmail-outbox",
  "schedule-gmail-send",
  "flush-scheduled-gmail-sends",
]);

/**
 * A draft written outside this tab (the Ask AI agent saves drafts on the
 * server) leaves the stored page without it. Mark each page invalid so it
 * cannot serve as fresh initial data, but retain it for failed-read fallback.
 * No provider call is made here.
 */
export function forgetCachedDraftsPagesOnDraftWrite(event: unknown): void {
  if (!event || typeof event !== "object") return;
  const { source, key } = event as { source?: unknown; key?: unknown };
  if (
    source !== "action" ||
    typeof key !== "string" ||
    !DRAFT_MEMBERSHIP_ACTIONS.has(key)
  )
    return;
  const store = storage();
  if (!store) return;
  try {
    const keys: string[] = [];
    for (let index = 0; index < store.length; index++) {
      const name = store.key(index);
      if (name?.startsWith(PREFIX)) keys.push(name);
    }
    for (const name of keys) {
      const raw = store.getItem(name);
      if (!raw) continue;
      let entry: unknown;
      try {
        entry = JSON.parse(raw);
      } catch {
        continue;
      }
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const cached = entry as { version?: unknown; page?: unknown };
      if (
        cached.version !== VERSION ||
        !cached.page ||
        typeof cached.page !== "object" ||
        !Array.isArray((cached.page as { drafts?: unknown }).drafts)
      )
        continue;
      store.setItem(name, JSON.stringify({ ...cached, invalidated: true }));
    }
  } catch {
    // A blocked store cannot persist invalidation.
  }
}
