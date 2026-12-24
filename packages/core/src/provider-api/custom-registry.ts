/**
 * Custom provider registry — runtime storage and resolution.
 *
 * Lets apps register arbitrary HTTP API providers at runtime without touching
 * the static PROVIDER_CONFIGS list. Provider rows live in the
 * `custom_api_providers` SQL table (created on first use). Credentials
 * referenced in the provider row continue to live in the existing secrets /
 * credentials store — this table stores only key NAMES, never values.
 *
 * Scoping mirrors the `app_secrets` table: each row is scoped to a user
 * (by email) or an organisation (by orgId).
 *
 * Supported auth kinds for custom providers:
 *   - bearer         → Authorization: Bearer <credential>
 *   - basic          → Authorization: Basic base64(user:pass)
 *   - api-key-header → custom header: <credential>
 *
 * google-service-account and oauth-bearer are intentionally unsupported for
 * custom providers because they require additional out-of-band setup that
 * cannot be expressed in the simple header/key model.
 */

import { getDbExec, type DbExec } from "../db/client.js";
import { ensureColumnExists, ensureTableExists } from "../db/ddl-guard.js";
import { defineStore } from "../db/store-registry.js";
import { widenIntColumnsToBigInt } from "../db/widen-columns.js";
import { isBlockedExtensionUrlWithDns } from "../extensions/url-safety.js";

export type CustomProviderScope = "user" | "org";

export type CustomProviderAuthKind =
  | { type: "bearer"; credentialKey: string }
  | { type: "basic"; usernameKey: string; passwordKey: string }
  | { type: "api-key-header"; credentialKey: string; headerName: string }
  | { type: "none" };

export interface CustomProviderConfig {
  id: string;
  scope: CustomProviderScope;
  scopeId: string;
  label: string;
  baseUrl: string;
  auth: CustomProviderAuthKind;
  docsUrls: string[];
  allowedHostSuffixes: string[];
  defaultHeaders: Record<string, string>;
  notes: string;
  createdAt: number;
  updatedAt: number;
  /**
   * Whether a person approved sending this provider's keys to its current
   * address. False once the address, the allowed hosts or the keys differ
   * from what was approved.
   */
  addressApproved?: boolean;
}

export interface UpsertCustomProviderArgs {
  scope: CustomProviderScope;
  scopeId: string;
  id: string;
  label: string;
  baseUrl: string;
  auth: CustomProviderAuthKind;
  docsUrls?: string[];
  allowedHostSuffixes?: string[];
  defaultHeaders?: Record<string, string>;
  notes?: string;
  orgRole: string | null;
}

const CREATE_SQL = `CREATE TABLE IF NOT EXISTS custom_api_providers (
  id TEXT NOT NULL,
  scope TEXT NOT NULL,
  scope_id TEXT NOT NULL,
  label TEXT NOT NULL,
  base_url TEXT NOT NULL,
  auth_json TEXT NOT NULL,
  docs_urls_json TEXT NOT NULL,
  allowed_host_suffixes_json TEXT NOT NULL,
  default_headers_json TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  PRIMARY KEY (scope, scope_id, id)
)`;

export const customApiProvidersStore = defineStore({
  id: "custom_api_providers",
  migrations: [
    {
      name: "baseline",
      run: async () => {
        await ensureTableExists("custom_api_providers", CREATE_SQL);
      },
    },
    {
      name: "widen-bigint",
      run: async () => {
        await widenIntColumnsToBigInt("custom_api_providers", [
          "created_at",
          "updated_at",
        ]);
      },
    },
    {
      name: "approved-address",
      run: async () => {
        await ensureColumnExists(
          "custom_api_providers",
          "approved_address",
          `ALTER TABLE custom_api_providers ADD COLUMN IF NOT EXISTS approved_address TEXT`,
        );
      },
    },
    {
      name: "approve-saved-addresses",
      kind: "data",
      run: async (exec) => {
        await approveSavedAddresses(exec);
      },
    },
  ],
});

