import { afterEach, describe, expect, it, vi } from "vitest";

const mockExecute = vi.hoisted(() => vi.fn());
const mockIsLocalDatabase = vi.hoisted(() => vi.fn());
const mockRuntimeDatabaseUrl = vi.hoisted(() => vi.fn());
const mockRuntimeDatabaseSource = vi.hoisted(() => vi.fn());
const mockGetAppConfig = vi.hoisted(() =>
  vi.fn(() => ({
    runtime: { databaseUrlUnpooled: undefined },
    database: { schema: "public" },
  })),
);

vi.mock("./client.js", () => ({
  getRuntimeDatabaseUrl: mockRuntimeDatabaseUrl,
  getRuntimeDatabaseSource: mockRuntimeDatabaseSource,
  isLocalDatabase: mockIsLocalDatabase,
  getDbExec: () => ({ execute: mockExecute }),
}));
vi.mock("../app-config/index.js", () => ({
  getAppConfig: mockGetAppConfig,
}));

import {
  BETTER_AUTH_REQUIRED_SCHEMA,
  DEFAULT_REQUIRED_SCHEMA,
  readMigrationSchemaClause,
  formatRuntimeDebugFingerprint,
  getDatabaseRuntimeFingerprint,
  getEffectiveDatabaseEnvStatus,
  getRequiredSchema,
  runDatabaseSchemaHealthCheck,
  type RuntimeDebugFingerprint,
} from "./runtime-diagnostics.js";

afterEach(() => {
  vi.unstubAllEnvs();
  mockRuntimeDatabaseUrl.mockReset();
  mockRuntimeDatabaseSource.mockReset();
  mockIsLocalDatabase.mockReset();
  mockGetAppConfig.mockReset();
  mockGetAppConfig.mockReturnValue({
    runtime: { databaseUrlUnpooled: undefined },
    database: { schema: "public" },
  });
});

