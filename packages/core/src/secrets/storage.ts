/**
 * Storage layer for the framework secrets registry.
 *
 * Values are encrypted at rest with AES-256-GCM. The workspace-shared
 * encryption key prefers `WORKSPACE_SECRETS_ENCRYPTION_KEY`, then the legacy
 * combined `SECRETS_ENCRYPTION_KEY`, then the workspace-wide `A2A_SECRET`.
 * A configured previous workspace key, `BETTER_AUTH_SECRET`, and app-scoped
 * keys remain read fallbacks for rows written before sibling apps converged on
 * the shared key. Successful fallback reads race-safely refresh the shared
 * ciphertext.
 *
 * A development process connected to a remote database shares its rows with
 * the deployments reading that database, but not necessarily their key
 * material. It never refreshes shared ciphertext and refuses to write a secret
 * unless the scope's stored secrets already use its preferred key, so it
 * cannot strand values those deployments read.
 *
 * Secret values are NEVER logged and NEVER returned from any route handler.
 */

import { createHash, randomUUID } from "node:crypto";

import { requestScopedMap } from "../cache/index.js";
import {
  getDbExec,
  getEnclosingTransactionDbExec,
  getRuntimeDatabaseUrl,
  isLocalDatabase,
} from "../db/client.js";
import { ensureColumnExists, ensureTableExists } from "../db/ddl-guard.js";
import { isDeployedServerRuntime } from "../db/server-runtime.js";
import { sql, type SqlFragment } from "../db/sql.js";
import { defineStore } from "../db/store-registry.js";
import {
  ensureIdentitySubjectsTable,
  findSubjectId,
  normalizeSubjectEmail,
  resolveSubjectId,
  userScopeMatch,
} from "../identity/subjects.js";
import { invalidateAgentEngineStatusCache } from "../server/agent-engine-status-cache.js";
import { isLoopbackHost } from "../server/origin-allowlist.js";
import { getRequestContext } from "../server/request-context.js";
import {
  encryptSecretValue as encryptLegacyValue,
  encryptSharedSecretValue as encryptValue,
  decryptSharedSecretValueDetailed as decryptValue,
  decryptSecretValue as decryptLegacyValue,
  hasSharedSecretEncryptionKeyMaterial,
} from "./crypto.js";
import {
  APP_SECRET_KEY_MISMATCH_ERROR_CODE,
  AppSecretDecryptionError,
} from "./errors.js";
import { invalidateOptionalKeyCache } from "./optional-key-cache.js";
import type { SecretScope } from "./register.js";
import { APP_SECRETS_CREATE_SQL } from "./schema.js";
import { VAULT_SYNC_DESCRIPTION_PREFIX } from "./vault-managed.js";

export { VAULT_SYNC_DESCRIPTION_PREFIX };

export const appSecretsStore = defineStore({
  id: "app_secrets",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        const createSql = APP_SECRETS_CREATE_SQL.replace(
          /\bINTEGER\b/g,
          "BIGINT",
        );

        await ensureTableExists("app_secrets", createSql);
        await ensureColumnExists(
          "app_secrets",
          "description",
          `ALTER TABLE app_secrets ADD COLUMN IF NOT EXISTS description TEXT`,
        );
        await ensureColumnExists(
          "app_secrets",
          "url_allowlist",
          `ALTER TABLE app_secrets ADD COLUMN IF NOT EXISTS url_allowlist TEXT`,
        );
        await ensureColumnExists(
          "app_secrets",
          "shared_encrypted_value",
          `ALTER TABLE app_secrets ADD COLUMN IF NOT EXISTS shared_encrypted_value TEXT`,
        );
      },
    },
    {
      name: "vault-metadata-columns",
      run: async () => {
        await ensureColumnExists(
          "app_secrets",
          "label",
          `ALTER TABLE app_secrets ADD COLUMN IF NOT EXISTS label TEXT`,
        );
        await ensureColumnExists(
          "app_secrets",
          "provider",
          `ALTER TABLE app_secrets ADD COLUMN IF NOT EXISTS provider TEXT`,
        );
        await ensureColumnExists(
          "app_secrets",
          "created_by",
          `ALTER TABLE app_secrets ADD COLUMN IF NOT EXISTS created_by TEXT`,
        );
      },
    },
  ],
});

export function ensureTable(): Promise<void> {
  return appSecretsStore.ready();
}

function scopeIdMatch(scope: SecretScope, scopeId: string): SqlFragment {
  return scope === "user"
    ? userScopeMatch(scopeId)
    : sql`scope_id = ${sql.value(scopeId)}`;
}

async function ensureScopeTables(scope: SecretScope): Promise<void> {
  await ensureTable();
  if (scope === "user") await ensureIdentitySubjectsTable();
}

export function last4(value: string): string {
  if (!value) return "";
  if (value.length <= 4) return "••••";
  return "••••" + value.slice(-4);
}

export interface SecretRef {
  key: string;
  scope: SecretScope;
  scopeId: string;
}

export interface WriteSecretArgs extends SecretRef {
  value: string;
  description?: string;
  urlAllowlist?: string;
  /** Display name. A write that omits it keeps the stored one. */
  label?: string | null;
  /** Provider tag. A write that omits it keeps the stored one. */
  provider?: string | null;
  /**
   * Who created the key through the Dispatch Vault, which marks the row as
   * Vault-managed. The first creator is kept: later writes never replace it.
   */
  createdBy?: string | null;
}

export class AppSecretKeyConflictError extends Error {
  readonly statusCode = 409;

