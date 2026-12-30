import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const identityRows = new Map<string, Record<string, unknown>>();
  return {
    isLocalDatabase: vi.fn(() => false),
    getDatabaseUrl: vi.fn(() => "postgres://db.example/app"),
    getAppConfig: vi.fn(() => ({
      migration: { deployContext: undefined as string | undefined },
      database: { schema: "public" },
    })),
    identityRows,
    mutateSetting: vi.fn(
      async (
        key: string,
        updater: (
          current: Record<string, unknown> | null,
        ) => Record<string, unknown> | Promise<Record<string, unknown>>,
      ) => {
        const current = identityRows.has(key) ? identityRows.get(key)! : null;
        const next = await updater(current);
        identityRows.set(key, next);
        return next;
      },
    ),
    runMigrations: vi.fn(() => vi.fn(async () => {})),
    runBetterAuthMigrations: vi.fn(async () => {}),
    runAutomationRunMigrations: vi.fn(async () => {}),
    runAutomationTriggerEventMigrations: vi.fn(async () => {}),
    runAutomationSchedulerHealthMigrations: vi.fn(async () => {}),
    runFrameworkSchemaEnsures: vi.fn(async () => {}),
    ensureSharingAccessIndexes: vi.fn(async () => 0),
    ensureSharesTableColumns: vi.fn(async () => 0),
    order: [] as string[],
    identitySsoMigrations: [
      {
        version: 1,
        name: "identity-sso-flow-state-and-jti",
        sql: "CREATE TABLE identity_sso_flow_state",
      },
    ],
    agentToolApprovalMigrations: [
      {
        version: 1,
        name: "agent-tool-approvals-table-and-index",
        sql: "CREATE TABLE agent_tool_approvals",
      },
    ],
    remoteDeviceMigrations: [
      {
        version: 1,
        name: "remote-device-table-and-indexes",
        sql: "CREATE TABLE integration_remote_devices",
      },
    ],
  };
});

vi.mock("../agent/context-xray/migrations.js", () => ({
  CONTEXT_XRAY_MIGRATIONS: [],
}));
vi.mock("../agent/observational-memory/migrations.js", () => ({
  OBSERVATIONAL_MEMORY_MIGRATIONS: [],
}));
vi.mock("../agent/tool-approval-migrations.js", () => ({
  AGENT_TOOL_APPROVAL_MIGRATIONS: mocks.agentToolApprovalMigrations,
  AGENT_TOOL_APPROVAL_MIGRATIONS_TABLE: "_agent_tool_approval_migrations",
}));
vi.mock("../app-config/index.js", () => ({
  getAppConfig: mocks.getAppConfig,
}));
vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  isLocalDatabase: mocks.isLocalDatabase,
  getDatabaseUrl: mocks.getDatabaseUrl,
}));
vi.mock("../db/store-registry.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/store-registry.js")>()),
  withStoreMigrationLock: (run: () => Promise<unknown>) => run(),
}));
vi.mock("../db/migrations.js", () => ({
  runMigrations: mocks.runMigrations,
}));
vi.mock("../jobs/run-history.js", () => ({
  runAutomationRunMigrations: mocks.runAutomationRunMigrations,
}));
vi.mock("../triggers/event-queue.js", () => ({
  runAutomationTriggerEventMigrations:
    mocks.runAutomationTriggerEventMigrations,
}));
vi.mock("../settings/store.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../settings/store.js")>()),
  mutateSetting: mocks.mutateSetting,
}));
vi.mock("../jobs/scheduler-health.js", () => ({
  runAutomationSchedulerHealthMigrations:
    mocks.runAutomationSchedulerHealthMigrations,
}));
vi.mock("../oauth-tokens/migrations.js", () => ({
  OAUTH_TOKEN_MIGRATIONS: [],
  OAUTH_TOKEN_MIGRATIONS_TABLE: "_oauth_token_migrations",
}));
vi.mock("../org/migrations.js", () => ({
  ORG_MIGRATIONS: [],
}));
vi.mock("../integrations/remote-device-migrations.js", () => ({
  REMOTE_DEVICE_MIGRATIONS: mocks.remoteDeviceMigrations,
  REMOTE_DEVICE_MIGRATIONS_TABLE: "_remote_device_migrations",
}));
vi.mock("./identity-sso-migrations.js", () => ({
  IDENTITY_SSO_MIGRATIONS: mocks.identitySsoMigrations,
}));
vi.mock("./better-auth-migrations.js", () => ({
  runBetterAuthMigrations: mocks.runBetterAuthMigrations,
}));
vi.mock("./release-schema.js", () => ({
  runFrameworkSchemaEnsures: mocks.runFrameworkSchemaEnsures,
}));
vi.mock("../sharing/share-columns.js", () => ({
  ensureSharesTableColumns: mocks.ensureSharesTableColumns,
}));
vi.mock("../sharing/indexes.js", () => ({
  ensureSharingAccessIndexes: mocks.ensureSharingAccessIndexes,
}));

