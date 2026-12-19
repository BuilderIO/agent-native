import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";

let postgres: Awaited<ReturnType<typeof createTestPglite>>;

const rawClient = {
  execute: vi.fn(async (input: string | { sql: string; args?: unknown[] }) => {
    if (typeof input === "string") {
      await postgres.exec(input);
      return { rows: [], rowsAffected: 0 };
    }
    const stmt = postgres.prepare(input.sql);
    const args = (input.args ?? []) as unknown[];
    if (/^\s*select/i.test(input.sql)) {
      return { rows: await stmt.all(...args), rowsAffected: 0 };
    }
    const info = await stmt.run(...args);
    return { rows: [], rowsAffected: info.changes };
  }),
  transaction: vi.fn(async <T>(fn: (tx: typeof rawClient) => Promise<T>) => {
    await postgres.exec("BEGIN");
    try {
      const result = await fn(rawClient);
      await postgres.exec("COMMIT");
      return result;
    } catch (error) {
      await postgres.exec("ROLLBACK");
      throw error;
    }
  }),
};
const emitAppStateChange = vi.fn();
const emitAppStateDelete = vi.fn();
const dbMockState = vi.hoisted(() => ({
  localDatabase: true,
}));

vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => rawClient,
  isConnectionError: (error: { code?: string }) => error?.code === "ECONNRESET",
  isLocalDatabase: () => dbMockState.localDatabase,
  isProductionServerlessFunctionRuntime: () => false,
}));

vi.mock("./emitter.js", () => ({
  emitAppStateChange: (...args: unknown[]) => emitAppStateChange(...args),
  emitAppStateDelete: (...args: unknown[]) => emitAppStateDelete(...args),
}));

const {
  appStatePut,
  appStateDelete,
  appStateGet,
  appStateGetMany,
  appStateGetManyEntries,
  appStateCompareAndSet,
  appStateCompareAndSetMany,
  appStateList,
  appStateListByKeyPrefix,
  appStateListKeysByKeySuffixPrefix,
  appStateListUpdatedAt,
  appStateDeleteByPrefix,
} = await import("./store.js");

const SESSION = "alice@example.com";

beforeEach(async () => {
  resetAppConfigForTests();
  defineAppConfig({ app: { packageName: "slides" } });
  postgres = await createTestPglite({ reuseEmptyBootstrap: true });
  await postgres.exec(`CREATE TABLE IF NOT EXISTS application_state (
    session_id TEXT NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (session_id, key)
  )`);
});

afterEach(async () => {
  await postgres.close();
  resetAppConfigForTests();
  vi.clearAllMocks();
  dbMockState.localDatabase = true;
});

