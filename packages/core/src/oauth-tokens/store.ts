import { getDbExec } from "../db/client.js";
import { ensureColumnExists, ensureTableExists } from "../db/ddl-guard.js";
import { defineStore } from "../db/store-registry.js";
import { fromMigrationEntries } from "../db/versioned-store-migrations.js";
import { widenIntColumnsToBigInt } from "../db/widen-columns.js";
import {
  encryptSecretValue,
  decryptSecretValue,
  isEncryptedSecretValue,
} from "../secrets/crypto.js";
import {
  OAUTH_TOKEN_MIGRATIONS,
  OAUTH_TOKEN_MIGRATIONS_TABLE,
} from "./migrations.js";
import { oauthTokenReads } from "./token-reads.js";

function serializeTokens(tokens: Record<string, unknown>): string {
  return encryptSecretValue(JSON.stringify(tokens));
}

/**
 * Parse a stored `tokens` value. Encrypted rows are decrypted; rows written
 * before encryption — or mirrored from Better Auth's `account` table — are
 * plaintext JSON and read transparently (the `db-migrate-encrypt-oauth-tokens`
 * script re-encrypts them in place). A row that can't be decrypted (key
 * rotated / corrupt / tampered) is treated as empty rather than throwing into
 * every token lookup.
 */
function parseStoredTokens(
  stored: string | null | undefined,
): Record<string, unknown> {
  if (!stored) return {};
  if (isEncryptedSecretValue(stored)) {
    try {
      return JSON.parse(decryptSecretValue(stored));
    } catch {
      return {};
    }
  }
  try {
    return JSON.parse(stored);
  } catch {
    return {};
  }
}

function oauthTokensTable(): string {
  return "public.oauth_tokens";
}

export const oauthTokensStore = defineStore({
  id: "oauth_tokens",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        const table = oauthTokensTable();
        const createSql = `
          CREATE TABLE IF NOT EXISTS ${table} (
            provider TEXT NOT NULL,
            account_id TEXT NOT NULL,
            owner TEXT,
            tokens TEXT NOT NULL,
            updated_at BIGINT NOT NULL,
            revision BIGINT NOT NULL,
            PRIMARY KEY (provider, account_id)
          )
        `;
        await ensureTableExists("oauth_tokens", createSql);
        await ensureColumnExists(
          "oauth_tokens",
          "owner",
          `ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS owner TEXT`,
        );
        await ensureColumnExists(
          "oauth_tokens",
          "display_name",
          `ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS display_name TEXT`,
        );
        await ensureColumnExists(
          "oauth_tokens",
          "revision",
          `ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS revision BIGINT`,
        );
      },
    },
    {
      name: "backfill-owner",
      kind: "data",
      run: async (exec) => {
        await exec.execute(
          `UPDATE ${oauthTokensTable()} SET owner = account_id WHERE owner IS NULL`,
        );
      },
    },
    {
      name: "backfill-revision",
      kind: "data",
      run: async (exec) => {
        await exec.execute(
          `UPDATE ${oauthTokensTable()} SET revision = updated_at WHERE revision IS NULL`,
        );
      },
    },
    {
      name: "widen-bigint",
      run: async (exec) => {
        await widenIntColumnsToBigInt("oauth_tokens", ["updated_at"], exec);
      },
    },
    ...fromMigrationEntries(
      OAUTH_TOKEN_MIGRATIONS_TABLE,
      OAUTH_TOKEN_MIGRATIONS,
      { data: [4, 6] },
    ),
  ],
});

export function ensureTable(): Promise<void> {
  return oauthTokensStore.ready();
}

export function getOAuthTokens(
  provider: string,
  accountId: string,
  owner?: string,
): Promise<Record<string, unknown> | null> {
  return oauthTokenReads.read(
    JSON.stringify([provider, accountId, owner ?? null]),
    () => readOAuthTokens(provider, accountId, owner),
  );
}

