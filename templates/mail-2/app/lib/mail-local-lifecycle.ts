import Dexie from "dexie";

const DATABASE_PREFIX = "mail-2-local:";
const CLEAR_MARKER_PREFIX = "mail-2-local:clear:";
const CLEAR_MARKER_VALUE = "pending";
const ACTIVE_CONNECTION_PREFIX = "mail-2-active:";

export type MailLocalLifecycleErrorCode =
  | "invalid_scope"
  | "storage_unavailable"
  | "invalid_clear_marker"
  | "invalid_active_connection"
  | "active_connection_changed"
  | "malformed_database_identity"
  | "broadcast_failed"
  | "clear_failed"
  | "lock_timeout";

export class MailLocalLifecycleError extends Error {
  constructor(
    readonly code: MailLocalLifecycleErrorCode,
    message: string,
    readonly causeError?: unknown,
  ) {
    super(message);
    this.name = "MailLocalLifecycleError";
  }
}

type ClearScope =
  | { kind: "owner"; ownerId: string }
  | { kind: "org"; ownerId: string; orgId: string | null }
  | {
      kind: "account";
      ownerId: string;
      orgId: string | null;
      accountEmail: string;
    };

interface DatabaseIdentity {
  ownerId: string;
  orgId: string | null;
  accountEmail: string;
  connectionId: string;
}

let clearQueue: Promise<void> = Promise.resolve();

