import { randomUUID } from "node:crypto";

import { jwtVerify } from "jose";

import { getAppConfig } from "../app-config/index.js";
import { AGENT_AUDIT_LOG_CREATE_SQL } from "../audit/store.js";
import { defineCache } from "../cache/index.js";
import {
  DEFAULT_DB_SCHEMA,
  assertValidDbSchemaName,
  isDedicatedAppDbSchema,
} from "../db/schema-name.js";
import { sql } from "../db/sql.js";
import {
  decryptSecretValue,
  encryptSecretValue,
  isEncryptedSecretValue,
} from "../secrets/crypto.js";
import { DATABASE_IDENTITY_SETTING_KEY } from "../server/database-identity.js";
import { putSetting } from "../settings/store.js";
import {
  IDENTITY_REKEYS_CREATE_SQL,
  IDENTITY_REKEYS_OLD_NEW_INDEX_SQL,
} from "./rekey-ledger.js";
import {
  IDENTITY_RETIRED_EMAILS_CREATE_SQL,
  RETIRING_ACCOUNT_COLUMN_SQL,
  identityCredentialLockKey,
} from "./retired-emails.js";

export interface IdentityRekeyDb {
  unsafe(
    sql: string,
    args?: unknown[],
  ): Promise<Array<Record<string, unknown>> & { count?: number }>;
  transaction?<T>(fn: (tx: IdentityRekeyDb) => Promise<T>): Promise<T>;
}

export const IDENTITY_COLUMNS_SETTING_PREFIX = "framework.identity_columns:";

export type IdentityColumn = {
  /** PostgreSQL schema containing `table`. Defaults to `public` for framework tables. */
  schema?: string;
  table: string;
  column: string;
  mode?:
    | "email"
    | "user-scope"
    | "secret-scope"
    | "user-share"
    | "group-json"
    | "state-session"
    | "email-user-id"
    | "viewer-consent"
    | "owner"
    | "typed-scope"
    | "custom-scope"
    | "scope-key"
    | "subject"
    | "unsupported-oauth";
  /** Email-change behavior. Omitted means rewrite the value to the new address. */
  emailChange?: IdentityEmailChange;
  /** The other key columns. An email change refuses when the new address already holds the same key. */
  uniqueWith?: readonly string[];
  /** Offboarding behavior. Omitted means offboard.ts derives it from `mode`. */
  offboard?: IdentityOffboard;
  /** How an organization-scoped offboard finds this organization's rows. Omitted means an `org_id` column. */
  orgScope?: IdentityOrgScope;
};

export type IdentityEmailChange = "rekey" | "delete" | "retain";
/**
 * `revoke` sets `revoked_at` (epoch milliseconds) on rows not yet revoked. Use
 * it for credential registries whose readers treat a missing row as "not
 * revoked", where deleting the row would re-enable the credential.
 */
export type IdentityOffboard = "transfer" | "delete" | "revoke" | "retain";

export type IdentityOrgScope =
  | { column: string }
  | {
      column: string;
      references: {
        schema?: string;
        table: string;
        column: string;
        orgColumn: string;
      };
    };

/**
 * An app-owned column that matches the identity-column naming pattern. Every
 * such column must be declared, including ones that are not member
 * identities, so a new column cannot silently escape email change or
 * offboarding.
 */
export type AppIdentityColumn = {
  /** PostgreSQL schema containing `table`. Omitted resolves to the app's configured `database.schema`. */
  schema?: string;
  table: string;
  column: string;
  /** What an email change does to rows holding the old address. */
  emailChange: IdentityEmailChange;
  /** What removing the member does to rows holding their address. */
  offboard: IdentityOffboard;
  /** `secret-scope` values are scoped by a sibling `secret_scope` column, as in `integration_installations`. */
  mode?: "email" | "secret-scope";
  orgScope?: IdentityOrgScope;
  /** Why this policy is right for the data. Required so every declaration is a visible decision. */
  reason: string;
};

/**
 * Framework identity columns. `owner_email` rows transfer to the successor on
 * offboarding unless the entry says otherwise. Credentials say `delete` or
 * `revoke`, because a transferred credential lets the removed member act as
 * the successor. rekey.spec.ts pins that list.
 */
export const IDENTITY_REKEY_COLUMNS: readonly IdentityColumn[] = [
  { table: "user", column: "email" },
  { table: "invitation", column: "email" },
  { table: "org_members", column: "email" },
  { table: "org_invitations", column: "email" },
  { table: "org_invitations", column: "invited_by" },
  { table: "app_member_roles", column: "email" },
  { table: "app_member_roles", column: "updated_by" },
  { table: "app_permission_overrides", column: "updated_by" },
  { table: "context_directives", column: "owner_email" },
  { table: "observational_memory", column: "owner_email" },
  { table: "agent_tool_approvals", column: "owner_email" },
  { table: "agent_tool_approval_policies", column: "owner_email" },
  { table: "agent_trace_spans", column: "user_id", mode: "email-user-id" },
  {
    table: "agent_trace_summaries",
    column: "user_id",
    mode: "email-user-id",
  },
  { table: "agent_feedback", column: "user_id", mode: "email-user-id" },
  {
    table: "agent_satisfaction_scores",
    column: "user_id",
    mode: "email-user-id",
  },
  {
    table: "agent_instruction_updates",
    column: "user_id",
    mode: "email-user-id",
  },
  { table: "agent_evals", column: "user_id", mode: "email-user-id" },
  {
    table: "agent_eval_datasets",
    column: "user_id",
    mode: "email-user-id",
  },
  {
    table: "agent_experiment_assignments",
    column: "user_id",
    mode: "email-user-id",
  },
  { table: "agent_turn_initiators", column: "principal_email" },
  { table: "chat_threads", column: "owner_email" },
  {
    table: "chat_thread_viewer_state",
    column: "user_email",
    emailChange: "rekey",
    uniqueWith: ["thread_id"],
    offboard: "delete",
    orgScope: {
      column: "thread_id",
      references: { table: "chat_threads", column: "id", orgColumn: "org_id" },
    },
  },
  { table: "chat_thread_shares", column: "principal_id", mode: "user-share" },
  { table: "chat_thread_shares", column: "created_by" },
  { table: "data_programs", column: "owner_email" },
  { table: "data_program_shares", column: "principal_id", mode: "user-share" },
  { table: "data_program_shares", column: "created_by" },
  { table: "tool_slot_installs", column: "owner_email" },
  { table: "integration_remote_devices", column: "owner_email" },
  { table: "agent_harness_sessions", column: "owner_email" },
  { table: "workspace_apps", column: "owner_email" },
  { table: "private_icon_assets", column: "owner_email" },
  { table: "private_media", column: "owner_email" },
  { table: "staged_uploads", column: "owner_email" },
  { table: "application_state", column: "session_id", mode: "state-session" },
  { table: "oauth_tokens", column: "owner", mode: "unsupported-oauth" },
  { table: "workspace_connections", column: "owner_email" },
  { table: "workspace_connection_grants", column: "owner_email" },
  { table: "workspace_connection_grants", column: "granted_by_email" },
  { table: "usage_alert_rules", column: "owner_email" },
  { table: "agent_experiments", column: "owner_email" },
  { table: "tools", column: "owner_email" },
  { table: "tool_data", column: "owner_email" },
  { table: "tool_hidden_extensions", column: "owner_email" },
  { table: "tool_consents", column: "viewer_email", mode: "viewer-consent" },
  { table: "integration_identity_links", column: "user_email" },
  { table: "integration_user_grants", column: "owner_email" },
  {
    table: "workspace_user_groups",
    column: "member_emails_json",
    mode: "group-json",
  },
  { table: "workspace_app_shares", column: "principal_id", mode: "user-share" },
  { table: "workspace_app_shares", column: "created_by" },
  { table: "tool_shares", column: "principal_id", mode: "user-share" },
  { table: "tool_shares", column: "created_by" },
  { table: "app_secrets", column: "scope_id", mode: "user-scope" },
  { table: "identity_subjects", column: "email", mode: "subject" },
  {
    table: "integration_installations",
    column: "secret_scope_id",
    mode: "secret-scope",
  },
  {
    table: "automation_webhook_tokens",
    column: "secret_scope_id",
    mode: "secret-scope",
  },
  { table: "a2a_tasks", column: "owner_email" },
  { table: "a2a_approvals", column: "owner_email" },
  { table: "agent_resource_versions", column: "owner_email" },
  { table: "integration_a2a_continuations", column: "owner_email" },
  { table: "integration_computer_approvals", column: "owner_email" },
  { table: "integration_configs", column: "owner", mode: "owner" },
  { table: "integration_controls", column: "owner_email" },
  { table: "integration_pending_tasks", column: "owner_email" },
  { table: "integration_remote_commands", column: "owner_email" },
  { table: "integration_remote_push_registrations", column: "owner_email" },
  { table: "integration_remote_push_notifications", column: "owner_email" },
  { table: "integration_conversation_scopes", column: "owner_email" },
  { table: "integration_usage_budgets", column: "owner_email" },
  { table: "mcp_device_codes", column: "owner_email", offboard: "delete" },
  // A removed member's pending MCP approvals have no one left to review them.
  {
    table: "mcp_action_approvals",
    column: "owner_email",
    offboard: "delete",
  },
  {
    table: "mcp_action_approvals",
    column: "approver_email",
    offboard: "retain",
  },
  {
    table: "mcp_script_calls",
    column: "owner_email",
    offboard: "retain",
  },
  {
    table: "mcp_script_continuations",
    column: "owner_email",
    offboard: "retain",
  },
  {
    table: "mcp_script_approval_batches",
    column: "owner_email",
    offboard: "retain",
  },
  // A missing connect-token row reads as "not revoked", so revoke, never delete.
  { table: "mcp_connect_tokens", column: "owner_email", offboard: "revoke" },
  { table: "mcp_connect_tokens", column: "created_by" },
  // The accountable owner outlives their account: the principal stays governed and its owner reads as stale.
  {
    table: "service_principal_policies",
    column: "owner_email",
    offboard: "retain",
  },
  { table: "mcp_oauth_codes", column: "owner_email", offboard: "delete" },
  {
    table: "mcp_oauth_codes",
    column: "issued_for_email",
    emailChange: "retain",
    offboard: "retain",
  },
  {
    table: "mcp_oauth_refresh_tokens",
    column: "owner_email",
    offboard: "revoke",
  },
  {
    table: "mcp_oauth_refresh_tokens",
    column: "issued_for_email",
    emailChange: "retain",
    offboard: "retain",
  },
  { table: "notifications", column: "owner", mode: "owner" },
  { table: "progress_runs", column: "owner", mode: "owner" },
  { table: "provider_corpus_jobs", column: "owner_email" },
  { table: "custom_api_providers", column: "scope_id", mode: "custom-scope" },
  { table: "staged_datasets", column: "owner_email" },
  { table: "resources", column: "owner", mode: "owner" },
  // A request under an old address can't be approved for the new one, and a
  // removed member's requests have no one to grant.
  {
    table: "resource_access_requests",
    column: "requester_email",
    emailChange: "delete",
    offboard: "delete",
  },
  {
    table: "automation_sharing_grants",
    column: "user_email",
    emailChange: "rekey",
    offboard: "delete",
    orgScope: {
      column: "resource_id",
      references: {
        table: "automation_sharing_overlays",
        column: "resource_id",
        orgColumn: "organization_id",
      },
    },
  },
  { table: "resource_access_requests", column: "owner_email" },
  { table: "agent_review_comments", column: "author_email" },
  { table: "agent_review_comments", column: "owner_email" },
  { table: "agent_review_notification_deliveries", column: "recipient_email" },
  { table: "agent_review_statuses", column: "updated_by" },
  { table: "agent_review_statuses", column: "owner_email" },
  { table: "agent_review_comment_reactions", column: "actor_email" },
  { table: "agent_review_thread_preferences", column: "user_email" },
  { table: "agent_review_suggestions", column: "author_email" },
  { table: "agent_review_suggestions", column: "owner_email" },
  { table: "agent_review_suggestion_amendments", column: "author_email" },
  { table: "agent_review_suggestion_amendments", column: "owner_email" },
  { table: "agent_review_suggestion_creations", column: "author_email" },
  { table: "agent_review_suggestion_proposals", column: "author_email" },
  {
    table: "agent_review_suggestion_proposal_creations",
    column: "author_email",
  },
  { table: "agent_team_run_queue", column: "owner_email" },
  { table: "agent_audit_log", column: "owner_email", offboard: "retain" },
  // Expired presence state is cleared while its client ownership is retained.
  {
    table: "_collab_awareness",
    column: "actor_email",
    emailChange: "rekey",
    offboard: "retain",
  },
  // Submission history keeps the original actor as attribution when a member leaves.
  {
    table: "agent_chat_submission_inbox",
    column: "actor_email",
    offboard: "retain",
  },
  { table: "sessions", column: "email" },
  { table: "scim_user", column: "primary_email" },
  { table: "agent_native_embed_tickets", column: "owner_email" },
  { table: "recap_images", column: "owner_email" },
  { table: "sync_events", column: "owner", mode: "owner" },
  { table: "automation_webhook_tokens", column: "owner", mode: "owner" },
  { table: "token_usage", column: "owner_email" },
  { table: "chat_threads", column: "scope_id", mode: "typed-scope" },
  { table: "tool_data", column: "scope_key", mode: "scope-key" },
  { table: "automation_runs", column: "owner", mode: "owner" },
  { table: "automation_runs", column: "notification_email" },
  { table: "sandbox_executions", column: "owner", mode: "owner" },
];

