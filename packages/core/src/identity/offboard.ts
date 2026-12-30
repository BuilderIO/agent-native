import { randomUUID } from "node:crypto";

import { ensureAuditTables } from "../audit/store.js";
import type { DbExec } from "../db/client.js";
import { DEFAULT_DB_SCHEMA } from "../db/schema-name.js";
import { DATABASE_IDENTITY_SETTING_KEY } from "../server/database-identity.js";
import {
  IDENTITY_COLUMNS_SETTING_PREFIX,
  IDENTITY_SCHEMA_COLUMNS_QUERY,
  extractOwnedSchemasFromSettingsKeys,
  filterOwnedIdentitySchemaRows,
  formatIdentityColumnKey,
  formatIdentityTableRef,
  parsePersistedIdentityColumnsRows,
  resolveIdentityColumns,
  sessionUserColumn,
  type AppIdentityColumn,
  type IdentityColumn,
} from "./rekey.js";
import { identityCredentialLockKey } from "./retired-emails.js";

export type OffboardMemberOptions = {
  transferTo: string;
  orgId?: string | null;
  actorEmail?: string;
  /** Keep a Deactivated record of the org membership; requires `orgId`. */
  deactivate?: boolean;
};

export type OffboardMemberResult = {
  removedMemberships: number;
  removedAppRoles: number;
  transferredRows: number;
  revokedSessions: number;
};

export type OffboardPrepareHook = (input: {
  email: string;
  transferTo: string;
  orgId: string | null;
}) => Promise<void>;

const prepareHooks = new Set<OffboardPrepareHook>();

/**
 * Runs before offboarding starts, for work outside the database such as an
 * external account. Throwing refuses the offboard.
 */
export function registerOffboardPrepareHook(
  hook: OffboardPrepareHook,
): () => void {
  prepareHooks.add(hook);
  return () => {
    prepareHooks.delete(hook);
  };
}

const quote = (identifier: string) => `"${identifier.replaceAll('"', '""')}"`;

const ATTRIBUTION_COLUMNS = new Set([
  "created_by",
  "updated_by",
  "invited_by",
  "author_email",
  "actor_email",
]);

/**
 * What offboarding does to one registered column. App declarations state it;
 * framework entries derive it from their mode. `separate` columns have a
 * dedicated step in offboardMember (owner sweep, groups, OAuth, roles,
 * memberships) instead of the generic loop. An `owner_email` column with a
 * non-transfer policy (credentials, grants) leaves the owner sweep for it.
 */
function offboardAction(
  entry: IdentityColumn,
): "transfer" | "delete" | "revoke" | "retain" | "separate" {
  if (entry.column === "owner_email")
    return entry.offboard && entry.offboard !== "transfer"
      ? entry.offboard
      : "separate";
  if (entry.offboard) return entry.offboard;
  if (
    entry.table === "user" ||
    entry.mode === "group-json" ||
    entry.mode === "unsupported-oauth" ||
    entry.mode === "subject" ||
    entry.table === "org_members" ||
    entry.table === "app_member_roles" ||
    entry.table === "workspace_connection_grants"
  )
    return "separate";
  if (ATTRIBUTION_COLUMNS.has(entry.column)) return "retain";
  switch (entry.mode) {
    case "user-share":
    case "viewer-consent":
    case "user-scope":
    case "secret-scope":
    case "state-session":
      return "delete";
    case "email-user-id":
    case "owner":
    case "typed-scope":
    case "custom-scope":
    case "scope-key":
      return "transfer";
    default:
      return "retain";
  }
}

