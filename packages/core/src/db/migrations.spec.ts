import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("./client.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./client.js")>();
  return {
    ...actual,
    getMigrationDatabaseUrl: vi.fn(() => ""),
    getDbExec: vi.fn(),
    createDbExec: vi.fn(),
  };
});

import {
  assertHostedRuntimeDatabase,
  assertSchemaMutationAllowed,
  getDbExec,
  createDbExec,
  getMigrationDatabaseUrl,
} from "./client.js";
import {
  deferMigration,
  runMigrations,
  splitSqlStatements,
  withMigrationRuntime,
} from "./migrations.js";

// `vi.clearAllMocks()` clears calls but keeps an earlier case's
// `mockReturnValue`, so a database URL set by one case leaks into the next
// describe's "never touches the database" cases. Reset implementations to the
// factory defaults after every case.
afterEach(() => {
  vi.mocked(getMigrationDatabaseUrl).mockReset();
  vi.mocked(getMigrationDatabaseUrl).mockReturnValue("");
  vi.mocked(getDbExec).mockReset();
  vi.mocked(createDbExec).mockReset();
});

describe("splitSqlStatements", () => {
  it("keeps PostgreSQL function bodies and quoted identifiers intact", () => {
    const sql = `CREATE FUNCTION f() RETURNS trigger LANGUAGE plpgsql AS $body$
BEGIN
  RAISE EXCEPTION 'history; -- only';
END $body$;
CREATE TABLE "semi;--colon" (id int);`;
    expect(splitSqlStatements(sql)).toEqual([
      `CREATE FUNCTION f() RETURNS trigger LANGUAGE plpgsql AS $body$
BEGIN
  RAISE EXCEPTION 'history; -- only';
END $body$`,
      'CREATE TABLE "semi;--colon" (id int)',
    ]);
  });

  it("handles nested comments, escape strings, and dollar signs in identifiers", () => {
    const statements =
      splitSqlStatements(String.raw`SELECT E'it\'s; -- fine'; /* outer; /* inner */ still */ SELECT foo$bar$; -- trailing
SELECT $$a;--b$$;`);
    expect(statements).toHaveLength(3);
    expect(statements[0]).toBe(String.raw`SELECT E'it\'s; -- fine'`);
    expect(statements[1]).toMatch(/SELECT foo\$bar\$$/);
    expect(statements[2]).toBe("SELECT $$a;--b$$");
  });

  it("rejects unterminated quotes and comments", () => {
    for (const sql of ["SELECT 'oops", "SELECT $$oops", "SELECT 1 /* oops"]) {
      expect(() => splitSqlStatements(sql)).toThrow(/Unterminated/);
    }
  });
});

function makeExec(rows: Array<{ v: number | null }> = [{ v: null }]) {
  return {
    execute: vi.fn(async (sql: string | { sql: string; args: unknown[] }) => {
      const s = typeof sql === "string" ? sql : sql.sql;
      if (/SELECT MAX/i.test(s)) return { rows, rowsAffected: 0 };
      return { rows: [], rowsAffected: 0 };
    }),
    close: vi.fn(async () => {}),
  };
}

function makeNamedExec(options: {
  version?: number | null;
  appliedNames?: string[];
}) {
  const insertedNames: string[] = [];
  const insertedVersions: number[] = [];
  const exec = {
    execute: vi.fn(async (sql: string | { sql: string; args?: unknown[] }) => {
      const s = typeof sql === "string" ? sql : sql.sql;
      const args = typeof sql === "string" ? [] : (sql.args ?? []);
      if (/SELECT MAX/i.test(s)) {
        return {
          rows: [{ v: options.version ?? null }],
          rowsAffected: 0,
        };
      }
      if (/SELECT name FROM/i.test(s)) {
        return {
          rows: (options.appliedNames ?? []).map((name) => ({ name })),
          rowsAffected: 0,
        };
      }
      if (/INSERT.*INTO \S*_named/is.test(s)) {
        insertedNames.push(String(args[0]));
        return { rows: [], rowsAffected: 1 };
      }
      if (/INSERT/i.test(s)) {
        insertedVersions.push(Number(args[0]));
        return { rows: [], rowsAffected: 1 };
      }
      return { rows: [], rowsAffected: 0 };
    }),
    close: vi.fn(async () => {}),
    insertedNames,
    insertedVersions,
  };
  return exec;
}

describe("runMigrations – declaration order", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("applies steps in version order even when the file lists them newest-first", async () => {
    // content-app declared its widenings above an older narrowing step, so the old step ran last and
    // re-narrowed a CHECK. A store must apply in version order whatever order its file uses.
    // Mutant that fails this: iterating the source array as given, which runs v9 before v2.
    const exec = makeNamedExec({ version: 0 });
    vi.mocked(getDbExec).mockReturnValue(exec);
    vi.mocked(createDbExec).mockResolvedValue(exec);
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");

    const plugin = runMigrations(
      [
        {
          version: 9,
          name: "newest",
          sql: "CREATE TABLE newest (id INTEGER);",
        },
        {
          version: 2,
          name: "middle",
          sql: "CREATE TABLE middle (id INTEGER);",
        },
        {
          version: 1,
          name: "oldest",
          sql: "CREATE TABLE oldest (id INTEGER);",
        },
      ],
      { table: "order_migrations" },
    );
    await plugin(null);

    const statements = exec.execute.mock.calls.map(([statement]) =>
      typeof statement === "string" ? statement : statement.sql,
    );
    const created = statements.filter((sql) =>
      /CREATE TABLE (oldest|middle|newest)/.test(sql),
    );
    // splitSqlStatements drops the trailing semicolon.
    expect(created).toEqual([
      "CREATE TABLE oldest (id INTEGER)",
      "CREATE TABLE middle (id INTEGER)",
      "CREATE TABLE newest (id INTEGER)",
    ]);
  });
});