const OPTIONAL_TABLES = new Set(
  IDENTITY_REKEY_COLUMNS.map(({ table }) => table),
);

export const IDENTITY_REKEY_IGNORED_COLUMNS = new Set([
  "agent_audit_log.actor_email",
  "tool_history.actor_email",
  "tool_history.owner_email",
  "agent_resource_versions.created_by",
  // Per-turn grants, chat-turn admissions and mint counters expire within minutes; they lapse instead of rekeying.
  "mcp_turn_grants.owner_email",
  "mcp_chat_turn_admissions.owner",
  "mcp_chat_turn_mints.owner",
  // Creator attribution on a Vault key, kept as written; the key is owned by its scope.
  "app_secrets.created_by",
  "agent_review_comments.created_by",
  "agent_human_review_summaries.created_by",
  "organizations.created_by",
  "member.user_id",
  "account.user_id",
  "session.user_id",
  "sso_provider.user_id",
  "scim_managed_connection.created_by",
  "scim_managed_credential.created_by",
  "scim_identity_tombstone.user_id",
  "scim_subject.user_id",
  "scim_user.user_id",
  "scim_projection_grant.user_id",
  "org_scim_memberships.user_id",
  "identity_rekeys.old_email",
  "identity_rekeys.new_email",
  "identity_rekeys.actor_email",
  "identity_retired_emails.email",
  // Actor kind enum ('user' | 'agent' | 'system'), not an address.
  "context_directives.created_by",
  "resources.created_by",
  // Integration conversation-scope record id.
  "token_usage.integration_scope_id",
  "twoFactor.user_id",
  // Browser-extension session ids; the row identity is owner_email.
  "agent_native_browser_sessions.session_id",
  "agent_native_browser_session_requests.session_id",
  // Stable AgentHarness session primary key; owner email is rekeyed on its parent session row.
  "agent_harness_session_events.session_id",
]);

const IDENTITY_COLUMN_PATTERN =
  /^(?:email|[a-z0-9]+_email|[a-z0-9_]*scope_id|updated_by|invited_by|created_by|owner|principal_id|session_id|user_id)$/i;

const SQL_IDENTIFIER = /^[a-z_][a-z0-9_]*$/i;

// Stash app declarations on globalThis so they survive SSR bundle duplication,
// as the sharing registry does: the app registers from its Nitro plugin graph
// while the org routes may load a different copy of this module.
const APP_IDENTITY_COLUMNS_KEY = "__agentNativeAppIdentityColumns__";
const appIdentityGlobal = globalThis as typeof globalThis & {
  [APP_IDENTITY_COLUMNS_KEY]?: Map<string, AppIdentityColumn>;
};

function appIdentityRegistry(): Map<string, AppIdentityColumn> {
  return (appIdentityGlobal[APP_IDENTITY_COLUMNS_KEY] ??= new Map());
}

const FIRST_PARTY_APP_IDENTITY_COLUMNS: readonly AppIdentityColumn[] = [
  {
    table: "dispatch_identity_links",
    column: "owner_email",
    emailChange: "rekey",
    offboard: "delete",
    reason:
      "A linked chat identity acts as its owner; transferring it would let the departed member act as the successor.",
  },
  {
    table: "dispatch_link_tokens",
    column: "owner_email",
    emailChange: "rekey",
    offboard: "delete",
    reason:
      "An unclaimed link token binds a chat identity to its owner; the successor mints their own.",
  },
  {
    table: "identity_sso_authorization_code",
    column: "email",
    emailChange: "delete",
    offboard: "delete",
    reason:
      "Unconsumed single-use code that asserts this address to an app; the member signs in again.",
  },
  {
    table: "identity_sso_bootstrap",
    column: "email",
    emailChange: "delete",
    offboard: "delete",
    reason:
      "Unconsumed single-use sign-in bootstrap for this address; the member signs in again.",
  },
  ...[
    "dispatch_destinations",
    "dispatch_dreams",
    "dispatch_link_tokens",
    "vault_secrets",
    "workspace_resources",
  ].map(
    (table): AppIdentityColumn => ({
      table,
      column: "created_by",
      emailChange: "retain",
      offboard: "retain",
      reason: "Creator attribution; ownership is owner_email.",
    }),
  ),
];

const VALID_EMAIL_CHANGES = new Set<IdentityEmailChange>([
  "rekey",
  "delete",
  "retain",
]);
const VALID_OFFBOARDS = new Set<IdentityOffboard>([
  "transfer",
  "delete",
  "revoke",
  "retain",
]);

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

const samePolicy = (a: AppIdentityColumn, b: AppIdentityColumn) => {
  const { reason: _ar, schema: _as, ...restA } = a;
  const { reason: _br, schema: _bs, ...restB } = b;
  return canonicalJson(restA) === canonicalJson(restB);
};

export function formatIdentityTableRef(schema: string, table: string): string {
  return schema === DEFAULT_DB_SCHEMA
    ? quote(table)
    : `${quote(schema)}.${quote(table)}`;
}

export function formatIdentityColumnKey(
  schema: string,
  table: string,
  column: string,
): string {
  return schema === DEFAULT_DB_SCHEMA
    ? `${table}.${column}`
    : `${schema}.${table}.${column}`;
}

/**
 * Declare how an app's own identity-shaped columns behave on email change and
 * member offboarding. Call it at module load from the app's server graph
 * (beside `registerShareableResource`). Share tables made by
 * `createSharesTable()` are recognized from their shape and need no entry.
 */
export function registerIdentityColumns(
  columns: readonly AppIdentityColumn[],
): void {
  const core = new Set([
    ...IDENTITY_REKEY_COLUMNS.map(({ table, column }) => `${table}.${column}`),
    ...IDENTITY_REKEY_IGNORED_COLUMNS,
  ]);
  const firstParty = new Map(
    FIRST_PARTY_APP_IDENTITY_COLUMNS.map((entry) => [
      `${entry.table}.${entry.column}`,
      entry,
    ]),
  );
  const registry = appIdentityRegistry();
  for (const entry of columns) {
    if (entry.schema !== undefined) assertValidDbSchemaName(entry.schema);
    if (entry.orgScope && "references" in entry.orgScope) {
      if (entry.orgScope.references.schema !== undefined) {
        assertValidDbSchemaName(entry.orgScope.references.schema);
      }
    }
    const effectiveSchema = assertValidDbSchemaName(
      entry.schema ?? getAppConfig().database.schema,
    );
    const dedicated = isDedicatedAppDbSchema(effectiveSchema);
    const key = `${effectiveSchema}::${entry.table}.${entry.column}`;
    const publicKey = `${entry.table}.${entry.column}`;
    const builtIn = dedicated ? undefined : firstParty.get(publicKey);
    if (builtIn && samePolicy(builtIn, entry)) continue;
    const identifiers = [entry.table, entry.column];
    if (entry.orgScope) {
      identifiers.push(entry.orgScope.column);
      if ("references" in entry.orgScope)
        identifiers.push(
          entry.orgScope.references.table,
          entry.orgScope.references.column,
          entry.orgScope.references.orgColumn,
        );
    }
    for (const identifier of identifiers)
      if (!SQL_IDENTIFIER.test(identifier))
        throw new Error(
          `Invalid identity column identifier ${identifier} in ${publicKey}.`,
        );
    if (!entry.reason?.trim())
      throw new Error(`Identity column ${publicKey} needs a reason.`);
    if (
      entry.mode === "secret-scope" &&
      (entry.emailChange === "delete" ||
        entry.offboard === "transfer" ||
        entry.offboard === "revoke")
    )
      throw new Error(
        `Identity column ${publicKey} is secret-scoped; it can only be rekeyed or retained on email change and deleted or retained on offboard.`,
      );
    if (!dedicated && (core.has(publicKey) || builtIn))
      throw new Error(
        `Identity column ${publicKey} is owned by the framework registry and cannot be redeclared by an app.`,
      );
    const existing = registry.get(key);
    if (existing && !samePolicy(existing, entry))
      throw new Error(
        `Identity column ${publicKey} was declared twice with different policies.`,
      );
    registry.set(key, entry);
  }
}

