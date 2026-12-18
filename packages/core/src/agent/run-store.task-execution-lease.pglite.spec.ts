import { createHash } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import type { DbExec } from "../db/client.js";
import { finalizeClaimedAgentChatProcessRunFailure } from "../server/agent-chat/process-run-failure.js";
import {
  currentExecutionFence,
  withExecutionFence,
  withExecutionLeaseRequested,
  withFencedExecutionWrite,
} from "./execution-fence.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;
let failNextTerminalEventInsert = false;
let failTerminalEventInsertCount = 0;
let failNextCheckpointReasonUpdate = false;

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getDbExec: () => getExecutor(),
}));

function wrapTerminalEventFailure(executor: DbExec): DbExec {
  return {
    async execute(input) {
      if (
        (failNextTerminalEventInsert || failTerminalEventInsertCount > 0) &&
        typeof input !== "string" &&
        input.sql.includes("INSERT INTO agent_run_events")
      ) {
        if (failNextTerminalEventInsert) failNextTerminalEventInsert = false;
        else failTerminalEventInsertCount -= 1;
        throw new Error("injected terminal event insert failure");
      }
      if (
        failNextCheckpointReasonUpdate &&
        typeof input !== "string" &&
        input.sql.includes("UPDATE agent_runs SET terminal_reason")
      ) {
        failNextCheckpointReasonUpdate = false;
        throw new Error("injected checkpoint reason update failure");
      }
      return executor.execute(input);
    },
  };
}

function getExecutor(): DbExec {
  const direct: DbExec = {
    async execute(input) {
      if (typeof input === "string") {
        await pglite.exec(input);
        return { rows: [], rowsAffected: 0 };
      }
      const result = await pglite.query(input.sql, input.args ?? []);
      return {
        rows: result.rows,
        rowsAffected: result.affectedRows ?? result.rowCount ?? 0,
      };
    },
  };
  return {
    ...wrapTerminalEventFailure(direct),
    transaction: (fn) =>
      pglite.transaction((tx) => fn(wrapTerminalEventFailure(tx))),
  };
}

vi.mock("../db/ddl-guard.js", () => ({
  ensureColumnExists: async () => true,
  ensureIndexExists: async () => true,
  ensureTableExists: async () => true,
}));

const {
  abortRunAfterExecutionLeaseClaimFailure,
  AgentRunEventNotPersistedError,
  beginAgentExecutionStep,
  privateExecutionStepInputJson,
  claimBackgroundRun,
  claimTaskExecutionLease,
  claimTurnExecutionLease,
  clearLedgerForThread,
  clearRunDispatchPayload,
  completeAgentExecutionStep,
  finalizeClaimedBackgroundRunFailure,
  getRunById,
  getRunStatus,
  getLastTerminalRunEvent,
  CHECKPOINT_TERMINAL_EVENT_SEQ,
  ensureTerminalRunEvent,
  insertRunEvent,
  insertRunEvents,
  markAgentExecutionStepDispatched,
  resetAgentExecutionStepBeforeInvocation,
  markRunAbortedAtSafeBoundary,
  updateRunStatusIfRunning,
  recordLateAgentExecutionStepOutcome,
  ensureRunTables,
  insertRun,
  persistRunCheckpointEvent,
  markRunAborted,
  markTurnAborted,
  readRunDispatchPayload,
  readBackgroundRunClaim,
  reapUnclaimedBackgroundRun,
  reapIfStale,
  renewTaskExecutionLease,
  renewTurnExecutionLease,
  UNCLAIMED_BACKGROUND_RUN_GRACE_MS,
  updateRunTerminalStateIfRunning,
  writeLedgerEntry,
  tryClaimRunSlot,
} = await import("./run-store.js");

beforeAll(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  await ensureRunTables();
});

afterAll(async () => {
  await pglite?.close();
});