  constructor(key: string) {
    super(`Credential key "${key}" is already in use`);
    this.name = "AppSecretKeyConflictError";
  }
}

export class AppSecretKeyMismatchError extends Error {
  readonly errorCode = APP_SECRET_KEY_MISMATCH_ERROR_CODE;
  readonly expected = true;

  constructor(ref: SecretRef) {
    super(
      `Refusing to write secret "${ref.key}" (${ref.scope} scope): this development process is connected to a shared database, and the secrets stored there use encryption key material it does not prefer. Set WORKSPACE_SECRETS_ENCRYPTION_KEY to match the deployments that use this database, or point DATABASE_URL at a local database.`,
    );
    this.name = "AppSecretKeyMismatchError";
  }
}

function isLocalDatabaseHost(): boolean {
  if (isLocalDatabase()) return true;
  const url = getRuntimeDatabaseUrl();
  return URL.canParse(url) && isLoopbackHost(new URL(url).host);
}

function isDevelopmentProcessOnSharedDatabase(): boolean {
  return !isDeployedServerRuntime() && !isLocalDatabaseHost();
}

function usesThisProcessKey(row: Record<string, unknown>): boolean {
  const shared = row.shared_encrypted_value as string | null;
  try {
    if (shared) return !decryptValue(shared).needsReencrypt;
    decryptLegacyValue(row.encrypted_value as string);
    return true;
  } catch {
    return false; // coercion-ok: a failed decrypt is the mismatch this check reports
  }
}

async function assertWriteKeepsSecretsReadable(ref: SecretRef): Promise<void> {
  if (!isDevelopmentProcessOnSharedDatabase()) return;
  // Check the whole scope: a new key has no row of its own, and a scope can
  // mix rows from processes with different key material.
  const { rows } = await getDbExec().execute(
    sql`SELECT encrypted_value, shared_encrypted_value FROM app_secrets WHERE scope = ${sql.value(ref.scope)} AND ${scopeIdMatch(ref.scope, ref.scopeId)}`,
  );
  if (!rows.every((row) => usesThisProcessKey(row))) {
    throw new AppSecretKeyMismatchError(ref);
  }
}

/**
 * Write (insert or update) a secret. The value is encrypted before being
 * stored — the caller's plaintext is never persisted. Returns the new
 * record's id.
 */
export async function writeAppSecret(args: WriteSecretArgs): Promise<string> {
  await ensureScopeTables(args.scope);
  const {
    key,
    value,
    scope,
    scopeId,
    description,
    urlAllowlist,
    label,
    provider,
    createdBy,
  } = args;
  if (!key || !value || !scope || !scopeId) {
    throw new Error(
      "writeAppSecret: key, value, scope, and scopeId are all required",
    );
  }
  await assertWriteKeepsSecretsReadable(args);
  const storedScopeId =
    scope === "user" ? await resolveSubjectId(scopeId) : scopeId;
  const client = getDbExec();
  const now = Date.now();
  const encrypted = encryptLegacyValue(value);
  const sharedEncrypted = hasSharedSecretEncryptionKeyMaterial()
    ? encryptValue(value)
    : null;
  const id = randomUUID();

  // Atomic upsert by (scope, scope_id, key). Previously this was a
  // SELECT-then-branch (UPDATE if found, else INSERT): under concurrent
  // writers for the same key both could see "no row" and both attempt
  // INSERT, and the loser threw a raw UNIQUE(scope, scope_id, key)
  // constraint violation (a user-facing 500) instead of updating. A single
  // `INSERT ... ON CONFLICT DO UPDATE` closes that window — it's one
  // statement, so there's no gap between "check" and "act". `id` is
  // deliberately left out of the `DO UPDATE SET` list so an existing row
  // keeps its original id (any stored references stay stable); only a
  // genuinely new row gets the freshly generated `id`. This syntax is
  // Uses Postgres' atomic UPSERT to avoid a check-then-write race.
  //
  // shared_encrypted_value is overwritten with `excluded.shared_encrypted_value`
  // (NULL when this writer lacks shared key material) rather than preserved
  // via COALESCE. Preserving an existing shared ciphertext across a value
  // update would let a sibling app silently decrypt a STALE value after the
  // owner rotates it — a material-less writer has no way to produce the new
  // shared ciphertext, so it must clear the old one instead of leaving it
  // pointing at data that's no longer current. Siblings then get an honest
  // cache miss (falling back to the legacy column or reporting missing) until
  // the owning app's next read repopulates shared_encrypted_value via
  // `populateSharedAppSecret`, which fills a NULL column or compare-and-swap
  // replaces the exact legacy ciphertext it just decrypted. A temporary miss
  // is safer than serving rotated-away plaintext.
  //
  // label, provider and created_by follow the opposite rule: a write that does
  // not pass them (every writer but the Dispatch Vault) leaves the stored
  // values alone, and the first creator is never replaced.
  const upsertSql = `INSERT INTO app_secrets (id, scope, scope_id, key, encrypted_value, shared_encrypted_value, description, url_allowlist, label, provider, created_by, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (scope, scope_id, key) DO UPDATE SET
      encrypted_value = excluded.encrypted_value,
      shared_encrypted_value = excluded.shared_encrypted_value,
      description = excluded.description,
      url_allowlist = COALESCE(excluded.url_allowlist, app_secrets.url_allowlist),
      label = COALESCE(excluded.label, app_secrets.label),
      provider = COALESCE(excluded.provider, app_secrets.provider),
      created_by = COALESCE(app_secrets.created_by, excluded.created_by),
      updated_at = excluded.updated_at`;
  const upsertArgs = [
    id,
    scope,
    storedScopeId,
    key,
    encrypted,
    sharedEncrypted,
    description ?? null,
    urlAllowlist ?? null,
    label ?? null,
    provider ?? null,
    createdBy ?? null,
    now,
    now,
  ];

  const { rows } = await client.execute({
    sql: `${upsertSql} RETURNING id`,
    args: upsertArgs,
  });
  invalidateRequestSecret(args);
  invalidateOptionalKeyCache();
  invalidateAgentEngineStatusCache();
  return String(rows[0]?.id ?? id);
}

