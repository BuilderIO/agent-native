/**
 * SQL-backed storage for standard remote MCP OAuth.
 *
 * Additive framework tables only. We store OAuth client registrations,
 * short-lived authorization codes, and hashed refresh tokens. Access tokens
 * are signed JWTs and are never persisted.
 */

import { randomBytes, randomUUID, createHash } from "node:crypto";

import { getDbExec, isConnectionError, type DbExec } from "../db/client.js";
import { ensureColumnExists, ensureTableExists } from "../db/ddl-guard.js";
import { defineStore } from "../db/store-registry.js";
import { applicationTypeForRedirectUris } from "./oauth-client-metadata.js";

export const MCP_OAUTH_CODE_TTL_MS = 10 * 60_000;

function parseDurationSeconds(raw: string): number | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d+(?:\.\d+)?)\s*([smhd])$/i);
  if (!match) return null;
  const value = parseFloat(match[1]);
  if (!Number.isFinite(value) || value <= 0) return null;
  switch (match[2].toLowerCase()) {
    case "s":
      return value;
    case "m":
      return value * 60;
    case "h":
      return value * 3600;
    case "d":
      return value * 86400;
  }
  return null;
}

const DEFAULT_ACCESS_TOKEN_TTL = "365d";
const DEFAULT_ACCESS_TOKEN_TTL_SECONDS = 365 * 86400;

function resolveAccessTokenTtl(): { str: string; seconds: number } {
  const env = process.env.MCP_OAUTH_ACCESS_TOKEN_TTL?.trim();
  if (env) {
    const secs = parseDurationSeconds(env);
    if (secs !== null) return { str: env, seconds: secs };
    console.warn(
      `[mcp-oauth] Invalid MCP_OAUTH_ACCESS_TOKEN_TTL="${env}", using default "${DEFAULT_ACCESS_TOKEN_TTL}"`,
    );
  }
  return {
    str: DEFAULT_ACCESS_TOKEN_TTL,
    seconds: DEFAULT_ACCESS_TOKEN_TTL_SECONDS,
  };
}

const _accessTokenTtl = resolveAccessTokenTtl();

export const MCP_OAUTH_ACCESS_TOKEN_TTL: string = _accessTokenTtl.str;

export const MCP_OAUTH_ACCESS_TOKEN_TTL_SECONDS: number =
  _accessTokenTtl.seconds;

export const MCP_OAUTH_REGISTER_MAX = 60;
export const MCP_OAUTH_REGISTER_WINDOW_MS = 60_000;

