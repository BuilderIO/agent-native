import { createHash, randomUUID } from "node:crypto";

import { runOutsideActionInvocation } from "../action-frame.js";
import { isEncryptedSecretValue } from "../secrets/crypto.js";
import { mutateSetting as mutateSettingGuarded } from "../settings/store.js";
import {
  deleteOAuthTokensIfRevision as deleteOAuthTokensIfRevisionGuarded,
  getOAuthTokenSnapshot,
  getOAuthTokenSnapshotForUserOwner,
  replaceOAuthTokensIfRevision as replaceOAuthTokensIfRevisionGuarded,
  saveOAuthTokens as saveOAuthTokensGuarded,
  type OAuthTokenSnapshot,
} from "./store.js";

// A refresh has already rotated the provider's token, and a lease must be
// released, so these writes finish even after the calling agent run is
// cancelled; otherwise the new token is lost and the account must reconnect.
const mutateSetting: typeof mutateSettingGuarded = (...args) =>
  runOutsideActionInvocation(() => mutateSettingGuarded(...args));
const saveOAuthTokens: typeof saveOAuthTokensGuarded = (...args) =>
  runOutsideActionInvocation(() => saveOAuthTokensGuarded(...args));
const replaceOAuthTokensIfRevision: typeof replaceOAuthTokensIfRevisionGuarded =
  (...args) =>
    runOutsideActionInvocation(() =>
      replaceOAuthTokensIfRevisionGuarded(...args),
    );
const deleteOAuthTokensIfRevision: typeof deleteOAuthTokensIfRevisionGuarded = (
  ...args
) =>
  runOutsideActionInvocation(() => deleteOAuthTokensIfRevisionGuarded(...args));

const DEFAULT_EXPIRY_SKEW_MS = 60_000;
const DEFAULT_LEASE_MS = 15_000;
const DEFAULT_WAIT_MS = 50;
const DEFAULT_MAX_WAIT_MS = 20_000;
const LIFECYCLE_VERSION = 1;

export interface OAuthCredentialOwner {
  scope: "user" | "org";
  id: string;
}

export interface OAuthCredentialIdentity {
  provider: string;
  accountId: string;
  resource: string;
  owner: OAuthCredentialOwner;
}

export interface OAuthCredentialTokens {
  access_token: string;
  refresh_token?: string | undefined;
  [key: string]: unknown;
}

interface OAuthLifecycleMetadata {
  version: 1;
  provider: string;
  resource: string;
  owner: string;
  reconnectReason?: "refresh_failed";
}

export interface OAuthCredential {
  tokens: OAuthCredentialTokens;
  tokenExpiresAt?: number;
  oauthLifecycle?: OAuthLifecycleMetadata;
  [key: string]: unknown;
}

interface CredentialSnapshot<T extends OAuthCredential> {
  credential: T;
  revision: number;
  legacyRevision: number;
}

interface StoredCredentialSnapshot<
  T extends OAuthCredential,
> extends CredentialSnapshot<T> {
  storageOwner: string;
  storageVersion: string;
}

/**
 * Why a stored row is not a credential. `unreadable` is ciphertext this
 * process's key cannot open (a database copied from another deployment, or a
 * rotated key): the row is intact and someone holds the right key, so it is not
 * the same as a row with the wrong shape.
 */
export type OAuthCredentialMalformedReason =
  | "structure"
  | "identity"
  | "validation"
  | "unreadable";

export type OAuthCredentialState<T extends OAuthCredential = OAuthCredential> =
  | { kind: "missing" }
  | {
      kind: "malformed";
      revision: number;
      legacyRevision: number;
      reason: OAuthCredentialMalformedReason;
    }
  | ({
      kind: "connected" | "expired" | "reconnect_required";
    } & CredentialSnapshot<T>);

type StoredOAuthCredentialState<T extends OAuthCredential = OAuthCredential> =
  | { kind: "missing" }
  | {
      kind: "malformed";
      revision: number;
      legacyRevision: number;
      storageOwner: string;
      storageVersion: string;
      reason: OAuthCredentialMalformedReason;
    }
  | ({
      kind: "connected" | "expired" | "reconnect_required";
    } & StoredCredentialSnapshot<T>);

export interface OAuthCredentialAccessResult<
  T extends OAuthCredential = OAuthCredential,
> {
  state: OAuthCredentialState<T>;
  accessToken: string | null;
  refreshFailure?: "transient";
}

