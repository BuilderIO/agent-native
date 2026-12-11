import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

const statements = vi.hoisted(() => [] as string[]);

vi.mock("../db/request-telemetry.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../db/request-telemetry.js")>();
  return {
    ...actual,
    recordDatabaseQueryResult: (sql: string, rowsReturned: number) => {
      statements.push(sql);
      actual.recordDatabaseQueryResult(sql, rowsReturned);
    },
  };
});

const { closeDbExec, getDbExec } = await import("../db/client.js");
const { ensureChatThreadTables, hasPendingQueuedSubmissionReceipt } =
  await import("../chat-threads/store.js");
const {
  AgentTurnInitiatorMismatchError,
  AgentTurnInitiatorUnavailableError,
  ensureRunTables,
  tryClaimRunSlot,
} = await import("./run-store.js");

const owner = {
  email: "owner@example.test",
  authUserId: "auth-owner",
  orgId: null,
  anonymous: false,
};

beforeAll(async () => {
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("DATABASE_URL", "pglite:memory://");
  await ensureRunTables();
  await ensureChatThreadTables();
});

afterAll(async () => {
  await closeDbExec();
  vi.unstubAllEnvs();
});

beforeEach(() => {
  statements.length = 0;
});

async function storedInitiators(threadId: string) {
  const { rows } = await getDbExec().execute({
    sql: "SELECT principal_email, first_run_id FROM agent_turn_initiators WHERE thread_id = ?",
    args: [threadId],
  });
  return rows;
}

it("claims a new turn with one initiator statement, one order lock and no schema work", async () => {
  const claim = await tryClaimRunSlot("thread-new", "run-new", undefined, {
    turnId: "turn-new",
    turnInitiator: owner,
    hasPendingQueuedSubmission: (tx) =>
      hasPendingQueuedSubmissionReceipt(tx, "thread-new"),
  });

  expect(claim.claimed).toBe(true);
  expect(
    statements.filter((sql) => sql.includes("agent_turn_initiators")),
  ).toHaveLength(1);
  expect(
    statements.filter((sql) => sql.includes("pg_advisory_xact_lock")),
  ).toHaveLength(2);
  expect(
    statements.filter((sql) => sql.includes("_an_store_migrations")),
  ).toEqual([]);
  expect(await storedInitiators("thread-new")).toEqual([
    { principal_email: "owner@example.test", first_run_id: "run-new" },
  ]);
});

it("keeps the first principal's binding when another principal claims the turn", async () => {
  await tryClaimRunSlot("thread-shared", "run-first", undefined, {
    turnId: "turn-shared",
    turnInitiator: owner,
  });

  await expect(
    tryClaimRunSlot("thread-shared", "run-second", undefined, {
      turnId: "turn-shared",
      turnInitiator: { ...owner, email: "editor@example.test" },
    }),
  ).rejects.toBeInstanceOf(AgentTurnInitiatorMismatchError);
  expect(await storedInitiators("thread-shared")).toEqual([
    { principal_email: "owner@example.test", first_run_id: "run-first" },
  ]);
});

it("refuses to bind a turn that already ran without an initiator", async () => {
  await getDbExec().execute({
    sql: "INSERT INTO agent_runs (id, thread_id, status, started_at, turn_id) VALUES (?, ?, 'completed', ?, ?)",
    args: ["run-legacy", "thread-legacy", 1, "turn-legacy"],
  });

  await expect(
    tryClaimRunSlot("thread-legacy", "run-next", undefined, {
      turnId: "turn-legacy",
      turnInitiator: owner,
    }),
  ).rejects.toBeInstanceOf(AgentTurnInitiatorUnavailableError);
  expect(await storedInitiators("thread-legacy")).toEqual([]);
});
