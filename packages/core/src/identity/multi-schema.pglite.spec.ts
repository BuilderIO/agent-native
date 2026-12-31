import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AGENT_AUDIT_LOG_CREATE_SQL } from "../audit/store.js";
import type { DbExec } from "../db/client.js";
import { offboardMember } from "./offboard.js";
import {
  __resetAppIdentityColumnsForTests,
  registerIdentityColumns,
  rekeyIdentity,
  syncRegisteredIdentityColumns,
  type IdentityRekeyDb,
} from "./rekey.js";

function toDbExec(pglite: PGlite): DbExec {
  const wrap = (runner: Pick<PGlite, "query">): DbExec => ({
    execute: async (input) => {
      const sql = typeof input === "string" ? input : input.sql;
      const args = typeof input === "string" ? [] : (input.args ?? []);
      let i = 0;
      const pgSql = sql.replace(/\?/g, () => `$${++i}`);
      const res = await runner.query(pgSql, args as unknown[]);
      return {
        rows: res.rows as Array<Record<string, unknown>>,
        rowsAffected: res.affectedRows ?? 0,
      };
    },
    transaction: async (fn) => pglite.transaction((tx) => fn(wrap(tx))),
  });
  return wrap(pglite);
}

function toRekeyDb(pglite: PGlite): IdentityRekeyDb {
  const wrap = (runner: Pick<PGlite, "query">): IdentityRekeyDb => ({
    unsafe: async (sql, args = []) => {
      const res = await runner.query(sql, args);
      const rows = res.rows as Array<Record<string, unknown>> & {
        count?: number;
      };
      rows.count = res.affectedRows ?? 0;
      return rows;
    },
    transaction: async (fn) => pglite.transaction((tx) => fn(wrap(tx))),
  });
  return wrap(pglite);
}