export const mcpOauthStore = defineStore({
  id: "mcp_oauth",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        const createClientsSql = `
        CREATE TABLE IF NOT EXISTS mcp_oauth_clients (
          client_id TEXT PRIMARY KEY,
          client_name TEXT,
          redirect_uris TEXT NOT NULL,
          grant_types TEXT,
          response_types TEXT,
          token_endpoint_auth_method TEXT,
          application_type TEXT,
          created_at BIGINT
        )
      `;
        const createCodesSql = `
        CREATE TABLE IF NOT EXISTS mcp_oauth_codes (
          code TEXT PRIMARY KEY,
          client_id TEXT NOT NULL,
          redirect_uri TEXT NOT NULL,
          code_challenge TEXT NOT NULL,
          code_challenge_method TEXT NOT NULL,
          owner_email TEXT NOT NULL,
          issued_for_email TEXT,
          org_id TEXT,
          org_domain TEXT,
          scope TEXT NOT NULL,
          resource TEXT NOT NULL,
          created_at BIGINT,
          expires_at BIGINT,
          consumed_at BIGINT
        )
      `;
        const createRefreshTokensSql = `
        CREATE TABLE IF NOT EXISTS mcp_oauth_refresh_tokens (
          id TEXT PRIMARY KEY,
          token_hash TEXT UNIQUE NOT NULL,
          client_id TEXT NOT NULL,
          owner_email TEXT NOT NULL,
          issued_for_email TEXT,
          org_id TEXT,
          org_domain TEXT,
          scope TEXT NOT NULL,
          resource TEXT NOT NULL,
          created_at BIGINT,
          expires_at BIGINT,
          last_used_at BIGINT,
          revoked_at BIGINT,
          replaced_by_hash TEXT
        )
      `;

        await ensureTableExists("mcp_oauth_clients", createClientsSql);
        await ensureColumnExists(
          "mcp_oauth_clients",
          "application_type",
          `ALTER TABLE mcp_oauth_clients ADD COLUMN IF NOT EXISTS application_type TEXT`,
        );
        await ensureTableExists("mcp_oauth_codes", createCodesSql);
        await ensureColumnExists(
          "mcp_oauth_codes",
          "client_name",
          `ALTER TABLE mcp_oauth_codes ADD COLUMN IF NOT EXISTS client_name TEXT`,
        );
        // Legacy owners may already have been transferred; leave their bindings unset.
        await ensureColumnExists(
          "mcp_oauth_codes",
          "issued_for_email",
          `ALTER TABLE mcp_oauth_codes ADD COLUMN IF NOT EXISTS issued_for_email TEXT`,
        );
        await ensureTableExists(
          "mcp_oauth_refresh_tokens",
          createRefreshTokensSql,
        );
        await ensureColumnExists(
          "mcp_oauth_refresh_tokens",
          "issued_for_email",
          `ALTER TABLE mcp_oauth_refresh_tokens ADD COLUMN IF NOT EXISTS issued_for_email TEXT`,
        );
      },
    },
    {
      name: "client-activity-lookup-index",
      sql: `CREATE INDEX IF NOT EXISTS mcp_oauth_refresh_activity_idx ON mcp_oauth_refresh_tokens (client_id, LOWER(owner_email), LOWER(issued_for_email), org_id, resource) WHERE revoked_at IS NULL`,
    },
  ],
});

export function ensureTable(): Promise<void> {
  return mcpOauthStore.ready();
}

export const ensureOAuthTables = ensureTable;

export interface OAuthClientRow {
  clientId: string;
  clientName: string | null;
  redirectUris: string[];
  grantTypes: string[];
  responseTypes: string[];
  tokenEndpointAuthMethod: string;
  applicationType: "native" | "web";
  createdAt: number | null;
}

export interface OAuthCodeRow {
  clientName: string | null;
  code: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  ownerEmail: string;
  issuedForEmail: string | null;
  orgId: string | null;
  orgDomain: string | null;
  scope: string;
  resource: string;
  createdAt: number | null;
  expiresAt: number | null;
  consumedAt: number | null;
}

export interface OAuthRefreshTokenRow {
  id: string;
  tokenHash: string;
  clientId: string;
  ownerEmail: string;
  issuedForEmail: string | null;
  orgId: string | null;
  orgDomain: string | null;
  scope: string;
  resource: string;
  grantCreatedAtMs: number | null;
  expiresAt: number | null;
  lastUsedAt: number | null;
  revokedAt: number | null;
  replacedByHash: string | null;
}

export function generateOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashOAuthToken(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

function parseJsonStringArray(
  value: unknown,
  fallback: string[] = [],
): string[] {
  if (typeof value !== "string") return fallback;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : fallback;
  } catch {
    return fallback;
  }
}

function numOrNull(v: unknown): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function refreshTokenExpiryFromRow(row: any): number | null {
  const value = Object.prototype.hasOwnProperty.call(row, "expires_at")
    ? row.expires_at
    : row.expiresAt;
  if (value === null) return null;
  const expiresAt = numOrNull(value);
  if (expiresAt === null) {
    throw new Error("OAuth refresh-token expiry is missing or invalid");
  }
  return expiresAt;
}

function isRefreshTokenExpired(
  row: OAuthRefreshTokenRow,
  now = Date.now(),
): boolean {
  return row.expiresAt !== null && row.expiresAt < now;
}

