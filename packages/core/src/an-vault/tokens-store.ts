import { getDbExec } from "../db/client.js";
import { ensureTableExists } from "../db/ddl-guard.js";
import { defineStore } from "../db/store-registry.js";
import type { AppTokens } from "./client.js";

/**
 * One row per app (its framework id): which AN Vault app the tokens belong
 * to, the tokens, and a lease that serializes enrollment and refresh across
 * instances. The app key is never stored here: tokens are useless without it.
 */
const CREATE_SQL = `CREATE TABLE IF NOT EXISTS an_vault_app_tokens (
  app_id TEXT PRIMARY KEY,
  vault_url TEXT,
  workspace_id TEXT,
  vault_app_id TEXT,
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
  updated_at BIGINT NOT NULL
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

/** The AN Vault app a row's tokens were issued to. */
export interface VaultIdentity {
  vaultUrl: string;
  workspaceId: string;
  vaultAppId: string;
}

export interface StoredCredential extends VaultIdentity {
  /** The app key's public half: the tokens only work with that key. */
  publicKey: string;
  tokens: AppTokens | null;
  /** Set when the vault reported reuse: nothing is tried with this key again. */
  lockedReason: string | null;
}

/** `credential` is null for a row that only holds a lease. */
export interface TokensRow {
  credential: StoredCredential | null;
  leaseOwner: string | null;
  leaseUntil: number | null;
}

const COLUMNS = `vault_url, workspace_id, vault_app_id, public_key, access_token,
  access_token_expires_at, refresh_token, refresh_token_expires_at, locked_reason,
  lease_owner, lease_until`;

export async function readTokensRow(appId: string): Promise<TokensRow | null> {
  // raw-sql-ok: COLUMNS is a constant column list, never input
  const { rows } = await getDbExec().execute({
    sql: `SELECT ${COLUMNS} FROM an_vault_app_tokens WHERE app_id = ?`,
    args: [appId],
  });
  return rows.length ? parseRow(rows[0]) : null;
}

/**
 * Takes the app's lease when it is free or expired, creating the row if
 * needed, and returns the row as it stands. Null when someone else holds it.
 */
export async function claimLease(
  appId: string,
  owner: string,
  now: number,
  until: number,
): Promise<TokensRow | null> {
  // raw-sql-ok: COLUMNS is a constant column list, never input
  const { rows } = await getDbExec().execute({
    sql: `INSERT INTO an_vault_app_tokens (app_id, lease_owner, lease_until, updated_at)
          VALUES (?, ?, ?, ?)
          ON CONFLICT (app_id) DO UPDATE
            SET lease_owner = excluded.lease_owner, lease_until = excluded.lease_until
            WHERE an_vault_app_tokens.lease_owner IS NULL
               OR an_vault_app_tokens.lease_until IS NULL
               OR an_vault_app_tokens.lease_until <= ?
          RETURNING ${COLUMNS}`,
    args: [appId, owner, until, now, now],
  });
  return rows.length ? parseRow(rows[0]) : null;
}

/** Extends a held lease; false when it was lost to another instance. */
export async function renewLease(
  appId: string,
  owner: string,
  until: number,
): Promise<boolean> {
  const { rowsAffected } = await getDbExec().execute({
    sql: `UPDATE an_vault_app_tokens SET lease_until = ? WHERE app_id = ? AND lease_owner = ?`,
    args: [until, appId, owner],
  });
  return rowsAffected === 1;
}

/** Replaces the stored credential while holding the lease; false when the lease was lost. */
export async function writeCredential(
  appId: string,
  owner: string,
  credential: StoredCredential | null,
  now: number,
): Promise<boolean> {
  const tokens = credential?.tokens ?? null;
  const { rowsAffected } = await getDbExec().execute({
    sql: `UPDATE an_vault_app_tokens SET
            vault_url = ?, workspace_id = ?, vault_app_id = ?, public_key = ?,
            access_token = ?, access_token_expires_at = ?,
            refresh_token = ?, refresh_token_expires_at = ?,
            locked_reason = ?, updated_at = ?
          WHERE app_id = ? AND lease_owner = ?`,
    args: [
      credential?.vaultUrl ?? null,
      credential?.workspaceId ?? null,
      credential?.vaultAppId ?? null,
      credential?.publicKey ?? null,
      tokens?.accessToken ?? null,
      tokens ? Date.parse(tokens.accessTokenExpiresAt) : null,
      tokens?.refreshToken ?? null,
      tokens ? Date.parse(tokens.refreshTokenExpiresAt) : null,
      credential?.lockedReason ?? null,
      now,
      appId,
      owner,
    ],
  });
  return rowsAffected === 1;
}

export async function releaseLease(
  appId: string,
  owner: string,
): Promise<void> {
  await getDbExec().execute({
    sql: `UPDATE an_vault_app_tokens SET lease_owner = NULL, lease_until = NULL
          WHERE app_id = ? AND lease_owner = ?`,
    args: [appId, owner],
  });
}

function parseRow(row: Record<string, unknown>): TokensRow {
  const leaseOwner = nullableString(row, "lease_owner");
  const leaseUntil = nullableNumber(row, "lease_until");
  const vaultUrl = nullableString(row, "vault_url");
  if (vaultUrl === null) return { credential: null, leaseOwner, leaseUntil };
  const accessToken = nullableString(row, "access_token");
  const tokens: AppTokens | null =
    accessToken === null
      ? null
      : {
          accessToken,
          accessTokenExpiresAt: isoOf(row, "access_token_expires_at"),
          refreshToken: requiredString(row, "refresh_token"),
          refreshTokenExpiresAt: isoOf(row, "refresh_token_expires_at"),
        };
  return {
    credential: {
      vaultUrl,
      workspaceId: requiredString(row, "workspace_id"),
      vaultAppId: requiredString(row, "vault_app_id"),
      publicKey: requiredString(row, "public_key"),
      tokens,
      lockedReason: nullableString(row, "locked_reason"),
    },
    leaseOwner,
    leaseUntil,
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
function nullableNumber(row: Record<string, unknown>, column: string) {
  const value = row[column];
  if (value === null || value === undefined) return null;
  const number = typeof value === "string" ? Number(value) : value;
  if (typeof number !== "number" || !Number.isFinite(number)) {
    throw unreadable(column);
  }
  return number;
}

function isoOf(row: Record<string, unknown>, column: string): string {
  const value = nullableNumber(row, column);
  if (value === null) throw unreadable(column);
  return new Date(value).toISOString();
}

function unreadable(column: string): Error {
  return new Error(`an_vault_app_tokens.${column} is unreadable.`);
}