describe("runtime diagnostics", () => {
  it("reports only the effective Netlify database without reading scoped secrets", () => {
    vi.stubEnv("APP_NAME", "forms");
    vi.stubEnv("FORMS_DATABASE_URL", "");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "postgres://netlify.example/db");
    mockRuntimeDatabaseUrl.mockReturnValue("postgres://netlify.example/db");
    mockRuntimeDatabaseSource.mockReturnValue("NETLIFY_DATABASE_URL");
    mockIsLocalDatabase.mockReturnValue(false);

    expect(getEffectiveDatabaseEnvStatus("DATABASE_URL")).toBe(false);
    expect(getEffectiveDatabaseEnvStatus("NETLIFY_DATABASE_URL")).toBe(true);
  });

  it("keeps a local PGlite URL local even when Netlify also has a URL", () => {
    vi.stubEnv("DATABASE_URL", "pglite:./data/pglite");
    vi.stubEnv("NETLIFY_DATABASE_URL", "postgres://netlify.example/db");
    mockRuntimeDatabaseUrl.mockReturnValue("pglite:./data/pglite");
    mockRuntimeDatabaseSource.mockReturnValue("DATABASE_URL");
    mockIsLocalDatabase.mockReturnValue(true);

    expect(getEffectiveDatabaseEnvStatus("DATABASE_URL")).toBe(false);
    expect(getEffectiveDatabaseEnvStatus("NETLIFY_DATABASE_URL")).toBe(false);
  });

  it("follows app-prefixed URL precedence when multiple URLs are present", () => {
    vi.stubEnv("APP_NAME", "forms");
    vi.stubEnv("FORMS_DATABASE_URL", "postgres://forms.example/db");
    vi.stubEnv("DATABASE_URL", "postgres://generic.example/db");
    vi.stubEnv("NETLIFY_DATABASE_URL", "postgres://netlify.example/db");
    mockRuntimeDatabaseUrl.mockReturnValue("postgres://forms.example/db");
    mockRuntimeDatabaseSource.mockReturnValue("FORMS_DATABASE_URL");
    mockIsLocalDatabase.mockReturnValue(false);

    expect(getEffectiveDatabaseEnvStatus("FORMS_DATABASE_URL")).toBe(true);
    expect(getEffectiveDatabaseEnvStatus("DATABASE_URL")).toBe(false);
    expect(getEffectiveDatabaseEnvStatus("NETLIFY_DATABASE_URL")).toBe(false);
  });

  it("follows unpooled URL precedence for request-time clients", () => {
    vi.stubEnv("APP_NAME", "forms");
    vi.stubEnv(
      "FORMS_DATABASE_URL_UNPOOLED",
      "postgres://forms-direct.example/db",
    );
    vi.stubEnv("FORMS_DATABASE_URL", "postgres://forms.example/db");
    vi.stubEnv("DATABASE_URL", "postgres://generic.example/db");
    vi.stubEnv("NETLIFY_DATABASE_URL", "postgres://netlify.example/db");
    mockRuntimeDatabaseUrl.mockReturnValue(
      "postgres://forms-direct.example/db",
    );
    mockRuntimeDatabaseSource.mockReturnValue("FORMS_DATABASE_URL_UNPOOLED");
    mockIsLocalDatabase.mockReturnValue(false);

    expect(getEffectiveDatabaseEnvStatus("FORMS_DATABASE_URL_UNPOOLED")).toBe(
      true,
    );
    expect(getEffectiveDatabaseEnvStatus("FORMS_DATABASE_URL")).toBe(false);
    expect(getEffectiveDatabaseEnvStatus("DATABASE_URL")).toBe(false);
    expect(getEffectiveDatabaseEnvStatus("NETLIFY_DATABASE_URL")).toBe(false);
  });

  it("reports an unpooled Netlify URL when it is the only remote database", () => {
    vi.stubEnv("APP_NAME", "forms");
    vi.stubEnv("FORMS_DATABASE_URL", "");
    vi.stubEnv("FORMS_DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "");
    vi.stubEnv(
      "NETLIFY_DATABASE_URL_UNPOOLED",
      "postgres://netlify-direct.example/db",
    );
    mockRuntimeDatabaseUrl.mockReturnValue(
      "postgres://netlify-direct.example/db",
    );
    mockRuntimeDatabaseSource.mockReturnValue("NETLIFY_DATABASE_URL_UNPOOLED");
    mockIsLocalDatabase.mockReturnValue(false);

    expect(getEffectiveDatabaseEnvStatus("NETLIFY_DATABASE_URL_UNPOOLED")).toBe(
      true,
    );
    expect(getEffectiveDatabaseEnvStatus("DATABASE_URL")).toBe(false);
  });

  it("reports an app-configured unpooled URL through the canonical status key", () => {
    vi.stubEnv("APP_NAME", "forms");
    vi.stubEnv("FORMS_DATABASE_URL", "");
    vi.stubEnv("FORMS_DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "");
    vi.stubEnv(
      "NETLIFY_DATABASE_URL_UNPOOLED",
      "postgres://netlify-direct.example/db",
    );
    mockGetAppConfig.mockReturnValue({
      runtime: { databaseUrlUnpooled: "postgres://configured.example/db" },
      database: { schema: "public" },
    });
    mockRuntimeDatabaseUrl.mockReturnValue("postgres://configured.example/db");
    mockRuntimeDatabaseSource.mockReturnValue("DATABASE_URL_UNPOOLED");
    mockIsLocalDatabase.mockReturnValue(false);

    expect(getEffectiveDatabaseEnvStatus("DATABASE_URL_UNPOOLED")).toBe(true);
    expect(getEffectiveDatabaseEnvStatus("NETLIFY_DATABASE_URL_UNPOOLED")).toBe(
      false,
    );
    expect(getEffectiveDatabaseEnvStatus("DATABASE_URL")).toBe(false);
  });

  it("formats runtime debug details without leaking credentials", () => {
    const details = formatRuntimeDebugFingerprint({
      app: "design",
      environment: "production",
      deployContext: "production",
      commitRef: "abc123",
      database: {
        configured: true,
        source: "DESIGN_DATABASE_URL",
        protocol: "postgresql",
        host: "ep-round-heart-pooler.us-east-1.aws.neon.tech",
        database: "neondb",
        schema: "app_design",
        urlHash: "cafef00d1234",
        netlifyDatabaseUrlConfigured: true,
        neon: {
          endpointId: "ep-round-heart",
          pooled: true,
          projectHost: "us-east-1.aws.neon.tech",
        },
      },
    } satisfies RuntimeDebugFingerprint);

    expect(details).toContain("app: design");
    expect(details).toContain("db_source: DESIGN_DATABASE_URL");
    expect(details).toContain("db_schema: app_design");
    expect(details).toContain("db_url_hash: cafef00d1234");
    expect(details).toContain("db_neon_pooled: true");
    expect(details).not.toContain("db_dialect:");
    expect(details).not.toContain("db_auth_token_configured:");
    expect(details).not.toContain("postgresql://");
    expect(details).not.toContain("password");
  });

  it("fingerprints a pooled and unpooled URL to the same Neon database identically", () => {
    mockRuntimeDatabaseSource.mockReturnValue("DATABASE_URL");

    mockRuntimeDatabaseUrl.mockReturnValue(
      "postgres://user:pw@ep-round-heart-pooler.us-east-1.aws.neon.tech/neondb",
    );
    const pooled = getDatabaseRuntimeFingerprint();

    mockRuntimeDatabaseUrl.mockReturnValue(
      "postgres://user:pw@ep-round-heart.us-east-1.aws.neon.tech/neondb",
    );
    const unpooled = getDatabaseRuntimeFingerprint();

    expect(pooled.fingerprint).toBeTruthy();
    expect(pooled.fingerprint).toBe(unpooled.fingerprint);
    expect(pooled.fingerprint).not.toContain("pw");
  });

  it("fingerprints different databases differently", () => {
    mockRuntimeDatabaseSource.mockReturnValue("DATABASE_URL");

    mockRuntimeDatabaseUrl.mockReturnValue(
      "postgres://user:pw@ep-round-heart-pooler.us-east-1.aws.neon.tech/neondb",
    );
    const first = getDatabaseRuntimeFingerprint();

    mockRuntimeDatabaseUrl.mockReturnValue(
      "postgres://user:pw@ep-other-endpoint-pooler.us-east-1.aws.neon.tech/neondb",
    );
    const second = getDatabaseRuntimeFingerprint();

    expect(first.fingerprint).not.toBe(second.fingerprint);
  });

  it("reports no fingerprint when no database is configured", () => {
    mockRuntimeDatabaseUrl.mockReturnValue("");
    mockRuntimeDatabaseSource.mockReturnValue("DATABASE_URL");

    expect(getDatabaseRuntimeFingerprint().fingerprint).toBeUndefined();
  });

  it("reports missing tables and columns from metadata probes", async () => {
    const result = await runDatabaseSchemaHealthCheck({
      required: [
        { table: "agent_runs", columns: ["id", "worker_stage"] },
        { table: "chat_threads", columns: ["id"] },
      ],
      exec: {
        async execute(query) {
          const table =
            typeof query === "string" ? "" : String(query.args?.[0] ?? "");
          if (table === "agent_runs") {
            return {
              rows: [{ column_name: "id" }],
              rowsAffected: 0,
            };
          }
          return { rows: [], rowsAffected: 0 };
        },
      },
    });

    expect(result).toMatchObject({
      ok: false,
      checked: true,
      missingTables: ["chat_threads"],
      missingColumns: [{ table: "agent_runs", column: "worker_stage" }],
    });
  });

  it("memoizes a healthy default probe but never an unhealthy one", async () => {
    vi.stubEnv("AUTH_DISABLED", "1");

    // Unhealthy first: a probe that reports a problem must be re-run, or the
    // migration that fixes it stays invisible for the memo window.
    mockExecute.mockReset();
    mockExecute.mockResolvedValue({ rows: [], rowsAffected: 0 });
    expect((await runDatabaseSchemaHealthCheck()).ok).toBe(false);
    const afterMissing = mockExecute.mock.calls.length;
    expect(afterMissing).toBeGreaterThan(0);

    expect((await runDatabaseSchemaHealthCheck()).ok).toBe(false);
    expect(mockExecute.mock.calls.length).toBe(afterMissing * 2);

    mockExecute.mockImplementation(async (query: unknown) => {
      const table =
        typeof query === "string" ? "" : String((query as any).args?.[0] ?? "");
      const required =
        DEFAULT_REQUIRED_SCHEMA.find((r) => r.table === table)?.columns ?? [];
      return {
        rows: required.map((column) => ({ column_name: column })),
        rowsAffected: 0,
      };
    });
    mockExecute.mockClear();
    expect((await runDatabaseSchemaHealthCheck()).ok).toBe(true);
    const probes = mockExecute.mock.calls.length;
    expect(probes).toBeGreaterThan(0);

    mockExecute.mockClear();
    expect((await runDatabaseSchemaHealthCheck()).ok).toBe(true);
    expect(mockExecute).not.toHaveBeenCalled();
  });

  it("requires Better Auth's tables only when auth is enabled", () => {
    expect(getRequiredSchema(true)).toEqual([
      ...DEFAULT_REQUIRED_SCHEMA,
      ...BETTER_AUTH_REQUIRED_SCHEMA,
    ]);
    expect(getRequiredSchema(false)).toEqual(DEFAULT_REQUIRED_SCHEMA);
  });

  it("reads AUTH_DISABLED for the default required set", () => {
    vi.stubEnv("AUTH_DISABLED", "true");
    expect(getRequiredSchema()).toEqual(DEFAULT_REQUIRED_SCHEMA);

    vi.stubEnv("AUTH_DISABLED", "");
    expect(getRequiredSchema()).toEqual([
      ...DEFAULT_REQUIRED_SCHEMA,
      ...BETTER_AUTH_REQUIRED_SCHEMA,
    ]);
  });

  it("reports a missing jwks table when auth is enabled", async () => {
    mockExecute.mockReset();
    mockExecute.mockImplementation(async (query: unknown) => {
      const table =
        typeof query === "string" ? "" : String((query as any).args?.[0] ?? "");
      if (table === "jwks") return { rows: [], rowsAffected: 0 };
      const required =
        [...DEFAULT_REQUIRED_SCHEMA, ...BETTER_AUTH_REQUIRED_SCHEMA].find(
          (r) => r.table === table,
        )?.columns ?? [];
      return {
        rows: required.map((column) => ({ column_name: column })),
        rowsAffected: 0,
      };
    });

    const result = await runDatabaseSchemaHealthCheck({
      exec: { execute: mockExecute },
      required: [...DEFAULT_REQUIRED_SCHEMA, ...BETTER_AUTH_REQUIRED_SCHEMA],
    });

    expect(result.ok).toBe(false);
    expect(result.missingTables).toContain("jwks");
  });

  it("does not require jwks (or the rest of Better Auth) when auth is disabled", async () => {
    vi.stubEnv("AUTH_DISABLED", "1");
    mockExecute.mockReset();
    mockExecute.mockImplementation(async (query: unknown) => {
      const table =
        typeof query === "string" ? "" : String((query as any).args?.[0] ?? "");
      const required =
        DEFAULT_REQUIRED_SCHEMA.find((r) => r.table === table)?.columns ?? [];
      return {
        rows: required.map((column) => ({ column_name: column })),
        rowsAffected: 0,
      };
    });

    const result = await runDatabaseSchemaHealthCheck({
      exec: { execute: mockExecute },
      required: DEFAULT_REQUIRED_SCHEMA,
    });

    expect(result.ok).toBe(true);
    expect(result.missingTables).not.toContain("jwks");
  });
});

describe("migration schema clause (D210)", () => {
  const fakeExec = (answers: Record<string, unknown>) => ({
    execute: async (sql: unknown) => {
      const text =
        typeof sql === "string" ? sql : String((sql as { sql?: unknown }).sql);
      const key = Object.keys(answers).find((needle) => text.includes(needle));
      if (!key) return { rows: [], rowsAffected: 0 };
      const value = answers[key];
      if (value instanceof Error) throw value;
      return { rows: value as unknown[], rowsAffected: 0 };
    },
  });

  it("reads every discovered ledger with its newest version, plus index and lock facts", async () => {
    const exec = fakeExec({
      "information_schema.columns": [
        { table_name: "mail2_migrations" },
        { table_name: "calendar_studio_migrations" },
      ],
      'from "mail2_migrations"': [{ rows: 20, max_version: 20 }],
      'from "calendar_studio_migrations"': [{ rows: 19, max_version: 19 }],
      pg_index: [{ n: 0 }],
      pg_locks: [{ n: 0 }],
    });
    const clause = await readMigrationSchemaClause(exec as never);
    expect(clause.checked).toBe(true);
    expect(clause.error).toBeUndefined();
    expect(clause.ledgers).toEqual([
      { table: "mail2_migrations", rows: 20, maxVersion: 20 },
      { table: "calendar_studio_migrations", rows: 19, maxVersion: 19 },
    ]);
    expect(clause.invalidIndexes).toBe(0);
    expect(clause.waitingLocks).toBe(0);
    expect(clause.readAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("reports an unreadable ledger as unchecked, never as an empty pass", async () => {
    const exec = fakeExec({
      "information_schema.columns": [{ table_name: "mail2_migrations" }],
      'from "mail2_migrations"': new Error(
        'relation "mail2_migrations" does not exist',
      ),
    });
    const clause = await readMigrationSchemaClause(exec as never);
    expect(clause.checked).toBe(false);
    expect(clause.error).toMatch(/does not exist/);
    expect(clause.ledgers).toEqual([]);
  });

  it("never quotes a discovered name that is not a plain identifier", async () => {
    const seen: string[] = [];
    const exec = {
      execute: async (sql: unknown) => {
        const text =
          typeof sql === "string"
            ? sql
            : String((sql as { sql?: unknown }).sql);
        seen.push(text);
        if (text.includes("information_schema.columns"))
          return {
            rows: [
              { table_name: 'mail2_migrations"; drop table users; --' },
              { table_name: "mail2_migrations" },
            ],
            rowsAffected: 0,
          };
        if (text.includes('from "mail2_migrations"'))
          return { rows: [{ rows: 1, max_version: 1 }], rowsAffected: 0 };
        return { rows: [{ n: 0 }], rowsAffected: 0 };
      },
    };
    const clause = await readMigrationSchemaClause(exec as never);
    expect(clause.ledgers.map((l) => l.table)).toEqual(["mail2_migrations"]);
    expect(seen.some((sql) => sql.includes("drop table"))).toBe(false);
  });

  it("does not pay for the ledger queries unless the caller asks", async () => {
    mockExecute.mockImplementation(async (sql: unknown) => {
      const text = String(sql);
      if (text.includes("information_schema.tables")) return { rows: [] };
      if (text.includes("information_schema.columns"))
        return { rows: [{ column_name: "id", table_name: "agent_runs" }] };
      return { rows: [], rowsAffected: 0 };
    });
    const result = await runDatabaseSchemaHealthCheck({
      exec: { execute: mockExecute } as never,
    });
    expect(result.migrations).toBeUndefined();
    expect(
      mockExecute.mock.calls.some(([sql]) =>
        String(sql).includes("information_schema.columns"),
      ),
    ).toBe(false);
  });

  it("reports configured database.schema in runtime fingerprint and defaults to public", () => {
    mockRuntimeDatabaseUrl.mockReturnValue("postgres://db.example/app");
    mockRuntimeDatabaseSource.mockReturnValue("DATABASE_URL");
    mockIsLocalDatabase.mockReturnValue(false);

    expect(getDatabaseRuntimeFingerprint().schema).toBe("public");

    mockGetAppConfig.mockReturnValue({
      runtime: { databaseUrlUnpooled: undefined },
      database: { schema: "app_forms" },
    });
    expect(getDatabaseRuntimeFingerprint().schema).toBe("app_forms");
  });

  it("discovers migration ledgers across public and dedicated app schemas", async () => {
    const exec = fakeExec({
      "information_schema.columns": [
        { table_schema: "app_forms", table_name: "forms_migrations" },
        { table_schema: "public", table_name: "mail2_migrations" },
      ],
      'from "app_forms"."forms_migrations"': [{ rows: 3, max_version: 3 }],
      'from "mail2_migrations"': [{ rows: 20, max_version: 20 }],
      pg_index: [{ n: 0 }],
      pg_locks: [{ n: 0 }],
    });
    const clause = await readMigrationSchemaClause(exec as never);
    expect(clause.checked).toBe(true);
    expect(clause.ledgers).toEqual([
      { table: "app_forms.forms_migrations", rows: 3, maxVersion: 3 },
      { table: "mail2_migrations", rows: 20, maxVersion: 20 },
    ]);
  });
});
