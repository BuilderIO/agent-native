import { readFileSync } from "node:fs";

import { SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import { auditStore, getAuditEventById } from "../audit/store.js";
import type { DbExec } from "../db/client.js";
import { withMcpCredentialIssuance } from "../mcp/credential-issuance.js";
import {
  decryptSecretValue,
  encryptSecretValue,
  isEncryptedSecretValue,
} from "../secrets/crypto.js";
import { IDENTITY_REKEYS_CREATE_SQL } from "./rekey-ledger.js";
import {
  __resetIdleIdentityRekeyProbeCacheForTests,
  beginIdentityRekey,
  executeIdentityRekey,
  failIdentityRekey,
  IDENTITY_REKEY_COLUMNS,
  rekeyIdentity,
  rekeyIdentityAfterEmailVerification,
  resumePendingIdentityRekeys,
} from "./rekey.js";
import { IDENTITY_RETIRED_EMAILS_CREATE_SQL } from "./retired-emails.js";

const issuanceDb = vi.hoisted(() => ({
  exec: undefined as DbExec | undefined,
}));
vi.mock("../db/client.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../db/client.js")>();
  return { ...actual, getDbExec: () => issuanceDb.exec ?? actual.getDbExec() };
});

function issuanceExecutor(
  pg: Awaited<ReturnType<typeof createTestPglite>>,
): DbExec {
  const wrap = (client: {
    query(sql: string, args?: unknown[]): Promise<any>;
  }): DbExec => ({
    async execute(query) {
      const statement =
        typeof query === "string" ? { sql: query, args: [] } : query;
      let index = 0;
      const result = await client.query(
        statement.sql.replace(/\?/g, () => `$${++index}`),
        statement.args,
      );
      return {
        rows: result.rows,
        rowsAffected: result.affectedRows ?? result.rowCount ?? 0,
      };
    },
  });
  return {
    ...wrap(pg.db),
    transaction: (run) => pg.db.transaction((tx) => run(wrap(tx))),
  };
}

async function seedIssuance(pg: Awaited<ReturnType<typeof createTestPglite>>) {
  await seed(pg);
  await pg.exec(`
    ALTER TABLE org_members ADD COLUMN org_id TEXT;
    ALTER TABLE org_members ADD COLUMN role TEXT;
    ALTER TABLE org_members ADD COLUMN federation_removal_pending_at BIGINT;
    UPDATE org_members SET org_id = 'org-1', role = 'member';
    CREATE TABLE organizations (id TEXT PRIMARY KEY, identity_authority TEXT, identity_id TEXT);
    INSERT INTO organizations VALUES ('org-1', NULL, NULL);
    CREATE TABLE mcp_oauth_refresh_tokens (id TEXT PRIMARY KEY, owner_email TEXT, issued_for_email TEXT, org_id TEXT);
  `);
}

function dbAdapter(
  db: {
    query: (sql: string, args?: unknown[]) => Promise<any>;
  },
  calls?: Array<{ sql: string; args: unknown[] }>,
) {
  return {
    async unsafe(sql: string, args: unknown[] = []) {
      calls?.push({ sql, args });
      const result = await db.query(sql, args);
      const rows = result.rows as Array<Record<string, unknown>> & {
        count?: number;
      };
      rows.count = result.affectedRows ?? result.rowCount ?? 0;
      return rows;
    },
  };
}

async function seed(db: Awaited<ReturnType<typeof createTestPglite>>) {
  await db.exec(`
    CREATE TABLE "user" (id TEXT PRIMARY KEY, email TEXT UNIQUE);
    CREATE TABLE "session" (id TEXT PRIMARY KEY, "userId" TEXT);
    CREATE TABLE org_members (id TEXT PRIMARY KEY, email TEXT);
    CREATE TABLE org_invitations (id TEXT PRIMARY KEY, email TEXT, invited_by TEXT);
    CREATE TABLE app_member_roles (id TEXT PRIMARY KEY, email TEXT, updated_by TEXT);
    CREATE TABLE app_permission_overrides (id TEXT PRIMARY KEY, updated_by TEXT);
    CREATE TABLE workspace_connections (id TEXT PRIMARY KEY, owner_email TEXT);
    CREATE TABLE workspace_connection_grants (id TEXT PRIMARY KEY, owner_email TEXT, granted_by_email TEXT);
    CREATE TABLE usage_alert_rules (id TEXT PRIMARY KEY, owner_email TEXT);
    CREATE TABLE tools (id TEXT PRIMARY KEY, owner_email TEXT);
    CREATE TABLE tool_data (id TEXT PRIMARY KEY, owner_email TEXT, scope_key TEXT);
    CREATE TABLE tool_hidden_extensions (id TEXT PRIMARY KEY, owner_email TEXT);
    CREATE TABLE tool_consents (viewer_email TEXT, tool_id TEXT, content_hash TEXT, PRIMARY KEY(viewer_email, tool_id, content_hash));
    CREATE TABLE tool_history (id TEXT PRIMARY KEY, actor_email TEXT, owner_email TEXT);
    CREATE TABLE integration_identity_links (id TEXT PRIMARY KEY, user_email TEXT);
    CREATE TABLE agent_trace_spans (id TEXT PRIMARY KEY, user_id TEXT);
    CREATE TABLE agent_trace_summaries (run_id TEXT PRIMARY KEY, user_id TEXT);
    CREATE TABLE agent_feedback (id TEXT PRIMARY KEY, user_id TEXT);
    CREATE TABLE agent_human_review_summaries (run_id TEXT PRIMARY KEY, created_by TEXT);
    CREATE TABLE agent_satisfaction_scores (id TEXT PRIMARY KEY, user_id TEXT);
    CREATE TABLE agent_evals (id TEXT PRIMARY KEY, user_id TEXT);
    CREATE TABLE agent_experiment_assignments (experiment_id TEXT, user_id TEXT, PRIMARY KEY(experiment_id, user_id));
    CREATE TABLE agent_experiments (id TEXT PRIMARY KEY, owner_email TEXT);
    CREATE TABLE workspace_user_groups (id TEXT PRIMARY KEY, member_emails_json TEXT);
    CREATE TABLE workspace_app_shares (id TEXT PRIMARY KEY, resource_id TEXT, principal_type TEXT, principal_id TEXT, created_by TEXT);
    CREATE TABLE tool_shares (id TEXT PRIMARY KEY, resource_id TEXT, principal_type TEXT, principal_id TEXT, created_by TEXT);
    CREATE TABLE app_secrets (id TEXT, scope TEXT, scope_id TEXT, key TEXT);
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE application_state (session_id TEXT, key TEXT, value TEXT, PRIMARY KEY(session_id, key));
    CREATE TABLE oauth_tokens (provider TEXT, account_id TEXT, owner TEXT, tokens TEXT, revision BIGINT, updated_at BIGINT, PRIMARY KEY(provider, account_id));
    CREATE TABLE agent_audit_log (
      id TEXT PRIMARY KEY, created_at BIGINT, action TEXT, caller TEXT, actor_kind TEXT,
      actor_email TEXT, target_type TEXT, target_id TEXT, status TEXT, summary TEXT,
      input TEXT, owner_email TEXT, visibility TEXT
    );
    INSERT INTO agent_audit_log (id, actor_email, owner_email) VALUES ('original', 'old@example.test', 'old@example.test');
    INSERT INTO "user" VALUES ('u1', 'old@example.test');
    INSERT INTO "session" VALUES ('s1', 'u1');
    INSERT INTO org_members VALUES ('m1', 'OLD@example.test');
    INSERT INTO org_invitations VALUES ('i1', 'old@example.test', 'old@example.test');
    INSERT INTO app_member_roles VALUES ('r1', 'old@example.test', 'old@example.test');
    INSERT INTO app_permission_overrides VALUES ('p1', 'old@example.test');
    INSERT INTO workspace_connections VALUES ('c1', 'old@example.test');
    INSERT INTO workspace_connection_grants VALUES ('g1', 'old@example.test', 'old@example.test');
    INSERT INTO usage_alert_rules VALUES ('a1', 'old@example.test');
    INSERT INTO tools VALUES ('t1', 'old@example.test');
    INSERT INTO tool_data VALUES ('d1', 'old@example.test', 'old@example.test');
    INSERT INTO tool_hidden_extensions VALUES ('h1', 'old@example.test');
    INSERT INTO tool_consents VALUES ('OLD@example.test', 'tool1', 'hash1');
    INSERT INTO tool_history VALUES ('history1', 'old@example.test', 'old@example.test');
    INSERT INTO integration_identity_links VALUES ('l1', 'old@example.test');
    INSERT INTO agent_trace_spans VALUES ('span1', 'OLD@example.test');
    INSERT INTO agent_trace_summaries VALUES ('run1', 'old@example.test');
    INSERT INTO agent_feedback VALUES ('feedback1', 'old@example.test');
    INSERT INTO agent_human_review_summaries VALUES ('run1', 'old@example.test');
    INSERT INTO agent_satisfaction_scores VALUES ('score1', 'old@example.test');
    INSERT INTO agent_evals VALUES ('eval1', 'old@example.test');
    INSERT INTO agent_experiment_assignments VALUES ('exp1', 'old@example.test');
    INSERT INTO agent_experiments VALUES ('exp1', 'old@example.test');
    INSERT INTO workspace_user_groups VALUES ('w1', '["OLD@example.test","other@example.test"]');
    INSERT INTO workspace_app_shares VALUES ('ws1', 'resource1', 'user', 'old@example.test', 'old@example.test');
    INSERT INTO tool_shares VALUES ('ts1', 'tool1', 'user', 'old@example.test', 'old@example.test');
    INSERT INTO app_secrets VALUES ('secret1', 'user', 'old@example.test', 'KEY');
    INSERT INTO app_secrets VALUES ('secret2', 'workspace', 'solo:old@example.test', 'KEY2');
    INSERT INTO settings VALUES ('u:old@example.test:theme', 'dark');
    INSERT INTO application_state VALUES ('old@example.test', 'state', '{}');
  `);
}

