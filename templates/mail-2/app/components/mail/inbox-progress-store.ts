// Device-local cache for the Inbox Zero record. The durable copy is the user's
// server setting (see `server/lib/mail-inbox-progress.ts` and the get/update
// actions); this cache paints the dialog without waiting on a round trip. A
// missing or corrupt store degrades to an empty record rather than throwing:
// progress is a nicety and must never take the inbox down with it.
import {
  EMPTY_MAIL_INBOX_PROGRESS,
  advanceMailInboxProgress,
  normalizeMailInboxProgress,
  shouldIncrementInboxZeroStreak,
  type MailInboxProgress,
} from "../../../shared/mail-inbox-progress";

const PROGRESS_PREFIX = "mail-2.inbox-progress:";
const PENDING_PREFIX = "mail-2.inbox-progress-pending:";
const pendingHitsMemory = new Set<string>();

function storage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function inboxProgressStorageKey(accountEmail: string): string {
  return `${PROGRESS_PREFIX}${accountEmail.trim().toLowerCase()}`;
}

export function loadMailInboxProgress(accountEmail: string): MailInboxProgress {
  const store = storage();
  if (!store) return EMPTY_MAIL_INBOX_PROGRESS;
  const raw = store.getItem(inboxProgressStorageKey(accountEmail));
  if (!raw) return EMPTY_MAIL_INBOX_PROGRESS;
  try {
    return normalizeMailInboxProgress(JSON.parse(raw));
  } catch {
    return EMPTY_MAIL_INBOX_PROGRESS;
  }
}

export function saveMailInboxProgress(
  accountEmail: string,
  progress: MailInboxProgress,
): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(
      inboxProgressStorageKey(accountEmail),
      JSON.stringify(progress),
    );
  } catch {
    // A full or blocked store keeps the in-memory value for this session.
  }
}

export function inboxProgressPendingKey(accountEmail: string): string {
  return `${PENDING_PREFIX}${accountEmail.trim().toLowerCase()}`;
}

// A hit whose server write failed is kept pending so the next hydration can
// retry it. The server write is idempotent within a week, so a retry after a
// lost response cannot double count, and a retry after a real failure records
// the hit instead of discarding it.
export function hasPendingInboxZeroHit(accountEmail: string): boolean {
  const key = inboxProgressPendingKey(accountEmail);
  if (pendingHitsMemory.has(key)) return true;
  const store = storage();
  if (!store) return false;
  try {
    return store.getItem(key) === "1";
  } catch {
    return false;
  }
}

export function markPendingInboxZeroHit(accountEmail: string): void {
  const key = inboxProgressPendingKey(accountEmail);
  pendingHitsMemory.add(key);
  const store = storage();
  if (!store) return;
  try {
    store.setItem(key, "1");
  } catch {}
}

export function clearPendingInboxZeroHit(accountEmail: string): void {
  const key = inboxProgressPendingKey(accountEmail);
  pendingHitsMemory.delete(key);
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(key);
  } catch {
    // Nothing to clear when the store is unavailable.
  }
}

// Applies the weekly gate and the record math, then persists. Returns the
// record that should now be shown. Re-entrant calls in the same week are
// no-ops, so an effect may safely call this whenever the inbox is empty.
export function recordInboxZeroHit(
  accountEmail: string,
  now: Date = new Date(),
): MailInboxProgress {
  const current = loadMailInboxProgress(accountEmail);
  if (!shouldIncrementInboxZeroStreak(current, now)) return current;
  const next = advanceMailInboxProgress(current, now);
  saveMailInboxProgress(accountEmail, next);
  return next;
}