/** Change an existing key's outbound policy without reading or replacing its value. */
export async function updateAppSecretUrlAllowlist(
  ref: SecretRef,
  origins: readonly string[],
): Promise<boolean> {
  await ensureScopeTables(ref.scope);
  const { rows } = await getDbExec()
    .execute(sql`UPDATE app_secrets SET url_allowlist = ${sql.value(JSON.stringify(origins))}, updated_at = ${sql.value(Date.now())}
      WHERE scope = ${sql.value(ref.scope)} AND ${scopeIdMatch(ref.scope, ref.scopeId)} AND key = ${sql.value(ref.key)}
        AND created_by IS NULL
        AND (description IS NULL OR description NOT LIKE ${sql.value(`${VAULT_SYNC_DESCRIPTION_PREFIX}%`)})
      RETURNING id`);
  if (rows.length === 0) return false;
  invalidateRequestSecret(ref);
  invalidateOptionalKeyCache();
  return true;
}

export interface ReadSecretResult {
  value: string;
  last4: string;
  updatedAt: number;
}

interface DecryptedAppSecretValue {
  value: string;
  usedLegacyKey: boolean;
  needsSharedCiphertext: boolean;
  /**
   * Existing ciphertext that must still match before a refresh. Null means the
   * migration may only fill an empty shared column.
   */
  sharedCiphertextToReplace?: string | null;
}

function decryptAppSecretValue(
  encrypted: string,
  sharedEncrypted?: string | null,
): DecryptedAppSecretValue {
  if (sharedEncrypted) {
    try {
      const decrypted = decryptValue(sharedEncrypted);
      return {
        value: decrypted.value,
        usedLegacyKey: false,
        needsSharedCiphertext: decrypted.needsReencrypt,
        sharedCiphertextToReplace: decrypted.needsReencrypt
          ? sharedEncrypted
          : undefined,
      };
    } catch {
      // Fall through to the legacy column. A partially migrated row may have
      // a stale shared ciphertext while the old app-key value is valid.
    }
  }
  try {
    const decrypted = decryptValue(encrypted);
    return {
      value: decrypted.value,
      usedLegacyKey: false,
      needsSharedCiphertext: true,
      sharedCiphertextToReplace: sharedEncrypted ?? null,
    };
  } catch {
    return {
      value: decryptLegacyValue(encrypted),
      usedLegacyKey: true,
      needsSharedCiphertext: true,
      sharedCiphertextToReplace: sharedEncrypted ?? null,
    };
  }
}

async function populateSharedAppSecret(
  id: unknown,
  value: string,
  sharedCiphertextToReplace: string | null,
): Promise<void> {
  if (
    id === undefined ||
    id === null ||
    !hasSharedSecretEncryptionKeyMaterial() ||
    isDevelopmentProcessOnSharedDatabase()
  ) {
    return;
  }
  try {
    const encrypted = encryptValue(value);
    if (sharedCiphertextToReplace === null) {
      await getDbExec().execute({
        sql: `UPDATE app_secrets SET shared_encrypted_value = ? WHERE id = ? AND shared_encrypted_value IS NULL`,
        args: [encrypted, id],
      });
    } else {
      await getDbExec().execute({
        sql: `UPDATE app_secrets SET shared_encrypted_value = ? WHERE id = ? AND shared_encrypted_value = ?`,
        args: [encrypted, id, sharedCiphertextToReplace],
      });
    }
  } catch {
    // Migration is opportunistic. Preserve the successful read if the update
    // is unavailable due to a read-only role, transient DB failure, or race.
  }
}

// ---------------------------------------------------------------------------
// Per-request read memo
// ---------------------------------------------------------------------------

/**
 * Per-request memo of secret reads, keyed on the active AsyncLocalStorage
 * RequestContext (WeakMap → freed with the request). Mirrors the settings
 * store's cache, including its staleness rule: a write in THIS request is
 * written through, while other in-flight requests keep their snapshot for
 * their own (short) lifetime.
 *
 * The map key is `scope|scopeId|key`, which is the secret's full identity —
 * `user:<email>`, `org:<id>`, `solo:<email>`, `workspace` — so a hit can never
 * answer one caller with another caller's secret. Do NOT reduce the key to
 * just `key`.
 *
 * This exists because one credential resolution is a WATERFALL: user scope,
 * then org, then workspace, then solo. Callers re-resolve the same credential
 * several times per request (engine detection, config resolution, usability
 * checks), and against a remote database each probe is a network round trip.
 */
const requestSecretsCache = requestScopedMap<ReadSecretResult | null>();

function secretCacheKey(ref: SecretRef): string {
  const scopeId =
    ref.scope === "user" ? normalizeSubjectEmail(ref.scopeId) : ref.scopeId;
  return `${ref.scope}|${scopeId}|${ref.key}`;
}

function invalidateRequestSecret(ref: SecretRef): void {
  requestSecretsCache()?.delete(secretCacheKey(ref));
}

