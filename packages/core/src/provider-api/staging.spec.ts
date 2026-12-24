import { beforeEach, describe, expect, it, vi } from "vitest";

const _metaStore = new Map<string, Record<string, unknown>>();
const _rowStore = new Map<string, Record<string, unknown>[]>();
const _executedSql: string[] = [];
const _int4Columns = new Map<string, string[]>();

vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  isProductionServerlessFunctionRuntime: () => false,
  getDbExec: () => ({
    execute: async (sql: string | { sql: string; args: unknown[] }) => {
      const rawSql = typeof sql === "string" ? sql : sql.sql;
      const args = typeof sql === "string" ? [] : (sql.args as unknown[]);
      _executedSql.push(rawSql);

      if (/information_schema\.columns/i.test(rawSql)) {
        const columns = _int4Columns.get(args[0] as string) ?? [];
        return {
          rows: columns.map((column_name) => ({ column_name })),
          rowsAffected: 0,
        };
      }
      if (/CREATE TABLE/i.test(rawSql)) return { rows: [], rowsAffected: 0 };
      if (/CREATE INDEX/i.test(rawSql)) return { rows: [], rowsAffected: 0 };

      if (/DELETE FROM staged_dataset_rows WHERE dataset_id/i.test(rawSql)) {
        _rowStore.delete(args[0] as string);
        return { rows: [], rowsAffected: 1 };
      }
      if (/INSERT INTO staged_dataset_rows/i.test(rawSql)) {
        for (let i = 0; i < args.length; i += 3) {
          const id = args[i] as string;
          const idx = args[i + 1] as number;
          const data = args[i + 2] as string;
          if (!_rowStore.has(id)) _rowStore.set(id, []);
          _rowStore.get(id)![idx] = JSON.parse(data) as Record<string, unknown>;
        }
        return { rows: [], rowsAffected: args.length / 3 };
      }
      if (
        /SELECT row_data FROM staged_dataset_rows WHERE dataset_id/i.test(
          rawSql,
        )
      ) {
        const id = args[0] as string;
        const r = _rowStore.get(id) ?? [];
        return {
          rows: r.map((d) => ({ row_data: JSON.stringify(d) })),
          rowsAffected: 0,
        };
      }

      if (
        /SELECT id(, removed_at, removed_reason)? FROM staged_datasets WHERE id.*AND app_id.*AND owner_email/i.test(
          rawSql,
        )
      ) {
        const id = args[0] as string;
        const appId = args[1] as string;
        const owner = args[2] as string;
        const entry = _metaStore.get(id);
        const found =
          entry &&
          entry.app_id === appId &&
          entry.owner_email === owner &&
          entry.org_id === args[3]
            ? [entry]
            : [];
        return { rows: found, rowsAffected: 0 };
      }
      if (
        /SELECT id, app_id, owner_email, org_id, name, columns, row_count, byte_size, created_at, updated_at, source_complete, removed_at, removed_reason FROM staged_datasets WHERE id/i.test(
          rawSql,
        )
      ) {
        const id = args[0] as string;
        const appId = args[1] as string;
        const owner = args[2] as string;
        const entry = _metaStore.get(id);
        const found =
          entry &&
          entry.app_id === appId &&
          entry.owner_email === owner &&
          entry.org_id === args[3]
            ? [entry]
            : [];
        return { rows: found, rowsAffected: 0 };
      }
      if (
        /SELECT id, app_id, owner_email.*FROM staged_datasets WHERE app_id.*AND owner_email.*ORDER/i.test(
          rawSql,
        )
      ) {
        const appId = args[0] as string;
        const owner = args[1] as string;
        const entries = Array.from(_metaStore.values()).filter(
          (e) =>
            e.app_id === appId &&
            e.owner_email === owner &&
            e.org_id === args[2],
        );
        return { rows: entries, rowsAffected: 0 };
      }
      if (
        /SELECT.*COALESCE.*SUM.*row_count.*FROM staged_datasets WHERE app_id/i.test(
          rawSql,
        )
      ) {
        const appId = args[0] as string;
        const total = Array.from(_metaStore.values())
          .filter((e) => e.app_id === appId)
          .reduce((sum, e) => sum + Number(e.row_count), 0);
        return { rows: [{ total }], rowsAffected: 0 };
      }
      if (
        /SELECT.*COALESCE.*SUM.*byte_size.*FROM staged_datasets WHERE app_id/i.test(
          rawSql,
        )
      ) {
        const appId = args[0] as string;
        const total = Array.from(_metaStore.values())
          .filter((e) => e.app_id === appId)
          .reduce((sum, e) => sum + Number(e.byte_size), 0);
        return { rows: [{ total }], rowsAffected: 0 };
      }
      if (
        /SELECT id FROM staged_datasets WHERE id = \?$/i.test(rawSql.trim())
      ) {
        const id = args[0] as string;
        const found = _metaStore.has(id) ? [{ id }] : [];
        return { rows: found, rowsAffected: 0 };
      }
      if (/SELECT row_count FROM staged_datasets WHERE id/i.test(rawSql)) {
        const id = args[0] as string;
        const entry = _metaStore.get(id);
        return {
          rows: entry ? [{ row_count: entry.row_count }] : [],
          rowsAffected: 0,
        };
      }
      if (/SELECT byte_size FROM staged_datasets WHERE id/i.test(rawSql)) {
        const id = args[0] as string;
        const entry = _metaStore.get(id);
        return {
          rows: entry ? [{ byte_size: entry.byte_size }] : [],
          rowsAffected: 0,
        };
      }
      if (
        /INSERT INTO staged_datasets/i.test(rawSql) &&
        /ON CONFLICT/i.test(rawSql)
      ) {
        const [
          id,
          appId,
          owner,
          orgId,
          name,
          columns,
          rowCount,
          byteSize,
          ,
          createdAt,
          updatedAt,
        ] = args;
        _metaStore.set(id as string, {
          id,
          app_id: appId,
          owner_email: owner,
          org_id: orgId,
          name,
          columns,
          row_count: rowCount,
          byte_size: byteSize,
          created_at: createdAt,
          updated_at: updatedAt,
        });
        return { rows: [], rowsAffected: 1 };
      }
      if (/UPDATE staged_datasets SET/i.test(rawSql)) {
        const [name, columns, rowCount, byteSize, updatedAt, id] = args;
        const entry = _metaStore.get(id as string);
        if (entry) {
          entry.name = name;
          entry.columns = columns;
          entry.row_count = rowCount;
          entry.byte_size = byteSize;
          entry.updated_at = updatedAt;
        }
        return { rows: [], rowsAffected: 1 };
      }
      if (
        /DELETE FROM staged_datasets WHERE id.*AND app_id.*AND owner_email/i.test(
          rawSql,
        )
      ) {
        const id = args[0] as string;
        _metaStore.delete(id);
        return { rows: [], rowsAffected: 1 };
      }

      return { rows: [], rowsAffected: 0 };
    },
  }),
}));

