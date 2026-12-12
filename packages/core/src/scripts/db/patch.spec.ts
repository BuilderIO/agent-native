import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import {
  createPostgresScriptClient,
  type PostgresScriptClient,
} from "./postgres-client.js";

type Client = PostgresScriptClient;

async function createClient({ url }: { url: string }) {
  return createPostgresScriptClient(url);
}
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

describe("db-patch", () => {
  let dir: string;
  let dbFile: string;
  let url: string;

  async function withClient<T>(fn: (c: Client) => Promise<T>): Promise<T> {
    const c = await createClient({ url });
    try {
      return await fn(c);
    } finally {
      await c.end();
    }
  }

  let mocked = false;

  beforeAll(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), "db-patch-"));
    dbFile = path.join(dir, "app");
    url = "pglite:" + dbFile;
    await withClient(async (c) => {
      await c.unsafe(
        `CREATE TABLE documents (id TEXT PRIMARY KEY, owner_email TEXT, content TEXT)`,
      );
    });
  });

  beforeEach(async () => {
    mocked = false;
    await withClient((c) => c.unsafe(`TRUNCATE documents`));
    vi.stubEnv("AGENT_USER_EMAIL", "owner@x.com");
  });

  afterEach(async () => {
    vi.doUnmock("postgres");
    vi.doUnmock("../../db/client.js");
    vi.unstubAllEnvs();
    if (mocked) vi.resetModules();
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  interface PgHarness {
    written: () => string | undefined;
    current: () => unknown;
    updateCount: () => number;
  }

  function mockPg(opts: {
    table: string;
    columns: string[];
    selectRows: Record<string, unknown>[];
    failOnDropView?: boolean;
    failOnSelect?: boolean;
  }): PgHarness {
    vi.resetModules();
    mocked = true;
    let captured: string | undefined;
    let updates = 0;
    let current = opts.selectRows[0]?.__val;

    const introspectRows = opts.columns.map((c) => ({
      table_name: opts.table,
      column_name: c,
    }));

    const unsafe = vi.fn(async (sql: string, args?: unknown[]) => {
      const lower = sql.toLowerCase();
      if (lower.startsWith("drop view")) {
        if (opts.failOnDropView) throw new Error("DROP VIEW timed out");
        return [];
      }
      if (lower.includes("temporary view")) {
        return [];
      }
      // The agent-SQL guards' catalog checks; answer like a stock database.
      if (lower.includes("standard_conforming_strings")) {
        return [{ value: "on" }];
      }
      if (lower.includes("pg_catalog.pg_")) return [];
      if (lower.includes("information_schema.columns")) {
        return introspectRows;
      }
      if (lower.startsWith("select")) {
        if (opts.failOnSelect) throw new Error("SELECT failed");
        return opts.selectRows;
      }
      if (lower.startsWith("update")) {
        updates++;
        captured = (args?.[0] as string) ?? undefined;
        current = captured;
        return Object.assign([], { count: 1 });
      }
      return [];
    });

    const introspect = vi.fn(async () => introspectRows);
    const tx: any = Object.assign(introspect, { unsafe });
    const pgSql: any = Object.assign(introspect, {
      unsafe,
      end: vi.fn(),
      begin: async (fn: any) => {
        const before = current;
        try {
          return await fn(tx);
        } catch (error) {
          current = before;
          throw error;
        }
      },
    });

    vi.doMock("postgres", () => ({ default: () => pgSql }));
    vi.doMock("../../db/client.js", async (importOriginal) => ({
      ...(await importOriginal<typeof import("../../db/client.js")>()),
      getDatabaseUrl: () => "postgres://qa.example/db",
      getDatabaseAuthToken: () => undefined,
      isPgliteUrl: () => false,
    }));

    return {
      written: () => captured,
      current: () => current,
      updateCount: () => updates,
    };
  }

  async function runPatchPg(harness: PgHarness, extra: string[]): Promise<any> {
    const logs: string[] = [];
    const spy = vi
      .spyOn(console, "log")
      .mockImplementation((...a: unknown[]) => {
        logs.push(a.map(String).join(" "));
      });
    try {
      const { default: dbPatch } = await import("./patch.js");
      await dbPatch(["--format", "json", ...extra]);
    } finally {
      spy.mockRestore();
    }
    const joined = logs.join("\n");
    const start = joined.indexOf("{");
    return start >= 0 ? JSON.parse(joined.slice(start)) : null;
  }

  async function seedDoc(id: string, owner: string, content: string) {
    await withClient((c) =>
      c.unsafe(`INSERT INTO documents VALUES (?, ?, ?)`, [id, owner, content]),
    );
  }

  describe("argument validation", () => {
    it("rejects a non-identifier table name (SQL injection via --table)", async () => {
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--db",
          dbFile,
          "--table",
          "documents; DROP TABLE documents",
          "--column",
          "content",
          "--where",
          "id='d1'",
          "--find",
          "a",
          "--replace",
          "b",
        ]),
      ).rejects.toThrow(/--table and --column must be plain identifiers/);
    });

    it("rejects a non-identifier column name", async () => {
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--db",
          dbFile,
          "--table",
          "documents",
          "--column",
          "content = x, owner_email",
          "--where",
          "id='d1'",
          "--find",
          "a",
          "--replace",
          "b",
        ]),
      ).rejects.toThrow(/--table and --column must be plain identifiers/);
    });

    it("rejects a WHERE clause that chains statements", async () => {
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--db",
          dbFile,
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id='d1'; DELETE FROM documents",
          "--find",
          "a",
          "--replace",
          "b",
        ]),
      ).rejects.toThrow(/--where must not contain/);
    });

    it("rejects a WHERE clause containing a blocked DDL keyword", async () => {
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--db",
          dbFile,
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id = 'd1' OR 1=1 DROP TABLE documents",
          "--find",
          "a",
          "--replace",
          "b",
        ]),
      ).rejects.toThrow(/--where must not contain "DROP"/);
    });

    it("rejects a WHERE clause with a SQL comment", async () => {
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--db",
          dbFile,
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id = 'd1' -- and the rest",
          "--find",
          "a",
          "--replace",
          "b",
        ]),
      ).rejects.toThrow(/--where must not contain "--"/);
    });

    it("rejects a ';' even when it is inside a quoted string literal (the ';' check runs before string-stripping)", async () => {
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--db",
          dbFile,
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id = 'a;b'",
          "--find",
          "a",
          "--replace",
          "b",
        ]),
      ).rejects.toThrow(/--where must not contain/);
    });

    it("allows a blocked keyword that only appears inside a quoted string literal", async () => {
      const h = mockPg({
        table: "documents",
        columns: ["id", "owner_email", "content"],
        selectRows: [{ __val: "needle here" }],
      });
      const out = await runPatchPg(h, [
        "--table",
        "documents",
        "--column",
        "content",
        "--where",
        "id = 'd1' AND content != 'DROP TABLE foo'",
        "--find",
        "needle",
        "--replace",
        "pin",
      ]);
      expect(out.applied).toBe(1);
      expect(h.written()).toBe("pin here");
    });

    it("requires an edit mode (--find or --edits)", async () => {
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--db",
          dbFile,
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id='d1'",
        ]),
      ).rejects.toThrow(/Either --find\/--replace or --edits is required/);
    });

    it("rejects an empty --find (passed as --find= so parseArgs keeps it empty)", async () => {
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--db",
          dbFile,
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id='d1'",
          "--find=",
        ]),
      ).rejects.toThrow(/--find cannot be empty/);
    });

    it("rejects an --edits payload that is not a non-empty array", async () => {
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--db",
          dbFile,
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id='d1'",
          "--edits",
          "[]",
        ]),
      ).rejects.toThrow(/non-empty JSON array/);
    });
  });

  describe("text edits", () => {
    function docPg(content: string): PgHarness {
      return mockPg({
        table: "documents",
        columns: ["id", "owner_email", "content"],
        selectRows: [{ __val: content }],
      });
    }

    it("applies a single unambiguous find/replace", async () => {
      const h = docPg("the quik brown fox");
      const out = await runPatchPg(h, [
        "--table",
        "documents",
        "--column",
        "content",
        "--where",
        "id = 'd1'",
        "--find",
        "quik",
        "--replace",
        "quick",
      ]);
      expect(out.applied).toBe(1);
      expect(out.results[0].status).toBe("replaced");
      expect(h.written()).toBe("the quick brown fox");
    });

    it("fails and rolls back when scoped-view teardown fails", async () => {
      const h = mockPg({
        table: "documents",
        columns: ["id", "owner_email", "content"],
        selectRows: [{ __val: "the quik brown fox" }],
        failOnDropView: true,
      });
      const { default: dbPatch } = await import("./patch.js");
      const log = vi.spyOn(console, "log").mockImplementation(() => {});

      await expect(
        dbPatch([
          "--format",
          "json",
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id = 'd1'",
          "--find",
          "quik",
          "--replace",
          "quick",
        ]),
      ).rejects.toThrow("DROP VIEW timed out");

      expect(h.updateCount()).toBe(1);
      expect(h.current()).toBe("the quik brown fox");
      expect(log).not.toHaveBeenCalled();
    });

    it("preserves the patch error when teardown also fails", async () => {
      const h = mockPg({
        table: "documents",
        columns: ["id", "owner_email", "content"],
        selectRows: [{ __val: "the quik brown fox" }],
        failOnDropView: true,
        failOnSelect: true,
      });
      const { default: dbPatch } = await import("./patch.js");

      await expect(
        dbPatch([
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id = 'd1'",
          "--find",
          "quik",
          "--replace",
          "quick",
        ]),
      ).rejects.toThrow("SELECT failed");

      expect(h.updateCount()).toBe(0);
      expect(h.current()).toBe("the quik brown fox");
    });

    it("reports not-found, applies nothing, and runs no UPDATE when find is absent", async () => {
      const h = docPg("hello world");
      const out = await runPatchPg(h, [
        "--table",
        "documents",
        "--column",
        "content",
        "--where",
        "id = 'd1'",
        "--find",
        "absent",
        "--replace",
        "x",
      ]);
      expect(out.applied).toBe(0);
      expect(out.results[0].status).toBe("not-found");
      expect(h.updateCount()).toBe(0);
    });

    it("refuses an ambiguous match by default (strict uniqueness) and writes nothing", async () => {
      const h = docPg("foo and foo and foo");
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id = 'd1'",
          "--find",
          "foo",
          "--replace",
          "bar",
        ]),
      ).rejects.toThrow(/3 occurrences/);
      expect(h.updateCount()).toBe(0);
    });

    it("aborts an ambiguous edit before a later edit can commit", async () => {
      const h = docPg("foo and foo and alpha");
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id = 'd1'",
          "--edits",
          JSON.stringify([
            { find: "foo", replace: "bar" },
            { find: "alpha", replace: "beta" },
          ]),
        ]),
      ).rejects.toThrow(/2 occurrences/);
      expect(h.updateCount()).toBe(0);
    });

    it("replaces every occurrence with --all", async () => {
      const h = docPg("foo and foo and foo");
      const out = await runPatchPg(h, [
        "--table",
        "documents",
        "--column",
        "content",
        "--where",
        "id = 'd1'",
        "--find",
        "foo",
        "--replace",
        "bar",
        "--all",
      ]);
      expect(out.applied).toBe(1);
      expect(out.results[0].occurrences).toBe(3);
      expect(h.written()).toBe("bar and bar and bar");
    });

    it("treats an empty replace as a deletion", async () => {
      const h = docPg("keep[DROP]end");
      const out = await runPatchPg(h, [
        "--table",
        "documents",
        "--column",
        "content",
        "--where",
        "id = 'd1'",
        "--find",
        "[DROP]",
      ]);
      expect(out.results[0].status).toBe("deleted");
      expect(h.written()).toBe("keepend");
    });

    it("applies a batch of --edits sequentially against the evolving content", async () => {
      const h = docPg("alpha");
      const out = await runPatchPg(h, [
        "--table",
        "documents",
        "--column",
        "content",
        "--where",
        "id = 'd1'",
        "--edits",
        JSON.stringify([
          { find: "alpha", replace: "beta" },
          { find: "beta", replace: "gamma" },
        ]),
      ]);
      expect(out.applied).toBe(2);
      expect(h.written()).toBe("gamma");
    });

    it("reports zero matching rows distinctly from zero text matches", async () => {
      const h = mockPg({
        table: "documents",
        columns: ["id", "owner_email", "content"],
        selectRows: [],
      });
      void h;
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id = 'does-not-exist'",
          "--find",
          "a",
          "--replace",
          "b",
        ]),
      ).rejects.toThrow(/No rows matched/);
    });

    it("refuses to patch when the WHERE clause matches more than one row", async () => {
      mockPg({
        table: "documents",
        columns: ["id", "owner_email", "content"],
        selectRows: [{ __val: "one" }, { __val: "two" }],
      });
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "owner_email = 'owner@x.com'",
          "--find",
          "o",
          "--replace",
          "0",
        ]),
      ).rejects.toThrow(/expects exactly one row/);
    });

    it("rejects a non-text column value", async () => {
      mockPg({
        table: "documents",
        columns: ["id", "owner_email", "content"],
        selectRows: [{ __val: 42 }],
      });
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id = 'd1'",
          "--find",
          "a",
          "--replace",
          "b",
        ]),
      ).rejects.toThrow(/is not a text column/);
    });
  });

  describe("json-ops", () => {
    function deckPg(data: unknown): PgHarness {
      return mockPg({
        table: "decks",
        columns: ["id", "owner_email", "data"],
        selectRows: [{ __val: JSON.stringify(data) }],
      });
    }

    async function runDeckOps(
      h: PgHarness,
      ops: unknown[],
    ): Promise<{ out: any; result: any }> {
      const out = await runPatchPg(h, [
        "--table",
        "decks",
        "--column",
        "data",
        "--where",
        "id = 'd1'",
        "--json-ops",
        JSON.stringify(ops),
      ]);
      const written = h.written();
      return { out, result: written ? JSON.parse(written) : undefined };
    }

    it("sets a nested value via JSON Pointer", async () => {
      const h = deckPg({ panels: [{ title: "Q3" }, { title: "stay" }] });
      const { out, result } = await runDeckOps(h, [
        { op: "set", path: "/panels/0/title", value: "Q4" },
      ]);
      expect(out.applied).toBe(1);
      expect(result.panels[0].title).toBe("Q4");
      expect(result.panels[1].title).toBe("stay");
    });

    it("removes an object key and splices an array element", async () => {
      const h = deckPg({ keep: 1, drop: 2, list: ["a", "b", "c"] });
      const { out, result } = await runDeckOps(h, [
        { op: "remove", path: "/drop" },
        { op: "remove", path: "/list/1" },
      ]);
      expect(out.applied).toBe(2);
      expect(result).not.toHaveProperty("drop");
      expect(result.keep).toBe(1);
      expect(result.list).toEqual(["a", "c"]);
    });

    it("inserts into an array at an index and at the '-' append position", async () => {
      const h = deckPg({ list: ["a", "c"] });
      const { out, result } = await runDeckOps(h, [
        { op: "insert", path: "/list/1", value: "b" },
        { op: "insert", path: "/list/-", value: "d" },
      ]);
      expect(out.applied).toBe(2);
      expect(result.list).toEqual(["a", "b", "c", "d"]);
    });

    it("move-before reorders an array element so it lands at the requested index", async () => {
      const h = deckPg({ list: ["a", "b", "c", "d"] });
      const { out, result } = await runDeckOps(h, [
        { op: "move-before", from: "/list/3", path: "/list/1" },
      ]);
      expect(out.applied).toBe(1);
      expect(result.list).toEqual(["a", "d", "b", "c"]);
    });

    it("moves a forward array item to the requested index", async () => {
      const h = deckPg({ list: ["a", "b", "c"] });
      const { out, result } = await runDeckOps(h, [
        { op: "move", from: "/list/0", path: "/list/2" },
      ]);
      expect(out.applied).toBe(1);
      expect(result.list).toEqual(["b", "c", "a"]);
    });

    it("records a per-op failure without aborting surviving ops, and writes the partial result", async () => {
      const h = deckPg({ list: ["a", "b"] });
      const { out, result } = await runDeckOps(h, [
        { op: "set", path: "/list/0", value: "Z" },
        { op: "set", path: "/list/9/deep", value: "x" },
      ]);
      expect(out.applied).toBe(1);
      expect(out.results[0].status).toBe("replaced");
      expect(out.results[1].status).toBe("not-found");
      expect(out.results[1].detail).toContain("FAILED");
      expect(result.list[0]).toBe("Z");
    });

    it("fails the whole run when the column is not valid JSON", async () => {
      mockPg({
        table: "decks",
        columns: ["id", "owner_email", "data"],
        selectRows: [{ __val: "not json {" }],
      });
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--table",
          "decks",
          "--column",
          "data",
          "--where",
          "id = 'd1'",
          "--json-ops",
          JSON.stringify([{ op: "set", path: "/x", value: 1 }]),
        ]),
      ).rejects.toThrow(/requires the column value to be valid JSON/);
    });

    it("rejects a json-ops payload whose entries are not op objects", async () => {
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--db",
          dbFile,
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id = 'd1'",
          "--json-ops",
          JSON.stringify(["not-an-op"]),
        ]),
      ).rejects.toThrow(/Each JSON operation must have an op field/);
    });

    it("escapes JSON Pointer ~1 (slash) and ~0 (tilde) in key segments", async () => {
      const h = deckPg({ "a/b": { "c~d": "old" } });
      const { out, result } = await runDeckOps(h, [
        { op: "set", path: "/a~1b/c~0d", value: "new" },
      ]);
      expect(out.applied).toBe(1);
      expect(result["a/b"]["c~d"]).toBe("new");
    });

    it("rejects a JSON path that does not start with '/'", async () => {
      const h = deckPg({ x: 1 });
      const { out } = await runDeckOps(h, [{ op: "set", path: "x", value: 2 }]);
      expect(out.applied).toBe(0);
      expect(out.results[0].detail).toContain("FAILED");
      expect(h.updateCount()).toBe(0);
    });
  });

  describe("scoping and safety (PostgreSQL)", () => {
    it("cannot read a row owned by another user (it appears as no-rows)", async () => {
      await seedDoc("victim", "other@x.com", "victim content");
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--db",
          dbFile,
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id = 'victim'",
          "--find",
          "victim",
          "--replace",
          "pwned",
        ]),
      ).rejects.toThrow(/No rows matched/);
      const stillThere = await withClient((c) =>
        c
          .unsafe(`SELECT content FROM documents WHERE id = ?`, ["victim"])
          .then((r) => r[0]?.content as string),
      );
      expect(stillThere).toBe("victim content");
    });

    it("refuses to run when there is no authenticated user identity", async () => {
      vi.stubEnv("AGENT_USER_EMAIL", "");
      await seedDoc("d1", "owner@x.com", "x");
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--db",
          dbFile,
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id = 'd1'",
          "--find",
          "x",
          "--replace",
          "y",
        ]),
      ).rejects.toThrow(/require an authenticated user identity/);
    });

    it("rejects the dev sentinel identity (local@localhost)", async () => {
      vi.stubEnv("AGENT_USER_EMAIL", "local@localhost");
      await seedDoc("d1", "owner@x.com", "x");
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--db",
          dbFile,
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id = 'd1'",
          "--find",
          "x",
          "--replace",
          "y",
        ]),
      ).rejects.toThrow(/require an authenticated user identity/);
    });

    it("writes a scoped patch through the PostgreSQL temporary view", async () => {
      await seedDoc("d1", "owner@x.com", "the quik brown fox");
      const { default: dbPatch } = await import("./patch.js");
      await dbPatch([
        "--db",
        dbFile,
        "--table",
        "documents",
        "--column",
        "content",
        "--where",
        "id = 'd1'",
        "--find",
        "quik",
        "--replace",
        "quick",
      ]);
      const after = await withClient((c) =>
        c
          .unsafe(`SELECT content FROM documents WHERE id = ?`, ["d1"])
          .then((r) => r[0]?.content as string),
      );
      expect(after).toBe("the quick brown fox");
    });

    it("refuses to patch a row owned by a different user under PostgreSQL scoping (the re-applied predicate blocks the cross-tenant write)", async () => {
      await seedDoc("d-other", "someone-else@x.com", "secret value");
      const { default: dbPatch } = await import("./patch.js");
      await expect(
        dbPatch([
          "--db",
          dbFile,
          "--table",
          "documents",
          "--column",
          "content",
          "--where",
          "id = 'd-other'",
          "--find",
          "secret",
          "--replace",
          "leaked",
        ]),
      ).rejects.toThrow(/No rows matched/);
      const after = await withClient((c) =>
        c
          .unsafe(`SELECT content FROM documents WHERE id = ?`, ["d-other"])
          .then((r) => r[0]?.content as string),
      );
      expect(after).toBe("secret value");
    });
  });
});
