import Dexie, { type EntityTable, type Table } from "dexie";

import type { InboxThreadItem } from "../../shared/inbox-threads.js";
import type { MailIdentityAlias } from "../../shared/mail-identity.js";
import { parseMailIdentityAliases } from "../../shared/mail-identity.js";
import {
  compareLocalMailThreadsForList,
  getMailCacheScopeKey,
  routeThreadToLists,
} from "../../shared/mail-local-model.js";
import type {
  LocalMailThread,
  MailCacheModifier,
  MailCacheScope,
  MailListMembership,
  MailListState,
  MailMessageMetadata,
  MailSplitConfiguration,
  MailSyncProfile,
} from "../../shared/mail-local-types.js";
import type { InboxThreadDetailResult } from "../../shared/thread-detail.js";
import {
  readActiveMailConnection,
  withMailConnectionLock,
  writeActiveMailConnection,
} from "./mail-local-lifecycle.js";

export { readActiveMailConnection } from "./mail-local-lifecycle.js";

export interface MailCacheMeta {
  key: string;
  value: string | MailSplitConfiguration | MailSyncProfile;
}

export interface MailCachedBody {
  threadId: string;
  cachedAt: number;
  detail: InboxThreadDetailResult;
  historyId: string | null;
}

export type MailAccountProfileVersions = ReadonlyMap<string, string | null>;

type MailProfileWithAliases = MailSyncProfile & {
  aliases?: readonly MailIdentityAlias[];
};

export class MailCachedProfileChangedError extends Error {
  readonly code = "mail_profile_changed";
}

/** A local cache exists but its contents cannot be trusted for its scope. */
export class MailLocalCacheUnreadableError extends Error {
  readonly code = "mail_cache_unreadable";
  constructor(message: string) {
    super(message);
    this.name = "MailLocalCacheUnreadableError";
  }
}

const DATABASE_PREFIX = "mail-2-local:";

function mailCacheDatabaseName(scope: MailCacheScope): string {
  return `${DATABASE_PREFIX}${encodeURIComponent(getMailCacheScopeKey(scope))}`;
}

function parseCacheIdentity(name: string): unknown[] {
  let identity: unknown;
  try {
    identity = JSON.parse(
      decodeURIComponent(name.slice(DATABASE_PREFIX.length)),
    );
  } catch {
    throw new MailLocalCacheUnreadableError(
      "A local Mail cache has an unreadable identity.",
    );
  }
  if (!Array.isArray(identity) || identity.length !== 4)
    throw new MailLocalCacheUnreadableError(
      "A local Mail cache has an unreadable identity.",
    );
  return identity;
}

/**
 * Opens a cache database only if it already exists. Readers that scan
 * `Dexie.getDatabaseNames()` must never create a database: a cache cleared
 * after it was listed would otherwise come back as an empty, unstamped shell.
 */
async function openExistingMailCache(name: string): Promise<Dexie | null> {
  const database = new Dexie(name);
  try {
    await database.open();
    return database;
  } catch (error) {
    database.close();
    if (
      error instanceof Dexie.NoSuchDatabaseError ||
      (error instanceof Error && error.name === "NoSuchDatabaseError")
    )
      return null;
    throw error;
  }
}

/**
 * Reads the stamped scope of an existing cache. A cache an older build created
 * without stamping it (the open-before-stamp window) holds no rows at all; it
 * is stamped here, which is exactly what its store would have written. A cache
 * with any data but no scope, or with another scope, is unreadable.
 */