const _warnedUndecryptableSecrets = new Set<string>();
const _requestUndecryptableSecretKeys = new WeakMap<object, Set<string>>();

/**
 * Keys whose stored rows this request couldn't decrypt. Reads treat those rows
 * as missing; callers that must not fall back to other settings check here.
 */
export function undecryptableSecretKeysForRequest(): ReadonlySet<string> {
  const ctx = getRequestContext();
  if (!ctx || typeof ctx !== "object") return new Set();
  return _requestUndecryptableSecretKeys.get(ctx) ?? new Set();
}

// Do not include the scope id, ciphertext, or secret value in this warning.
// The request also remembers the key, for callers that check which settings
// failed (see undecryptableSecretKeysForRequest).
function warnUndecryptableSecret(ref: SecretRef): void {
  const ctx = getRequestContext();
  if (ctx && typeof ctx === "object") {
    let keys = _requestUndecryptableSecretKeys.get(ctx);
    if (!keys) {
      keys = new Set();
      _requestUndecryptableSecretKeys.set(ctx, keys);
    }
    keys.add(ref.key);
  }
  const id = secretCacheKey(ref);
  if (_warnedUndecryptableSecrets.has(id)) return;
  _warnedUndecryptableSecrets.add(id);
  console.warn(
    `[agent-native/secrets] Stored secret "${ref.key}" (${ref.scope} scope) cannot be decrypted with this process's encryption key material.`,
  );
}

type AppSecretsReadQuery = SqlFragment;

/**
 * True only when the database says the app_secrets table itself is missing.
 * Other query failures must propagate unchanged: attempting schema bootstrap
 * for connectivity, permission, or syntax errors both hides the real failure
 * and can introduce DDL onto a latency-sensitive read path.
 */
function isMissingRelationError(error: unknown, table: string): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as Error & { code?: unknown }).code;
  const message = error.message.toLowerCase();
  if (!message.includes(table)) return false;
  return (
    code === "42P01" ||
    (message.includes("relation") && message.includes("does not exist"))
  );
}

export function isMissingAppSecretsTableError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const codeValue = (error as Error & { code?: unknown }).code;
  const code = typeof codeValue === "string" ? codeValue : "";
  const message = error.message.toLowerCase();
  const namesAppSecrets = /(?:app_secrets|"app_secrets")/.test(message);

  if (code === "42P01") return namesAppSecrets;
  return (
    namesAppSecrets &&
    message.includes("relation") &&
    message.includes("does not exist")
  );
}

async function executeAppSecretsRead(query: AppSecretsReadQuery) {
  const readsSubjects = query.sql.includes("identity_");
  if (readsSubjects && getEnclosingTransactionDbExec({ allowUnscoped: true }))
    await ensureIdentitySubjectsTable();
  const client = getDbExec();
  try {
    return await client.execute(query);
  } catch (error) {
    const subjectsMissing =
      isMissingRelationError(error, "identity_subjects") ||
      isMissingRelationError(error, "identity_retired_emails") ||
      isMissingRelationError(error, "identity_rekeys");
    if (!subjectsMissing && !isMissingAppSecretsTableError(error)) throw error;
    await ensureTable();
    if (readsSubjects) await ensureIdentitySubjectsTable();
    return client.execute(query);
  }
}

/**
 * Read a secret's plaintext value. Returns null when not found. The caller
 * is responsible for never logging the returned value.
 */
export async function readAppSecret(
  ref: SecretRef,
): Promise<ReadSecretResult | null> {
  const cache = requestSecretsCache();
  const cacheKey = secretCacheKey(ref);
  if (cache?.has(cacheKey)) return cache.get(cacheKey) ?? null;
  const result = await readAppSecretUncached(ref);
  cache?.set(cacheKey, result);
  return result;
}

/** Bypasses the request cache, for reads under a lock another writer held. */
export async function readAppSecretUncached(
  ref: SecretRef,
): Promise<ReadSecretResult | null> {
  const { key, scope, scopeId } = ref;
  const { rows } = await executeAppSecretsRead(
    sql`SELECT encrypted_value, shared_encrypted_value, updated_at, id FROM app_secrets WHERE scope = ${sql.value(scope)} AND ${scopeIdMatch(scope, scopeId)} AND key = ${sql.value(key)} LIMIT 1`,
  );
  if (rows.length === 0) return null;
  let decrypted: ReturnType<typeof decryptAppSecretValue>;
  try {
    const encrypted = rows[0].encrypted_value as string;
    decrypted = decryptAppSecretValue(
      encrypted,
      rows[0].shared_encrypted_value as string | null,
    );
  } catch (cause) {
    warnUndecryptableSecret(ref);
    throw new AppSecretDecryptionError(ref, { cause });
  }
  if (decrypted.needsSharedCiphertext) {
    await populateSharedAppSecret(
      rows[0].id,
      decrypted.value,
      decrypted.sharedCiphertextToReplace ?? null,
    );
  }
  return {
    value: decrypted.value,
    last4: last4(decrypted.value),
    updatedAt: Number(rows[0].updated_at ?? 0),
  };
}