vi.mock("../server/request-context.js", () => ({
  requireRequestStorageScope: () => "org-1",
  getCredentialContext: () => ({
    userEmail: "ada@example.com",
    orgId: "org-1",
  }),
  getRequestContext: () => undefined,
  getRequestUserEmail: () => "ada@example.com",
}));

vi.mock("../extensions/url-safety.js", () => ({
  createSsrfSafeDispatcher: vi.fn().mockResolvedValue({
    dispatch: () => {
      throw new Error("unexpected live transport");
    },
  }),
  isBlockedExtensionUrlWithDns: vi.fn().mockResolvedValue(false),
}));

vi.mock("../credentials/index.js", () => ({
  resolveCredential: vi.fn().mockResolvedValue("test-token"),
}));

const { extractItemsArray } = await import("./staging.js");
const { stagingExecuteRequest } = await import("./staging.js");
const {
  upsertStagedDataset,
  getStagedDatasetRows,
  MAX_ROWS_PER_OWNER,
  _resetInitPromiseForTests,
} = await import("./staged-datasets-store.js");
const { createProviderApiRuntime } = await import("./index.js");
const { createProviderApiRequestAction } =
  await import("./actions/provider-api.js");
import type { ProviderApiRequestArgs } from "./index.js";

beforeEach(() => {
  _executedSql.length = 0;
  _int4Columns.clear();
});