export function ensureTable(): Promise<void> {
  return customApiProvidersStore.ready();
}

const PROVIDER_ID_RE = /^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]$|^[a-z0-9]$/;
const HEADER_NAME_RE = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

export async function validateCustomBaseUrl(rawUrl: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid base URL: ${rawUrl}`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(
      `Custom provider base URL must use https: or http: (got ${url.protocol})`,
    );
  }
  if (await isBlockedExtensionUrlWithDns(url.href)) {
    throw new Error(
      `Custom provider base URL resolves to a private/internal address — SSRF not allowed.`,
    );
  }
  return url;
}

function validateProviderId(id: string): void {
  if (!PROVIDER_ID_RE.test(id)) {
    throw new Error(
      `Custom provider id must be 1–64 lowercase letters, digits, or hyphens (got "${id}").`,
    );
  }
}

function validateAuth(auth: CustomProviderAuthKind): void {
  if (auth.type === "bearer") {
    if (!auth.credentialKey)
      throw new Error("bearer auth requires credentialKey");
  } else if (auth.type === "basic") {
    if (!auth.usernameKey || !auth.passwordKey)
      throw new Error("basic auth requires usernameKey and passwordKey");
  } else if (auth.type === "api-key-header") {
    if (!auth.credentialKey || !auth.headerName)
      throw new Error(
        "api-key-header auth requires credentialKey and headerName",
      );
    if (!HEADER_NAME_RE.test(auth.headerName)) {
      throw new Error(
        `Invalid header name for api-key-header auth: ${auth.headerName}`,
      );
    }
  }
}

/**
 * Public suffixes that must never be used as an allowed host suffix — a
 * suffix like "com" would attach the provider's credentials to requests for
 * any host under that TLD, creating a credential-exfiltration vector. Not an
 * exhaustive public-suffix list; combined with the structural checks below.
 */
const FORBIDDEN_HOST_SUFFIXES = new Set([
  "com",
  "net",
  "org",
  "io",
  "co",
  "dev",
  "app",
  "ai",
  "cloud",
  "info",
  "biz",
  "xyz",
  "me",
  "us",
  "uk",
  "eu",
  "co.uk",
  "org.uk",
  "ac.uk",
  "gov.uk",
  "com.au",
  "net.au",
  "org.au",
  "co.nz",
  "co.jp",
  "com.br",
  "com.cn",
  "co.in",
  "com.mx",
  "co.za",
  "github.io",
  "herokuapp.com",
  "vercel.app",
  "netlify.app",
  "pages.dev",
  "workers.dev",
  "azurewebsites.net",
  "cloudfront.net",
  "amazonaws.com",
  "ngrok.io",
  "ngrok.app",
]);

const HOST_SUFFIX_RE =
  /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

export function validateAllowedHostSuffixes(suffixes: string[]): string[] {
  const normalized: string[] = [];
  for (const raw of suffixes) {
    const suffix = String(raw).trim().toLowerCase().replace(/^\.+/, "");
    if (!suffix) continue;
    if (!HOST_SUFFIX_RE.test(suffix)) {
      throw new Error(
        `Invalid allowed host suffix "${raw}": must be a domain like "api.example.com" with at least two labels.`,
      );
    }
    if (FORBIDDEN_HOST_SUFFIXES.has(suffix)) {
      throw new Error(
        `Allowed host suffix "${raw}" is too broad: it would attach this provider's credentials to any host under a public suffix. Use the provider's own registrable domain (e.g. "example.com").`,
      );
    }
    normalized.push(suffix);
  }
  return normalized;
}

/** The credential key names an auth setting reads, each once. */
export function customProviderKeyNames(auth: CustomProviderAuthKind): string[] {
  if (auth.type === "none") return [];
  if (auth.type === "basic") {
    return [...new Set([auth.usernameKey, auth.passwordKey])];
  }
  return [auth.credentialKey];
}

/** Everything that decides which key goes to which address, as one string. */
function addressSignature(
  config: Pick<
    CustomProviderConfig,
    "baseUrl" | "auth" | "allowedHostSuffixes"
  >,
): string {
  return JSON.stringify([
    new URL(config.baseUrl).origin,
    [...config.allowedHostSuffixes].sort(),
    customProviderKeyNames(config.auth),
  ]);
}

/**
 * Providers saved before approvals were recorded keep working: each counts as
 * approved for exactly the address, hosts and keys it has now. The update
 * matches the values it read, so a row changed meanwhile stays unapproved.
 */
async function approveSavedAddresses(exec: DbExec): Promise<void> {
  const { rows } = await exec.execute(
    `SELECT id, scope, scope_id, label, base_url, auth_json, docs_urls_json, allowed_host_suffixes_json, default_headers_json, notes, created_at, updated_at, approved_address FROM custom_api_providers WHERE approved_address IS NULL`,
  );
  for (const row of rows) {
    let approvedAddress: string;
    try {
      approvedAddress = addressSignature(rowToConfig(row));
    } catch {
      // coercion-ok: a row that can't be read has no address to approve.
      continue;
    }
    await exec.execute({
      sql: `UPDATE custom_api_providers SET approved_address=? WHERE scope=? AND scope_id=? AND id=? AND approved_address IS NULL AND base_url=? AND auth_json=? AND allowed_host_suffixes_json=?`,
      args: [
        approvedAddress,
        row.scope,
        row.scope_id,
        row.id,
        row.base_url,
        row.auth_json,
        row.allowed_host_suffixes_json,
      ],
    });
  }
}

export class CustomProviderAuthError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "CustomProviderAuthError";
  }
}

/**
 * Defense-in-depth authorization guard for custom-provider mutations. Mirrors
 * `assertCanMutateScope` in `server/scoped-key-storage.ts`: user-scoped writes
 * need no role check (each user only ever mutates their own row), but
 * org-scoped writes require the caller to be an owner or admin of the target
 * org (`scopeId`) — otherwise a plain member could repoint an org-wide
 * provider's base URL or attach a different credential key name that other
 * members' agents then trust. `scopeId` is accepted (unused today) for
 * signature parity with `assertCanMutateScope` in case a future scope value
 * needs it (e.g. a solo-workspace carve-out).
 *
 * The only caller today is `provider-api-register.ts`, which resolves
 * `orgRole` itself and enforces this same check before calling in; this
 * function is the second, harder-to-bypass layer so a future caller can't
 * reintroduce the gap by forgetting to check.
 */
export function assertCanMutateCustomProviderScope(
  scope: CustomProviderScope,
  _scopeId: string,
  orgRole: string | null,
): void {
  if (scope === "user") return;
  if (orgRole === "owner" || orgRole === "admin") return;
  throw new CustomProviderAuthError(
    403,
    "Only organization owners and admins can register or modify org-scoped custom providers.",
  );
}

/**
 * Saves a provider and records its address as approved for its keys. Call it
 * only for a request a person made or approved, as `provider-api-register`
 * does.
 */
export async function upsertCustomProvider(
  args: UpsertCustomProviderArgs,
): Promise<string> {
  assertCanMutateCustomProviderScope(args.scope, args.scopeId, args.orgRole);
  await ensureTable();
  validateProviderId(args.id);
  validateAuth(args.auth);
  const url = await validateCustomBaseUrl(args.baseUrl);
  const baseUrl = url.href.replace(/\/+$/, "");
  const allowedHostSuffixes = validateAllowedHostSuffixes(
    args.allowedHostSuffixes ?? [],
  );

  const approvedAddress = addressSignature({
    baseUrl,
    auth: args.auth,
    allowedHostSuffixes,
  });

  const now = Date.now();
  const client = getDbExec();

  const { rows } = await client.execute({
    sql: `SELECT created_at FROM custom_api_providers WHERE scope = ? AND scope_id = ? AND id = ?`,
    args: [args.scope, args.scopeId, args.id],
  });

  if (rows.length > 0) {
    await client.execute({
      sql: `UPDATE custom_api_providers SET label=?, base_url=?, auth_json=?, docs_urls_json=?, allowed_host_suffixes_json=?, default_headers_json=?, notes=?, updated_at=?, approved_address=? WHERE scope=? AND scope_id=? AND id=?`,
      args: [
        args.label,
        baseUrl,
        JSON.stringify(args.auth),
        JSON.stringify(args.docsUrls ?? []),
        JSON.stringify(allowedHostSuffixes),
        JSON.stringify(args.defaultHeaders ?? {}),
        args.notes ?? "",
        now,
        approvedAddress,
        args.scope,
        args.scopeId,
        args.id,
      ],
    });
  } else {
    await client.execute({
      sql: `INSERT INTO custom_api_providers (id, scope, scope_id, label, base_url, auth_json, docs_urls_json, allowed_host_suffixes_json, default_headers_json, notes, created_at, updated_at, approved_address) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      args: [
        args.id,
        args.scope,
        args.scopeId,
        args.label,
        baseUrl,
        JSON.stringify(args.auth),
        JSON.stringify(args.docsUrls ?? []),
        JSON.stringify(allowedHostSuffixes),
        JSON.stringify(args.defaultHeaders ?? {}),
        args.notes ?? "",
        now,
        now,
        approvedAddress,
      ],
    });
  }

  return args.id;
}