function mapClientRow(row: any): OAuthClientRow {
  const redirectUris = parseJsonStringArray(
    row.redirect_uris ?? row.redirectUris,
  );
  const storedApplicationType = row.application_type ?? row.applicationType;
  return {
    clientId: row.client_id ?? row.clientId,
    clientName: row.client_name ?? row.clientName ?? null,
    redirectUris,
    grantTypes: parseJsonStringArray(row.grant_types ?? row.grantTypes, [
      "authorization_code",
      "refresh_token",
    ]),
    responseTypes: parseJsonStringArray(
      row.response_types ?? row.responseTypes,
      ["code"],
    ),
    tokenEndpointAuthMethod:
      row.token_endpoint_auth_method ?? row.tokenEndpointAuthMethod ?? "none",
    applicationType:
      storedApplicationType === "native" || storedApplicationType === "web"
        ? storedApplicationType
        : applicationTypeForRedirectUris(redirectUris),
    createdAt: numOrNull(row.created_at ?? row.createdAt),
  };
}

function mapCodeRow(row: any): OAuthCodeRow {
  return {
    clientName: row.client_name ?? row.clientName ?? null,
    code: row.code,
    clientId: row.client_id ?? row.clientId,
    redirectUri: row.redirect_uri ?? row.redirectUri,
    codeChallenge: row.code_challenge ?? row.codeChallenge,
    codeChallengeMethod: row.code_challenge_method ?? row.codeChallengeMethod,
    ownerEmail: row.owner_email ?? row.ownerEmail,
    issuedForEmail: row.issued_for_email ?? row.issuedForEmail ?? null,
    orgId: row.org_id ?? row.orgId ?? null,
    orgDomain: row.org_domain ?? row.orgDomain ?? null,
    scope: row.scope,
    resource: row.resource,
    createdAt: numOrNull(row.created_at ?? row.createdAt),
    expiresAt: numOrNull(row.expires_at ?? row.expiresAt),
    consumedAt: numOrNull(row.consumed_at ?? row.consumedAt),
  };
}

function mapRefreshRow(row: any): OAuthRefreshTokenRow {
  return {
    id: row.id,
    tokenHash: row.token_hash ?? row.tokenHash,
    clientId: row.client_id ?? row.clientId,
    ownerEmail: row.owner_email ?? row.ownerEmail,
    issuedForEmail: row.issued_for_email ?? row.issuedForEmail ?? null,
    orgId: row.org_id ?? row.orgId ?? null,
    orgDomain: row.org_domain ?? row.orgDomain ?? null,
    scope: row.scope,
    resource: row.resource,
    grantCreatedAtMs: numOrNull(row.created_at ?? row.createdAt),
    expiresAt: refreshTokenExpiryFromRow(row),
    lastUsedAt: numOrNull(row.last_used_at ?? row.lastUsedAt),
    revokedAt: numOrNull(row.revoked_at ?? row.revokedAt),
    replacedByHash: row.replaced_by_hash ?? row.replacedByHash ?? null,
  };
}

function hasIssuanceOwner(row: {
  ownerEmail: string;
  issuedForEmail: string | null;
}): boolean {
  return (
    typeof row.issuedForEmail === "string" &&
    row.issuedForEmail.trim().length > 0 &&
    row.issuedForEmail === row.ownerEmail
  );
}

