import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";

const pglite = await createTestPglite({ reuseEmptyBootstrap: true });
const { CHAT_THREAD_SCHEMA_MIGRATIONS } =
  await import("../chat-threads/schema-migrations.js");
for (const migration of CHAT_THREAD_SCHEMA_MIGRATIONS) {
  await pglite.exec(migration.sql);
}

afterAll(async () => {
  await pglite.close();
});

const client = {
  transaction: pglite.transaction,
  execute: vi.fn(async (input: string | { sql: string; args?: unknown[] }) => {
    if (typeof input === "string") {
      await pglite.exec(input);
      return { rows: [] as unknown[], rowsAffected: 0 };
    }
    const stmt = await pglite.prepare(input.sql);
    const args = (input.args ?? []) as unknown[];
    if (/^\s*select/i.test(input.sql)) {
      return { rows: await stmt.all(...args), rowsAffected: 0 };
    }
    if (/\bRETURNING\b/i.test(input.sql)) {
      const rows = await stmt.all(...args);
      return { rows, rowsAffected: rows.length };
    }
    const info = await stmt.run(...args);
    return { rows: [] as unknown[], rowsAffected: info.changes };
  }),
};

vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => client,
  getScopedDbExec: () => undefined,
  getScopedTransactionDbExec: () => undefined,
  isProductionServerlessFunctionRuntime: () => false,
  retryOnDdlRace: (fn: () => any) => fn(),
}));

const threads = new Map<string, string>();
let threadDataBeforeFoldWrite: string | null = null;
let beforeFoldUpdate: (() => Promise<void>) | undefined;
// What the watched thread held when the reaper started the run that replaces
// a reaped one. Reading the watched thread waits briefly for that start, so a
// replacement started before the reaped run is saved is seen every time.
let watchedThread = "";
let replacementStarted: (() => void) | undefined;
const threadAtDispatch: Array<string | undefined> = [];
vi.mock("../chat-threads/store.js", () => ({
  withThreadDataLock: (_id: string, fn: () => Promise<unknown>) => fn(),
  getThread: async (id: string) => {
    if (id === watchedThread) {
      await new Promise<void>((resolve) => {
        replacementStarted = resolve;
        setTimeout(resolve, 200);
      });
    }
    return threads.has(id)
      ? { id, threadData: threads.get(id), title: "", preview: "" }
      : null;
  },
  updateThreadData: async (
    id: string,
    threadData: string,
    _title: string,
    _preview: string,
    _messageCount: number,
    options?: {
      beforeUpdate?: (tx: {
        execute: (
          input: string | { sql: string; args?: unknown[] },
        ) => Promise<{
          rows: unknown[];
          rowsAffected: number;
        }>;
      }) => Promise<boolean>;
    },
  ) => {
    if (options?.beforeUpdate) {
      const beforeUpdate = beforeFoldUpdate;
      beforeFoldUpdate = undefined;
      await beforeUpdate?.();
      const allowed = await options.beforeUpdate({
        execute: async (input) => {
          if (typeof input === "string") {
            return { rows: [], rowsAffected: 0 };
          }
          if (input.sql.includes("pg_advisory_xact_lock")) {
            return { rows: [], rowsAffected: 0 };
          }
          if (!input.sql.includes("FROM chat_threads")) {
            return {
              rows: await (
                await pglite.prepare(input.sql)
              ).all(...(input.args ?? [])),
              rowsAffected: 0,
            };
          }
          if (threadDataBeforeFoldWrite !== null) {
            threads.set(id, threadDataBeforeFoldWrite);
            threadDataBeforeFoldWrite = null;
          }
          return {
            rows: [{ thread_data: threads.get(id) }],
            rowsAffected: 0,
          };
        },
      });
      if (!allowed) return false;
    }
    threads.set(id, threadData);
    return true;
  },
}));

vi.mock("../server/self-dispatch.js", () => ({
  fireInternalDispatch: vi.fn(async () => {
    threadAtDispatch.push(threads.get(watchedThread));
    replacementStarted?.();
  }),
}));

// Loaded up front, as in a warm server, so starting a replacement is not
// slowed by a first import.
await import("./durable-background.js");