export async function readAppSecrets(args: {
  keys: readonly string[];
  scope: SecretScope;
  scopeId: string;
}): Promise<Map<string, ReadSecretResult>> {
  const requested = [...new Set(args.keys.filter(Boolean))];
  if (requested.length === 0) return new Map();

  const cache = requestSecretsCache();
  const results = new Map<string, ReadSecretResult>();
  const keys: string[] = [];
  for (const key of requested) {
    const cacheKey = secretCacheKey({
      key,
      scope: args.scope,
      scopeId: args.scopeId,
    });
    if (cache?.has(cacheKey)) {
      const cached = cache.get(cacheKey);
      if (cached) results.set(key, cached);
      continue;
    }
    keys.push(key);
  }
  if (keys.length === 0) return results;

  const { rows } = await executeAppSecretsRead(
    sql`SELECT key, encrypted_value, shared_encrypted_value, updated_at, id FROM app_secrets WHERE scope = ${sql.value(args.scope)} AND ${scopeIdMatch(args.scope, args.scopeId)} AND key IN ${sql.in(keys)}`,
  );
  for (const row of rows) {
    const key = String(row.key ?? "");
    if (!key) continue;
    let decrypted: ReturnType<typeof decryptAppSecretValue>;
    try {
      const encrypted = row.encrypted_value as string;
      decrypted = decryptAppSecretValue(
        encrypted,
        row.shared_encrypted_value as string | null,
      );
    } catch (cause) {
      warnUndecryptableSecret({
        key,
        scope: args.scope,
        scopeId: args.scopeId,
      });
      throw new AppSecretDecryptionError(
        { key, scope: args.scope, scopeId: args.scopeId },
        { cause },
      );
    }
    if (decrypted.needsSharedCiphertext) {
      await populateSharedAppSecret(
        row.id,
        decrypted.value,
        decrypted.sharedCiphertextToReplace ?? null,
      );
    }
    results.set(key, {
      value: decrypted.value,
      last4: last4(decrypted.value),
      updatedAt: Number(row.updated_at ?? 0),
    });
  }
  for (const key of keys) {
    cache?.set(
      secretCacheKey({ key, scope: args.scope, scopeId: args.scopeId }),
      results.get(key) ?? null,
    );
  }
  return results;
}

/**
 * Fill this request's memo for every key at every scope with one statement, so
 * a credential's scope waterfall answers from memory. A row that cannot be
 * decrypted is left out of the memo: the read that needs it reports the
 * failure. Throws when the statement fails; without a request memo it does
 * nothing.
 */
export async function prefetchAppSecrets(args: {
  keys: readonly string[];
  scopes: ReadonlyArray<{ scope: SecretScope; scopeId: string }>;
}): Promise<void> {
  const cache = requestSecretsCache();
  if (!cache) return;
  const misses = new Set<string>();
  const keys = new Set<string>();
  const scopes = new Map<string, { scope: SecretScope; scopeId: string }>();
  for (const key of args.keys) {
    if (!key) continue;
    for (const { scope, scopeId } of args.scopes) {
      const cacheKey = secretCacheKey({ key, scope, scopeId });
      if (cache.has(cacheKey)) continue;
      misses.add(cacheKey);
      keys.add(key);
      scopes.set(`${scope}|${scopeId}`, { scope, scopeId });
    }
  }
  if (misses.size === 0) return;

  const keyList = [...keys];
  const scopeList = [...scopes.values()];
  const { rows } = await executeAppSecretsRead(
    sql.join(
      scopeList.map(
        ({ scope, scopeId }, index) =>
          sql`SELECT CAST(${sql.value(index)} AS INTEGER) AS scope_index, key, encrypted_value, shared_encrypted_value, updated_at, id FROM app_secrets WHERE scope = ${sql.value(scope)} AND ${scopeIdMatch(scope, scopeId)} AND key IN ${sql.in(keyList)}`,
      ),
      sql` UNION ALL `,
    ),
  );
  const answered = new Map<string, ReadSecretResult | undefined>();
  for (const row of rows) {
    const ref: SecretRef = {
      key: String(row.key ?? ""),
      ...scopeList[Number(row.scope_index)],
    };
    const cacheKey = secretCacheKey(ref);
    if (!misses.has(cacheKey)) continue;
    try {
      const decrypted = decryptAppSecretValue(
        row.encrypted_value as string,
        row.shared_encrypted_value as string | null,
      );
      if (decrypted.needsSharedCiphertext) {
        await populateSharedAppSecret(
          row.id,
          decrypted.value,
          decrypted.sharedCiphertextToReplace ?? null,
        );
      }
      answered.set(cacheKey, {
        value: decrypted.value,
        last4: last4(decrypted.value),
        updatedAt: Number(row.updated_at ?? 0),
      });
    } catch {
      answered.set(cacheKey, undefined);
    }
  }
  for (const cacheKey of misses) {
    if (!answered.has(cacheKey)) {
      cache.set(cacheKey, null);
      continue;
    }
    const result = answered.get(cacheKey);
    if (result) cache.set(cacheKey, result);
  }
}

export async function getAppSecretMeta(
  ref: SecretRef,
): Promise<{ last4: string; updatedAt: number } | null> {
  const result = await readAppSecret(ref);
  if (!result) return null;
  return { last4: result.last4, updatedAt: result.updatedAt };
}

export interface SecretMeta {
  id: string;
  key: string;
  scope: SecretScope;
  scopeId: string;
  last4: string;
  description: string | null;
  urlAllowlist: string[] | null;
  label: string | null;
  provider: string | null;
  createdBy: string | null;
  createdAt: number;
  updatedAt: number;
}

/** A stored key's metadata with nothing derived from its value. */
export interface AppSecretSummary {
  id: string;
  key: string;
  scope: SecretScope;
  scopeId: string;
  description: string | null;
  label: string | null;
  provider: string | null;
  createdBy: string | null;
  createdAt: number;
  updatedAt: number;
}