export interface OAuthRefreshContext<T extends OAuthCredential> {
  identity: OAuthCredentialIdentity;
  credential: T;
}

export interface OAuthRevocationResult {
  remote: "succeeded" | "failed" | "unsupported" | "not_attempted";
  local: "deleted" | "missing" | "replaced";
}

interface LifecycleDependencies {
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  holderId: () => string;
}

type LeaseAcquisition = "acquired" | "held" | "abandoned";

const defaultDependencies: LifecycleDependencies = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  holderId: () => randomUUID(),
};

function ownerKey(owner: OAuthCredentialOwner): string {
  const id = owner.id.trim();
  if (!id) throw new Error("OAuth credential owner is required.");
  return `${owner.scope}:${owner.scope === "user" ? id.toLowerCase() : id}`;
}

function legacyOwnerKey(owner: OAuthCredentialOwner): string {
  const id = owner.id.trim();
  if (!id) throw new Error("OAuth credential owner is required.");
  return `${owner.scope}:${id}`;
}

function assertIdentity(identity: OAuthCredentialIdentity): void {
  if (!identity.provider.trim()) throw new Error("OAuth provider is required.");
  if (!identity.accountId.trim()) {
    throw new Error("OAuth account id is required.");
  }
  if (!identity.resource.trim()) throw new Error("OAuth resource is required.");
  ownerKey(identity.owner);
}

function lifecycleMetadata(
  identity: OAuthCredentialIdentity,
  reconnectReason?: OAuthLifecycleMetadata["reconnectReason"],
): OAuthLifecycleMetadata {
  return {
    version: LIFECYCLE_VERSION,
    provider: identity.provider,
    resource: identity.resource,
    owner: ownerKey(identity.owner),
    ...(reconnectReason ? { reconnectReason } : {}),
  };
}

function withLifecycle<T extends OAuthCredential>(
  identity: OAuthCredentialIdentity,
  credential: T,
  reconnectReason?: OAuthLifecycleMetadata["reconnectReason"],
): T {
  return {
    ...credential,
    oauthLifecycle: lifecycleMetadata(identity, reconnectReason),
  };
}

function metadataMatches(
  identity: OAuthCredentialIdentity,
  metadata: OAuthLifecycleMetadata | undefined,
): boolean {
  return Boolean(
    metadata &&
    metadata.version === LIFECYCLE_VERSION &&
    metadata.provider === identity.provider &&
    metadata.resource === identity.resource &&
    metadata.owner === ownerKey(identity.owner),
  );
}

function leaseKey(identity: OAuthCredentialIdentity): string {
  const digest = createHash("sha256")
    .update(
      JSON.stringify([
        identity.provider,
        identity.accountId,
        identity.resource,
        ownerKey(identity.owner),
      ]),
    )
    .digest("hex");
  return `oauth-refresh-lease:${digest}`;
}

function storageAccountId(
  identity: OAuthCredentialIdentity,
  legacyAccountKey = false,
): string {
  if (legacyAccountKey) return identity.accountId;
  const resourceHash = createHash("sha256")
    .update(identity.resource)
    .digest("hex");
  return `${identity.accountId}:resource:${resourceHash}`;
}

async function acquireLease(
  identity: OAuthCredentialIdentity,
  holder: string,
  revision: number,
  legacyCredential: boolean,
  leaseMs: number,
  now: number,
  allowExpiredTakeover = false,
): Promise<LeaseAcquisition> {
  const next = await mutateSetting(leaseKey(identity), (current) => {
    const currentHolder =
      typeof current?.holder === "string" ? current.holder : "";
    const expiresAt =
      typeof current?.expiresAt === "number" ? current.expiresAt : 0;
    const currentRevision =
      typeof current?.revision === "number" ? current.revision : -1;
    if (currentHolder && currentHolder !== holder) {
      if (
        expiresAt > now ||
        (!allowExpiredTakeover &&
          (currentRevision === revision ||
            (currentRevision === -1 && legacyCredential)))
      ) {
        return current!;
      }
    }
    return { holder, revision, expiresAt: now + leaseMs };
  });
  if (next.holder === holder && next.revision === revision) return "acquired";
  if (
    (next.revision === revision || typeof next.revision !== "number") &&
    typeof next.expiresAt === "number" &&
    next.expiresAt <= now
  ) {
    return "abandoned";
  }
  return "held";
}