async function readStampedScope(
  database: Dexie,
  scopeKey: string,
): Promise<void> {
  const meta = database.table<MailCacheMeta, string>("meta");
  const saved = await meta.get("scope");
  if (saved?.value === scopeKey) return;
  if (saved)
    throw new MailLocalCacheUnreadableError(
      "A local Mail cache has an unreadable scope.",
    );
  await database.transaction("rw", database.tables, async () => {
    const current = await meta.get("scope");
    if (current?.value === scopeKey) return;
    const counts = current
      ? [1]
      : await Promise.all(database.tables.map((table) => table.count()));
    if (counts.some((count) => count > 0))
      throw new MailLocalCacheUnreadableError(
        "A local Mail cache has an unreadable scope.",
      );
    await meta.add({ key: "scope", value: scopeKey });
  });
}

export function mailProfileVersion(
  profile: MailSyncProfile | null,
): string | null {
  if (!profile) return null;
  const aliases = (profile as MailProfileWithAliases).aliases;
  const parsedAliases = parseMailIdentityAliases(aliases, profile.accountEmail);
  return JSON.stringify({
    kind: profile.kind,
    accountEmail: profile.accountEmail,
    connectionId: profile.connectionId,
    historyId: profile.historyId,
    aliases: parsedAliases
      ? parsedAliases.map((alias) => ({
          email: alias.email,
          isPrimary: alias.isPrimary,
          isDefault: alias.isDefault,
          treatAsAlias: alias.treatAsAlias,
          active: alias.active,
          verificationStatus: alias.verificationStatus ?? null,
        }))
      : null,
  });
}

function cachedProfile(value: unknown): MailSyncProfile | null {
  if (
    !value ||
    typeof value !== "object" ||
    !("kind" in value) ||
    value.kind !== "profile" ||
    !("accountEmail" in value) ||
    typeof value.accountEmail !== "string" ||
    !("connectionId" in value) ||
    typeof value.connectionId !== "string" ||
    !("historyId" in value) ||
    typeof value.historyId !== "string"
  )
    return null;
  const profile = value as MailSyncProfile;
  mailProfileVersion(profile);
  return profile;
}

async function readMailAccountProfileVersions(
  ownerId: string,
  orgId: string | null,
  accountEmail: string,
): Promise<Map<string, string | null>> {
  const versions = new Map<string, string | null>();
  for (const name of await Dexie.getDatabaseNames()) {
    if (!name.startsWith(DATABASE_PREFIX)) continue;
    const identity = parseCacheIdentity(name);
    if (
      identity[0] !== ownerId ||
      identity[1] !== orgId ||
      identity[2] !== accountEmail.trim().toLowerCase() ||
      typeof identity[3] !== "string"
    )
      continue;
    const connectionId = identity[3];
    const scope: MailCacheScope = {
      ownerId,
      orgId,
      accountEmail,
      connectionId,
    };
    const database = await openExistingMailCache(name);
    if (!database) continue;
    try {
      const scopeKey = getMailCacheScopeKey(scope);
      await readStampedScope(database, scopeKey);
      const meta = database.table<MailCacheMeta, string>("meta");
      const state = await database.transaction("r", meta, async () => {
        const [scopeRecord, profileRecord] = await Promise.all([
          meta.get("scope"),
          meta.get("profile"),
        ]);
        if (scopeRecord?.value !== scopeKey)
          throw new MailLocalCacheUnreadableError(
            "A local Mail cache has an unreadable scope.",
          );
        if (!profileRecord) return null;
        if (typeof profileRecord.value === "string")
          throw new MailLocalCacheUnreadableError(
            "A local Mail profile is unreadable.",
          );
        const profile = cachedProfile(profileRecord.value);
        if (
          !profile ||
          profile.connectionId !== connectionId ||
          profile.accountEmail.toLowerCase() !== accountEmail.toLowerCase()
        )
          throw new MailLocalCacheUnreadableError(
            "A local Mail profile does not match its scope.",
          );
        return mailProfileVersion(profile);
      });
      versions.set(connectionId, state);
    } finally {
      database.close();
    }
  }
  return versions;
}

export async function captureMailAccountProfileVersions(
  ownerId: string,
  orgId: string | null,
  accountEmail: string,
): Promise<MailAccountProfileVersions> {
  return withMailConnectionLock(
    () => readMailAccountProfileVersions(ownerId, orgId, accountEmail),
    true,
  );
}