async function seedEveryRegisteredIdentityColumn(
  db: Awaited<ReturnType<typeof createTestPglite>>,
) {
  const oldEmail = "old@example.test";
  const existingRows = await db
    .prepare(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'",
    )
    .all();
  const existingTables = new Set(
    existingRows.map((row) => String(row.table_name)),
  );
  const entriesByTable = new Map<
    string,
    (typeof IDENTITY_REKEY_COLUMNS)[number][]
  >();
  for (const entry of IDENTITY_REKEY_COLUMNS) {
    const entries = entriesByTable.get(entry.table) ?? [];
    entries.push(entry);
    entriesByTable.set(entry.table, entries);
  }

  const quoteIdentifier = (value: string) => `"${value.replaceAll('"', '""')}"`;
  for (const [table, entries] of entriesByTable) {
    if (table === "user") continue;
    const tableAlreadyExisted = existingTables.has(table);
    if (!tableAlreadyExisted) {
      const columns = new Set(["id"]);
      for (const entry of entries) columns.add(entry.column);
      for (const entry of entries) {
        if (entry.mode === "user-share") {
          columns.add("principal_type");
          columns.add("resource_id");
        }
        if (entry.mode === "user-scope") {
          columns.add("scope");
          columns.add("key");
        }
        if (entry.mode === "subject") columns.add("subject_id");
        if (entry.mode === "secret-scope") columns.add("secret_scope");
        if (entry.mode === "typed-scope") columns.add("scope_type");
        if (entry.mode === "custom-scope") columns.add("scope");
        for (const column of entry.uniqueWith ?? []) columns.add(column);
      }
      await db.exec(
        `CREATE TABLE ${quoteIdentifier(table)} (${[
          '"id" TEXT PRIMARY KEY',
          ...[...columns]
            .filter((column) => column !== "id")
            .map((column) => `${quoteIdentifier(column)} TEXT`),
        ].join(", ")})`,
      );
      existingTables.add(table);
    }

    if (table === "oauth_tokens") {
      await db
        .prepare(
          "INSERT INTO oauth_tokens (provider, account_id, owner, tokens, revision, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .run("fixture", "raw-owner", oldEmail, "{}", 1, 1);
      await db
        .prepare(
          "INSERT INTO oauth_tokens (provider, account_id, owner, tokens, revision, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .run("fixture", "user-owner", `user:${oldEmail}`, "{}", 1, 1);
      continue;
    }
    if (tableAlreadyExisted) continue;

    let rowNumber = 0;
    for (const entry of entries) {
      if (entry.mode === "unsupported-oauth") continue;
      const values = new Map<string, unknown>([
        ["id", `${table}-fixture-${rowNumber++}`],
        [entry.column, oldEmail],
      ]);
      if (table === "mcp_oauth_codes" || table === "mcp_oauth_refresh_tokens") {
        values.set("owner_email", oldEmail);
        values.set("issued_for_email", oldEmail);
      }
      if (entry.mode === "user-share") {
        values.set("principal_type", "user");
        values.set("resource_id", `${table}-resource-${rowNumber}`);
      }
      if (entry.mode === "user-scope") {
        values.set("scope", "user");
        values.set("key", `${table}-key-${rowNumber}`);
      }
      if (entry.mode === "secret-scope") values.set("secret_scope", "user");
      if (entry.mode === "typed-scope") values.set("scope_type", "user");
      if (entry.mode === "custom-scope") values.set("scope", "user");
      for (const column of entry.uniqueWith ?? [])
        values.set(column, `${table}-key-${rowNumber}`);
      const names = [...values.keys()];
      await db
        .prepare(
          `INSERT INTO ${quoteIdentifier(table)} (${names.map(quoteIdentifier).join(", ")}) VALUES (${names.map(() => "?").join(", ")})`,
        )
        .run(...names.map((name) => values.get(name)));

      if (entry.mode === "secret-scope") {
        values.set("id", `${table}-fixture-${rowNumber++}`);
        values.set("secret_scope", "user");
        values.set(entry.column, `user:${oldEmail}`);
        const userPrefixNames = [...values.keys()];
        await db
          .prepare(
            `INSERT INTO ${quoteIdentifier(table)} (${userPrefixNames.map(quoteIdentifier).join(", ")}) VALUES (${userPrefixNames.map(() => "?").join(", ")})`,
          )
          .run(...userPrefixNames.map((name) => values.get(name)));

        values.set("id", `${table}-fixture-${rowNumber++}`);
        values.set("secret_scope", "workspace");
        values.set(entry.column, `solo:${oldEmail}`);
        const workspaceNames = [...values.keys()];
        await db
          .prepare(
            `INSERT INTO ${quoteIdentifier(table)} (${workspaceNames.map(quoteIdentifier).join(", ")}) VALUES (${workspaceNames.map(() => "?").join(", ")})`,
          )
          .run(...workspaceNames.map((name) => values.get(name)));
      }
    }
  }
}

describe("IDENTITY_REKEY_COLUMNS offboard policy", () => {
  it("retains collaboration presence during organization-scoped offboarding", () => {
    expect(
      IDENTITY_REKEY_COLUMNS.find(
        (entry) =>
          entry.table === "_collab_awareness" && entry.column === "actor_email",
      ),
    ).toMatchObject({ emailChange: "rekey", offboard: "retain" });
  });

  it("retains queued submission actor attribution after offboarding", () => {
    expect(
      IDENTITY_REKEY_COLUMNS.find(
        (entry) =>
          entry.table === "agent_chat_submission_inbox" &&
          entry.column === "actor_email",
      ),
    ).toMatchObject({ offboard: "retain" });
  });

  it("retains OAuth issuance identity on offboarding while permitting email rekey", () => {
    for (const table of ["mcp_oauth_codes", "mcp_oauth_refresh_tokens"]) {
      expect(
        IDENTITY_REKEY_COLUMNS.find(
          (entry) =>
            entry.table === table && entry.column === "issued_for_email",
        ),
      ).toMatchObject({ offboard: "retain" });
    }
  });

  it("rekeys automation recipients and scopes offboarding to their organization", () => {
    expect(
      IDENTITY_REKEY_COLUMNS.find(
        (entry) =>
          entry.table === "automation_sharing_grants" &&
          entry.column === "user_email",
      ),
    ).toMatchObject({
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
    });
  });

  it("never hands framework MCP credentials to the successor", () => {
    const policy = (table: string) =>
      IDENTITY_REKEY_COLUMNS.find(
        (entry) => entry.table === table && entry.column === "owner_email",
      )?.offboard;
    // Connect tokens must not be deleted: a missing row reads as "not
    // revoked". Refresh tokens are revoked too, which keeps their record.
    for (const table of ["mcp_connect_tokens", "mcp_oauth_refresh_tokens"])
      expect(policy(table), table).toBe("revoke");
    for (const table of ["mcp_oauth_codes", "mcp_device_codes"])
      expect(policy(table), table).toBe("delete");
  });
});

describe("rekeyIdentity", () => {
  it("locks memberships in organization/id order before every credential scan", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(`
        ALTER TABLE org_members ADD COLUMN org_id TEXT;
        UPDATE org_members SET org_id = 'org-c';
        INSERT INTO org_members VALUES
          ('member-z', 'old@example.test', 'org-b'),
          ('member-a', 'old@example.test', 'org-a');
        CREATE TABLE mcp_oauth_codes (id TEXT PRIMARY KEY, owner_email TEXT, issued_for_email TEXT);
        CREATE TABLE mcp_oauth_refresh_tokens (id TEXT PRIMARY KEY, owner_email TEXT, issued_for_email TEXT);
        CREATE TABLE mcp_connect_tokens (id TEXT PRIMARY KEY, owner_email TEXT, created_by TEXT);
        INSERT INTO mcp_oauth_refresh_tokens VALUES ('grant-1', 'old@example.test', 'old@example.test');
      `);
      const calls: Array<{ sql: string; args: unknown[] }> = [];
      await pg.db.transaction((tx) =>
        rekeyIdentity(
          dbAdapter(tx, calls),
          "old@example.test",
          "new@example.test",
        ),
      );
      const membershipLock = calls.findIndex(
        ({ sql }) =>
          /FROM "?org_members"?/.test(sql) && sql.includes("FOR UPDATE"),
      );
      const credentialScans = calls.flatMap(({ sql }, index) =>
        sql.startsWith("SELECT") &&
        /FROM (?:"?mcp_(?:oauth_codes|oauth_refresh_tokens|connect_tokens)"?|public\.oauth_tokens)/.test(
          sql,
        )
          ? [index]
          : [],
      );
      expect(membershipLock).toBeGreaterThanOrEqual(0);
      expect(calls[membershipLock]).toMatchObject({
        sql: expect.stringMatching(/ORDER BY "?org_id"?, "?id"? FOR UPDATE/),
        args: ["old@example.test"],
      });
      expect(credentialScans.length).toBeGreaterThanOrEqual(4);
      expect(credentialScans.every((index) => index > membershipLock)).toBe(
        true,
      );
      expect(
        await pg
          .prepare(
            "SELECT owner_email, issued_for_email FROM mcp_oauth_refresh_tokens",
          )
          .all(),
      ).toEqual([
        {
          owner_email: "new@example.test",
          issued_for_email: "new@example.test",
        },
      ]);
    } finally {
      await pg.close();
    }
  });

  it("rekeys a grant issued first into an initially empty store without stranding its issuance binding", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seedIssuance(pg);
      issuanceDb.exec = issuanceExecutor(pg);
      expect(
        await pg.prepare("SELECT id FROM mcp_oauth_refresh_tokens").all(),
      ).toEqual([]);
      await withMcpCredentialIssuance(
        { orgId: "org-1", email: "old@example.test" },
        (tx) =>
          tx.execute({
            sql: "INSERT INTO mcp_oauth_refresh_tokens VALUES (?, ?, ?, ?)",
            args: ["grant-1", "old@example.test", "old@example.test", "org-1"],
          }),
      );
      await pg.db.transaction((tx) =>
        rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
      );
      expect(
        await pg
          .prepare(
            "SELECT owner_email, issued_for_email FROM mcp_oauth_refresh_tokens",
          )
          .all(),
      ).toEqual([
        {
          owner_email: "new@example.test",
          issued_for_email: "new@example.test",
        },
      ]);
    } finally {
      issuanceDb.exec = undefined;
      await pg.close();
    }
  });

  it("refuses an old-owner grant when rekey commits between authority validation and the issuance lock", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seedIssuance(pg);
      const exec = issuanceExecutor(pg);
      issuanceDb.exec = exec;
      const execute = exec.execute.bind(exec);
      let renamed = false;
      vi.spyOn(exec, "execute").mockImplementation(async (query) => {
        const result = await execute(query);
        const sql = typeof query === "string" ? query : query.sql;
        if (
          !renamed &&
          sql.includes("SELECT role, federation_removal_pending_at")
        ) {
          expect(result.rows).toHaveLength(1);
          renamed = true;
          await pg.db.transaction((tx) =>
            rekeyIdentity(
              dbAdapter(tx),
              "old@example.test",
              "new@example.test",
            ),
          );
        }
        return result;
      });
      const issue = vi.fn(async (tx: DbExec) =>
        tx.execute({
          sql: "INSERT INTO mcp_oauth_refresh_tokens VALUES (?, ?, ?, ?)",
          args: [
            "stale-grant",
            "old@example.test",
            "old@example.test",
            "org-1",
          ],
        }),
      );
      await expect(
        withMcpCredentialIssuance(
          { orgId: "org-1", email: "old@example.test" },
          issue,
        ),
      ).rejects.toMatchObject({ reason: "not-member" });
      expect(renamed).toBe(true);
      expect(issue).not.toHaveBeenCalled();
      expect(
        await pg.prepare("SELECT id FROM mcp_oauth_refresh_tokens").all(),
      ).toEqual([]);
      await withMcpCredentialIssuance(
        { orgId: "org-1", email: "new@example.test" },
        (tx) =>
          tx.execute({
            sql: "INSERT INTO mcp_oauth_refresh_tokens VALUES (?, ?, ?, ?)",
            args: [
              "renamed-grant",
              "new@example.test",
              "new@example.test",
              "org-1",
            ],
          }),
      );
      expect(
        await pg
          .prepare(
            "SELECT owner_email, issued_for_email FROM mcp_oauth_refresh_tokens",
          )
          .all(),
      ).toEqual([
        {
          owner_email: "new@example.test",
          issued_for_email: "new@example.test",
        },
      ]);
    } finally {
      issuanceDb.exec = undefined;
      await pg.close();
    }
  });

  it("takes the issuance lock of both addresses in a fixed order before the membership fence", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      const calls: Array<{ sql: string; args: unknown[] }> = [];
      await pg.db.transaction((tx) =>
        rekeyIdentity(
          dbAdapter(tx, calls),
          "old@example.test",
          "new@example.test",
        ),
      );
      const identityLocks = calls.flatMap(({ sql, args }, index) =>
        sql.includes("pg_advisory_xact_lock")
          ? [{ index, key: String(args[0]) }]
          : [],
      );
      const membershipLock = calls.findIndex(
        ({ sql }) =>
          /FROM "?org_members"?/.test(sql) && sql.includes("FOR UPDATE"),
      );
      expect(identityLocks.map(({ key }) => key)).toEqual([
        expect.stringContaining("new@example.test"),
        expect.stringContaining("old@example.test"),
      ]);
      expect(membershipLock).toBeGreaterThan(identityLocks[1].index);
    } finally {
      await pg.close();
    }
  });

  it("refuses Personal issuance for a renamed-away address until an account holds it again", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seedIssuance(pg);
      issuanceDb.exec = issuanceExecutor(pg);
      await pg.db.transaction((tx) =>
        rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
      );
      const issue = (id: string) =>
        vi.fn(async (tx: DbExec) =>
          tx.execute({
            sql: "INSERT INTO mcp_oauth_refresh_tokens VALUES (?, ?, ?, ?)",
            args: [id, "old@example.test", "old@example.test", null],
          }),
        );
      // A session or consent for the old address validated before the rekey
      // committed reaches issuance afterwards.
      const stale = issue("stale-grant");
      await expect(
        withMcpCredentialIssuance(
          { orgId: null, email: "old@example.test" },
          stale,
        ),
      ).rejects.toMatchObject({ reason: "not-member" });
      expect(stale).not.toHaveBeenCalled();
      expect(
        await pg.prepare("SELECT id FROM mcp_oauth_refresh_tokens").all(),
      ).toEqual([]);

      await pg.exec(`INSERT INTO "user" VALUES ('u2', 'old@example.test')`);
      await withMcpCredentialIssuance(
        { orgId: null, email: "old@example.test" },
        issue("reregistered-grant"),
      );
      expect(
        await pg
          .prepare("SELECT id, owner_email FROM mcp_oauth_refresh_tokens")
          .all(),
      ).toEqual([
        { id: "reregistered-grant", owner_email: "old@example.test" },
      ]);
    } finally {
      issuanceDb.exec = undefined;
      await pg.close();
    }
  });

  it.each([false, true])(
    "rekeys valid OAuth owner bindings without admitting legacy or mismatched grants (account already updated: %s)",
    async (accountAlreadyUpdated) => {
      const pg = await createTestPglite({ reuseEmptyBootstrap: true });
      try {
        await seed(pg);
        if (accountAlreadyUpdated) {
          await pg.exec(
            `UPDATE "user" SET email = 'new@example.test' WHERE id = 'u1'`,
          );
        }
        for (const table of ["mcp_oauth_codes", "mcp_oauth_refresh_tokens"]) {
          await pg.exec(`CREATE TABLE ${table} (id TEXT PRIMARY KEY, owner_email TEXT, issued_for_email TEXT);
          INSERT INTO ${table} VALUES
            ('valid', 'old@example.test', 'old@example.test'),
            ('legacy', 'old@example.test', NULL),
            ('mismatch', 'old@example.test', 'new@example.test'),
            ('other-mismatch', 'new@example.test', 'old@example.test');`);
        }
        await pg.db.transaction((tx) =>
          rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test", {
            accountAlreadyUpdated,
          }),
        );
        for (const table of ["mcp_oauth_codes", "mcp_oauth_refresh_tokens"]) {
          expect(
            await pg
              .prepare(
                `SELECT id, owner_email, issued_for_email FROM ${table} ORDER BY id`,
              )
              .all(),
          ).toEqual([
            {
              id: "legacy",
              owner_email: "new@example.test",
              issued_for_email: null,
            },
            {
              id: "mismatch",
              owner_email: "new@example.test",
              issued_for_email: null,
            },
            {
              id: "other-mismatch",
              owner_email: "new@example.test",
              issued_for_email: "old@example.test",
            },
            {
              id: "valid",
              owner_email: "new@example.test",
              issued_for_email: "new@example.test",
            },
          ]);
        }
      } finally {
        await pg.close();
      }
    },
  );

  it("keeps dry-run fenced but leaves accounts, memberships and grant bindings unchanged", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seedIssuance(pg);
      await pg.exec(
        `INSERT INTO mcp_oauth_refresh_tokens VALUES ('grant-1', 'old@example.test', 'old@example.test', 'org-1')`,
      );
      const calls: Array<{ sql: string; args: unknown[] }> = [];
      const result = await pg.db.transaction((tx) =>
        rekeyIdentity(
          dbAdapter(tx, calls),
          "old@example.test",
          "new@example.test",
          { dryRun: true },
        ),
      );
      expect(result.counts["mcp_oauth_refresh_tokens.owner_email"]).toBe(1);
      expect(
        calls.some(
          ({ sql }) =>
            /FROM "org_members"/.test(sql) && sql.includes("FOR UPDATE"),
        ),
      ).toBe(true);
      expect(
        calls.some(({ sql }) => /^(UPDATE|DELETE|INSERT|CREATE)/.test(sql)),
      ).toBe(false);
      expect(await pg.prepare('SELECT email FROM "user"').get()).toEqual({
        email: "old@example.test",
      });
      expect(await pg.prepare("SELECT email FROM org_members").get()).toEqual({
        email: "OLD@example.test",
      });
      expect(
        await pg
          .prepare(
            "SELECT owner_email, issued_for_email FROM mcp_oauth_refresh_tokens",
          )
          .get(),
      ).toEqual({
        owner_email: "old@example.test",
        issued_for_email: "old@example.test",
      });
    } finally {
      await pg.close();
    }
  });

  it("rekeys Personal bindings when the organization schema is absent", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await pg.exec(`
        CREATE TABLE "user" (id TEXT PRIMARY KEY, email TEXT UNIQUE);
        INSERT INTO "user" VALUES ('u1', 'old@example.test');
        CREATE TABLE mcp_oauth_refresh_tokens (id TEXT PRIMARY KEY, owner_email TEXT, issued_for_email TEXT, org_id TEXT);
        INSERT INTO mcp_oauth_refresh_tokens VALUES ('personal-grant', 'old@example.test', 'old@example.test', NULL);
      `);
      const calls: Array<{ sql: string; args: unknown[] }> = [];
      await pg.db.transaction((tx) =>
        rekeyIdentity(
          dbAdapter(tx, calls),
          "old@example.test",
          "new@example.test",
        ),
      );
      expect(calls.some(({ sql }) => /FROM "org_members"/.test(sql))).toBe(
        false,
      );
      expect(await pg.prepare('SELECT email FROM "user"').get()).toEqual({
        email: "new@example.test",
      });
      expect(
        await pg
          .prepare(
            "SELECT owner_email, issued_for_email, org_id FROM mcp_oauth_refresh_tokens",
          )
          .get(),
      ).toEqual({
        owner_email: "new@example.test",
        issued_for_email: "new@example.test",
        org_id: null,
      });
    } finally {
      await pg.close();
    }
  });

  it("moves every registered identity column, including denormalized secret scopes", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await seedEveryRegisteredIdentityColumn(pg);

      const result = await pg.db.transaction((tx) =>
        rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
      );

      for (const entry of IDENTITY_REKEY_COLUMNS) {
        expect(result.counts[`${entry.table}.${entry.column}`]).toBeGreaterThan(
          0,
        );
      }
      for (const table of [
        "integration_installations",
        "automation_webhook_tokens",
      ]) {
        const rows = await pg
          .prepare(`SELECT secret_scope, secret_scope_id FROM ${table}`)
          .all();
        expect(rows).toEqual(
          expect.arrayContaining([
            { secret_scope: "user", secret_scope_id: "new@example.test" },
            {
              secret_scope: "user",
              secret_scope_id: "user:new@example.test",
            },
            {
              secret_scope: "workspace",
              secret_scope_id: "solo:new@example.test",
            },
          ]),
        );
      }
    } finally {
      await pg.close();
    }
  });

  it("moves registered active identity references, revokes sessions, and appends audit", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      const calls: Array<{ sql: string; args: unknown[] }> = [];
      await pg.exec(`
        CREATE TABLE discovered_owned_rows (id TEXT PRIMARY KEY, owner_email TEXT);
        INSERT INTO discovered_owned_rows VALUES ('dynamic1', 'OLD@example.test');
        INSERT INTO settings VALUES ('feature-flag:editor', '{"mode":"rules","emails":["OLD@example.test","new@example.test","other@example.test"],"updatedBy":"OLD@example.test"}');
        INSERT INTO settings VALUES ('o:org1:feature-flag:editor', '{"mode":"rules","emails":["old@example.test"],"updatedBy":"someone@example.test"}');
      `);
      const result = await pg.db.transaction((tx) =>
        rekeyIdentity(
          dbAdapter(tx, calls),
          "old@example.test",
          "new@example.test",
        ),
      );
      expect(Object.keys(result.counts)).toContain("org_members.email");
      expect(result.sessionCount).toBe(1);
      const user = await pg
        .prepare(`SELECT email FROM "user" WHERE id = 'u1'`)
        .get();
      expect(user.email).toBe("new@example.test");
      const members = await pg.prepare("SELECT email FROM org_members").all();
      expect(members[0].email).toBe("new@example.test");
      const group = await pg
        .prepare("SELECT member_emails_json FROM workspace_user_groups")
        .get();
      expect(JSON.parse(group.member_emails_json)).toEqual([
        "new@example.test",
        "other@example.test",
      ]);
      const groupRead = calls.find((call) =>
        call.sql.includes("FROM workspace_user_groups"),
      );
      expect(groupRead?.sql).toContain("WHERE EXISTS");
      expect(groupRead?.args).toEqual(["old@example.test"]);
      const secrets = await pg
        .prepare("SELECT scope_id FROM app_secrets ORDER BY id")
        .all();
      expect(secrets.map((row) => row.scope_id)).toEqual([
        "new@example.test",
        "solo:new@example.test",
      ]);
      expect(
        await pg.prepare('SELECT count(*)::int AS count FROM "session"').get(),
      ).toEqual({ count: 0 });
      expect(
        await pg
          .prepare(
            "SELECT count(*)::int AS count FROM application_state WHERE session_id = 'new@example.test'",
          )
          .get(),
      ).toEqual({ count: 1 });
      expect(
        await pg
          .prepare(
            "SELECT owner_email, actor_email FROM agent_audit_log WHERE id = 'original'",
          )
          .get(),
      ).toEqual({
        owner_email: "new@example.test",
        actor_email: "old@example.test",
      });
      const ready = vi.spyOn(auditStore, "ready").mockResolvedValue(undefined);
      try {
        issuanceDb.exec = issuanceExecutor(pg);
        expect(
          await getAuditEventById("original", {
            userEmail: "old@example.test",
          }),
        ).toBeNull();
        expect(
          await getAuditEventById("original", {
            userEmail: "new@example.test",
          }),
        ).toMatchObject({
          ownerEmail: "new@example.test",
          actorEmail: "old@example.test",
        });
      } finally {
        issuanceDb.exec = undefined;
        ready.mockRestore();
      }
      const audit = await pg
        .prepare(
          "SELECT action, input FROM agent_audit_log WHERE action = 'identity.rekeyed'",
        )
        .get();
      expect(audit.action).toBe("identity.rekeyed");
      expect(JSON.parse(audit.input)).toEqual({
        oldEmail: "old@example.test",
        newEmail: "new@example.test",
      });
      expect(IDENTITY_REKEY_COLUMNS.length).toBeGreaterThan(0);
      expect(
        await pg.prepare("SELECT owner_email FROM discovered_owned_rows").get(),
      ).toEqual({ owner_email: "new@example.test" });
      expect(
        await pg.prepare("SELECT owner_email FROM agent_experiments").get(),
      ).toEqual({ owner_email: "new@example.test" });
      expect(
        await pg.prepare("SELECT viewer_email FROM tool_consents").get(),
      ).toEqual({ viewer_email: "new@example.test" });
      expect(
        await pg
          .prepare("SELECT actor_email, owner_email FROM tool_history")
          .get(),
      ).toEqual({
        actor_email: "old@example.test",
        owner_email: "old@example.test",
      });
      expect(
        await pg
          .prepare("SELECT created_by FROM agent_human_review_summaries")
          .get(),
      ).toEqual({ created_by: "old@example.test" });
      expect(
        await pg.prepare("SELECT user_id FROM agent_trace_spans").get(),
      ).toEqual({ user_id: "new@example.test" });
      expect(
        await pg
          .prepare("SELECT user_id FROM agent_experiment_assignments")
          .get(),
      ).toEqual({ user_id: "new@example.test" });
      const flags = await pg
        .prepare(
          "SELECT key, value FROM settings WHERE key LIKE '%feature-flag:%' ORDER BY key",
        )
        .all();
      expect(JSON.parse(flags[0].value)).toMatchObject({
        emails: ["new@example.test", "other@example.test"],
        updatedBy: "new@example.test",
      });
      expect(JSON.parse(flags[1].value)).toMatchObject({
        emails: ["new@example.test"],
      });
    } finally {
      await pg.close();
    }
  });

  it("revokes OAuth rows with inconsistent lifecycle ownership", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(
        `INSERT INTO oauth_tokens VALUES ('google', 'acct-user', 'old@example.test', '{"oauthLifecycle":{"owner":"user:another@example.test"}}', 1, 10)`,
      );
      const result = await pg.db.transaction((tx) =>
        rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
      );
      expect(result.oauthRevokedCount).toBe(1);
      expect(
        await pg
          .prepare("SELECT count(*)::int AS count FROM oauth_tokens")
          .get(),
      ).toEqual({ count: 0 });
      expect(
        (await pg.prepare(`SELECT email FROM "user" WHERE id = 'u1'`).get())
          .email,
      ).toBe("new@example.test");
    } finally {
      await pg.close();
    }
  });

  it("refuses a retired destination without proof of ownership in preflight and execution", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(IDENTITY_RETIRED_EMAILS_CREATE_SQL);
      await pg.exec(
        "INSERT INTO identity_retired_emails (email, retired_at) VALUES ('new@example.test', 1)",
      );
      for (const dryRun of [true, false]) {
        await expect(
          rekeyIdentity(
            dbAdapter(pg.db),
            "old@example.test",
            " NEW@example.test ",
            { dryRun },
          ),
        ).rejects.toThrow(/unavailable/);
      }
      await pg.exec(IDENTITY_REKEYS_CREATE_SQL);
      await expect(
        executeIdentityRekey(
          dbAdapter(pg.db),
          "old@example.test",
          "new@example.test",
        ),
      ).rejects.toThrow(/unavailable/);
      expect(
        (await pg.db.query("SELECT id FROM identity_rekeys")).rows,
      ).toEqual([]);
      expect(await pg.prepare('SELECT email FROM "user"').get()).toEqual({
        email: "old@example.test",
      });
    } finally {
      await pg.close();
    }
  });

  it("stops retrying a change when the destination retires after preflight", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(IDENTITY_RETIRED_EMAILS_CREATE_SQL);
      const db = {
        ...dbAdapter(pg.db),
        async transaction<T>(
          run: (tx: ReturnType<typeof dbAdapter>) => Promise<T>,
        ) {
          await pg.exec(
            "INSERT INTO identity_retired_emails (email, retired_at) VALUES ('new@example.test', 1)",
          );
          return pg.db.transaction((tx) => run(dbAdapter(tx)));
        },
      };
      await expect(
        executeIdentityRekey(db, "old@example.test", "new@example.test"),
      ).rejects.toThrow(/unavailable/);
      expect(
        (await pg.db.query("SELECT status FROM identity_rekeys")).rows,
      ).toEqual([{ status: "refused" }]);
      await resumePendingIdentityRekeys(db, "old@example.test");
      expect(await pg.prepare('SELECT email FROM "user"').get()).toEqual({
        email: "old@example.test",
      });
    } finally {
      await pg.close();
    }
  });

  it("only lets the account that retired an address return to it", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      const db = dbAdapter(pg.db);
      await rekeyIdentity(db, "old@example.test", "new@example.test");
      await pg.exec(`INSERT INTO "user" VALUES ('u2','other@example.test')`);
      for (const dryRun of [true, false]) {
        await expect(
          rekeyIdentity(db, "other@example.test", "OLD@example.test", {
            dryRun,
          }),
        ).rejects.toThrow(/unavailable/);
        await rekeyIdentity(db, "new@example.test", "old@example.test", {
          dryRun,
        });
      }
      expect(
        await pg.prepare(`SELECT email FROM "user" WHERE id = 'u1'`).get(),
      ).toEqual({ email: "old@example.test" });
    } finally {
      await pg.close();
    }
  });

  it("repairs only verified legacy audit owners and preserves the actor", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(IDENTITY_REKEYS_CREATE_SQL);
      await pg.exec(IDENTITY_RETIRED_EMAILS_CREATE_SQL);
      await pg.exec(`
        ALTER TABLE identity_retired_emails ADD COLUMN IF NOT EXISTS retiring_account_id TEXT;
        UPDATE "user" SET email='new@example.test' WHERE id='u1';
        UPDATE agent_audit_log SET created_at=10 WHERE id='original';
        INSERT INTO agent_audit_log(id,created_at,owner_email) VALUES ('later',40,'old@example.test'), ('unverified',5,'old@example.test');
        INSERT INTO identity_retired_emails(email,retired_at) VALUES ('old@example.test',20);
        INSERT INTO identity_rekeys(id,old_email,new_email,status,created_at,updated_at,completed_at)
          VALUES ('move','old@example.test','new@example.test','done',15,30,30);
      `);
      const sql = readFileSync(
        new URL("../../scripts/repair-retired-audit.sql", import.meta.url),
        "utf8",
      );
      const repair = async (id: string) =>
        (await pg.db.query(sql, ["move", id, ["original", "later"]])).rows;
      expect(await repair("u2")).toEqual([]);
      expect(await repair("u1")).toEqual([{ id: "original" }]);
      expect(await repair("u1")).toEqual([]);
      expect(
        await pg
          .prepare(
            "SELECT owner_email,actor_email FROM agent_audit_log WHERE id='original'",
          )
          .get(),
      ).toEqual({
        owner_email: "new@example.test",
        actor_email: "old@example.test",
      });
    } finally {
      await pg.close();
    }
  });

  it("refuses an already-owned destination email", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(`INSERT INTO "user" VALUES ('u2', 'new@example.test')`);
      await expect(
        rekeyIdentity(dbAdapter(pg.db), "old@example.test", "new@example.test"),
      ).rejects.toThrow(/already belongs/);
    } finally {
      await pg.close();
    }
  });

  it("fails closed when an unregistered bare scope_id column exists", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(
        `CREATE TABLE unregistered_scopes (id TEXT PRIMARY KEY, scope_id TEXT)`,
      );
      await expect(
        rekeyIdentity(dbAdapter(pg.db), "old@example.test", "new@example.test"),
      ).rejects.toThrow(/unregistered_scopes\.scope_id/);
    } finally {
      await pg.close();
    }
  });

  it("rekeys raw and user-scoped OAuth owners while preserving encrypted lifecycle metadata", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    const previousKey = process.env.SECRETS_ENCRYPTION_KEY;
    process.env.SECRETS_ENCRYPTION_KEY = "identity-rekey-oauth-test-key";
    try {
      await seed(pg);
      const encrypted = encryptSecretValue(
        JSON.stringify({
          tokens: {
            access_token: "access-token",
            refresh_token: "refresh-token",
          },
          oauthLifecycle: {
            version: 1,
            provider: "google",
            resource: "calendar",
            owner: "user:old@example.test",
          },
        }),
      );
      await pg.exec(
        `INSERT INTO oauth_tokens VALUES ('google', 'acct-user', 'user:Old@Example.test', '${encrypted}', 2, 10); INSERT INTO oauth_tokens VALUES ('slack', 'acct-raw', 'old@example.test', '{"tokens":{"access_token":"legacy-token"}}', 3, 11);`,
      );
      const result = await pg.db.transaction((tx) =>
        rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
      );
      expect(result.counts["oauth_tokens.owner"]).toBe(2);
      const rows = await pg
        .prepare(
          "SELECT provider, owner, tokens, revision FROM oauth_tokens ORDER BY provider",
        )
        .all();
      expect(rows.map((row) => row.owner)).toEqual([
        "user:new@example.test",
        "new@example.test",
      ]);
      const encryptedRow = rows.find((row) => row.provider === "google");
      expect(isEncryptedSecretValue(encryptedRow.tokens)).toBe(true);
      expect(JSON.parse(decryptSecretValue(encryptedRow.tokens))).toMatchObject(
        {
          tokens: {
            access_token: "access-token",
            refresh_token: "refresh-token",
          },
          oauthLifecycle: { owner: "user:new@example.test" },
        },
      );
      expect(Number(encryptedRow.revision)).toBeGreaterThan(2);
      const legacyRow = rows.find((row) => row.provider === "slack");
      expect(JSON.parse(legacyRow.tokens)).toEqual({
        tokens: { access_token: "legacy-token" },
      });
    } finally {
      if (previousKey === undefined) delete process.env.SECRETS_ENCRYPTION_KEY;
      else process.env.SECRETS_ENCRYPTION_KEY = previousKey;
      await pg.close();
    }
  });

  it("revokes an undecryptable owned OAuth row while completing the rekey", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    const previousKey = process.env.SECRETS_ENCRYPTION_KEY;
    process.env.SECRETS_ENCRYPTION_KEY = "identity-rekey-oauth-test-key";
    try {
      await seed(pg);
      await pg.exec(
        `INSERT INTO oauth_tokens VALUES ('google', 'acct-user', 'user:old@example.test', 'v1:00:00:00', 2, 10)`,
      );
      const result = await pg.db.transaction((tx) =>
        rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
      );
      expect(result.oauthRevokedCount).toBe(1);
      expect(
        await pg
          .prepare("SELECT count(*)::int AS count FROM oauth_tokens")
          .get(),
      ).toEqual({ count: 0 });
      expect(await pg.prepare('SELECT email FROM "user"').get()).toEqual({
        email: "new@example.test",
      });
      expect(await pg.prepare("SELECT email FROM org_members").get()).toEqual({
        email: "new@example.test",
      });
    } finally {
      if (previousKey === undefined) delete process.env.SECRETS_ENCRYPTION_KEY;
      else process.env.SECRETS_ENCRYPTION_KEY = previousKey;
      await pg.close();
    }
  });

  it("rewrites promoted dataset idempotency keys to the new email", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(`
        CREATE TABLE agent_eval_datasets (
          id TEXT PRIMARY KEY,
          user_id TEXT,
          idempotency_key TEXT
        );
        INSERT INTO agent_eval_datasets VALUES
          ('ds-trace', 'OLD@example.test', 'from-trace:OLD%40example.test:run-1'),
          ('ds-other', 'old@example.test', 'custom-key'),
          ('ds-null', 'old@example.test', NULL);
      `);
      await pg.db.transaction((tx) =>
        rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
      );
      const rows = await pg
        .prepare(
          "SELECT id, user_id, idempotency_key FROM agent_eval_datasets ORDER BY id",
        )
        .all();
      expect(rows).toEqual([
        {
          id: "ds-null",
          user_id: "new@example.test",
          idempotency_key: null,
        },
        {
          id: "ds-other",
          user_id: "new@example.test",
          idempotency_key: "custom-key",
        },
        {
          id: "ds-trace",
          user_id: "new@example.test",
          idempotency_key: "from-trace:new%40example.test:run-1",
        },
      ]);
    } finally {
      await pg.close();
    }
  });

  it("refuses a promoted dataset idempotency key owned by the new email", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(`
        CREATE TABLE agent_eval_datasets (
          id TEXT PRIMARY KEY,
          user_id TEXT,
          idempotency_key TEXT
        );
        INSERT INTO agent_eval_datasets VALUES
          ('ds-old', 'old@example.test', 'from-trace:old%40example.test:run-1'),
          ('ds-new', 'new@example.test', 'from-trace:new%40example.test:run-1');
      `);
      await expect(
        pg.db.transaction((tx) =>
          rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
        ),
      ).rejects.toThrow(/Promoted eval dataset collision/);
      expect(await pg.prepare('SELECT email FROM "user"').get()).toEqual({
        email: "old@example.test",
      });
      expect(
        await pg
          .prepare(
            "SELECT id, user_id, idempotency_key FROM agent_eval_datasets ORDER BY id",
          )
          .all(),
      ).toEqual([
        {
          id: "ds-new",
          user_id: "new@example.test",
          idempotency_key: "from-trace:new%40example.test:run-1",
        },
        {
          id: "ds-old",
          user_id: "old@example.test",
          idempotency_key: "from-trace:old%40example.test:run-1",
        },
      ]);
    } finally {
      await pg.close();
    }
  });

  it("refuses duplicate experiment assignments for the destination email", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(
        `INSERT INTO agent_experiment_assignments VALUES ('exp1', 'new@example.test')`,
      );
      await expect(
        pg.db.transaction((tx) =>
          rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
        ),
      ).rejects.toThrow(/Experiment assignment collision/);
      expect(
        await pg
          .prepare(
            "SELECT user_id FROM agent_experiment_assignments ORDER BY user_id",
          )
          .all(),
      ).toEqual([
        { user_id: "new@example.test" },
        { user_id: "old@example.test" },
      ]);
    } finally {
      await pg.close();
    }
  });

  it("refuses a destination chat viewer-state key collision", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(`
        CREATE TABLE chat_thread_viewer_state (thread_id TEXT, user_email TEXT, pinned_at BIGINT, PRIMARY KEY(thread_id, user_email));
        INSERT INTO chat_thread_viewer_state VALUES ('thread1', 'old@example.test', 1);
        INSERT INTO chat_thread_viewer_state VALUES ('thread2', 'old@example.test', 2);
        INSERT INTO chat_thread_viewer_state VALUES ('thread1', 'new@example.test', 3);
      `);
      await expect(
        pg.db.transaction((tx) =>
          rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
        ),
      ).rejects.toThrow(/chat_thread_viewer_state key collision/);
      expect(
        await pg
          .prepare(
            "SELECT thread_id, user_email FROM chat_thread_viewer_state ORDER BY thread_id, user_email",
          )
          .all(),
      ).toEqual([
        { thread_id: "thread1", user_email: "new@example.test" },
        { thread_id: "thread1", user_email: "old@example.test" },
        { thread_id: "thread2", user_email: "old@example.test" },
      ]);

      await pg.exec(
        `DELETE FROM chat_thread_viewer_state WHERE user_email = 'new@example.test'`,
      );
      await pg.db.transaction((tx) =>
        rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
      );
      expect(
        await pg
          .prepare(
            "SELECT thread_id, user_email FROM chat_thread_viewer_state ORDER BY thread_id",
          )
          .all(),
      ).toEqual([
        { thread_id: "thread1", user_email: "new@example.test" },
        { thread_id: "thread2", user_email: "new@example.test" },
      ]);
    } finally {
      await pg.close();
    }
  });

  it("moves the credential subject to the new address and refuses one already taken", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(`
        CREATE TABLE identity_subjects (email TEXT PRIMARY KEY, subject_id TEXT NOT NULL UNIQUE, created_at BIGINT NOT NULL);
        INSERT INTO identity_subjects VALUES ('old@example.test', 'subject-old', 1);
        INSERT INTO identity_subjects VALUES ('new@example.test', 'subject-new', 2);
        INSERT INTO app_secrets VALUES ('secret-new', 'user', 'subject-new', 'OTHER');
      `);
      await expect(
        pg.db.transaction((tx) =>
          rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
        ),
      ).rejects.toThrow(/Credential subject collision/);

      await pg.exec(
        `DELETE FROM identity_subjects WHERE email = 'new@example.test'`,
      );
      await pg.db.transaction((tx) =>
        rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
      );
      expect(
        await pg
          .prepare("SELECT email, subject_id FROM identity_subjects")
          .all(),
      ).toEqual([{ email: "new@example.test", subject_id: "subject-old" }]);
    } finally {
      await pg.close();
    }
  });

  it("refuses a destination subject when the source has none", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(`
        CREATE TABLE identity_subjects (email TEXT PRIMARY KEY, subject_id TEXT NOT NULL UNIQUE, created_at BIGINT NOT NULL);
        INSERT INTO identity_subjects VALUES ('new@example.test', 'subject-new', 2);
        INSERT INTO app_secrets VALUES ('secret-new', 'user', 'subject-new', 'OTHER');
      `);
      await expect(
        pg.db.transaction((tx) =>
          rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
        ),
      ).rejects.toThrow(/Credential subject collision/);
    } finally {
      await pg.close();
    }
  });

  it("replaces an empty destination subject with the source's", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(`
        CREATE TABLE identity_subjects (email TEXT PRIMARY KEY, subject_id TEXT NOT NULL UNIQUE, created_at BIGINT NOT NULL);
        INSERT INTO identity_subjects VALUES ('old@example.test', 'subject-old', 1);
        INSERT INTO identity_subjects VALUES ('new@example.test', 'subject-empty', 2);
      `);
      await pg.db.transaction((tx) =>
        rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
      );
      expect(
        await pg
          .prepare("SELECT email, subject_id FROM identity_subjects")
          .all(),
      ).toEqual([{ email: "new@example.test", subject_id: "subject-old" }]);
    } finally {
      await pg.close();
    }
  });

  it("refuses a destination tool-consent key collision", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(
        `INSERT INTO tool_consents VALUES ('new@example.test', 'tool1', 'hash1')`,
      );
      await expect(
        pg.db.transaction((tx) =>
          rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
        ),
      ).rejects.toThrow(/Extension consent collision/);
      expect(
        await pg
          .prepare(
            "SELECT viewer_email FROM tool_consents ORDER BY viewer_email",
          )
          .all(),
      ).toEqual([
        { viewer_email: "OLD@example.test" },
        { viewer_email: "new@example.test" },
      ]);
    } finally {
      await pg.close();
    }
  });

  it("fails closed on malformed feature-flag targeting JSON", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(
        `INSERT INTO settings VALUES ('feature-flag:broken', 'not-json')`,
      );
      await expect(
        pg.db.transaction((tx) =>
          rekeyIdentity(dbAdapter(tx), "old@example.test", "new@example.test"),
        ),
      ).rejects.toThrow(/Invalid feature-flag settings JSON/);
      expect(await pg.prepare('SELECT email FROM "user"').get()).toEqual({
        email: "old@example.test",
      });
    } finally {
      await pg.close();
    }
  });

  it("rekeys only after Better Auth's signed new-address verification", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(
        `UPDATE "user" SET email = 'new@example.test' WHERE id = 'u1'`,
      );
      const token = await new SignJWT({
        email: "old@example.test",
        updateTo: "new@example.test",
        requestType: "change-email-verification",
      })
        .setProtectedHeader({ alg: "HS256" })
        .setExpirationTime("1h")
        .sign(new TextEncoder().encode("identity-rekey-test-secret"));
      const result = await pg.db.transaction((tx) =>
        rekeyIdentityAfterEmailVerification(dbAdapter(tx), {
          token,
          secret: "identity-rekey-test-secret",
          verifiedEmail: "new@example.test",
        }),
      );
      expect(result?.counts["org_members.email"]).toBe(1);
      expect(result?.sessionCount).toBe(1);
      expect(await pg.prepare("SELECT email FROM org_members").get()).toEqual({
        email: "new@example.test",
      });
      expect(
        await pg.prepare('SELECT count(*)::int AS count FROM "session"').get(),
      ).toEqual({ count: 0 });
    } finally {
      await pg.close();
    }
  });

  it("refuses a verified token whose destination differs from the updated account", async () => {
    const pg = await createTestPglite({ reuseEmptyBootstrap: true });
    try {
      await seed(pg);
      await pg.exec(
        `UPDATE "user" SET email = 'new@example.test' WHERE id = 'u1'`,
      );
      const token = await new SignJWT({
        email: "old@example.test",
        updateTo: "new@example.test",
        requestType: "change-email-verification",
      })
        .setProtectedHeader({ alg: "HS256" })
        .setExpirationTime("1h")
        .sign(new TextEncoder().encode("identity-rekey-test-secret"));
      await expect(
        rekeyIdentityAfterEmailVerification(dbAdapter(pg.db), {
          token,
          secret: "identity-rekey-test-secret",
          verifiedEmail: "other@example.test",
        }),
      ).rejects.toThrow(/does not match/);
      expect(await pg.prepare("SELECT email FROM org_members").get()).toEqual({
        email: "OLD@example.test",
      });
    } finally {
      await pg.close();
    }
  });
});

