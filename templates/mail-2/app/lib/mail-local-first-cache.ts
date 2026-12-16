import {
  normalizeCacheOwner,
  verifiedCacheOwner,
} from "./mail-connection-cache.js";

const KEY_PREFIX = "mail2.local-first-flag.v1:";

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch (error) {
    console.warn("Local-first flag cache is unavailable.", error);
    return null;
  }
}

function keyFor(owner: string | null): string | null {
  const normalized = normalizeCacheOwner(owner);
  return normalized ? `${KEY_PREFIX}${encodeURIComponent(normalized)}` : null;
}

export function readCachedLocalFirstFlag(
  owner: string | null = verifiedCacheOwner(),
): boolean | undefined {
  const key = keyFor(owner);
  if (!key) return undefined;
  try {
    const raw = storage()?.getItem(key);
    return raw === "1" ? true : raw === "0" ? false : undefined;
  } catch (error) {
    console.warn("Local-first flag cache could not be read.", error);
    return undefined;
  }
}

export function writeCachedLocalFirstFlag(
  enabled: boolean,
  owner: string | null = verifiedCacheOwner(),
): void {
  const key = keyFor(owner);
  if (!key) return;
  try {
    storage()?.setItem(key, enabled ? "1" : "0");
  } catch (error) {
    console.warn("Local-first flag cache could not be written.", error);
  }
}
