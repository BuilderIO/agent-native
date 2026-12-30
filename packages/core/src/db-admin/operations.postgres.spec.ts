import { describe, it, expect, vi, beforeEach } from "vitest";

let executed: Array<{ sql: string; args?: unknown[] }> = [];

vi.mock("../db/client.js", () => {
  const execute = async (sqlOrObj: unknown) => {
    const sql =
      typeof sqlOrObj === "string"
        ? sqlOrObj
        : (sqlOrObj as { sql: string }).sql;
    const args =
      typeof sqlOrObj === "string"
        ? undefined
        : (sqlOrObj as { args?: unknown[] }).args;
    // raw-sql-ok: test mock capturing query text and args
    executed.push({ sql, args });
    const norm = sql.replace(/\s+/g, " ").trim();

    if (
      /information_schema\.tables/.test(norm) &&
      /ORDER BY table_name/.test(norm)
    ) {
      return {
        rows: [
          { name: "orders", type: "BASE TABLE" },
          { name: "order_summary", type: "VIEW" },
        ],
        rowsAffected: 0,
      };
    }
    if (
      /information_schema\.tables/.test(norm) &&
      /table_name = \?/.test(norm)
    ) {
      return { rows: [{ type: "BASE TABLE" }], rowsAffected: 0 };
    }
    if (/information_schema\.columns/.test(norm)) {
      return {
        rows: [
          {
            name: "id",
            type: "integer",
            nullable: 0,
            dflt: "nextval('orders_id_seq'::regclass)",
          },
          { name: "customer_id", type: "integer", nullable: 0, dflt: null },
          { name: "note", type: "text", nullable: 1, dflt: null },
        ],
        rowsAffected: 0,
      };
    }
    if (/constraint_type = 'PRIMARY KEY'/.test(norm)) {
      return { rows: [{ col: "id" }], rowsAffected: 0 };
    }
    if (/constraint_type = 'FOREIGN KEY'/.test(norm)) {
      return {
        rows: [{ col: "customer_id", ref_table: "customers", ref_col: "id" }],
        rowsAffected: 0,
      };
    }
    if (/pg_indexes/.test(norm)) {
      return {
        rows: [
          {
            name: "orders_pkey",
            def: "CREATE UNIQUE INDEX orders_pkey ON public.orders USING btree (id)",
          },
          {
            name: "orders_customer_idx",
            def: "CREATE INDEX orders_customer_idx ON public.orders USING btree (customer_id)",
          },
        ],
        rowsAffected: 0,
      };
    }
    if (/COUNT\(\*\)/.test(norm)) {
      return { rows: [{ c: 5 }], rowsAffected: 0 };
    }
    return { rows: [], rowsAffected: 0 };
  };

  return {
    getEnclosingTransactionDbExec: () => undefined,
    getDbExec: () => ({ execute }),
  };
});

const { listTables, getTableSchema, getRows, applyMutations } =
  await import("./operations.js");

beforeEach(() => {
  executed = [];
});

describe("db-admin operations - Postgres (mocked)", () => {
  it("listTables uses information_schema and parses tables + views", async () => {
    const { tables } = await listTables();
    expect(tables).toEqual([
      { name: "orders", type: "table", rowCount: 5 },
      { name: "order_summary", type: "view", rowCount: null },
    ]);
    expect(executed.some((s) => /information_schema\.tables/.test(s.sql))).toBe(
      true,
    );
  });

  it("getTableSchema parses columns/PK/FK/indexes + serial autoIncrement from information_schema/pg_*", async () => {
    const schema = await getTableSchema("orders");

    expect(schema.type).toBe("table");
    expect(schema.primaryKey).toEqual(["id"]);

    expect(schema.columns.find((c) => c.name === "id")).toMatchObject({
      type: "integer",
      nullable: false,
      pk: true,
      autoIncrement: true, // nextval(...) → serial
    });
    expect(schema.columns.find((c) => c.name === "note")).toMatchObject({
      nullable: true,
      pk: false,
    });

    expect(schema.foreignKeys).toEqual([
      { column: "customer_id", refTable: "customers", refColumn: "id" },
    ]);
    expect(schema.indexes).toEqual([
      { name: "orders_pkey", unique: true, columns: ["id"] },
      { name: "orders_customer_idx", unique: false, columns: ["customer_id"] },
    ]);

    expect(
      executed.some((s) => /information_schema\.columns/.test(s.sql)),
    ).toBe(true);
  });

  it("scopes introspection, row reads, and mutations to runtime.schema", async () => {
    await listTables({ schema: "app_crm" });
    expect(
      executed.some(
        (s) =>
          /information_schema\.tables/.test(s.sql) && s.args?.[0] === "app_crm",
      ),
    ).toBe(true);
    expect(executed.some((s) => /FROM "app_crm"\."orders"/.test(s.sql))).toBe(
      true,
    );

    executed = [];
    await getTableSchema("orders", { schema: "app_crm" });
    expect(
      executed.some(
        (s) =>
          /information_schema\.columns/.test(s.sql) &&
          s.args?.[0] === "app_crm",
      ),
    ).toBe(true);
    expect(
      executed.some(
        (s) => /pg_indexes/.test(s.sql) && s.args?.[0] === "app_crm",
      ),
    ).toBe(true);

    executed = [];
    await getRows("orders", { page: 1, pageSize: 10 }, { schema: "app_crm" });
    expect(
      executed.some((s) =>
        /SELECT COUNT\(\*\) AS c FROM "app_crm"\."orders"/.test(s.sql),
      ),
    ).toBe(true);

    const mutated = await applyMutations(
      "orders",
      {
        inserts: [{ id: 1 }],
        updates: [{ set: { note: "ok" }, where: { id: 1 } }],
        deletes: [{ id: 1 }],
        dryRun: true,
      },
      { schema: "app_crm" },
    );
    expect(mutated.sql).toEqual([
      'INSERT INTO "app_crm"."orders" ("id") VALUES (?)',
      'UPDATE "app_crm"."orders" SET "note" = ? WHERE "id" = ?',
      'DELETE FROM "app_crm"."orders" WHERE "id" = ?',
    ]);
  });
});