export async function prepareMailProfileRefresh(
  scope: MailCacheScope,
  profile: MailSyncProfile,
  observed: MailAccountProfileVersions,
): Promise<string> {
  if (
    profile.kind !== "profile" ||
    profile.accountEmail.trim().toLowerCase() !==
      scope.accountEmail.trim().toLowerCase() ||
    profile.connectionId !== scope.connectionId ||
    !parseMailIdentityAliases(
      (profile as MailProfileWithAliases).aliases,
      scope.accountEmail,
    )
  )
    throw new Error("Mail profile does not match the selected cache scope.");
  const nextVersion = mailProfileVersion(profile)!;
  return withMailConnectionLock(async () => {
    const current = await readMailAccountProfileVersions(
      scope.ownerId,
      scope.orgId,
      scope.accountEmail,
    );
    const connectionId = scope.connectionId;
    const keys = new Set([...observed.keys(), ...current.keys()]);
    const changed = [...keys].filter(
      (key) =>
        observed.has(key) !== current.has(key) ||
        observed.get(key) !== current.get(key),
    );
    if (
      changed.length &&
      !(
        changed.length === 1 &&
        changed[0] === connectionId &&
        current.has(connectionId) &&
        current.get(connectionId) === nextVersion
      )
    )
      throw new MailCachedProfileChangedError(
        "The cached Mail profiles changed while the account profile was loading.",
      );

    const database = new MailLocalDatabase(scope);
    try {
      let preparedVersion: string | null = null;
      await database.transaction(
        "rw",
        [database.meta, database.lists],
        async () => {
          const [scopeRecord, profileRecord] = await Promise.all([
            database.meta.get("scope"),
            database.meta.get("profile"),
          ]);
          const wasPresent = observed.has(connectionId);
          if (!wasPresent) {
            // Creating the database stamps its scope, so a cache this call
            // just created (or one another store created and has not yet
            // written a profile into) has a matching scope and nothing else.
            if (
              profileRecord ||
              (scopeRecord && scopeRecord.value !== getMailCacheScopeKey(scope))
            ) {
              const appeared = profileRecord
                ? cachedProfile(profileRecord.value)
                : null;
              if (
                scopeRecord?.value === getMailCacheScopeKey(scope) &&
                appeared &&
                mailProfileVersion(appeared) === nextVersion
              ) {
                preparedVersion = nextVersion;
                return;
              }
              throw new MailCachedProfileChangedError(
                "The Mail cache appeared while the account profile was loading.",
              );
            }
            await database.meta.bulkPut([
              { key: "scope", value: getMailCacheScopeKey(scope) },
              { key: "profile", value: profile },
            ]);
            preparedVersion = nextVersion;
            return;
          }
          if (scopeRecord?.value !== getMailCacheScopeKey(scope))
            throw new Error(
              "The Mail cache identity does not match its scope.",
            );
          let currentProfile: MailSyncProfile | null = null;
          if (profileRecord) {
            if (typeof profileRecord.value === "string")
              throw new Error("The cached Mail profile is unreadable.");
            currentProfile = cachedProfile(profileRecord.value);
            if (!currentProfile)
              throw new Error("The cached Mail profile is invalid.");
          }
          const currentVersion = currentProfile
            ? mailProfileVersion(currentProfile)
            : null;
          const observedVersion = observed.get(connectionId) ?? null;
          if (currentVersion === observedVersion) {
            if (currentProfile) preparedVersion = currentVersion;
            else {
              if (wasPresent) {
                const lists = await database.lists.toArray();
                if (lists.length)
                  await database.lists.bulkPut(
                    lists.map((list) => ({
                      ...list,
                      pageToken: null,
                      minSort: null,
                      complete: false,
                      totalEstimate: null,
                      metadataTraversalComplete: false,
                    })),
                  );
              }
              await database.meta.put({ key: "profile", value: profile });
              preparedVersion = nextVersion;
            }
            return;
          }
          if (currentVersion === nextVersion) {
            preparedVersion = nextVersion;
            return;
          }
          throw new MailCachedProfileChangedError(
            "The cached Mail profile changed while the account profile was loading.",
          );
        },
      );
      if (preparedVersion === null)
        throw new Error("The Mail profile refresh was not prepared.");
      return preparedVersion;
    } finally {
      database.close();
    }
  }, true);
}