describe("task execution leases", () => {
  it("admits a model step again only for the same tool and arguments hash", async () => {
    const threadId = "thread-step-intent-identity";
    const turnId = "turn-step-intent-identity";
    const runId = "run-step-intent-identity";
    await insertRun(runId, threadId, turnId);
    const fence = await claimTurnExecutionLease(threadId, turnId, runId);
    const intent = {
      ...fence,
      stepId: "model-step:intent-identity",
      operationId: "model-step:intent-identity",
      toolName: "create-deck",
      inputJson: JSON.stringify({
        argumentsHash: "hash-a",
        input: { title: "Q3 plan", theme: "dark" },
      }),
      replayPolicy: "retry-safe" as const,
    };

    await withExecutionFence(fence, async () => {
      await expect(beginAgentExecutionStep(intent)).resolves.toEqual({
        status: "execute",
        wasDispatched: false,
      });
      await expect(
        beginAgentExecutionStep({
          ...intent,
          inputJson: JSON.stringify({
            argumentsHash: "hash-a",
            input: { theme: "dark", title: "Q3 plan" },
          }),
        }),
      ).resolves.toEqual({ status: "execute", wasDispatched: false });
      await expect(
        beginAgentExecutionStep({
          ...intent,
          inputJson: JSON.stringify({
            argumentsHash: "hash-b",
            input: { title: "Q3 plan", theme: "dark" },
          }),
        }),
      ).rejects.toThrow("was retried with a different intent");
      await expect(
        beginAgentExecutionStep({ ...intent, toolName: "delete-deck" }),
      ).rejects.toThrow("was retried with a different intent");
    });
  });

  it("reopens a persisted dispatch after cancellation before action invocation", async () => {
    const threadId = "thread-cancel-before-invocation";
    const turnId = "turn-cancel-before-invocation";
    const runId = "run-cancel-before-invocation";
    await insertRun(runId, threadId, turnId);
    const fence = await claimTurnExecutionLease(threadId, turnId, runId);
    const intent = {
      ...fence,
      stepId: "cancelled-write",
      operationId: "test:cancel-before-invocation",
      toolName: "write",
      inputJson: "{}",
      replayPolicy: "never" as const,
    };

    await withExecutionFence(fence, async () => {
      await expect(beginAgentExecutionStep(intent)).resolves.toEqual({
        status: "execute",
        wasDispatched: false,
      });
      await markAgentExecutionStepDispatched(intent);
      await resetAgentExecutionStepBeforeInvocation(intent);
    });

    const retryRunId = `${runId}-retry`;
    await insertRun(retryRunId, threadId, turnId);
    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp() - INTERVAL '1 millisecond', updated_at = clock_timestamp()
        WHERE thread_id = ? AND turn_id = ?`,
      [threadId, turnId],
    );
    const retryFence = await claimTurnExecutionLease(
      threadId,
      turnId,
      retryRunId,
    );
    await withExecutionFence(retryFence, () =>
      expect(
        beginAgentExecutionStep({
          ...retryFence,
          stepId: intent.stepId,
          operationId: intent.operationId,
          toolName: intent.toolName,
          inputJson: intent.inputJson,
          replayPolicy: intent.replayPolicy,
        }),
      ).resolves.toEqual({ status: "execute", wasDispatched: false }),
    );
  });

  it("writes a continuation checkpoint and terminal reason atomically", async () => {
    const runId = "run-atomic-checkpoint";
    await insertRun(runId, "thread-atomic-checkpoint");

    await persistRunCheckpointEvent(
      runId,
      { type: "auto_continue", reason: "run_timeout" },
      "run_timeout",
    );

    const run = await getRunById(runId);
    const event = await pglite.query(
      "SELECT event_data FROM agent_run_events WHERE run_id = ? AND seq = ?",
      [runId, CHECKPOINT_TERMINAL_EVENT_SEQ],
    );
    expect(run?.terminalReason).toBe("run_timeout");
    expect(event.rows).toEqual([
      { event_data: '{"type":"auto_continue","reason":"run_timeout"}' },
    ]);
  });

  it("replaces a checkpoint reason when atomic abort finalization follows Stop rollback", async () => {
    const threadId = "thread-abort-finalize-checkpoint-reason";
    const turnId = "turn-abort-finalize-checkpoint-reason";
    const runId = "run-abort-finalize-checkpoint-reason";
    await insertRun(runId, threadId, turnId);
    await persistRunCheckpointEvent(
      runId,
      { type: "auto_continue", reason: "run_timeout" },
      "run_timeout",
    );

    failTerminalEventInsertCount = 2;
    try {
      await expect(
        markTurnAborted(threadId, turnId, "user"),
      ).rejects.toBeInstanceOf(AgentRunEventNotPersistedError);
    } finally {
      failTerminalEventInsertCount = 0;
    }

    const afterStopRollback = await pglite.query(
      `SELECT status, terminal_reason FROM agent_runs WHERE id = ?`,
      [runId],
    );
    expect(afterStopRollback.rows[0]).toMatchObject({
      status: "running",
      terminal_reason: "run_timeout",
    });

    await expect(markRunAborted(runId, "user")).resolves.toBe(true);

    const finalized = await pglite.query(
      `SELECT status, abort_reason, terminal_reason FROM agent_runs WHERE id = ?`,
      [runId],
    );
    expect(finalized.rows[0]).toMatchObject({
      status: "aborted",
      abort_reason: "user",
      terminal_reason: "aborted:user",
    });
    await expect(getLastTerminalRunEvent(runId)).resolves.toMatchObject({
      event: { type: "done" },
    });
  });

  it("replaces a checkpoint reason with the final driver reason atomically", async () => {
    const runId = "run-checkpoint-final-driver-reason";
    await insertRun(runId, "thread-checkpoint-final-driver-reason");
    await persistRunCheckpointEvent(
      runId,
      { type: "auto_continue", reason: "run_timeout" },
      "run_timeout",
    );

    await expect(
      updateRunStatusIfRunning(runId, "completed", {
        terminalReason: "done",
      }),
    ).resolves.toBe(true);

    await expect(
      pglite.query(
        `SELECT status, terminal_reason FROM agent_runs WHERE id = ?`,
        [runId],
      ),
    ).resolves.toMatchObject({
      rows: [{ status: "completed", terminal_reason: "done" }],
    });
  });

  it("fails terminal appends when the last persisted event is malformed", async () => {
    const runId = "run-terminal-append-malformed-event";
    await insertRun(runId, "thread-terminal-append-malformed-event");
    await pglite.query(
      `INSERT INTO agent_run_events (run_id, seq, event_at, event_data)
       VALUES (?, ?, ?, ?)`,
      [runId, 0, Date.now(), "{"],
    );

    await expect(
      ensureTerminalRunEvent(runId, { type: "done" }),
    ).rejects.toBeInstanceOf(SyntaxError);
    const events = await pglite.query(
      "SELECT seq, event_data FROM agent_run_events WHERE run_id = ?",
      [runId],
    );
    expect(events.rows).toEqual([{ seq: 0, event_data: "{" }]);
  });

  it("rejects a conflicting checkpoint while leaving its run running", async () => {
    const runId = "run-checkpoint-running-conflict";
    await insertRun(runId, "thread-checkpoint-running-conflict");
    await persistRunCheckpointEvent(
      runId,
      { type: "auto_continue", reason: "run_timeout" },
      "run_timeout",
    );

    await expect(
      persistRunCheckpointEvent(
        runId,
        { type: "auto_continue", reason: "no_progress" },
        "no_progress",
      ),
    ).rejects.toMatchObject({
      name: "AgentRunEventNotPersistedError",
      terminalRun: true,
    });
    expect((await getRunById(runId))?.status).toBe("running");
  });

  it("retires a durable checkpoint when a later terminal event is persisted", async () => {
    const runId = "run-checkpoint-terminal-resolution";
    await insertRun(runId, "thread-checkpoint-terminal-resolution");

    await persistRunCheckpointEvent(
      runId,
      { type: "auto_continue", reason: "run_timeout" },
      "run_timeout",
    );
    await insertRunEvent(runId, 0, JSON.stringify({ type: "done" }));

    await expect(getLastTerminalRunEvent(runId)).resolves.toEqual({
      seq: 0,
      event: { type: "done" },
    });
    const checkpoint = await pglite.query(
      "SELECT event_data FROM agent_run_events WHERE run_id = ? AND seq = ?",
      [runId, CHECKPOINT_TERMINAL_EVENT_SEQ],
    );
    expect(checkpoint.rows).toEqual([]);
  });

  it("persists auto_continue after its run is marked truncated", async () => {
    const runId = "run-truncated-auto-continue";
    await insertRun(
      runId,
      "thread-truncated-auto-continue",
      "turn-truncated-auto-continue",
    );
    await updateRunTerminalStateIfRunning(runId, {
      status: "truncated",
      terminalReason: "run_timeout",
    });

    await insertRunEvent(
      runId,
      0,
      JSON.stringify({ type: "auto_continue", reason: "run_timeout" }),
      { requireInserted: true, allowContinuationTerminal: true },
    );

    await expect(getLastTerminalRunEvent(runId)).resolves.toEqual({
      seq: 0,
      event: { type: "auto_continue", reason: "run_timeout" },
    });
  });

  it("rejects a late auto_continue after turn abort commits", async () => {
    const threadId = "thread-truncated-auto-continue-abort";
    const turnId = "turn-truncated-auto-continue-abort";
    const runId = "run-truncated-auto-continue-abort";
    await insertRun(runId, threadId, turnId);
    await updateRunTerminalStateIfRunning(runId, {
      status: "truncated",
      terminalReason: "run_timeout",
    });
    await insertRun("run-truncated-auto-continue-successor", threadId, turnId);

    await expect(markTurnAborted(threadId, turnId, "user")).resolves.toBe(
      "aborted",
    );
    await expect(
      insertRunEvent(
        runId,
        0,
        JSON.stringify({ type: "auto_continue", reason: "run_timeout" }),
        { requireInserted: true, allowContinuationTerminal: true },
      ),
    ).rejects.toMatchObject({
      name: "AgentRunEventNotPersistedError",
      terminalRun: true,
    });

    expect((await getRunById(runId))?.status).toBe("aborted");
    await expect(getLastTerminalRunEvent(runId)).resolves.toEqual({
      seq: 0,
      event: { type: "done", reason: "user" },
    });
  });

  it("does not replay a stranded checkpoint as the terminal of an errored run", async () => {
    const runId = "run-checkpoint-terminal-persistence-failure";
    const terminalEvent = {
      type: "error",
      error: "Agent run ended unexpectedly",
      errorCode: "run_event_persistence_failed",
    };
    await insertRun(runId, "thread-checkpoint-terminal-persistence-failure");
    await persistRunCheckpointEvent(
      runId,
      { type: "auto_continue", reason: "no_progress" },
      "no_progress",
    );
    failTerminalEventInsertCount = 2;

    await expect(
      insertRunEvent(runId, 0, JSON.stringify(terminalEvent)),
    ).rejects.toThrow("injected terminal event insert failure");
    await expect(
      insertRunEvent(runId, 0, JSON.stringify(terminalEvent)),
    ).rejects.toThrow("injected terminal event insert failure");
    await updateRunTerminalStateIfRunning(runId, {
      status: "errored",
      terminalReason: "error:run_event_persistence_failed",
      errorCode: "run_event_persistence_failed",
      errorDetail: terminalEvent.error,
    });

    expect((await getRunById(runId))?.status).toBe("errored");
    await expect(getLastTerminalRunEvent(runId)).resolves.toBeNull();

    await ensureTerminalRunEvent(runId, terminalEvent);

    await expect(getLastTerminalRunEvent(runId)).resolves.toEqual({
      seq: 0,
      event: terminalEvent,
    });
    const events = await pglite.query(
      "SELECT seq, event_data FROM agent_run_events WHERE run_id = ? ORDER BY seq",
      [runId],
    );
    expect(events.rows).toEqual([
      { seq: 0, event_data: JSON.stringify(terminalEvent) },
    ]);
  });

  it("replaces a durable checkpoint with an explicit abort terminal event", async () => {
    const runId = "run-checkpoint-user-abort";
    await insertRun(runId, "thread-checkpoint-user-abort");
    await persistRunCheckpointEvent(
      runId,
      { type: "auto_continue", reason: "run_timeout" },
      "run_timeout",
    );

    await markRunAborted(runId, "user");

    await expect(getLastTerminalRunEvent(runId)).resolves.toEqual({
      seq: 0,
      event: { type: "done", reason: "user" },
    });
    const events = await pglite.query(
      "SELECT seq, event_data FROM agent_run_events WHERE run_id = ? ORDER BY seq",
      [runId],
    );
    expect(events.rows).toEqual([
      { seq: 0, event_data: '{"type":"done","reason":"user"}' },
    ]);
  });

  it("replaces a regular terminal event when an abort transaction wins", async () => {
    const runId = "run-regular-terminal-user-abort";
    await insertRun(runId, "thread-regular-terminal-user-abort");
    await insertRunEvent(runId, 0, JSON.stringify({ type: "done" }));

    await markRunAborted(runId, "user");

    const run = await getRunById(runId);
    expect(run?.status).toBe("aborted");
    await expect(getLastTerminalRunEvent(runId)).resolves.toEqual({
      seq: 0,
      event: { type: "done", reason: "user" },
    });
    const events = await pglite.query(
      "SELECT seq, event_data FROM agent_run_events WHERE run_id = ? ORDER BY seq",
      [runId],
    );
    expect(events.rows).toEqual([
      { seq: 0, event_data: '{"type":"done","reason":"user"}' },
    ]);
  });

  it("rolls back abort status and checkpoint retirement when the terminal insert fails", async () => {
    const runId = "run-checkpoint-user-abort-insert-failure";
    await insertRun(runId, "thread-checkpoint-user-abort-insert-failure");
    await persistRunCheckpointEvent(
      runId,
      { type: "auto_continue", reason: "run_timeout" },
      "run_timeout",
    );
    failTerminalEventInsertCount = 2;

    await expect(markRunAborted(runId, "user")).rejects.toMatchObject({
      name: "AgentRunEventNotPersistedError",
      terminalRun: false,
    });

    const runAfterFailure = await getRunById(runId);
    expect(runAfterFailure?.status).toBe("running");
    await expect(getLastTerminalRunEvent(runId)).resolves.toBeNull();
    const checkpointAfterFailure = await pglite.query(
      "SELECT event_data FROM agent_run_events WHERE run_id = ? AND seq = ?",
      [runId, CHECKPOINT_TERMINAL_EVENT_SEQ],
    );
    expect(checkpointAfterFailure.rows).toEqual([
      { event_data: '{"type":"auto_continue","reason":"run_timeout"}' },
    ]);

    await expect(markRunAborted(runId, "user")).resolves.toBe(true);
    const runAfterRetry = await getRunById(runId);
    expect(runAfterRetry?.status).toBe("aborted");
    await expect(getLastTerminalRunEvent(runId)).resolves.toEqual({
      seq: 0,
      event: { type: "done", reason: "user" },
    });
  });

  it("rolls back turn abort markers and run status when checkpoint retirement fails", async () => {
    const threadId = "thread-checkpoint-turn-abort-insert-failure";
    const turnId = "turn-checkpoint-turn-abort-insert-failure";
    const runId = "run-checkpoint-turn-abort-insert-failure";
    await insertRun(runId, threadId, turnId);
    await persistRunCheckpointEvent(
      runId,
      { type: "auto_continue", reason: "run_timeout" },
      "run_timeout",
    );
    failTerminalEventInsertCount = 2;

    await expect(
      markTurnAborted(threadId, turnId, "user"),
    ).rejects.toMatchObject({
      name: "AgentRunEventNotPersistedError",
      terminalRun: false,
    });

    expect((await getRunById(runId))?.status).toBe("running");
    await expect(getLastTerminalRunEvent(runId)).resolves.toBeNull();
    const markersAfterFailure = await pglite.query(
      "SELECT id FROM agent_runs WHERE thread_id = ? AND dispatch_mode = 'turn-abort'",
      [threadId],
    );
    expect(markersAfterFailure.rows).toHaveLength(0);

    await expect(markTurnAborted(threadId, turnId, "user")).resolves.toBe(
      "aborted",
    );
    expect((await getRunById(runId))?.status).toBe("aborted");
    await expect(getLastTerminalRunEvent(runId)).resolves.toEqual({
      seq: 0,
      event: { type: "done", reason: "user" },
    });
  });

  it("replaces a checkpoint when an abort records a different continuation reason", async () => {
    const runId = "run-checkpoint-continuation-abort";
    await insertRun(runId, "thread-checkpoint-continuation-abort");
    await persistRunCheckpointEvent(
      runId,
      { type: "auto_continue", reason: "run_timeout" },
      "run_timeout",
    );

    await markRunAborted(runId, "no_progress");

    await expect(getLastTerminalRunEvent(runId)).resolves.toEqual({
      seq: 0,
      event: { type: "auto_continue", reason: "no_progress" },
    });
    const events = await pglite.query(
      "SELECT seq, event_data FROM agent_run_events WHERE run_id = ? ORDER BY seq",
      [runId],
    );
    expect(events.rows).toEqual([
      {
        seq: 0,
        event_data: '{"type":"auto_continue","reason":"no_progress"}',
      },
    ]);
  });

  it("retires a checkpoint when retrying an already persisted terminal event", async () => {
    const runId = "run-checkpoint-terminal-retry";
    await insertRun(runId, "thread-checkpoint-terminal-retry");
    await persistRunCheckpointEvent(
      runId,
      { type: "auto_continue", reason: "run_timeout" },
      "run_timeout",
    );
    await pglite.query(
      "INSERT INTO agent_run_events (run_id, seq, event_at, event_data) VALUES (?, ?, ?, ?)",
      [runId, 0, Date.now(), JSON.stringify({ type: "done" })],
    );

    await insertRunEvent(runId, 0, JSON.stringify({ type: "done" }));

    await expect(getLastTerminalRunEvent(runId)).resolves.toEqual({
      seq: 0,
      event: { type: "done" },
    });
    const checkpoint = await pglite.query(
      "SELECT event_data FROM agent_run_events WHERE run_id = ? AND seq = ?",
      [runId, CHECKPOINT_TERMINAL_EVENT_SEQ],
    );
    expect(checkpoint.rows).toEqual([]);
  });

  it("rolls back the checkpoint event when the terminal reason write fails", async () => {
    const runId = "run-rollback-checkpoint";
    await insertRun(runId, "thread-rollback-checkpoint");
    failNextCheckpointReasonUpdate = true;

    await expect(
      persistRunCheckpointEvent(
        runId,
        { type: "auto_continue", reason: "run_timeout" },
        "run_timeout",
      ),
    ).rejects.toThrow("injected checkpoint reason update failure");

    const run = await getRunById(runId);
    const event = await pglite.query(
      "SELECT event_data FROM agent_run_events WHERE run_id = ? AND seq = ?",
      [runId, CHECKPOINT_TERMINAL_EVENT_SEQ],
    );
    expect(run?.terminalReason).toBeNull();
    expect(event.rows).toEqual([]);
  });

  it("allows unleased writes without an execution fence", async () => {
    const write = vi.fn(async () => "written");

    await expect(withFencedExecutionWrite(write)).resolves.toBe("written");
    expect(write).toHaveBeenCalledOnce();
  });

  it("rejects execution-lease writes when the fence is missing", async () => {
    const write = vi.fn(async () => "written");

    await expect(
      withExecutionLeaseRequested(() => withFencedExecutionWrite(write)),
    ).rejects.toMatchObject({ code: "missing_execution_fence" });
    expect(write).not.toHaveBeenCalled();
  });

  it("rejects run aborts when an execution lease was requested without a fence", async () => {
    await expect(
      withExecutionLeaseRequested(() => markRunAborted("missing-abort-fence")),
    ).rejects.toMatchObject({ code: "missing_execution_fence" });
    await expect(
      withExecutionLeaseRequested(() =>
        markRunAbortedAtSafeBoundary("missing-safe-abort-fence"),
      ),
    ).rejects.toMatchObject({ code: "missing_execution_fence" });
  });

  it.each([false, true])(
    "only aborts failed lease startup before a generation exists (claimed=%s)",
    async (claimed) => {
      const runId = `run-failed-lease-startup-${claimed}`;
      const threadId = `thread-failed-lease-startup-${claimed}`;
      await insertRun(runId, threadId, runId);
      if (claimed) await claimTurnExecutionLease(threadId, runId, runId);

      await expect(
        withExecutionLeaseRequested(() =>
          abortRunAfterExecutionLeaseClaimFailure(
            runId,
            "execution-lease-claim-failed",
          ),
        ),
      ).resolves.toBe(!claimed);
      await expect(getRunStatus(runId)).resolves.toBe(
        claimed ? "running" : "aborted",
      );
      const terminal = await getLastTerminalRunEvent(runId);
      const errorCode =
        terminal?.event.type === "error" ? terminal.event.errorCode : undefined;
      expect(errorCode).toBe(
        claimed ? undefined : "aborted_execution-lease-claim-failed",
      );
    },
  );

  it("finalizes a claimed background request that fails before a fence is active", async () => {
    const runId = "run-process-failure-before-fence";
    await insertRun(runId, "thread-process-failure-before-fence", runId, {
      dispatchMode: "background",
    });
    expect(await claimBackgroundRun(runId)).toBe(true);

    await expect(
      withExecutionLeaseRequested(() =>
        finalizeClaimedAgentChatProcessRunFailure(
          runId,
          new Error("database timeout during lease claim"),
        ),
      ),
    ).resolves.toBe(true);
    await expect(getRunStatus(runId)).resolves.toBe("errored");
    await expect(getLastTerminalRunEvent(runId)).resolves.toMatchObject({
      event: { type: "error", errorCode: "background_worker_failed" },
    });
  });

  it("rejects execution-lease fence reads when the fence is missing", () => {
    expect(() =>
      withExecutionLeaseRequested(() => currentExecutionFence()),
    ).toThrowError(
      expect.objectContaining({ code: "missing_execution_fence" }),
    );
  });

  it("rejects turn aborts when an execution lease was requested without a fence", async () => {
    await expect(
      withExecutionLeaseRequested(() =>
        markTurnAborted(
          "thread-missing-turn-abort-fence",
          "turn-missing-fence",
        ),
      ),
    ).rejects.toMatchObject({ code: "missing_execution_fence" });
  });

  it("rejects run insertion and slot claims when a requested fence is missing", async () => {
    const threadId = "thread-missing-fenced-run-admission";
    const turnId = "turn-missing-fenced-run-admission";

    await expect(
      withExecutionLeaseRequested(() =>
        insertRun("run-missing-fenced-insert", threadId, turnId),
      ),
    ).rejects.toMatchObject({ code: "missing_execution_fence" });
    await expect(
      withExecutionLeaseRequested(() =>
        tryClaimRunSlot(threadId, "run-missing-fenced-slot", undefined, {
          turnId,
        }),
      ),
    ).rejects.toMatchObject({ code: "missing_execution_fence" });

    const rows = await pglite.query(
      "SELECT id FROM agent_runs WHERE id IN (?, ?)",
      ["run-missing-fenced-insert", "run-missing-fenced-slot"],
    );
    expect(rows.rows).toHaveLength(0);
  });

  it("fences run-slot inserts against a replaced execution generation", async () => {
    const threadId = "thread-fenced-slot-insert";
    const turnId = "turn-fenced-slot-insert";
    const firstRunId = "run-fenced-slot-first";
    const secondRunId = "run-fenced-slot-second";
    await insertRun(firstRunId, threadId, turnId);
    const firstFence = await claimTurnExecutionLease(
      threadId,
      turnId,
      firstRunId,
    );
    await insertRun(secondRunId, threadId, turnId);
    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp() - INTERVAL '1 millisecond', updated_at = clock_timestamp()
        WHERE thread_id = ? AND turn_id = ?`,
      [threadId, turnId],
    );
    const secondFence = await claimTurnExecutionLease(
      threadId,
      turnId,
      secondRunId,
    );
    await pglite.query(
      "UPDATE agent_runs SET status = 'completed' WHERE id IN (?, ?)",
      [firstRunId, secondRunId],
    );

    await expect(
      withExecutionFence(firstFence, () =>
        tryClaimRunSlot(threadId, "run-fenced-slot-stale-child", undefined, {
          turnId,
        }),
      ),
    ).rejects.toMatchObject({ code: "stale_execution_fence" });

    await expect(
      withExecutionFence(secondFence, () =>
        tryClaimRunSlot(threadId, "run-fenced-slot-current-child", undefined, {
          turnId,
        }),
      ),
    ).resolves.toMatchObject({ claimed: true });
    const staleInsert = await pglite.query(
      "SELECT id FROM agent_runs WHERE id = ?",
      ["run-fenced-slot-stale-child"],
    );
    expect(staleInsert.rows).toHaveLength(0);
  });

  it("keeps a worker whose lease lapsed while nobody replaced it", async () => {
    const threadId = "thread-lapsed-lease";
    const turnId = "turn-lapsed-lease";
    const runId = "run-lapsed-lease";
    await insertRun(runId, threadId, turnId);
    const fence = await claimTurnExecutionLease(threadId, turnId, runId);
    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp() - INTERVAL '1 second',
              updated_at = clock_timestamp() - INTERVAL '16 seconds'
        WHERE thread_id = ? AND turn_id = ?`,
      [threadId, turnId],
    );

    await expect(
      withExecutionFence(fence, () =>
        insertRunEvent(runId, 0, JSON.stringify({ type: "text", text: "x" })),
      ),
    ).resolves.toBeUndefined();
    await expect(renewTurnExecutionLease(fence)).resolves.toBeUndefined();
    const lease = await pglite.query<{ live: boolean }>(
      `SELECT lease_expires_at > clock_timestamp() AS live
         FROM agent_execution_leases WHERE thread_id = ? AND turn_id = ?`,
      [threadId, turnId],
    );
    expect(lease.rows[0]?.live).toBe(true);
  });

  it("does not reap a foreground worker whose lease just lapsed on its own", async () => {
    const threadId = "thread-reap-lapsed-lease";
    const turnId = "turn-reap-lapsed-lease";
    const runId = "run-reap-lapsed-lease";
    await insertRun(runId, threadId, turnId, { dispatchMode: "foreground" });
    const fence = await claimTurnExecutionLease(threadId, turnId, runId);
    const lastRenewalAt = Date.now() - 16_000;
    await pglite.query(
      `UPDATE agent_runs
          SET started_at = ?, heartbeat_at = ?, last_progress_at = ?
        WHERE id = ?`,
      [lastRenewalAt, lastRenewalAt, lastRenewalAt, runId],
    );
    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp() - INTERVAL '1 second',
              updated_at = clock_timestamp() - INTERVAL '16 seconds'
        WHERE thread_id = ? AND turn_id = ?`,
      [threadId, turnId],
    );

    await expect(reapIfStale(runId)).resolves.toBe(false);
    await expect(getRunById(runId)).resolves.toMatchObject({
      status: "running",
    });
    await expect(renewTurnExecutionLease(fence)).resolves.toBeUndefined();
    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp() - INTERVAL '1 second',
              updated_at = clock_timestamp() - INTERVAL '16 seconds'
        WHERE thread_id = ? AND turn_id = ?`,
      [threadId, turnId],
    );
    await expect(reapIfStale(runId, 0)).resolves.toBe(true);
    await expect(getRunById(runId)).resolves.toMatchObject({
      status: "errored",
      errorCode: "stale_run",
    });
  });

  it("still reaps a worker whose lease lapsed long ago or was revoked", async () => {
    const lapsedLongAgo = {
      threadId: "thread-reap-long-lapsed-lease",
      turnId: "turn-reap-long-lapsed-lease",
      runId: "run-reap-long-lapsed-lease",
      expiredAgo: "16 seconds",
      renewedAgo: "31 seconds",
    };
    const revoked = {
      threadId: "thread-reap-revoked-lease",
      turnId: "turn-reap-revoked-lease",
      runId: "run-reap-revoked-lease",
      expiredAgo: "16 seconds",
      renewedAgo: "16 seconds",
    };
    for (const scenario of [lapsedLongAgo, revoked]) {
      await insertRun(scenario.runId, scenario.threadId, scenario.turnId, {
        dispatchMode: "foreground",
      });
      await claimTurnExecutionLease(
        scenario.threadId,
        scenario.turnId,
        scenario.runId,
      );
      const lastRenewalAt = Date.now() - 31_000;
      await pglite.query(
        `UPDATE agent_runs
            SET started_at = ?, heartbeat_at = ?, last_progress_at = ?
          WHERE id = ?`,
        [lastRenewalAt, lastRenewalAt, lastRenewalAt, scenario.runId],
      );
      await pglite.query(
        `UPDATE agent_execution_leases
            SET lease_expires_at = clock_timestamp() - CAST(? AS INTERVAL),
                updated_at = clock_timestamp() - CAST(? AS INTERVAL)
          WHERE thread_id = ? AND turn_id = ?`,
        [
          scenario.expiredAgo,
          scenario.renewedAgo,
          scenario.threadId,
          scenario.turnId,
        ],
      );

      await expect(reapIfStale(scenario.runId)).resolves.toBe(true);
      await expect(getRunById(scenario.runId)).resolves.toMatchObject({
        status: "errored",
        errorCode: "stale_run",
      });
    }
  });

  it("fences a lapsed lease out once it was revoked, its run ended, or a worker replaced it", async () => {
    const threadId = "thread-lapsed-lease-ended";
    const turnId = "turn-lapsed-lease-ended";
    const runId = "run-lapsed-lease-ended";
    await insertRun(runId, threadId, turnId);
    const fence = await claimTurnExecutionLease(threadId, turnId, runId);
    const expire = () =>
      pglite.query(
        `UPDATE agent_execution_leases
            SET lease_expires_at = clock_timestamp() - INTERVAL '1 second',
                updated_at = clock_timestamp() - INTERVAL '16 seconds'
          WHERE thread_id = ? AND turn_id = ?`,
        [threadId, turnId],
      );
    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp(), updated_at = clock_timestamp()
        WHERE thread_id = ? AND turn_id = ?`,
      [threadId, turnId],
    );
    await expect(renewTurnExecutionLease(fence)).rejects.toMatchObject({
      code: "stale_execution_fence",
    });

    await expire();
    await pglite.query(
      "UPDATE agent_runs SET status = 'errored' WHERE id = ?",
      [runId],
    );
    await expect(renewTurnExecutionLease(fence)).rejects.toMatchObject({
      code: "stale_execution_fence",
    });
    await expect(
      withExecutionFence(fence, () =>
        insertRunEvent(runId, 0, JSON.stringify({ type: "text", text: "x" })),
      ),
    ).rejects.toMatchObject({ cause: { code: "stale_execution_fence" } });

    await pglite.query(
      "UPDATE agent_runs SET status = 'running' WHERE id = ?",
      [runId],
    );
    const replacement = await claimTurnExecutionLease(threadId, turnId, runId);
    await expire();
    await expect(renewTurnExecutionLease(fence)).rejects.toMatchObject({
      code: "stale_execution_fence",
    });
    await expect(renewTurnExecutionLease(replacement)).resolves.toBeUndefined();
  });

  it("does not clear a run dispatch payload from a stale generation", async () => {
    const threadId = "thread-fenced-dispatch-payload";
    const turnId = "turn-fenced-dispatch-payload";
    const firstRunId = "run-fenced-dispatch-payload-first";
    const secondRunId = "run-fenced-dispatch-payload-second";
    await insertRun(firstRunId, threadId, turnId, {
      dispatchPayload: "first-payload",
    });
    const firstFence = await claimTurnExecutionLease(
      threadId,
      turnId,
      firstRunId,
    );
    await insertRun(secondRunId, threadId, turnId);
    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp() - INTERVAL '1 millisecond', updated_at = clock_timestamp()
        WHERE thread_id = ? AND turn_id = ?`,
      [threadId, turnId],
    );
    await claimTurnExecutionLease(threadId, turnId, secondRunId);

    await expect(
      withExecutionFence(firstFence, () => clearRunDispatchPayload(firstRunId)),
    ).rejects.toMatchObject({ code: "stale_execution_fence" });
    await expect(readRunDispatchPayload(firstRunId)).resolves.toBe(
      "first-payload",
    );
    const currentRunId = "run-fenced-dispatch-payload-current";
    const currentTurnId = "turn-fenced-dispatch-payload-current";
    await insertRun(currentRunId, threadId, currentTurnId, {
      dispatchPayload: "current-payload",
    });
    const currentFence = await claimTurnExecutionLease(
      threadId,
      currentTurnId,
      currentRunId,
    );
    await withExecutionFence(currentFence, () =>
      clearRunDispatchPayload(currentRunId),
    );
    await expect(readRunDispatchPayload(currentRunId)).resolves.toBeNull();
  });

  it("claims and renews without an agent_runs row, then fences stale generations", async () => {
    const threadId = "a2a-task:lease-test";
    const turnId = "lease-test";
    const firstFence = await claimTaskExecutionLease(
      threadId,
      turnId,
      "a2a:worker-a",
    );

    const owner = await pglite.query("SELECT id FROM agent_runs WHERE id = ?", [
      firstFence.runId,
    ]);
    expect(owner.rows).toHaveLength(0);
    await renewTaskExecutionLease(firstFence);
    await expect(
      claimTaskExecutionLease(threadId, turnId, "a2a:worker-b"),
    ).rejects.toMatchObject({ code: "turn_execution_lease_busy" });

    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp() - INTERVAL '1 millisecond', updated_at = clock_timestamp()
          WHERE thread_id = ? AND turn_id = ?`,
      [threadId, turnId],
    );
    const secondFence = await claimTaskExecutionLease(
      threadId,
      turnId,
      "a2a:worker-b",
    );
    expect(BigInt(secondFence.generation)).toBe(
      BigInt(firstFence.generation) + 1n,
    );

    const staleStep = {
      ...firstFence,
      stepId: "stale-step",
      operationId: "test:step",
      toolName: "test-step",
      inputJson: "{}",
      replayPolicy: "never" as const,
    };
    await expect(
      withExecutionFence(firstFence, () => beginAgentExecutionStep(staleStep)),
    ).rejects.toMatchObject({ code: "stale_execution_fence" });

    const currentStep = {
      ...secondFence,
      stepId: "current-step",
      operationId: "test:step",
      toolName: "test-step",
      inputJson: "{}",
      replayPolicy: "never" as const,
    };
    await expect(
      withExecutionFence(secondFence, () =>
        beginAgentExecutionStep(currentStep),
      ),
    ).resolves.toEqual({ status: "execute", wasDispatched: false });
  });

  it("fences worker-created successor rows against a replaced lease", async () => {
    const threadId = "thread-fenced-successor-insert";
    const turnId = "turn-fenced-successor-insert";
    const firstRunId = "run-fenced-successor-first";
    const secondRunId = "run-fenced-successor-second";
    await insertRun(firstRunId, threadId, turnId);
    const firstFence = await claimTurnExecutionLease(
      threadId,
      turnId,
      firstRunId,
    );

    await insertRun(secondRunId, threadId, turnId);
    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp() - INTERVAL '1 millisecond', updated_at = clock_timestamp()
          WHERE thread_id = ? AND turn_id = ?`,
      [threadId, turnId],
    );
    const secondFence = await claimTurnExecutionLease(
      threadId,
      turnId,
      secondRunId,
    );

    const staleSuccessorId = "run-fenced-successor-stale-child";
    await expect(
      withExecutionFence(firstFence, () =>
        insertRun(staleSuccessorId, threadId, turnId),
      ),
    ).rejects.toMatchObject({ code: "stale_execution_fence" });

    const staleSuccessor = await pglite.query(
      "SELECT id FROM agent_runs WHERE id = ?",
      [staleSuccessorId],
    );
    expect(staleSuccessor.rows).toHaveLength(0);

    await expect(
      withExecutionFence(secondFence, () =>
        insertRun("run-fenced-successor-current-child", threadId, turnId),
      ),
    ).resolves.toBeUndefined();
  });

  it("prevents a stale generation from aborting its same-run replacement", async () => {
    const threadId = "thread-fenced-run-abort";
    const turnId = "turn-fenced-run-abort";
    const runId = "run-fenced-run-abort";
    await insertRun(runId, threadId, turnId);
    const firstFence = await claimTurnExecutionLease(threadId, turnId, runId);
    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp() - INTERVAL '1 millisecond', updated_at = clock_timestamp()
          WHERE thread_id = ? AND turn_id = ?`,
      [threadId, turnId],
    );
    const secondFence = await claimTurnExecutionLease(threadId, turnId, runId);
    expect(BigInt(secondFence.generation)).toBe(
      BigInt(firstFence.generation) + 1n,
    );

    await expect(
      withExecutionFence(firstFence, () => markRunAborted(runId, "user")),
    ).rejects.toMatchObject({ code: "stale_execution_fence" });
    const stillRunning = await pglite.query(
      "SELECT status, worker_generation FROM agent_runs WHERE id = ?",
      [runId],
    );
    expect(stillRunning.rows[0]?.status).toBe("running");
    expect(Number(stillRunning.rows[0]?.worker_generation)).toBe(
      Number(secondFence.generation),
    );
    const terminalEvents = await pglite.query(
      "SELECT seq FROM agent_run_events WHERE run_id = ?",
      [runId],
    );
    expect(terminalEvents.rows).toHaveLength(0);

    await expect(
      withExecutionFence(secondFence, () => markRunAborted(runId, "user")),
    ).resolves.toBe(true);
    const aborted = await pglite.query(
      "SELECT status FROM agent_runs WHERE id = ?",
      [runId],
    );
    expect(aborted.rows[0]).toMatchObject({ status: "aborted" });
  });

  it("prevents a stale worker from aborting its replacement generation", async () => {
    const threadId = "thread-fenced-turn-abort";
    const turnId = "turn-fenced-turn-abort";
    const firstRunId = "run-fenced-turn-abort-first";
    const secondRunId = "run-fenced-turn-abort-second";
    await insertRun(firstRunId, threadId, turnId);
    const firstFence = await claimTurnExecutionLease(
      threadId,
      turnId,
      firstRunId,
    );

    await insertRun(secondRunId, threadId, turnId);
    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp() - INTERVAL '1 millisecond', updated_at = clock_timestamp()
          WHERE thread_id = ? AND turn_id = ?`,
      [threadId, turnId],
    );
    const secondFence = await claimTurnExecutionLease(
      threadId,
      turnId,
      secondRunId,
    );

    await expect(
      withExecutionFence(firstFence, () => markTurnAborted(threadId, turnId)),
    ).rejects.toMatchObject({ code: "stale_execution_fence" });
    const stillRunning = await pglite.query(
      "SELECT id, status FROM agent_runs WHERE id IN (?, ?) ORDER BY id",
      [firstRunId, secondRunId],
    );
    expect(stillRunning.rows.map((row) => row.status)).toEqual([
      "running",
      "running",
    ]);
    expect(
      (
        await pglite.query(
          "SELECT id FROM agent_runs WHERE thread_id = ? AND dispatch_mode = 'turn-abort'",
          [threadId],
        )
      ).rows,
    ).toHaveLength(0);

    await expect(
      withExecutionFence(secondFence, () => markTurnAborted(threadId, turnId)),
    ).resolves.toBe("aborted");
    const runStatuses = await pglite.query(
      "SELECT id, status FROM agent_runs WHERE id IN (?, ?) ORDER BY id",
      [firstRunId, secondRunId],
    );
    expect(runStatuses.rows.map((row) => row.status)).toEqual([
      "aborted",
      "aborted",
    ]);
  });

  it("keeps a parent task fence active inside a nested agent-run fence", async () => {
    const taskThreadId = "a2a-task:nested-fence-test";
    const taskTurnId = "nested-fence-test";
    const runId = "nested-fence-run";
    const taskFence = await claimTaskExecutionLease(
      taskThreadId,
      taskTurnId,
      "a2a:worker",
    );
    await insertRun(runId, runId, runId);
    const runFence = await claimTurnExecutionLease(runId, runId, runId);
    const step = {
      ...runFence,
      stepId: "nested-step",
      operationId: "test:nested-step",
      toolName: "nested-step",
      inputJson: "{}",
      replayPolicy: "never" as const,
    };

    await expect(
      withExecutionFence(taskFence, () =>
        withExecutionFence(runFence, () => beginAgentExecutionStep(step)),
      ),
    ).resolves.toEqual({ status: "execute", wasDispatched: false });

    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp() - INTERVAL '1 millisecond', updated_at = clock_timestamp()
          WHERE thread_id = ? AND turn_id = ?`,
      [taskThreadId, taskTurnId],
    );

    await expect(
      withExecutionFence(taskFence, () =>
        withExecutionFence(runFence, () =>
          beginAgentExecutionStep({ ...step, stepId: "after-task-loss" }),
        ),
      ),
    ).rejects.toMatchObject({ code: "stale_execution_fence" });
  });

  it("rejects a late journal receipt after the parent task fence expires", async () => {
    const taskThreadId = "a2a-task:late-receipt-fence-test";
    const taskTurnId = "late-receipt-fence-test";
    const runId = "late-receipt-fence-run";
    const stepId = "late-receipt-fence-step";
    const taskFence = await claimTaskExecutionLease(
      taskThreadId,
      taskTurnId,
      "a2a:worker",
    );
    await insertRun(runId, runId, runId);
    const runFence = await claimTurnExecutionLease(runId, runId, runId);
    const intent = {
      ...runFence,
      stepId,
      operationId: "test:late-receipt",
      toolName: "late-receipt",
      inputJson: "{}",
      replayPolicy: "never" as const,
    };

    await withExecutionFence(taskFence, () =>
      withExecutionFence(runFence, async () => {
        await beginAgentExecutionStep(intent);
        await markAgentExecutionStepDispatched(intent);
      }),
    );
    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp() - INTERVAL '1 millisecond', updated_at = clock_timestamp()
          WHERE thread_id = ? AND turn_id = ?`,
      [taskThreadId, taskTurnId],
    );

    await expect(
      withExecutionFence(taskFence, () =>
        withExecutionFence(runFence, () =>
          recordLateAgentExecutionStepOutcome(
            intent,
            JSON.stringify({ result: "must not attach" }),
          ),
        ),
      ),
    ).rejects.toMatchObject({ code: "stale_execution_fence" });

    const receipt = await pglite.query(
      `SELECT status, result_json FROM agent_execution_steps
        WHERE thread_id = ? AND turn_id = ? AND step_id = ?`,
      [runFence.threadId, runFence.turnId, stepId],
    );
    expect(receipt.rows[0]).toMatchObject({ status: "dispatched" });
    expect(
      (receipt.rows[0] as { result_json: string | null }).result_json,
    ).toBeNull();
  });

  it("resets a prepared or dispatched step before its handler starts", async () => {
    const threadId = "thread-reset-before-invocation";
    const turnId = "turn-reset-before-invocation";
    const runId = "run-reset-before-invocation";
    const stepId = "step-reset-before-invocation";
    await insertRun(runId, threadId, turnId);
    const fence = await claimTurnExecutionLease(threadId, turnId, runId);
    const intent = {
      ...fence,
      stepId,
      operationId: "test:reset-before-invocation",
      toolName: "write",
      inputJson: "{}",
      replayPolicy: "never" as const,
    };

    await withExecutionFence(fence, async () => {
      await beginAgentExecutionStep(intent);
      await resetAgentExecutionStepBeforeInvocation(intent);
      await markAgentExecutionStepDispatched(intent);
      await resetAgentExecutionStepBeforeInvocation(intent);
    });

    const step = await pglite.query(
      `SELECT status FROM agent_execution_steps
        WHERE thread_id = ? AND turn_id = ? AND step_id = ?`,
      [threadId, turnId, stepId],
    );
    expect(step.rows[0]).toMatchObject({ status: "prepared" });
  });

  it("reconciles an uninvoked dispatched step under the replacement lease", async () => {
    const threadId = "thread-reconcile-replaced-lease";
    const turnId = "turn-reconcile-replaced-lease";
    const previousRunId = "run-reconcile-replaced-lease-previous";
    const currentRunId = "run-reconcile-replaced-lease-current";
    const stepId = "step-reconcile-replaced-lease";
    await insertRun(previousRunId, threadId, turnId);
    await insertRun(currentRunId, threadId, turnId);
    const previousFence = await claimTurnExecutionLease(
      threadId,
      turnId,
      previousRunId,
    );
    const previousIntent = {
      ...previousFence,
      stepId,
      operationId: "test:reconcile-replaced-lease",
      toolName: "write",
      inputJson: "{}",
      replayPolicy: "never" as const,
    };

    await withExecutionFence(previousFence, async () => {
      await beginAgentExecutionStep(previousIntent);
      await markAgentExecutionStepDispatched(previousIntent);
    });
    await pglite
      .prepare(
        `UPDATE agent_execution_leases
         SET lease_expires_at = clock_timestamp() - INTERVAL '1 millisecond', updated_at = clock_timestamp()
         WHERE thread_id = ? AND turn_id = ?`,
      )
      .run(threadId, turnId);
    const currentFence = await claimTurnExecutionLease(
      threadId,
      turnId,
      currentRunId,
    );
    const currentIntent = {
      ...previousIntent,
      runId: currentRunId,
      generation: currentFence.generation,
    };

    await expect(
      withExecutionFence(currentFence, () =>
        beginAgentExecutionStep(currentIntent),
      ),
    ).resolves.toEqual({ status: "unknown" });
    await expect(
      withExecutionFence(currentFence, () =>
        resetAgentExecutionStepBeforeInvocation(previousIntent),
      ),
    ).rejects.toMatchObject({ code: "stale_execution_fence" });
    await withExecutionFence(previousFence, () =>
      resetAgentExecutionStepBeforeInvocation(previousIntent),
    );
    await expect(
      withExecutionFence(currentFence, () =>
        beginAgentExecutionStep(currentIntent),
      ),
    ).resolves.toEqual({ status: "execute", wasDispatched: false });

    const step = await pglite.query(
      `SELECT status, run_id, generation FROM agent_execution_steps
        WHERE thread_id = ? AND turn_id = ? AND step_id = ?`,
      [threadId, turnId, stepId],
    );
    expect(step.rows[0]).toMatchObject({
      status: "prepared",
      run_id: currentRunId,
    });
    expect(
      String((step.rows[0] as { generation: string | number }).generation),
    ).toBe(currentFence.generation);
  });

  it("commits terminal status and failure details before a successor claims", async () => {
    const threadId = "thread-terminal-state-fence";
    const turnId = "terminal-state-fence";
    const runId = "run-terminal-state-fence";
    await insertRun(runId, threadId, turnId, {
      dispatchMode: "background",
      dispatchPayload: JSON.stringify({ message: "continue" }),
    });
    const fence = await claimTurnExecutionLease(threadId, turnId, runId);

    await expect(
      withExecutionFence(fence, () =>
        updateRunTerminalStateIfRunning(runId, {
          status: "errored",
          terminalReason: "error:provider_failed",
          errorCode: "provider_failed",
          errorDetail: "upstream unavailable",
        }),
      ),
    ).resolves.toBe(true);

    const terminal = await pglite.query(
      `SELECT status, error_code, error_detail, terminal_reason, dispatch_payload
         FROM agent_runs WHERE id = ?`,
      [runId],
    );
    expect(terminal.rows[0]).toMatchObject({
      status: "errored",
      error_code: "provider_failed",
      error_detail: "upstream unavailable",
      terminal_reason: "error:provider_failed",
      dispatch_payload: null,
    });

    const successorId = `${runId}-successor`;
    await insertRun(successorId, threadId, turnId);
    const successorFence = await claimTurnExecutionLease(
      threadId,
      turnId,
      successorId,
    );
    expect(BigInt(successorFence.generation)).toBe(
      BigInt(fence.generation) + 1n,
    );

    const continuationRunId = `${runId}-continuation`;
    await insertRun(continuationRunId, threadId, `${turnId}-continuation`);
    const continuationFence = await claimTurnExecutionLease(
      threadId,
      `${turnId}-continuation`,
      continuationRunId,
    );
    await withExecutionFence(continuationFence, () =>
      updateRunTerminalStateIfRunning(continuationRunId, {
        status: "completed",
        terminalReason: "no_progress",
      }),
    );
    const continuation = await pglite.query(
      `SELECT status, terminal_reason FROM agent_runs WHERE id = ?`,
      [continuationRunId],
    );
    expect(continuation.rows[0]).toMatchObject({
      status: "truncated",
      terminal_reason: "no_progress",
    });
  });

  it("keeps safe-boundary abort behind dispatched work and fences later dispatch", async () => {
    const threadId = "thread-safe-abort-boundary";
    const turnId = "turn-safe-abort-boundary";
    const runId = "run-safe-abort-boundary";
    await insertRun(runId, threadId, turnId);
    const fence = await claimTurnExecutionLease(threadId, turnId, runId);
    const dispatchedIntent = {
      ...fence,
      stepId: "already-dispatched",
      operationId: "test:safe-abort",
      toolName: "write",
      inputJson: "{}",
      replayPolicy: "never" as const,
    };
    const pendingIntent = {
      ...fence,
      stepId: "not-yet-dispatched",
      operationId: "test:safe-abort-next",
      toolName: "write",
      inputJson: "{}",
      replayPolicy: "never" as const,
    };

    await withExecutionFence(fence, async () => {
      await expect(beginAgentExecutionStep(dispatchedIntent)).resolves.toEqual({
        status: "execute",
        wasDispatched: false,
      });
      await markAgentExecutionStepDispatched(dispatchedIntent);
      await expect(beginAgentExecutionStep(pendingIntent)).resolves.toEqual({
        status: "execute",
        wasDispatched: false,
      });
    });

    await expect(markRunAbortedAtSafeBoundary(runId, "user")).resolves.toBe(
      false,
    );
    const running = await pglite.query(
      "SELECT status, in_flight_since FROM agent_runs WHERE id = ?",
      [runId],
    );
    expect(running.rows[0]).toMatchObject({
      status: "running",
      in_flight_since: null,
    });

    await withExecutionFence(fence, () =>
      completeAgentExecutionStep(
        dispatchedIntent,
        JSON.stringify({ result: "done" }),
      ),
    );
    await expect(markRunAbortedAtSafeBoundary(runId, "user")).resolves.toBe(
      true,
    );
    const aborted = await pglite.query(
      "SELECT status, in_flight_since FROM agent_runs WHERE id = ?",
      [runId],
    );
    expect(aborted.rows[0]).toMatchObject({
      status: "aborted",
      in_flight_since: null,
    });
    await expect(
      withExecutionFence(fence, () =>
        markAgentExecutionStepDispatched(pendingIntent),
      ),
    ).rejects.toMatchObject({ code: "stale_execution_fence" });
  });

  it("does not repair an already-aborted run while its in-flight marker is set", async () => {
    const threadId = "thread-safe-abort-in-flight-marker";
    const turnId = "turn-safe-abort-in-flight-marker";
    const runId = "run-safe-abort-in-flight-marker";
    await insertRun(runId, threadId, turnId);
    const markerSince = Date.now();
    await pglite.query(
      `UPDATE agent_runs
          SET status = 'aborted', abort_reason = 'user', completed_at = ?,
              terminal_reason = 'aborted:user', in_flight_since = ?
          WHERE id = ?`,
      [markerSince, markerSince, runId],
    );

    await expect(markRunAbortedAtSafeBoundary(runId, "user")).resolves.toBe(
      false,
    );
    const eventsWhileInFlight = await pglite.query(
      `SELECT seq FROM agent_run_events WHERE run_id = ?`,
      [runId],
    );
    expect(eventsWhileInFlight.rows).toHaveLength(0);

    await pglite.query(
      `UPDATE agent_runs SET in_flight_since = NULL WHERE id = ?`,
      [runId],
    );
    await expect(markRunAbortedAtSafeBoundary(runId, "user")).resolves.toBe(
      true,
    );
    const repairedEvents = await pglite.query(
      `SELECT seq, event_data FROM agent_run_events WHERE run_id = ?`,
      [runId],
    );
    expect(repairedEvents.rows).toHaveLength(1);
    expect(
      JSON.parse(String(repairedEvents.rows[0]?.event_data)),
    ).toMatchObject({ type: "done" });
  });

  it("does not let a late process failure overwrite the reaper's terminal result", async () => {
    const threadId = "thread-reaper-before-process-failure";
    const turnId = "reaper-before-process-failure";
    const runId = "run-reaper-before-process-failure";
    await insertRun(runId, threadId, turnId, { dispatchMode: "background" });
    expect(await claimBackgroundRun(runId)).toBe(true);
    const fence = await claimTurnExecutionLease(threadId, turnId, runId);
    const oldTimestamp = Date.now() - 60_000;
    await pglite.query(
      `UPDATE agent_runs
          SET started_at = ?, heartbeat_at = ?, last_progress_at = ?
          WHERE id = ?`,
      [oldTimestamp, oldTimestamp, oldTimestamp, runId],
    );
    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp() - INTERVAL '1 millisecond', updated_at = clock_timestamp()
          WHERE thread_id = ? AND turn_id = ? AND generation = CAST(? AS BIGINT)`,
      [threadId, turnId, fence.generation],
    );

    const claimObservedByOldProcess = await readBackgroundRunClaim(runId);
    expect(claimObservedByOldProcess).toMatchObject({
      status: "running",
      dispatchMode: "background-processing",
    });
    expect(await reapIfStale(runId, 0)).toBe(true);

    await expect(
      finalizeClaimedBackgroundRunFailure(runId, {
        errorCode: "background_worker_failed",
        errorDetail: "late process failure",
        event: {
          type: "error",
          errorCode: "background_worker_failed",
          error: "late process failure",
        },
      }),
    ).resolves.toBe(false);

    const run = await pglite.query(
      `SELECT status, error_code, terminal_reason FROM agent_runs WHERE id = ?`,
      [runId],
    );
    expect(run.rows[0]).toMatchObject({
      status: "errored",
      error_code: "stale_run",
      terminal_reason: "error:stale_run",
    });
    await expect(getLastTerminalRunEvent(runId)).resolves.toMatchObject({
      event: { type: "error", errorCode: "stale_run" },
    });
  });

  it("rolls back an unclaimed background reap when its terminal event cannot persist", async () => {
    const threadId = "thread-unclaimed-reap-event-failure";
    const turnId = "turn-unclaimed-reap-event-failure";
    const runId = "run-unclaimed-reap-event-failure";
    await insertRun(runId, threadId, turnId, { dispatchMode: "background" });
    const staleAt = Date.now() - UNCLAIMED_BACKGROUND_RUN_GRACE_MS - 1;
    await pglite.query(
      `UPDATE agent_runs
          SET started_at = ?, heartbeat_at = ?, last_progress_at = ?
          WHERE id = ?`,
      [staleAt, staleAt, staleAt, runId],
    );

    failNextTerminalEventInsert = true;
    await expect(reapUnclaimedBackgroundRun(runId)).rejects.toThrow(
      "injected terminal event insert failure",
    );

    const runAfterFailure = await pglite.query<{ status: string }>(
      "SELECT status FROM agent_runs WHERE id = ?",
      [runId],
    );
    expect(runAfterFailure.rows[0]?.status).toBe("running");
    const eventsAfterFailure = await pglite.query(
      "SELECT seq FROM agent_run_events WHERE run_id = ?",
      [runId],
    );
    expect(eventsAfterFailure.rows).toHaveLength(0);

    await expect(reapUnclaimedBackgroundRun(runId)).resolves.toBe(true);
    const completed = await pglite.query<{ status: string }>(
      "SELECT status FROM agent_runs WHERE id = ?",
      [runId],
    );
    expect(completed.rows[0]?.status).toBe("errored");
    const terminalEvent = await pglite.query<{ event_data: string }>(
      "SELECT event_data FROM agent_run_events WHERE run_id = ?",
      [runId],
    );
    expect(terminalEvent.rows).toHaveLength(1);
    expect(JSON.parse(terminalEvent.rows[0]!.event_data)).toMatchObject({
      type: "error",
      errorCode: "background_worker_never_started",
    });
  });

  it("does not let a stale worker clear a newer tool ledger receipt", async () => {
    const threadId = "a2a-task:ledger-clear-fence";
    const turnId = "ledger-clear-fence";
    const staleFence = await claimTaskExecutionLease(
      threadId,
      turnId,
      "a2a:ledger-worker-a",
    );

    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp() - INTERVAL '1 millisecond', updated_at = clock_timestamp()
          WHERE thread_id = ? AND turn_id = ?`,
      [threadId, turnId],
    );
    const currentFence = await claimTaskExecutionLease(
      threadId,
      turnId,
      "a2a:ledger-worker-b",
    );
    await withExecutionFence(currentFence, () =>
      writeLedgerEntry(threadId, "tool:step", "durable result"),
    );

    await withExecutionFence(staleFence, () => clearLedgerForThread(threadId));

    const retained = await pglite.query(
      `SELECT result_summary FROM agent_tool_ledger WHERE thread_id = ?`,
      [threadId],
    );
    expect(retained.rows).toEqual([{ result_summary: "durable result" }]);

    await withExecutionFence(currentFence, () =>
      clearLedgerForThread(threadId),
    );
    const cleared = await pglite.query(
      `SELECT result_summary FROM agent_tool_ledger WHERE thread_id = ?`,
      [threadId],
    );
    expect(cleared.rows).toHaveLength(0);
  });
});

describe("run event batches", () => {
  it("classifies a stale start marker as terminal only after the run ends", async () => {
    const threadId = "thread-required-event-stale-fence";
    const turnId = "turn-required-event-stale-fence";
    const runId = "run-required-event-stale-fence";
    await insertRun(runId, threadId, turnId);
    const staleFence = await claimTurnExecutionLease(threadId, turnId, runId);
    await pglite.query(
      `UPDATE agent_execution_leases
          SET lease_expires_at = clock_timestamp() - INTERVAL '1 millisecond', updated_at = clock_timestamp()
          WHERE thread_id = ? AND turn_id = ?`,
      [threadId, turnId],
    );
    await claimTaskExecutionLease(threadId, turnId, "a2a:replacement-worker");

    await expect(
      withExecutionFence(staleFence, () =>
        insertRunEvent(runId, 0, '{"type":"tool_start"}', {
          requireInserted: true,
        }),
      ),
    ).rejects.toMatchObject({ code: "stale_execution_fence" });

    await pglite.query(
      "UPDATE agent_runs SET status = 'completed' WHERE id = ?",
      [runId],
    );
    await expect(
      withExecutionFence(staleFence, () =>
        insertRunEvent(runId, 0, '{"type":"tool_start"}', {
          requireInserted: true,
        }),
      ),
    ).rejects.toMatchObject({
      name: "AgentRunEventNotPersistedError",
      terminalRun: true,
      cause: { code: "stale_execution_fence" },
    });

    const events = await pglite.query(
      "SELECT event_data FROM agent_run_events WHERE run_id = ?",
      [runId],
    );
    expect(events.rows).toHaveLength(0);
  });

  it("marks a required event insert miss terminal only after the run ends", async () => {
    const runId = "required-run-event-persistence";
    const eventData = '{"type":"text","text":"event"}';
    await insertRun(runId, runId, runId);

    await insertRunEvent(runId, 0, eventData, {
      requireInserted: true,
      eventAt: 1_000,
    });
    await expect(
      insertRunEvent(runId, 0, eventData, {
        requireInserted: true,
        eventAt: 1_000,
      }),
    ).resolves.toBeUndefined();
    await expect(
      insertRunEvent(runId, 0, '{"type":"text","text":"different"}', {
        requireInserted: true,
        eventAt: 1_000,
      }),
    ).rejects.toMatchObject({
      name: "AgentRunEventNotPersistedError",
      terminalRun: false,
    });

    await pglite.query(
      "UPDATE agent_runs SET status = 'completed' WHERE id = ?",
      [runId],
    );
    await expect(
      insertRunEvent(runId, 0, eventData, {
        requireInserted: true,
        eventAt: 1_000,
      }),
    ).rejects.toMatchObject({
      name: "AgentRunEventNotPersistedError",
      terminalRun: true,
    });
    await expect(
      insertRunEvent(runId, 1, eventData, { requireInserted: true }),
    ).rejects.toMatchObject({
      name: "AgentRunEventNotPersistedError",
      terminalRun: true,
    });
  });

  it("requires every batch row to be durably present and match on retry", async () => {
    const runId = "run-event-batch-persistence";
    await insertRun(runId, runId, runId);
    const events = [
      {
        seq: 0,
        eventAt: 1_000,
        eventData: '{"type":"text","text":"first"}',
      },
      {
        seq: 1,
        eventAt: 1_001,
        eventData: '{"type":"text","text":"second"}',
      },
    ];

    await insertRunEvents(runId, events);
    await insertRunEvents(runId, events);
    await expect(
      insertRunEvents(runId, [
        { ...events[0]!, eventData: '{"type":"text","text":"changed"}' },
        {
          seq: 2,
          eventAt: 1_002,
          eventData: '{"type":"text","text":"partial insert"}',
        },
      ]),
    ).rejects.toBeInstanceOf(AgentRunEventNotPersistedError);

    await pglite.query(
      "UPDATE agent_runs SET status = 'completed' WHERE id = ?",
      [runId],
    );
    await expect(
      insertRunEvents(runId, [
        {
          seq: 2,
          eventAt: 1_002,
          eventData: '{"type":"text","text":"late"}',
        },
      ]),
    ).rejects.toMatchObject({
      name: "AgentRunEventNotPersistedError",
      terminalRun: true,
    });

    const rows = await pglite.query(
      "SELECT seq, event_at, event_data FROM agent_run_events WHERE run_id = ? ORDER BY seq",
      [runId],
    );
    expect(rows.rows).toEqual([
      { seq: 0, event_at: 1_000, event_data: events[0]!.eventData },
      { seq: 1, event_at: 1_001, event_data: events[1]!.eventData },
    ]);
  });
});

it("rejects an unbound private legacy step intent", async () => {
  const threadId = "thread-private-legacy-intent";
  const turnId = "turn-private-legacy-intent";
  const runId = "run-private-legacy-intent";
  await insertRun(runId, threadId, turnId);
  const fence = await claimTurnExecutionLease(threadId, turnId, runId);
  const intent = {
    ...fence,
    stepId: "private-step",
    operationId: "private-step",
    toolName: "private-action",
    inputJson: JSON.stringify({ omitFromPersistedHistory: true }),
    replayPolicy: "never" as const,
  };
  await expect(
    withExecutionFence(fence, () => beginAgentExecutionStep(intent)),
  ).rejects.toThrow(/private.*identity/i);
});

it("binds a private step to opaque scoped argument identity", async () => {
  const threadId = "thread-private-bound-intent";
  const turnId = "turn-private-bound-intent";
  const runId = "run-private-bound-intent";
  const sentinel = "private-argument-sentinel";
  const argumentsHash = createHash("sha256").update(sentinel).digest("hex");
  await insertRun(runId, threadId, turnId);
  const fence = await claimTurnExecutionLease(threadId, turnId, runId);
  const inputJson = privateExecutionStepInputJson({
    threadId,
    turnId,
    toolName: "private-action",
    argumentsHash,
  });
  const intent = {
    ...fence,
    stepId: "private-step",
    operationId: "private-step",
    toolName: "private-action",
    inputJson,
    replayPolicy: "never" as const,
  };
  await withExecutionFence(fence, async () => {
    expect(await beginAgentExecutionStep(intent)).toMatchObject({
      status: "execute",
    });
    expect(await beginAgentExecutionStep(intent)).toMatchObject({
      status: "execute",
    });
    const different = privateExecutionStepInputJson({
      threadId,
      turnId,
      toolName: "private-action",
      argumentsHash: createHash("sha256").update("different").digest("hex"),
    });
    await expect(
      beginAgentExecutionStep({ ...intent, inputJson: different }),
    ).rejects.toThrow("was retried with a different intent");
  });
  const { rows } = await pglite.query<{ input_json: string }>(
    "SELECT input_json FROM agent_execution_steps WHERE thread_id = $1 AND step_id = $2",
    [threadId, intent.stepId],
  );
  expect(rows).toHaveLength(1);
  expect(rows[0]?.input_json).toBe(inputJson);
  expect(inputJson).not.toContain(sentinel);
  expect(inputJson).not.toContain(argumentsHash);
  expect(JSON.parse(inputJson)).toEqual({
    omitFromPersistedHistory: true,
    identity: expect.stringMatching(/^hmac-v1:[a-f0-9]{64}$/),
  });
});

it("refuses an existing unbound private row and a changed keyed identity", async () => {
  const threadId = "thread-private-old-intent";
  const turnId = "turn-private-old-intent";
  const runId = "run-private-old-intent";
  await insertRun(runId, threadId, turnId);
  const fence = await claimTurnExecutionLease(threadId, turnId, runId);
  const intent = {
    ...fence,
    stepId: "legacy-private-step",
    operationId: "legacy-private-step",
    toolName: "private-action",
    inputJson: privateExecutionStepInputJson({
      threadId,
      turnId,
      toolName: "private-action",
      argumentsHash: "synthetic-argument-hash",
    }),
    replayPolicy: "never" as const,
  };
  await pglite.query(
    `INSERT INTO agent_execution_steps
      (thread_id, turn_id, step_id, operation_id, tool_name, input_json,
       replay_policy, status, run_id, generation)
      VALUES ($1, $2, $3, $4, $5, $6, 'never', 'prepared', $7, CAST($8 AS BIGINT))`,
    [
      threadId,
      turnId,
      intent.stepId,
      intent.operationId,
      intent.toolName,
      JSON.stringify({ omitFromPersistedHistory: true }),
      runId,
      fence.generation,
    ],
  );
  await expect(
    withExecutionFence(fence, () => beginAgentExecutionStep(intent)),
  ).rejects.toThrow(/private.*identity/i);
  await pglite.query(
    "UPDATE agent_execution_steps SET input_json = $1 WHERE thread_id = $2 AND step_id = $3",
    [
      JSON.stringify({
        omitFromPersistedHistory: true,
        identity: `hmac-v1:${"f".repeat(64)}`,
      }),
      threadId,
      intent.stepId,
    ],
  );
  await expect(
    withExecutionFence(fence, () => beginAgentExecutionStep(intent)),
  ).rejects.toThrow("was retried with a different intent");
});