async function readOAuthTokens(
  provider: string,
  accountId: string,
  owner?: string,
): Promise<Record<string, unknown> | null> {
  await ensureTable();
  const client = getDbExec();
  const table = oauthTokensTable();
  const ownerClause = owner ? " AND owner = ?" : "";
  const args = owner ? [provider, accountId, owner] : [provider, accountId];
  const { rows } = await client.execute({
    sql: `SELECT tokens FROM ${table} WHERE provider = ? AND account_id = ?${ownerClause}`,
    args,
  });
  if (rows.length === 0) return null;
  return parseStoredTokens(rows[0].tokens as string);
}

export interface OAuthTokenSnapshot {
  tokens: Record<string, unknown>;
  owner: string | null;
  revision: number;
  legacyRevision: number;
  storageVersion: string;
}

export async function getOAuthTokenSnapshot(
  provider: string,
  accountId: string,
  owner: string,
): Promise<OAuthTokenSnapshot | null> {
  await ensureTable();
  const client = getDbExec();
  const table = oauthTokensTable();
  const { rows } = await client.execute({
    sql: `SELECT owner, tokens, revision, updated_at FROM ${table} WHERE provider = ? AND account_id = ? AND owner = ?`,
    args: [provider, accountId, owner],
  });
  if (rows.length === 0) return null;
  return {
    tokens: parseStoredTokens(rows[0].tokens as string),
    owner: (rows[0].owner as string) ?? null,
    revision: Number(rows[0].revision ?? 0),
    legacyRevision: Number(rows[0].updated_at),
    storageVersion: rows[0].tokens as string,
  };
}

export async function getOAuthTokenSnapshotForUserOwner(
  provider: string,
  accountId: string,
  owner: string,
): Promise<OAuthTokenSnapshot | null> {
  await ensureTable();
  const client = getDbExec();
  const table = oauthTokensTable();
  const { rows } = await client.execute({
    sql: `SELECT owner, tokens, revision, updated_at FROM ${table} WHERE provider = ? AND account_id = ? AND LOWER(owner) = LOWER(?) AND LOWER(owner) LIKE 'user:%'`,
    args: [provider, accountId, owner],
  });
  if (rows.length === 0) return null;
  return {
    tokens: parseStoredTokens(rows[0].tokens as string),
    owner: (rows[0].owner as string) ?? null,
    revision: Number(rows[0].revision ?? 0),
    legacyRevision: Number(rows[0].updated_at),
    storageVersion: rows[0].tokens as string,
  };
}

/**
 * Replace an existing credential bundle only when the caller still owns the
 * revision it read. This prevents a slow refresh/revoke flow from overwriting
 * a newer authorization completed in another process.
 */
export const replaceOAuthTokensIfRevision = oauthTokenReads.invalidatedBy(
  replaceOAuthTokensIfRevisionImpl,
);

async function replaceOAuthTokensIfRevisionImpl(
  provider: string,
  accountId: string,
  owner: string,
  expectedRevision: number,
  expectedLegacyRevision: number,
  expectedStorageVersion: string,
  tokens: Record<string, unknown>,
): Promise<boolean> {
  await ensureTable();
  const client = getDbExec();
  const table = oauthTokensTable();
  const nextRevision = Math.max(Date.now(), expectedRevision + 1);
  const result = await client.execute({
    sql: `UPDATE ${table} SET tokens = ?, revision = ?, updated_at = ? WHERE provider = ? AND account_id = ? AND owner = ? AND COALESCE(revision, 0) = ? AND updated_at = ? AND tokens = ?`,
    args: [
      serializeTokens(tokens),
      nextRevision,
      Math.floor(Date.now() / 1_000),
      provider,
      accountId,
      owner,
      expectedRevision,
      expectedLegacyRevision,
      expectedStorageVersion,
    ],
  });
  const replaced = result.rowsAffected === 1;
  return replaced;
}

export const deleteOAuthTokensIfRevision = oauthTokenReads.invalidatedBy(
  deleteOAuthTokensIfRevisionImpl,
);