describe("runMigrations – serverless request runtime", () => {
  const ENV_KEYS = [
    "NETLIFY",
    "NETLIFY_FUNCTION_NAME",
    "AWS_LAMBDA_FUNCTION_NAME",
    "LAMBDA_TASK_ROOT",
    "VERCEL",
  ];

  afterEach(() => {
    vi.unstubAllEnvs();
    delete (globalThis as Record<string, unknown>)
      .__AGENT_NATIVE_MIGRATION_RUNTIME__;
    vi.clearAllMocks();
  });

  const migrations = [
    { version: 1, sql: "CREATE TABLE t1 (id INTEGER PRIMARY KEY)" },
  ];

  for (const key of ENV_KEYS) {
    it(`does not touch the database when ${key} marks a serverless request`, async () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AGENT_NATIVE_RELEASE_MIGRATIONS", "1");
      vi.stubEnv(key, key === "NETLIFY" ? "true" : "1");

      const plugin = runMigrations(migrations, { table: "guard_migrations" });
      await plugin(null);

      expect(getDbExec).not.toHaveBeenCalled();
      expect(createDbExec).not.toHaveBeenCalled();
    });
  }

  it("does not resolve a lazy migration source in a guarded request", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AGENT_NATIVE_RELEASE_MIGRATIONS", "1");
    vi.stubEnv("NETLIFY", "true");
    const loadMigrations = vi.fn(async () => migrations);

    const plugin = runMigrations(loadMigrations, {
      table: "lazy_guard_migrations",
    });
    await plugin(null);

    expect(loadMigrations).not.toHaveBeenCalled();
    expect(getDbExec).not.toHaveBeenCalled();
    expect(createDbExec).not.toHaveBeenCalled();
  });

  it("skips release migrations when a hosted function omits NODE_ENV", async () => {
    vi.stubEnv("NODE_ENV", "");
    vi.stubEnv("AGENT_NATIVE_RELEASE_MIGRATIONS", "1");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "docs");

    const plugin = runMigrations(migrations, { table: "guard_migrations" });
    await plugin(null);

    expect(getDbExec).not.toHaveBeenCalled();
    expect(createDbExec).not.toHaveBeenCalled();
  });

  it("keeps request-time migrations for apps without release migrations", async () => {
    vi.stubEnv("NODE_ENV", "");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "legacy-app");
    vi.stubEnv("AGENT_NATIVE_RELEASE_MIGRATIONS", "0");
    vi.stubEnv("AGENT_NATIVE_BETA_SCHEMA_OWNER", "");
    const exec = makeNamedExec({ version: 0 });
    const originalExecute = exec.execute.getMockImplementation()!;
    exec.execute.mockImplementation(async (statement) => {
      const sql = typeof statement === "string" ? statement : statement.sql;
      if (/^\s*(CREATE|ALTER)/i.test(sql)) assertSchemaMutationAllowed(sql);
      return originalExecute(statement);
    });
    vi.mocked(getDbExec).mockReturnValue(exec);
    vi.mocked(createDbExec).mockResolvedValue(exec);
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");

    const plugin = runMigrations(migrations, { table: "guard_migrations" });
    await plugin(null);

    expect(getDbExec).toHaveBeenCalled();
    expect(
      exec.execute.mock.calls.map(([statement]) =>
        typeof statement === "string" ? statement : statement.sql,
      ),
    ).toContain("CREATE TABLE t1 (id INTEGER PRIMARY KEY)");
    expect(() =>
      assertSchemaMutationAllowed("CREATE TABLE outside_migration (id TEXT)"),
    ).toThrow(/release job/);
  });

  it("skips request-time migrations for a production-owned beta schema", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("AGENT_NATIVE_BETA_SCHEMA_OWNER", " production ");

    const plugin = runMigrations(migrations, { table: "guard_migrations" });
    await plugin(null);

    expect(getDbExec).not.toHaveBeenCalled();
    expect(createDbExec).not.toHaveBeenCalled();
  });

  it("skips serverless request migrations for non-production beta schema markers", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NETLIFY", "true");
    vi.stubEnv("AGENT_NATIVE_RELEASE_MIGRATIONS", "1");
    vi.stubEnv("AGENT_NATIVE_BETA_SCHEMA_OWNER", "preview");
    const exec = makeExec([{ v: 5 }]);
    vi.mocked(getDbExec).mockReturnValue(exec);

    const plugin = runMigrations(migrations, { table: "guard_migrations" });
    await plugin(null);

    expect(getDbExec).not.toHaveBeenCalled();
    expect(exec.execute).not.toHaveBeenCalled();
  });

  it("does not query named migrations tables on a cold production function request", async () => {
    vi.stubEnv("NODE_ENV", "");
    vi.stubEnv("NETLIFY_FUNCTION_NAME", "docs");
    vi.stubEnv("AGENT_NATIVE_RELEASE_MIGRATIONS", "1");
    const exec = makeNamedExec({ version: 0, appliedNames: [] });
    vi.mocked(getDbExec).mockReturnValue(exec);

    await runMigrations([{ version: 1, name: "org-setup", sql: "SELECT 1" }], {
      table: "_org_migrations",
    })(null);
    await runMigrations(
      [{ version: 1, name: "context-xray-setup", sql: "SELECT 1" }],
      { table: "_context_xray_migrations" },
    )(null);

    const statements = exec.execute.mock.calls.map(([query]) =>
      typeof query === "string" ? query : query.sql,
    );
    expect(statements).toEqual([]);
    expect(getDbExec).not.toHaveBeenCalled();
    expect(createDbExec).not.toHaveBeenCalled();
  });

  it("still migrates through withMigrationRuntime, which is how release builds run", async () => {
    // The Netlify BUILD environment sets NETLIFY=true, so the release
    // migration step looks exactly like a serverless request to the guard
    // above — it succeeds only because the entrypoint claims migration duty.
    // Exercise the real API, not the global: an entrypoint that forgets the
    // wrapper silently no-ops at build time and the tables never appear, which
    // is invisible until the first read fails in production.
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NETLIFY", "true");
    const exec = makeExec([{ v: 5 }]);
    vi.mocked(getDbExec).mockReturnValue(exec);

    const plugin = runMigrations(migrations, { table: "guard_migrations" });
    await withMigrationRuntime(async () => {
      await plugin(null);
    });

    expect(getDbExec).toHaveBeenCalled();
  });

  it("fails the release run when a migration fails", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NETLIFY", "true");
    const pooledExec = makeExec([{ v: 0 }]);
    const directExec = makeExec([{ v: 0 }]);
    directExec.execute.mockRejectedValueOnce(new Error("release DDL failed"));
    vi.mocked(getDbExec).mockReturnValue(pooledExec);
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://release");
    vi.mocked(createDbExec).mockResolvedValue(directExec);

    const plugin = runMigrations(migrations, { table: "release_migrations" });

    await expect(
      withMigrationRuntime(async () => {
        await plugin(null);
      }),
    ).rejects.toThrow("release DDL failed");
  });

  it("fails the release run when a migration lacks database privileges", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NETLIFY", "true");
    const pooledExec = makeExec([{ v: 0 }]);
    const directExec = {
      execute: vi.fn(async (sql: string | { sql: string; args: unknown[] }) => {
        const statement = typeof sql === "string" ? sql : sql.sql;
        if (/SELECT MAX/i.test(statement)) {
          return { rows: [{ v: 0 }], rowsAffected: 0 };
        }
        if (/CREATE TABLE/i.test(statement)) {
          return { rows: [], rowsAffected: 0 };
        }
        throw Object.assign(new Error("permission denied for table"), {
          code: "42501",
        });
      }),
      close: vi.fn(async () => {}),
    };
    vi.mocked(getDbExec).mockReturnValue(pooledExec);
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://release");
    vi.mocked(createDbExec).mockResolvedValue(directExec);

    const plugin = runMigrations(migrations, {
      table: "release_permission_migrations",
    });

    await expect(withMigrationRuntime(() => plugin(null))).rejects.toThrow(
      "permission denied for table",
    );
    expect(directExec.close).toHaveBeenCalledTimes(1);
  });

  it("still migrates when a caller explicitly opts in", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NETLIFY", "true");
    const exec = makeExec([{ v: 5 }]);
    vi.mocked(getDbExec).mockReturnValue(exec);

    const plugin = runMigrations(migrations, {
      table: "guard_migrations",
      runInServerlessRequest: true,
    });
    await plugin(null);

    expect(getDbExec).toHaveBeenCalled();
  });

  it("migrates normally outside production", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NETLIFY", "true");
    const exec = makeExec([{ v: 5 }]);
    vi.mocked(getDbExec).mockReturnValue(exec);

    const plugin = runMigrations(migrations, { table: "guard_migrations" });
    await plugin(null);

    expect(getDbExec).toHaveBeenCalled();
  });
});