function makeExecutor(_appId = "testapp") {
  const runtime = createProviderApiRuntime({
    appId: _appId,
    getCredentialContext: () => ({
      userEmail: "ada@example.com",
      orgId: "org-1",
    }),
    resolveCredential: async ({ key, provider }) => {
      if (key === "GONG_API_BASE") return null;
      return {
        key,
        value: "test-token",
        source: "local",
        provider,
      };
    },
  });
  return (args: ProviderApiRequestArgs) => runtime.executeRequest(args);
}

describe("extractItemsArray", () => {
  it("returns top-level array unchanged", () => {
    const rows = [{ id: 1 }, { id: 2 }];
    expect(extractItemsArray(rows)).toEqual(rows);
  });

  it("detects { data: [] }", () => {
    expect(extractItemsArray({ data: [{ id: 1 }], total: 1 })).toEqual([
      { id: 1 },
    ]);
  });

  it("detects { results: [] }", () => {
    expect(extractItemsArray({ results: [{ id: 2 }] })).toEqual([{ id: 2 }]);
  });

  it("detects { items: [] }", () => {
    expect(extractItemsArray({ items: [{ id: 3 }] })).toEqual([{ id: 3 }]);
  });

  it("detects { records: [] }", () => {
    expect(extractItemsArray({ records: [{ x: "a" }] })).toEqual([{ x: "a" }]);
  });

  it("detects a single top-level array field alongside metadata", () => {
    expect(
      extractItemsArray({
        providerSpecificRecords: [{ id: "record-1" }],
        records: { cursor: "next" },
      }),
    ).toEqual([{ id: "record-1" }]);
    expect(
      extractItemsArray({
        providerSpecificEvents: [{ eventId: "event-1" }],
      }),
    ).toEqual([{ eventId: "event-1" }]);
  });

  it("detects single-key object wrapping an array", () => {
    expect(extractItemsArray({ charges: [{ amount: 100 }] })).toEqual([
      { amount: 100 },
    ]);
  });

  it("uses explicit itemsPath when provided", () => {
    const body = { meta: { page: 1 }, payload: { events: [{ e: "click" }] } };
    expect(extractItemsArray(body, "payload.events")).toEqual([{ e: "click" }]);
  });

  it("returns [] for empty / non-object bodies", () => {
    expect(extractItemsArray(null)).toEqual([]);
    expect(extractItemsArray("string")).toEqual([]);
    expect(extractItemsArray({ meta: { cursor: "abc" } })).toEqual([]);
  });
});

describe("staging caps", () => {
  beforeEach(() => {
    _metaStore.clear();
    _rowStore.clear();
    _resetInitPromiseForTests();
  });

  it("rejects a single dataset larger than MAX_ROWS_PER_OWNER and names that cause", async () => {
    await expect(
      upsertStagedDataset({
        id: "ds_huge",
        appId: "cappedapp",
        ownerEmail: "ada@example.com",
        orgId: "org-1",
        name: "huge",
        rows: Array.from({ length: MAX_ROWS_PER_OWNER + 1 }, (_, i) => ({
          id: i,
        })),
        columns: ["id"],
      }),
    ).rejects.toThrow(/cap exceeded: this dataset alone has/i);
  });
});

describe("staged dataset DDL", () => {
  beforeEach(() => {
    _metaStore.clear();
    _rowStore.clear();
    _resetInitPromiseForTests();
  });

  it("uses 64-bit integer columns and widens existing Postgres tables", async () => {
    _int4Columns.set("staged_datasets", ["created_at"]);
    _int4Columns.set("staged_dataset_rows", ["row_index"]);
    await upsertStagedDataset({
      id: "ds_postgres_ddl",
      appId: "analytics",
      ownerEmail: "ada@example.com",
      orgId: "org-1",
      name: "postgres-ddl",
      rows: [{ id: "row-1" }],
      columns: ["id"],
    });

    expect(
      _executedSql.some((sql) => /created_at\s+BIGINT\s+NOT NULL/i.test(sql)),
    ).toBe(true);
    expect(
      _executedSql.some((sql) => /updated_at\s+BIGINT\s+NOT NULL/i.test(sql)),
    ).toBe(true);
    expect(
      _executedSql.some((sql) =>
        /ALTER TABLE staged_datasets ALTER COLUMN created_at TYPE BIGINT/i.test(
          sql,
        ),
      ),
    ).toBe(true);
    expect(
      _executedSql.some((sql) =>
        /ALTER TABLE staged_dataset_rows ALTER COLUMN row_index TYPE BIGINT/i.test(
          sql,
        ),
      ),
    ).toBe(true);
    expect(
      _executedSql.some((sql) =>
        /ALTER TABLE staged_datasets ALTER COLUMN row_count/i.test(sql),
      ),
    ).toBe(false);
  });
});