const {
  beginAgentExecutionStep,
  claimBackgroundRun,
  claimTurnExecutionLease,
  completeAgentExecutionStep,
  getRunById,
  insertRun,
  insertRunEvent,
  listRunsForThread,
  markAgentExecutionStepDispatched,
  reapAllStaleRuns,
  reapIfStale,
  retryRunThreadProjection,
  updateRunStatusIfRunning,
} = await import("./run-store.js");
const { withExecutionFence } = await import("./execution-fence.js");
const {
  buildAssistantMessage,
  buildUserMessage,
  foldAssistantTurn,
  foldUnstartedTurnFailure,
} = await import("./thread-data-builder.js");

const SEND = { to: "ana@example.com", subject: "Invoice" };
let seq = 0;

function userTurn(text: string) {
  return {
    message: {
      id: `user-${seq}`,
      role: "user",
      content: [{ type: "text", text }],
    },
  };
}

/** A run whose worker died after sending the email, before it could save. */
async function crashAfterSending(
  thread: string,
  turn: string,
  run: string,
  options: Parameters<typeof insertRun>[3] = { dispatchMode: "foreground" },
): Promise<void> {
  await insertRun(run, thread, turn, options);
  await insertRunEvent(
    run,
    1,
    JSON.stringify({
      type: "tool_start",
      tool: "send-email",
      id: "c1",
      input: SEND,
    }),
  );
  await insertRunEvent(
    run,
    2,
    JSON.stringify({
      type: "tool_done",
      tool: "send-email",
      id: "c1",
      input: SEND,
      result: "sent",
      completedSideEffect: true,
    }),
  );
}

async function queueLaterPrompt(thread: string, messageId: string) {
  await pglite
    .prepare(
      `INSERT INTO agent_chat_submission_inbox
       (thread_id, message_id, state, actor_email, payload_hash, payload_json, created_at, updated_at)
       VALUES (?, ?, 'queued', ?, ?, ?, ?, ?)`,
    )
    .run(
      thread,
      messageId,
      "test@example.com",
      "hash",
      JSON.stringify({ id: messageId, text: "Never mind" }),
      Date.now(),
      Date.now(),
    );
}

function savedMessages(thread: string): any[] {
  return JSON.parse(threads.get(thread)!).messages.map(
    (entry: any) => entry.message ?? entry,
  );
}

