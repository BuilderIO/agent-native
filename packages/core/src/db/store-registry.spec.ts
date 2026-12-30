import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { resetAppConfigForTests } from "../app-config/index.js";
import {
  closeDbExec,
  getDbExec,
  HostedRuntimeLocalDatabaseError,
} from "./client.js";
import { withMigrationRuntime } from "./migration-runtime.js";
import {
  STORE_MIGRATIONS_TABLE,
  __resetStoreLedgerSnapshotForTests,
  defineStore,
  findUnappliedStoreMigrations,
  orderStoresForRelease,
  snapshotInstallBlocks,
  withStoreMigrationLock,
} from "./store-registry.js";

let previousDatabaseUrl: string | undefined;

beforeAll(async () => {
  previousDatabaseUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "pglite:memory";
  await closeDbExec();
});

afterAll(async () => {
  await closeDbExec();
  if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = previousDatabaseUrl;
});

beforeEach(() => {
  vi.unstubAllEnvs();
  resetAppConfigForTests();
  __resetStoreLedgerSnapshotForTests();
});

let seq = 0;
function widgetStore(extra: Array<{ name: string; sql: string }> = []) {
  const table = `widgets_${++seq}`;
  const store = defineStore({
    id: table,
    migrations: [
      {
        name: "baseline",
        sql: `CREATE TABLE IF NOT EXISTS ${table} (id TEXT PRIMARY KEY)`,
      },
      ...extra,
    ],
  });
  return { table, store };
}

async function tableExists(table: string): Promise<boolean> {
  const { rows } = await getDbExec().execute({
    sql: `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ?`,
    args: [table],
  });
  return rows.length > 0;
}

function simulateHostedFunction(
  { releaseMigrations } = { releaseMigrations: true },
): void {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NETLIFY", "true");
  if (releaseMigrations) vi.stubEnv("AGENT_NATIVE_RELEASE_MIGRATIONS", "1");
  resetAppConfigForTests();
}

describe("defineStore", () => {
  it("rejects duplicate and empty migrations", () => {
    expect(() =>
      defineStore({
        id: "dupes",
        migrations: [
          { name: "a", sql: "SELECT 1" },
          { name: "a", sql: "SELECT 1" },
        ],
      }),
    ).toThrow(/duplicate migration "a"/);
    expect(() =>
      defineStore({ id: "empty", migrations: [{ name: "a" }] }),
    ).toThrow(/no sql or run/);
  });
});

describe("apply (release runtime)", () => {
  it("runs each migration once per database and records it", async () => {
    const backfill = vi.fn(async () => {});
    const table = `apply_${++seq}`;
    const define = () =>
      defineStore({
        id: table,
        migrations: [
          {
            name: "baseline",
            sql: `CREATE TABLE IF NOT EXISTS ${table} (id TEXT)`,
          },
          { name: "backfill", run: backfill },
        ],
      });

    await withMigrationRuntime(() => define().ready());
    // A fresh process: new store object, same database.
    await withMigrationRuntime(() => define().ready());

    expect(await tableExists(table)).toBe(true);
    expect(backfill).toHaveBeenCalledTimes(1);
    const { rows } = await getDbExec().execute({
      sql: `SELECT name FROM ${STORE_MIGRATIONS_TABLE} WHERE store_id = ? ORDER BY name`,
      args: [table],
    });
    expect(rows.map((row) => row.name)).toEqual(["backfill", "baseline"]);
  });

  it("does not record a migration that failed", async () => {
    const { store } = widgetStore([
      { name: "broken", sql: "ALTER TABLE does_not_exist ADD COLUMN x TEXT" },
    ]);

    await expect(withMigrationRuntime(() => store.ready())).rejects.toThrow(
      /migration "broken" failed/,
    );
    const { rows } = await getDbExec().execute({
      sql: "SELECT name FROM _an_store_migrations WHERE store_id = ?",
      args: [store.id],
    });
    expect(rows.map((row) => row.name)).toEqual(["baseline"]);
  });
});

