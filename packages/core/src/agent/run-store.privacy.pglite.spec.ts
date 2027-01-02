import { afterAll, beforeAll, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";

let db: Awaited<ReturnType<typeof createTestPglite>>;
vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getDbExec: () => ({
    execute: async (input: string | { sql: string; args?: unknown[] }) => {
      if (typeof input === "string") {
        await db.exec(input);
        return { rows: [], rowsAffected: 0 };
      }
      const result = await db.query(input.sql, input.args ?? []);
      return { rows: result.rows, rowsAffected: result.affectedRows ?? 0 };
    },
    transaction: <T>(
      fn: (tx: import("../db/client.js").DbExec) => Promise<T>,
    ) => db.transaction(fn),
  }),
}));
vi.mock("../db/ddl-guard.js", () => ({
  ensureColumnExists: async (_table: string, _column: string, sql: string) => {
    await db.exec(sql);
    return true;
  },
  ensureIndexExists: async () => true,
  ensureTableExists: async (_name: string, sql: string) => {
    await db.exec(sql);
    return true;
  },
}));
const {
  ensureRunTables,
  getThreadPrivateHistoryState,
  insertRunEvent,
  recordThreadPrivateRun,
  cleanupOldRuns,
} = await import("./run-store.js");
beforeAll(async () => {
  db = await createTestPglite({ reuseEmptyBootstrap: true });
  await ensureRunTables();
});
afterAll(async () => {
  await db?.close();
});

it("keeps terminal duration when private message text is removed from the journal", async () => {
  await db.query(
    "INSERT INTO agent_runs (id, thread_id, status, started_at) VALUES (?, ?, 'running', ?)",
    ["private-timed-run", "private-timed-thread", 1],
  );
  await insertRunEvent(
    "private-timed-run",
    0,
    JSON.stringify({
      type: "done",
      omitFromPersistedHistory: true,
      message: "Private answer",
      durationMs: 5_027,
    }),
  );
  const result = await db.query<{ event_data: string }>(
    "SELECT event_data FROM agent_run_events WHERE run_id = ?",
    ["private-timed-run"],
  );
  expect(result.rows.map((row) => JSON.parse(row.event_data))).toEqual([
    {
      type: "done",
      omitFromPersistedHistory: true,
      durationMs: 5_027,
    },
  ]);
});

it("finds an older private event beyond fifty later runs and fails on malformed event data", async () => {
  for (let i = 0; i < 55; i++) {
    await db.query(
      "INSERT INTO agent_runs (id, thread_id, status, started_at) VALUES (?, ?, 'completed', ?)",
      [`privacy-run-${i}`, "privacy-thread", i],
    );
    await db.query(
      "INSERT INTO agent_run_events (run_id, seq, event_at, event_data) VALUES (?, 0, 0, ?)",
      [
        `privacy-run-${i}`,
        JSON.stringify(
          i === 0
            ? { type: "text", omitFromPersistedHistory: true }
            : { type: "done" },
        ),
      ],
    );
  }
  await expect(getThreadPrivateHistoryState("privacy-thread")).resolves.toEqual(
    {
      hasPrivateHistory: true,
      projectionPending: false,
      privateRunIds: ["privacy-run-0"],
    },
  );
  await expect(getThreadPrivateHistoryState("other-thread")).resolves.toEqual({
    hasPrivateHistory: false,
    projectionPending: false,
    privateRunIds: [],
  });
  await db.query(
    "UPDATE agent_run_events SET event_data = ? WHERE run_id = ?",
    ["invalid json", "privacy-run-0"],
  );
  await expect(
    getThreadPrivateHistoryState("privacy-thread"),
  ).rejects.toThrow();
  await expect(getThreadPrivateHistoryState("other-thread")).resolves.toEqual({
    hasPrivateHistory: false,
    projectionPending: false,
    privateRunIds: [],
  });
});