async function releaseLease(
  identity: OAuthCredentialIdentity,
  holder: string,
): Promise<void> {
  await mutateSetting(leaseKey(identity), (current) =>
    current?.holder === holder ? { holder: "", expiresAt: 0 } : (current ?? {}),
  ).catch(() => undefined);
}

function startLeaseHeartbeat(
  identity: OAuthCredentialIdentity,
  holder: string,
  revision: number,
  legacyCredential: boolean,
  leaseMs: number,
  dependencies: LifecycleDependencies,
  allowExpiredTakeover = false,
): () => Promise<void> {
  let renewal: Promise<void> | undefined;
  const timer = setInterval(
    () => {
      if (renewal) return;
      renewal = acquireLease(
        identity,
        holder,
        revision,
        legacyCredential,
        leaseMs,
        dependencies.now(),
        allowExpiredTakeover,
      )
        .then(() => undefined)
        .catch(() => undefined)
        .finally(() => {
          renewal = undefined;
        });
    },
    Math.max(1, Math.floor(leaseMs / 3)),
  );
  timer.unref?.();
  return async () => {
    clearInterval(timer);
    await renewal;
  };
}

export async function saveOAuthCredential<T extends OAuthCredential>(
  identity: OAuthCredentialIdentity,
  credential: T,
  options: { legacyAccountKey?: boolean } = {},
): Promise<void> {
  assertIdentity(identity);
  await saveOAuthTokens(
    identity.provider,
    storageAccountId(identity, options.legacyAccountKey),
    withLifecycle(identity, credential),
    ownerKey(identity.owner),
  );
}

async function readStoredOAuthCredentialState<
  T extends OAuthCredential = OAuthCredential,
>(
  identity: OAuthCredentialIdentity,
  options: {
    allowLegacy?: boolean;
    legacyAccountKey?: boolean;
    now?: number;
    validateCredential?: (credential: T) => boolean;
  } = {},
): Promise<StoredOAuthCredentialState<T>> {
  assertIdentity(identity);
  const accountId = storageAccountId(identity, options.legacyAccountKey);
  const canonicalOwner = ownerKey(identity.owner);
  let storageOwner = canonicalOwner;
  let stored = await getOAuthTokenSnapshot(
    identity.provider,
    accountId,
    storageOwner,
  );
  const legacyOwner = legacyOwnerKey(identity.owner);
  if (!stored && options.allowLegacy && legacyOwner !== canonicalOwner) {
    storageOwner = legacyOwner;
    stored = await getOAuthTokenSnapshot(
      identity.provider,
      accountId,
      storageOwner,
    );
  }
  if (!stored && options.allowLegacy && identity.owner.scope === "user") {
    stored = await getOAuthTokenSnapshotForUserOwner(
      identity.provider,
      accountId,
      canonicalOwner,
    );
    if (stored?.owner) storageOwner = stored.owner;
  }
  if (!stored) return { kind: "missing" };
  const parsed = stored.tokens as Partial<T>;
  if (!parsed.tokens || typeof parsed.tokens.access_token !== "string") {
    return {
      kind: "malformed",
      revision: stored.revision,
      legacyRevision: stored.legacyRevision,
      storageOwner,
      storageVersion: stored.storageVersion,
      // The store reads ciphertext it cannot open as an empty object.
      reason:
        isEncryptedSecretValue(stored.storageVersion) &&
        Object.keys(parsed).length === 0
          ? "unreadable"
          : "structure",
    };
  }
  if (
    (!options.allowLegacy &&
      !metadataMatches(identity, parsed.oauthLifecycle)) ||
    (parsed.oauthLifecycle && !metadataMatches(identity, parsed.oauthLifecycle))
  ) {
    return {
      kind: "malformed",
      revision: stored.revision,
      legacyRevision: stored.legacyRevision,
      storageOwner,
      storageVersion: stored.storageVersion,
      reason: "identity",
    };
  }
  const credential = parsed as T;
  if (options.validateCredential && !options.validateCredential(credential)) {
    return {
      kind: "malformed",
      revision: stored.revision,
      legacyRevision: stored.legacyRevision,
      storageOwner,
      storageVersion: stored.storageVersion,
      reason: "validation",
    };
  }
  if (credential.oauthLifecycle?.reconnectReason) {
    return {
      kind: "reconnect_required",
      credential,
      revision: stored.revision,
      legacyRevision: stored.legacyRevision,
      storageOwner,
      storageVersion: stored.storageVersion,
    };
  }
  const now = options.now ?? Date.now();
  if (
    typeof credential.tokenExpiresAt === "number" &&
    credential.tokenExpiresAt <= now
  ) {
    return {
      kind: "expired",
      credential,
      revision: stored.revision,
      legacyRevision: stored.legacyRevision,
      storageOwner,
      storageVersion: stored.storageVersion,
    };
  }
  return {
    kind: "connected",
    credential,
    revision: stored.revision,
    legacyRevision: stored.legacyRevision,
    storageOwner,
    storageVersion: stored.storageVersion,
  };
}