export async function hasAppSecret(ref: SecretRef): Promise<boolean> {
  await ensureScopeTables(ref.scope);
  const { rows } = await getDbExec().execute(
    sql`SELECT 1 FROM app_secrets WHERE scope = ${sql.value(ref.scope)} AND ${scopeIdMatch(ref.scope, ref.scopeId)} AND key = ${sql.value(ref.key)} LIMIT 1`,
  );
  return rows.length > 0;
}

function appSecretRowVersion(
  encryptedValue: unknown,
  sharedEncryptedValue: unknown,
): string {
  return createHash("sha256")
    .update(String(encryptedValue ?? ""))
    .update("\u0000")
    .update(String(sharedEncryptedValue ?? ""))
    .digest("base64url");
}

/**
 * Read an opaque version marker for a secret without decrypting its value.
 * The marker changes whenever either saved ciphertext is replaced.
 */
export async function readAppSecretVersion(
  ref: SecretRef,
): Promise<string | null> {
  const { rows } = await executeAppSecretsRead(
    sql`SELECT encrypted_value, shared_encrypted_value FROM app_secrets WHERE scope = ${sql.value(ref.scope)} AND ${scopeIdMatch(ref.scope, ref.scopeId)} AND key = ${sql.value(ref.key)} LIMIT 1`,
  );
  const row = rows[0];
  return row
    ? appSecretRowVersion(row.encrypted_value, row.shared_encrypted_value)
    : null;
}

export async function readAppSecretMeta(
  ref: SecretRef,
): Promise<SecretMeta | null> {
  await ensureScopeTables(ref.scope);
  const { key, scope, scopeId } = ref;
  const client = getDbExec();
  const { rows } = await client.execute(
    sql`SELECT id, encrypted_value, shared_encrypted_value, description, url_allowlist, label, provider, created_by, created_at, updated_at FROM app_secrets WHERE scope = ${sql.value(scope)} AND ${scopeIdMatch(scope, scopeId)} AND key = ${sql.value(key)} LIMIT 1`,
  );
  if (rows.length === 0) return null;
  const row = rows[0];
  let last4Value = "";
  try {
    const encrypted = row.encrypted_value as string;
    const decrypted = decryptAppSecretValue(
      encrypted,
      row.shared_encrypted_value as string | null,
    );
    if (decrypted.needsSharedCiphertext) {
      await populateSharedAppSecret(
        row.id,
        decrypted.value,
        decrypted.sharedCiphertextToReplace ?? null,
      );
    }
    last4Value = last4(decrypted.value);
  } catch {
    last4Value = "";
  }
  return {
    id: String(row.id),
    key,
    scope,
    scopeId,
    last4: last4Value,
    description: (row.description as string | null) ?? null,
    urlAllowlist: parseAllowlist(row.url_allowlist as string | null),
    label: (row.label as string | null) ?? null,
    provider: (row.provider as string | null) ?? null,
    createdBy: (row.created_by as string | null) ?? null,
    createdAt: Number(row.created_at ?? 0),
    updatedAt: Number(row.updated_at ?? 0),
  };
}

/**
 * List all secrets for a given scope. Returns metadata only — values are
 * never decrypted or returned. Used by the ad-hoc list route to surface
 * user-created keys.
 */
export async function listAppSecretsForScope(
  scope: SecretScope,
  scopeId: string,
): Promise<SecretMeta[]> {
  await ensureScopeTables(scope);
  const client = getDbExec();
  const { rows } = await client.execute(
    sql`SELECT id, key, encrypted_value, shared_encrypted_value, description, url_allowlist, label, provider, created_by, created_at, updated_at FROM app_secrets WHERE scope = ${sql.value(scope)} AND ${scopeIdMatch(scope, scopeId)} ORDER BY updated_at DESC`,
  );
  const results: SecretMeta[] = [];
  for (const row of rows) {
    let last4Value = "";
    try {
      const encrypted = row.encrypted_value as string;
      const decrypted = decryptAppSecretValue(
        encrypted,
        row.shared_encrypted_value as string | null,
      );
      if (decrypted.needsSharedCiphertext) {
        await populateSharedAppSecret(
          row.id,
          decrypted.value,
          decrypted.sharedCiphertextToReplace ?? null,
        );
      }
      last4Value = last4(decrypted.value);
    } catch {
      last4Value = "";
    }
    results.push({
      id: String(row.id),
      key: row.key as string,
      scope,
      scopeId,
      last4: last4Value,
      description: (row.description as string | null) ?? null,
      urlAllowlist: parseAllowlist(row.url_allowlist as string | null),
      label: (row.label as string | null) ?? null,
      provider: (row.provider as string | null) ?? null,
      createdBy: (row.created_by as string | null) ?? null,
      createdAt: Number(row.created_at ?? 0),
      updatedAt: Number(row.updated_at ?? 0),
    });
  }
  return results;
}

/** The key's metadata by stored id, within one scope. Null when that scope holds no such row. */
export async function readAppSecretMetaById(target: {
  id: string;
  scope: SecretScope;
  scopeId: string;
}): Promise<SecretMeta | null> {
  await ensureScopeTables(target.scope);
  const { rows } = await getDbExec().execute(
    sql`SELECT key FROM app_secrets WHERE id = ${sql.value(target.id)} AND scope = ${sql.value(target.scope)} AND ${scopeIdMatch(target.scope, target.scopeId)} LIMIT 1`,
  );
  if (rows.length === 0) return null;
  return readAppSecretMeta({
    key: String(rows[0].key),
    scope: target.scope,
    scopeId: target.scopeId,
  });
}

/**
 * Every key in one scope with nothing derived from its value, so no
 * decryption: the cheap read for pickers, counts and lookups. Use
 * `listAppSecretsForScope` when the masked preview is needed.
 */