describe("runMigrations – release-owned long-running server", () => {
  beforeEach(() => {
    for (const key of [
      "NETLIFY",
      "NETLIFY_FUNCTION_NAME",
      "NETLIFY_LOCAL",
      "AWS_LAMBDA_FUNCTION_NAME",
      "LAMBDA_TASK_ROOT",
      "AWS_EXECUTION_ENV",
      "VERCEL",
      "VERCEL_FUNCTION_ID",
      "VERCEL_REGION",
    ]) {
      vi.stubEnv(key, "");
    }
    // `node .output/server/index.mjs` from a release-migrating app's build.
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AGENT_NATIVE_BUILD_PRODUCTION_SERVER", "true");
    vi.stubEnv("AGENT_NATIVE_RELEASE_MIGRATIONS", "1");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  const migrations = [
    { version: 1, sql: "CREATE TABLE t1 (id INTEGER PRIMARY KEY)" },
    {
      version: 2,
      name: "t1-label",
      sql: "ALTER TABLE t1 ADD COLUMN label TEXT",
    },
  ];
  const writes = (exec: ReturnType<typeof makeNamedExec>) =>
    exec.execute.mock.calls
      .map(([statement]) =>
        typeof statement === "string" ? statement : statement.sql,
      )
      .filter((sql) => !/^\s*SELECT\b/i.test(sql));

  it("fails boot instead of creating schema the release has not applied", async () => {
    const exec = makeNamedExec({ version: 1, appliedNames: [] });
    vi.mocked(getDbExec).mockReturnValue(exec);
    const exit = vi
      .spyOn(process, "exit")
      .mockImplementation((() => undefined) as never);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    await runMigrations(migrations, { table: "node_migrations" })(null);

    expect(writes(exec)).toEqual([]);
    expect(createDbExec).not.toHaveBeenCalled();
    expect(exit).toHaveBeenCalledWith(1);
    expect(error).toHaveBeenCalledWith(
      "[db] Migration failed:",
      expect.stringContaining('"t1-label" (v2)'),
    );
  });

  it("treats a pending DO block as a schema change", async () => {
    const exec = makeNamedExec({ version: 0, appliedNames: [] });
    vi.mocked(getDbExec).mockReturnValue(exec);
    const exit = vi
      .spyOn(process, "exit")
      .mockImplementation((() => undefined) as never);
    vi.spyOn(console, "error").mockImplementation(() => {});

    await runMigrations(
      [
        {
          version: 1,
          name: "guarded-column",
          sql: "DO $$ BEGIN ALTER TABLE t1 ADD COLUMN label TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$",
        },
      ],
      { table: "node_do_migrations" },
    )(null);

    expect(writes(exec)).toEqual([]);
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("leaves a pending data migration to the release step", async () => {
    const exec = makeNamedExec({ version: 0, appliedNames: [] });
    vi.mocked(getDbExec).mockReturnValue(exec);
    const run = vi.fn(async () => {});
    const exit = vi
      .spyOn(process, "exit")
      .mockImplementation((() => undefined) as never);
    vi.spyOn(console, "info").mockImplementation(() => {});

    await runMigrations(
      [
        { version: 1, name: "repair", sql: {}, run },
        {
          version: 2,
          name: "backfill",
          sql: "UPDATE t1 SET label = 'x' WHERE label IS NULL; INSERT INTO t1 (id) SELECT 1 WHERE false",
        },
      ],
      { table: "node_data_migrations" },
    )(null);

    expect(run).not.toHaveBeenCalled();
    expect(writes(exec)).toEqual([]);
    expect(exit).not.toHaveBeenCalled();
  });

  it("still applies migrations in the release step", async () => {
    const exec = makeNamedExec({ version: 1, appliedNames: [] });
    vi.mocked(getDbExec).mockReturnValue(exec);
    vi.mocked(createDbExec).mockResolvedValue(exec);
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");

    const plugin = runMigrations(migrations, { table: "node_migrations" });
    await withMigrationRuntime(() => plugin(null));

    expect(writes(exec)).toContain("ALTER TABLE t1 ADD COLUMN label TEXT");
  });

  it("migrates as before under a local platform emulator", async () => {
    // `netlify serve` runs the production bundle locally.
    vi.stubEnv("NETLIFY_LOCAL", "true");
    const exec = makeNamedExec({ version: 1, appliedNames: [] });
    vi.mocked(getDbExec).mockReturnValue(exec);
    vi.mocked(createDbExec).mockResolvedValue(exec);
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");

    await runMigrations(migrations, { table: "node_migrations" })(null);

    expect(writes(exec)).toContain("ALTER TABLE t1 ADD COLUMN label TEXT");
  });
});

describe("runMigrations – deployed server without a hosted database", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    Reflect.deleteProperty(
      globalThis as Record<string, unknown>,
      "__AGENT_NATIVE_SERVER_RUNTIME__",
    );
    vi.clearAllMocks();
  });

  // A long-lived Node server exits when a boot migration fails. Migrating a
  // database the server refuses would take down the sign-in page that
  // explains the missing DATABASE_URL, so the step is skipped instead. Nitro
  // does not await async plugins, so the plugin that starts serving can run
  // while this one is still loading its migrations.
  it.each([
    ["was already serving", { startsServing: "before", nitroApp: null }],
    [
      "starts serving while migrations load",
      { startsServing: "while loading", nitroApp: null },
    ],
    [
      "runs this plugin before any other",
      { startsServing: "with this plugin", nitroApp: {} },
    ],
  ])(
    "skips boot migrations instead of exiting when the server %s without a hosted database",
    async (_timing, { startsServing, nitroApp }) => {
      for (const key of [
        "NODE_ENV",
        "APP_NAME",
        "DATABASE_URL",
        "DATABASE_URL_UNPOOLED",
        "NETLIFY_DATABASE_URL",
        "NETLIFY_DATABASE_URL_UNPOOLED",
        "NETLIFY",
        "NETLIFY_FUNCTION_NAME",
        "NETLIFY_LOCAL",
        "AWS_LAMBDA_FUNCTION_NAME",
        "LAMBDA_TASK_ROOT",
        "AWS_EXECUTION_ENV",
        "VERCEL",
        "VERCEL_FUNCTION_ID",
        "VERCEL_REGION",
      ]) {
        vi.stubEnv(key, "");
      }
      vi.stubEnv("AGENT_NATIVE_BUILD_PRODUCTION_SERVER", "true");
      const { markServerRuntimeStarted } = await import("./server-runtime.js");
      if (startsServing === "before") markServerRuntimeStarted();
      // The real refusal, where the real client applies it: on first open.
      vi.mocked(getDbExec).mockImplementation(
        () =>
          ({
            execute: vi.fn(async () => {
              assertHostedRuntimeDatabase();
              return { rows: [], rowsAffected: 0 };
            }),
          }) as never,
      );
      const exit = vi
        .spyOn(process, "exit")
        .mockImplementation((() => undefined) as never);
      const error = vi.spyOn(console, "error").mockImplementation(() => {});

      const plugin = runMigrations(
        async () => {
          if (startsServing === "while loading") markServerRuntimeStarted();
          return [
            { version: 1, sql: "CREATE TABLE t1 (id INTEGER PRIMARY KEY)" },
          ];
        },
        { table: "refused_migrations" },
      );
      await plugin(nitroApp);

      expect(createDbExec).not.toHaveBeenCalled();
      expect(exit).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining("Set DATABASE_URL"),
      );
    },
  );

  it("doesn't count the release step as a started server", async () => {
    const { isServerRuntimeStarted } = await import("./server-runtime.js");
    const execute = vi.fn(async () => ({ rows: [], rowsAffected: 0 }));
    vi.mocked(getDbExec).mockReturnValue({ execute });
    vi.mocked(createDbExec).mockResolvedValue({ execute });
    const plugin = runMigrations(
      [{ version: 1, sql: "CREATE TABLE t1 (id INTEGER PRIMARY KEY)" }],
      { table: "release_migrations" },
    );
    await plugin(null);
    expect(isServerRuntimeStarted()).toBe(false);
    await plugin({});
    expect(isServerRuntimeStarted()).toBe(true);
  });
});

