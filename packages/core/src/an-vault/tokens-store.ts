import { getDbExec } from "../db/client.js";
import { ensureTableExists } from "../db/ddl-guard.js";
import { defineStore } from "../db/store-registry.js";
import type { AppTokens } from "./client.js";

/**
 * One row per AN Vault app: its tokens and a lease that serializes enrollment
 * and refresh across instances. Keyed by the vault app, not the framework app,
 * so deployments that share a database with different vault apps never touch
 * each other's tokens. The app key is never stored here: tokens are useless
 * without it.
 */
const CREATE_SQL = `CREATE TABLE IF NOT EXISTS an_vault_app_tokens (
  vault_url TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  vault_app_id TEXT NOT NULL,
  app_id TEXT NOT NULL,
  public_key TEXT,
  -- guard:allow-plaintext-secret-column — usable only in requests signed with the app key, which is never in the database
  access_token TEXT,
  access_token_expires_at BIGINT,
  -- guard:allow-plaintext-secret-column — refresh is signed with the app key too, which is never in the database
  refresh_token TEXT,
  refresh_token_expires_at BIGINT,
  locked_reason TEXT,
  lease_owner TEXT,
  lease_until BIGINT,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (vault_url, workspace_id, vault_app_id)
)`;

export const anVaultAppTokensStore = defineStore({
  id: "an_vault_app_tokens",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        await ensureTableExists("an_vault_app_tokens", CREATE_SQL);
      },
    },
  ],
});

/** The AN Vault app a row belongs to, and the framework app that holds it. */
export interface VaultIdentity {
  vaultUrl: string;
  workspaceId: string;
  vaultAppId: string;
  /** The framework app id: a branch container drops its other vault apps' rows by it. */
  appId: string;
}

export interface StoredCredential {
  /** The app key's public half: the tokens only work with that key. */
  publicKey: string;
  tokens: AppTokens | null;
  /** Set when nothing may be tried with this key again until an operator acts. */
  lockedReason: string | null;
}

const COLUMNS = `public_key, access_token, access_token_expires_at, refresh_token,
  refresh_token_expires_at, locked_reason`;
const MATCH = `vault_url = ? AND workspace_id = ? AND vault_app_id = ?`;
const matchArgs = (id: VaultIdentity) => [
  id.vaultUrl,
  id.workspaceId,
  id.vaultAppId,
];

/** The stored credential, or null when there is none (or only a lease). */
export async function readCredential(
  id: VaultIdentity,
): Promise<StoredCredential | null> {
  // raw-sql-ok: COLUMNS and MATCH are constants, never input
  const { rows } = await getDbExec().execute({
    sql: `SELECT ${COLUMNS} FROM an_vault_app_tokens WHERE ${MATCH}`,
    args: matchArgs(id),
  });
  return rows.length ? parseCredential(rows[0]) : null;
}

/**
 * Takes the app's lease when it is free or expired, creating the row if
 * needed. Returns the stored credential (null when there is none), or
 * `"held"` when someone else holds the lease.
 */
export async function claimLease(
  id: VaultIdentity,
  owner: string,
  now: number,
  until: number,
): Promise<{ credential: StoredCredential | null } | "held"> {
  // raw-sql-ok: COLUMNS is a constant column list, never input
  const { rows } = await getDbExec().execute({
    sql: `INSERT INTO an_vault_app_tokens
            (vault_url, workspace_id, vault_app_id, app_id, lease_owner, lease_until, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (vault_url, workspace_id, vault_app_id) DO UPDATE
            SET lease_owner = excluded.lease_owner, lease_until = excluded.lease_until
            WHERE an_vault_app_tokens.lease_owner IS NULL
               OR an_vault_app_tokens.lease_until IS NULL
               OR an_vault_app_tokens.lease_until <= ?
          RETURNING ${COLUMNS}`,
    args: [...matchArgs(id), id.appId, owner, until, now, now],
  });
  return rows.length ? { credential: parseCredential(rows[0]) } : "held";
}