export async function findCachedMailProfile(
  ownerId: string,
  orgId: string | null,
  accountEmail: string,
): Promise<MailSyncProfile | null> {
  const activeConnectionId = readActiveMailConnection(
    ownerId,
    orgId,
    accountEmail,
  );
  const matches: MailSyncProfile[] = [];
  for (const name of await Dexie.getDatabaseNames()) {
    if (!name.startsWith(DATABASE_PREFIX)) continue;
    const identity = parseCacheIdentity(name);
    if (
      identity[0] !== ownerId ||
      identity[1] !== orgId ||
      identity[2] !== accountEmail.toLowerCase() ||
      typeof identity[3] !== "string"
    )
      continue;
    if (activeConnectionId !== null && identity[3] !== activeConnectionId)
      continue;
    const connectionId = identity[3];
    const database = await openExistingMailCache(name);
    if (!database) continue;
    try {
      const meta = database.table<MailCacheMeta, string>("meta");
      const [record, scopeRecord] = await database.transaction("r", meta, () =>
        Promise.all([meta.get("profile"), meta.get("scope")]),
      );
      const profile =
        record && typeof record.value !== "string"
          ? cachedProfile(record.value)
          : null;
      if (
        profile &&
        profile.connectionId === connectionId &&
        profile.accountEmail.toLowerCase() === accountEmail.toLowerCase() &&
        scopeRecord?.value ===
          getMailCacheScopeKey({ ownerId, orgId, accountEmail, connectionId })
      )
        matches.push(profile);
    } finally {
      database.close();
    }
  }
  return matches.length === 1 ? matches[0]! : null;
}

export async function readCachedMailInboxPreview(
  scope: MailCacheScope,
  profile: MailSyncProfile,
  listId: string,
  limit: number,
): Promise<InboxThreadItem[]> {
  const database = await openExistingMailCache(mailCacheDatabaseName(scope));
  if (!database) return [];
  try {
    const meta = database.table<MailCacheMeta, string>("meta");
    const modifiers = database.table<MailCacheModifier, string>("modifiers");
    const memberships = database.table<MailListMembership, [string, string]>(
      "memberships",
    );
    const threads = database.table<LocalMailThread, string>("threads");
    return await database.transaction(
      "r",
      [meta, modifiers, memberships, threads],
      async () => {
        const [stamp, configuration, pending] = await Promise.all([
          meta.get("scope"),
          meta.get("configuration"),
          modifiers.count(),
        ]);
        if (stamp?.value !== getMailCacheScopeKey(scope))
          throw new MailLocalCacheUnreadableError(
            "Mail preview scope did not match the account.",
          );
        const config = configuration?.value;
        if (
          pending > 0 ||
          !config ||
          typeof config === "string" ||
          !("settings" in config) ||
          config.accountEmail.toLowerCase() !== scope.accountEmail.toLowerCase()
        )
          return [];

        const keys = await memberships
          .where("[listId+sort]")
          .between([listId, Dexie.minKey], [listId, Dexie.maxKey], true, true)
          .reverse()
          .limit(limit)
          .primaryKeys();
        const result = await threads.bulkGet(
          keys.map(([, threadId]) => threadId),
        );
        const routing = {
          accountEmail: scope.accountEmail,
          aliases: profile.aliases,
          labels: config.labels,
          ...(config.autoLabels ? { autoLabels: config.autoLabels } : {}),
        };
        return result
          .filter((thread): thread is LocalMailThread =>
            Boolean(
              thread &&
              routeThreadToLists(thread, config.settings, routing).includes(
                listId,
              ),
            ),
          )
          .sort((left, right) =>
            compareLocalMailThreadsForList(listId, left, right),
          )
          .map((thread) => thread.item);
      },
    );
  } finally {
    database.close();
  }
}