describe("runMigrations – empty migration list", () => {
  it("does not touch the database when a plugin has no migrations", async () => {
    const plugin = runMigrations([], { table: "empty_migrations" });

    await plugin(null);

    expect(getDbExec).not.toHaveBeenCalled();
    expect(createDbExec).not.toHaveBeenCalled();
  });
});

describe("withMigrationRuntime", () => {
  it("restores the authorization marker after success and failure", async () => {
    const runtime = globalThis as Record<string, unknown>;

    await withMigrationRuntime(async () => {
      expect(runtime.__AGENT_NATIVE_MIGRATION_RUNTIME__).toBe(true);
    });
    expect(runtime.__AGENT_NATIVE_MIGRATION_RUNTIME__).toBeUndefined();

    await expect(
      withMigrationRuntime(async () => {
        expect(runtime.__AGENT_NATIVE_MIGRATION_RUNTIME__).toBe(true);
        throw new Error("migration failed");
      }),
    ).rejects.toThrow("migration failed");
    expect(runtime.__AGENT_NATIVE_MIGRATION_RUNTIME__).toBeUndefined();
  });
});

describe("runMigrations – run-only entries", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("runs the callback before recording a named migration", async () => {
    const events: string[] = [];
    const exec = makeNamedExec({ version: 0, appliedNames: [] });
    exec.execute.mockImplementation(
      async (sql: string | { sql: string; args?: unknown[] }) => {
        const statement = typeof sql === "string" ? sql : sql.sql;
        const args = typeof sql === "string" ? [] : (sql.args ?? []);
        if (/SELECT MAX/i.test(statement)) {
          return { rows: [{ v: 0 }], rowsAffected: 0 };
        }
        if (/SELECT name FROM/i.test(statement)) {
          return { rows: [], rowsAffected: 0 };
        }
        if (/INSERT.*INTO \S*_named/is.test(statement)) {
          events.push(`record:${String(args[0])}`);
        }
        return { rows: [], rowsAffected: 1 };
      },
    );
    vi.mocked(getDbExec).mockReturnValue(exec);

    const plugin = runMigrations(
      [
        {
          version: 1,
          name: "repair-counts",
          sql: {},
          run: async () => {
            events.push("run");
          },
        },
      ],
      { table: "run_only_migrations" },
    );
    await plugin(null);

    expect(events).toEqual(["run", "record:repair-counts"]);
  });

  it("runs and records a named Postgres run-only migration", async () => {
    const pooledExec = makeNamedExec({ version: 0, appliedNames: [] });
    const directExec = makeNamedExec({ version: 0, appliedNames: [] });
    pooledExec.execute.mockImplementation(
      async (sql: string | { sql: string; args?: unknown[] }) => {
        const statement = typeof sql === "string" ? sql : sql.sql;
        if (/SELECT name FROM/i.test(statement)) {
          throw new Error(
            'relation "pg_run_only_migrations_named" does not exist',
          );
        }
        return { rows: [{ v: 0 }], rowsAffected: 0 };
      },
    );
    vi.mocked(getDbExec).mockReturnValue(pooledExec);
    vi.mocked(createDbExec).mockResolvedValue(directExec);
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");
    const run = vi.fn(async () => {});

    const plugin = runMigrations(
      [{ version: 1, name: "repair-counts", sql: {}, run }],
      { table: "pg_run_only_migrations" },
    );
    await plugin(null);

    expect(run).toHaveBeenCalledTimes(1);
    expect(directExec.insertedNames).toEqual(["repair-counts"]);
    expect(directExec.insertedVersions).toEqual([1]);
    expect(directExec.close).toHaveBeenCalledTimes(1);
  });

  it("leaves a deferred run-only migration unrecorded", async () => {
    const exec = makeNamedExec({ version: 0, appliedNames: [] });
    vi.mocked(getDbExec).mockReturnValue(exec);
    const run = vi.fn(async () => deferMigration());

    const plugin = runMigrations(
      [{ version: 1, name: "serialized-backfill", sql: {}, run }],
      { table: "deferred_run_only_migrations" },
    );
    await plugin(null);

    expect(run).toHaveBeenCalledTimes(1);
    expect(exec.insertedNames).toEqual([]);
    expect(exec.insertedVersions).toEqual([]);
  });

  it("retries a callback that loses a concurrent CREATE TABLE catalog race", async () => {
    const exit = vi
      .spyOn(process, "exit")
      .mockImplementation((() => undefined) as never);
    const exec = makeNamedExec({ version: 0, appliedNames: [] });
    vi.mocked(getDbExec).mockReturnValue(exec);
    const raced = Object.assign(
      new Error(
        'duplicate key value violates unique constraint "pg_type_typname_nsp_index"',
      ),
      { code: "23505", constraint_name: "pg_type_typname_nsp_index" },
    );
    const run = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(raced)
      .mockResolvedValueOnce(undefined);

    try {
      const plugin = runMigrations(
        [{ version: 1, name: "search-index", sql: {}, run }],
        { table: "catalog_race_run_only_migrations" },
      );
      await plugin(null);

      expect(run).toHaveBeenCalledTimes(2);
      expect(exit).not.toHaveBeenCalled();
      expect(exec.insertedNames).toEqual(["search-index"]);
      expect(exec.insertedVersions).toEqual([1]);
    } finally {
      exit.mockRestore();
    }
  });
});