function stateReadOptions<T>(
  options: {
    allowLegacy?: boolean;
    legacyAccountKey?: boolean;
    validateCredential?: (credential: T) => boolean;
  },
  now: number,
) {
  return {
    now,
    ...(options.allowLegacy !== undefined
      ? { allowLegacy: options.allowLegacy }
      : {}),
    ...(options.legacyAccountKey !== undefined
      ? { legacyAccountKey: options.legacyAccountKey }
      : {}),
    ...(options.validateCredential
      ? { validateCredential: options.validateCredential }
      : {}),
  };
}

const readStoredOAuthCredentialStateAfterRefresh: typeof readStoredOAuthCredentialState =
  (...args) =>
    runOutsideActionInvocation(() => readStoredOAuthCredentialState(...args));

function publicCredentialState<T extends OAuthCredential>(
  state: StoredOAuthCredentialState<T>,
): OAuthCredentialState<T> {
  if (state.kind === "missing") return state;
  if (state.kind === "malformed") {
    return {
      kind: state.kind,
      revision: state.revision,
      legacyRevision: state.legacyRevision,
      reason: state.reason,
    };
  }
  return {
    kind: state.kind,
    credential: state.credential,
    revision: state.revision,
    legacyRevision: state.legacyRevision,
  };
}

export async function readOAuthCredentialState<
  T extends OAuthCredential = OAuthCredential,
>(
  identity: OAuthCredentialIdentity,
  options: {
    allowLegacy?: boolean;
    legacyAccountKey?: boolean;
    now?: number;
    validateCredential?: (credential: T) => boolean;
  } = {},
): Promise<OAuthCredentialState<T>> {
  return publicCredentialState(
    await readStoredOAuthCredentialState<T>(identity, options),
  );
}

async function markReconnectRequired<T extends OAuthCredential>(
  identity: OAuthCredentialIdentity,
  snapshot: StoredCredentialSnapshot<T>,
  legacyAccountKey: boolean,
): Promise<void> {
  await replaceOAuthTokensIfRevision(
    identity.provider,
    storageAccountId(identity, legacyAccountKey),
    snapshot.storageOwner,
    snapshot.revision,
    snapshot.legacyRevision,
    snapshot.storageVersion,
    withLifecycle(identity, snapshot.credential, "refresh_failed"),
  );
}

export async function markOAuthReconnectRequired<
  T extends OAuthCredential = OAuthCredential,
>(
  identity: OAuthCredentialIdentity,
  options: {
    allowLegacy?: boolean;
    legacyAccountKey?: boolean;
    validateCredential?: (credential: T) => boolean;
  } = {},
): Promise<boolean> {
  const stored = await readStoredOAuthCredentialState<T>(identity, {
    allowLegacy: options.allowLegacy,
    legacyAccountKey: options.legacyAccountKey,
    validateCredential: options.validateCredential,
  });
  if (stored.kind === "missing" || stored.kind === "malformed") return false;
  await markReconnectRequired(
    identity,
    stored,
    options.legacyAccountKey === true,
  );
  return true;
}

export async function resolveOAuthCredentialAccess<
  T extends OAuthCredential = OAuthCredential,