export async function listAppSecretSummaries(
  scope: SecretScope,
  scopeId: string,
): Promise<AppSecretSummary[]> {
  await ensureScopeTables(scope);
  const { rows } = await getDbExec().execute(
    sql`SELECT id, key, description, label, provider, created_by, created_at, updated_at FROM app_secrets WHERE scope = ${sql.value(scope)} AND ${scopeIdMatch(scope, scopeId)} ORDER BY updated_at DESC`,
  );
  return rows.map((row) => ({
    id: String(row.id),
    key: String(row.key),
    scope,
    scopeId,
    description: (row.description as string | null) ?? null,
    label: (row.label as string | null) ?? null,
    provider: (row.provider as string | null) ?? null,
    createdBy: (row.created_by as string | null) ?? null,
    createdAt: Number(row.created_at ?? 0),
    updatedAt: Number(row.updated_at ?? 0),
  }));
}

export interface UpdateAppSecretPatch {
  /** Rename the key; the row keeps its id, value and creator. */
  key?: string;
  /** Replace the value. Omit to leave the stored ciphertext untouched. */
  value?: string;
  label?: string | null;
  provider?: string | null;
  description?: string | null;
  /**
   * The Dispatch Vault is writing this row, so it is Vault-managed from now
   * on. Recorded as the creator only when the row has none.
   */
  adoptedBy?: string;
}

/**
 * Edit one stored key by its id within a scope, in one statement: rename,
 * replace the value, and change the display fields together or alone. A field
 * the patch leaves out keeps its stored value; `null` clears `label`,
 * `provider` and `description`. Returns the key now stored and the one it
 * replaced, or null when that scope holds no row with this id.
 */
export async function updateAppSecretById(
  target: { id: string; scope: SecretScope; scopeId: string },
  patch: UpdateAppSecretPatch,
): Promise<{ key: string; previousKey: string } | null> {
  await ensureScopeTables(target.scope);
  const client = getDbExec();
  const { rows } = await client.execute(
    sql`SELECT key FROM app_secrets WHERE id = ${sql.value(target.id)} AND scope = ${sql.value(target.scope)} AND ${scopeIdMatch(target.scope, target.scopeId)} LIMIT 1`,
  );
  if (rows.length === 0) return null;
  const previousKey = String(rows[0].key);
  const key = patch.key ?? previousKey;
  if (!key) throw new Error("updateAppSecretById: key cannot be empty");
  if (patch.value !== undefined && !patch.value) {
    throw new Error("updateAppSecretById: value cannot be empty");
  }

  if (key !== previousKey) {
    const { rows: clash } = await client.execute(
      sql`SELECT 1 FROM app_secrets WHERE scope = ${sql.value(target.scope)} AND ${scopeIdMatch(target.scope, target.scopeId)} AND key = ${sql.value(key)} LIMIT 1`,
    );
    if (clash.length > 0) throw new AppSecretKeyConflictError(key);
  }

  let encrypted: string | null = null;
  let sharedEncrypted: string | null = null;
  if (patch.value !== undefined) {
    await assertWriteKeepsSecretsReadable({
      key,
      scope: target.scope,
      scopeId: target.scopeId,
    });
    encrypted = encryptLegacyValue(patch.value);
    sharedEncrypted = hasSharedSecretEncryptionKeyMaterial()
      ? encryptValue(patch.value)
      : null;
  }

  // Each CASE flag says whether the patch carries that field: a field left out
  // keeps its stored value, and an explicit null clears it.
  const { rows: updated } = await client.execute(sql`UPDATE app_secrets SET
        key = CASE WHEN ${sql.value(patch.key !== undefined)} THEN ${sql.value(patch.key ?? null)} ELSE key END,
        encrypted_value = CASE WHEN ${sql.value(patch.value !== undefined)} THEN ${sql.value(encrypted)} ELSE encrypted_value END,
        shared_encrypted_value = CASE WHEN ${sql.value(patch.value !== undefined)} THEN ${sql.value(sharedEncrypted)} ELSE shared_encrypted_value END,
        label = CASE WHEN ${sql.value(patch.label !== undefined)} THEN ${sql.value(patch.label ?? null)} ELSE label END,
        provider = CASE WHEN ${sql.value(patch.provider !== undefined)} THEN ${sql.value(patch.provider ?? null)} ELSE provider END,
        description = CASE WHEN ${sql.value(patch.description !== undefined)} THEN ${sql.value(patch.description ?? null)} ELSE description END,
        created_by = COALESCE(created_by, ${sql.value(patch.adoptedBy ?? null)}),
        updated_at = ${sql.value(Date.now())}
      WHERE id = ${sql.value(target.id)} AND scope = ${sql.value(target.scope)} AND ${scopeIdMatch(target.scope, target.scopeId)}
      RETURNING id`);
  if (updated.length === 0) return null;

  for (const staleKey of new Set([previousKey, key])) {
    invalidateRequestSecret({
      key: staleKey,
      scope: target.scope,
      scopeId: target.scopeId,
    });
  }
  invalidateOptionalKeyCache();
  invalidateAgentEngineStatusCache();
  return { key, previousKey };
}

/**
 * Delete one row by its id within a scope. Unlike `deleteAppSecret` this cannot
 * remove a different row that took over the key name after a rename. Returns
 * whether a row was removed.
 */