describe("runMigrations – Postgres steady-state (no pending migrations)", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it("opens zero direct-endpoint connections when all migrations applied", async () => {
    const pooledExec = makeExec([{ v: 10 }]);
    vi.mocked(getDbExec).mockReturnValue(pooledExec);

    const migrations = [
      { version: 1, sql: "CREATE TABLE t1 (id BIGINT PRIMARY KEY)" },
      { version: 5, sql: "CREATE TABLE t5 (id BIGINT PRIMARY KEY)" },
      { version: 10, sql: "CREATE TABLE t10 (id BIGINT PRIMARY KEY)" },
    ];

    const plugin = runMigrations(migrations, { table: "pg_test_migrations" });
    await plugin(null);

    expect(pooledExec.execute).toHaveBeenCalled();
    expect(createDbExec).not.toHaveBeenCalled();
  });

  it("treats a missing migrations table (pooled SELECT throws) as all-pending", async () => {
    const pooledExec = {
      execute: vi
        .fn()
        .mockRejectedValue(
          new Error('relation "new_table_migrations" does not exist'),
        ),
      close: vi.fn(async () => {}),
    };
    vi.mocked(getDbExec).mockReturnValue(pooledExec);
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");

    const directExec = makeExec([{ v: null }]);
    vi.mocked(createDbExec).mockResolvedValue(directExec);

    const migrations = [
      { version: 1, sql: "CREATE TABLE brand_new (id BIGINT PRIMARY KEY)" },
    ];

    const plugin = runMigrations(migrations, { table: "new_table_migrations" });
    await plugin(null);

    expect(createDbExec).toHaveBeenCalledWith({ url: "postgres://direct" });
    const calls = directExec.execute.mock.calls.map((c) =>
      typeof c[0] === "string" ? c[0] : (c[0] as { sql: string }).sql,
    );
    expect(calls.some((s) => /CREATE TABLE brand_new/i.test(s))).toBe(true);
  });

  it("opens the direct exec and applies pending migrations", async () => {
    const pooledExec = makeExec([{ v: 2 }]);
    vi.mocked(getDbExec).mockReturnValue(pooledExec);
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");

    const directExec = makeExec([{ v: 2 }]);
    vi.mocked(createDbExec).mockResolvedValue(directExec);

    const migrations = [
      { version: 1, sql: "CREATE TABLE t1 (id BIGINT PRIMARY KEY)" },
      { version: 2, sql: "CREATE TABLE t2 (id BIGINT PRIMARY KEY)" },
      { version: 3, sql: "ALTER TABLE t1 ADD COLUMN name TEXT" },
    ];

    const plugin = runMigrations(migrations, {
      table: "apply_test_migrations",
    });
    await plugin(null);

    expect(createDbExec).toHaveBeenCalledWith({ url: "postgres://direct" });
    const calls = directExec.execute.mock.calls.map((c) =>
      typeof c[0] === "string" ? c[0] : (c[0] as { sql: string }).sql,
    );
    // Version 3 migration (ALTER TABLE) must be applied
    expect(calls.some((s) => /ALTER TABLE t1/i.test(s))).toBe(true);
    expect(calls.some((s) => /CREATE TABLE t1/i.test(s))).toBe(false);
  });

  it("uses the pooled exec for a pending run-only migration", async () => {
    const pooledExec = makeNamedExec({ version: 131, appliedNames: [] });
    vi.mocked(getDbExec).mockReturnValue(pooledExec);

    const run = vi.fn(async () => {});
    const migrations = [
      {
        version: 132,
        name: "run-only-backfill",
        sql: {},
        run,
      },
    ];

    const plugin = runMigrations(migrations, {
      table: "run_only_migrations",
    });
    await plugin(null);

    expect(createDbExec).not.toHaveBeenCalled();
    expect(run).toHaveBeenCalledTimes(1);
    expect(pooledExec.insertedNames).toContain("run-only-backfill");
  });

  it("uses the direct exec for a pending run-only migration that changes schema", async () => {
    const pooledExec = makeNamedExec({ version: 131, appliedNames: [] });
    vi.mocked(getDbExec).mockReturnValue(pooledExec);
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");
    const directExec = makeNamedExec({ version: 131, appliedNames: [] });
    vi.mocked(createDbExec).mockResolvedValue(directExec);

    const run = vi.fn(async () => {});
    const plugin = runMigrations(
      [
        {
          version: 132,
          name: "vector-tables",
          sql: {},
          changesSchema: true,
          run,
        },
      ],
      { table: "schema_run_migrations" },
    );
    await plugin(null);

    expect(createDbExec).toHaveBeenCalledWith({ url: "postgres://direct" });
    expect(run).toHaveBeenCalledTimes(1);
    expect(directExec.insertedNames).toContain("vector-tables");
    expect(pooledExec.insertedNames).toEqual([]);
  });

  it("names a run-only migration whose callback fails", async () => {
    const exec = makeNamedExec({ version: 131, appliedNames: [] });
    vi.mocked(getDbExec).mockReturnValue(exec);
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");
    vi.mocked(createDbExec).mockResolvedValue(exec);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const plugin = runMigrations(
      [
        {
          version: 132,
          name: "vector-tables",
          sql: {},
          changesSchema: true,
          run: async () => {
            throw new Error("permission denied for schema public");
          },
        },
      ],
      { table: "failing_run_migrations" },
    );
    await expect(withMigrationRuntime(() => plugin(null))).rejects.toThrow(
      "permission denied for schema public",
    );

    expect(error).toHaveBeenCalledWith(
      '[db] Migration "vector-tables" (v132) FAILED:',
      "permission denied for schema public",
    );
    expect(exec.insertedNames).toEqual([]);
  });

  it("closes the direct exec after migrations complete", async () => {
    const pooledExec = makeExec([{ v: 0 }]);
    vi.mocked(getDbExec).mockReturnValue(pooledExec);
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");

    const directExec = makeExec([{ v: 0 }]);
    vi.mocked(createDbExec).mockResolvedValue(directExec);

    const migrations = [
      { version: 1, sql: "CREATE TABLE close_test (id BIGINT PRIMARY KEY)" },
    ];

    const plugin = runMigrations(migrations, {
      table: "close_test_migrations",
    });
    await plugin(null);

    expect(directExec.close).toHaveBeenCalledTimes(1);
  });

  it("closes the direct exec even when a migration throws", async () => {
    const pooledExec = makeExec([{ v: 0 }]);
    vi.mocked(getDbExec).mockReturnValue(pooledExec);
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");

    const directExec = {
      execute: vi.fn(async (sql: string | { sql: string; args: unknown[] }) => {
        const s = typeof sql === "string" ? sql : sql.sql;
        if (/SELECT MAX/i.test(s)) return { rows: [{ v: 0 }], rowsAffected: 0 };
        if (/CREATE TABLE/i.test(s)) return { rows: [], rowsAffected: 0 };
        throw new Error("permission denied");
      }),
      close: vi.fn(async () => {}),
    };
    vi.mocked(createDbExec).mockResolvedValue(directExec);

    const migrations = [
      { version: 1, sql: "ALTER TABLE nonexistent ADD COLUMN x TEXT" },
    ];

    const exitSpy = vi
      .spyOn(process, "exit")
      .mockImplementation((() => {}) as () => never);

    const plugin = runMigrations(migrations, { table: "err_test_migrations" });
    await plugin(null);

    // close() must still be called despite the migration failure
    expect(directExec.close).toHaveBeenCalledTimes(1);

    exitSpy.mockRestore();
  });

  it("serializes concurrent Postgres runners for the same database", async () => {
    const pooledExec = makeExec([{ v: 0 }]);
    vi.mocked(getDbExec).mockReturnValue(pooledExec);
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");

    const directExec = makeExec([{ v: 0 }]);
    vi.mocked(createDbExec).mockResolvedValue(directExec);

    let activeMigrations = 0;
    let maxActiveMigrations = 0;
    const run = async () => {
      activeMigrations++;
      maxActiveMigrations = Math.max(maxActiveMigrations, activeMigrations);
      await new Promise((resolve) => setTimeout(resolve, 10));
      activeMigrations--;
    };

    const m1 = [
      {
        version: 1,
        sql: "CREATE TABLE shared_a (id BIGINT PRIMARY KEY)",
        run,
      },
    ];
    const m2 = [
      {
        version: 1,
        sql: "CREATE TABLE shared_b (id BIGINT PRIMARY KEY)",
        run,
      },
    ];

    const plugin1 = runMigrations(m1, { table: "shared_a_migrations" });
    const plugin2 = runMigrations(m2, { table: "shared_b_migrations" });

    await Promise.all([plugin1(null), plugin2(null)]);

    expect(maxActiveMigrations).toBe(1);
    expect(createDbExec).toHaveBeenCalledTimes(2);
    expect(directExec.close).toHaveBeenCalledTimes(2);
  });
});