export async function registerOAuthClient(params: {
  clientName?: string | null;
  redirectUris: string[];
  grantTypes?: string[];
  responseTypes?: string[];
  tokenEndpointAuthMethod?: string;
  applicationType?: "native" | "web";
}): Promise<OAuthClientRow> {
  await ensureTable();
  const client = getDbExec();
  const now = Date.now();
  try {
    const { rows } = await client.execute({
      sql: `SELECT COUNT(*) AS n FROM mcp_oauth_clients WHERE created_at > ?`,
      args: [now - MCP_OAUTH_REGISTER_WINDOW_MS],
    });
    const n = Number(rows[0]?.n ?? rows[0]?.["COUNT(*)"] ?? 0);
    if (Number.isFinite(n) && n >= MCP_OAUTH_REGISTER_MAX) {
      throw new Error("RATE_LIMITED");
    }
  } catch (err: any) {
    if (err?.message === "RATE_LIMITED") throw err;
    // Registration stays possible through transient count-read failures; the
    // exact redirect URI allowlist remains the primary safety gate.
  }
  const clientId = `agent-native-oauth-client-${randomUUID()}`;
  const grantTypes = params.grantTypes?.length
    ? params.grantTypes
    : ["authorization_code", "refresh_token"];
  const responseTypes = params.responseTypes?.length
    ? params.responseTypes
    : ["code"];
  const tokenEndpointAuthMethod = params.tokenEndpointAuthMethod || "none";
  const applicationType = params.applicationType ?? "web";
  await client.execute({
    sql: `INSERT INTO mcp_oauth_clients (client_id, client_name, redirect_uris, grant_types, response_types, token_endpoint_auth_method, application_type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      clientId,
      params.clientName ?? null,
      JSON.stringify(params.redirectUris),
      JSON.stringify(grantTypes),
      JSON.stringify(responseTypes),
      tokenEndpointAuthMethod,
      applicationType,
      now,
    ],
  });
  return {
    clientId,
    clientName: params.clientName ?? null,
    redirectUris: params.redirectUris,
    grantTypes,
    responseTypes,
    tokenEndpointAuthMethod,
    applicationType,
    createdAt: now,
  };
}

export async function getOAuthClient(
  clientId: string,
): Promise<OAuthClientRow | null> {
  try {
    await ensureTable();
    const client = getDbExec();
    const { rows } = await client.execute({
      sql: `SELECT * FROM mcp_oauth_clients WHERE client_id = ?`,
      args: [clientId],
    });
    return rows.length ? mapClientRow(rows[0]) : null;
  } catch (err) {
    if (isConnectionError(err)) return null;
    throw err;
  }
}

/**
 * A user's connection to an OAuth client, as an approval page names it. The
 * client chose its own registered name, so two clients can share one; when
 * this user first authorized it is what tells them apart.
 */
export interface OAuthClientConnection {
  clientName: string | null;
  connectedAt: number | null;
}

export async function getOAuthClientConnection(
  clientId: string,
  ownerEmail: string,
): Promise<OAuthClientConnection> {
  await ensureTable();
  const { rows } = await getDbExec().execute({
    sql: `SELECT
        (SELECT client_name FROM mcp_oauth_clients WHERE client_id = ?) AS client_name,
        (SELECT MIN(created_at) FROM mcp_oauth_refresh_tokens
          WHERE client_id = ? AND LOWER(owner_email) = ?) AS connected_at`,
    args: [clientId, clientId, ownerEmail.trim().toLowerCase()],
  });
  const row = (rows as Record<string, unknown>[])[0] ?? {};
  const clientName =
    typeof row.client_name === "string" && row.client_name.trim()
      ? row.client_name.trim()
      : null;
  return {
    clientName,
    connectedAt:
      row.connected_at === null || row.connected_at === undefined
        ? null
        : Number(row.connected_at),
  };
}

export async function createOAuthCode(
  params: {
    clientId: string;
    clientName?: string | null;
    redirectUri: string;
    codeChallenge: string;
    codeChallengeMethod: string;
    ownerEmail: string;
    orgId?: string | null;
    orgDomain?: string | null;
    scope: string;
    resource: string;
  },
  db?: DbExec,
): Promise<OAuthCodeRow> {
  if (!db) await ensureTable();
  const client = db ?? getDbExec();
  const code = generateOpaqueToken();
  const now = Date.now();
  const expiresAt = now + MCP_OAUTH_CODE_TTL_MS;
  const result = await client.execute({
    sql: `INSERT INTO mcp_oauth_codes (code, client_id, redirect_uri, code_challenge, code_challenge_method, owner_email, issued_for_email, org_id, org_domain, scope, resource, created_at, expires_at, consumed_at, client_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      code,
      params.clientId,
      params.redirectUri,
      params.codeChallenge,
      params.codeChallengeMethod,
      params.ownerEmail,
      params.ownerEmail,
      params.orgId ?? null,
      params.orgDomain ?? null,
      params.scope,
      params.resource,
      now,
      expiresAt,
      null,
      params.clientName ?? null,
    ],
  });
  if (result.rowsAffected !== 1) {
    throw new Error(
      "Authorization-code creation returned an invalid row count",
    );
  }
  return {
    code,
    clientName: params.clientName ?? null,
    clientId: params.clientId,
    redirectUri: params.redirectUri,
    codeChallenge: params.codeChallenge,
    codeChallengeMethod: params.codeChallengeMethod,
    ownerEmail: params.ownerEmail,
    issuedForEmail: params.ownerEmail,
    orgId: params.orgId ?? null,
    orgDomain: params.orgDomain ?? null,
    scope: params.scope,
    resource: params.resource,
    createdAt: now,
    expiresAt,
    consumedAt: null,
  };
}