/** Extends a held lease; false when it was lost to another instance. */
export async function renewLease(
  id: VaultIdentity,
  owner: string,
  until: number,
): Promise<boolean> {
  // raw-sql-ok: MATCH is a constant condition, never input
  const { rowsAffected } = await getDbExec().execute({
    sql: `UPDATE an_vault_app_tokens SET lease_until = ? WHERE ${MATCH} AND lease_owner = ?`,
    args: [until, ...matchArgs(id), owner],
  });
  return rowsAffected === 1;
}

/** Replaces the stored credential while holding the lease; false when the lease was lost. */
export async function writeCredential(
  id: VaultIdentity,
  owner: string,
  credential: StoredCredential,
  now: number,
): Promise<boolean> {
  const { tokens } = credential;
  // raw-sql-ok: MATCH is a constant condition, never input
  const { rowsAffected } = await getDbExec().execute({
    sql: `UPDATE an_vault_app_tokens SET
            public_key = ?, access_token = ?, access_token_expires_at = ?,
            refresh_token = ?, refresh_token_expires_at = ?,
            locked_reason = ?, updated_at = ?
          WHERE ${MATCH} AND lease_owner = ?`,
    args: [
      credential.publicKey,
      tokens?.accessToken ?? null,
      tokens ? Date.parse(tokens.accessTokenExpiresAt) : null,
      tokens?.refreshToken ?? null,
      tokens ? Date.parse(tokens.refreshTokenExpiresAt) : null,
      credential.lockedReason,
      now,
      ...matchArgs(id),
      owner,
    ],
  });
  return rowsAffected === 1;
}

export async function releaseLease(
  id: VaultIdentity,
  owner: string,
): Promise<void> {
  // raw-sql-ok: MATCH is a constant condition, never input
  await getDbExec().execute({
    sql: `UPDATE an_vault_app_tokens SET lease_owner = NULL, lease_until = NULL
          WHERE ${MATCH} AND lease_owner = ?`,
    args: [...matchArgs(id), owner],
  });
}

/**
 * Deletes this framework app's rows for any other vault app, such as the
 * parent branch's in a forked database, and returns their vault app ids.
 */
export async function dropOtherVaultApps(id: VaultIdentity): Promise<string[]> {
  // raw-sql-ok: MATCH is a constant condition, never input
  const { rows } = await getDbExec().execute({
    sql: `DELETE FROM an_vault_app_tokens WHERE app_id = ? AND NOT (${MATCH})
          RETURNING vault_app_id`,
    args: [id.appId, ...matchArgs(id)],
  });
  return rows.map((row) => requiredString(row, "vault_app_id"));
}

function parseCredential(
  row: Record<string, unknown>,
): StoredCredential | null {
  const publicKey = nullableString(row, "public_key");
  if (publicKey === null) return null;
  const accessToken = nullableString(row, "access_token");
  return {
    publicKey,
    tokens:
      accessToken === null
        ? null
        : {
            accessToken,
            accessTokenExpiresAt: isoOf(row, "access_token_expires_at"),
            refreshToken: requiredString(row, "refresh_token"),
            refreshTokenExpiresAt: isoOf(row, "refresh_token_expires_at"),
          },
    lockedReason: nullableString(row, "locked_reason"),
  };
}

function nullableString(row: Record<string, unknown>, column: string) {
  const value = row[column];
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") throw unreadable(column);
  return value;
}

function requiredString(row: Record<string, unknown>, column: string): string {
  const value = nullableString(row, column);
  if (!value) throw unreadable(column);
  return value;
}

/** BIGINT columns come back as numbers or numeric strings, depending on the driver. */
function isoOf(row: Record<string, unknown>, column: string): string {
  const value = row[column];
  const number = typeof value === "string" ? Number(value) : value;
  if (typeof number !== "number" || !Number.isFinite(number)) {
    throw unreadable(column);
  }
  return new Date(number).toISOString();
}

function unreadable(column: string): Error {
  return new Error(`an_vault_app_tokens.${column} is unreadable.`);
}