export async function recordActiveMailConnection(
  scope: MailCacheScope,
  profile: MailSyncProfile,
  expectedConnectionId: string | null,
): Promise<void> {
  if (
    profile.kind !== "profile" ||
    profile.accountEmail.trim().toLowerCase() !==
      scope.accountEmail.trim().toLowerCase() ||
    profile.connectionId !== scope.connectionId ||
    !parseMailIdentityAliases(
      (profile as MailProfileWithAliases).aliases,
      scope.accountEmail,
    )
  )
    throw new Error("Mail profile does not match the active cache scope.");
  await withMailConnectionLock(async () => {
    const database = new MailLocalDatabase(scope);
    try {
      if (!(await Dexie.exists(database.name)))
        throw new Error("The active Mail cache has not been created.");
      const savedScope = await database.meta.get("scope");
      const savedProfile = await database.meta.get("profile");
      const persistedProfile =
        savedProfile && typeof savedProfile.value !== "string"
          ? cachedProfile(savedProfile.value)
          : null;
      if (
        savedScope?.value !== getMailCacheScopeKey(scope) ||
        !persistedProfile ||
        persistedProfile.connectionId !== profile.connectionId ||
        persistedProfile.accountEmail.toLowerCase() !==
          profile.accountEmail.toLowerCase() ||
        mailProfileVersion(persistedProfile) !== mailProfileVersion(profile)
      )
        throw new Error("The active Mail cache profile has not been saved.");
      writeActiveMailConnection(
        scope.ownerId,
        scope.orgId,
        scope.accountEmail,
        scope.connectionId,
        expectedConnectionId,
      );
    } finally {
      database.close();
    }
  }, true);
}

export class MailLocalDatabase extends Dexie {
  threads!: EntityTable<LocalMailThread, "id">;
  messages!: EntityTable<MailMessageMetadata, "id">;
  memberships!: Table<MailListMembership, [string, string]>;
  lists!: EntityTable<MailListState, "id">;
  modifiers!: EntityTable<MailCacheModifier, "id">;
  bodies!: EntityTable<MailCachedBody, "threadId">;
  meta!: EntityTable<MailCacheMeta, "key">;

  constructor(readonly scope: MailCacheScope) {
    super(mailCacheDatabaseName(scope));
    const scopeKey = getMailCacheScopeKey(scope);
    // Stamp the scope in the same versionchange transaction that creates the
    // database. A store opens its database before it takes the cross-tab
    // connection lock, so stamping later (verifyScope) left a window where
    // another tab's profile capture found a cache with no scope and failed
    // it as unreadable.
    this.on("populate", (transaction) => {
      transaction.table("meta").add({ key: "scope", value: scopeKey });
    });
    this.version(1).stores({
      threads: "id,sort",
      messages: "id,threadId",
      memberships: "[listId+threadId],[listId+sort],threadId,listId",
      lists: "id",
      modifiers: "id,threadId,sequence,status",
      bodies: "threadId,cachedAt",
      meta: "key",
    });
  }

  async verifyScope(): Promise<void> {
    const key = getMailCacheScopeKey(this.scope);
    await this.transaction("rw", this.meta, async () => {
      const saved = await this.meta.get("scope");
      if (saved && saved.value !== key)
        throw new Error(
          "Mail cache identity does not match its granted connection.",
        );
      if (!saved) await this.meta.put({ key: "scope", value: key });
    });
  }
}