export async function deleteAppSecretById(target: {
  id: string;
  scope: SecretScope;
  scopeId: string;
}): Promise<boolean> {
  await ensureScopeTables(target.scope);
  const client = getDbExec();
  const { rows } = await client.execute(
    sql`DELETE FROM app_secrets WHERE id = ${sql.value(target.id)} AND scope = ${sql.value(target.scope)} AND ${scopeIdMatch(target.scope, target.scopeId)} RETURNING key`,
  );
  if (rows.length === 0) return false;
  invalidateRequestSecret({
    key: String(rows[0].key),
    scope: target.scope,
    scopeId: target.scopeId,
  });
  invalidateOptionalKeyCache();
  invalidateAgentEngineStatusCache();
  return true;
}

function parseAllowlist(raw: string | null): string[] | null {
  if (raw === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new Error("Stored secret URL policy is unreadable", { cause: error });
  }
  if (
    !Array.isArray(parsed) ||
    !parsed.every((value) => typeof value === "string")
  ) {
    throw new Error("Stored secret URL policy is invalid");
  }
  return parsed;
}

export async function deleteAppSecret(ref: SecretRef): Promise<boolean> {
  await ensureScopeTables(ref.scope);
  const { key, scope, scopeId } = ref;
  const client = getDbExec();
  const { rowsAffected } = await client.execute(
    sql`DELETE FROM app_secrets WHERE scope = ${sql.value(scope)} AND ${scopeIdMatch(scope, scopeId)} AND key = ${sql.value(key)}`,
  );
  invalidateRequestSecret(ref);
  invalidateOptionalKeyCache();
  invalidateAgentEngineStatusCache();
  return rowsAffected > 0;
}

/**
 * Delete only if the stored ciphertext is still the version the caller read.
 * The ciphertext comparison in the DELETE closes the race between checking
 * the opaque version and removing the row.
 */
export async function deleteAppSecretIfVersion(
  ref: SecretRef,
  expectedVersion: string,
): Promise<boolean> {
  return deleteAppSecretsIfVersions([{ ref, expectedVersion }]);
}

/**
 * Delete a confirmed set only while every stored ciphertext still matches.
 * Locking and deleting the rows in one transaction prevents a rotation from
 * leaving a partially removed credential set.
 */
export async function deleteAppSecretsIfVersions(
  expectedSecrets: readonly {
    ref: SecretRef;
    expectedVersion: string;
  }[],
): Promise<boolean> {
  if (expectedSecrets.length === 0) return true;
  const unique = new Map(
    expectedSecrets.map((entry) => [
      JSON.stringify([entry.ref.scope, entry.ref.scopeId, entry.ref.key]),
      entry,
    ]),
  );
  if (unique.size !== expectedSecrets.length) return false;

  await ensureTable();
  const client = getDbExec();
  if (!client.transaction) {
    throw new Error("Atomic secret removal requires transaction support.");
  }

  const requested = [...unique.values()].sort((a, b) =>
    JSON.stringify([a.ref.scope, a.ref.scopeId, a.ref.key]).localeCompare(
      JSON.stringify([b.ref.scope, b.ref.scopeId, b.ref.key]),
    ),
  );
  const entries = await Promise.all(
    requested.map(async (entry) => {
      if (entry.ref.scope !== "user") return entry;
      await ensureIdentitySubjectsTable();
      const subjectId = await findSubjectId(entry.ref.scopeId);
      return subjectId
        ? { ...entry, ref: { ...entry.ref, scopeId: subjectId } }
        : entry;
    }),
  );
  const identity = (row: Record<string, unknown>) =>
    JSON.stringify([row.scope, row.scope_id, row.key]);
  class SecretVersionChangedError extends Error {}

  let deleted: boolean;
  try {
    deleted = await client.transaction(async (tx) => {
      const where = entries
        .map(() => `(scope = ? AND scope_id = ? AND key = ?)`)
        .join(" OR ");
      const args = entries.flatMap(({ ref }) => [
        ref.scope,
        ref.scopeId,
        ref.key,
      ]);
      const { rows } = await tx.execute({
        sql: `SELECT scope, scope_id, key, encrypted_value, shared_encrypted_value FROM app_secrets WHERE ${where} FOR UPDATE`,
        args,
      });
      const rowsByIdentity = new Map(rows.map((row) => [identity(row), row]));
      if (rowsByIdentity.size !== entries.length) return false;

      for (const { ref, expectedVersion } of entries) {
        const row = rowsByIdentity.get(
          JSON.stringify([ref.scope, ref.scopeId, ref.key]),
        );
        if (
          !row ||
          appSecretRowVersion(
            row.encrypted_value,
            row.shared_encrypted_value,
          ) !== expectedVersion
        ) {
          return false;
        }
      }

      for (const { ref } of entries) {
        const row = rowsByIdentity.get(
          JSON.stringify([ref.scope, ref.scopeId, ref.key]),
        )!;
        const { rowsAffected } = await tx.execute({
          sql: `DELETE FROM app_secrets WHERE scope = ? AND scope_id = ? AND key = ? AND encrypted_value = ? AND shared_encrypted_value IS NOT DISTINCT FROM ?`,
          args: [
            ref.scope,
            ref.scopeId,
            ref.key,
            row.encrypted_value,
            row.shared_encrypted_value ?? null,
          ],
        });
        if (rowsAffected !== 1) throw new SecretVersionChangedError();
      }
      return true;
    });
  } catch (error) {
    if (error instanceof SecretVersionChangedError) return false;
    throw error;
  }

  if (!deleted) return false;
  for (const { ref } of requested) invalidateRequestSecret(ref);
  invalidateOptionalKeyCache();
  invalidateAgentEngineStatusCache();
  return true;
}