/**
 * Persist app-registered identity column policies into `public.settings` so
 * sibling apps sharing the same database can offboard and rekey across all
 * schemas without loading every app's module graph in-process.
 */
export async function syncRegisteredIdentityColumns(): Promise<void> {
  const registry = appIdentityRegistry();
  if (registry.size === 0) return;
  const defaultSchema = assertValidDbSchemaName(getAppConfig().database.schema);
  const bySchema = new Map<string, AppIdentityColumn[]>();
  for (const entry of registry.values()) {
    const schema = assertValidDbSchemaName(entry.schema ?? defaultSchema);
    const list = bySchema.get(schema) ?? [];
    list.push({ ...entry, schema });
    bySchema.set(schema, list);
  }
  for (const [schema, columns] of bySchema) {
    await putSetting(`${IDENTITY_COLUMNS_SETTING_PREFIX}${schema}`, {
      schema,
      columns,
      updatedAt: Date.now(),
    });
  }
}

/**
 * Parse persisted `framework.identity_columns:<schema>` rows from
 * `public.settings`. Malformed JSON or invalid policy entries throw loudly.
 */
export function parsePersistedIdentityColumnsRows(
  rows: readonly Record<string, unknown>[],
): AppIdentityColumn[] {
  const result: AppIdentityColumn[] = [];
  for (const row of rows) {
    const key = String(row.key ?? "");
    let parsed: unknown;
    try {
      parsed = JSON.parse(String(row.value));
    } catch (error) {
      throw new Error(
        `Invalid persisted identity column policy JSON at ${key}.`,
        { cause: error },
      );
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error(
        `Invalid persisted identity column policy payload at ${key}.`,
      );
    }
    const payload = parsed as Record<string, unknown>;
    const payloadSchema =
      typeof payload.schema === "string"
        ? assertValidDbSchemaName(payload.schema)
        : undefined;
    if (!Array.isArray(payload.columns)) {
      throw new Error(
        `Persisted identity column policy ${key} is missing a columns array.`,
      );
    }
    for (const raw of payload.columns) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw new Error(
          `Persisted identity column policy ${key} contains a non-object entry.`,
        );
      }
      const entry = raw as Record<string, unknown>;
      const schemaRaw = entry.schema ?? payloadSchema;
      if (typeof schemaRaw !== "string") {
        throw new Error(
          `Persisted identity column policy ${key} entry is missing schema.`,
        );
      }
      const schema = assertValidDbSchemaName(schemaRaw);
      const table = entry.table;
      const column = entry.column;
      const emailChange = entry.emailChange;
      const offboard = entry.offboard;
      const reason = entry.reason;
      if (
        typeof table !== "string" ||
        !SQL_IDENTIFIER.test(table) ||
        typeof column !== "string" ||
        !SQL_IDENTIFIER.test(column) ||
        typeof emailChange !== "string" ||
        !VALID_EMAIL_CHANGES.has(emailChange as IdentityEmailChange) ||
        typeof offboard !== "string" ||
        !VALID_OFFBOARDS.has(offboard as IdentityOffboard) ||
        typeof reason !== "string" ||
        !reason.trim()
      ) {
        throw new Error(
          `Persisted identity column policy ${key} contains an invalid entry.`,
        );
      }
      if (
        entry.mode !== undefined &&
        entry.mode !== "email" &&
        entry.mode !== "secret-scope"
      ) {
        throw new Error(
          `Persisted identity column policy ${key} contains an invalid mode.`,
        );
      }
      let orgScope: IdentityOrgScope | undefined;
      if (entry.orgScope !== undefined) {
        if (
          !entry.orgScope ||
          typeof entry.orgScope !== "object" ||
          Array.isArray(entry.orgScope)
        ) {
          throw new Error(
            `Persisted identity column policy ${key} contains an invalid orgScope.`,
          );
        }
        const scopeObj = entry.orgScope as Record<string, unknown>;
        if (
          typeof scopeObj.column !== "string" ||
          !SQL_IDENTIFIER.test(scopeObj.column)
        ) {
          throw new Error(
            `Persisted identity column policy ${key} contains an invalid orgScope.column.`,
          );
        }
        if ("references" in scopeObj && scopeObj.references !== undefined) {
          if (
            !scopeObj.references ||
            typeof scopeObj.references !== "object" ||
            Array.isArray(scopeObj.references)
          ) {
            throw new Error(
              `Persisted identity column policy ${key} contains an invalid orgScope.references.`,
            );
          }
          const ref = scopeObj.references as Record<string, unknown>;
          const refSchema =
            ref.schema !== undefined
              ? typeof ref.schema === "string"
                ? assertValidDbSchemaName(ref.schema)
                : (() => {
                    throw new Error(
                      `Persisted identity column policy ${key} contains an invalid orgScope.references.schema.`,
                    );
                  })()
              : undefined;
          if (
            typeof ref.table !== "string" ||
            !SQL_IDENTIFIER.test(ref.table) ||
            typeof ref.column !== "string" ||
            !SQL_IDENTIFIER.test(ref.column) ||
            typeof ref.orgColumn !== "string" ||
            !SQL_IDENTIFIER.test(ref.orgColumn)
          ) {
            throw new Error(
              `Persisted identity column policy ${key} contains an invalid orgScope.references target.`,
            );
          }
          orgScope = {
            column: scopeObj.column,
            references: {
              ...(refSchema ? { schema: refSchema } : {}),
              table: ref.table,
              column: ref.column,
              orgColumn: ref.orgColumn,
            },
          };
        } else {
          orgScope = { column: scopeObj.column };
        }
      }
      result.push({
        schema,
        table,
        column,
        emailChange: emailChange as IdentityEmailChange,
        offboard: offboard as IdentityOffboard,
        ...(entry.mode ? { mode: entry.mode } : {}),
        ...(orgScope ? { orgScope } : {}),
        reason,
      });
    }
  }
  return result;
}

/** Test-only reset for the app declaration registry. */
export function __resetAppIdentityColumnsForTests(): void {
  appIdentityRegistry().clear();
}

function columnsByTable(
  rows: readonly Record<string, unknown>[],
): Map<string, { schema: string; table: string; columns: Set<string> }> {
  const tables = new Map<
    string,
    { schema: string; table: string; columns: Set<string> }
  >();
  for (const row of rows) {
    const schema =
      typeof row.table_schema === "string" && row.table_schema
        ? row.table_schema
        : DEFAULT_DB_SCHEMA;
    const table = String(row.table_name ?? "");
    const column = String(row.column_name ?? "");
    if (!table || !column) continue;
    const key = `${schema}.${table}`;
    const existing = tables.get(key) ?? {
      schema,
      table,
      columns: new Set<string>(),
    };
    existing.columns.add(column);
    tables.set(key, existing);
  }
  return tables;
}

/**
 * The complete identity policy across database schemas: the framework
 * registry in `public`, persisted app declarations, in-process app
 * declarations, and share tables recognized by the `createSharesTable()` shape.
 * Throws on the first identity-shaped column with no policy, so callers never
 * run an incomplete migration.
 */
export function resolveIdentityColumns(
  rows: readonly Record<string, unknown>[],
  persistedColumns: readonly AppIdentityColumn[] = [],
): IdentityColumn[] {
  const entries: IdentityColumn[] = IDENTITY_REKEY_COLUMNS.map((entry) => ({
    ...entry,
    schema: DEFAULT_DB_SCHEMA,
  }));
  const appPolicies = new Map<string, AppIdentityColumn>();
  const recordAppPolicy = (entry: AppIdentityColumn, schema: string) => {
    const key = `${schema}.${entry.table}.${entry.column}`;
    const existing = appPolicies.get(key);
    if (existing && !samePolicy(existing, entry)) {
      throw new Error(
        `Identity column ${formatIdentityColumnKey(schema, entry.table, entry.column)} has conflicting policies.`,
      );
    }
    if (!existing) appPolicies.set(key, { ...entry, schema });
  };

  for (const entry of FIRST_PARTY_APP_IDENTITY_COLUMNS) {
    recordAppPolicy(entry, DEFAULT_DB_SCHEMA);
  }
  for (const entry of persistedColumns) {
    const schema = assertValidDbSchemaName(entry.schema ?? DEFAULT_DB_SCHEMA);
    recordAppPolicy(entry, schema);
  }
  const activeSchema = assertValidDbSchemaName(getAppConfig().database.schema);
  for (const entry of appIdentityRegistry().values()) {
    const schema = assertValidDbSchemaName(entry.schema ?? activeSchema);
    recordAppPolicy(entry, schema);
  }
  for (const { reason: _reason, mode, ...entry } of appPolicies.values()) {
    entries.push(mode === "secret-scope" ? { ...entry, mode } : entry);
  }

  const registered = new Set(
    entries.map(
      ({ schema, table, column }) =>
        `${schema ?? DEFAULT_DB_SCHEMA}.${table}.${column}`,
    ),
  );
  const tables = columnsByTable(rows);
  for (const { schema, table, columns } of tables.values()) {
    if (
      !columns.has("resource_id") ||
      !columns.has("principal_type") ||
      !columns.has("principal_id")
    )
      continue;
    // Same policy as the framework's own share tables: user grants follow an
    // email change and are revoked on offboard; the granter is attribution.
    if (!registered.has(`${schema}.${table}.principal_id`))
      entries.push({
        schema,
        table,
        column: "principal_id",
        mode: "user-share",
      });
    if (
      columns.has("created_by") &&
      !registered.has(`${schema}.${table}.created_by`)
    )
      entries.push({ schema, table, column: "created_by" });
  }
  const resolved = new Set(
    entries.map(
      ({ schema, table, column }) =>
        `${schema ?? DEFAULT_DB_SCHEMA}.${table}.${column}`,
    ),
  );
  for (const { schema, table, columns } of tables.values()) {
    for (const column of columns) {
      if (!IDENTITY_COLUMN_PATTERN.test(column)) continue;
      const fullKey = `${schema}.${table}.${column}`;
      const publicKey = `${table}.${column}`;
      // owner_email is intentionally swept at runtime because extensions and
      // app-owned stores may add it without a core migration release.
      if (resolved.has(fullKey) || column === "owner_email") continue;
      if (
        schema === DEFAULT_DB_SCHEMA &&
        IDENTITY_REKEY_IGNORED_COLUMNS.has(publicKey)
      )
        continue;
      throw new Error(
        `${formatIdentityColumnKey(schema, table, column)} looks identity-bearing but has no identity policy; declare it with registerIdentityColumns() from @agent-native/core/org. Refusing to run an incomplete identity migration.`,
      );
    }
  }
  return entries;
}