describe("multi-schema identity offboarding and rekeying", () => {
  let pglite: PGlite;
  let db: DbExec;
  let rekeyDb: IdentityRekeyDb;

  beforeEach(async () => {
    __resetAppIdentityColumnsForTests();
    pglite = new PGlite();
    db = toDbExec(pglite);
    rekeyDb = toRekeyDb(pglite);

    vi.stubEnv("AGENT_NATIVE_DB_SCHEMA", "app_crm");
    const dbClientMod = await import("../db/client.js");
    vi.spyOn(dbClientMod, "getDbExec").mockReturnValue(db);

    await pglite.exec(`
      CREATE TABLE public."user" (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE
      );
      CREATE TABLE public."session" (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL
      );
      CREATE TABLE public.org_members (
        id TEXT PRIMARY KEY,
        org_id TEXT NOT NULL,
        email TEXT NOT NULL,
        federation_removal_pending_at BIGINT
      );
      CREATE TABLE public.settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at BIGINT NOT NULL
      );
      ${AGENT_AUDIT_LOG_CREATE_SQL};
      CREATE TABLE public.identity_retired_emails (
        email TEXT PRIMARY KEY,
        retired_at BIGINT NOT NULL,
        retiring_account_id TEXT
      );
      CREATE TABLE public.identity_rekeys (
        id TEXT PRIMARY KEY,
        old_email TEXT NOT NULL,
        new_email TEXT NOT NULL,
        status TEXT NOT NULL,
        error TEXT,
        actor_email TEXT,
        counts_json TEXT,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL,
        completed_at BIGINT
      );

      CREATE SCHEMA app_mail;
      CREATE SCHEMA app_crm;

      CREATE TABLE app_mail.contacts (
        id TEXT PRIMARY KEY,
        org_id TEXT NOT NULL,
        owner_email TEXT NOT NULL
      );
      CREATE TABLE app_crm.contacts (
        id TEXT PRIMARY KEY,
        org_id TEXT NOT NULL,
        owner_email TEXT NOT NULL
      );
      CREATE TABLE app_crm.deals (
        id TEXT PRIMARY KEY,
        org_id TEXT NOT NULL,
        owner_email TEXT NOT NULL,
        assignee_email TEXT
      );
      CREATE TABLE app_crm.deal_shares (
        id TEXT PRIMARY KEY,
        resource_id TEXT NOT NULL,
        principal_type TEXT NOT NULL,
        principal_id TEXT NOT NULL,
        org_id TEXT NOT NULL
      );

      INSERT INTO public."user" (id, email) VALUES
        ('u1', 'leaver@example.test'),
        ('u2', 'keeper@example.test');
      INSERT INTO public.org_members (id, org_id, email) VALUES
        ('m1', 'org-1', 'leaver@example.test'),
        ('m2', 'org-1', 'keeper@example.test');
      INSERT INTO app_mail.contacts (id, org_id, owner_email) VALUES
        ('mc1', 'org-1', 'leaver@example.test');
      INSERT INTO app_crm.contacts (id, org_id, owner_email) VALUES
        ('cc1', 'org-1', 'leaver@example.test');
      INSERT INTO app_crm.deals (id, org_id, owner_email, assignee_email) VALUES
        ('d1', 'org-1', 'leaver@example.test', 'leaver@example.test');
      INSERT INTO app_crm.deal_shares (id, resource_id, principal_type, principal_id, org_id) VALUES
        ('s1', 'd1', 'user', 'leaver@example.test', 'org-1');
    `);
  });

  afterEach(async () => {
    __resetAppIdentityColumnsForTests();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await pglite.close();
  });

  it("offboards across sibling schemas using persisted policies without in-process registration", async () => {
    registerIdentityColumns([
      {
        schema: "app_crm",
        table: "deals",
        column: "assignee_email",
        emailChange: "rekey",
        offboard: "transfer",
        reason: "Deals reassign to successor when a member leaves.",
      },
    ]);
    await syncRegisteredIdentityColumns();

    // Simulate another app process that did not import app_crm's schema/registration.
    __resetAppIdentityColumnsForTests();
    vi.stubEnv("AGENT_NATIVE_DB_SCHEMA", "app_mail");

    const result = await offboardMember(db, "leaver@example.test", {
      transferTo: "keeper@example.test",
      orgId: "org-1",
    });
    expect(result.transferredRows).toBe(4);

    const mailContacts = await pglite.query<{ owner_email: string }>(
      `SELECT owner_email FROM app_mail.contacts WHERE id = 'mc1'`,
    );
    const crmContacts = await pglite.query<{ owner_email: string }>(
      `SELECT owner_email FROM app_crm.contacts WHERE id = 'cc1'`,
    );
    const deals = await pglite.query<{
      owner_email: string;
      assignee_email: string;
    }>(`SELECT owner_email, assignee_email FROM app_crm.deals WHERE id = 'd1'`);
    const shares = await pglite.query<{ id: string }>(
      `SELECT id FROM app_crm.deal_shares WHERE id = 's1'`,
    );

    expect(mailContacts.rows[0]?.owner_email).toBe("keeper@example.test");
    expect(crmContacts.rows[0]?.owner_email).toBe("keeper@example.test");
    expect(deals.rows[0]).toEqual({
      owner_email: "keeper@example.test",
      assignee_email: "keeper@example.test",
    });
    expect(shares.rows).toHaveLength(0);
  });

  it("rekeys across sibling schemas and fails closed on unregistered identity columns", async () => {
    registerIdentityColumns([
      {
        schema: "app_crm",
        table: "deals",
        column: "assignee_email",
        emailChange: "rekey",
        offboard: "transfer",
        reason: "Deals follow the renamed member email.",
      },
    ]);
    await syncRegisteredIdentityColumns();
    __resetAppIdentityColumnsForTests();
    vi.stubEnv("AGENT_NATIVE_DB_SCHEMA", "app_mail");

    await rekeyIdentity(rekeyDb, "leaver@example.test", "renamed@example.test");

    const mailContacts = await pglite.query<{ owner_email: string }>(
      `SELECT owner_email FROM app_mail.contacts WHERE id = 'mc1'`,
    );
    const crmContacts = await pglite.query<{ owner_email: string }>(
      `SELECT owner_email FROM app_crm.contacts WHERE id = 'cc1'`,
    );
    const deals = await pglite.query<{
      owner_email: string;
      assignee_email: string;
    }>(`SELECT owner_email, assignee_email FROM app_crm.deals WHERE id = 'd1'`);
    const shares = await pglite.query<{ principal_id: string }>(
      `SELECT principal_id FROM app_crm.deal_shares WHERE id = 's1'`,
    );

    expect(mailContacts.rows[0]?.owner_email).toBe("renamed@example.test");
    expect(crmContacts.rows[0]?.owner_email).toBe("renamed@example.test");
    expect(deals.rows[0]).toEqual({
      owner_email: "renamed@example.test",
      assignee_email: "renamed@example.test",
    });
    expect(shares.rows[0]?.principal_id).toBe("renamed@example.test");

    await pglite.exec(
      `CREATE TABLE app_crm.leads (id TEXT PRIMARY KEY, rep_email TEXT)`,
    );
    await expect(
      offboardMember(db, "renamed@example.test", {
        transferTo: "keeper@example.test",
        orgId: "org-1",
      }),
    ).rejects.toThrow(/^app_crm\.leads\.rep_email /);
    await expect(
      rekeyIdentity(rekeyDb, "renamed@example.test", "third@example.test"),
    ).rejects.toThrow(/^app_crm\.leads\.rep_email /);
  });

  it("rekeys owner_email in custom schemas recorded only via framework.database_identity:<schema>", async () => {
    registerIdentityColumns([
      {
        schema: "app_crm",
        table: "deals",
        column: "assignee_email",
        emailChange: "rekey",
        offboard: "transfer",
        reason: "Deals follow the renamed member email.",
      },
    ]);
    await syncRegisteredIdentityColumns();
    await pglite.exec(`
      CREATE SCHEMA custom_crm;
      CREATE TABLE custom_crm.notes (id TEXT PRIMARY KEY, owner_email TEXT NOT NULL);
      INSERT INTO custom_crm.notes (id, owner_email) VALUES ('n1', 'leaver@example.test');
      INSERT INTO public.settings (key, value, updated_at) VALUES ('framework.database_identity:custom_crm', '{"schema":"custom_crm"}', 0);
    `);
    __resetAppIdentityColumnsForTests();
    vi.stubEnv("AGENT_NATIVE_DB_SCHEMA", "app_mail");

    await rekeyIdentity(rekeyDb, "leaver@example.test", "renamed@example.test");

    const notes = await pglite.query<{ owner_email: string }>(
      `SELECT owner_email FROM custom_crm.notes WHERE id = 'n1'`,
    );
    expect(notes.rows[0]?.owner_email).toBe("renamed@example.test");
  });

  it("rejects conflicting identity policies registered with implicit vs explicit schema", () => {
    vi.stubEnv("AGENT_NATIVE_DB_SCHEMA", "app_crm");
    registerIdentityColumns([
      {
        table: "deals",
        column: "reviewer_email",
        emailChange: "rekey",
        offboard: "transfer",
        reason: "Deals track their reviewer.",
      },
    ]);
    expect(() =>
      registerIdentityColumns([
        {
          schema: "app_crm",
          table: "deals",
          column: "reviewer_email",
          emailChange: "rekey",
          offboard: "retain",
          reason: "Conflicting explicit schema policy.",
        },
      ]),
    ).toThrow(/declared twice with different policies/i);
  });

  it("ignores views (including public compatibility views) during identity discovery and rekey", async () => {
    registerIdentityColumns([
      {
        schema: "app_crm",
        table: "deals",
        column: "assignee_email",
        emailChange: "rekey",
        offboard: "transfer",
        reason: "Deals follow the renamed member email.",
      },
    ]);
    await syncRegisteredIdentityColumns();
    await pglite.exec(`
      CREATE VIEW public.deals AS SELECT id, org_id, owner_email, assignee_email FROM app_crm.deals;
      CREATE VIEW app_crm.deal_summary AS SELECT id, owner_email FROM app_crm.deals;
    `);
    __resetAppIdentityColumnsForTests();
    vi.stubEnv("AGENT_NATIVE_DB_SCHEMA", "app_mail");

    await rekeyIdentity(rekeyDb, "leaver@example.test", "renamed@example.test");

    const deals = await pglite.query<{
      owner_email: string;
      assignee_email: string;
    }>(`SELECT owner_email, assignee_email FROM app_crm.deals WHERE id = 'd1'`);
    expect(deals.rows[0]).toEqual({
      owner_email: "renamed@example.test",
      assignee_email: "renamed@example.test",
    });
  });
});