>(
  identity: OAuthCredentialIdentity,
  options: {
    refresh: (context: OAuthRefreshContext<T>) => Promise<T>;
    allowLegacy?: boolean;
    legacyAccountKey?: boolean;
    validateCredential?: (credential: T) => boolean;
    shouldMarkReconnectRequiredOnRefreshFailure?: (error: unknown) => boolean;
    expirySkewMs?: number;
    /**
     * Refresh even though the stored token has not expired (or has no
     * expiry): the caller just saw it refused. A refresh another holder
     * finishes meanwhile satisfies it.
     */
    forceRefresh?: boolean;
    leaseMs?: number;
    waitMs?: number;
    maxWaitMs?: number;
    dependencies?: Partial<LifecycleDependencies>;
  },
): Promise<OAuthCredentialAccessResult<T>> {
  assertIdentity(identity);
  const dependencies = { ...defaultDependencies, ...options.dependencies };
  const expirySkewMs = options.expirySkewMs ?? DEFAULT_EXPIRY_SKEW_MS;
  const leaseMs = options.leaseMs ?? DEFAULT_LEASE_MS;
  const waitMs = options.waitMs ?? DEFAULT_WAIT_MS;
  const maxWaitMs = options.maxWaitMs ?? DEFAULT_MAX_WAIT_MS;
  const startedAt = dependencies.now();
  let state = await readStoredOAuthCredentialState<T>(identity, {
    allowLegacy: options.allowLegacy,
    legacyAccountKey: options.legacyAccountKey,
    now: startedAt,
    validateCredential: options.validateCredential,
  });
  const initialRevision =
    state.kind === "connected" || state.kind === "expired"
      ? state.revision
      : undefined;
  const isUsable = (credential: T, revision: unknown, now: number) =>
    options.forceRefresh
      ? revision !== initialRevision
      : typeof credential.tokenExpiresAt !== "number" ||
        credential.tokenExpiresAt - now > expirySkewMs;
  if (
    state.kind === "connected" &&
    isUsable(state.credential, state.revision, startedAt)
  ) {
    return { state, accessToken: state.credential.tokens.access_token };
  }
  if (
    state.kind === "missing" ||
    state.kind === "malformed" ||
    state.kind === "reconnect_required"
  ) {
    return { state, accessToken: null };
  }
  if (!state.credential.tokens.refresh_token) {
    if (state.kind === "expired" || options.forceRefresh) {
      await markReconnectRequired(
        identity,
        state,
        options.legacyAccountKey === true,
      );
      state = await readStoredOAuthCredentialState<T>(identity, {
        ...(options.allowLegacy !== undefined
          ? { allowLegacy: options.allowLegacy }
          : {}),
        ...(options.legacyAccountKey !== undefined
          ? { legacyAccountKey: options.legacyAccountKey }
          : {}),
        now: dependencies.now(),
        ...(options.validateCredential
          ? { validateCredential: options.validateCredential }
          : {}),
      });
      return {
        state,
        accessToken:
          state.kind === "connected"
            ? state.credential.tokens.access_token
            : null,
      };
    }
    return {
      state,
      accessToken: state.credential.tokens.access_token,
    };
  }

  const baselineRevision = state.revision;
  const holder = dependencies.holderId();
  while (dependencies.now() - startedAt <= maxWaitMs) {
    let lease = await acquireLease(
      identity,
      holder,
      state.revision,
      !state.credential.oauthLifecycle,
      leaseMs,
      dependencies.now(),
    );
    if (lease === "abandoned") {
      // A prior holder may have crashed, scaled down, or redeployed mid-refresh
      // before releasing its lease. Check whether it already persisted a rotated
      // token; if not, take over the expired lease and attempt refresh instead of
      // permanently locking out the connection.
      state = await readStoredOAuthCredentialState<T>(
        identity,
        stateReadOptions(options, dependencies.now()),
      );
      if (
        state.kind === "connected" &&
        (state.revision !== baselineRevision ||
          isUsable(state.credential, state.revision, dependencies.now()))
      ) {
        return { state, accessToken: state.credential.tokens.access_token };
      }
      if (
        state.kind === "missing" ||
        state.kind === "malformed" ||
        state.kind === "reconnect_required"
      ) {
        return { state, accessToken: null };
      }
      lease = await acquireLease(
        identity,
        holder,
        state.revision,
        !state.credential.oauthLifecycle,
        leaseMs,
        dependencies.now(),
        true,
      );
      if (lease !== "acquired") {
        await dependencies.sleep(waitMs);
        continue;
      }
    }
    if (lease === "held") {
      await dependencies.sleep(waitMs);
      state = await readStoredOAuthCredentialState<T>(
        identity,
        stateReadOptions(options, dependencies.now()),
      );
      if (
        state.kind === "connected" &&
        (state.revision !== baselineRevision ||
          isUsable(state.credential, state.revision, dependencies.now()))
      ) {
        return { state, accessToken: state.credential.tokens.access_token };
      }
      if (
        state.kind === "missing" ||
        state.kind === "malformed" ||
        state.kind === "reconnect_required"
      ) {
        return { state, accessToken: null };
      }
      continue;
    }

    try {
      state = await readStoredOAuthCredentialState<T>(
        identity,
        stateReadOptions(options, dependencies.now()),
      );
      if (
        state.kind === "missing" ||
        state.kind === "malformed" ||
        state.kind === "reconnect_required"
      ) {
        return { state, accessToken: null };
      }
      if (
        state.kind === "connected" &&
        isUsable(state.credential, state.revision, dependencies.now())
      ) {
        return {
          state,
          accessToken: state.credential.tokens.access_token,
        };
      }
      try {
        const stopHeartbeat = startLeaseHeartbeat(
          identity,
          holder,
          state.revision,
          !state.credential.oauthLifecycle,
          leaseMs,
          dependencies,
        );
        const refreshed = withLifecycle(
          identity,
          await options
            .refresh({ identity, credential: state.credential })
            .finally(stopHeartbeat),
        );
        const stillOwnsLease = await acquireLease(
          identity,
          holder,
          state.revision,
          !state.credential.oauthLifecycle,
          leaseMs,
          dependencies.now(),
        );
        if (stillOwnsLease !== "acquired") {
          await dependencies.sleep(waitMs);
          continue;
        }
        const saved = await replaceOAuthTokensIfRevision(
          identity.provider,
          storageAccountId(identity, options.legacyAccountKey),
          state.storageOwner,
          state.revision,
          state.legacyRevision,
          state.storageVersion,
          refreshed,
        );
        const latest = await readStoredOAuthCredentialStateAfterRefresh<T>(
          identity,
          stateReadOptions(options, dependencies.now()),
        );
        if (!saved && latest.kind === "connected") {
          return {
            state: latest,
            accessToken: latest.credential.tokens.access_token,
          };
        }
        return {
          state: latest,
          accessToken:
            latest.kind === "connected"
              ? latest.credential.tokens.access_token
              : null,
        };
      } catch (error) {
        const stillOwnsLease = await acquireLease(
          identity,
          holder,
          state.revision,
          !state.credential.oauthLifecycle,
          leaseMs,
          dependencies.now(),
        );
        if (stillOwnsLease !== "acquired") {
          await dependencies.sleep(waitMs);
          continue;
        }
        const latest = await readStoredOAuthCredentialStateAfterRefresh<T>(
          identity,
          stateReadOptions(options, dependencies.now()),
        );
        if (latest.kind === "connected") {
          if (options.forceRefresh && latest.revision === baselineRevision) {
            if (
              options.shouldMarkReconnectRequiredOnRefreshFailure?.(error) ===
              true
            ) {
              await markReconnectRequired(
                identity,
                latest,
                options.legacyAccountKey === true,
              );
              const reconnect =
                await readStoredOAuthCredentialStateAfterRefresh<T>(identity, {
                  ...(options.allowLegacy !== undefined
                    ? { allowLegacy: options.allowLegacy }
                    : {}),
                  ...(options.legacyAccountKey !== undefined
                    ? { legacyAccountKey: options.legacyAccountKey }
                    : {}),
                  now: dependencies.now(),
                  ...(options.validateCredential
                    ? { validateCredential: options.validateCredential }
                    : {}),
                });
              if (
                reconnect.kind === "connected" &&
                reconnect.revision !== latest.revision
              ) {
                return {
                  state: reconnect,
                  accessToken: reconnect.credential.tokens.access_token,
                };
              }
              return { state: reconnect, accessToken: null };
            }
            if (
              options.shouldMarkReconnectRequiredOnRefreshFailure?.(error) ===
              false
            ) {
              return {
                state: latest,
                accessToken: null,
                refreshFailure: "transient",
              };
            }
            return { state: latest, accessToken: null };
          }
          return {
            state: latest,
            accessToken: latest.credential.tokens.access_token,
          };
        }
        if (latest.kind === "expired") {
          if (
            options.shouldMarkReconnectRequiredOnRefreshFailure?.(error) ===
            false
          ) {
            return {
              state: latest,
              accessToken: null,
              refreshFailure: "transient",
            };
          }
          await markReconnectRequired(
            identity,
            latest,
            options.legacyAccountKey === true,
          );
          const reconnect = await readStoredOAuthCredentialStateAfterRefresh<T>(
            identity,
            stateReadOptions(options, dependencies.now()),
          );
          if (
            reconnect.kind === "connected" &&
            reconnect.revision !== latest.revision
          ) {
            return {
              state: reconnect,
              accessToken: reconnect.credential.tokens.access_token,
            };
          }
          return { state: reconnect, accessToken: null };
        }
        return { state: latest, accessToken: null };
      }
    } finally {
      await releaseLease(identity, holder);
    }
  }

  state = await readStoredOAuthCredentialState<T>(identity, {
    allowLegacy: options.allowLegacy,
    legacyAccountKey: options.legacyAccountKey,
    now: dependencies.now(),
    validateCredential: options.validateCredential,
  });
  return {
    state,
    accessToken:
      state.kind === "connected" &&
      (!options.forceRefresh || state.revision !== initialRevision)
        ? state.credential.tokens.access_token
        : null,
    ...(state.kind === "expired" ||
    (options.forceRefresh &&
      state.kind === "connected" &&
      state.revision === initialRevision)
      ? { refreshFailure: "transient" as const }
      : {}),
  };
}