describe("stagingExecuteRequest — cursor pagination + 429", () => {
  beforeEach(() => {
    _metaStore.clear();
    _rowStore.clear();
    _resetInitPromiseForTests();
    vi.restoreAllMocks();
  });

  it.each([
    { status: 200, laterPage: false, code: "provider_api_rejected" },
    { status: 503, laterPage: false, code: "http_503" },
    { status: 200, laterPage: true, code: "provider_api_rejected" },
    { status: 503, laterPage: true, code: "http_503" },
  ])(
    "rejects failed staged provider pages: %j",
    async ({ status, laterPage, code }) => {
      const executeRequest = vi.fn();
      if (laterPage) {
        executeRequest.mockResolvedValueOnce({
          response: {
            ok: true,
            status: 200,
            json: { data: [{ id: "first" }], next_cursor: "second" },
          },
        });
      }
      executeRequest.mockResolvedValue({
        response: { ok: false, status, json: { error: "provider_rejected" } },
      });
      const action = createProviderApiRequestAction(
        { executeRequest },
        { appId: "testapp", getOwnerEmail: () => "ada@example.com" },
      );
      await expect(
        action.run({
          provider: "example",
          path: "/records",
          stageAs: "failed_pages",
          pagination: { nextCursorPath: "next_cursor", cursorParam: "cursor" },
        }),
      ).rejects.toMatchObject({
        errorCode: code,
        statusCode: status >= 400 ? status : 400,
      });
      expect(executeRequest).toHaveBeenCalledTimes(laterPage ? 2 : 1);
      expect(_metaStore.size).toBe(0);
      expect(_rowStore.size).toBe(0);
    },
  );

  it("preserves a quota cooldown code without retrying or staging", async () => {
    const executeRequest = vi.fn(async () => ({
      response: {
        ok: false,
        status: 429,
        json: { error: "provider_quota_exhausted" },
      },
    }));
    const action = createProviderApiRequestAction(
      { executeRequest },
      { appId: "testapp", getOwnerEmail: () => "ada@example.com" },
    );
    await expect(
      action.run({ provider: "example", path: "/records", stageAs: "quota" }),
    ).rejects.toMatchObject({ errorCode: "http_429", statusCode: 429 });
    expect(executeRequest).toHaveBeenCalledTimes(1);
    expect(_metaStore.size).toBe(0);
  });

  it("preserves the exhausted retry code after six rate-limited attempts", async () => {
    vi.useFakeTimers();
    try {
      const executeRequest = vi.fn(async () => ({
        response: {
          ok: false,
          status: 429,
          headers: { "retry-after": "0.01" },
        },
      }));
      const action = createProviderApiRequestAction(
        { executeRequest },
        { appId: "testapp", getOwnerEmail: () => "ada@example.com" },
      );
      const rejected = expect(
        action.run({
          provider: "example",
          path: "/records",
          stageAs: "rate_limited",
        }),
      ).rejects.toMatchObject({ errorCode: "http_429", statusCode: 429 });
      await vi.runAllTimersAsync();
      await rejected;
      expect(executeRequest).toHaveBeenCalledTimes(6);
      expect(_metaStore.size).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("fetches two pages via cursor and stages combined rows", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              { id: "ch_1", amount: 100 },
              { id: "ch_2", amount: 200 },
            ],
            next_cursor: "ch_2",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: "ch_3", amount: 300 }],
            next_cursor: null,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    const result = await stagingExecuteRequest(
      {
        provider: "stripe",
        path: "/charges",
        stageAs: "stripe_charges",
        pagination: {
          nextCursorPath: "next_cursor",
          cursorParam: "starting_after",
          maxPages: 10,
        },
      },
      makeExecutor(),
      { appId: "testapp", ownerEmail: "ada@example.com", orgId: "org-1" },
    );

    expect(result.dataset.rowCount).toBe(3);
    expect(result.dataset.columns).toContain("id");
    expect(result.dataset.sampleRows).toHaveLength(3);
    expect(result.pages).toBe(2);
    expect(result.truncated).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("refuses to stage a page that was cut at the response size limit", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ data: [{ id: "ch_1", note: "x".repeat(5_000) }] }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        },
      ),
    );

    await expect(
      stagingExecuteRequest(
        {
          provider: "stripe",
          path: "/charges",
          stageAs: "stripe_charges",
          maxBytes: 1_000,
          pagination: { maxPages: 2 },
        },
        makeExecutor(),
        { appId: "testapp", ownerEmail: "ada@example.com", orgId: "org-1" },
      ),
    ).rejects.toThrow(/cut at the response size limit/);
  });

  it("reports truncation at the row cap when the request has no pagination", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: Array.from({ length: MAX_ROWS_PER_OWNER + 1 }, () => ({})),
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const result = await stagingExecuteRequest(
      { provider: "stripe", path: "/charges", stageAs: "stripe_charges" },
      makeExecutor(),
      { appId: "testapp", ownerEmail: "ada@example.com", orgId: "org-1" },
    );

    expect(result.dataset.rowCount).toBe(MAX_ROWS_PER_OWNER);
    expect(result.rows).toBe(MAX_ROWS_PER_OWNER);
    expect(result.truncated).toBe(true);
  });

  it("can send next cursors through a POST body path", async () => {
    const requestBodies: Array<Record<string, unknown>> = [];
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (_url, init) => {
        requestBodies.push(JSON.parse(String(init?.body ?? "{}")));
        const isFirstPage = requestBodies.length === 1;
        return new Response(
          JSON.stringify({
            calls: [
              {
                id: isFirstPage ? "call-1" : "call-2",
                title: isFirstPage ? "First call" : "Second call",
              },
            ],
            records: { cursor: isFirstPage ? "cursor-2" : null },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      });

    const result = await stagingExecuteRequest(
      {
        provider: "gong",
        method: "POST",
        path: "/calls/extensive",
        body: JSON.stringify({
          filter: { fromDateTime: "2026-01-01T00:00:00.000Z" },
          contentSelector: { exposedFields: { parties: true } },
        }),
        stageAs: "gong_calls",
        itemsPath: "calls",
        pagination: {
          nextCursorPath: "records.cursor",
          cursorBodyPath: "cursor",
          maxPages: 10,
        },
      },
      makeExecutor(),
      { appId: "testapp", ownerEmail: "ada@example.com", orgId: "org-1" },
    );

    expect(result.dataset.rowCount).toBe(2);
    expect(result.pages).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(requestBodies[0]).not.toHaveProperty("cursor");
    expect(requestBodies[1]).toMatchObject({
      cursor: "cursor-2",
      filter: { fromDateTime: "2026-01-01T00:00:00.000Z" },
    });
  });

  it("treats an empty-string body as an empty body when a body cursor is added", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ calls: [{ id: "call-1" }], cursor: "next" }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ calls: [{ id: "call-2" }] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );

    await stagingExecuteRequest(
      {
        provider: "gong",
        method: "POST",
        path: "/calls/extensive",
        body: "",
        stageAs: "gong_calls",
        itemsPath: "calls",
        pagination: {
          nextCursorPath: "cursor",
          cursorBodyPath: "cursor",
          maxPages: 2,
        },
      },
      makeExecutor(),
      { appId: "testapp", ownerEmail: "ada@example.com", orgId: "org-1" },
    );

    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual({
      cursor: "next",
    });
  });

  it("rejects malformed JSON when a body cursor must be added", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({ calls: [{ id: "call-1" }], cursor: "next" }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        },
      ),
    );

    await expect(
      stagingExecuteRequest(
        {
          provider: "gong",
          method: "POST",
          path: "/calls/extensive",
          body: "not-json",
          stageAs: "gong_calls",
          itemsPath: "calls",
          pagination: {
            nextCursorPath: "cursor",
            cursorBodyPath: "cursor",
            maxPages: 2,
          },
        },
        makeExecutor(),
        { appId: "testapp", ownerEmail: "ada@example.com", orgId: "org-1" },
      ),
    ).rejects.toThrow(/requires a JSON object request body/);
  });

  it("handles 429 with Retry-After and retries successfully", async () => {
    vi.useFakeTimers();

    let callCount = 0;
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => {
        callCount++;
        if (callCount === 1) {
          return new Response("Too Many Requests", {
            status: 429,
            headers: { "retry-after": "0.01", "content-type": "text/plain" },
          });
        }
        return new Response(
          JSON.stringify({ data: [{ id: "ch_1", amount: 100 }] }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        );
      });

    const stagePromise = stagingExecuteRequest(
      {
        provider: "stripe",
        path: "/charges",
        stageAs: "stripe_charges_429",
      },
      makeExecutor(),
      { appId: "testapp", ownerEmail: "ada@example.com", orgId: "org-1" },
    );

    await vi.runAllTimersAsync();
    const result = await stagePromise;

    expect(result.dataset.rowCount).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    vi.useRealTimers();
  });

  it("throws after max retry attempts on persistent 429", async () => {
    vi.useFakeTimers();

    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      return new Response("Too Many Requests", {
        status: 429,
        headers: { "content-type": "text/plain" },
      });
    });

    let caughtError: Error | null = null;
    const stagePromise = stagingExecuteRequest(
      {
        provider: "stripe",
        path: "/charges",
        stageAs: "stripe_charges_forever429",
      },
      makeExecutor(),
      { appId: "testapp", ownerEmail: "ada@example.com", orgId: "org-1" },
    ).catch((e: Error) => {
      caughtError = e;
    });

    await vi.runAllTimersAsync();
    await stagePromise;

    expect(caughtError).not.toBeNull();
    expect(caughtError!.message).toMatch(/429/);
    expect(caughtError).toMatchObject({
      errorCode: "http_429",
      statusCode: 429,
    });

    vi.useRealTimers();
  });
});