describe("a run the server reaps after its worker died", () => {
  beforeEach(() => {
    seq += 1;
    threadDataBeforeFoldWrite = null;
    beforeFoldUpdate = undefined;
  });

  it("saves the steps it finished into the thread, with its error", async () => {
    const thread = `thread-reaped-${seq}`;
    const turn = `turn-reaped-${seq}`;
    const run = `run-reaped-${seq}`;
    threads.set(thread, JSON.stringify({ messages: [userTurn("Bill Ana")] }));
    await crashAfterSending(thread, turn, run);

    expect(await reapIfStale(run, -1)).toBe(true);

    const [, reply] = savedMessages(thread);
    expect(reply.role).toBe("assistant");
    expect(reply.content).toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        toolName: "send-email",
        args: SEND,
        result: "sent",
      }),
    );
    expect(reply.metadata.custom).toMatchObject({
      turnId: turn,
      runError: { errorCode: "stale_run", recoverable: true, runId: run },
    });
  });

  it("saves a message sent into the run between the replies around it", async () => {
    const thread = `thread-reaped-${seq}`;
    const turn = `turn-reaped-${seq}`;
    const run = `run-reaped-${seq}`;
    threads.set(thread, JSON.stringify({ messages: [userTurn("Bill Ana")] }));
    await crashAfterSending(thread, turn, run);
    await insertRunEvent(
      run,
      3,
      JSON.stringify({
        type: "user_message",
        message: {
          id: "queued-cc",
          text: "Copy Ben too",
          createdAt: "2026-10-24T10:00:05.000Z",
        },
        continuationMessageId: `server-${run}:after:queued-cc`,
      }),
    );
    await insertRunEvent(
      run,
      4,
      JSON.stringify({ type: "text", text: "Adding Ben." }),
    );

    expect(await reapIfStale(run, -1)).toBe(true);

    const [, sent, steered, after] = savedMessages(thread);
    expect(sent).toMatchObject({ role: "assistant", id: `server-${run}` });
    expect(steered).toMatchObject({
      role: "user",
      id: "queued-cc",
      content: [{ type: "text", text: "Copy Ben too" }],
    });
    expect(after).toMatchObject({
      role: "assistant",
      id: `server-${run}:after:queued-cc`,
      content: [
        expect.objectContaining({
          type: "text",
          text: expect.stringContaining("Adding Ben."),
        }),
      ],
      // The run's failure belongs to the reply it stopped in.
      metadata: { custom: { runError: { errorCode: "stale_run" } } },
    });
    expect(sent.metadata.custom).not.toHaveProperty("runError");
  });

  it("keeps legacy flat messages when projecting a reaped run", async () => {
    const thread = `thread-reaped-flat-${seq}`;
    const turn = `turn-reaped-flat-${seq}`;
    const run = `run-reaped-flat-${seq}`;
    threads.set(
      thread,
      JSON.stringify({
        messages: [
          {
            id: `user-flat-${seq}`,
            role: "user",
            content: [{ type: "text", text: "Bill Ana" }],
          },
        ],
      }),
    );
    await crashAfterSending(thread, turn, run);

    expect(await reapIfStale(run, -1)).toBe(true);

    expect(savedMessages(thread).map((message) => message.id)).toContain(
      `user-flat-${seq}`,
    );
  });

  it("quarantines unreadable projections until repaired data is retried", async () => {
    const thread = `thread-reaped-repair-${seq}`;
    const turn = `turn-reaped-repair-${seq}`;
    const run = `run-reaped-repair-${seq}`;
    const corruptThreadData = JSON.stringify({
      messages: [
        { message: { role: "assistant", content: "lost" } },
        userTurn("Bill Ana"),
      ],
    });
    threads.set(thread, corruptThreadData);
    await crashAfterSending(thread, turn, run);

    expect(await reapIfStale(run, -1)).toBe(true);
    expect(threads.get(thread)).toBe(corruptThreadData);
    expect(
      await pglite
        .prepare(
          "SELECT thread_projection_pending, thread_projection_error_code FROM agent_runs WHERE id = ?",
        )
        .get(run),
    ).toEqual({
      thread_projection_pending: true,
      thread_projection_error_code: "tool_call_journal_unreadable",
    });
    await expect(getRunById(run)).resolves.toMatchObject({
      threadProjectionErrorCode: "tool_call_journal_unreadable",
    });
    await expect(listRunsForThread(thread, { runIds: [run] })).resolves.toEqual(
      [
        expect.objectContaining({
          id: run,
          threadProjectionErrorCode: "tool_call_journal_unreadable",
        }),
      ],
    );

    const successor = `run-reaped-repair-successor-${seq}`;
    await insertRun(successor, thread, turn, {
      dispatchMode: "background",
      dispatchPayload: JSON.stringify({ message: "Continue the turn" }),
    });
    expect(await claimBackgroundRun(successor)).toBe(false);
    await expect(reapAllStaleRuns()).resolves.toMatchObject({
      failed: 0,
      stuck: 1,
      reaped: 0,
    });
    await expect(reapAllStaleRuns()).resolves.toMatchObject({
      failed: 0,
      stuck: 1,
      reaped: 0,
    });

    threads.set(thread, JSON.stringify({ messages: [userTurn("Bill Ana")] }));
    await expect(retryRunThreadProjection(run)).resolves.toEqual({
      state: "projected",
    });

    expect(
      await pglite
        .prepare(
          "SELECT thread_projection_pending FROM agent_runs WHERE id = ?",
        )
        .get(run),
    ).toEqual({ thread_projection_pending: false });
    await expect(getRunById(run)).resolves.toMatchObject({
      threadProjectionErrorCode: null,
    });
    expect(await claimBackgroundRun(successor)).toBe(true);
    expect(
      savedMessages(thread).some((message) => message.role === "assistant"),
    ).toBe(true);
  });

  it("projects a completed journal receipt when tool_done was not persisted", async () => {
    const thread = `thread-reaped-${seq}`;
    const turn = `turn-reaped-${seq}`;
    const run = `run-reaped-${seq}`;
    const stepId = `receipt-step-${seq}`;
    const argumentsHash = "a".repeat(64);
    const input = { to: "ana@example.com", subject: "Invoice" };
    threads.set(thread, JSON.stringify({ messages: [userTurn("Bill Ana")] }));
    await insertRun(run, thread, turn);
    const fence = await claimTurnExecutionLease(thread, turn, run);
    await insertRunEvent(
      run,
      1,
      JSON.stringify({
        type: "tool_start",
        tool: "send-email",
        id: stepId,
        input,
      }),
    );
    const intent = {
      ...fence,
      stepId,
      operationId: stepId,
      toolName: "send-email",
      inputJson: JSON.stringify({ argumentsHash, input }),
      replayPolicy: "never" as const,
    };
    await withExecutionFence(fence, async () => {
      await beginAgentExecutionStep(intent);
      await markAgentExecutionStepDispatched(intent);
      await completeAgentExecutionStep(
        intent,
        JSON.stringify({
          result: "sent from durable receipt",
          isError: false,
          completedSideEffect: true,
        }),
      );
    });
    await pglite
      .prepare(
        `UPDATE agent_execution_leases
            SET lease_expires_at = clock_timestamp() - INTERVAL '1 second', updated_at = clock_timestamp()
          WHERE thread_id = ? AND turn_id = ?`,
      )
      .run(thread, turn);

    expect(await reapIfStale(run, -1)).toBe(true);

    expect(savedMessages(thread).at(-1)?.content).toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        toolName: "send-email",
        result: "sent from durable receipt",
      }),
    );
  });

  it("is saved before the run that replaces it starts", async () => {
    const thread = `thread-reaped-${seq}`;
    const turn = `turn-reaped-${seq}`;
    const run = `run-reaped-${seq}`;
    watchedThread = thread;
    threads.set(thread, JSON.stringify({ messages: [userTurn("Bill Ana")] }));
    await crashAfterSending(thread, turn, run, {
      dispatchMode: "background",
      dispatchPayload: JSON.stringify({
        message: "Bill Ana",
        threadId: thread,
      }),
    });

    expect(await reapIfStale(run, -1)).toBe(true);

    await vi.waitFor(() => expect(threadAtDispatch).toHaveLength(1));
    expect(threadAtDispatch[0]).toContain('"toolName":"send-email"');
  });

  it("clears a projection superseded by a refused turn with no run row", async () => {
    const thread = `thread-reaped-${seq}`;
    const turn = `turn-reaped-${seq}`;
    const run = `run-reaped-${seq}`;
    const laterTurn = `${turn}-later`;
    const refused = foldUnstartedTurnFailure(
      {
        messages: [
          userTurn("Bill Ana"),
          {
            message: buildUserMessage({
              text: "Never mind",
              runId: laterTurn,
              turnId: laterTurn,
              refusedRetry: {},
            }),
            parentId: null,
          },
        ],
      },
      {
        runId: laterTurn,
        threadId: thread,
        turnId: laterTurn,
        code: "missing_credentials",
        message: "Connect an AI provider before chatting.",
      },
    );
    const later = JSON.stringify(refused);
    threads.set(thread, later);
    await crashAfterSending(thread, turn, run);

    expect(await reapIfStale(run, -1)).toBe(true);

    expect(threads.get(thread)).toBe(later);
    const [laterRun] = await pglite
      .prepare("SELECT id FROM agent_runs WHERE id = ?")
      .all(laterTurn);
    expect(laterRun).toBeUndefined();
    const [projection] = await pglite
      .prepare("SELECT thread_projection_pending FROM agent_runs WHERE id = ?")
      .all(run);
    expect(projection).toEqual({ thread_projection_pending: false });
  });

  it("rechecks prompt ownership inside the thread-data write", async () => {
    const thread = `thread-reaped-${seq}`;
    const turn = `turn-reaped-${seq}`;
    const run = `run-reaped-${seq}`;
    threads.set(thread, JSON.stringify({ messages: [userTurn("Bill Ana")] }));
    await crashAfterSending(thread, turn, run);
    const nextPrompt = userTurn("Never mind");
    (nextPrompt.message as any).metadata = {
      custom: { submittedTurnId: `${turn}-later` },
    };
    const later = JSON.stringify({
      messages: [userTurn("Bill Ana"), nextPrompt],
    });
    threadDataBeforeFoldWrite = later;

    expect(await reapIfStale(run, -1)).toBe(true);

    expect(threads.get(thread)).toBe(later);
  });

  it("clears a projection whose prompt never reached the thread", async () => {
    const thread = `thread-reaped-${seq}`;
    const turn = `turn-reaped-${seq}`;
    const run = `run-reaped-${seq}`;
    const earlierReply = {
      message: {
        id: `reply-${seq}`,
        role: "assistant",
        content: [{ type: "text", text: "Done" }],
        metadata: { custom: { turnId: `${turn}-earlier` } },
      },
    };
    const saved = JSON.stringify({
      messages: [userTurn("Bill Ana"), earlierReply],
    });
    threads.set(thread, saved);
    await crashAfterSending(thread, turn, run);

    expect(await reapIfStale(run, -1)).toBe(true);

    expect(threads.get(thread)).toBe(saved);
    const [row] = await pglite
      .prepare(
        `SELECT thread_projection_pending
         FROM agent_runs WHERE id = ?`,
      )
      .all(run);
    expect(row).toEqual({ thread_projection_pending: false });
  });

  it.each(["{}", JSON.stringify({ messages: [] })])(
    "clears a projection whose thread never received any message (%s)",
    async (saved) => {
      const thread = `thread-reaped-${seq}`;
      const turn = `turn-reaped-${seq}`;
      const run = `run-reaped-${seq}`;
      threads.set(thread, saved);
      await insertRun(run, thread, turn, { dispatchMode: "foreground" });
      await insertRunEvent(
        run,
        1,
        JSON.stringify({
          type: "tool_start",
          tool: "send-email",
          id: "c1",
          input: SEND,
        }),
      );
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

      expect(await reapIfStale(run, -1)).toBe(true);

      expect(threads.get(thread)).toBe(saved);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(`dropping stopped run ${run}`),
      );
      warn.mockRestore();
      const [row] = await pglite
        .prepare(
          `SELECT thread_projection_pending
         FROM agent_runs WHERE id = ?`,
        )
        .all(run);
      expect(row).toEqual({ thread_projection_pending: false });
    },
  );

  it("keeps the projection pending when the tail reply has no turn id", async () => {
    const thread = `thread-reaped-${seq}`;
    const turn = `turn-reaped-${seq}`;
    const run = `run-reaped-${seq}`;
    const legacyReply = {
      message: {
        id: `reply-${seq}`,
        role: "assistant",
        content: [{ type: "text", text: "Done" }],
      },
    };
    threads.set(
      thread,
      JSON.stringify({ messages: [userTurn("Bill Ana"), legacyReply] }),
    );
    await crashAfterSending(thread, turn, run);

    expect(await reapIfStale(run, -1)).toBe(true);

    const [row] = await pglite
      .prepare(
        `SELECT thread_projection_pending
         FROM agent_runs WHERE id = ?`,
      )
      .all(run);
    expect(row).toEqual({ thread_projection_pending: true });
  });

  it.each([
    { tail: "orphaned", pending: false },
    { tail: "queued", pending: true },
    { tail: "running", pending: true },
  ])(
    "keeps the projection pending only if the later prompt can start ($tail)",
    async ({ tail, pending }) => {
      const thread = `thread-reaped-${seq}`;
      const turn = `turn-reaped-${seq}`;
      const run = `run-reaped-${seq}`;
      threads.set(thread, JSON.stringify({ messages: [userTurn("Bill Ana")] }));
      await crashAfterSending(thread, turn, run);
      await claimTurnExecutionLease(thread, turn, run);
      await pglite
        .prepare(
          `UPDATE agent_execution_leases
            SET lease_expires_at = clock_timestamp() - INTERVAL '1 second', updated_at = clock_timestamp()
          WHERE thread_id = ? AND turn_id = ?`,
        )
        .run(thread, turn);
      const messageId = `next-${seq}`;
      const laterTurn = `queued-${messageId}`;
      const nextPrompt = userTurn("Never mind");
      const later = JSON.stringify({
        messages: [
          userTurn("Bill Ana"),
          {
            message: {
              ...nextPrompt.message,
              metadata: { custom: { submittedTurnId: laterTurn } },
            },
          },
        ],
      });
      threadDataBeforeFoldWrite = later;
      beforeFoldUpdate = async () => {
        if (tail === "queued") {
          await queueLaterPrompt(thread, messageId);
        } else if (tail === "running") {
          await insertRun(`${run}-later`, thread, laterTurn, {
            dispatchMode: "background",
          });
        }
      };

      expect(await reapIfStale(run, -1)).toBe(true);

      expect(threads.get(thread)).toBe(later);
      const [row] = await pglite
        .prepare(
          `SELECT thread_projection_pending
         FROM agent_runs WHERE id = ?`,
        )
        .all(run);
      expect(row).toEqual({ thread_projection_pending: pending });
    },
  );

  it("clears a retryable projection after a later turn starts", async () => {
    const thread = `thread-reaped-${seq}`;
    const turn = `turn-reaped-${seq}`;
    const run = `run-reaped-${seq}`;
    threads.set(thread, JSON.stringify({ messages: [userTurn("Bill Ana")] }));
    await crashAfterSending(thread, turn, run);
    await claimTurnExecutionLease(thread, turn, run);
    await pglite
      .prepare(
        `UPDATE agent_execution_leases
            SET lease_expires_at = clock_timestamp() - INTERVAL '1 second', updated_at = clock_timestamp()
          WHERE thread_id = ? AND turn_id = ?`,
      )
      .run(thread, turn);
    const nextPrompt = userTurn("Never mind");
    (nextPrompt.message as any).metadata = {
      custom: {
        submittedTurnId: `${turn}-later`,
        agentNativeQueuedMessageId: `${turn}-message`,
      },
    };
    threadDataBeforeFoldWrite = JSON.stringify({
      messages: [userTurn("Bill Ana"), nextPrompt],
    });

    await queueLaterPrompt(thread, `${turn}-message`);
    expect(await reapIfStale(run, -1)).toBe(true);
    const [pending] = await pglite
      .prepare(
        `SELECT thread_projection_pending
         FROM agent_runs WHERE id = ?`,
      )
      .all(run);
    expect(pending).toEqual({ thread_projection_pending: true });

    await new Promise((resolve) => setTimeout(resolve, 2));
    const laterRun = `${run}-later`;
    await insertRun(laterRun, thread, `${turn}-later`);
    await updateRunStatusIfRunning(laterRun, "completed");

    await reapAllStaleRuns();
    const [cleared] = await pglite
      .prepare(
        `SELECT thread_projection_pending
         FROM agent_runs WHERE id = ?`,
      )
      .all(run);
    expect(cleared).toEqual({ thread_projection_pending: false });
  });

  it("leaves the thread alone once a later turn started", async () => {
    const thread = `thread-reaped-${seq}`;
    const turn = `turn-reaped-${seq}`;
    const run = `run-reaped-${seq}`;
    const later = JSON.stringify({
      messages: [userTurn("Bill Ana"), userTurn("Never mind")],
    });
    threads.set(thread, later);
    await crashAfterSending(thread, turn, run);
    await new Promise((resolve) => setTimeout(resolve, 2));
    await insertRun(`${run}-later`, thread, `${turn}-later`, {
      dispatchMode: "foreground",
    });
    await updateRunStatusIfRunning(`${run}-later`, "completed");

    expect(await reapIfStale(run, -1)).toBe(true);

    expect(threads.get(thread)).toBe(later);
  });

  it("does not fold an old run over a reply from a newer execution generation", async () => {
    const thread = `thread-reaped-${seq}`;
    const turn = `turn-reaped-${seq}`;
    const run = `run-reaped-${seq}`;
    const replacementRun = `${run}-replacement`;
    threads.set(thread, JSON.stringify({ messages: [userTurn("Bill Ana")] }));
    await crashAfterSending(thread, turn, run);
    await claimTurnExecutionLease(thread, turn, run);
    await insertRun(replacementRun, thread, turn);
    await pglite
      .prepare(
        `UPDATE agent_execution_leases
            SET lease_expires_at = clock_timestamp() - INTERVAL '1 second', updated_at = clock_timestamp()
          WHERE thread_id = ? AND turn_id = ? AND owner_run_id = ?`,
      )
      .run(thread, turn, run);
    await claimTurnExecutionLease(thread, turn, replacementRun);

    const replacementReply = buildAssistantMessage(
      [
        { seq: 0, event: { type: "text", text: "Newer reply" } },
        { seq: 1, event: { type: "done" } },
      ],
      replacementRun,
      { turnId: turn },
    );
    expect(replacementReply).not.toBeNull();
    threads.set(
      thread,
      JSON.stringify(
        foldAssistantTurn(
          { messages: [userTurn("Bill Ana")] },
          replacementReply!,
          { runId: replacementRun, turnId: turn },
        ),
      ),
    );
    const beforeReap = threads.get(thread);

    expect(await reapIfStale(run, -1)).toBe(true);

    expect(threads.get(thread)).toBe(beforeReap);
    expect(savedMessages(thread).at(-1)?.content).toContainEqual(
      expect.objectContaining({ type: "text", text: "Newer reply" }),
    );
    expect(savedMessages(thread).at(-1)?.content).not.toContainEqual(
      expect.objectContaining({ type: "tool-call", toolName: "send-email" }),
    );
    const [row] = await pglite
      .prepare(
        `SELECT thread_projection_pending
         FROM agent_runs WHERE id = ?`,
      )
      .all(run);
    expect(row).toEqual({ thread_projection_pending: false });
  });

  it("does not fold after a successor claims between reap and projection", async () => {
    const thread = `thread-reaped-${seq}`;
    const turn = `turn-reaped-${seq}`;
    const run = `run-reaped-${seq}`;
    const replacementRun = `${run}-replacement`;
    threads.set(thread, JSON.stringify({ messages: [userTurn("Bill Ana")] }));
    await crashAfterSending(thread, turn, run);
    const oldFence = await claimTurnExecutionLease(thread, turn, run);
    await pglite
      .prepare(
        `UPDATE agent_execution_leases
            SET lease_expires_at = clock_timestamp() - INTERVAL '1 second', updated_at = clock_timestamp()
          WHERE thread_id = ? AND turn_id = ?`,
      )
      .run(thread, turn);
    beforeFoldUpdate = async () => {
      await insertRun(replacementRun, thread, turn);
      const replacementFence = await claimTurnExecutionLease(
        thread,
        turn,
        replacementRun,
      );
      expect(BigInt(replacementFence.generation)).toBe(
        BigInt(oldFence.generation) + 1n,
      );
      const replacementReply = buildAssistantMessage(
        [
          { seq: 0, event: { type: "text", text: "Newer reply" } },
          { seq: 1, event: { type: "done" } },
        ],
        replacementRun,
        { turnId: turn },
      );
      expect(replacementReply).not.toBeNull();
      threads.set(
        thread,
        JSON.stringify(
          foldAssistantTurn(
            { messages: [userTurn("Bill Ana")] },
            replacementReply!,
            { runId: replacementRun, turnId: turn },
          ),
        ),
      );
    };
    const beforeReap = threads.get(thread);

    expect(await reapIfStale(run, -1)).toBe(true);

    expect(threads.get(thread)).not.toBe(beforeReap);
    expect(savedMessages(thread).at(-1)?.content).toContainEqual(
      expect.objectContaining({ type: "text", text: "Newer reply" }),
    );
    expect(savedMessages(thread).at(-1)?.content).not.toContainEqual(
      expect.objectContaining({ type: "tool-call", toolName: "send-email" }),
    );
  });
});
