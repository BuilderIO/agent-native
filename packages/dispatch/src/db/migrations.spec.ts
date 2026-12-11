import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const originalEnv = {
  DATABASE_URL: process.env.DATABASE_URL,
};

let tempDir: string | null = null;

function restoreEnv() {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

async function setupTempDb() {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "dispatch-migrations-"));
  process.env.DATABASE_URL = `pglite:${tempDir}`;
  vi.resetModules();
}

beforeEach(async () => {
  await setupTempDb();
});

afterEach(async () => {
  try {
    const { closeDbExec } = await import("@agent-native/core/db");
    await closeDbExec();
  } catch {}
  restoreEnv();
  if (tempDir) {
    fs.rmSync(tempDir, { recursive: true, force: true });
    tempDir = null;
  }
  vi.restoreAllMocks();
});

describe("dispatch migrations", () => {
  it("quietly records source_health when the column already exists", async () => {
    const [{ getDbExec, runMigrations }, { dispatchMigrations }] =
      await Promise.all([
        import("@agent-native/core/db"),
        import("./migrations.js"),
      ]);
    const exec = getDbExec();
    await exec.execute(`
      CREATE TABLE dispatch_dreams (
        id TEXT PRIMARY KEY,
        source_health TEXT
      )
    `);
    await exec.execute(`
      CREATE TABLE dispatch_approval_requests (
        reviewed_at INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `);
    await exec.execute(
      "CREATE TABLE dispatch_migrations (version INTEGER PRIMARY KEY)",
    );
    await exec.execute({
      sql: "INSERT INTO dispatch_migrations VALUES (?)",
      args: [3],
    });

    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    await runMigrations(dispatchMigrations, {
      table: "dispatch_migrations",
    })({});

    await (await import("@agent-native/core/db")).closeDbExec();
    const freshExec = (await import("@agent-native/core/db")).getDbExec();
    expect(consoleError).not.toHaveBeenCalled();
    const { rows } = await freshExec.execute(
      "SELECT MAX(version) as version FROM dispatch_migrations",
    );
    // oracle-change: migration 12 adds secure broker grant delivery.
    expect(rows[0]?.version).toBe(12);
    const { rows: identityRows } = await freshExec.execute({
      sql: `SELECT table_name FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = ?`,
      args: ["identity_sso_authorization_code"],
    });
    expect(identityRows).toHaveLength(1);
    const { rows: bootstrapColumns } = await freshExec.execute({
      sql: `SELECT column_name, data_type FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = ?
        ORDER BY column_name`,
      args: ["identity_sso_bootstrap"],
    });
    expect(bootstrapColumns).toEqual(
      expect.arrayContaining([
        { column_name: "created_at", data_type: "bigint" },
        { column_name: "expires_at", data_type: "bigint" },
        { column_name: "consumed_at", data_type: "bigint" },
        { column_name: "activation_expires_at", data_type: "bigint" },
        { column_name: "browser_binding_hash", data_type: "text" },
        { column_name: "org_id", data_type: "text" },
        { column_name: "auth_provider", data_type: "text" },
      ]),
    );
    const { rows: widenedRows } = await freshExec.execute({
      sql: `SELECT column_name, data_type FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = ?
        ORDER BY column_name`,
      args: ["dispatch_approval_requests"],
    });
    expect(widenedRows.map((row) => [row.column_name, row.data_type])).toEqual([
      ["created_at", "bigint"],
      ["reviewed_at", "bigint"],
      ["updated_at", "bigint"],
    ]);
  });

  it("fills credential_key on grants that predate it, from the key they pointed at", async () => {
    const [{ getDbExec, runMigrations, closeDbExec }, { dispatchMigrations }] =
      await Promise.all([
        import("@agent-native/core/db"),
        import("./migrations.js"),
      ]);
    const exec = getDbExec();
    await exec.execute(`
      CREATE TABLE vault_secrets (
        id TEXT PRIMARY KEY,
        org_id TEXT,
        credential_key TEXT NOT NULL
      )
    `);
    await exec.execute(`
      CREATE TABLE vault_grants (
        id TEXT PRIMARY KEY,
        org_id TEXT,
        secret_id TEXT NOT NULL,
        app_id TEXT NOT NULL,
        status TEXT NOT NULL
      )
    `);
    await exec.execute(
      "CREATE TABLE dispatch_migrations (version INTEGER PRIMARY KEY)",
    );
    await exec.execute({
      sql: "INSERT INTO dispatch_migrations VALUES (?)",
      args: [9],
    });
    for (const [id, org, key] of [
      ["secret-a", "org-a", "HUBSPOT_ACCESS_TOKEN"],
      ["secret-b", "org-b", "OTHER_KEY"],
    ]) {
      await exec.execute({
        sql: "INSERT INTO vault_secrets (id, org_id, credential_key) VALUES (?, ?, ?)",
        args: [id, org, key],
      });
    }
    for (const [id, org, secretId] of [
      ["grant-matches", "org-a", "secret-a"],
      ["grant-other-org", "org-a", "secret-b"],
      ["grant-orphan", "org-a", "secret-gone"],
    ]) {
      await exec.execute({
        sql: "INSERT INTO vault_grants (id, org_id, secret_id, app_id, status) VALUES (?, ?, ?, 'coach', 'active')",
        args: [id, org, secretId],
      });
    }

    await runMigrations(dispatchMigrations, {
      table: "dispatch_migrations",
    })({});

    await closeDbExec();
    const { rows } = await (
      await import("@agent-native/core/db")
    )
      .getDbExec()
      .execute("SELECT id, credential_key FROM vault_grants ORDER BY id");
    // Only a grant whose key sits in the same organization is filled in; the
    // rest stay NULL and grant nothing until someone backfills them.
    expect(rows).toEqual([
      { id: "grant-matches", credential_key: "HUBSPOT_ACCESS_TOKEN" },
      { id: "grant-orphan", credential_key: null },
      { id: "grant-other-org", credential_key: null },
    ]);
  });

  it("still applies the grant migration once the retired vault_secrets table is gone", async () => {
    const [{ getDbExec, runMigrations, closeDbExec }, { dispatchMigrations }] =
      await Promise.all([
        import("@agent-native/core/db"),
        import("./migrations.js"),
      ]);
    const exec = getDbExec();
    await exec.execute(`
      CREATE TABLE vault_grants (
        id TEXT PRIMARY KEY,
        org_id TEXT,
        secret_id TEXT NOT NULL,
        app_id TEXT NOT NULL,
        status TEXT NOT NULL
      )
    `);
    await exec.execute({
      sql: "INSERT INTO vault_grants (id, org_id, secret_id, app_id, status) VALUES ('grant-1', 'org-a', 'secret-a', 'coach', 'active')",
      args: [],
    });
    await exec.execute(
      "CREATE TABLE dispatch_migrations (version INTEGER PRIMARY KEY)",
    );
    await exec.execute({
      sql: "INSERT INTO dispatch_migrations VALUES (?)",
      args: [9],
    });

    await runMigrations(dispatchMigrations, {
      table: "dispatch_migrations",
    })({});

    await closeDbExec();
    const freshExec = (await import("@agent-native/core/db")).getDbExec();
    const { rows: columns } = await freshExec.execute({
      sql: `SELECT column_name FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = ? AND column_name = ?`,
      args: ["vault_grants", "credential_key"],
    });
    expect(columns).toHaveLength(1);
    const { rows: grants } = await freshExec.execute(
      "SELECT id, credential_key FROM vault_grants",
    );
    expect(grants).toEqual([{ id: "grant-1", credential_key: null }]);
  });

  it("migrates a fresh install all the way without creating the retired vault_secrets table", async () => {
    const [{ getDbExec, runMigrations, closeDbExec }, { dispatchMigrations }] =
      await Promise.all([
        import("@agent-native/core/db"),
        import("./migrations.js"),
      ]);
    getDbExec();

    await runMigrations(dispatchMigrations, {
      table: "dispatch_migrations",
    })({});

    await closeDbExec();
    const exec = (await import("@agent-native/core/db")).getDbExec();
    const { rows: tables } = await exec.execute(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name LIKE 'vault\\_%'
      ORDER BY table_name
    `);
    expect(tables.map((row) => row.table_name)).toEqual([
      "vault_audit_log",
      "vault_grants",
      "vault_requests",
    ]);
    const { rows: columns } = await exec.execute({
      sql: `SELECT column_name FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = ? AND column_name = ?`,
      args: ["vault_grants", "credential_key"],
    });
    expect(columns).toHaveLength(1);
  });

  it("leaves an existing vault_secrets table and its rows alone", async () => {
    const [{ getDbExec, runMigrations, closeDbExec }, { dispatchMigrations }] =
      await Promise.all([
        import("@agent-native/core/db"),
        import("./migrations.js"),
      ]);
    const exec = getDbExec();
    await exec.execute(`
      CREATE TABLE vault_secrets (
        id TEXT PRIMARY KEY,
        org_id TEXT,
        credential_key TEXT NOT NULL
      )
    `);
    await exec.execute({
      sql: "INSERT INTO vault_secrets (id, org_id, credential_key) VALUES ('secret-a', 'org-a', 'HUBSPOT_ACCESS_TOKEN')",
      args: [],
    });

    await runMigrations(dispatchMigrations, {
      table: "dispatch_migrations",
    })({});

    await closeDbExec();
    const { rows } = await (
      await import("@agent-native/core/db")
    )
      .getDbExec()
      .execute("SELECT id, credential_key FROM vault_secrets");
    expect(rows).toEqual([
      { id: "secret-a", credential_key: "HUBSPOT_ACCESS_TOKEN" },
    ]);
  });
});

const googleBrokerCases = [
  {
    appId: "mail",
    service: "gmail",
    operation: "listMail",
    listKey: "messages",
  },
  {
    appId: "calendar",
    service: "calendar",
    operation: "listCalendars",
    listKey: "items",
  },
  {
    appId: "brain",
    service: "drive",
    operation: "listDriveFiles",
    listKey: "files",
  },
] as const;

it.each(googleBrokerCases)(
  "delivers the $service grant only to its owner and app, and fences revocation",
  async ({ appId, service, operation, listKey }) => {
    const [
      { getDbExec, runMigrations },
      { dispatchMigrations },
      { createGoogleBrokerAdmission },
      { handleGoogleBrokerRpc },
    ] = await Promise.all([
      import("@agent-native/core/db"),
      import("./migrations.js"),
      import("./google-broker-admission.js"),
      import("../server/lib/google-broker-rpc.js"),
    ]);
    await runMigrations(dispatchMigrations, { table: "dispatch_migrations" })(
      {},
    );
    const db = getDbExec();
    const admission = createGoogleBrokerAdmission(() => db);
    const providerCalls = vi.fn<typeof fetch>();
    const arrived = Promise.withResolvers<void>();
    const resume = Promise.withResolvers<void>();
    let pause = false;
    let enabled = true;
    const auth = (app: string, user = "owner") =>
      JSON.stringify({
        appId: app,
        userId: user,
        email: user + "@example.test",
      });
    const dependencies = {
      ...admission,
      authenticateApp: async (authorization: string) => {
        const { appId, userId, email } = JSON.parse(authorization);
        return { appId, userId, email };
      },
      revealHandle: (ciphertext: string) =>
        ciphertext.slice("fixture-ciphertext:".length),
      labEnabled: async () => enabled,
      resolveGoogleCredential: async () => {
        if (pause) {
          arrived.resolve();
          await resume.promise;
        }
        return { accessToken: "fake-provider-token" };
      },
      fetchProvider: providerCalls,
    };
    const call = (authorization: string, operation: string, handle?: string) =>
      handleGoogleBrokerRpc(
        {
          authorization,
          handle: handle ?? "",
          body: {
            jsonrpc: "2.0",
            id: 1,
            method: handle === undefined ? "google/claim" : "google/execute",
            params: { operation },
          },
        },
        dependencies,
      );

    await expect(
      admission.issue(
        {
          userId: "owner",
          accountId: "google-account",
          appId,
          service,
        },
        (handle) => "fixture-ciphertext:" + handle,
      ),
    ).resolves.toBe(true);
    const authorization = auth(appId);
    const different = googleBrokerCases.find(
      (option) => option.appId !== appId,
    );
    if (!different) throw new Error("Expected a second app");
    const claimed = await call(authorization, operation);
    expect(claimed.status).toBe(200);
    expect(claimed.headers.get("cache-control")).toBe("no-store");
    const {
      result: { handle },
    } = await claimed.json();
    expect(handle).toMatch(/^[a-f0-9]{64}$/);
    const [grant] = await admission.list("owner");
    if (typeof grant?.id !== "string") throw new Error("Expected a grant id");
    expect(grant.id).not.toBe(handle);
    expect(grant).not.toHaveProperty("encrypted_handle");
    await expect(admission.revoke("other-user", grant.id)).resolves.toBe(false);

    for (const access of [
      [auth(appId, "other-user"), operation],
      [auth(different.appId), operation],
      [authorization, different.operation],
    ] as const) {
      expect((await call(...access)).status).toBe(403);
      expect((await call(...access, handle)).status).toBe(403);
    }
    providerCalls.mockResolvedValueOnce(
      Response.json({
        [listKey]: [{ id: "fake-result-id" }],
        access_token: "fake-provider-token",
      }),
    );
    const result = await call(authorization, operation, handle);
    expect(await result.json()).toEqual({
      jsonrpc: "2.0",
      id: 1,
      result: { ids: ["fake-result-id"] },
    });

    enabled = false;
    expect((await call(authorization, operation, handle)).status).toBe(403);
    expect((await call(authorization, operation)).status).toBe(403);
    const audit = await db.execute(
      "SELECT COUNT(*) AS count FROM dispatch_google_broker_audit",
    );
    expect(Number(audit.rows[0]?.count)).toBe(1);
    const rate = await db.execute({
      sql: "SELECT request_count FROM dispatch_google_broker_rate WHERE app_id = ?",
      args: [appId],
    });
    expect(rate.rows[0]?.request_count).toBe(1);
    enabled = true;
    pause = true;
    const inFlight = call(authorization, operation, handle);
    try {
      await arrived.promise;
      await expect(admission.revoke("owner", grant.id)).resolves.toBe(true);
    } finally {
      resume.resolve();
      pause = false;
    }
    expect((await inFlight).status).toBe(403);
    expect((await call(authorization, operation)).status).toBe(403);
    expect((await call(authorization, operation, handle)).status).toBe(403);
    expect(providerCalls).toHaveBeenCalledTimes(1);
  },
);
