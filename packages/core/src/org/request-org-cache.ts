import { randomBytes } from "node:crypto";

import { defineCache, requestScopedMap, type Cache } from "../cache/index.js";

/**
 * Per-request memo of the `org_members` read behind `resolveOrgIdForEmail`,
 * keyed on the active AsyncLocalStorage `RequestContext` (WeakMap → freed with
 * the request) and then on the lowercased email. Mirrors the settings cache in
 * `settings/store.ts`.
 *
 * The `event.context` caches in `context.ts` only cover call chains that carry
 * an h3 event. Identity resolution for credential lookups, agent runs, A2A,
 * MCP, and adapter-authenticated action calls has no event, so every one of
 * those callers used to pay its own round trip for the same answer — on a
 * remote Postgres that is ~83ms each.
 *
 * TRAP: the key is the email, never "the current request's user". A single
 * request legitimately resolves several addresses (the signed-in caller plus a
 * run owner or credential subject), so a context-only key would answer one
 * identity with another's memberships.
 */
const requestOrgIds = requestScopedMap<Promise<string[]>>();

export function requestMemberOrgIds(
  email: string,
  load: () => Promise<string[]>,
): Promise<string[]> {
  const cache = requestOrgIds();
  if (!cache) return load();
  const key = email.trim().toLowerCase();
  let pending = cache.get(key);
  if (!pending) {
    pending = load().catch((err) => {
      cache.delete(key);
      throw err;
    });
    cache.set(key, pending);
  }
  return pending;
}

const MEMBER_ORGS_TTL_MS = 15_000;

const processMemberships = defineCache<unknown[] | null>({
  name: "org.memberships",
  ttlMs: MEMBER_ORGS_TTL_MS,
  maxEntries: 2_048,
});

export function cachedMemberships<T>(
  email: string,
  load: () => Promise<T[] | null>,
): Promise<T[] | null> {
  return processMemberships.getOrLoad(email.trim().toLowerCase(), load, {
    cacheIf: (rows) => rows !== null && rows.length > 0,
  }) as Promise<T[] | null>;
}

/**
 * Workspace-app access facts re-read by every guarded `/_agent-native/*` and
 * `/api/*` request: the `workspace_apps` row, the caller's org member row, the
 * org's allowed domain, the local app-enabled flag, and the dispatch registry
 * answer. They share the membership TTL and `invalidateMemberOrgCaches`, so a
 * change on this instance clears them. A change made on another instance, or
 * by the dispatch service, is honored within the TTL.
 */
const processWorkspaceAccess = defineCache<unknown>({
  name: "org.workspace-access",
  ttlMs: MEMBER_ORGS_TTL_MS,
  maxEntries: 4_096,
});

export function workspaceAccessCache<T>(): Cache<T> {
  return processWorkspaceAccess as Cache<T>;
}

const memberOrgCacheInvalidators = new Set<() => void>();

export function registerMemberOrgCacheInvalidator(fn: () => void): () => void {
  memberOrgCacheInvalidators.add(fn);
  return () => {
    memberOrgCacheInvalidators.delete(fn);
  };
}

export function invalidateMemberOrgCaches(): void {
  requestOrgIds()?.clear();
  void processMemberships.clear();
  void processWorkspaceAccess.clear();
  for (const invalidate of memberOrgCacheInvalidators) {
    invalidate();
  }
}

export const ACTIVE_ORG_SETTING_KEY = "active-org-id";

export type ActiveOrgSetting = { orgId: string | null } | null;

/**
 * Rotated by every request that changes its caller's `active-org-id` and by
 * every new session, and part of the cache key below. A browser that switched
 * organizations or signed in carries the new value on its next request, so
 * every instance misses and reads the current selection, while an instance
 * that still holds the previous answer serves it only to requests that never
 * saw the change. The value selects a cache entry and nothing else: a forged
 * one can only cause a miss.
 */
export const ORG_SELECTION_COOKIE = "an_org_selection";
const ORG_SELECTION_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

export function newOrgSelection(): string {
  return randomBytes(18).toString("base64url");
}

/**
 * Every well-formed copy, joined: a partitioned and an unpartitioned copy can
 * both arrive, and a rotation of either must change the key.
 */
export function orgSelectionFromCookieHeader(
  header: string | null | undefined,
): string {
  const values: string[] = [];
  for (const part of header?.split(";") ?? []) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() !== ORG_SELECTION_COOKIE) continue;
    const value = part.slice(separator + 1).trim();
    if (ORG_SELECTION_PATTERN.test(value)) values.push(value);
  }
  return values.join(".");
}

/**
 * The `active-org-id` preference, held across requests for the same TTL as
 * the memberships it selects from, keyed by email and org selection. It only
 * chooses among memberships, so a stale value can never select an org the
 * caller no longer belongs to. `user-settings` invalidates this instance's
 * entries on every write to the key, and the generation check stops a read
 * that raced a write from caching the old value here.
 */
const processActiveOrgSettings = defineCache<ActiveOrgSetting>({
  name: "org.active-org-setting",
  ttlMs: MEMBER_ORGS_TTL_MS,
  maxEntries: 2_048,
});

export function cachedActiveOrgSetting(
  email: string,
  orgSelection: string,
  load: () => Promise<ActiveOrgSetting>,
): Promise<ActiveOrgSetting> {
  return processActiveOrgSettings.getOrLoad(
    `${orgSelection}:${email.trim().toLowerCase()}`,
    load,
  );
}

export function invalidateActiveOrgSettingCache(): void {
  void processActiveOrgSettings.clear();
}

export function __resetProcessMemberOrgCacheForTests(): void {
  void processMemberships.clear();
  void processActiveOrgSettings.clear();
  void processWorkspaceAccess.clear();
  for (const invalidate of memberOrgCacheInvalidators) {
    invalidate();
  }
}