export async function getOAuthCode(code: string): Promise<OAuthCodeRow | null> {
  await ensureTable();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT * FROM mcp_oauth_codes WHERE code = ?`,
    args: [code],
  });
  if (rows.length === 0) return null;
  const row = mapCodeRow(rows[0]);
  if (
    !hasIssuanceOwner(row) ||
    row.consumedAt != null ||
    (row.expiresAt ?? 0) < Date.now()
  ) {
    return null;
  }
  return row;
}

export async function consumeOAuthCode(
  code: string,
  expectedOwnerEmail?: string,
  db?: DbExec,
): Promise<OAuthCodeRow | null> {
  if (!db) await ensureTable();
  const client = db ?? getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT * FROM mcp_oauth_codes WHERE code = ?`,
    args: [code],
  });
  if (rows.length === 0) return null;
  const row = mapCodeRow(rows[0]);
  const now = Date.now();
  if (
    !hasIssuanceOwner(row) ||
    (expectedOwnerEmail !== undefined &&
      row.ownerEmail !== expectedOwnerEmail) ||
    row.consumedAt != null ||
    (row.expiresAt ?? 0) < now
  ) {
    return null;
  }
  const result = await client.execute({
    sql: `UPDATE mcp_oauth_codes SET consumed_at = ? WHERE code = ? AND consumed_at IS NULL AND expires_at >= ? AND owner_email = ? AND issued_for_email = ?`,
    args: [now, code, now, row.ownerEmail, row.issuedForEmail],
  });
  if (result.rowsAffected === 0) return null;
  if (result.rowsAffected === 1) return row;
  throw new Error(
    "Authorization-code consumption returned an invalid row count",
  );
}