it("reads private history when another stored run event contains a NUL escape", async () => {
  await db.query(
    "INSERT INTO agent_runs (id, thread_id, status, started_at) VALUES (?, ?, 'completed', ?)",
    ["nul-bad-run", "nul-bad-thread", 1],
  );
  await db.query(
    "INSERT INTO agent_run_events (run_id, seq, event_at, event_data) VALUES (?, 0, 1, ?)",
    ["nul-bad-run", JSON.stringify({ type: "tool_done", result: "\u0000PNG" })],
  );
  await db.query(
    "INSERT INTO agent_runs (id, thread_id, status, started_at) VALUES (?, ?, 'completed', ?)",
    ["clean-private-run", "clean-private-thread", 1],
  );
  await db.query(
    "INSERT INTO agent_run_events (run_id, seq, event_at, event_data) VALUES (?, 0, 1, ?)",
    [
      "clean-private-run",
      JSON.stringify({ type: "tool_done", omitFromPersistedHistory: true }),
    ],
  );
  await expect(getThreadPrivateHistoryState("nul-bad-thread")).resolves.toEqual(
    {
      hasPrivateHistory: false,
      projectionPending: false,
      privateRunIds: [],
    },
  );
  await expect(
    getThreadPrivateHistoryState("clean-private-thread"),
  ).resolves.toEqual({
    hasPrivateHistory: true,
    projectionPending: false,
    privateRunIds: ["clean-private-run"],
  });
});

it("still counts a private event whose tool result has a NUL escape", async () => {
  await db.query(
    "INSERT INTO agent_runs (id, thread_id, status, started_at) VALUES (?, ?, 'completed', ?)",
    ["nul-private-run", "nul-private-thread", 1],
  );
  await db.query(
    "INSERT INTO agent_run_events (run_id, seq, event_at, event_data) VALUES (?, 0, 1, ?)",
    [
      "nul-private-run",
      JSON.stringify({
        type: "tool_done",
        omitFromPersistedHistory: true,
        result: "\u0000PNG",
      }),
    ],
  );
  await expect(
    getThreadPrivateHistoryState("nul-private-thread"),
  ).resolves.toEqual({
    hasPrivateHistory: true,
    projectionPending: false,
    privateRunIds: ["nul-private-run"],
  });
});

it("stores new run events without NUL escapes", async () => {
  await db.query(
    "INSERT INTO agent_runs (id, thread_id, status, started_at) VALUES (?, ?, 'running', ?)",
    ["nul-write-run", "nul-write-thread", 1],
  );
  await insertRunEvent(
    "nul-write-run",
    0,
    JSON.stringify({ type: "tool_done", result: "PNG\u0000IHDR" }),
  );
  const result = await db.query<{ event_data: string }>(
    "SELECT event_data FROM agent_run_events WHERE run_id = ?",
    ["nul-write-run"],
  );
  expect(result.rows).toHaveLength(1);
  const stored = result.rows[0];
  expect(stored).toBeDefined();
  if (!stored) throw new Error("missing stored run event");
  expect(stored.event_data).not.toContain("\\u0000");
  expect(JSON.parse(stored.event_data)).toEqual({
    type: "tool_done",
    result: "PNG\ufffdIHDR",
  });
});

it("retains private provenance after old runs and events are cleaned up", async () => {
  await db.query(
    "INSERT INTO agent_runs (id, thread_id, status, started_at, completed_at) VALUES (?, ?, 'completed', 1, 1)",
    ["retained-private-run", "retained-private-thread"],
  );
  await db.query(
    "INSERT INTO agent_run_events (run_id, seq, event_at, event_data) VALUES (?, 0, 1, ?)",
    [
      "retained-private-run",
      JSON.stringify({ type: "text", omitFromPersistedHistory: true }),
    ],
  );
  await recordThreadPrivateRun(
    "retained-private-thread",
    "retained-private-run",
  );
  await cleanupOldRuns(1);
  expect(
    (
      await db.query("SELECT id FROM agent_runs WHERE id = ?", [
        "retained-private-run",
      ])
    ).rows,
  ).toHaveLength(0);
  await expect(
    getThreadPrivateHistoryState("retained-private-thread"),
  ).resolves.toEqual({
    hasPrivateHistory: true,
    projectionPending: false,
    privateRunIds: ["retained-private-run"],
  });
});