describe("staged dataset scoping", () => {
  beforeEach(() => {
    _metaStore.clear();
    _rowStore.clear();
    _resetInitPromiseForTests();
  });

  it("does not return a dataset to a different app", async () => {
    await upsertStagedDataset({
      id: "ds_scope_test",
      appId: "app_a",
      ownerEmail: "ada@example.com",
      orgId: "org-1",
      name: "app_a_data",
      rows: [{ val: 1 }],
      columns: ["val"],
    });

    const rows = await getStagedDatasetRows({
      id: "ds_scope_test",
      appId: "app_b",
      ownerEmail: "ada@example.com",
      orgId: "org-1",
    });
    expect(rows).toEqual([]);
  });

  it("does not return a dataset to a different owner within the same app", async () => {
    await upsertStagedDataset({
      id: "ds_owner_test",
      appId: "analytics",
      ownerEmail: "ada@example.com",
      orgId: "org-1",
      name: "ada_data",
      rows: [{ val: 42 }],
      columns: ["val"],
    });

    const rows = await getStagedDatasetRows({
      id: "ds_owner_test",
      appId: "analytics",
      ownerEmail: "bob@example.com",
      orgId: "org-1",
    });
    expect(rows).toEqual([]);
  });

  it("allows the correct owner to read their dataset", async () => {
    await upsertStagedDataset({
      id: "ds_correct_owner",
      appId: "analytics",
      ownerEmail: "ada@example.com",
      orgId: "org-1",
      name: "ada_correct",
      rows: [{ val: 99 }],
      columns: ["val"],
    });

    const rows = await getStagedDatasetRows({
      id: "ds_correct_owner",
      appId: "analytics",
      ownerEmail: "ada@example.com",
      orgId: "org-1",
    });
    expect(rows).toEqual([{ val: 99 }]);
  });
});