async function deleteOAuthTokensIfRevisionImpl(
  provider: string,
  accountId: string,
  owner: string,
  expectedRevision: number,
  expectedLegacyRevision: number,
  expectedStorageVersion: string,
): Promise<boolean> {
  await ensureTable();
  const client = getDbExec();
  const table = oauthTokensTable();
  const result = await client.execute({
    sql: `DELETE FROM ${table} WHERE provider = ? AND account_id = ? AND owner = ? AND COALESCE(revision, 0) = ? AND updated_at = ? AND tokens = ?`,
    args: [
      provider,
      accountId,
      owner,
      expectedRevision,
      expectedLegacyRevision,
      expectedStorageVersion,
    ],
  });
  const deleted = result.rowsAffected === 1;
  return deleted;
}

export class OAuthAccountOwnedByOtherUserError extends Error {
  readonly statusCode = 409;
  readonly provider: string;
  readonly accountId: string;
  readonly existingOwner: string;
  readonly attemptedOwner: string;
  constructor(opts: {
    provider: string;
    accountId: string;
    existingOwner: string;
    attemptedOwner: string;
  }) {
    super(
      `OAuth account ${opts.provider}:${opts.accountId} is already linked to another user — refusing to overwrite the owner.`,
    );
    this.name = "OAuthAccountOwnedByOtherUserError";
    this.provider = opts.provider;
    this.accountId = opts.accountId;
    this.existingOwner = opts.existingOwner;
    this.attemptedOwner = opts.attemptedOwner;
  }
}

function ownersRepresentSameUser(
  existingOwner: string,
  attemptedOwner: string,
) {
  return (
    existingOwner === attemptedOwner ||
    (existingOwner.startsWith("user:") &&
      attemptedOwner.startsWith("user:") &&
      existingOwner.toLowerCase() === attemptedOwner.toLowerCase())
  );
}

function emailAccountKey(accountId: string): string | null {
  const key = accountId.trim().toLowerCase();
  return key.includes("@") ? key : null;
}

function ownersMatchForAccount(existingOwner: string, attemptedOwner: string) {
  if (ownersRepresentSameUser(existingOwner, attemptedOwner)) return true;
  const existingKey = emailAccountKey(existingOwner);
  return (
    existingKey !== null && existingKey === emailAccountKey(attemptedOwner)
  );
}

async function resolveExistingAccountId(
  provider: string,
  accountId: string,
  owner: string,
): Promise<string> {
  const key = emailAccountKey(accountId);
  if (!key) return accountId;
  // raw-sql-ok: interpolates only the fixed table name; values are bound
  const { rows } = await getDbExec().execute({
    sql: `SELECT account_id, owner, revision FROM ${oauthTokensTable()} WHERE provider = ? AND LOWER(TRIM(account_id)) = ?`,
    args: [provider, key],
  });
  const candidates = rows
    .filter((row) => {
      const rowOwner =
        (row.owner as string | null) ?? (row.account_id as string);
      return ownersMatchForAccount(rowOwner, owner);
    })
    .sort((a, b) => Number(b.revision ?? 0) - Number(a.revision ?? 0));
  const exact = candidates.find((row) => row.account_id === accountId);
  return String((exact ?? candidates[0])?.account_id ?? accountId);
}

export const saveOAuthTokens =
  oauthTokenReads.invalidatedBy(saveOAuthTokensImpl);