describe("application-state store", () => {
  it("issues hot-path index DDL on init", async () => {
    const seen: string[] = [];
    const orig = rawClient.execute.getMockImplementation()!;
    rawClient.execute.mockImplementation(
      async (input: string | { sql: string; args?: unknown[] }) => {
        const sql = typeof input === "string" ? input : input.sql;
        seen.push(sql);
        return orig(input);
      },
    );
    try {
      await appStatePut(SESSION, "probe", { x: 1 });
    } finally {
      rawClient.execute.mockImplementation(orig);
    }
    expect(seen).toContain(
      "CREATE INDEX IF NOT EXISTS app_state_updated_at_idx ON application_state (updated_at)",
    );
    expect(seen).toContain(
      "CREATE INDEX IF NOT EXISTS app_state_key_updated_idx ON application_state (key, updated_at)",
    );
    expect(seen).toContain(
      "ALTER TABLE application_state ADD COLUMN IF NOT EXISTS writer TEXT",
    );
    expect(seen).toContain(
      "ALTER TABLE application_state ADD COLUMN IF NOT EXISTS writer_seq BIGINT",
    );
  });

  it("rejects nested inline image bytes before SQL writes and preserves normal values", async () => {
    const normal = { selected: { id: "card-1" }, label: "current" };
    await appStatePut(SESSION, "safe", normal);
    await expect(appStateGet(SESSION, "safe")).resolves.toEqual(normal);

    rawClient.execute.mockClear();
    const unsafe = {
      nested: {
        attachments: [
          { type: "image", data: "data:image/png;base64,ZmFrZQ==" },
        ],
      },
    };
    await expect(appStatePut(SESSION, "unsafe", unsafe)).rejects.toThrow(
      /stores inline/,
    );
    await expect(
      appStateCompareAndSet(SESSION, "unsafe", null, unsafe),
    ).rejects.toThrow(/stores inline/);
    await expect(
      appStateCompareAndSetMany(SESSION, [
        { key: "unsafe", expectedValue: null, nextValue: unsafe },
      ]),
    ).rejects.toThrow(/stores inline/);
    expect(rawClient.execute).not.toHaveBeenCalled();
  });

  it("lists literal prefixes without treating underscores as LIKE wildcards", async () => {
    await appStatePut(SESSION, "compose_draft", { id: "draft" });
    await appStatePut(SESSION, "composeXdraft", { id: "not-draft" });

    const rows = await appStateList(SESSION, "compose_");

    expect(rows).toEqual([{ key: "compose_draft", value: { id: "draft" } }]);
  });

  it("omits rows with the excluded status from a bounded prefix scan", async () => {
    await appStatePut(SESSION, "receipt:old-1", { status: "committed" });
    await appStatePut(SESSION, "receipt:old-2", { status: "committed" });
    await appStatePut(SESSION, "receipt:staged", { status: "staged" });
    await appStatePut(SESSION, "receipt:deleting", { status: "deleting" });
    await appStatePut(SESSION, "receipt:none", { filename: "a.png" });

    const rows = await appStateListByKeyPrefix("receipt:", 2, {
      excludeStatus: "committed",
    });
    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.value.status !== "committed")).toBe(true);

    const all = await appStateListByKeyPrefix("receipt:", 10, {
      excludeStatus: "committed",
    });
    expect(all.map((row) => row.key).sort()).toEqual([
      "receipt:deleting",
      "receipt:none",
      "receipt:staged",
    ]);
    await expect(appStateListByKeyPrefix("receipt:", 10)).resolves.toHaveLength(
      5,
    );
  });

  it("lists the keys under a prefix with when each was written, from a given time on", async () => {
    const write = (sessionId: string, key: string, updatedAt: number) =>
      rawClient.execute({
        sql: `INSERT INTO application_state (session_id, key, value, updated_at) VALUES (?, ?, ?, ?)`,
        args: [sessionId, key, "{}", updatedAt],
      });
    await write(SESSION, "used_1:a", 2_000);
    await write(SESSION, "used_1:b", 1_000);
    await write(SESSION, "usedX1:c", 3_000);
    await write("bob@example.com", "used_1:d", 3_000);

    const all = await appStateListUpdatedAt(SESSION, "used_1:");
    expect(all.sort((x, y) => x.updatedAt - y.updatedAt)).toEqual([
      { key: "used_1:b", updatedAt: 1_000 },
      { key: "used_1:a", updatedAt: 2_000 },
    ]);
    await expect(
      appStateListUpdatedAt(SESSION, "used_1:", 2_000),
    ).resolves.toEqual([{ key: "used_1:a", updatedAt: 2_000 }]);
  });

  it("lists only current-app keys without reading their values", async () => {
    await appStatePut(SESSION, "slides:cleanup-1", { private: "payload" });
    await appStatePut("bob@example.com", "slides:cleanup-2", {
      private: "other payload",
    });
    await appStatePut("bob@example.com", "other-app:cleanup-3", {
      private: "foreign app payload",
    });
    await appStatePut(SESSION, "slidesXcleanup-3", { private: "ignored" });

    rawClient.execute.mockClear();
    await expect(
      appStateListKeysByKeySuffixPrefix("cleanup-"),
    ).resolves.toEqual([
      { sessionId: SESSION, key: "slides:cleanup-1" },
      { sessionId: "bob@example.com", key: "slides:cleanup-2" },
    ]);
    expect(rawClient.execute).toHaveBeenCalledWith({
      sql: expect.stringContaining(
        "SELECT session_id, key FROM application_state",
      ),
      args: ["slides:cleanup-%", 100],
    });
  });

  it("requires a key suffix prefix before scanning cross-session keys", async () => {
    await expect(appStateListKeysByKeySuffixPrefix("")).rejects.toThrow(
      /non-empty key suffix prefix/,
    );
    await expect(
      appStateListKeysByKeySuffixPrefix(":cleanup-"),
    ).rejects.toThrow(/non-empty key suffix prefix/);
  });

  it("fails closed when the current app namespace is unavailable", async () => {
    resetAppConfigForTests();
    defineAppConfig({ app: { packageName: "unregistered-test-app" } });
    rawClient.execute.mockClear();

    await expect(appStateListKeysByKeySuffixPrefix("cleanup-")).rejects.toThrow(
      /configured app namespace/,
    );
    expect(rawClient.execute).not.toHaveBeenCalled();
  });

  it("reads several exact keys in one query and preserves missing keys", async () => {
    await appStatePut(SESSION, "apollo", { apiKey: "example-apollo-key" });
    await appStatePut(SESSION, "gong", { apiKey: "example-gong-key" });
    await appStatePut("other@example.com", "pylon", {
      apiKey: "example-other-key",
    });
    rawClient.execute.mockClear();

    const values = await appStateGetMany(SESSION, [
      "apollo",
      "gong",
      "pylon",
      "apollo",
    ]);

    expect(values).toEqual({
      apollo: { apiKey: "example-apollo-key" },
      gong: { apiKey: "example-gong-key" },
      pylon: null,
    });
    expect(rawClient.execute).toHaveBeenCalledTimes(1);
    expect(rawClient.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        sql: expect.stringContaining("key IN (?, ?, ?)"),
        args: [SESSION, "apollo", "gong", "pylon"],
      }),
    );
  });

  it("returns only stored rows so absence stays distinct from a null value", async () => {
    await appStatePut(SESSION, "stored-null", null as never);
    await appStatePut(SESSION, "stored-empty", {});
    await appStatePut("other@example.com", "other-session", { v: 1 });

    const entries = await appStateGetManyEntries(SESSION, [
      "stored-null",
      "stored-empty",
      "never-written",
      "other-session",
    ]);

    expect(entries).toEqual(
      expect.arrayContaining([
        { key: "stored-null", value: null },
        { key: "stored-empty", value: {} },
      ]),
    );
    expect(entries).toHaveLength(2);
  });

  it("distinguishes an absent pane from corrupt stored state", async () => {
    const pane = { appId: "mail", path: "/inbox" };
    await appStatePut(SESSION, "chat-first-pane", pane);
    await expect(
      appStateGetManyEntries(SESSION, ["chat-first-pane", "absent-pane"]),
    ).resolves.toEqual([{ key: "chat-first-pane", value: pane }]);
    await rawClient.execute({
      sql: "UPDATE application_state SET value = ? WHERE session_id = ? AND key = ?",
      args: ["{invalid", SESSION, "chat-first-pane"],
    });
    await expect(
      appStateGetManyEntries(SESSION, ["chat-first-pane"]),
    ).rejects.toBeInstanceOf(SyntaxError);
    await expect(
      appStateGetManyEntries(SESSION, ["absent-pane"]),
    ).resolves.toEqual([]);
  });

  it("does not report connection failures as missing state", async () => {
    const connectionError = () =>
      Object.assign(new Error("connection reset"), { code: "ECONNRESET" });

    rawClient.execute.mockRejectedValueOnce(connectionError());
    await expect(appStateGet(SESSION, "apollo")).rejects.toThrow(
      "connection reset",
    );

    rawClient.execute.mockRejectedValueOnce(connectionError());
    await expect(appStateGetMany(SESSION, ["apollo", "gong"])).rejects.toThrow(
      "connection reset",
    );
  });

  it("deletes literal prefixes without treating LIKE metacharacters as wildcards", async () => {
    await appStatePut(SESSION, "compose_%", { id: "draft" });
    await appStatePut(SESSION, "compose_X", { id: "not-draft" });
    await appStatePut(SESSION, "compose_foo", { id: "also-not-draft" });

    const deleted = await appStateDeleteByPrefix(SESSION, "compose_%");

    expect(deleted).toBe(1);
    expect(await appStateGet(SESSION, "compose_%")).toBeNull();
    expect(await appStateGet(SESSION, "compose_X")).toEqual({
      id: "not-draft",
    });
    expect(await appStateGet(SESSION, "compose_foo")).toEqual({
      id: "also-not-draft",
    });
    expect(emitAppStateDelete).toHaveBeenCalledWith(
      "compose_%",
      undefined,
      SESSION,
    );
  });

  it("atomically updates only when the stored value is unchanged", async () => {
    await appStatePut(SESSION, "rewrite", { repromptId: "r1" });
    emitAppStateChange.mockClear();

    await expect(
      appStateCompareAndSet(
        SESSION,
        "rewrite",
        { repromptId: "stale" },
        { repromptId: "r2" },
      ),
    ).resolves.toBe(false);
    expect(await appStateGet(SESSION, "rewrite")).toEqual({ repromptId: "r1" });
    expect(emitAppStateChange).not.toHaveBeenCalled();

    await expect(
      appStateCompareAndSet(
        SESSION,
        "rewrite",
        { repromptId: "r1" },
        { repromptId: "r2" },
      ),
    ).resolves.toBe(true);
    expect(await appStateGet(SESSION, "rewrite")).toEqual({ repromptId: "r2" });
    expect(emitAppStateChange).toHaveBeenCalledWith(
      "rewrite",
      undefined,
      SESSION,
    );
  });

  it("atomically deletes only the expected stored value", async () => {
    await appStatePut(SESSION, "rewrite", { proposalId: "p2" });
    emitAppStateDelete.mockClear();

    await expect(
      appStateCompareAndSet(SESSION, "rewrite", { proposalId: "p1" }, null),
    ).resolves.toBe(false);
    expect(await appStateGet(SESSION, "rewrite")).toEqual({ proposalId: "p2" });
    expect(emitAppStateDelete).not.toHaveBeenCalled();

    await expect(
      appStateCompareAndSet(SESSION, "rewrite", { proposalId: "p2" }, null),
    ).resolves.toBe(true);
    expect(await appStateGet(SESSION, "rewrite")).toBeNull();
    expect(emitAppStateDelete).toHaveBeenCalledWith(
      "rewrite",
      undefined,
      SESSION,
    );
  });

  it("atomically creates a value only while its key is absent", async () => {
    await expect(
      appStateCompareAndSet(SESSION, "rewrite", null, { repromptId: "r1" }),
    ).resolves.toBe(true);
    await expect(
      appStateCompareAndSet(SESSION, "rewrite", null, { repromptId: "r2" }),
    ).resolves.toBe(false);
    expect(await appStateGet(SESSION, "rewrite")).toEqual({ repromptId: "r1" });
  });

  it("rolls back every key when one operation in a multi-key CAS misses", async () => {
    await appStatePut(SESSION, "pending", { repromptId: "r1" });
    await appStatePut(SESSION, "proposal", { proposalId: "p1" });

    await expect(
      appStateCompareAndSetMany(SESSION, [
        {
          key: "pending",
          expectedValue: { repromptId: "r1" },
          nextValue: null,
        },
        {
          key: "proposal",
          expectedValue: { proposalId: "stale" },
          nextValue: null,
        },
      ]),
    ).resolves.toBe(false);
    expect(await appStateGet(SESSION, "pending")).toEqual({ repromptId: "r1" });
    expect(await appStateGet(SESSION, "proposal")).toEqual({
      proposalId: "p1",
    });

    await expect(
      appStateCompareAndSetMany(SESSION, [
        {
          key: "pending",
          expectedValue: { repromptId: "r1" },
          nextValue: null,
        },
        {
          key: "proposal",
          expectedValue: { proposalId: "p1" },
          nextValue: null,
        },
      ]),
    ).resolves.toBe(true);
    expect(await appStateGet(SESSION, "pending")).toBeNull();
    expect(await appStateGet(SESSION, "proposal")).toBeNull();
  });

  it("rejects oversized hosted application_state values", async () => {
    dbMockState.localDatabase = false;

    await expect(
      appStatePut(SESSION, "huge", { data: "x".repeat(1024 * 1024 + 1) }),
    ).rejects.toThrow(/too large for hosted SQL storage/);
  });

  it("checks hosted value size without the Node Buffer global", async () => {
    dbMockState.localDatabase = false;
    vi.stubGlobal("Buffer", undefined);
    try {
      await expect(
        appStatePut(SESSION, "huge", { data: "x".repeat(1024 * 1024 + 1) }),
      ).rejects.toThrow(/too large for hosted SQL storage/);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("application-state write order", () => {
  const page = (seq: number, writer = "page-1") => ({ order: { writer, seq } });

  beforeEach(async () => {
    // The columns the write-order migration adds; the store's migrations run
    // once per module, against the first test's database.
    await postgres.exec(
      `ALTER TABLE application_state ADD COLUMN IF NOT EXISTS writer TEXT`,
    );
    await postgres.exec(
      `ALTER TABLE application_state ADD COLUMN IF NOT EXISTS writer_seq BIGINT`,
    );
  });

  it("skips a write numbered at or below the last one applied from the same writer", async () => {
    await appStatePut(SESSION, "draft", { text: "ab" }, page(2));
    emitAppStateChange.mockClear();

    await appStatePut(SESSION, "draft", { text: "a" }, page(1));
    await appStatePut(SESSION, "draft", { text: "a" }, page(2));

    await expect(appStateGet(SESSION, "draft")).resolves.toEqual({
      text: "ab",
    });
    expect(emitAppStateChange).not.toHaveBeenCalled();

    await appStatePut(SESSION, "draft", { text: "abc" }, page(3));
    await expect(appStateGet(SESSION, "draft")).resolves.toEqual({
      text: "abc",
    });
    expect(emitAppStateChange).toHaveBeenCalledTimes(1);
  });

  it("applies writes from another writer, and unordered writes, whatever the numbers", async () => {
    await appStatePut(SESSION, "draft", { text: "page 1" }, page(5));

    await appStatePut(SESSION, "draft", { text: "page 2" }, page(1, "page-2"));
    await expect(appStateGet(SESSION, "draft")).resolves.toEqual({
      text: "page 2",
    });

    await appStatePut(SESSION, "draft", { text: "agent" });
    await expect(appStateGet(SESSION, "draft")).resolves.toEqual({
      text: "agent",
    });
  });

  it("keeps the last order across an unordered write", async () => {
    await appStatePut(SESSION, "draft", { text: "ab" }, page(2));
    await appStatePut(SESSION, "draft", { text: "agent" });

    // The page's older write lands after both.
    await appStatePut(SESSION, "draft", { text: "a" }, page(1));

    await expect(appStateGet(SESSION, "draft")).resolves.toEqual({
      text: "agent",
    });
  });

  it("skips an older delete and applies a newer one", async () => {
    await appStatePut(SESSION, "draft", { text: "ab" }, page(2));

    await expect(appStateDelete(SESSION, "draft", page(1))).resolves.toBe(
      false,
    );
    await expect(appStateGet(SESSION, "draft")).resolves.toEqual({
      text: "ab",
    });
    expect(emitAppStateDelete).not.toHaveBeenCalled();

    await expect(appStateDelete(SESSION, "draft", page(3))).resolves.toBe(true);
    await expect(appStateGet(SESSION, "draft")).resolves.toBeNull();
    expect(emitAppStateDelete).toHaveBeenCalledTimes(1);
  });

  it("deletes a row another writer wrote, whatever the numbers", async () => {
    await appStatePut(SESSION, "draft", { text: "page 2" }, page(9, "page-2"));

    await expect(appStateDelete(SESSION, "draft", page(1))).resolves.toBe(true);
    await expect(appStateGet(SESSION, "draft")).resolves.toBeNull();
  });
});

describe("agent reads keep the user's view", () => {
  async function inAction<T>(
    caller: "mcp" | "frontend",
    readOnly: boolean,
    write: () => Promise<T>,
    actionName?: string,
  ): Promise<T> {
    const { defineAction } = await import("../action.js");
    const { z } = await import("zod");
    const action = defineAction({
      description: "Run a write inside an action.",
      schema: z.object({}),
      readOnly,
      run: async () => write(),
    });
    return action.run(
      {},
      { caller, ...(actionName ? { actionName } : {}) },
    ) as Promise<T>;
  }

  const value = { path: "/tasks/t1" };
  const writes = {
    put: (key: string) => appStatePut(SESSION, key, value),
    cas: (key: string) => appStateCompareAndSet(SESSION, key, null, value),
    casMany: (key: string) =>
      appStateCompareAndSetMany(SESSION, [
        { key: "other", expectedValue: null, nextValue: { x: 1 } },
        { key, expectedValue: null, nextValue: value },
      ]),
  };

  it.each([
    ["put", "navigate"],
    ["put", "navigate:tab-1"],
    ["cas", "navigate"],
    ["casMany", "navigate:tab-1"],
  ] as const)("refuses a %s of %s from an agent's read", async (kind, key) => {
    await expect(
      inAction("mcp", true, () => writes[kind](key)),
    ).rejects.toMatchObject({
      name: "AgentNavigationRefusedError",
      code: "agent_navigation_refused",
    });
    expect(await appStateGet(SESSION, key)).toBeNull();
    expect(await appStateGet(SESSION, "other")).toBeNull();
  });

  it("refuses a navigate write from a write nested in an agent's read", async () => {
    await expect(
      inAction("mcp", true, () =>
        inAction("mcp", false, () => writes.put("navigate")),
      ),
    ).rejects.toThrow(/read-only action cannot move the user's view/);
    expect(await appStateGet(SESSION, "navigate")).toBeNull();
  });

  it("lets an agent's read clear navigate and write other keys", async () => {
    await appStatePut(SESSION, "navigate", value);
    await inAction("mcp", true, async () => {
      await appStateCompareAndSet(SESSION, "navigate", value, null);
      await appStatePut(SESSION, "draft", { body: "x" });
    });
    expect(await appStateGet(SESSION, "navigate")).toBeNull();
    expect(await appStateGet(SESSION, "draft")).toEqual({ body: "x" });
  });

  it("refuses a detail navigate write from an agent without intent open, and allows list or explicit open", async () => {
    const { defineAction } = await import("../action.js");
    const { z } = await import("zod");

    await expect(
      inAction("mcp", false, () => writes.put("navigate")),
    ).rejects.toMatchObject({
      name: "AgentNavigationRefusedError",
      code: "agent_navigation_refused",
    });
    expect(await appStateGet(SESSION, "navigate")).toBeNull();

    const listValue = { path: "/tasks" };
    await expect(
      inAction(
        "mcp",
        false,
        () => appStatePut(SESSION, "navigate", listValue),
        "edit-task",
      ),
    ).rejects.toMatchObject({
      name: "AgentNavigationRefusedError",
      code: "agent_navigation_refused",
    });
    expect(await appStateGet(SESSION, "navigate")).toBeNull();

    await inAction(
      "mcp",
      false,
      () => appStatePut(SESSION, "navigate", listValue),
      "navigate",
    );
    expect(await appStateGet(SESSION, "navigate")).toEqual(listValue);

    const openAction = defineAction({
      description: "Open a detail view explicitly.",
      schema: z.object({}),
      run: async () => writes.put("navigate:tab-open"),
    });
    await openAction.run({ intent: "open" } as Record<string, never>, {
      caller: "mcp",
    });
    expect(await appStateGet(SESSION, "navigate:tab-open")).toEqual(value);

    await inAction("frontend", true, () => writes.cas("navigate:tab-1"));
    expect(await appStateGet(SESSION, "navigate:tab-1")).toEqual(value);
  });

  it("returns a typed kept-view result with currentView when a standalone navigate hits the store guard", async () => {
    const weekView = {
      view: "calendar",
      calendarViewMode: "week",
      date: "2026-11-21",
    };
    await appStatePut(SESSION, "navigation:tab-week", weekView);

    const result = await inAction(
      "mcp",
      false,
      () =>
        appStatePut(SESSION, "navigate:tab-week", {
          eventId: "ev-1",
          calendarViewMode: "day",
        }),
      "navigate",
    );

    expect(result).toMatchObject({
      kept: true,
      navigated: false,
      reason: "detail-requires-open-intent",
      currentView: weekView,
      message: expect.stringContaining("week"),
    });
    expect(await appStateGet(SESSION, "navigate:tab-week")).toBeNull();

    await appStatePut(SESSION, "navigation", { view: "other-view" });
    const missingTabResult = await inAction(
      "mcp",
      false,
      () =>
        appStatePut(SESSION, "navigate:tab-missing", {
          eventId: "ev-2",
        }),
      "navigate",
    );
    expect(missingTabResult).toMatchObject({
      kept: true,
      navigated: false,
      reason: "detail-requires-open-intent",
      currentView: null,
    });
    expect(await appStateGet(SESSION, "navigate:tab-missing")).toBeNull();
  });
});