export async function createOAuthRefreshToken(
  params: {
    refreshToken: string;
    clientId: string;
    ownerEmail: string;
    orgId?: string | null;
    orgDomain?: string | null;
    scope: string;
    resource: string;
    grantCreatedAtMs: number | null;
  },
  db?: DbExec,
): Promise<OAuthRefreshTokenRow> {
  if (!db) await ensureTable();
  const client = db ?? getDbExec();
  const row: OAuthRefreshTokenRow = {
    id: randomUUID(),
    tokenHash: hashOAuthToken(params.refreshToken),
    clientId: params.clientId,
    ownerEmail: params.ownerEmail,
    issuedForEmail: params.ownerEmail,
    orgId: params.orgId ?? null,
    orgDomain: params.orgDomain ?? null,
    scope: params.scope,
    resource: params.resource,
    // This is the authorization grant's immutable timestamp, not row-creation time.
    grantCreatedAtMs: params.grantCreatedAtMs,
    expiresAt: null,
    lastUsedAt: null,
    revokedAt: null,
    replacedByHash: null,
  };
  const result = await client.execute({
    sql: `INSERT INTO mcp_oauth_refresh_tokens (id, token_hash, client_id, owner_email, issued_for_email, org_id, org_domain, scope, resource, created_at, expires_at, last_used_at, revoked_at, replaced_by_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      row.id,
      row.tokenHash,
      row.clientId,
      row.ownerEmail,
      row.issuedForEmail,
      row.orgId,
      row.orgDomain,
      row.scope,
      row.resource,
      row.grantCreatedAtMs,
      row.expiresAt,
      row.lastUsedAt,
      row.revokedAt,
      row.replacedByHash,
    ],
  });
  if (result.rowsAffected !== 1) {
    throw new Error("Refresh-token creation returned an invalid row count");
  }
  return row;
}

export async function rotateOAuthRefreshToken(
  params: {
    oldRefreshToken: string;
    newRefreshToken: string;
  },
  db?: DbExec,
): Promise<OAuthRefreshTokenRow | null> {
  if (!db) await ensureTable();
  const client = db ?? getDbExec();
  const oldHash = hashOAuthToken(params.oldRefreshToken);
  const newHash = hashOAuthToken(params.newRefreshToken);
  const { rows } = await client.execute({
    sql: `SELECT * FROM mcp_oauth_refresh_tokens WHERE token_hash = ?`,
    args: [oldHash],
  });
  if (rows.length === 0) return null;
  const old = mapRefreshRow(rows[0]);
  const now = Date.now();
  if (
    !hasIssuanceOwner(old) ||
    old.revokedAt != null ||
    isRefreshTokenExpired(old, now)
  )
    return null;

  const update = await client.execute({
    sql: `UPDATE mcp_oauth_refresh_tokens SET revoked_at = ?, last_used_at = ?, replaced_by_hash = ? WHERE token_hash = ? AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at >= ?) AND owner_email = ? AND issued_for_email = ?`,
    args: [now, now, newHash, oldHash, now, old.ownerEmail, old.issuedForEmail],
  });
  if (update.rowsAffected === 0) return null;
  if (update.rowsAffected !== 1) {
    throw new Error("Refresh-token rotation returned an invalid row count");
  }

  const next: OAuthRefreshTokenRow = {
    ...old,
    id: randomUUID(),
    tokenHash: newHash,
    expiresAt: null,
    lastUsedAt: null,
    revokedAt: null,
    replacedByHash: null,
  };
  const insert = await client.execute({
    sql: `INSERT INTO mcp_oauth_refresh_tokens (id, token_hash, client_id, owner_email, issued_for_email, org_id, org_domain, scope, resource, created_at, expires_at, last_used_at, revoked_at, replaced_by_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      next.id,
      next.tokenHash,
      next.clientId,
      next.ownerEmail,
      next.issuedForEmail,
      next.orgId,
      next.orgDomain,
      next.scope,
      next.resource,
      next.grantCreatedAtMs,
      next.expiresAt,
      next.lastUsedAt,
      next.revokedAt,
      next.replacedByHash,
    ],
  });
  if (insert.rowsAffected !== 1) {
    throw new Error("Refresh-token rotation returned an invalid row count");
  }
  return next;
}

export async function getOAuthRefreshToken(
  refreshToken: string,
): Promise<OAuthRefreshTokenRow | null> {
  await ensureTable();
  const client = getDbExec();
  const tokenHash = hashOAuthToken(refreshToken);
  const { rows } = await client.execute({
    sql: `SELECT * FROM mcp_oauth_refresh_tokens WHERE token_hash = ?`,
    args: [tokenHash],
  });
  if (rows.length === 0) return null;
  const row = mapRefreshRow(rows[0]);
  if (
    !hasIssuanceOwner(row) ||
    row.revokedAt != null ||
    isRefreshTokenExpired(row)
  ) {
    return null;
  }
  return row;
}

/**
 * Remove the expiry from an existing grant on successful use. Refresh grants
 * remain valid until they are revoked or their owner loses access.
 * The caller supplies the owner whose membership it verified.
 */