describe("release-owned hosted runtime", () => {
  it("does no schema work on a cold start", async () => {
    const { table, store } = widgetStore();
    simulateHostedFunction();
    const execute = vi.fn(getDbExec().execute);
    const { withDbExec } = await import("./client.js");

    await withDbExec({ execute }, () => store.ready());

    expect(execute).not.toHaveBeenCalled();
    expect(await tableExists(table)).toBe(false);
  });

  it("rejects DDL even after the client is initialized", async () => {
    await getDbExec().execute("SELECT 1");
    simulateHostedFunction();

    await expect(
      getDbExec().execute("CREATE TABLE IF NOT EXISTS sneaky (id TEXT)"),
    ).rejects.toThrow(/Schema mutation attempted/);
  });
});

describe("release-owned long-running server", () => {
  function simulateNodeServer(): void {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AGENT_NATIVE_BUILD_PRODUCTION_SERVER", "true");
    vi.stubEnv("AGENT_NATIVE_RELEASE_MIGRATIONS", "1");
    resetAppConfigForTests();
  }

  it("serves a store the release applied without writing schema", async () => {
    const { store } = widgetStore();
    await withMigrationRuntime(() => store.ready());
    simulateNodeServer();
    const execute = vi.fn(getDbExec().execute);
    const { withDbExec } = await import("./client.js");

    await withDbExec({ execute }, () => store.ready());

    const statements = execute.mock.calls.map(([query]) =>
      typeof query === "string" ? query : query.sql,
    );
    expect(statements.every((sql) => /^\s*SELECT\b/i.test(sql))).toBe(true);
  });

  it("refuses a store the release has not applied instead of creating it", async () => {
    const { table, store } = widgetStore();
    await withMigrationRuntime(() => store.ready());
    const ahead = defineStore({
      id: table,
      migrations: [
        ...store.migrations,
        { name: "labels", sql: "CREATE TABLE node_server_labels (id TEXT)" },
      ],
    });
    simulateNodeServer();

    await expect(ahead.ready()).rejects.toThrow(
      /not migrated \(the release step has not applied labels\)/,
    );
    vi.unstubAllEnvs();
    resetAppConfigForTests();
    expect(await tableExists("node_server_labels")).toBe(false);
  });
});

describe("release verification", () => {
  it("names migrations the ledger does not list", async () => {
    const { table, store } = widgetStore();
    await withMigrationRuntime(() => store.ready());
    const ahead = defineStore({
      id: table,
      migrations: [...store.migrations, { name: "next", sql: "SELECT 1" }],
    });

    await expect(findUnappliedStoreMigrations([ahead])).resolves.toEqual([
      { storeId: table, missing: ["next"] },
    ]);
  });
});