import { DATABASE_IDENTITY_SETTING_KEY } from "./database-identity.js";
import { runFrameworkReleaseMigrations } from "./release-migrations.js";

describe("runFrameworkReleaseMigrations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAppConfig.mockReturnValue({
      migration: { deployContext: undefined },
      database: { schema: "public" },
    });
    mocks.isLocalDatabase.mockReturnValue(false);
    mocks.getDatabaseUrl.mockReturnValue("postgres://db.example/app");
    mocks.identityRows.clear();
    mocks.order.length = 0;
    mocks.runFrameworkSchemaEnsures.mockImplementation(async () => {
      mocks.order.push("schema-ensures");
    });
    mocks.ensureSharingAccessIndexes.mockImplementation(async () => {
      mocks.order.push("sharing-indexes");
      return 0;
    });
  });

  // Most framework tables have no migration list at all — their only definition
  // is the owning store's `ensureTable()`, which production serverless never
  // runs. Without this call the release step creates a fraction of the schema
  // and reports success.
  it("creates the stores' own schema, before the sharing indexes", async () => {
    await runFrameworkReleaseMigrations(null);

    expect(mocks.runFrameworkSchemaEnsures).toHaveBeenCalledTimes(1);
    expect(mocks.order).toEqual(["schema-ensures", "sharing-indexes"]);
  });

  it("propagates a schema-ensure failure instead of migrating on regardless", async () => {
    mocks.runFrameworkSchemaEnsures.mockRejectedValueOnce(new Error("boom"));

    await expect(runFrameworkReleaseMigrations(null)).rejects.toThrow("boom");
    expect(mocks.ensureSharingAccessIndexes).not.toHaveBeenCalled();
  });

  describe("database identity", () => {
    it("records identity after schema ensures, before the sharing indexes", async () => {
      mocks.getAppConfig.mockReturnValue({
        migration: { deployContext: undefined },
        database: { schema: "public" },
        app: { slug: "chat" },
      });

      await runFrameworkReleaseMigrations(null);

      expect(mocks.mutateSetting).toHaveBeenCalledTimes(1);
      const schemaEnsuresOrder =
        mocks.runFrameworkSchemaEnsures.mock.invocationCallOrder[0];
      const identityOrder = mocks.mutateSetting.mock.invocationCallOrder[0];
      const laterStepOrder =
        mocks.ensureSharingAccessIndexes.mock.invocationCallOrder[0];
      expect(identityOrder).toBeGreaterThan(schemaEnsuresOrder);
      expect(identityOrder).toBeLessThan(laterStepOrder);
      expect(
        mocks.identityRows.get(DATABASE_IDENTITY_SETTING_KEY),
      ).toMatchObject({ app: "chat" });
    });

    it("never lets a second app overwrite the first app recorded for this database (CAS)", async () => {
      mocks.getAppConfig.mockReturnValue({
        migration: { deployContext: undefined },
        database: { schema: "public" },
        app: { slug: "factory" },
      });
      await runFrameworkReleaseMigrations(null);

      mocks.getAppConfig.mockReturnValue({
        migration: { deployContext: undefined },
        database: { schema: "public" },
        app: { slug: "chat" },
      });
      await runFrameworkReleaseMigrations(null);

      expect(
        mocks.identityRows.get(DATABASE_IDENTITY_SETTING_KEY),
      ).toMatchObject({ app: "factory" });
    });

    it("skips without failing the release when no app identity is configured", async () => {
      mocks.getAppConfig.mockReturnValue({
        migration: { deployContext: undefined },
        database: { schema: "public" },
      });

      await expect(
        runFrameworkReleaseMigrations(null),
      ).resolves.toBeUndefined();

      expect(mocks.mutateSetting).not.toHaveBeenCalled();
      expect(mocks.ensureSharingAccessIndexes).toHaveBeenCalled();
    });

    it("fails the release when recording identity fails, like a schema-ensure failure", async () => {
      mocks.getAppConfig.mockReturnValue({
        migration: { deployContext: undefined },
        database: { schema: "public" },
        app: { slug: "chat" },
      });
      mocks.mutateSetting.mockRejectedValueOnce(new Error("db unreachable"));

      await expect(runFrameworkReleaseMigrations(null)).rejects.toThrow(
        "db unreachable",
      );
      expect(mocks.ensureSharingAccessIndexes).not.toHaveBeenCalled();
    });
  });

  it("leaves lists folded into stores to the store pass", async () => {
    await runFrameworkReleaseMigrations(null);

    const migrationTables = mocks.runMigrations.mock.calls.map(
      ([, options]) => (options as { table: string }).table,
    );
    for (const folded of [
      "_agent_tool_approval_migrations",
      "_identity_sso_migrations",
      "_remote_device_migrations",
      "_chat_thread_schema_migrations",
      "_agent_run_migrations",
      "_agent_harness_session_migrations",
      "_usage_alert_migrations",
      "_oauth_token_migrations",
      "_observability_migrations",
      "_workspace_connections_migrations",
      "_org_migrations",
      "_context_xray_migrations",
      "_observational_memory_migrations",
      "_better_auth_migrations",
    ]) {
      expect(migrationTables).not.toContain(folded);
    }
    expect(mocks.runAutomationTriggerEventMigrations).not.toHaveBeenCalled();
    expect(mocks.runFrameworkSchemaEnsures).toHaveBeenCalled();
  });

  it("fails a production release migration that resolved to a local database", async () => {
    mocks.getAppConfig.mockReturnValue({
      migration: { deployContext: "production" },
    });
    mocks.isLocalDatabase.mockReturnValue(true);
    mocks.getDatabaseUrl.mockReturnValue("pglite:/tmp/release-test");

    await expect(runFrameworkReleaseMigrations(null)).rejects.toThrow(
      /unusable database/,
    );
    expect(mocks.runFrameworkSchemaEnsures).not.toHaveBeenCalled();
    expect(mocks.ensureSharingAccessIndexes).not.toHaveBeenCalled();
  });

  it("rejects a local database when a production migration command runs outside a deploy", async () => {
    mocks.getDatabaseUrl.mockReturnValue("pglite:/tmp/release-test");
    await expect(
      runFrameworkReleaseMigrations(null, { requirePostgres: true }),
    ).rejects.toThrow(/unusable database/);
    expect(mocks.runFrameworkSchemaEnsures).not.toHaveBeenCalled();
  });

  it.each(["pglite://memory", "https://example.com/database"])(
    "rejects unsupported production database URL %s",
    async (url) => {
      mocks.getDatabaseUrl.mockReturnValue(url);
      await expect(
        runFrameworkReleaseMigrations(null, { requirePostgres: true }),
      ).rejects.toThrow(/unusable database/);
    },
  );

  it("allows a local database on a beta branch-deploy build", async () => {
    mocks.getAppConfig.mockReturnValue({
      migration: { deployContext: "branch-deploy" },
    });
    mocks.isLocalDatabase.mockReturnValue(true);

    await expect(runFrameworkReleaseMigrations(null)).resolves.toBeUndefined();
    expect(mocks.ensureSharingAccessIndexes).toHaveBeenCalled();
  });

  it("fails when the production database url is a masked secret", async () => {
    mocks.getAppConfig.mockReturnValue({
      migration: { deployContext: "production" },
    });
    mocks.isLocalDatabase.mockReturnValue(false);
    mocks.getDatabaseUrl.mockReturnValue("****************uire");

    await expect(runFrameworkReleaseMigrations(null)).rejects.toThrow(
      /masked secret/,
    );
    expect(mocks.ensureSharingAccessIndexes).not.toHaveBeenCalled();
  });

  it("allows a production release migration against a remote database", async () => {
    mocks.getAppConfig.mockReturnValue({
      migration: { deployContext: "production" },
    });
    mocks.isLocalDatabase.mockReturnValue(false);

    await expect(runFrameworkReleaseMigrations(null)).resolves.toBeUndefined();
    expect(mocks.ensureSharingAccessIndexes).toHaveBeenCalled();
  });

  describe("timing logs", () => {
    afterEach(() => {
      vi.unstubAllEnvs();
      vi.restoreAllMocks();
    });

    function loggedLines(log: { mock: { calls: unknown[][] } }): string[] {
      return log.mock.calls.map(([line]) => String(line));
    }

    it("logs startup and completion time for a successful release", async () => {
      vi.stubEnv("VITEST", "");
      const log = vi.spyOn(console, "log").mockImplementation(() => {});

      await runFrameworkReleaseMigrations(null);

      const lines = loggedLines(log);
      expect(
        lines.some((line) =>
          /^\[db\] Migration runtime ready \d+ms after process start$/.test(
            line,
          ),
        ),
      ).toBe(true);
      expect(
        lines.some((line) =>
          /^\[db\] Framework release migrations finished in \d+ms \(lock wait \d+ms\)$/.test(
            line,
          ),
        ),
      ).toBe(true);
    });

    it("logs a failure, not completion, when the release throws", async () => {
      vi.stubEnv("VITEST", "");
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      mocks.runFrameworkSchemaEnsures.mockRejectedValueOnce(new Error("boom"));

      await expect(runFrameworkReleaseMigrations(null)).rejects.toThrow("boom");

      const lines = loggedLines(log);
      expect(
        lines.some((line) =>
          /^\[db\] Framework release migrations failed after \d+ms \(lock wait \d+ms\)$/.test(
            line,
          ),
        ),
      ).toBe(true);
      expect(lines.some((line) => line.includes("finished in"))).toBe(false);
    });

    it("stays quiet under vitest", async () => {
      const log = vi.spyOn(console, "log").mockImplementation(() => {});

      await runFrameworkReleaseMigrations(null);

      expect(
        loggedLines(log).some((line) => line.startsWith("[db] Migration")),
      ).toBe(false);
    });
  });
});
