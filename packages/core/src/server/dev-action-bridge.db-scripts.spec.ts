import { execFile } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { H3 } from "h3";
import { toNodeHandler } from "h3/node";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { closePgliteClients, getPgliteClient } from "../db/client.js";
import {
  hashDatabaseKey,
  mountDevActionForwardRoute,
  removeDevActionDiscoveryFile,
  writeDevActionDiscoveryFile,
} from "./dev-action-bridge.js";

vi.mock("./framework-request-handler.js", () => ({
  getH3App: (app: H3) => app,
}));

const runner = new URL("../scripts/runner.ts", import.meta.url);

describe("database scripts while another process holds PGlite", () => {
  let root: string;
  let url: string;
  let app: H3;
  let server: ReturnType<typeof createServer> | undefined;
  let db: Awaited<ReturnType<typeof getPgliteClient>>;

  const env = (): NodeJS.ProcessEnv => ({
    ...process.env,
    HOME: root,
    USERPROFILE: root,
    DATABASE_URL: url,
    NODE_ENV: "test",
    AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT: "local",
    AGENT_USER_EMAIL: "owner@example.test",
    AGENT_ORG_SCOPE: "personal",
    SECRETS_ENCRYPTION_KEY: "test-only-placeholder-not-a-secret",
  });

  const runAction = (action: string, args: string[] = []) =>
    promisify(execFile)(
      process.execPath,
      [
        "--import",
        import.meta.resolve("tsx"),
        "--input-type=module",
        "-e",
        `import { runScript } from ${JSON.stringify(runner.href)}; await runScript();`,
        "run.ts",
        action,
        ...args,
      ],
      { cwd: root, env: env(), maxBuffer: 10 * 1024 * 1024 },
    );

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), "dev-db-scripts-"));
    url = "pglite:" + join(root, "db");
    vi.stubEnv("HOME", root);
    vi.stubEnv("USERPROFILE", root);
    vi.stubEnv("DATABASE_URL", url);
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT", "local");

    db = await getPgliteClient(url);
    await db.exec(`
      CREATE TABLE notes (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        body TEXT
      );
      INSERT INTO notes (id, owner_email, body)
      VALUES
        ('n-exec', 'owner@example.test', 'before'),
        ('n-patch', 'owner@example.test', 'Hello old world'),
        ('n-reset', 'local@localhost', 'legacy row');
      CREATE TABLE settings (
        key TEXT PRIMARY KEY,
        value TEXT,
        updated_at BIGINT
      );
      INSERT INTO settings (key, value, updated_at)
      VALUES (
        'persisted-env-vars',
        '{"KEEP":"yes","BUILDER_PRIVATE_KEY":"placeholder","BUILDER_USER_ID":"placeholder"}',
        0
      );
      INSERT INTO settings (key, value, updated_at)
      VALUES ('user-api-key:openai:legacy@example.test', '"legacy-placeholder"', 0);
      INSERT INTO settings (key, value, updated_at)
      VALUES (
        'u:owner@example.test:credential:EXAMPLE',
        '{"value":"plaintext-placeholder"}',
        0
      );
      CREATE TABLE oauth_tokens (
        provider TEXT NOT NULL,
        account_id TEXT NOT NULL,
        owner TEXT,
        tokens TEXT,
        PRIMARY KEY (provider, account_id)
      );
      INSERT INTO oauth_tokens (provider, account_id, owner, tokens)
      VALUES ('example', 'account-1', 'owner@example.test', 'plaintext-token-placeholder');
    `);

    app = new H3();
    mountDevActionForwardRoute(app, {});
    server = createServer(toNodeHandler(app));
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Missing dev server port");
    }
    writeDevActionDiscoveryFile(
      root,
      `http://127.0.0.1:${address.port}`,
      hashDatabaseKey(url),
    );
  }, 90_000);

  afterAll(async () => {
    removeDevActionDiscoveryFile(root);
    if (server) {
      server.closeAllConnections();
      if (server.listening) {
        await new Promise<void>((resolve) => server?.close(() => resolve()));
      }
    }
    await closePgliteClients();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    await rm(root, { recursive: true, force: true });
  });

  function firstRow<T>(rows: T[]): T {
    const row = rows[0];
    if (!row) throw new Error("Expected at least one row");
    return row;
  }

  it("runs db-check-scoping through the dev server and keeps its exit code out of the server", async () => {
    await db.exec(`CREATE TABLE leaky_table (id TEXT PRIMARY KEY, body TEXT)`);
    const previousExitCode = process.exitCode;
    process.exitCode = undefined;
    try {
      const failure = await runAction("db-check-scoping").catch(
        (error) => error,
      );
      expect(failure).toMatchObject({ code: 1 });
      expect(failure.stdout).toContain("Tables denied to raw database tools:");
      expect(failure.stdout).toContain("leaky_table");
      expect(process.exitCode).toBeUndefined();

      await db.exec(`DROP TABLE leaky_table`);
      const passed = await runAction("db-check-scoping", ["--format", "json"]);
      expect(JSON.parse(passed.stdout)).toMatchObject({
        tables: [{ table: "notes", issues: [] }],
      });
    } finally {
      process.exitCode = previousExitCode;
      await db.exec(`DROP TABLE IF EXISTS leaky_table`);
    }
  });

  it("reads db-schema through the dev server as text and JSON", async () => {
    const text = await runAction("db-schema");
    expect(text.stdout).toContain("Table: notes (3 columns)");
    const json = await runAction("db-schema", ["--format", "json"]);
    expect(JSON.parse(json.stdout)).toMatchObject({
      database: url,
      tables: [
        { name: "notes" },
        { name: "oauth_tokens" },
        { name: "settings" },
      ],
    });

    const other = join(root, "other-schema-db");
    const local = await runAction("db-schema", [
      "--db",
      other,
      "--format",
      "json",
    ]);
    expect(JSON.parse(local.stdout)).toEqual({
      database: "pglite:" + other,
      tables: [],
    });
  });

  it("runs db-exec through the dev server against its scoped database", async () => {
    const result = await runAction("db-exec", [
      "--sql",
      "UPDATE notes SET body = ? WHERE id = ?",
      "--args",
      JSON.stringify(["after", "n-exec"]),
    ]);
    expect(result.stdout).toContain("Changes: 1");
    const rows = await db.query<{ body: string }>(
      `SELECT body FROM notes WHERE id = 'n-exec'`,
    );
    expect(rows.rows).toEqual([{ body: "after" }]);
  });

  it("runs db-patch through the dev server against its scoped database", async () => {
    const result = await runAction("db-patch", [
      "--table",
      "notes",
      "--column",
      "body",
      "--where",
      "id = 'n-patch'",
      "--find",
      "old world",
      "--replace",
      "new world",
    ]);
    expect(result.stdout).toContain("Applied: 1/1");
    const rows = await db.query<{ body: string }>(
      `SELECT body FROM notes WHERE id = 'n-patch'`,
    );
    expect(rows.rows).toEqual([{ body: "Hello new world" }]);
  });

  it("runs db-reset-dev-owner through the dev server", async () => {
    const result = await runAction("db-reset-dev-owner", [
      "--to",
      "new-owner@example.test",
      "--table",
      "notes",
    ]);
    expect(result.stdout).toContain("reassigned 1 row(s)");
    const rows = await db.query<{ owner_email: string }>(
      `SELECT owner_email FROM notes WHERE id = 'n-reset'`,
    );
    expect(rows.rows).toEqual([{ owner_email: "new-owner@example.test" }]);
  });

  it("runs db-wipe-leaked-builder-keys through the dev server", async () => {
    const result = await runAction("db-wipe-leaked-builder-keys");
    expect(result.stdout).toContain("removed 2 key(s)");
    const rows = await db.query<{ value: string }>(
      `SELECT value FROM settings WHERE key = 'persisted-env-vars'`,
    );
    expect(JSON.parse(firstRow(rows.rows).value)).toEqual({ KEEP: "yes" });
  });

  it("keeps a --db override local instead of sending it to the dev server", async () => {
    const other = join(root, "other-db");
    const result = await runAction("db-check-scoping", [
      "--db",
      other,
      "--format",
      "json",
    ]);
    expect(JSON.parse(result.stdout)).toEqual({ tables: [] });
  });

  it.each([
    "db-migrate-user-api-keys",
    "db-migrate-encrypt-credentials",
    "db-migrate-encrypt-oauth-tokens",
  ])("%s says plainly to close `pnpm dev` first", async (action) => {
    const failure = await runAction(action).catch((error) => error);
    expect(failure).toMatchObject({ code: 1 });
    expect(failure.stderr).toMatch(/already owned by process \d+/);
    expect(failure.stderr).toContain("Close `pnpm dev` first");
  });

  it("leaves the migration rows untouched when they refuse to run", async () => {
    const legacy = await db.query<{ value: string }>(
      `SELECT value FROM settings WHERE key = 'user-api-key:openai:legacy@example.test'`,
    );
    expect(JSON.parse(firstRow(legacy.rows).value)).toBe("legacy-placeholder");
    const credential = await db.query<{ value: string }>(
      `SELECT value FROM settings WHERE key = 'u:owner@example.test:credential:EXAMPLE'`,
    );
    expect(JSON.parse(firstRow(credential.rows).value)).toEqual({
      value: "plaintext-placeholder",
    });
    const oauth = await db.query<{ tokens: string }>(
      `SELECT tokens FROM oauth_tokens WHERE provider = 'example' AND account_id = 'account-1'`,
    );
    expect(firstRow(oauth.rows).tokens).toBe("plaintext-token-placeholder");
  });
});