type StoredTokenBundle<T> = Omit<OAuthTokenSnapshot, "tokens"> & {
  tokens: T;
};

async function readStoredTokenBundle<T>(
  identity: OAuthCredentialIdentity,
  storageOwner: string,
): Promise<StoredTokenBundle<T>> {
  const stored = await getOAuthTokenSnapshot(
    identity.provider,
    identity.accountId,
    storageOwner,
  );
  if (!stored) throw new Error("OAuth token bundle is no longer available.");
  const tokens = stored.tokens as {
    access_token?: unknown;
    accessToken?: unknown;
  };
  const accessToken = tokens.access_token ?? tokens.accessToken;
  if (typeof accessToken !== "string" || !accessToken.trim()) {
    throw new Error("OAuth token bundle has no access token.");
  }
  return {
    ...stored,
    tokens: stored.tokens as unknown as T,
  };
}

// Reads after the provider has rotated the token decide whether the new token
// is saved, so they finish even if the agent run was cancelled meanwhile.
const readStoredTokenBundleAfterRefresh: typeof readStoredTokenBundle = (
  ...args
) => runOutsideActionInvocation(() => readStoredTokenBundle(...args));

/**
 * Refresh a flat OAuth token row under the lifecycle lease, with provider
 * network I/O outside database transactions and a revision check on save.
 */
