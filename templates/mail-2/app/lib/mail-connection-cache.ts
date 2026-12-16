import type { MailConnectionState } from "../../shared/mail-connection-state.js";

const VERSION = 1;
const MAX_BYTES = 64 * 1024;
const OWNER_STORAGE_KEY = "mail-2:last-verified-cache-owner";
const KEY_PREFIX = "mail2.connection-state.v1:";

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function normalizeCacheOwner(
  owner: string | null | undefined,
): string | null {
  if (typeof owner !== "string") return null;
  if (!owner.trim() || owner !== owner.trim()) return null;
  return owner;
}

export function verifiedCacheOwner(): string | null {
  try {
    return normalizeCacheOwner(
      window.sessionStorage.getItem(OWNER_STORAGE_KEY),
    );
  } catch {
    return null;
  }
}

function keyFor(owner: string | null = verifiedCacheOwner()): string | null {
  const normalized = normalizeCacheOwner(owner);
  return normalized ? `${KEY_PREFIX}${encodeURIComponent(normalized)}` : null;
}

/**
 * The last connection state this browser saw, kept so the account switcher,
 * inbox and Drafts paint at once instead of blocking on a provider round trip
 * (sprint-mail-2#533). The connection read still runs and replaces it; this is
 * a paint hint, never the authority on which accounts are connected. The cache
 * is scoped to the verified cache owner and cleared on sign-out.
 */
export function readCachedConnectionState(
  owner: string | null = verifiedCacheOwner(),
): MailConnectionState | undefined {
  const store = storage();
  const key = keyFor(owner);
  if (!store || !key) return undefined;
  try {
    const raw = store.getItem(key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as {
      version?: number;
      state?: MailConnectionState;
    };
    if (parsed.version !== VERSION) return undefined;
    const state = parsed.state;
    if (!state || !Array.isArray(state.accounts)) return undefined;
    return state;
  } catch {
    return undefined;
  }
}

export function writeCachedConnectionState(
  state: MailConnectionState | undefined,
  owner: string | null = verifiedCacheOwner(),
): void {
  const store = storage();
  const key = keyFor(owner);
  if (!store || !key || !state) return;
  try {
    const payload = JSON.stringify({ version: VERSION, state });
    if (new TextEncoder().encode(payload).length > MAX_BYTES) {
      store.removeItem(key);
      return;
    }
    store.setItem(key, payload);
  } catch {
    // A full or blocked store must not break the connection read.
  }
}

export function clearCachedConnectionState(
  owner: string | null = verifiedCacheOwner(),
): void {
  const store = storage();
  const key = keyFor(owner);
  if (!store || !key) return;
  try {
    store.removeItem(key);
  } catch {
    // Sign-out cleanup must not throw on a blocked store.
  }
}

export function retryUnsentConnectionRead(
  failures: number,
  error: unknown,
): boolean {
  return (
    failures < 3 &&
    (error as { code?: unknown }).code === "request_failed" &&
    (error as { status?: unknown }).status === undefined
  );
}