describe("release lock", () => {
  it("serializes release steps against one database", async () => {
    const order: string[] = [];
    const first = withStoreMigrationLock(async () => {
      order.push("first:start");
      await new Promise((resolve) => setTimeout(resolve, 50));
      order.push("first:end");
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    const second = withStoreMigrationLock(
      async () => {
        order.push("second");
      },
      { pollMs: 10 },
    );

    await Promise.all([first, second]);

    expect(order).toEqual(["first:start", "first:end", "second"]);
  });

  it("is reentrant within one release", async () => {
    await expect(
      withStoreMigrationLock(() =>
        withStoreMigrationLock(async () => "nested", { timeoutMs: 100 }),
      ),
    ).resolves.toBe("nested");
  });

  it("renews the lease while the release runs", async () => {
    await withStoreMigrationLock(
      async () => {
        const before = await getDbExec().execute(
          "SELECT expires_at FROM _an_store_migration_lock WHERE id = 1",
        );
        await new Promise((resolve) => setTimeout(resolve, 250));
        const after = await getDbExec().execute(
          "SELECT expires_at FROM _an_store_migration_lock WHERE id = 1",
        );
        expect(Number(after.rows[0]?.expires_at)).toBeGreaterThan(
          Number(before.rows[0]?.expires_at),
        );
      },
      { leaseMs: 300 },
    );
  });

  it("reports the migration's error when releasing the lease also fails", async () => {
    await expect(
      withStoreMigrationLock(async () => {
        await getDbExec().execute("DROP TABLE _an_store_migration_lock");
        throw new Error("migration failed");
      }),
    ).rejects.toThrow("migration failed");
  });

  it("takes over a lease whose holder never released it", async () => {
    await getDbExec().execute(
      "CREATE TABLE IF NOT EXISTS _an_store_migration_lock (id INTEGER PRIMARY KEY, holder TEXT NOT NULL, expires_at BIGINT NOT NULL)",
    );
    await getDbExec().execute(
      "UPDATE _an_store_migration_lock SET holder = 'crashed', expires_at = 0",
    );
    await getDbExec().execute(
      "INSERT INTO _an_store_migration_lock (id, holder, expires_at) VALUES (1, 'crashed', 0) ON CONFLICT (id) DO NOTHING",
    );

    await expect(
      withStoreMigrationLock(async () => "ran", { pollMs: 10, timeoutMs: 500 }),
    ).resolves.toBe("ran");
  });
});

describe("hosted runtime without release migrations", () => {
  it("provisions from the request but never writes the ledger", async () => {
    const { table, store } = widgetStore();
    simulateHostedFunction({ releaseMigrations: false });

    await store.ready();

    expect(await tableExists(table)).toBe(true);
    const { rows } = await getDbExec().execute({
      sql: `SELECT to_regclass('${STORE_MIGRATIONS_TABLE}') IS NOT NULL AS present`,
    });
    if (rows[0]?.present) {
      const recorded = await getDbExec().execute({
        sql: "SELECT name FROM _an_store_migrations WHERE store_id = ?",
        args: [table],
      });
      expect(recorded.rows).toEqual([]);
    }
  });

  it("never provisions a releaseOnly store from a request", async () => {
    const table = `widgets_${++seq}`;
    const store = defineStore({
      id: table,
      releaseOnly: true,
      migrations: [
        {
          name: "baseline",
          sql: `CREATE TABLE IF NOT EXISTS ${table} (id TEXT PRIMARY KEY)`,
        },
      ],
    });
    simulateHostedFunction({ releaseMigrations: false });

    await store.ready();

    expect(await tableExists(table)).toBe(false);
  });

  it("honors AGENT_NATIVE_SKIP_ENSURE_TABLES", async () => {
    const { table, store } = widgetStore();
    simulateHostedFunction({ releaseMigrations: false });
    vi.stubEnv("AGENT_NATIVE_SKIP_ENSURE_TABLES", "1");

    await store.ready();

    expect(await tableExists(table)).toBe(false);
  });
});

describe("ledger rows", () => {
  it("records checksum, kind and source for each applied migration", async () => {
    const table = `widgets_${++seq}`;
    const store = defineStore({
      id: table,
      migrations: [
        {
          name: "baseline",
          sql: `CREATE TABLE IF NOT EXISTS ${table} (id TEXT PRIMARY KEY)`,
        },
        { name: "seed", kind: "data", run: async () => {} },
      ],
    });

    await withMigrationRuntime(() => store.ready());

    const { rows } = await getDbExec().execute({
      sql: `SELECT name, checksum, kind, source FROM ${STORE_MIGRATIONS_TABLE} WHERE store_id = ? ORDER BY name`,
      args: [table],
    });
    expect(rows).toEqual([
      {
        name: "baseline",
        checksum: expect.stringMatching(/^[0-9a-f]{16}$/),
        kind: "schema",
        source: "step",
      },
      { name: "seed", checksum: null, kind: "data", source: "step" },
    ]);
  });
});

describe("database switch", () => {
  it("re-checks readiness after the database clients close", async () => {
    const { table, store } = widgetStore();
    await store.ready();
    await getDbExec().execute(`DROP TABLE ${table}`);

    await closeDbExec();
    await store.ready();

    expect(await tableExists(table)).toBe(true);
  });
});

describe("local and self-hosted runtimes", () => {
  it("shares in-flight readiness and reuses it after the migration succeeds", async () => {
    const table = `widgets_${++seq}`;
    const migrationStarted = Promise.withResolvers<void>();
    const finishMigration = Promise.withResolvers<void>();
    const migrate = vi.fn(async () => {
      migrationStarted.resolve();
      await finishMigration.promise;
    });
    const store = defineStore({
      id: table,
      migrations: [{ name: "baseline", run: migrate }],
    });
    const real = getDbExec();
    const execute = vi.fn(real.execute.bind(real));
    const { withDbExec } = await import("./client.js");

    await withDbExec({ execute }, async () => {
      const first = store.ready();
      await migrationStarted.promise;
      const second = store.ready();
      finishMigration.resolve();
      await Promise.all([first, second]);
      const queriesAfterReady = execute.mock.calls.length;

      await store.ready();

      expect(migrate).toHaveBeenCalledTimes(1);
      expect(execute).toHaveBeenCalledTimes(queriesAfterReady);
    });
  });

  it("retries a failed migration rather than retaining its rejected readiness", async () => {
    const table = "widgets_retry_failed_migration";
    const migrate = vi
      .fn(async (exec: ReturnType<typeof getDbExec>) => {
        await exec.execute(
          "CREATE TABLE widgets_retry_failed_migration (id TEXT)",
        );
      })
      .mockRejectedValueOnce(new Error("transient migration failure"));
    const store = defineStore({
      id: table,
      migrations: [{ name: "baseline", run: migrate }],
    });

    await expect(store.ready()).rejects.toThrow("transient migration failure");
    expect(await tableExists(table)).toBe(false);
    const before = await getDbExec().execute({
      sql: "SELECT name FROM _an_store_migrations WHERE store_id = ?",
      args: [table],
    });
    expect(before.rows).toEqual([]);

    await store.ready();

    expect(migrate).toHaveBeenCalledTimes(2);
    expect(await tableExists(table)).toBe(true);
    const after = await getDbExec().execute({
      sql: "SELECT name FROM _an_store_migrations WHERE store_id = ?",
      args: [table],
    });
    expect(after.rows).toEqual([{ name: "baseline" }]);
  });

  it("uses the enclosing transaction for readiness and retries after rollback", async () => {
    const { createGetDb } = await import("./create-get-db.js");
    const { withDbExec } = await import("./client.js");
    const db = await createGetDb({})();
    const table = "widgets_transaction_readiness";
    const migrate = vi.fn(async () => {
      await getDbExec().execute(
        "CREATE TABLE widgets_transaction_readiness (id TEXT)",
      );
    });
    const store = defineStore({
      id: table,
      migrations: [{ name: "baseline", run: migrate }],
    });
    await widgetStore().store.ready();

    await expect(
      db.transaction(async () => {
        await withDbExec(
          {
            execute: async () => {
              throw new Error("wrong executor");
            },
          },
          () => store.ready(),
        );
        expect(await tableExists(table)).toBe(true);
        const { rows } = await getDbExec().execute({
          sql: "SELECT name FROM _an_store_migrations WHERE store_id = ?",
          args: [table],
        });
        expect(rows).toEqual([{ name: "baseline" }]);
        throw new Error("roll back readiness");
      }),
    ).rejects.toThrow("roll back readiness");

    expect(await tableExists(table)).toBe(false);
    const rolledBack = await getDbExec().execute({
      sql: "SELECT name FROM _an_store_migrations WHERE store_id = ?",
      args: [table],
    });
    expect(rolledBack.rows).toEqual([]);

    await db.transaction(async () => {
      await store.ready();
      expect(await tableExists(table)).toBe(true);
    });
    await store.ready();

    expect(migrate).toHaveBeenCalledTimes(2);
    expect(await tableExists(table)).toBe(true);
    const committed = await getDbExec().execute({
      sql: "SELECT name FROM _an_store_migrations WHERE store_id = ?",
      args: [table],
    });
    expect(committed.rows).toEqual([{ name: "baseline" }]);
  });

  it("creates tables on first use without a release step", async () => {
    const { table, store } = widgetStore();

    await store.ready();

    expect(await tableExists(table)).toBe(true);
  });

  it("runs each migration once per database, not once per process", async () => {
    const counter = `widgets_${++seq}`;
    const migrations = [
      {
        name: "baseline",
        sql: `CREATE TABLE IF NOT EXISTS ${counter} (n INTEGER)`,
      },
      {
        name: "seed",
        kind: "data" as const,
        sql: `INSERT INTO ${counter} (n) VALUES (1)`,
      },
    ];
    await defineStore({ id: counter, migrations }).ready();
    // A new process: fresh memo and ledger view, same database.
    __resetStoreLedgerSnapshotForTests();
    await defineStore({ id: counter, migrations }).ready();

    const { rows } = await getDbExec().execute(
      `SELECT count(*)::int AS n FROM ${counter}`,
    );
    expect(rows[0]?.n).toBe(1);
  });

  it("recovers when the ledger disappears behind a live executor", async () => {
    await widgetStore().store.ready();
    await getDbExec().execute(`DROP TABLE ${STORE_MIGRATIONS_TABLE}`);

    const { table, store } = widgetStore();
    await store.ready();

    expect(await tableExists(table)).toBe(true);
  });

  it("does not let readiness from one executor stand in for another", async () => {
    const { table, store } = widgetStore();
    const real = getDbExec();
    const { withDbExec } = await import("./client.js");
    // A transaction-scoped executor that rolls back: nothing it applied may
    // be remembered for the shared executor.
    await withDbExec({ execute: real.execute.bind(real) }, () => store.ready());
    await getDbExec().execute(`DROP TABLE ${table}`);
    await getDbExec().execute({
      sql: `DELETE FROM ${STORE_MIGRATIONS_TABLE} WHERE store_id = ?`,
      args: [table],
    });

    await store.ready();

    expect(await tableExists(table)).toBe(true);
  });
});

describe("stores folded from versioned migration lists", () => {
  async function legacyList(
    table: string,
    versions: number[],
    names: string[],
  ) {
    await getDbExec().execute(
      `CREATE TABLE IF NOT EXISTS ${table} (version BIGINT PRIMARY KEY)`,
    );
    await getDbExec().execute(
      `CREATE TABLE IF NOT EXISTS ${table}_named (name TEXT PRIMARY KEY, version BIGINT, applied_at TIMESTAMP NOT NULL DEFAULT now())`,
    );
    for (const version of versions) {
      await getDbExec().execute({
        sql: `INSERT INTO ${table} (version) VALUES (?)`,
        args: [version],
      });
    }
    for (const name of names) {
      await getDbExec().execute({
        sql: `INSERT INTO ${table}_named (name) VALUES (?)`,
        args: [name],
      });
    }
  }

  it("imports entries the old list applied instead of running them again", async () => {
    const table = `widgets_${++seq}`;
    const oldList = `_${table}_migrations`;
    await legacyList(oldList, [2], ["named-one"]);
    const ran: string[] = [];
    const entry = (name: string, version: number, named: boolean) => ({
      name: named ? name : `v${version}`,
      run: async () => void ran.push(name),
      legacy: { table: oldList, version, name: named ? name : undefined },
    });
    const store = defineStore({
      id: table,
      migrations: [
        entry("named-one", 5, true),
        entry("unnamed-two", 2, false),
        // Named entries are gated by name only, whatever their version.
        entry("named-later", 1, true),
        entry("unnamed-three", 3, false),
      ],
    });

    await withMigrationRuntime(() => store.ready());

    expect(ran).toEqual(["named-later", "unnamed-three"]);
    const { rows } = await getDbExec().execute({
      sql: `SELECT name, source FROM ${STORE_MIGRATIONS_TABLE} WHERE store_id = ? ORDER BY name`,
      args: [table],
    });
    expect(rows).toEqual([
      { name: "named-later", source: "step" },
      { name: "named-one", source: "legacy" },
      { name: "v2", source: "legacy" },
      { name: "v3", source: "step" },
    ]);
  });

  it("runs every entry when the old list never ran on this database", async () => {
    const table = `widgets_${++seq}`;
    const ran: string[] = [];
    const store = defineStore({
      id: table,
      migrations: [
        {
          name: "v1",
          run: async () => void ran.push("v1"),
          legacy: { table: `_${table}_migrations`, version: 1 },
        },
      ],
    });

    // Local runtimes never ran the release-only list; the release step does.
    await store.ready();
    expect(ran).toEqual([]);
    await withMigrationRuntime(() => store.ready());
    expect(ran).toEqual(["v1"]);
  });

  it("never runs list or data migrations from a hosted request", async () => {
    const table = `widgets_${++seq}`;
    const ran: string[] = [];
    const store = defineStore({
      id: table,
      migrations: [
        {
          name: "baseline",
          sql: `CREATE TABLE IF NOT EXISTS ${table} (id TEXT)`,
        },
        {
          name: "backfill",
          kind: "data",
          run: async () => void ran.push("backfill"),
        },
        {
          name: "v1",
          run: async () => void ran.push("v1"),
          legacy: { table: `_${table}_migrations`, version: 1 },
        },
      ],
    });
    simulateHostedFunction({ releaseMigrations: false });

    await store.ready();

    expect(await tableExists(table)).toBe(true);
    expect(ran).toEqual([]);
  });
});

describe("release order", () => {
  const store = (id: string, after?: string[]) =>
    defineStore({ id, after, migrations: [{ name: "a", sql: "SELECT 1" }] });

  it("runs a store's dependencies first, otherwise in registry order", () => {
    const ordered = orderStoresForRelease([
      store("observability", ["chat_threads"]),
      store("alpha"),
      store("chat_threads"),
    ]).map((s) => s.id);
    expect(ordered).toEqual(["chat_threads", "observability", "alpha"]);
  });

  it("fails on a cycle or an unknown dependency", () => {
    expect(() =>
      orderStoresForRelease([store("a", ["b"]), store("b", ["a"])]),
    ).toThrow(/cycle: a -> b -> a/);
    expect(() => orderStoresForRelease([store("a", ["missing"])])).toThrow(
      /unknown store "missing"/,
    );
  });
});

describe("a deployed server refusing its local database", () => {
  const refusing = (id: string) =>
    defineStore({
      id,
      migrations: [
        {
          name: "v1",
          run: async () => {
            throw new HostedRuntimeLocalDatabaseError("pglite default");
          },
        },
      ],
    });

  it("resolves so the auth and org plugins can mount the setup page", async () => {
    await expect(refusing(`refused_${++seq}`).ready()).resolves.toBeUndefined();
  });

  it("still fails the release step", async () => {
    const store = refusing(`refused_${++seq}`);
    await expect(withMigrationRuntime(() => store.ready())).rejects.toThrow(
      /no hosted database/,
    );
  });
});

describe("stores folded from lists that ran at boot", () => {
  it("imports their history in local runtimes instead of re-running it", async () => {
    const table = `widgets_${++seq}`;
    const oldList = `_${table}_migrations`;
    await getDbExec().execute(
      `CREATE TABLE ${oldList} (version BIGINT PRIMARY KEY)`,
    );
    await getDbExec().execute(`INSERT INTO ${oldList} (version) VALUES (1)`);
    const ran: string[] = [];
    const entry = (version: number) => ({
      name: `v${version}`,
      run: async () => void ran.push(`v${version}`),
      legacy: { table: oldList, version, ranAtBoot: true },
    });

    await defineStore({ id: table, migrations: [entry(1), entry(2)] }).ready();

    expect(ran).toEqual(["v2"]);
  });

  it("records their old bookkeeping when applied, so hosted replay does not repeat them", async () => {
    const table = `widgets_${++seq}`;
    const oldList = `_${table}_migrations`;
    await getDbExec().execute(`CREATE TABLE ${table} (run INT)`);
    const sql = `INSERT INTO ${table} (run) VALUES (1)`;
    const migration = {
      name: "expire-keys",
      kind: "data" as const,
      sql: [sql],
      legacy: {
        table: oldList,
        version: 4,
        name: "expire-keys",
        ranAtBoot: true,
        entry: { version: 4, name: "expire-keys", sql },
      },
    };

    await defineStore({ id: table, migrations: [migration] }).ready();
    simulateHostedFunction({ releaseMigrations: false });
    await defineStore({
      id: `${table}_hosted`,
      migrations: [migration],
    }).ready();

    const { rows } = await getDbExec().execute(
      `SELECT count(*)::int AS n FROM ${table}`,
    );
    expect(rows[0]?.n).toBe(1);
  });

  it("keeps running them through their old bookkeeping in hosted requests", async () => {
    const table = `widgets_${++seq}`;
    const oldList = `_${table}_migrations`;
    simulateHostedFunction({ releaseMigrations: false });

    await defineStore({
      id: table,
      migrations: [
        {
          name: "v1",
          sql: [`CREATE TABLE IF NOT EXISTS ${table} (id TEXT)`],
          legacy: {
            table: oldList,
            version: 1,
            ranAtBoot: true,
            entry: {
              version: 1,
              sql: `CREATE TABLE IF NOT EXISTS ${table} (id TEXT)`,
            },
          },
        },
      ],
    }).ready();

    expect(await tableExists(table)).toBe(true);
    const { rows } = await getDbExec().execute(
      `SELECT MAX(version)::int AS v FROM ${oldList}`,
    );
    expect(rows[0]?.v).toBe(1);
  });
});

describe("snapshotInstallBlocks", () => {
  it("runs every statement, across blocks, with dollar-quoted bodies intact", async () => {
    const tables = Array.from(
      { length: 150 },
      (_, i) => `CREATE TABLE "snapshot_block_t${i}" ("id" text);`,
    );
    const statements = [
      ...tables,
      "CREATE OR REPLACE FUNCTION public.snapshot_block_fn()\n RETURNS text\n LANGUAGE plpgsql\nAS $function$BEGIN RETURN 'ok?'; END;$function$",
    ];

    const blocks = snapshotInstallBlocks(statements);
    expect(blocks).toHaveLength(2);
    for (const block of blocks) {
      // raw-sql-ok: fixed test DDL
      await getDbExec().execute(block);
    }

    const { rows } = await getDbExec().execute({
      sql: "SELECT count(*)::int AS n FROM information_schema.tables WHERE table_name LIKE 'snapshot_block_t%'",
    });
    expect(rows[0].n).toBe(150);
    const fn = await getDbExec().execute({
      sql: "SELECT public.snapshot_block_fn() AS v",
    });
    expect(fn.rows[0].v).toBe("ok?");
  });

  it("refuses a statement that contains a reserved quote", () => {
    expect(() =>
      snapshotInstallBlocks(["SELECT $agent_native_snapshot_statement$"]),
    ).toThrow(/reserved quote/);
  });
});