export async function resolveOAuthTokenBundleAccess<T = OAuthCredentialTokens>(
  identity: OAuthCredentialIdentity,
  options: {
    storageOwner: string;
    shouldRefresh: (tokens: T, now: number) => boolean;
    refresh: (tokens: T) => Promise<T>;
    leaseMs?: number;
    waitMs?: number;
    maxWaitMs?: number;
    dependencies?: Partial<LifecycleDependencies>;
  },
): Promise<T> {
  assertIdentity(identity);
  if (!options.storageOwner.trim()) {
    throw new Error("OAuth token storage owner is required.");
  }
  const storageOwner = options.storageOwner.trim();
  const identityOwner = identity.owner.id.trim();
  if (
    identity.owner.scope === "user"
      ? storageOwner.toLowerCase() !== identityOwner.toLowerCase()
      : storageOwner !== identityOwner
  ) {
    throw new Error("OAuth token storage owner does not match its identity.");
  }
  const dependencies = { ...defaultDependencies, ...options.dependencies };
  const leaseMs = options.leaseMs ?? DEFAULT_LEASE_MS;
  const waitMs = options.waitMs ?? DEFAULT_WAIT_MS;
  const maxWaitMs = options.maxWaitMs ?? DEFAULT_MAX_WAIT_MS;
  const startedAt = dependencies.now();
  let snapshot = await readStoredTokenBundle<T>(identity, options.storageOwner);
  if (!options.shouldRefresh(snapshot.tokens, startedAt))
    return snapshot.tokens;

  const holder = dependencies.holderId();
  while (dependencies.now() - startedAt <= maxWaitMs) {
    const lease = await acquireLease(
      identity,
      holder,
      snapshot.revision,
      false,
      leaseMs,
      dependencies.now(),
      true,
    );
    if (lease === "held") {
      await dependencies.sleep(waitMs);
      snapshot = await readStoredTokenBundle<T>(identity, options.storageOwner);
      if (!options.shouldRefresh(snapshot.tokens, dependencies.now())) {
        return snapshot.tokens;
      }
      continue;
    }

    try {
      snapshot = await readStoredTokenBundle<T>(identity, options.storageOwner);
      if (!options.shouldRefresh(snapshot.tokens, dependencies.now())) {
        return snapshot.tokens;
      }
      const alignedLease = await acquireLease(
        identity,
        holder,
        snapshot.revision,
        false,
        leaseMs,
        dependencies.now(),
        true,
      );
      if (alignedLease !== "acquired") continue;

      const stopHeartbeat = startLeaseHeartbeat(
        identity,
        holder,
        snapshot.revision,
        false,
        leaseMs,
        dependencies,
        true,
      );
      const refreshed = await options
        .refresh(snapshot.tokens)
        .finally(stopHeartbeat);
      const refreshedAccessToken = (refreshed as { access_token?: unknown })
        .access_token;
      if (
        typeof refreshedAccessToken !== "string" ||
        !refreshedAccessToken.trim()
      ) {
        throw new Error("OAuth token refresh returned no access token.");
      }

      const stillOwnsLease = await acquireLease(
        identity,
        holder,
        snapshot.revision,
        false,
        leaseMs,
        dependencies.now(),
        true,
      );
      if (stillOwnsLease !== "acquired") {
        snapshot = await readStoredTokenBundleAfterRefresh<T>(
          identity,
          options.storageOwner,
        );
        if (!options.shouldRefresh(snapshot.tokens, dependencies.now())) {
          return snapshot.tokens;
        }
        continue;
      }

      const latestBeforeSave = await readStoredTokenBundleAfterRefresh<T>(
        identity,
        options.storageOwner,
      );
      if (
        latestBeforeSave.revision !== snapshot.revision ||
        latestBeforeSave.legacyRevision !== snapshot.legacyRevision ||
        latestBeforeSave.storageVersion !== snapshot.storageVersion ||
        !options.shouldRefresh(latestBeforeSave.tokens, dependencies.now())
      ) {
        snapshot = latestBeforeSave;
        if (!options.shouldRefresh(snapshot.tokens, dependencies.now())) {
          return snapshot.tokens;
        }
        continue;
      }

      const saved = await replaceOAuthTokensIfRevision(
        identity.provider,
        identity.accountId,
        options.storageOwner,
        snapshot.revision,
        snapshot.legacyRevision,
        snapshot.storageVersion,
        refreshed as unknown as Record<string, unknown>,
      );
      const latest = await readStoredTokenBundleAfterRefresh<T>(
        identity,
        options.storageOwner,
      );
      if (saved || !options.shouldRefresh(latest.tokens, dependencies.now())) {
        return latest.tokens;
      }
      snapshot = latest;
    } finally {
      await releaseLease(identity, holder);
    }
  }

  throw new Error("Timed out waiting for the OAuth token refresh.");
}