function queueClear(operation: () => Promise<void>): Promise<void> {
  const result = clearQueue.then(operation);
  clearQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

function lifecycleError(
  code: MailLocalLifecycleErrorCode,
  message: string,
  causeError?: unknown,
) {
  return new MailLocalLifecycleError(code, message, causeError);
}

function browserStorage(): Storage {
  if (typeof window === "undefined") {
    throw lifecycleError(
      "storage_unavailable",
      "Mail cache clearing requires browser storage.",
    );
  }
  try {
    return window.localStorage;
  } catch (error) {
    throw lifecycleError(
      "storage_unavailable",
      "Mail cache clearing could not access browser storage.",
      error,
    );
  }
}

function normalizedOwnerId(ownerId: string): string {
  if (typeof ownerId !== "string" || !ownerId.trim()) {
    throw lifecycleError("invalid_scope", "Mail cache owner is required.");
  }
  return ownerId.trim();
}

function normalizedOrgId(orgId: string | null | undefined) {
  if (orgId === undefined || orgId === null) return orgId;
  if (typeof orgId !== "string" || !orgId.trim()) {
    throw lifecycleError(
      "invalid_scope",
      "Mail cache organization is invalid.",
    );
  }
  return orgId;
}

function normalizedAccountEmail(accountEmail: string): string {
  if (typeof accountEmail !== "string" || !accountEmail.trim()) {
    throw lifecycleError("invalid_scope", "Mail cache account is required.");
  }
  return accountEmail.trim().toLowerCase();
}

function createClearScope(
  ownerId: string,
  orgId?: string | null,
  accountEmail?: string,
): ClearScope {
  const owner = normalizedOwnerId(ownerId);
  const org = normalizedOrgId(orgId);
  if (accountEmail !== undefined) {
    if (org === undefined) {
      throw lifecycleError(
        "invalid_scope",
        "Mail account clearing requires an organization scope.",
      );
    }
    return {
      kind: "account",
      ownerId: owner,
      orgId: org,
      accountEmail: normalizedAccountEmail(accountEmail),
    };
  }
  if (org === undefined) return { kind: "owner", ownerId: owner };
  return { kind: "org", ownerId: owner, orgId: org };
}

function ownerScope(ownerId: string): ClearScope {
  return { kind: "owner", ownerId };
}

function orgScope(ownerId: string, orgId: string | null): ClearScope {
  return { kind: "org", ownerId, orgId };
}

function accountScope(
  ownerId: string,
  orgId: string | null,
  accountEmail: string,
): ClearScope {
  return { kind: "account", ownerId, orgId, accountEmail };
}

function clearMarkerKey(scope: ClearScope) {
  const identity =
    scope.kind === "owner"
      ? [scope.kind, scope.ownerId]
      : scope.kind === "org"
        ? [scope.kind, scope.ownerId, scope.orgId]
        : [scope.kind, scope.ownerId, scope.orgId, scope.accountEmail];
  return `${CLEAR_MARKER_PREFIX}${encodeURIComponent(JSON.stringify(identity))}`;
}

function activeConnectionKey(scope: Extract<ClearScope, { kind: "account" }>) {
  return `${ACTIVE_CONNECTION_PREFIX}${encodeURIComponent(
    JSON.stringify([scope.ownerId, scope.orgId, scope.accountEmail]),
  )}`;
}

export function readActiveMailConnection(
  ownerId: string,
  orgId: string | null,
  accountEmail: string,
): string | null {
  const scope = createClearScope(ownerId, orgId, accountEmail);
  if (scope.kind !== "account") throw new Error("Mail account scope required.");
  const value = readMarker(browserStorage(), activeConnectionKey(scope));
  if (value !== null && (!value.trim() || value !== value.trim())) {
    throw lifecycleError(
      "invalid_active_connection",
      "The active Mail connection marker is invalid.",
    );
  }
  return value;
}

export function writeActiveMailConnection(
  ownerId: string,
  orgId: string | null,
  accountEmail: string,
  connectionId: string,
  expectedConnectionId: string | null,
): void {
  const scope = createClearScope(ownerId, orgId, accountEmail);
  if (scope.kind !== "account") throw new Error("Mail account scope required.");
  if (!connectionId.trim() || connectionId !== connectionId.trim()) {
    throw lifecycleError(
      "invalid_active_connection",
      "The active Mail connection is invalid.",
    );
  }
  const storage = browserStorage();
  const current = readActiveMailConnection(ownerId, orgId, accountEmail);
  if (current !== expectedConnectionId && current !== connectionId) {
    throw lifecycleError(
      "active_connection_changed",
      "The active Mail connection changed while its profile was loading.",
    );
  }
  for (const clearScope of [
    ownerScope(scope.ownerId),
    orgScope(scope.ownerId, scope.orgId),
    scope,
  ]) {
    if (readMarker(storage, clearMarkerKey(clearScope)) !== null) {
      throw lifecycleError(
        "invalid_clear_marker",
        "Mail cache clearing is pending.",
      );
    }
  }
  try {
    storage.setItem(activeConnectionKey(scope), connectionId);
  } catch (error) {
    throw lifecycleError(
      "storage_unavailable",
      "The active Mail connection marker could not be written.",
      error,
    );
  }
}

/**
 * How long an open waits for another tab to release the connection lock. A tab
 * wedged mid-operation holds it indefinitely, and a tab with nothing cached has
 * no rows to show while it waits, so the wait ends in a typed failure the
 * reader can retry rather than a skeleton that never resolves.
 */
export const MAIL_CONNECTION_LOCK_WAIT_MS = 12_000;

/** `timeoutMs: null` waits for as long as it takes (a pending cache clear). */
export async function withMailConnectionLock<T>(
  operation: () => Promise<T>,
  required: boolean,
  timeoutMs: number | null = MAIL_CONNECTION_LOCK_WAIT_MS,
): Promise<T> {
  if (typeof navigator === "undefined" || !navigator.locks) {
    if (required)
      throw lifecycleError(
        "storage_unavailable",
        "Mail connection selection requires browser locks.",
      );
    return operation();
  }
  if (timeoutMs === null)
    return navigator.locks.request("mail-2-active-connections", operation);
  // A waiter that gave up must not run its operation when the lock finally
  // frees: the caller has already moved on and the work would land late.
  let abandoned = false;
  let acquired = false;
  const request = navigator.locks.request(
    "mail-2-active-connections",
    async () => {
      if (abandoned) return undefined as T;
      acquired = true;
      return operation();
    },
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          // Once granted, the operation is running and its caller keeps waiting.
          if (acquired) return;
          abandoned = true;
          reject(
            lifecycleError(
              "lock_timeout",
              "Mail connection selection waited too long for another tab.",
            ),
          );
        }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function removeActiveConnections(storage: Storage, scope: ClearScope): void {
  try {
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (!key?.startsWith(ACTIVE_CONNECTION_PREFIX)) continue;
      const identity: unknown = JSON.parse(
        decodeURIComponent(key.slice(ACTIVE_CONNECTION_PREFIX.length)),
      );
      if (
        !Array.isArray(identity) ||
        identity.length !== 3 ||
        typeof identity[0] !== "string" ||
        !identity[0].trim() ||
        identity[0] !== identity[0].trim() ||
        (identity[1] !== null &&
          (typeof identity[1] !== "string" || !identity[1].trim())) ||
        typeof identity[2] !== "string" ||
        !identity[2].trim() ||
        identity[2] !== identity[2].trim().toLowerCase()
      )
        throw lifecycleError(
          "invalid_active_connection",
          "An active Mail connection marker has an invalid scope.",
        );
      if (
        matchesClearScope(scope, {
          ownerId: identity[0],
          orgId: identity[1],
          accountEmail: identity[2],
          connectionId: "",
        })
      )
        keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
  } catch (error) {
    if (error instanceof MailLocalLifecycleError) throw error;
    throw lifecycleError(
      "storage_unavailable",
      "Active Mail connection markers could not be cleared.",
      error,
    );
  }
}

function readMarker(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch (error) {
    throw lifecycleError(
      "storage_unavailable",
      "Mail cache clearing could not read its browser marker.",
      error,
    );
  }
}

function writeMarker(storage: Storage, key: string) {
  try {
    storage.setItem(key, CLEAR_MARKER_VALUE);
  } catch (error) {
    throw lifecycleError(
      "storage_unavailable",
      "Mail cache clearing could not write its browser marker.",
      error,
    );
  }
}

function removeMarker(storage: Storage, key: string) {
  try {
    storage.removeItem(key);
  } catch (error) {
    throw lifecycleError(
      "storage_unavailable",
      "Mail cache clearing could not remove its browser marker.",
      error,
    );
  }
}

function parseDatabaseIdentity(name: string): DatabaseIdentity {
  let value: unknown;
  try {
    value = JSON.parse(decodeURIComponent(name.slice(DATABASE_PREFIX.length)));
  } catch (error) {
    throw lifecycleError(
      "malformed_database_identity",
      "A local Mail cache has an unreadable identity.",
      error,
    );
  }
  if (!Array.isArray(value) || value.length !== 4) {
    throw lifecycleError(
      "malformed_database_identity",
      "A local Mail cache has an unreadable identity.",
    );
  }
  const [ownerId, orgId, accountEmail, connectionId] = value;
  if (
    typeof ownerId !== "string" ||
    !ownerId.trim() ||
    ownerId !== ownerId.trim() ||
    (orgId !== null && (typeof orgId !== "string" || !orgId.trim())) ||
    typeof accountEmail !== "string" ||
    !accountEmail.trim() ||
    typeof connectionId !== "string" ||
    !connectionId.trim() ||
    connectionId !== connectionId.trim()
  ) {
    throw lifecycleError(
      "malformed_database_identity",
      "A local Mail cache has an unreadable identity.",
    );
  }
  return {
    ownerId,
    orgId,
    accountEmail: accountEmail.trim().toLowerCase(),
    connectionId,
  };
}

function matchesClearScope(scope: ClearScope, identity: DatabaseIdentity) {
  if (identity.ownerId !== scope.ownerId) return false;
  if (scope.kind === "owner") return true;
  if (identity.orgId !== scope.orgId) return false;
  return scope.kind === "org" || identity.accountEmail === scope.accountEmail;
}

function broadcastClear(identity: DatabaseIdentity) {
  if (typeof BroadcastChannel === "undefined") return;
  let channel: BroadcastChannel | null = null;
  let failure: unknown;
  try {
    channel = new BroadcastChannel(
      `${DATABASE_PREFIX}${JSON.stringify([
        identity.ownerId,
        identity.orgId,
        identity.accountEmail,
        identity.connectionId,
      ])}`,
    );
    channel.postMessage({ kind: "clear" });
  } catch (error) {
    failure = error;
  } finally {
    try {
      channel?.close();
    } catch (error) {
      failure ??= error;
    }
  }
  if (failure) {
    throw lifecycleError(
      "broadcast_failed",
      "Mail cache clearing could not notify its open store.",
      failure,
    );
  }
}

async function matchingDatabaseNames(
  scope: ClearScope,
): Promise<Array<{ name: string; identity: DatabaseIdentity }>> {
  let names: string[];
  try {
    names = await Dexie.getDatabaseNames();
  } catch (error) {
    throw lifecycleError(
      "clear_failed",
      "Mail cache database names could not be read.",
      error,
    );
  }

  const matches: Array<{ name: string; identity: DatabaseIdentity }> = [];
  for (const name of names) {
    if (!name.startsWith(DATABASE_PREFIX)) continue;
    const identity = parseDatabaseIdentity(name);
    if (matchesClearScope(scope, identity)) matches.push({ name, identity });
  }
  return matches;
}

async function deleteMatchingDatabases(scope: ClearScope) {
  const matches = await matchingDatabaseNames(scope);
  for (const match of matches) broadcastClear(match.identity);
  for (const { name } of matches) {
    try {
      await Dexie.delete(name);
    } catch (error) {
      throw lifecycleError(
        "clear_failed",
        "A local Mail cache could not be deleted.",
        error,
      );
    }
  }
}

async function completePendingClear(
  storage: Storage,
  markerKey: string,
  scope: ClearScope,
) {
  const marker = readMarker(storage, markerKey);
  if (marker === null) return;
  if (marker !== CLEAR_MARKER_VALUE) {
    throw lifecycleError(
      "invalid_clear_marker",
      "A local Mail cache clear marker is invalid.",
    );
  }
  await deleteMatchingDatabases(scope);
  removeActiveConnections(storage, scope);
  removeMarker(storage, markerKey);
}

export async function clearMailLocalScope(
  ownerId: string,
  orgId?: string | null,
  accountEmail?: string,
): Promise<void> {
  const scope = createClearScope(ownerId, orgId, accountEmail);
  const storage = browserStorage();
  const markerKey = clearMarkerKey(scope);
  writeMarker(storage, markerKey);
  return queueClear(() =>
    withMailConnectionLock(
      () => completePendingClear(storage, markerKey, scope),
      false,
      null,
    ),
  );
}

export async function ensureMailLocalScopeAvailable(
  ownerId: string,
  orgId: string | null,
  accountEmail: string,
): Promise<void> {
  const owner = normalizedOwnerId(ownerId);
  const org = normalizedOrgId(orgId);
  if (org === undefined) {
    throw lifecycleError(
      "invalid_scope",
      "Mail cache organization is required.",
    );
  }
  const account = normalizedAccountEmail(accountEmail);
  const storage = browserStorage();
  const scopes = [
    ownerScope(owner),
    orgScope(owner, org),
    accountScope(owner, org, account),
  ];
  // A clear writes its marker before it queues, in this tab or another, so no
  // marker means there is nothing to complete and the cross-tab lock, which a
  // busy tab can hold indefinitely, is not needed to open the cache.
  if (
    scopes.every((scope) => readMarker(storage, clearMarkerKey(scope)) === null)
  )
    return;
  return queueClear(() =>
    withMailConnectionLock(
      async () => {
        for (const scope of scopes) {
          await completePendingClear(storage, clearMarkerKey(scope), scope);
        }
      },
      false,
      null,
    ),
  );
}