async function saveOAuthTokensImpl(
  provider: string,
  incomingAccountId: string,
  tokens: Record<string, unknown>,
  owner?: string,
): Promise<void> {
  await ensureTable();
  const client = getDbExec();
  const table = oauthTokensTable();
  const accountId = await resolveExistingAccountId(
    provider,
    incomingAccountId,
    owner ?? incomingAccountId,
  );

  let resolvedOwner = owner ?? accountId;
  let existingDisplayName: string | null = null;
  let existingOwner: string | null = null;
  let existingTokens: Record<string, unknown> | null = null;
  const { rows: existing } = await client.execute({
    sql: `SELECT owner, display_name, tokens FROM ${table} WHERE provider = ? AND account_id = ?`,
    args: [provider, accountId],
  });
  if (existing.length > 0) {
    existingOwner = (existing[0].owner as string) ?? null;
    existingDisplayName = (existing[0].display_name as string) ?? null;
    existingTokens = parseStoredTokens(existing[0].tokens as string);
  }

  if (!owner) {
    if (existingOwner) resolvedOwner = existingOwner;
  } else if (
    existingOwner &&
    owner &&
    !ownersRepresentSameUser(existingOwner, owner)
  ) {
    throw new OAuthAccountOwnedByOtherUserError({
      provider,
      accountId,
      existingOwner,
      attemptedOwner: owner,
    });
  }

  const cleanedIncomingTokens = Object.fromEntries(
    Object.entries(tokens).filter(([, value]) => value !== undefined),
  );
  const tokensToStore = {
    ...(existingTokens ?? {}),
    ...cleanedIncomingTokens,
  };

  const result = await client.execute({
    sql: `INSERT INTO ${table} (provider, account_id, owner, display_name, tokens, updated_at, revision) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (provider, account_id) DO UPDATE SET owner=EXCLUDED.owner, display_name=COALESCE(EXCLUDED.display_name, ${table}.display_name), tokens=EXCLUDED.tokens, updated_at=EXCLUDED.updated_at, revision=GREATEST(COALESCE(${table}.revision, 0) + 1, EXCLUDED.revision) WHERE ${table}.owner = EXCLUDED.owner OR (LOWER(${table}.owner) = LOWER(EXCLUDED.owner) AND LOWER(${table}.owner) LIKE 'user:%' AND LOWER(EXCLUDED.owner) LIKE 'user:%')`,
    args: [
      provider,
      accountId,
      resolvedOwner,
      existingDisplayName,
      serializeTokens(tokensToStore),
      Math.floor(Date.now() / 1_000),
      Date.now(),
    ],
  });
  if (result.rowsAffected === 1) {
    return;
  }

  const { rows: conflict } = await client.execute({
    sql: `SELECT owner FROM ${table} WHERE provider = ? AND account_id = ?`,
    args: [provider, accountId],
  });
  const conflictOwner = (conflict[0]?.owner as string | undefined) ?? "";
  if (conflictOwner && !ownersRepresentSameUser(conflictOwner, resolvedOwner)) {
    throw new OAuthAccountOwnedByOtherUserError({
      provider,
      accountId,
      existingOwner: conflictOwner,
      attemptedOwner: resolvedOwner,
    });
  }
  throw new Error(`OAuth account ${provider}:${accountId} was not saved.`);
}

export const deleteOAuthTokens = oauthTokenReads.invalidatedBy(
  deleteOAuthTokensImpl,
);

async function deleteOAuthTokensImpl(
  provider: string,
  accountId?: string,
  owner?: string,
): Promise<number> {
  await ensureTable();
  const client = getDbExec();
  const table = oauthTokensTable();
  if (accountId) {
    const ownerClause = owner ? " AND owner = ?" : "";
    const key = emailAccountKey(accountId);
    const idClause = key ? "LOWER(TRIM(account_id)) = ?" : "account_id = ?";
    const args = owner
      ? [provider, key ?? accountId, owner]
      : [provider, key ?? accountId];
    // raw-sql-ok: interpolates only the fixed table name and literal clauses; values are bound
    const result = await client.execute({
      sql: `DELETE FROM ${table} WHERE provider = ? AND ${idClause}${ownerClause}`,
      args,
    });
    return result.rowsAffected;
  }
  const result = await client.execute({
    sql: `DELETE FROM ${table} WHERE provider = ?`,
    args: [provider],
  });
  return result.rowsAffected;
}

export async function listOAuthAccounts(provider: string): Promise<
  Array<{
    accountId: string;
    owner: string | null;
    tokens: Record<string, unknown>;
  }>
> {
  await ensureTable();
  const client = getDbExec();
  const table = oauthTokensTable();
  const { rows } = await client.execute({
    sql: `SELECT account_id, owner, tokens FROM ${table} WHERE provider = ?`,
    args: [provider],
  });
  return rows.map((row) => ({
    accountId: row.account_id as string,
    owner: (row.owner as string) ?? null,
    tokens: parseStoredTokens(row.tokens as string),
  }));
}

export async function listOAuthAccountsByOwner(
  provider: string,
  owner: string,
): Promise<
  Array<{
    accountId: string;
    displayName: string | null;
    tokens: Record<string, unknown>;
  }>