export async function offboardMember(
  db: DbExec,
  email: string,
  options: OffboardMemberOptions,
): Promise<OffboardMemberResult> {
  const oldEmail = email.trim().toLowerCase();
  const transferTo = options.transferTo.trim().toLowerCase();
  if (!oldEmail || !transferTo || oldEmail === transferTo)
    throw new Error(
      "A different successor is required before offboarding a member",
    );
  if (options.deactivate && !options.orgId?.trim())
    throw new Error("Deactivating a member requires an organization");

  await ensureAuditTables();
  for (const hook of prepareHooks)
    await hook({
      email: oldEmail,
      transferTo,
      orgId: options.orgId?.trim() || null,
    });

  const run = async (tx: DbExec): Promise<OffboardMemberResult> => {
    const orgId = options.orgId?.trim() || null;
    // Personal issuance has no membership row to wait on; this lock makes an
    // in-flight issuer commit before the sweep or find its grant swept.
    await tx.execute({
      sql: "SELECT pg_advisory_xact_lock(hashtextextended(?, 0::bigint))",
      args: [identityCredentialLockKey(oldEmail)],
    });
    const successor = await tx.execute({
      sql: orgId
        ? `SELECT 1 FROM org_members
             WHERE org_id = ? AND LOWER(email) = ?
               AND federation_removal_pending_at IS NULL
             LIMIT 1`
        : `SELECT 1 FROM "user" WHERE LOWER("email") = ? LIMIT 1`,
      args: orgId ? [orgId, transferTo] : [transferTo],
    });
    if (successor.rows.length === 0)
      throw new Error(
        orgId
          ? "Transfer target must be an active member of the organization"
          : "Transfer target does not exist",
      );

    // An earlier issuer may also prepare its credential tables. Take the
    // authoritative schema snapshot only after its membership fence releases.
    await tx.execute({
      sql: `SELECT id FROM org_members WHERE LOWER(email) = ?${orgId ? " AND org_id = ?" : ""}
            ORDER BY org_id, id FOR UPDATE`,
      args: orgId ? [oldEmail, orgId] : [oldEmail],
    });

    // raw-sql-ok: this imported fragment contains only the fixed schema query shared with rekey.
    const schema = await tx.execute(IDENTITY_SCHEMA_COLUMNS_QUERY);
    const tableColumns = new Map<
      string,
      { schema: string; table: string; columns: Set<string> }
    >();
    for (const row of schema.rows) {
      const tableSchema =
        typeof row.table_schema === "string" && row.table_schema
          ? row.table_schema
          : DEFAULT_DB_SCHEMA;
      const table = String(row.table_name ?? "");
      const column = String(row.column_name ?? "");
      if (!table || !column) continue;
      const key = `${tableSchema}.${table}`;
      const existing = tableColumns.get(key) ?? {
        schema: tableSchema,
        table,
        columns: new Set<string>(),
      };
      existing.columns.add(column);
      tableColumns.set(key, existing);
    }
    const publicCols = (table: string): Set<string> | undefined =>
      tableColumns.get(`${DEFAULT_DB_SCHEMA}.${table}`)?.columns;

    let persisted: AppIdentityColumn[] = [];
    const ownedKeys: string[] = [];
    const settingsCols = publicCols("settings");
    if (settingsCols?.has("key") && settingsCols.has("value")) {
      const settingsRes = await tx.execute({
        sql: `SELECT key, value FROM public.settings WHERE key LIKE ? OR key LIKE ?`,
        args: [
          `${IDENTITY_COLUMNS_SETTING_PREFIX}%`,
          `${DATABASE_IDENTITY_SETTING_KEY}:%`,
        ],
      });
      const settingsRows = settingsRes.rows as Array<Record<string, unknown>>;
      const policyRows = settingsRows.filter((row) =>
        String(row.key ?? "").startsWith(IDENTITY_COLUMNS_SETTING_PREFIX),
      );
      persisted = parsePersistedIdentityColumnsRows(policyRows);
      for (const row of settingsRows) ownedKeys.push(String(row.key ?? ""));
    }
    const ownedSchemas = extractOwnedSchemasFromSettingsKeys(ownedKeys);
    const ownedSchemaRows = filterOwnedIdentitySchemaRows(
      schema.rows as Array<Record<string, unknown>>,
      ownedSchemas,
    );
    const identityColumns = resolveIdentityColumns(ownedSchemaRows, persisted);
    for (const key of [...tableColumns.keys()]) {
      const info = tableColumns.get(key);
      if (
        info &&
        info.schema !== DEFAULT_DB_SCHEMA &&
        !info.schema.startsWith("app_") &&
        !ownedSchemas.has(info.schema)
      ) {
        tableColumns.delete(key);
      }
    }

    // A member removal scoped to one organization must not touch
    // account-owned rows from another organization (or personal mode).
    // Tables with no way to find the organization's rows are skipped (null).
    const orgPredicate = (
      entry: IdentityColumn,
      columns: Set<string>,
    ): { sql: string; args: unknown[] } | null => {
      if (!orgId) return { sql: "", args: [] };
      const entrySchema = entry.schema ?? DEFAULT_DB_SCHEMA;
      const scope = entry.orgScope;
      if (!scope)
        return columns.has("org_id")
          ? { sql: ` AND "org_id" = ?`, args: [orgId] }
          : null;
      if (!columns.has(scope.column))
        throw new Error(
          `${formatIdentityColumnKey(entrySchema, entry.table, scope.column)} is missing; refusing an offboard that cannot be limited to the organization.`,
        );
      if (!("references" in scope))
        return { sql: ` AND ${quote(scope.column)} = ?`, args: [orgId] };
      const { table, column, orgColumn } = scope.references;
      const refSchema = scope.references.schema ?? entrySchema;
      const referenced = tableColumns.get(`${refSchema}.${table}`)?.columns;
      if (!referenced?.has(column) || !referenced.has(orgColumn))
        throw new Error(
          `${formatIdentityColumnKey(refSchema, table, `${column}/${orgColumn}`)} is missing; refusing an offboard that cannot be limited to the organization.`,
        );
      // raw-sql-ok: validated schema, table, and column identifiers
      return {
        sql: ` AND ${quote(scope.column)} IN (SELECT ${quote(column)} FROM ${formatIdentityTableRef(refSchema, table)} WHERE ${quote(orgColumn)} = ?)`,
        args: [orgId],
      };
    };

    // Workspace connections migrate only in apps that mount them, so a
    // database without the table has no grants to revoke.
    if (publicCols("workspace_connection_grants")) {
      await tx.execute({
        sql: `DELETE FROM workspace_connection_grants
            WHERE (LOWER(owner_email) = ? OR LOWER(granted_by_email) = ?)${
              orgId ? " AND org_id = ?" : ""
            }`,
        args: orgId ? [oldEmail, oldEmail, orgId] : [oldEmail, oldEmail],
      });
    }

    const ownerEntries = new Map<string, IdentityColumn>();
    for (const entry of identityColumns) {
      if (entry.column === "owner_email") {
        const entrySchema = entry.schema ?? DEFAULT_DB_SCHEMA;
        ownerEntries.set(`${entrySchema}.${entry.table}`, {
          ...entry,
          schema: entrySchema,
        });
      }
    }
    for (const [fullTable, info] of tableColumns) {
      if (info.columns.has("owner_email") && !ownerEntries.has(fullTable)) {
        ownerEntries.set(fullTable, {
          schema: info.schema,
          table: info.table,
          column: "owner_email",
        });
      }
    }
    let transferredRows = 0;
    for (const [fullTable, entry] of ownerEntries) {
      const entrySchema = entry.schema ?? DEFAULT_DB_SCHEMA;
      if (
        !/^[A-Za-z0-9_]+$/.test(entrySchema) ||
        !/^[A-Za-z0-9_]+$/.test(entry.table) ||
        (entrySchema === DEFAULT_DB_SCHEMA &&
          (entry.table === "agent_audit_log" ||
            entry.table === "tool_history" ||
            entry.table === "workspace_connection_grants")) ||
        (entry.offboard && entry.offboard !== "transfer")
      )
        continue;
      const columns = tableColumns.get(fullTable)?.columns ?? new Set<string>();
      if (!columns.has(entry.column)) continue;
      const scope = orgPredicate(entry, columns);
      if (!scope) continue;
      const tableRef = formatIdentityTableRef(entrySchema, entry.table);
      // raw-sql-ok: validated schema and table identifiers
      const result = await tx.execute({
        sql: `UPDATE ${tableRef} SET ${quote(entry.column)} = ? WHERE LOWER("owner_email") = ?${scope.sql}`,
        args: [transferTo, oldEmail, ...scope.args],
      });
      transferredRows += result.rowsAffected;
    }

    const cleanupCounts: Record<string, number> = {};
    const hasGroups = publicCols("workspace_user_groups") ?? new Set();
    if (
      hasGroups.has("id") &&
      hasGroups.has("member_emails_json") &&
      (!orgId || hasGroups.has("org_id"))
    ) {
      const groupRows = await tx.execute({
        sql: `SELECT "id", "member_emails_json" FROM workspace_user_groups${
          orgId && hasGroups.has("org_id") ? ` WHERE "org_id" = ?` : ""
        }`,
        args: orgId && hasGroups.has("org_id") ? [orgId] : [],
      });
      for (const row of groupRows.rows) {
        let members: unknown;
        try {
          members = JSON.parse(String(row.member_emails_json ?? "[]"));
        } catch {
          throw new Error(
            `Invalid workspace_user_groups.member_emails_json for ${String(row.id)}`,
          );
        }
        if (
          !Array.isArray(members) ||
          members.some((member) => typeof member !== "string")
        ) {
          throw new Error(
            `Unexpected workspace_user_groups.member_emails_json for ${String(row.id)}`,
          );
        }
        const next = members.filter(
          (member) => member.toLowerCase() !== oldEmail,
        );
        if (next.length !== members.length) {
          await tx.execute({
            sql: `UPDATE workspace_user_groups SET member_emails_json = ? WHERE id = ?`,
            args: [JSON.stringify(next), row.id],
          });
        }
      }
    }

    for (const entry of identityColumns) {
      const entrySchema = entry.schema ?? DEFAULT_DB_SCHEMA;
      const columns = tableColumns.get(
        `${entrySchema}.${entry.table}`,
      )?.columns;
      if (!columns?.has(entry.column)) continue;
      const action = offboardAction(entry);
      if (action === "retain" || action === "separate") continue;
      const scope = orgPredicate(entry, columns);
      if (!scope) continue;
      const column = quote(entry.column);
      const tableRef = formatIdentityTableRef(entrySchema, entry.table);
      const countKey = formatIdentityColumnKey(
        entrySchema,
        entry.table,
        entry.column,
      );
      let result: { rowsAffected: number };
      if (action === "delete") {
        const match =
          entry.mode === "user-share" && columns.has("principal_type")
            ? {
                sql: `LOWER(${column}) = ? AND principal_type = 'user'`,
                args: [oldEmail],
              }
            : entry.mode === "user-scope"
              ? {
                  sql: `LOWER("scope") = 'user' AND LOWER(${column}) = ?`,
                  args: [oldEmail],
                }
              : entry.mode === "secret-scope"
                ? {
                    sql: `LOWER("secret_scope") = 'user' AND LOWER(${column}) IN (?, ?)`,
                    args: [oldEmail, `user:${oldEmail}`],
                  }
                : { sql: `LOWER(${column}) = ?`, args: [oldEmail] };
        // raw-sql-ok: validated schema, table, and column identifiers
        result = await tx.execute({
          sql: `DELETE FROM ${tableRef} WHERE ${match.sql}${scope.sql}`,
          args: [...match.args, ...scope.args],
        });
      } else if (action === "revoke") {
        if (!columns.has("revoked_at"))
          throw new Error(
            `${entry.table}.revoked_at is missing; refusing an offboard that cannot revoke ${entry.table} credentials.`,
          );
        // raw-sql-ok: validated schema, table, and column identifiers
        result = await tx.execute({
          sql: `UPDATE ${tableRef} SET "revoked_at" = ?
                WHERE LOWER(${column}) = ? AND "revoked_at" IS NULL${scope.sql}`,
          args: [Date.now(), oldEmail, ...scope.args],
        });
      } else if (
        entry.mode === "owner" ||
        entry.mode === "typed-scope" ||
        entry.mode === "custom-scope" ||
        entry.mode === "scope-key"
      ) {
        const scopePredicate =
          entry.mode === "typed-scope"
            ? `LOWER("scope_type") = 'user' AND `
            : entry.mode === "custom-scope"
              ? `LOWER("scope") = 'user' AND `
              : "";
        // raw-sql-ok: validated schema, table, and column identifiers
        result = await tx.execute({
          sql: `UPDATE ${tableRef}
                SET ${column} = CASE
                  WHEN LOWER(${column}) = ? THEN ?
                  ELSE 'user:' || ?
                END
                WHERE ${scopePredicate}(LOWER(${column}) = ? OR LOWER(${column}) = ?)${scope.sql}`,
          args: [
            oldEmail,
            transferTo,
            transferTo,
            oldEmail,
            `user:${oldEmail}`,
            ...scope.args,
          ],
        });
        transferredRows += result.rowsAffected;
      } else {
        // raw-sql-ok: validated schema, table, and column identifiers
        result = await tx.execute({
          sql: `UPDATE ${tableRef} SET ${column} = ?
                WHERE LOWER(${column}) = ?${scope.sql}`,
          args: [transferTo, oldEmail, ...scope.args],
        });
        transferredRows += result.rowsAffected;
      }
      if (result.rowsAffected > 0) {
        cleanupCounts[countKey] = result.rowsAffected;
      }
    }

    const oauthColumns = publicCols("oauth_tokens");
    if (!orgId && oauthColumns?.has("owner")) {
      const revoked = await tx.execute({
        sql: `DELETE FROM oauth_tokens
              WHERE LOWER(owner) = ? OR LOWER(owner) = ?`,
        args: [oldEmail, `user:${oldEmail}`],
      });
      if (revoked.rowsAffected > 0)
        cleanupCounts["oauth_tokens.owner"] = revoked.rowsAffected;
    }
    const roles = publicCols("app_member_roles")
      ? await tx.execute({
          sql: `DELETE FROM app_member_roles WHERE LOWER(email) = ?${
            orgId ? " AND org_id = ?" : ""
          }`,
          args: orgId ? [oldEmail, orgId] : [oldEmail],
        })
      : { rowsAffected: 0 };
    let revokeSessions = true;
    if (orgId) {
      const remainingMemberships = await tx.execute({
        sql: `SELECT COUNT(*) AS count FROM org_members
              WHERE LOWER(email) = ? AND org_id <> ?
                AND federation_removal_pending_at IS NULL`,
        args: [oldEmail, orgId],
      });
      revokeSessions =
        Number((remainingMemberships.rows[0] as any)?.count ?? 0) === 0;
    }
    const sessionUser = sessionUserColumn(publicCols("session") ?? new Set());
    const sessions =
      revokeSessions && sessionUser
        ? await tx.execute({
            sql: `DELETE FROM "session" WHERE ${quote(sessionUser)} IN
                (SELECT id FROM "user" WHERE LOWER("email") = ?)`,
            args: [oldEmail],
          })
        : { rowsAffected: 0 };
    if (options.deactivate && orgId) {
      // Every grant reads only 'pending' invitation rows, so this record confers nothing.
      await tx.execute({
        sql: `UPDATE org_invitations SET status = 'canceled'
              WHERE org_id = ? AND LOWER(email) = ? AND status = 'pending'`,
        args: [orgId, oldEmail],
      });
      // A repeated removal keeps the first record; replacing it would lose it once the
      // membership row it is copied from is gone.
      await tx.execute({
        sql: `INSERT INTO org_invitations (id, org_id, email, invited_by, created_at, status, role)
              SELECT ?, m.org_id, ?, ?, ?, 'deactivated', m.role FROM org_members m
              WHERE m.org_id = ? AND LOWER(m.email) = ?
                AND NOT EXISTS (
                  SELECT 1 FROM org_invitations d
                  WHERE d.org_id = m.org_id AND LOWER(d.email) = ?
                    AND d.status = 'deactivated'
                )
              LIMIT 1`,
        args: [
          randomUUID(),
          oldEmail,
          options.actorEmail ?? "system",
          Date.now(),
          orgId,
          oldEmail,
          oldEmail,
        ],
      });
    }
    const hasSecrets = Boolean(publicCols("app_secrets"));
    const hasSubjects = Boolean(publicCols("identity_subjects"));
    if (revokeSessions && hasSecrets)
      await tx.execute({
        sql: `DELETE FROM app_secrets WHERE scope = 'user' AND LOWER(scope_id) = ?`,
        args: [oldEmail],
      });
    if (revokeSessions && hasSecrets && hasSubjects)
      await tx.execute({
        sql: `DELETE FROM app_secrets WHERE scope = 'user'
                AND scope_id IN (SELECT subject_id FROM identity_subjects WHERE email = ?)`,
        args: [oldEmail],
      });
    if (revokeSessions && hasSubjects)
      await tx.execute({
        sql: `DELETE FROM identity_subjects WHERE email = ?`,
        args: [oldEmail],
      });
    const memberships = await tx.execute({
      sql: `DELETE FROM org_members WHERE LOWER(email) = ?${
        orgId ? " AND org_id = ?" : ""
      }`,
      args: orgId ? [oldEmail, orgId] : [oldEmail],
    });
    const counts = {
      removedMemberships: memberships.rowsAffected,
      removedAppRoles: roles.rowsAffected,
      transferredRows,
      revokedSessions: sessions.rowsAffected,
    };
    await tx.execute({
      sql: `INSERT INTO agent_audit_log
        (id, created_at, action, caller, actor_kind, actor_email, org_id,
         target_type, target_id, status, summary, input, owner_email, visibility)
        VALUES (?, ?, 'org.member.offboarded', ?, ?, ?, ?,
                'identity', ?, 'success', ?, ?, ?, 'org')`,
      args: [
        randomUUID(),
        Date.now(),
        options.actorEmail ?? "system",
        options.actorEmail ? "user" : "system",
        options.actorEmail ?? null,
        orgId,
        oldEmail,
        `Offboarded ${oldEmail} and transferred ownership to ${transferTo}.`,
        JSON.stringify({ oldEmail, transferTo, counts, cleanupCounts }),
        transferTo,
      ],
    });
    return counts;
  };
  if (!db.transaction)
    throw new Error("Interactive transactions are unavailable");
  return db.transaction(run);
}