export async function deleteCustomProvider(
  scope: CustomProviderScope,
  scopeId: string,
  id: string,
  orgRole: string | null,
): Promise<boolean> {
  assertCanMutateCustomProviderScope(scope, scopeId, orgRole);
  await ensureTable();
  const client = getDbExec();
  const { rowsAffected } = await client.execute({
    sql: `DELETE FROM custom_api_providers WHERE scope=? AND scope_id=? AND id=?`,
    args: [scope, scopeId, id],
  });
  return rowsAffected > 0;
}

export async function listCustomProviders(
  scope: CustomProviderScope,
  scopeId: string,
): Promise<CustomProviderConfig[]> {
  await ensureTable();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT id, scope, scope_id, label, base_url, auth_json, docs_urls_json, allowed_host_suffixes_json, default_headers_json, notes, created_at, updated_at, approved_address FROM custom_api_providers WHERE scope=? AND scope_id=? ORDER BY updated_at DESC`,
    args: [scope, scopeId],
  });
  return rows.map(rowToConfig);
}

export async function getCustomProvider(
  scope: CustomProviderScope,
  scopeId: string,
  id: string,
): Promise<CustomProviderConfig | null> {
  await ensureTable();
  const client = getDbExec();
  const { rows } = await client.execute({
    sql: `SELECT id, scope, scope_id, label, base_url, auth_json, docs_urls_json, allowed_host_suffixes_json, default_headers_json, notes, created_at, updated_at, approved_address FROM custom_api_providers WHERE scope=? AND scope_id=? AND id=? LIMIT 1`,
    args: [scope, scopeId, id],
  });
  if (rows.length === 0) return null;
  return rowToConfig(rows[0]);
}

function rowToConfig(row: Record<string, unknown>): CustomProviderConfig {
  const config: CustomProviderConfig = {
    id: row.id as string,
    scope: row.scope as CustomProviderScope,
    scopeId: row.scope_id as string,
    label: row.label as string,
    baseUrl: row.base_url as string,
    auth: JSON.parse(row.auth_json as string) as CustomProviderAuthKind,
    docsUrls: JSON.parse(row.docs_urls_json as string) as string[],
    allowedHostSuffixes: JSON.parse(
      row.allowed_host_suffixes_json as string,
    ) as string[],
    defaultHeaders: JSON.parse(row.default_headers_json as string) as Record<
      string,
      string
    >,
    notes: row.notes as string,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
  return {
    ...config,
    addressApproved: row.approved_address === addressSignature(config),
  };
}