/**
 * The Better Auth session column holding the user id. Migrated databases use
 * `user_id`; older fixtures and hand-built schemas use `"userId"`. Null means
 * there is no session table; a session table without either column throws,
 * because skipping revocation would leave the old identity signed in.
 */
export function sessionUserColumn(
  sessionColumns: ReadonlySet<string>,
): "user_id" | "userId" | null {
  if (!sessionColumns.size) return null;
  if (sessionColumns.has("user_id")) return "user_id";
  if (sessionColumns.has("userId")) return "userId";
  throw new Error(
    "Better Auth session table has no user id column; refusing to leave sessions unrevoked.",
  );
}

export function assertIdentityColumnRows(
  rows: readonly Record<string, unknown>[],
  persistedColumns: readonly AppIdentityColumn[] = [],
): IdentityColumn[] {
  return resolveIdentityColumns(rows, persistedColumns);
}

export const IDENTITY_SCHEMA_COLUMNS_QUERY = sql`
  SELECT c.table_schema, c.table_name, c.column_name
  FROM information_schema.columns c
  INNER JOIN information_schema.tables t
    ON t.table_schema = c.table_schema
   AND t.table_name = c.table_name
   AND t.table_type = 'BASE TABLE'
  WHERE c.table_schema NOT IN ('information_schema', 'drizzle')
    AND LEFT(c.table_schema, 3) <> 'pg_'
  ORDER BY c.table_schema, c.table_name, c.column_name
`;

/**
 * Filter multi-schema catalog rows to schemas owned by Agent-Native apps:
 * `public`, the active configured schema, any `app_*` schema, and any custom
 * schema recorded in `public.settings` (`framework.identity_columns:<schema>`
 * or `framework.database_identity:<schema>`). External schemas sharing the
 * same database (e.g. `external_data`, `auth`, `storage`) are left untouched.
 */
export function filterOwnedIdentitySchemaRows(
  rows: readonly Record<string, unknown>[],
  ownedSchemas: ReadonlySet<string>,
): Record<string, unknown>[] {
  return rows.filter((row) => {
    const schema =
      typeof row.table_schema === "string" && row.table_schema
        ? row.table_schema
        : DEFAULT_DB_SCHEMA;
    return (
      schema === DEFAULT_DB_SCHEMA ||
      schema.startsWith("app_") ||
      ownedSchemas.has(schema)
    );
  });
}

export function extractOwnedSchemasFromSettingsKeys(
  keys: readonly string[],
): Set<string> {
  const schemas = new Set<string>([
    DEFAULT_DB_SCHEMA,
    getAppConfig().database.schema,
  ]);
  const identityPrefix = `${DATABASE_IDENTITY_SETTING_KEY}:`;
  for (const key of keys) {
    if (key.startsWith(IDENTITY_COLUMNS_SETTING_PREFIX)) {
      const schema = key.slice(IDENTITY_COLUMNS_SETTING_PREFIX.length);
      if (schema) schemas.add(schema);
    } else if (key.startsWith(identityPrefix)) {
      const schema = key.slice(identityPrefix.length);
      if (schema) schemas.add(schema);
    }
  }
  return schemas;
}

function hasPublicSettingsTable(
  rows: readonly Record<string, unknown>[],
): boolean {
  const settings = columnsByTable(rows).get(`${DEFAULT_DB_SCHEMA}.settings`);
  return Boolean(
    settings && settings.columns.has("key") && settings.columns.has("value"),
  );
}

export async function assertIdentityColumnsRegistered(
  db: IdentityRekeyDb,
): Promise<IdentityColumn[]> {
  const rows = await db.unsafe(IDENTITY_SCHEMA_COLUMNS_QUERY.sql);
  let persisted: AppIdentityColumn[] = [];
  const ownedKeys: string[] = [];
  if (hasPublicSettingsTable(rows)) {
    const settingsRows = await db.unsafe(
      `SELECT key, value FROM public.settings WHERE key LIKE $1 OR key LIKE $2`,
      [
        `${IDENTITY_COLUMNS_SETTING_PREFIX}%`,
        `${DATABASE_IDENTITY_SETTING_KEY}:%`,
      ],
    );
    const policyRows = settingsRows.filter((row) =>
      String(row.key ?? "").startsWith(IDENTITY_COLUMNS_SETTING_PREFIX),
    );
    persisted = parsePersistedIdentityColumnsRows(policyRows);
    for (const row of settingsRows) ownedKeys.push(String(row.key ?? ""));
  }
  const ownedSchemas = extractOwnedSchemasFromSettingsKeys(ownedKeys);
  return resolveIdentityColumns(
    filterOwnedIdentitySchemaRows(rows, ownedSchemas),
    persisted,
  );
}

const quote = (value: string) => {
  if (!/^[a-z_][a-z0-9_]*$/i.test(value))
    throw new Error(`Invalid SQL identifier: ${value}`);
  return `"${value}"`;
};

async function columns(
  db: IdentityRekeyDb,
  table: string,
  schema: string = DEFAULT_DB_SCHEMA,
): Promise<Set<string>> {
  const rows = await db.unsafe(
    `SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2`,
    [schema, table],
  );
  return new Set(rows.map((row) => String(row.column_name)));
}

function predicate(
  entry: IdentityColumn,
  oldEmail: string,
): { sql: string; args: unknown[] } {
  const column = quote(entry.column);
  if (entry.mode === "user-scope") {
    return {
      sql: `("scope" = 'user' AND LOWER(${column}) = LOWER($1)) OR ("scope" = 'workspace' AND LOWER(${column}) = LOWER($2))`,
      args: [oldEmail, `solo:${oldEmail}`],
    };
  }
  if (entry.mode === "secret-scope")
    return {
      sql: `(LOWER("secret_scope") = 'user' AND (LOWER(${column}) = LOWER($1) OR LOWER(${column}) = LOWER($2))) OR (LOWER("secret_scope") = 'workspace' AND (LOWER(${column}) = LOWER($3) OR LOWER(${column}) = LOWER($4)))`,
      args: [
        oldEmail,
        `user:${oldEmail}`,
        `solo:${oldEmail}`,
        `workspace:${oldEmail}`,
      ],
    };
  if (entry.mode === "user-share") {
    return {
      sql: `"principal_type" = 'user' AND LOWER(${column}) = LOWER($1)`,
      args: [oldEmail],
    };
  }
  if (entry.mode === "state-session")
    return { sql: `LOWER(${column}) = LOWER($1)`, args: [oldEmail] };
  if (entry.mode === "owner")
    return {
      sql: `LOWER(${column}) = LOWER($1) OR LOWER(${column}) = LOWER($2)`,
      args: [oldEmail, `user:${oldEmail}`],
    };
  if (entry.mode === "typed-scope")
    return {
      sql: `LOWER("scope_type") = 'user' AND LOWER(${column}) = LOWER($1)`,
      args: [oldEmail],
    };
  if (entry.mode === "custom-scope")
    return {
      sql: `LOWER("scope") = 'user' AND LOWER(${column}) = LOWER($1)`,
      args: [oldEmail],
    };
  if (entry.mode === "scope-key")
    return {
      sql: `LOWER(${column}) = LOWER($1) OR LOWER(${column}) = LOWER($2)`,
      args: [oldEmail, `user:${oldEmail}`],
    };
  return { sql: `LOWER(${column}) = LOWER($1)`, args: [oldEmail] };
}

export interface IdentityRekeyResult {
  counts: Record<string, number>;
  sessionCount: number;
  oauthRevokedCount: number;
}

/**
 * Emails whose last ledger probe found nothing pending. Every authenticated
 * request probes for a rekey to resume, and the answer is almost always "none".
 * Only `beginIdentityRekey` and `failIdentityRekey` leave a row pending, and
 * both clear this; a pending row written by another process (the CLI, another
 * instance) is picked up at most one TTL late, which only delays the automatic
 * retry of a rekey that already failed once.
 */
const IDLE_REKEY_PROBE_TTL_MS = 15_000;
const idleRekeyEmails = defineCache<true>({
  name: "identity.idle-rekey",
  ttlMs: IDLE_REKEY_PROBE_TTL_MS,
  maxEntries: 4_096,
});

function markRekeyLedgerPending(): void {
  void idleRekeyEmails.clear();
}

export function __resetIdleIdentityRekeyProbeCacheForTests(): void {
  void idleRekeyEmails.clear();
}

export type IdentityRekeyLedgerStatus = "pending" | "done" | "refused";

export interface IdentityRekeyLedgerRow {
  id: string;
  oldEmail: string;
  newEmail: string;
  status: IdentityRekeyLedgerStatus;
  error: string | null;
}

export async function listPendingIdentityRekeys(
  db: IdentityRekeyDb,
): Promise<IdentityRekeyLedgerRow[]> {
  await ensureIdentityRekeyLedger(db);
  const rows = await db.unsafe(
    `SELECT id, old_email, new_email, status, error
     FROM identity_rekeys
     WHERE status = 'pending'
     ORDER BY created_at ASC`,
  );
  return rows.map((row) => ({
    id: String(row.id),
    oldEmail: String(row.old_email),
    newEmail: String(row.new_email),
    status: "pending",
    error: row.error == null ? null : String(row.error),
  }));
}

export async function ensureIdentityRekeyLedger(
  db: IdentityRekeyDb,
): Promise<void> {
  await db.unsafe(IDENTITY_REKEYS_CREATE_SQL);
  await db.unsafe(IDENTITY_REKEYS_OLD_NEW_INDEX_SQL);
}