> {
  await ensureTable();
  const client = getDbExec();
  const table = oauthTokensTable();
  // raw-sql-ok: interpolates only the fixed table name; values are bound
  const { rows } = await client.execute({
    sql: `SELECT account_id, display_name, tokens, revision, updated_at FROM ${table} WHERE provider = ? AND owner = ?`,
    args: [provider, owner],
  });
  const listed = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    const accountId = row.account_id as string;
    const key = emailAccountKey(accountId) ?? accountId;
    const kept = listed.get(key);
    if (!kept || isNewerRow(row, kept)) {
      listed.set(key, {
        ...row,
        display_name: row.display_name ?? kept?.display_name ?? null,
      });
    } else if (kept.display_name == null && row.display_name != null) {
      kept.display_name = row.display_name;
    }
  }
  return [...listed.values()].map((row) => ({
    accountId: row.account_id as string,
    displayName: (row.display_name as string) ?? null,
    tokens: parseStoredTokens(row.tokens as string),
  }));
}

function isNewerRow(
  row: Record<string, unknown>,
  other: Record<string, unknown>,
): boolean {
  const revisionDiff = Number(row.revision ?? 0) - Number(other.revision ?? 0);
  if (revisionDiff !== 0) return revisionDiff > 0;
  return Number(row.updated_at ?? 0) > Number(other.updated_at ?? 0);
}

export async function setOAuthDisplayName(
  provider: string,
  accountId: string,
  displayName: string,
): Promise<void> {
  await ensureTable();
  const client = getDbExec();
  const table = oauthTokensTable();
  await client.execute({
    sql: `UPDATE ${table} SET display_name = ? WHERE provider = ? AND account_id = ?`,
    args: [displayName, provider, accountId],
  });
}

/**
 * Check whether a specific user has tokens for a provider.
 *
 * `owner` is REQUIRED. The previous unscoped form leaked information
 * across users — the onboarding banner would mark the OAuth secret as
 * "set" for user B as soon as ANY user in the deployment connected the
 * provider, and user B would never see the prompt to connect.
 */
const OWNER_LOOKUP_BATCH = 500;

/**
 * The stored `(account_id, owner)` pairs among `accountIds` for `provider`,
 * read in bounded batches so a whole organization costs a few queries rather
 * than one per member. Presence only; no token is read or decrypted.
 */
export async function listOAuthTokenOwners(
  provider: string,
  accountIds: readonly string[],
): Promise<Array<{ accountId: string; owner: string | null }>> {
  const unique = [...new Set(accountIds)];
  if (unique.length === 0) return [];
  await ensureTable();
  const client = getDbExec();
  const table = oauthTokensTable();
  const found: Array<{ accountId: string; owner: string | null }> = [];
  for (let start = 0; start < unique.length; start += OWNER_LOOKUP_BATCH) {
    const batch = unique.slice(start, start + OWNER_LOOKUP_BATCH);
    const { rows } = await client.execute({
      sql: `SELECT account_id, owner FROM ${table} WHERE provider = ? AND account_id IN (${batch.map(() => "?").join(", ")})`,
      args: [provider, ...batch],
    });
    for (const row of rows) {
      found.push({
        accountId: String(row.account_id),
        owner: row.owner == null ? null : String(row.owner),
      });
    }
  }
  return found;
}

export async function hasOAuthTokens(
  provider: string,
  owner: string,
  accountId?: string | null,
): Promise<boolean> {
  await ensureTable();
  const client = getDbExec();
  const table = oauthTokensTable();
  const normalizedAccountId = accountId?.trim();
  const { rows } = await client.execute(
    normalizedAccountId
      ? {
          sql: `SELECT 1 FROM ${table} WHERE provider = ? AND owner = ? AND account_id = ? LIMIT 1`,
          args: [provider, owner, normalizedAccountId],
        }
      : {
          sql: `SELECT 1 FROM ${table} WHERE provider = ? AND owner = ? LIMIT 1`,
          args: [provider, owner],
        },
  );
  return rows.length > 0;
}