export async function touchOAuthRefreshToken(
  refreshToken: string,
  expectedOwnerEmail: string,
  db?: DbExec,
): Promise<"renewed" | "invalid"> {
  if (!db) await ensureTable();
  const client = db ?? getDbExec();
  const tokenHash = hashOAuthToken(refreshToken);
  const now = Date.now();
  const result = await client.execute({
    sql: `UPDATE mcp_oauth_refresh_tokens SET last_used_at = ?, expires_at = NULL WHERE token_hash = ? AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at >= ?) AND owner_email = ? AND issued_for_email = ? AND BTRIM(issued_for_email) <> ''`,
    args: [now, tokenHash, now, expectedOwnerEmail, expectedOwnerEmail],
  });
  if (result.rowsAffected === 0) return "invalid";
  if (result.rowsAffected === 1) return "renewed";
  throw new Error("Refresh-token renewal returned an invalid row count");
}

/**
 * Revoke one refresh token so it can never mint another access token.
 * Idempotent: an already-revoked token keeps its first timestamp.
 */
export async function revokeOAuthRefreshToken(
  refreshToken: string,
  expectedOwnerEmail?: string,
): Promise<void> {
  await ensureTable();
  const client = getDbExec();
  const result = await client.execute({
    sql: `UPDATE mcp_oauth_refresh_tokens SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL${
      expectedOwnerEmail !== undefined
        ? " AND owner_email = ? AND issued_for_email = ?"
        : ""
    }`,
    args: [
      Date.now(),
      hashOAuthToken(refreshToken),
      ...(expectedOwnerEmail !== undefined
        ? [expectedOwnerEmail, expectedOwnerEmail]
        : []),
    ],
  });
  if (result.rowsAffected !== 0 && result.rowsAffected !== 1)
    throw new Error("Refresh-token revocation returned an invalid row count");
}

/**
 * Whether the grant behind an access token still stands. An access token names
 * its client, subject, org, and resource but not its refresh-token row, so the
 * grant is the set of rows for that tuple: it stands while any is unrevoked.
 * `unknown` means no row matches (a token minted outside the refresh-token
 * flow), which admission does not treat as revoked.
 */
export async function getOAuthGrantStanding(params: {
  clientId: string;
  email: string;
  orgId: string | null;
  resource: string;
}): Promise<"active" | "revoked" | "unknown"> {
  await ensureTable();
  const client = getDbExec();
  const email = params.email.toLowerCase();
  const args = [params.clientId, email, email, params.orgId, params.resource];
  const active = await client.execute({
    sql: `SELECT 1 FROM mcp_oauth_refresh_tokens WHERE client_id = ? AND LOWER(owner_email) = ? AND LOWER(issued_for_email) = ? AND org_id IS NOT DISTINCT FROM ? AND resource = ? AND revoked_at IS NULL LIMIT 1`,
    args,
  });
  if (active.rows.length > 0) return "active";
  const any = await client.execute({
    sql: `SELECT 1 FROM mcp_oauth_refresh_tokens WHERE client_id = ? AND LOWER(owner_email) = ? AND LOWER(issued_for_email) = ? AND org_id IS NOT DISTINCT FROM ? AND resource = ? LIMIT 1`,
    args,
  });
  return any.rows.length > 0 ? "revoked" : "unknown";
}

export async function recordOAuthClientActivity(params: {
  clientId: string;
  email: string;
  orgId: string | null;
  resource: string;
}): Promise<void> {
  await ensureTable();
  const now = Date.now();
  await getDbExec().execute({
    sql: `UPDATE mcp_oauth_refresh_tokens SET last_used_at = ?
    WHERE client_id = ? AND LOWER(owner_email) = ? AND LOWER(issued_for_email) = ?
      AND org_id IS NOT DISTINCT FROM ? AND resource = ?
      AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)`,
    args: [
      now,
      params.clientId,
      params.email.toLowerCase(),
      params.email.toLowerCase(),
      params.orgId,
      params.resource,
      now,
    ],
  });
}