export async function beginIdentityRekey(
  db: IdentityRekeyDb,
  oldEmail: string,
  newEmail: string,
  actorEmail?: string | null,
): Promise<IdentityRekeyLedgerRow> {
  await ensureIdentityRekeyLedger(db);
  const normalizedOld = oldEmail.trim().toLowerCase();
  const normalizedNew = newEmail.trim().toLowerCase();
  const existing = await db.unsafe(
    `SELECT id, old_email, new_email, status, error
     FROM identity_rekeys
     WHERE LOWER(old_email) = LOWER($1) AND LOWER(new_email) = LOWER($2)
     LIMIT 1`,
    [normalizedOld, normalizedNew],
  );
  const current = existing[0];
  if (current) {
    const id = String(current.id);
    try {
      await db.unsafe(
        `UPDATE identity_rekeys
         SET status = 'pending', error = NULL, actor_email = $1,
             updated_at = $2, completed_at = NULL
         WHERE id = $3`,
        [actorEmail?.trim().toLowerCase() ?? null, Date.now(), id],
      );
    } finally {
      markRekeyLedgerPending();
    }
    return {
      id,
      oldEmail: normalizedOld,
      newEmail: normalizedNew,
      status: "pending",
      error: null,
    };
  }
  const id = randomUUID();
  try {
    await db.unsafe(
      `INSERT INTO identity_rekeys
         (id, old_email, new_email, status, actor_email, created_at, updated_at)
       VALUES ($1, $2, $3, 'pending', $4, $5, $5)`,
      [
        id,
        normalizedOld,
        normalizedNew,
        actorEmail?.trim().toLowerCase() ?? null,
        Date.now(),
      ],
    );
  } finally {
    markRekeyLedgerPending();
  }
  return {
    id,
    oldEmail: normalizedOld,
    newEmail: normalizedNew,
    status: "pending",
    error: null,
  };
}

export async function finishIdentityRekey(
  db: IdentityRekeyDb,
  ledgerId: string,
  result: IdentityRekeyResult,
): Promise<void> {
  await db.unsafe(
    `UPDATE identity_rekeys
     SET status = 'done', error = NULL, counts_json = $1,
         updated_at = $2, completed_at = $2
     WHERE id = $3`,
    [JSON.stringify(result.counts), Date.now(), ledgerId],
  );
}

class RetiredDestinationError extends Error {}

export async function failIdentityRekey(
  db: IdentityRekeyDb,
  ledgerId: string,
  error: unknown,
): Promise<void> {
  try {
    await db.unsafe(
      `UPDATE identity_rekeys
       SET status = $4, error = $1, updated_at = $2
       WHERE id = $3 AND status = 'pending'`,
      [
        error instanceof Error ? error.message : String(error),
        Date.now(),
        ledgerId,
        error instanceof RetiredDestinationError ? "refused" : "pending",
      ],
    );
  } finally {
    markRekeyLedgerPending();
  }
}

// An email pair in the legacy ledger alone cannot identify an account.
async function checkRetiredDestination(
  db: IdentityRekeyDb,
  destination: string,
  account: { id: string } | { email: string },
) {
  const retiredColumns = await columns(db, "identity_retired_emails");
  const recordsAccount = retiredColumns.has("retiring_account_id");
  if (!retiredColumns.size) return false;
  const retired = (
    await db.unsafe(
      recordsAccount
        ? "SELECT retiring_account_id FROM identity_retired_emails WHERE email = $1"
        : "SELECT NULL AS retiring_account_id FROM identity_retired_emails WHERE email = $1",
      [destination],
    )
  ).at(0);
  if (retired) {
    const users =
      "id" in account
        ? [account]
        : await db.unsafe('SELECT "id" FROM "user" WHERE LOWER("email") = $1', [
            account.email.trim().toLowerCase(),
          ]);
    const user = users.at(0);
    if (
      !retired.retiring_account_id ||
      users.length !== 1 ||
      !user ||
      retired.retiring_account_id !== String(user.id)
    )
      throw new RetiredDestinationError("The new email is unavailable.");
  }
  return recordsAccount;
}

export async function executeIdentityRekey(
  db: IdentityRekeyDb,
  oldEmail: string,
  newEmail: string,
  options: Parameters<typeof rekeyIdentity>[3] = {},
): Promise<IdentityRekeyResult> {
  // A definitive refusal must not create a pending retry for either address.
  if (!options.dryRun) {
    await checkRetiredDestination(db, newEmail.trim().toLowerCase(), {
      email: options.accountAlreadyUpdated ? newEmail : oldEmail,
    });
  }
  const ledger = options.dryRun
    ? null
    : await beginIdentityRekey(db, oldEmail, newEmail, options.actorEmail);
  try {
    const result = db.transaction
      ? await db.transaction((tx) =>
          rekeyIdentity(tx, oldEmail, newEmail, options),
        )
      : await rekeyIdentity(db, oldEmail, newEmail, options);
    if (ledger) await finishIdentityRekey(db, ledger.id, result);
    return result;
  } catch (error) {
    if (ledger) await failIdentityRekey(db, ledger.id, error);
    throw error;
  }
}

