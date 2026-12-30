import { PGlite } from "@electric-sql/pglite";

import type { DbExec } from "../db/client.js";

function postgresSql(sql: string): string {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

let emptyBootstrap: Promise<Blob> | undefined;

function getEmptyBootstrap(): Promise<Blob> {
  emptyBootstrap ??= (async () => {
    const seed = await PGlite.create("memory://");
    try {
      // Capture only the pristine cluster, before any caller creates a schema.
      // The archive is immutable; each load still creates an independent DB.
      return await seed.dumpDataDir("none");
    } finally {
      await seed.close();
    }
  })().catch((error) => {
    emptyBootstrap = undefined;
    throw error;
  });
  return emptyBootstrap;
}

function executor(client: Pick<PGlite, "query" | "exec">): DbExec {
  return {
    async execute(input) {
      // Plain strings include reads such as the migration ledger as well as DDL batches.
      const result =
        typeof input === "string"
          ? (await client.exec(input)).at(-1)
          : await client.query(
              postgresSql(input.sql),
              (input.args ?? []).map((value) => value ?? null),
            );
      if (!result) throw new Error("PGlite returned no statement result");
      return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
    },
  };
}

export async function createTestPglite(
  options?: { reuseEmptyBootstrap?: boolean } | { loadDataDir: Blob },
) {
  const init =
    options && "loadDataDir" in options
      ? options
      : options?.reuseEmptyBootstrap === false
        ? {}
        : { loadDataDir: await getEmptyBootstrap() };
  const db = await PGlite.create("memory://", init);
  return {
    db,
    ...executor(db),
    transaction: <T>(fn: (tx: DbExec) => Promise<T>): Promise<T> =>
      db.transaction((tx) => fn(executor(tx))),
    async exec(sql: string) {
      await db.exec(sql);
    },
    async query(sql: string, args: unknown[] = []) {
      return db.query(
        postgresSql(sql),
        args.map((value) => (value === undefined ? null : value)),
      );
    },
    prepare(sql: string) {
      const query = postgresSql(sql);
      return {
        async all(...args: unknown[]) {
          return (await db.query(query, args)).rows;
        },
        async get(...args: unknown[]) {
          return (await db.query(query, args)).rows[0];
        },
        async run(...args: unknown[]) {
          const result = await db.query(query, args);
          return { changes: result.affectedRows ?? result.rowCount ?? 0 };
        },
      };
    },
    async close() {
      await db.close();
    },
  };
}