describe("resumePendingIdentityRekeys idle probe cache", () => {
  const PENDING_PROBE = /FROM identity_rekeys\s+WHERE status = 'pending'\s+AND/;
  let now = 1_000_000;

  function ledgerDb(
    probe: (
      email: string,
    ) =>
      | Array<Record<string, unknown>>
      | Promise<Array<Record<string, unknown>>> = () => [],
  ) {
    const probes: string[] = [];
    const db = {
      async unsafe(sql: string, args: unknown[] = []) {
        const rows = PENDING_PROBE.test(sql)
          ? (probes.push(String(args[0])), await probe(String(args[0])))
          : [];
        return Object.assign([...rows], { count: 0 });
      },
    };
    return { db, probes };
  }

  beforeEach(() => {
    __resetIdleIdentityRekeyProbeCacheForTests();
    vi.spyOn(Date, "now").mockImplementation(() => now);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("probes an idle email once per TTL on the per-request path", async () => {
    const { db, probes } = ledgerDb();
    const options = { ensureLedger: false, cacheIdle: true };

    await resumePendingIdentityRekeys(db, "Person@Example.test", options);
    await resumePendingIdentityRekeys(db, "person@example.test", options);
    await resumePendingIdentityRekeys(db, "other@example.test", options);
    expect(probes).toEqual(["person@example.test", "other@example.test"]);

    now += 15_001;
    await resumePendingIdentityRekeys(db, "person@example.test", options);
    expect(probes).toHaveLength(3);
  });

  it("always probes without the per-request option", async () => {
    const { db, probes } = ledgerDb();

    await resumePendingIdentityRekeys(db, "person@example.test", {
      ensureLedger: false,
    });
    await resumePendingIdentityRekeys(db, "person@example.test", {
      ensureLedger: false,
    });

    expect(probes).toHaveLength(2);
  });

  it("probes again as soon as a rekey is begun or fails back to pending", async () => {
    const { db, probes } = ledgerDb();
    const options = { ensureLedger: false, cacheIdle: true };

    await resumePendingIdentityRekeys(db, "old@example.test", options);
    const ledger = await beginIdentityRekey(
      db,
      "old@example.test",
      "new@example.test",
    );
    await resumePendingIdentityRekeys(db, "old@example.test", options);
    expect(probes).toHaveLength(2);

    await failIdentityRekey(db, ledger.id, new Error("rekey failed"));
    await resumePendingIdentityRekeys(db, "old@example.test", options);
    expect(probes).toHaveLength(3);
  });

  it("does not remember an idle answer read while a rekey was being begun", async () => {
    let releaseProbe!: () => void;
    const probeHeld = new Promise<void>((resolve) => {
      releaseProbe = resolve;
    });
    let probeCount = 0;
    const { db, probes } = ledgerDb(async () => {
      probeCount += 1;
      if (probeCount === 1) await probeHeld;
      return [];
    });
    const options = { ensureLedger: false, cacheIdle: true };

    const racing = resumePendingIdentityRekeys(db, "old@example.test", options);
    await beginIdentityRekey(db, "old@example.test", "new@example.test");
    releaseProbe();
    await racing;
    await resumePendingIdentityRekeys(db, "old@example.test", options);

    expect(probes).toHaveLength(2);
  });
});
