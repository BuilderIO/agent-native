import type { MailSplitConfiguration } from "../../shared/mail-local-types.js";
import {
  normalizeCacheOwner,
  verifiedCacheOwner,
} from "./mail-connection-cache.js";
import type { MailLocalSnapshot } from "./mail-local-store.js";

const VERSION = 1;
const MAX_BYTES = 64 * 1024;
const KEY_PREFIX = "mail2.split-config.v1:";

interface CachedSplitConfigurations {
  version: number;
  last: string;
  byAccount: Record<string, MailSplitConfiguration>;
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function keyFor(owner: string | null = verifiedCacheOwner()): string | null {
  const normalized = normalizeCacheOwner(owner);
  return normalized ? `${KEY_PREFIX}${encodeURIComponent(normalized)}` : null;
}

function readAll(owner: string | null): CachedSplitConfigurations | undefined {
  const store = storage();
  const key = keyFor(owner);
  if (!store || !key) return undefined;
  try {
    const raw = store.getItem(key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Partial<CachedSplitConfigurations>;
    if (
      parsed.version !== VERSION ||
      typeof parsed.last !== "string" ||
      !parsed.byAccount ||
      typeof parsed.byAccount !== "object"
    )
      return undefined;
    return parsed as CachedSplitConfigurations;
  } catch {
    return undefined;
  }
}

function isConfiguration(value: unknown): value is MailSplitConfiguration {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<MailSplitConfiguration>;
  return (
    typeof record.accountEmail === "string" &&
    Boolean(record.accountEmail) &&
    Array.isArray(record.labels) &&
    Boolean(record.settings) &&
    Array.isArray(record.settings?.splits) &&
    Array.isArray(record.settings?.order) &&
    typeof record.settings?.revision === "number"
  );
}

export function readCachedSplitConfiguration(
  accountEmail: string,
  owner: string | null = verifiedCacheOwner(),
): MailSplitConfiguration | undefined {
  const all = readAll(owner);
  if (!all) return undefined;
  const account = (accountEmail.trim() || all.last).toLowerCase();
  const configuration = account ? all.byAccount[account] : undefined;
  return isConfiguration(configuration) ? configuration : undefined;
}

export function writeCachedSplitConfiguration(
  configuration: MailSplitConfiguration,
  owner: string | null = verifiedCacheOwner(),
): void {
  const store = storage();
  const key = keyFor(owner);
  const account = configuration.accountEmail.trim().toLowerCase();
  if (!store || !key || !account || !isConfiguration(configuration)) return;
  const previous = readAll(owner);
  const current = previous?.byAccount[account];
  if (
    previous?.last === account &&
    current &&
    JSON.stringify(current) === JSON.stringify(configuration)
  )
    return;
  try {
    const payload = JSON.stringify({
      version: VERSION,
      last: account,
      byAccount: { ...previous?.byAccount, [account]: configuration },
    } satisfies CachedSplitConfigurations);
    if (new TextEncoder().encode(payload).length > MAX_BYTES) {
      store.setItem(
        key,
        JSON.stringify({
          version: VERSION,
          last: account,
          byAccount: { [account]: configuration },
        } satisfies CachedSplitConfigurations),
      );
      return;
    }
    store.setItem(key, payload);
  } catch {}
}

export function clearCachedSplitConfiguration(
  owner: string | null = verifiedCacheOwner(),
): void {
  const store = storage();
  const key = keyFor(owner);
  if (!store || !key) return;
  try {
    store.removeItem(key);
  } catch {}
}

export function withCachedSplitConfiguration(
  snapshot: MailLocalSnapshot,
  cached: MailSplitConfiguration | undefined,
): MailLocalSnapshot {
  if (!cached || snapshot.status !== "opening") return snapshot;
  const current = snapshot.configuration;
  if (current.settings.revision !== 0) return snapshot;
  if (
    current.accountEmail &&
    current.accountEmail.toLowerCase() !== cached.accountEmail.toLowerCase()
  )
    return snapshot;
  return { ...snapshot, configuration: cached };
}