describe("runMigrations – name-based tracking", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it("applies a named migration despite version <= recorded MAX (the collision fix)", async () => {
    // Regression case: analytics_migrations reports MAX=83 (a colliding
    // branch's versions), but the named row for this migration was never
    // recorded — it must still apply.
    const exec = makeNamedExec({ version: 83, appliedNames: [] });
    vi.mocked(getDbExec).mockReturnValue(exec);
    const directExec = makeNamedExec({ version: 83, appliedNames: [] });
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");
    vi.mocked(createDbExec).mockResolvedValue(directExec);

    const migrations = [
      {
        version: 75,
        name: "alert-rules-table",
        sql: "CREATE TABLE analytics_alert_rules (id TEXT PRIMARY KEY)",
      },
    ];

    const plugin = runMigrations(migrations, { table: "analytics_migrations" });
    await plugin(null);

    const calls = directExec.execute.mock.calls.map((c) =>
      typeof c[0] === "string" ? c[0] : (c[0] as { sql: string }).sql,
    );
    expect(
      calls.some((s) => /CREATE TABLE analytics_alert_rules/i.test(s)),
    ).toBe(true);
    expect(directExec.insertedNames).toContain("alert-rules-table");
  });

  it("does not re-apply a named migration whose name is already recorded", async () => {
    const exec = makeNamedExec({
      version: 83,
      appliedNames: ["alert-rules-table"],
    });
    vi.mocked(getDbExec).mockReturnValue(exec);

    const migrations = [
      {
        version: 75,
        name: "alert-rules-table",
        sql: "CREATE TABLE analytics_alert_rules (id TEXT PRIMARY KEY)",
      },
    ];

    const plugin = runMigrations(migrations, { table: "analytics_migrations" });
    await plugin(null);

    const calls = exec.execute.mock.calls.map((c) =>
      typeof c[0] === "string" ? c[0] : (c[0] as { sql: string }).sql,
    );
    expect(
      calls.some((s) => /CREATE TABLE analytics_alert_rules/i.test(s)),
    ).toBe(false);
  });

  it("does not re-apply on a second run after recording the name", async () => {
    const firstExec = makeNamedExec({ version: 5, appliedNames: [] });
    vi.mocked(getDbExec).mockReturnValue(firstExec);

    const migrations = [
      {
        version: 6,
        name: "second-run-guard",
        sql: "CREATE TABLE second_run_guard (id TEXT PRIMARY KEY)",
      },
    ];

    const plugin = runMigrations(migrations, {
      table: "second_run_migrations",
    });
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");
    vi.mocked(createDbExec).mockResolvedValueOnce(firstExec);
    await plugin(null);
    expect(firstExec.insertedNames).toContain("second-run-guard");

    // Second run: simulate the name now being recorded (as the first run
    // would have left it) — the migration must be skipped this time.
    const secondExec = makeNamedExec({
      version: 6,
      appliedNames: ["second-run-guard"],
    });
    vi.mocked(getDbExec).mockReturnValue(secondExec);

    await plugin(null);
    const calls = secondExec.execute.mock.calls.map((c) =>
      typeof c[0] === "string" ? c[0] : (c[0] as { sql: string }).sql,
    );
    expect(calls.some((s) => /CREATE TABLE second_run_guard/i.test(s))).toBe(
      false,
    );
  });

  it("keeps unnamed legacy migrations gated purely by version > MAX", async () => {
    const exec = makeNamedExec({ version: 2, appliedNames: [] });
    vi.mocked(getDbExec).mockReturnValue(exec);
    const directExec = makeNamedExec({ version: 2, appliedNames: [] });
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");
    vi.mocked(createDbExec).mockResolvedValue(directExec);

    const migrations = [
      { version: 1, sql: "CREATE TABLE t1 (id INTEGER PRIMARY KEY)" },
      { version: 2, sql: "CREATE TABLE t2 (id INTEGER PRIMARY KEY)" },
      { version: 3, sql: "CREATE TABLE t3 (id INTEGER PRIMARY KEY)" },
    ];

    const plugin = runMigrations(migrations, { table: "legacy_migrations" });
    await plugin(null);

    const calls = directExec.execute.mock.calls.map((c) =>
      typeof c[0] === "string" ? c[0] : (c[0] as { sql: string }).sql,
    );
    expect(calls.some((s) => /CREATE TABLE t1/i.test(s))).toBe(false);
    expect(calls.some((s) => /CREATE TABLE t2/i.test(s))).toBe(false);
    expect(calls.some((s) => /CREATE TABLE t3/i.test(s))).toBe(true);
  });

  it("throws at startup on a duplicate migration name", () => {
    const migrations = [
      { version: 1, name: "dup-name", sql: "CREATE TABLE a (id TEXT)" },
      { version: 2, name: "dup-name", sql: "CREATE TABLE b (id TEXT)" },
    ];

    expect(() =>
      runMigrations(migrations, { table: "dup_name_migrations" }),
    ).toThrow(/duplicate migration name/i);
  });

  it("does not throw for a mixed list of unique named and unnamed entries", () => {
    const migrations = [
      { version: 1, sql: "CREATE TABLE a (id TEXT)" },
      { version: 2, name: "named-one", sql: "CREATE TABLE b (id TEXT)" },
      { version: 3, sql: "CREATE TABLE c (id TEXT)" },
      { version: 4, name: "named-two", sql: "CREATE TABLE d (id TEXT)" },
    ];

    expect(() =>
      runMigrations(migrations, { table: "mixed_list_migrations" }),
    ).not.toThrow();
  });

  it("advances the legacy version row when a named migration's version exceeds MAX", async () => {
    const exec = makeNamedExec({ version: 5, appliedNames: [] });
    vi.mocked(getDbExec).mockReturnValue(exec);
    const directExec = makeNamedExec({ version: 5, appliedNames: [] });
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");
    vi.mocked(createDbExec).mockResolvedValue(directExec);

    const migrations = [
      {
        version: 6,
        name: "advances-legacy",
        sql: "CREATE TABLE advances_legacy (id TEXT PRIMARY KEY)",
      },
    ];

    const plugin = runMigrations(migrations, {
      table: "advances_legacy_migrations",
    });
    await plugin(null);

    expect(directExec.insertedNames).toContain("advances-legacy");
    expect(directExec.insertedVersions).toContain(6);
  });

  it("applies a named migration on Postgres despite a stale direct-endpoint version", async () => {
    const pooledExec = makeNamedExec({ version: 83, appliedNames: [] });
    vi.mocked(getDbExec).mockReturnValue(pooledExec);
    vi.mocked(getMigrationDatabaseUrl).mockReturnValue("postgres://direct");

    const directExec = makeNamedExec({ version: 83, appliedNames: [] });
    vi.mocked(createDbExec).mockResolvedValue(directExec);

    const migrations = [
      {
        version: 75,
        name: "pg-alert-rules-table",
        sql: {
          postgres: "CREATE TABLE analytics_alert_rules (id TEXT PRIMARY KEY)",
        },
      },
    ];

    const plugin = runMigrations(migrations, {
      table: "pg_named_migrations",
    });
    await plugin(null);

    expect(createDbExec).toHaveBeenCalledWith({ url: "postgres://direct" });
    expect(directExec.insertedNames).toContain("pg-alert-rules-table");
  });
});