export async function revokeOAuthCredential<T extends OAuthCredential>(
  identity: OAuthCredentialIdentity,
  options: {
    revoke?: (
      context: OAuthRefreshContext<T>,
    ) => Promise<"succeeded" | "unsupported">;
    allowLegacy?: boolean;
    legacyAccountKey?: boolean;
    validateCredential?: (credential: T) => boolean;
  } = {},
): Promise<OAuthRevocationResult> {
  const state = await readStoredOAuthCredentialState<T>(identity, {
    allowLegacy: options.allowLegacy,
    legacyAccountKey: options.legacyAccountKey,
    validateCredential: options.validateCredential,
  });
  if (state.kind === "missing") {
    return { remote: "not_attempted", local: "missing" };
  }
  let remote: OAuthRevocationResult["remote"] = options.revoke
    ? "failed"
    : "unsupported";
  if (options.revoke && state.kind !== "malformed") {
    try {
      remote = await options.revoke({
        identity,
        credential: state.credential,
      });
    } catch {
      remote = "failed";
    }
  } else if (state.kind === "malformed") {
    remote = "not_attempted";
  }
  if (
    state.kind === "malformed" &&
    state.reason !== "structure" &&
    state.reason !== "unreadable"
  ) {
    return { remote, local: "replaced" };
  }
  const deleted = await deleteOAuthTokensIfRevision(
    identity.provider,
    storageAccountId(identity, options.legacyAccountKey),
    state.storageOwner,
    state.revision,
    state.legacyRevision,
    state.storageVersion,
  );
  return { remote, local: deleted ? "deleted" : "replaced" };
}