export async function resumePendingIdentityRekeys(
  db: IdentityRekeyDb,
  email: string,
  options: { ensureLedger?: boolean; cacheIdle?: boolean } = {},
): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  if (options.cacheIdle && (await idleRekeyEmails.get(normalizedEmail))) {
    return;
  }
  const generation = idleRekeyEmails.generation;
  const rememberIdle = async () => {
    if (options.cacheIdle) {
      await idleRekeyEmails.set(normalizedEmail, true, { generation });
    }
  };
  if (options.ensureLedger !== false) await ensureIdentityRekeyLedger(db);
  let rows: Array<Record<string, unknown>> & { count?: number };
  try {
    rows = await db.unsafe(
      `SELECT id, old_email, new_email
       FROM identity_rekeys
       WHERE status = 'pending'
         AND (LOWER(old_email) = LOWER($1) OR LOWER(new_email) = LOWER($1))
       ORDER BY created_at ASC`,
      [normalizedEmail],
    );
  } catch (error) {
    const code = (error as { code?: unknown }).code;
    if (
      options.ensureLedger === false &&
      (code === "42P01" ||
        /relation ["'`]?identity_rekeys["'`]? does not exist|no such table: ["'`]?identity_rekeys/i.test(
          String((error as { message?: unknown }).message ?? error),
        ))
    ) {
      await rememberIdle();
      return;
    }
    throw error;
  }
  if (rows.length === 0) {
    await rememberIdle();
    return;
  }
  for (const row of rows) {
    const id = String(row.id);
    const oldEmail = String(row.old_email);
    const newEmail = String(row.new_email);
    try {
      const options = {
        accountAlreadyUpdated:
          newEmail.toLowerCase() === email.trim().toLowerCase(),
        actorEmail: email,
        caller: "email-verification" as const,
      };
      const result = db.transaction
        ? await db.transaction((tx) =>
            rekeyIdentity(tx, oldEmail, newEmail, options),
          )
        : await rekeyIdentity(db, oldEmail, newEmail, options);
      await finishIdentityRekey(db, id, result);
    } catch (error) {
      await failIdentityRekey(db, id, error);
      console.error("[identity] pending email rekey retry failed", error);
      throw error;
    }
  }
}

export interface VerifiedEmailChange {
  oldEmail: string;
  newEmail: string;
}

export async function verifiedEmailChangeFromToken(
  token: string,
  secret: string,
  verifiedEmail: string,
): Promise<VerifiedEmailChange | null> {
  const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
    algorithms: ["HS256"],
  });
  if (payload.requestType !== "change-email-verification") return null;
  if (
    typeof payload.email !== "string" ||
    typeof payload.updateTo !== "string" ||
    payload.updateTo.toLowerCase() !== verifiedEmail.toLowerCase()
  ) {
    throw new Error(
      "Verified email-change token does not match the updated account.",
    );
  }
  return { oldEmail: payload.email, newEmail: payload.updateTo };
}

export async function rekeyIdentityAfterEmailVerification(
  db: IdentityRekeyDb,
  args: {
    token: string;
    secret: string;
    verifiedEmail: string;
    actorEmail?: string | null;
  },
): Promise<IdentityRekeyResult | null> {
  const emailChange = await verifiedEmailChangeFromToken(
    args.token,
    args.secret,
    args.verifiedEmail,
  );
  if (!emailChange) return null;
  return rekeyIdentity(db, emailChange.oldEmail, emailChange.newEmail, {
    accountAlreadyUpdated: true,
    actorEmail: args.actorEmail ?? args.verifiedEmail,
    caller: "email-verification",
  });
}

/**
 * Promotion keys embed the owner email (`from-trace:<encoded-email>:<run>`).
 * Rewriting only `user_id` would hide the row from the new email and insert
 * a duplicate on the next promote.
 */
function rekeyedPromotedDatasetIdempotencyKey(
  current: string | null,
  newEmail: string,
): string | null {
  if (current == null) return null;
  const prefix = "from-trace:";
  if (!current.startsWith(prefix)) return current;
  const rest = current.slice(prefix.length);
  const separator = rest.indexOf(":");
  if (separator < 0) return current;
  return `${prefix}${encodeURIComponent(newEmail)}:${rest.slice(separator + 1)}`;
}

async function rekeyPromotedEvalDatasetKeys(
  db: IdentityRekeyDb,
  oldEmail: string,
  newEmail: string,
  dryRun: boolean | undefined,
): Promise<void> {
  const datasetRows = await db.unsafe(
    `SELECT id, idempotency_key FROM agent_eval_datasets WHERE LOWER(user_id) = LOWER($1) FOR UPDATE`,
    [oldEmail],
  );
  const updates = datasetRows.map((row) => {
    const currentKey =
      typeof row.idempotency_key === "string" ? row.idempotency_key : null;
    return {
      id: row.id,
      previousKey: currentKey,
      nextKey: rekeyedPromotedDatasetIdempotencyKey(currentKey, newEmail),
    };
  });
  const seen = new Set<string>();
  for (const update of updates) {
    if (update.nextKey == null) continue;
    if (seen.has(update.nextKey)) {
      throw new Error(
        "Promoted eval dataset collision detected; no identity data was changed.",
      );
    }
    seen.add(update.nextKey);
  }
  const nextKeys = [...seen];
  if (nextKeys.length > 0 && updates.length > 0) {
    const keyPlaceholders = nextKeys
      .map((_, index) => `$${index + 1}`)
      .join(", ");
    const idPlaceholders = updates
      .map((_, index) => `$${nextKeys.length + 1 + index}`)
      .join(", ");
    const collisionRows = await db.unsafe(
      `SELECT 1 FROM agent_eval_datasets
       WHERE idempotency_key IN (${keyPlaceholders})
         AND id NOT IN (${idPlaceholders})
       LIMIT 1`,
      [...nextKeys, ...updates.map((update) => update.id)],
    );
    if (collisionRows.length) {
      throw new Error(
        "Promoted eval dataset collision detected; no identity data was changed.",
      );
    }
  }
  if (dryRun) return;
  for (const update of updates) {
    if (update.previousKey != null && update.previousKey !== update.nextKey) {
      await db.unsafe(
        `UPDATE agent_eval_datasets SET idempotency_key = NULL WHERE id = $1 AND idempotency_key = $2`,
        [update.id, update.previousKey],
      );
    }
  }
  for (const update of updates) {
    await db.unsafe(
      `UPDATE agent_eval_datasets SET user_id = $1, idempotency_key = $2 WHERE id = $3`,
      [newEmail, update.nextKey, update.id],
    );
  }
}

async function rekeyOAuthGrantOwners(
  db: IdentityRekeyDb,
  oldEmail: string,
  newEmail: string,
  counts: Record<string, number>,
  dryRun: boolean,
): Promise<Set<string>> {
  const handled = new Set<string>();
  for (const table of ["mcp_oauth_codes", "mcp_oauth_refresh_tokens"]) {
    const available = await columns(db, table);
    if (!available.has("owner_email") || !available.has("issued_for_email"))
      continue;
    const rows = await db.unsafe(
      `SELECT owner_email, issued_for_email FROM ${quote(table)} WHERE LOWER(owner_email) = LOWER($1) FOR UPDATE`,
      [oldEmail],
    );
    counts[`${table}.owner_email`] = rows.length;
    counts[`${table}.issued_for_email`] = rows.filter(
      (row) => row.issued_for_email === row.owner_email,
    ).length;
    handled.add(`${table}.owner_email`);
    handled.add(`${table}.issued_for_email`);
    if (dryRun || !rows.length) continue;
    // Invalid or legacy bindings must not become valid merely because the
    // renamed owner happens to match the stored issuance address.
    const updated = await db.unsafe(
      `UPDATE ${quote(table)} SET issued_for_email = CASE WHEN issued_for_email = owner_email THEN $2 ELSE NULL END, owner_email = $2 WHERE LOWER(owner_email) = LOWER($1) RETURNING owner_email`,
      [oldEmail, newEmail],
    );
    if (updated.length !== rows.length)
      throw new Error("OAuth grant ownership changed during email rekey.");
  }
  return handled;
}

/** Run inside the caller's PostgreSQL transaction. It deliberately refuses credential and derived-key stores it cannot safely rewrite. */
export async function rekeyIdentity(
  db: IdentityRekeyDb,
  oldEmailInput: string,
  newEmailInput: string,
  options: {
    dryRun?: boolean;
    actorEmail?: string | null;
    caller?: "cli" | "email-verification";
    accountAlreadyUpdated?: boolean;
    revokeSessions?: boolean;
  } = {},
): Promise<IdentityRekeyResult> {
  const oldEmail = oldEmailInput.trim().toLowerCase();
  const newEmail = newEmailInput.trim().toLowerCase();
  if (
    !oldEmail.includes("@") ||
    !newEmail.includes("@") ||
    oldEmail.toLowerCase() === newEmail.toLowerCase()
  ) {
    throw new Error("Provide two different valid email addresses.");
  }

  // Credential issuance takes this lock for its owner before any row lock,
  // including Personal issuance, which has no membership row to wait on.
  for (const email of [oldEmail, newEmail].sort())
    await db.unsafe(
      `SELECT pg_advisory_xact_lock(hashtextextended($1, 0::bigint))`,
      [identityCredentialLockKey(email)],
    );

  const identityColumns = await assertIdentityColumnsRegistered(db);

  const userColumns = await columns(db, "user");
  if (!userColumns.has("id") || !userColumns.has("email"))
    throw new Error(
      "Better Auth user table is unavailable; no identity data was changed.",
    );
  const membershipColumns = await columns(db, "org_members");
  if (membershipColumns.has("email")) {
    const order = ["org_id", "id"].filter((column) =>
      membershipColumns.has(column),
    );
    if (!order.length) order.push("email");
    // Issuance and offboarding lock membership before credentials. Hold the
    // same fence through every scan, including an initially empty grant store.
    await db.unsafe(
      `SELECT ${quote(membershipColumns.has("id") ? "id" : "email")} FROM "org_members"
       WHERE LOWER("email") = LOWER($1) ORDER BY ${order.map(quote).join(", ")} FOR UPDATE`,
      [oldEmail],
    );
  }
  const users = await db.unsafe(
    `SELECT "id" FROM "user" WHERE LOWER("email") = LOWER($1) FOR UPDATE`,
    [oldEmail],
  );
  let userId: string;
  if (options.accountAlreadyUpdated) {
    const updatedUsers = await db.unsafe(
      `SELECT "id" FROM "user" WHERE LOWER("email") = LOWER($1) FOR UPDATE`,
      [newEmail],
    );
    if (users.length || updatedUsers.length !== 1)
      throw new Error(
        `Expected the Better Auth account to be updated to ${newEmail}; found ${updatedUsers.length}.`,
      );
    userId = String(updatedUsers[0].id);
  } else {
    if (users.length !== 1)
      throw new Error(
        `Expected one Better Auth account for ${oldEmail}; found ${users.length}.`,
      );
    userId = String(users[0].id);
  }
  const collision = await db.unsafe(
    `SELECT "id" FROM "user" WHERE LOWER("email") = LOWER($1) AND "id" <> $2`,
    [newEmail, userId],
  );
  if (collision.length)
    throw new Error(
      `The new email ${newEmail} already belongs to another account.`,
    );

  // Repeat the check under both credential locks, including during preflight.
  const recordsAccount = await checkRetiredDestination(db, newEmail, {
    id: userId,
  });
  const counts: Record<string, number> = {};
  let oauthRevokedCount = 0;
  counts["user.email"] = 1;
  if (!options.dryRun) {
    // The standalone rekey CLI can run before the application has migrated.
    if (!recordsAccount) {
      await db.unsafe(IDENTITY_RETIRED_EMAILS_CREATE_SQL);
      await db.unsafe(RETIRING_ACCOUNT_COLUMN_SQL);
    }
    await db.unsafe(
      `INSERT INTO identity_retired_emails (email, retired_at, retiring_account_id) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO UPDATE
         SET retired_at = GREATEST(identity_retired_emails.retired_at, EXCLUDED.retired_at),
             retiring_account_id = EXCLUDED.retiring_account_id`,
      [oldEmail, Date.now(), userId],
    );
  }
  const handledGrantOwners = await rekeyOAuthGrantOwners(
    db,
    oldEmail,
    newEmail,
    counts,
    options.dryRun === true,
  );
  for (const entry of identityColumns) {
    const entrySchema = entry.schema ?? DEFAULT_DB_SCHEMA;
    const tableRef = formatIdentityTableRef(entrySchema, entry.table);
    const countKey = formatIdentityColumnKey(
      entrySchema,
      entry.table,
      entry.column,
    );
    if (
      (entrySchema === DEFAULT_DB_SCHEMA && entry.table === "user") ||
      entry.emailChange === "retain" ||
      handledGrantOwners.has(countKey)
    )
      continue;
    if (entry.mode === "unsupported-oauth") {
      const oauthColumns = await columns(db, "oauth_tokens");
      if (!oauthColumns.size) continue;
      for (const required of [
        "provider",
        "account_id",
        "owner",
        "tokens",
        "revision",
        "updated_at",
      ])
        if (!oauthColumns.has(required))
          throw new Error(
            `oauth_tokens is missing ${required}; refusing to rekey OAuth ownership.`,
          );
      const oauthRows = await db.unsafe(
        `SELECT provider, account_id, owner, tokens, revision, updated_at FROM public.oauth_tokens WHERE LOWER(owner) = LOWER($1) OR LOWER(owner) = LOWER($2) FOR UPDATE`,
        [oldEmail, `user:${oldEmail}`],
      );
      counts["oauth_tokens.owner"] = oauthRows.length;
      const revokeOAuthRow = async (
        row: Record<string, unknown>,
        reason: unknown,
      ): Promise<void> => {
        oauthRevokedCount++;
        console.error(
          `[identity] revoking unreadable OAuth credential ${String(row.provider)}:${String(row.account_id)} during email rekey`,
          reason,
        );
        if (options.dryRun) return;
        const revoked = await db.unsafe(
          `DELETE FROM public.oauth_tokens WHERE provider = $1 AND account_id = $2 AND owner = $3`,
          [row.provider, row.account_id, row.owner],
        );
        if (revoked.count !== 1)
          throw new Error(
            `OAuth token changed during rekey while revoking ${String(row.provider)}:${String(row.account_id)}.`,
          );
      };
      for (const row of oauthRows) {
        const owner = String(row.owner ?? "");
        const tokenValue = row.tokens;
        if (typeof tokenValue !== "string" || !tokenValue) {
          await revokeOAuthRow(row, new Error("OAuth token payload is empty."));
          continue;
        }
        let credential: Record<string, unknown>;
        try {
          const serialized = isEncryptedSecretValue(tokenValue)
            ? decryptSecretValue(tokenValue)
            : tokenValue;
          const parsed: unknown = JSON.parse(serialized);
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
            throw new Error("OAuth token payload must be an object.");
          credential = parsed as Record<string, unknown>;
        } catch (error) {
          await revokeOAuthRow(row, error);
          continue;
        }
        const lifecycle = credential.oauthLifecycle;
        if (lifecycle !== undefined) {
          if (
            !lifecycle ||
            typeof lifecycle !== "object" ||
            Array.isArray(lifecycle)
          ) {
            await revokeOAuthRow(
              row,
              new Error("Invalid OAuth lifecycle metadata."),
            );
            continue;
          }
          const metadata = lifecycle as Record<string, unknown>;
          const expectedOwner = `user:${oldEmail}`;
          if (
            typeof metadata.owner !== "string" ||
            metadata.owner.toLowerCase() !== expectedOwner.toLowerCase()
          ) {
            await revokeOAuthRow(
              row,
              new Error("OAuth lifecycle owner does not match token owner."),
            );
            continue;
          }
          credential.oauthLifecycle = {
            ...metadata,
            owner: `user:${newEmail.toLowerCase()}`,
          };
        }
        const nextOwner = owner.toLowerCase().startsWith("user:")
          ? `user:${newEmail.toLowerCase()}`
          : newEmail;
        if (!options.dryRun) {
          let nextTokens: string;
          try {
            nextTokens = isEncryptedSecretValue(tokenValue)
              ? encryptSecretValue(JSON.stringify(credential))
              : JSON.stringify(credential);
          } catch (error) {
            await revokeOAuthRow(row, error);
            continue;
          }
          const updated = await db.unsafe(
            `UPDATE public.oauth_tokens SET owner = $1, tokens = $2, revision = GREATEST(COALESCE(revision, 0) + 1, $3), updated_at = $4 WHERE provider = $5 AND account_id = $6 AND owner = $7`,
            [
              nextOwner,
              nextTokens,
              Date.now(),
              Math.floor(Date.now() / 1_000),
              row.provider,
              row.account_id,
              owner,
            ],
          );
          if (updated.count !== 1)
            throw new Error(
              `OAuth token ownership changed during rekey for ${String(row.provider)}:${String(row.account_id)}.`,
            );
        }
      }
      continue;
    }
    const available = await columns(db, entry.table, entrySchema);
    if (!available.size) continue;
    if (!available.has(entry.column))
      throw new Error(
        `Registered identity column ${countKey} is missing; refusing an incomplete rekey.`,
      );
    if (entry.mode === "user-share" && !available.has("principal_type"))
      throw new Error(
        "workspace_app_shares has no principal_type; refusing to rewrite ambiguous grants.",
      );
    if (
      entry.mode === "user-scope" &&
      (!available.has("scope") || !available.has("key"))
    )
      throw new Error(
        "app_secrets schema is not recognized; refusing to rewrite credential scopes.",
      );
    if (entry.mode === "subject" && !available.has("subject_id"))
      throw new Error(
        "identity_subjects is missing subject_id; refusing to rewrite credential subjects.",
      );
    if (entry.mode === "typed-scope" && !available.has("scope_type"))
      throw new Error(
        `${entry.table} is missing scope_type; refusing to rewrite an ambiguous scope id.`,
      );
    if (entry.mode === "custom-scope" && !available.has("scope"))
      throw new Error(
        `${entry.table} is missing scope; refusing to rewrite an ambiguous provider id.`,
      );

    if (entry.mode === "group-json") {
      if (!available.has("id"))
        throw new Error("workspace_user_groups is missing its id column.");
      const groupRows = await db.unsafe(
        `SELECT id, member_emails_json
           FROM workspace_user_groups
          WHERE EXISTS (
            SELECT 1
              FROM jsonb_array_elements_text(member_emails_json::jsonb) AS members(member_email)
             WHERE LOWER(members.member_email) = LOWER($1)
          )`,
        [oldEmail],
      );
      const updates: Array<{ id: unknown; members: string[] }> = [];
      for (const row of groupRows) {
        let members: unknown;
        try {
          members = JSON.parse(String(row.member_emails_json));
        } catch {
          throw new Error(
            `Invalid workspace_user_groups.member_emails_json for row ${String(row.id)}; refusing to alter group access.`,
          );
        }
        if (
          !Array.isArray(members) ||
          members.some((member) => typeof member !== "string")
        )
          throw new Error(
            `Unexpected workspace_user_groups.member_emails_json for row ${String(row.id)}; refusing to alter group access.`,
          );
        if (
          members.some(
            (member) => member.toLowerCase() === oldEmail.toLowerCase(),
          )
        )
          updates.push({ id: row.id, members });
      }
      counts[`${entry.table}.${entry.column}`] = updates.length;
      if (!options.dryRun) {
        for (const { id, members } of updates) {
          const next = [
            ...new Map(
              members.map((member) => {
                const value =
                  member.toLowerCase() === oldEmail.toLowerCase()
                    ? newEmail
                    : member;
                return [value.toLowerCase(), value] as const;
              }),
            ).values(),
          ];
          await db.unsafe(
            `UPDATE workspace_user_groups SET member_emails_json = $1 WHERE id = $2`,
            [JSON.stringify(next), id],
          );
        }
      }
      continue;
    }

    const { sql, args } = predicate(entry, oldEmail);
    const where = `(${sql})`;
    // raw-sql-ok: validated schema, table, and column identifiers
    const rows = await db.unsafe(
      `SELECT COUNT(*)::int AS count FROM ${tableRef} WHERE ${where}`,
      args,
    );
    const count = Number(rows[0]?.count ?? 0);
    counts[countKey] = count;
    if (entry.mode === "subject") {
      const destination = await db.unsafe(
        `SELECT subject_id, EXISTS (SELECT 1 FROM app_secrets WHERE scope = 'user' AND scope_id = s.subject_id) AS holds_secrets FROM identity_subjects s WHERE email = LOWER($1) LIMIT 1`,
        [newEmail],
      );
      const taken = destination.at(0);
      if (taken?.holds_secrets === true)
        throw new Error(
          "Credential subject collision detected; no identity data was changed.",
        );
      if (taken && !options.dryRun)
        await db.unsafe(`DELETE FROM identity_subjects WHERE subject_id = $1`, [
          taken.subject_id,
        ]);
    }
    if (!count) continue;

    if (entry.emailChange === "delete") {
      if (!options.dryRun)
        // raw-sql-ok: validated schema, table, and column identifiers
        await db.unsafe(`DELETE FROM ${tableRef} WHERE ${where}`, args);
    } else if (entry.mode === "user-scope") {
      const destination = await db.unsafe(
        `SELECT 1 FROM app_secrets source JOIN app_secrets target ON target.key = source.key AND target.scope = source.scope WHERE ((source.scope = 'user' AND LOWER(source.scope_id) = LOWER($1)) OR (source.scope = 'workspace' AND LOWER(source.scope_id) = LOWER($2))) AND ((target.scope = 'user' AND LOWER(target.scope_id) = LOWER($3)) OR (target.scope = 'workspace' AND LOWER(target.scope_id) = LOWER($4))) LIMIT 1`,
        [oldEmail, `solo:${oldEmail}`, newEmail, `solo:${newEmail}`],
      );
      if (destination.length)
        throw new Error(
          "Credential scope collision detected; no identity data was changed.",
        );
      if (!options.dryRun)
        await db.unsafe(
          `UPDATE app_secrets SET scope_id = CASE WHEN scope = 'user' THEN $3 ELSE $4 END WHERE ${where}`,
          [...args, newEmail, `solo:${newEmail}`],
        );
    } else if (entry.mode === "subject") {
      if (!options.dryRun)
        await db.unsafe(
          `UPDATE identity_subjects SET email = LOWER($2) WHERE ${where}`,
          [...args, newEmail],
        );
    } else if (entry.mode === "secret-scope") {
      if (!options.dryRun)
        // raw-sql-ok: validated schema, table, and column identifiers
        await db.unsafe(
          `UPDATE ${tableRef} SET ${quote(entry.column)} = CASE WHEN LOWER("secret_scope") = 'user' AND LOWER(${quote(entry.column)}) = LOWER($5) THEN $6 WHEN LOWER("secret_scope") = 'user' THEN $7 WHEN LOWER("secret_scope") = 'workspace' AND LOWER(${quote(entry.column)}) = LOWER($8) THEN $9 ELSE $10 END WHERE ${where}`,
          [
            ...args,
            oldEmail,
            newEmail,
            `user:${newEmail}`,
            `solo:${oldEmail}`,
            `solo:${newEmail}`,
            `workspace:${newEmail}`,
          ],
        );
    } else if (entry.mode === "email-user-id") {
      if (entry.table === "agent_experiment_assignments") {
        const collisionRows = await db.unsafe(
          `SELECT 1 FROM agent_experiment_assignments source JOIN agent_experiment_assignments target ON target.experiment_id = source.experiment_id AND LOWER(target.user_id) = LOWER($2) WHERE LOWER(source.user_id) = LOWER($1) LIMIT 1`,
          [oldEmail, newEmail],
        );
        if (collisionRows.length)
          throw new Error(
            "Experiment assignment collision detected; no identity data was changed.",
          );
      }
      if (
        entry.table === "agent_eval_datasets" &&
        available.has("idempotency_key")
      ) {
        await rekeyPromotedEvalDatasetKeys(
          db,
          oldEmail,
          newEmail,
          options.dryRun,
        );
        continue;
      }
      if (!options.dryRun)
        // raw-sql-ok: validated schema, table, and column identifiers
        await db.unsafe(
          `UPDATE ${tableRef} SET ${quote(entry.column)} = $2 WHERE ${where}`,
          [...args, newEmail],
        );
    } else if (entry.mode === "viewer-consent") {
      const collisions = await db.unsafe(
        `SELECT 1 FROM tool_consents source JOIN tool_consents target ON target.tool_id = source.tool_id AND target.content_hash = source.content_hash AND LOWER(target.viewer_email) = LOWER($2) WHERE LOWER(source.viewer_email) = LOWER($1) LIMIT 1`,
        [oldEmail, newEmail],
      );
      if (collisions.length)
        throw new Error(
          "Extension consent collision detected; no identity data was changed.",
        );
      if (!options.dryRun)
        await db.unsafe(
          `UPDATE tool_consents SET viewer_email = $2 WHERE ${where}`,
          [...args, newEmail],
        );
    } else if (entry.mode === "user-share") {
      // raw-sql-ok: validated schema, table, and column identifiers
      const collisionRows = await db.unsafe(
        `SELECT 1 FROM ${tableRef} source JOIN ${tableRef} target ON target.resource_id = source.resource_id AND target.principal_type = source.principal_type AND LOWER(target.principal_id) = LOWER($2) WHERE source.principal_type = 'user' AND LOWER(source.${quote(entry.column)}) = LOWER($1) LIMIT 1`,
        [...args, newEmail],
      );
      if (collisionRows.length)
        throw new Error(
          "Share grant collision detected; no identity data was changed.",
        );
      if (!options.dryRun)
        // raw-sql-ok: validated schema, table, and column identifiers
        await db.unsafe(
          `UPDATE ${tableRef} SET ${quote(entry.column)} = $2 WHERE ${where}`,
          [...args, newEmail],
        );
    } else if (entry.mode === "state-session") {
      const collisionRows = await db.unsafe(
        `SELECT 1 FROM application_state source JOIN application_state target ON target.key = source.key AND LOWER(target.session_id) = LOWER($2) WHERE LOWER(source.session_id) = LOWER($1) LIMIT 1`,
        [...args, newEmail],
      );
      if (collisionRows.length)
        throw new Error(
          "Application-state key collision detected; no identity data was changed.",
        );
      if (!options.dryRun)
        await db.unsafe(
          `UPDATE application_state SET session_id = $2 WHERE ${where}`,
          [...args, newEmail],
        );
    } else if (entry.mode === "owner") {
      if (!options.dryRun)
        // raw-sql-ok: validated schema, table, and column identifiers
        await db.unsafe(
          `UPDATE ${tableRef} SET ${quote(entry.column)} = CASE WHEN LOWER(${quote(entry.column)}) = LOWER($1) THEN $3 ELSE 'user:' || $3 END WHERE ${where}`,
          [...args, newEmail],
        );
    } else if (entry.mode === "scope-key") {
      if (!options.dryRun)
        // raw-sql-ok: validated schema, table, and column identifiers
        await db.unsafe(
          `UPDATE ${tableRef} SET ${quote(entry.column)} = CASE WHEN LOWER(${quote(entry.column)}) = LOWER($1) THEN $3 ELSE 'user:' || $3 END WHERE ${where}`,
          [...args, newEmail],
        );
    } else {
      if (entry.uniqueWith?.length) {
        const sameKey = entry.uniqueWith
          .map((column) => `target.${quote(column)} = source.${quote(column)}`)
          .join(" AND ");
        // raw-sql-ok: validated schema, table, and column identifiers
        const collisionRows = await db.unsafe(
          `SELECT 1 FROM ${tableRef} source JOIN ${tableRef} target ON ${sameKey} AND LOWER(target.${quote(entry.column)}) = LOWER($2) WHERE LOWER(source.${quote(entry.column)}) = LOWER($1) LIMIT 1`,
          [oldEmail, newEmail],
        );
        if (collisionRows.length)
          throw new Error(
            `${entry.table} key collision detected; no identity data was changed.`,
          );
      }
      if (!options.dryRun) {
        // raw-sql-ok: validated schema, table, and column identifiers
        const update = await db.unsafe(
          `UPDATE ${tableRef} SET ${quote(entry.column)} = $${args.length + 1} WHERE ${where}`,
          [...args, newEmail],
        );
        counts[countKey] = update.count ?? count;
      }
    }
  }

  const settingsColumns = await columns(db, "settings");
  if (settingsColumns.size) {
    if (!settingsColumns.has("key"))
      throw new Error(
        "settings table schema is not recognized; refusing to rewrite user setting keys.",
      );
    const fromPrefix = `u:${oldEmail}:`;
    const toPrefix = `u:${newEmail.toLowerCase()}:`;
    const found = await db.unsafe(
      `SELECT COUNT(*)::int AS count FROM settings WHERE LOWER(LEFT("key", LENGTH($1))) = LOWER($1)`,
      [fromPrefix],
    );
    const count = Number(found[0]?.count ?? 0);
    counts["settings.key"] = count;
    const conflict = await db.unsafe(
      `SELECT 1 FROM settings WHERE LOWER(LEFT("key", LENGTH($1))) = LOWER($1) LIMIT 1`,
      [toPrefix],
    );
    if (count && conflict.length)
      throw new Error(
        "Settings key collision detected; no identity data was changed.",
      );
    if (count && !options.dryRun)
      await db.unsafe(
        `UPDATE settings SET "key" = $1 || SUBSTRING("key" FROM LENGTH($2) + 1) WHERE LOWER(LEFT("key", LENGTH($2))) = LOWER($2)`,
        [toPrefix, fromPrefix],
      );

    const featureFlagRows = await db.unsafe(
      `SELECT key, value FROM settings WHERE key LIKE 'feature-flag:%' OR key LIKE 'o:%:feature-flag:%' FOR UPDATE`,
    );
    const flagUpdates: Array<{ key: string; value: string }> = [];
    for (const row of featureFlagRows) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(String(row.value));
      } catch (error) {
        throw new Error(
          `Invalid feature-flag settings JSON at ${String(row.key)}; refusing to alter targeting identities.`,
          { cause: error },
        );
      }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
        throw new Error(
          `Unexpected feature-flag settings value at ${String(row.key)}; refusing to alter targeting identities.`,
        );
      const rules = parsed as Record<string, unknown>;
      if (
        (rules.emails !== undefined &&
          (!Array.isArray(rules.emails) ||
            rules.emails.some((email) => typeof email !== "string"))) ||
        (rules.updatedBy !== undefined &&
          rules.updatedBy !== null &&
          typeof rules.updatedBy !== "string")
      )
        throw new Error(
          `Unexpected feature-flag targeting fields at ${String(row.key)}; refusing to alter targeting identities.`,
        );
      const emails = Array.isArray(rules.emails)
        ? (rules.emails as string[])
        : undefined;
      const hasOldTarget =
        emails?.some(
          (email) => email.toLowerCase() === oldEmail.toLowerCase(),
        ) ?? false;
      const hasOldUpdater =
        typeof rules.updatedBy === "string" &&
        rules.updatedBy.toLowerCase() === oldEmail.toLowerCase();
      if (!hasOldTarget && !hasOldUpdater) continue;
      const next = {
        ...rules,
        ...(emails
          ? {
              emails: [
                ...new Map(
                  emails.map((email) => {
                    const value =
                      email.toLowerCase() === oldEmail.toLowerCase()
                        ? newEmail.toLowerCase()
                        : email.toLowerCase();
                    return [value, value] as const;
                  }),
                ).values(),
              ],
            }
          : {}),
        ...(hasOldUpdater ? { updatedBy: newEmail.toLowerCase() } : {}),
      };
      flagUpdates.push({ key: String(row.key), value: JSON.stringify(next) });
    }
    counts["feature_flag_targeting"] = flagUpdates.length;
    if (!options.dryRun)
      for (const row of flagUpdates)
        await db.unsafe(`UPDATE settings SET value = $1 WHERE key = $2`, [
          row.value,
          row.key,
        ]);
  }

  const registeredOwnerEmailTables = new Set(
    identityColumns
      .filter(({ column }) => column === "owner_email")
      .map(({ schema, table }) => `${schema ?? DEFAULT_DB_SCHEMA}.${table}`),
  );
  const sweepSettingsKeys = identityColumns
    .map((entry) => entry.schema)
    .filter((s): s is string => typeof s === "string" && s.length > 0)
    .map((s) => `${DATABASE_IDENTITY_SETTING_KEY}:${s}`);
  if (settingsColumns.has("key")) {
    const ownedRows = await db.unsafe(
      `SELECT key FROM public.settings WHERE key LIKE $1 OR key LIKE $2`,
      [
        `${IDENTITY_COLUMNS_SETTING_PREFIX}%`,
        `${DATABASE_IDENTITY_SETTING_KEY}:%`,
      ],
    );
    for (const row of ownedRows) {
      if (typeof row.key === "string") sweepSettingsKeys.push(row.key);
    }
  }
  const ownedSchemasForSweep =
    extractOwnedSchemasFromSettingsKeys(sweepSettingsKeys);
  const dynamicOwnerColumns = filterOwnedIdentitySchemaRows(
    await db.unsafe(
      `SELECT c.table_schema, c.table_name, c.data_type, c.udt_name
       FROM information_schema.columns c
       INNER JOIN information_schema.tables t
         ON t.table_schema = c.table_schema
        AND t.table_name = c.table_name
        AND t.table_type = 'BASE TABLE'
       WHERE c.table_schema NOT IN ('information_schema', 'drizzle')
         AND LEFT(c.table_schema, 3) <> 'pg_'
         AND c.column_name = 'owner_email'
       ORDER BY c.table_schema, c.table_name`,
    ),
    ownedSchemasForSweep,
  );
  for (const column of dynamicOwnerColumns) {
    const schema =
      typeof column.table_schema === "string" && column.table_schema
        ? column.table_schema
        : DEFAULT_DB_SCHEMA;
    const table = String(column.table_name);
    const fullTable = `${schema}.${table}`;
    if (
      registeredOwnerEmailTables.has(fullTable) ||
      (schema === DEFAULT_DB_SCHEMA &&
        (table === "agent_audit_log" || table === "tool_history"))
    )
      continue;
    if (
      !["text", "character varying", "character"].includes(
        String(column.data_type),
      ) &&
      String(column.udt_name) !== "citext"
    )
      throw new Error(
        `Unsupported ${formatIdentityColumnKey(schema, table, "owner_email")} type ${String(column.data_type)}; refusing an incomplete identity rekey.`,
      );
    const tableRef = formatIdentityTableRef(schema, table);
    const countKey = formatIdentityColumnKey(schema, table, "owner_email");
    const ownerColumn = quote("owner_email");
    // raw-sql-ok: validated schema and table identifiers
    const rows = await db.unsafe(
      `SELECT COUNT(*)::int AS count FROM ${tableRef} WHERE LOWER(${ownerColumn}) = LOWER($1)`,
      [oldEmail],
    );
    const count = Number(rows[0]?.count ?? 0);
    counts[countKey] = count;
    if (count && !options.dryRun)
      // raw-sql-ok: validated schema and table identifiers
      await db.unsafe(
        `UPDATE ${tableRef} SET ${ownerColumn} = $1 WHERE LOWER(${ownerColumn}) = LOWER($2)`,
        [newEmail, oldEmail],
      );
  }

  if (!options.dryRun && !options.accountAlreadyUpdated) {
    const updateUser = await db.unsafe(
      `UPDATE "user" SET "email" = $1 WHERE "id" = $2 AND LOWER("email") = LOWER($3)`,
      [newEmail, userId, oldEmail],
    );
    if (updateUser.count !== 1)
      throw new Error(
        "Better Auth account changed during rekey; transaction aborted.",
      );
  }
  const sessionUser = sessionUserColumn(await columns(db, "session"));
  let sessionCount = 0;
  if (sessionUser) {
    if (options.dryRun && options.revokeSessions !== false) {
      const found = await db.unsafe(
        `SELECT COUNT(*)::int AS count FROM "session" WHERE ${quote(sessionUser)} = $1`,
        [userId],
      );
      sessionCount = Number(found[0]?.count ?? 0);
    } else if (!options.dryRun && options.revokeSessions !== false) {
      const revoked = await db.unsafe(
        `DELETE FROM "session" WHERE ${quote(sessionUser)} = $1`,
        [userId],
      );
      sessionCount = revoked.count ?? 0;
    }
  }

  if (!options.dryRun) await db.unsafe(AGENT_AUDIT_LOG_CREATE_SQL);
  if (!options.dryRun)
    await db.unsafe(
      `INSERT INTO agent_audit_log (id, created_at, action, caller, actor_kind, actor_email, target_type, target_id, status, summary, input, owner_email, visibility) VALUES ($1, $2, 'identity.rekeyed', $3, $4, $5, 'identity', $6, 'success', $7, $8, $6, 'private')`,
      [
        randomUUID(),
        Date.now(),
        options.caller ?? "cli",
        options.actorEmail ? "user" : "system",
        options.actorEmail ?? null,
        newEmail,
        `Identity rekeyed from ${oldEmail} to ${newEmail}.`,
        JSON.stringify({ oldEmail, newEmail }),
      ],
    );
  return { counts, sessionCount, oauthRevokedCount };
}

export const identityRekeySupportedTables = OPTIONAL_TABLES;
