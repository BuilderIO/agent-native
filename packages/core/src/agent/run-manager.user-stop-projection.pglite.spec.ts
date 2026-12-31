import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import type { DbExec } from "../db/client.js";
import { registerErrorCaptureProvider } from "../server/capture-error.js";
import {
  StaleExecutionFenceError,
  withExecutionFence,
  withFencedExecutionWrite,
} from "./execution-fence.js";
import type { ActiveRun } from "./run-manager.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;
let failAbortConfirmation = false;
let failRelease = false;
let afterAbortConfirmation: null | (() => Promise<unknown>) = null;

function getExecutor(): DbExec {
  return {
    async execute(input) {
      if (typeof input === "string") {
        await pglite.exec(input);
        return { rows: [], rowsAffected: 0 };
      }
      const confirmsAbort = input.sql.includes(
        "JOIN agent_execution_leases AS lease",
      );
      if (failAbortConfirmation && confirmsAbort) {
        throw new Error("abort confirmation unavailable");
      }
      const result = await pglite.query(input.sql, input.args ?? []);
      if (confirmsAbort) await afterAbortConfirmation?.();
      return {
        rows: result.rows,
        rowsAffected: result.affectedRows ?? result.rowCount ?? 0,
      };
    },
    transaction: (fn) =>
      pglite.transaction((tx) =>
        fn({
          ...tx,
          execute: async (input) => {
            if (
              failRelease &&
              typeof input !== "string" &&
              input.sql.includes("AND lease_expires_at > clock_timestamp()") &&
              /SET lease_expires_at = clock_timestamp\(\),\s+updated_at/.test(
                input.sql,
              )
            ) {
              throw new Error("release unavailable");
            }
            return tx.execute(input);
          },
        }),
      ),
  };
}

const batchHarness = vi.hoisted(() => ({
  gate: null as null | {
    runId: string;
    entered: () => void;
    wait: Promise<void>;
    sizes: number[];
  },
  abortStateRead: null as null | { runId: string; read: () => void },
  unreadableJournal: null as null | string,
}));
vi.mock("./run-store.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./run-store.js")>();
  return {
    ...actual,
    insertRunEvents: async (
      ...args: Parameters<typeof actual.insertRunEvents>
    ) => {
      const gate = batchHarness.gate;
      if (gate?.runId === args[0]) {
        gate.entered();
        await gate.wait;
        gate.sizes.push(args[1].length);
      }
      return actual.insertRunEvents(...args);
    },
    getRunEventsSince: async (
      ...args: Parameters<typeof actual.getRunEventsSince>
    ) => {
      if (batchHarness.unreadableJournal === args[0]) {
        throw new Error("journal unavailable");
      }
      return actual.getRunEventsSince(...args);
    },
    getRunAbortState: async (
      ...args: Parameters<typeof actual.getRunAbortState>
    ) => {
      const state = await actual.getRunAbortState(...args);
      const watch = batchHarness.abortStateRead;
      if (watch?.runId === args[0]) watch.read();
      return state;
    },
  };
});

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getDbExec: () => getExecutor(),
}));

vi.mock("../db/ddl-guard.js", () => ({
  ensureColumnExists: async () => true,
  ensureIndexExists: async () => true,
  ensureTableExists: async () => true,
}));

const {
  abortRun,
  abortRunAndTurnDurably,
  abortTurnByRefDurably,
  abortRunDurably,
  startRun,
  subscribeToRun,
} = await import("./run-manager.js");
const {
  AgentRunEventNotPersistedError,
  claimTaskExecutionLease,
  claimTurnExecutionLease,
  ensureRunTables,
  getRunEventsSince,
  insertRun,
  isTurnAborted,
  markRunAborted,
  updateRunStatusIfRunning,
} = await import("./run-store.js");
const { buildAssistantTurnFromRunJournal } =
  await import("./run-thread-projector.js");

beforeAll(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  await ensureRunTables();
  await pglite.exec(
    "CREATE TABLE stop_projection_saves (run_id TEXT PRIMARY KEY, reply TEXT)",
  );
});

afterAll(async () => {
  await pglite?.close();
});

async function savedReply(runId: string): Promise<string | null | undefined> {
  const { rows } = await pglite.query(
    "SELECT reply FROM stop_projection_saves WHERE run_id = ?",
    [runId],
  );
  return (rows[0] as { reply?: string | null } | undefined)?.reply;
}

/**
 * Streams `text`, then waits for Stop. Its completion projects the reply from
 * the durable journal and saves it with a fenced write, as the chat plugin's
 * completion does with the thread.
 */
function startStoppableRun(input: {
  runId: string;
  threadId: string;
  text?: string;
  beforeStopSaved?: (run: ActiveRun) => Promise<void>;
}) {
  let streamed!: () => void;
  const ready = new Promise<void>((resolve) => {
    streamed = resolve;
  });
  const completion: { error?: unknown } = {};
  const run = startRun(
    input.runId,
    input.threadId,
    async (send, signal) => {
      if (input.text) {
        for (const word of input.text.split(" ")) {
          await send({ type: "text", text: `${word} ` });
        }
      }
      streamed();
      await new Promise<void>((resolve) =>
        signal.addEventListener("abort", () => resolve(), { once: true }),
      );
    },
    async (completed) => {
      try {
        await input.beforeStopSaved?.(completed);
        const { assistant } = await buildAssistantTurnFromRunJournal({
          threadId: input.threadId,
          turnId: completed.turnId,
          runId: completed.runId,
          runEvents: completed.events,
        });
        await withFencedExecutionWrite(
          (tx) =>
            tx.execute({
              sql: "INSERT INTO stop_projection_saves (run_id, reply) VALUES (?, ?)",
              args: [
                completed.runId,
                assistant ? JSON.stringify(assistant) : null,
              ],
            }),
          { threadId: input.threadId },
        );
      } catch (error) {
        completion.error = error;
        throw error;
      }
    },
    {
      softTimeoutMs: 0,
      noProgressTimeoutMs: 0,
      executionLease: true,
    },
  );
  return { run, ready, completion };
}

async function stopOnAnotherServer(
  input: Parameters<typeof startStoppableRun>[0],
  shownThrough?: (run: ActiveRun) => number,
) {
  const abortChecked = new Promise<void>((resolve) => {
    batchHarness.abortStateRead = { runId: input.runId, read: resolve };
  });
  const started = startStoppableRun(input);
  await started.ready;
  await abortChecked;
  batchHarness.abortStateRead = null;

  expect(
    await markRunAborted(
      input.runId,
      "user",
      shownThrough ? { shownThroughSeq: shownThrough(started.run) } : undefined,
    ),
  ).toBe(true);
  await started.run.finalized;
  return started;
}

function seqOfText(run: ActiveRun, text: string): number {
  const found = run.events.find(
    ({ event }) => event.type === "text" && event.text === text,
  );
  if (!found) throw new Error(`The run streamed no "${text}"`);
  return found.seq;
}

function savedText(reply: { content: { type: string; text?: string }[] }) {
  return reply.content
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("");
}

it("projects the reply from a private run's journal with its tool data redacted", async () => {
  const runId = "run-private-reply";
  const threadId = "thread-private-reply";
  const input = { body: "omitted-tool-input" };
  const result = "omitted-tool-result";
  const reply = "I found the requested record.";
  const run = startRun(
    runId,
    threadId,
    async (send) => {
      await send({ type: "text", text: "I’ll check the record." });
      await send({
        type: "tool_start",
        tool: "read",
        id: "read-1",
        input,
        omitFromPersistedHistory: true,
      });
      await send({
        type: "tool_done",
        tool: "read",
        id: "read-1",
        input,
        result,
      });
      await send({ type: "clear", allText: true });
      await send({ type: "thinking", text: "omitted-reasoning" });
      await send({
        type: "text",
        text: "omitted-explicit-text",
        omitFromPersistedHistory: true,
      });
      const finalText = { type: "text" as const, text: reply, result };
      await send(finalText);
    },
    undefined,
    { softTimeoutMs: 0, noProgressTimeoutMs: 0, executionLease: true },
  );
  await run.finalized;

  const journal = await getRunEventsSince(runId, 0);
  expect(journal.map(({ eventData }) => JSON.parse(eventData))).toEqual(
    expect.arrayContaining([
      { type: "text", text: reply },
      expect.objectContaining({
        type: "tool_done",
        input: {},
        result: "[Private content omitted]",
        omitFromPersistedHistory: true,
      }),
    ]),
  );
  const { assistant } = await buildAssistantTurnFromRunJournal({
    threadId,
    turnId: run.turnId,
    runId,
    runEvents: run.events,
  });
  expect(assistant?.content).toEqual([
    expect.objectContaining({
      type: "tool-call",
      args: {},
      argsText: "{}",
      result: "[Private content omitted]",
    }),
    { type: "text", text: reply, omitFromModelHistory: true },
  ]);
  expect(JSON.stringify({ journal, assistant })).not.toMatch(
    /omitted-(tool-input|tool-result|reasoning|explicit-text)/,
  );
});

describe("a stopped leased run's completion", () => {
  it("finalizes a locally stopped run without reporting a stale release", async () => {
    const runId = "run-local-abort-release";
    const { run, ready } = startStoppableRun({
      runId,
      threadId: "thread-local-abort-release",
      text: "Saved before stopping",
    });
    const captures: Array<{ phase?: string; code?: unknown }> = [];
    const unregister = registerErrorCaptureProvider(
      "local-abort-release",
      (error, context) => {
        captures.push({
          phase: context.tags.phase,
          code: (error as { code?: unknown }).code,
        });
      },
    );
    try {
      await ready;
      await abortRunAndTurnDurably(runId, "user");
      await expect(run.finalized).resolves.toBeUndefined();
      const { rows } = await pglite.query(
        `SELECT r.status, r.abort_reason, l.lease_expires_at > clock_timestamp() AS live,
                (SELECT event_data FROM agent_run_events WHERE run_id = r.id ORDER BY seq DESC LIMIT 1) AS event
         FROM agent_runs r JOIN agent_execution_leases l ON l.owner_run_id = r.id WHERE r.id = ?`,
        [runId],
      );
      expect(rows[0]).toMatchObject({
        status: "aborted",
        abort_reason: "user",
        live: false,
        event: '{"type":"done","reason":"user"}',
      });
      expect(await savedReply(runId)).toContain("Saved before stopping");
      expect(
        captures.filter(({ phase }) => phase === "execution-lease-release"),
      ).toEqual([]);
    } finally {
      unregister();
    }
  });

  it("finalizes an externally aborted run after observing its durable stop", async () => {
    const runId = "run-external-abort";
    const { run, ready } = startStoppableRun({
      runId,
      threadId: "thread-external-abort",
    });
    const captures: Array<{ phase?: string; code?: unknown }> = [];
    const unregister = registerErrorCaptureProvider(
      "external-abort",
      (error, context) => {
        captures.push({
          phase: context.tags.phase,
          code: (error as { code?: unknown }).code,
        });
      },
    );
    try {
      await ready;
      await expect(markRunAborted(runId, "user")).resolves.toBe(true);
      await expect(run.finalized).resolves.toBeUndefined();
      const { rows } = await pglite.query(
        `SELECT r.status, r.abort_reason, l.lease_expires_at > clock_timestamp() AS live,
                (SELECT event_data FROM agent_run_events WHERE run_id = r.id ORDER BY seq DESC LIMIT 1) AS event
         FROM agent_runs r JOIN agent_execution_leases l ON l.owner_run_id = r.id WHERE r.id = ?`,
        [runId],
      );
      expect(rows[0]).toMatchObject({
        status: "aborted",
        abort_reason: "user",
        live: false,
        event: '{"type":"done","reason":"user"}',
      });
      expect(await savedReply(runId)).toBeNull();
      expect(
        captures.filter(
          ({ phase }) =>
            phase === "terminal-status-persistence" ||
            phase === "execution-lease-release",
        ),
      ).toEqual([]);
    } finally {
      unregister();
    }
  });

  it("finalizes a locally stopped turn without reporting a stale release", async () => {
    const runId = "run-local-turn-abort";
    const { run, ready } = startStoppableRun({
      runId,
      threadId: "thread-local-turn-abort",
    });
    const captures: Array<{ phase?: string; code?: unknown }> = [];
    const unregister = registerErrorCaptureProvider(
      "local-turn-abort",
      (error, context) => {
        captures.push({
          phase: context.tags.phase,
          code: (error as { code?: unknown }).code,
        });
      },
    );
    try {
      await ready;
      await expect(
        abortTurnByRefDurably(run.threadId, run.turnId, "user"),
      ).resolves.toBe("aborted");
      await expect(run.finalized).resolves.toBeUndefined();
      const { rows } = await pglite.query(
        "SELECT status, terminal_reason FROM agent_runs WHERE id = ?",
        [runId],
      );
      expect(rows[0]).toMatchObject({
        status: "aborted",
        terminal_reason: "aborted:user",
      });
      expect(
        captures.filter(
          ({ phase }) =>
            phase === "terminal-status-persistence" ||
            phase === "execution-lease-release",
        ),
      ).toEqual([]);
    } finally {
      unregister();
    }
  });

  it.each([
    {
      name: "aborts before this worker sees it",
      id: "unseen",
      stop: async () => {},
    },
    {
      name: "aborts for another reason than this worker recorded",
      id: "other-reason",
      stop: async (runId: string) => {
        abortRun(runId, "superseded");
      },
    },
  ])(
    "does not report a stale release when another process $name",
    async ({ id, stop }) => {
      const runId = `run-durable-first-${id}`;
      const releaseFailures: unknown[] = [];
      const unregister = registerErrorCaptureProvider(
        `durable-first-${id}`,
        (error, context) => {
          if (context.tags.phase === "execution-lease-release")
            releaseFailures.push(error);
        },
      );
      try {
        const run = startRun(
          runId,
          `thread-durable-first-${id}`,
          async () => {
            await markRunAborted(runId, "user");
            await stop(runId);
          },
          undefined,
          { executionLease: true, softTimeoutMs: 0, noProgressTimeoutMs: 0 },
        );
        await run.finalized.catch(() => {});
        const { rows } = await pglite.query(
          "SELECT status, abort_reason FROM agent_runs WHERE id = ?",
          [runId],
        );
        expect(rows[0]).toMatchObject({
          status: "aborted",
          abort_reason: "user",
        });
        expect(releaseFailures).toEqual([]);
      } finally {
        unregister();
      }
    },
  );

  it("recognizes a durable stop that recorded what the browser had shown", async () => {
    const releaseFailures: unknown[] = [];
    const unregister = registerErrorCaptureProvider(
      "stop-with-cutoff",
      (error, context) => {
        if (context.tags.phase === "execution-lease-release")
          releaseFailures.push(error);
      },
    );
    try {
      await stopOnAnotherServer(
        {
          runId: "run-stop-with-cutoff",
          threadId: "thread-stop-with-cutoff",
          text: "Shown then hidden",
        },
        (run) => seqOfText(run, "Shown "),
      );
      expect(releaseFailures).toEqual([]);
    } finally {
      unregister();
    }
  });

  it("confirms a durable stop from one read when a later write changes its event", async () => {
    const runId = "run-stop-event-changes";
    const releaseFailures: unknown[] = [];
    const unregister = registerErrorCaptureProvider(
      "stop-event-changes",
      (error, context) => {
        if (context.tags.phase === "execution-lease-release")
          releaseFailures.push(error);
      },
    );
    const changeEvent = vi.fn(() =>
      pglite.query(
        `UPDATE agent_run_events SET event_data = '{"type":"done","reason":"user"}'
         WHERE run_id = $1 AND seq = (SELECT MAX(seq) FROM agent_run_events WHERE run_id = $1)`,
        [runId],
      ),
    );
    afterAbortConfirmation = changeEvent;
    try {
      await stopOnAnotherServer(
        {
          runId,
          threadId: "thread-stop-event-changes",
          text: "Shown then hidden",
        },
        (run) => seqOfText(run, "Shown "),
      );
      expect(changeEvent).toHaveBeenCalled();
      expect(releaseFailures).toEqual([]);
    } finally {
      afterAbortConfirmation = null;
      unregister();
    }
  });

  it("does not accept an abort whose terminal event is missing", async () => {
    const runId = "run-external-abort-missing-event";
    const { run, ready } = startStoppableRun({
      runId,
      threadId: "thread-external-abort-missing-event",
    });
    const captures: Array<{ phase?: string; code?: unknown }> = [];
    const unregister = registerErrorCaptureProvider(
      "external-abort-missing-event",
      (error, context) => {
        captures.push({
          phase: context.tags.phase,
          code: (error as { code?: unknown }).code,
        });
      },
    );
    try {
      await ready;
      await markRunAborted(runId, "user");
      await pglite.query("DELETE FROM agent_run_events WHERE run_id = ?", [
        runId,
      ]);
      await expect(run.finalized).resolves.toBeUndefined();
      expect(captures).toContainEqual({
        phase: "execution-lease-release",
        code: "stale_execution_fence",
      });
    } finally {
      unregister();
    }
  });

  it("reports an unreadable abort confirmation and still attempts release", async () => {
    const runId = "run-external-abort-confirmation-unavailable";
    const { run, ready } = startStoppableRun({
      runId,
      threadId: "thread-external-abort-confirmation-unavailable",
    });
    const captures: Array<{ phase?: string; code?: unknown }> = [];
    const unregister = registerErrorCaptureProvider(
      "external-abort-confirmation-unavailable",
      (error, context) => {
        captures.push({
          phase: context.tags.phase,
          code: (error as { code?: unknown }).code,
        });
      },
    );
    try {
      await ready;
      await markRunAborted(runId, "user");
      failAbortConfirmation = true;
      await expect(run.finalized).resolves.toBeUndefined();
      expect(captures.map(({ phase }) => phase)).toContain(
        "execution-lease-abort-confirmation",
      );
      expect(captures).toContainEqual({
        phase: "execution-lease-release",
        code: "stale_execution_fence",
      });
    } finally {
      failAbortConfirmation = false;
      unregister();
    }
  });

  it("does not mistake a successor lease for the stopped worker's revoked lease", async () => {
    const runId = "run-external-abort-reclaimed";
    const threadId = "thread-external-abort-reclaimed";
    const successorId = "run-external-abort-successor";
    const { run, ready } = startStoppableRun({
      runId,
      threadId,
      beforeStopSaved: async (completed) => {
        await insertRun(successorId, threadId, completed.turnId);
        await claimTurnExecutionLease(threadId, completed.turnId, successorId);
      },
    });
    const captures: Array<{ phase?: string; code?: unknown }> = [];
    const unregister = registerErrorCaptureProvider(
      "external-abort-reclaimed",
      (error, context) => {
        captures.push({
          phase: context.tags.phase,
          code: (error as { code?: unknown }).code,
        });
      },
    );
    try {
      await ready;
      await markRunAborted(runId, "user");
      await expect(run.finalized).resolves.toBeUndefined();
      const { rows } = await pglite.query(
        `SELECT owner_run_id, lease_expires_at > clock_timestamp() AS live
         FROM agent_execution_leases WHERE thread_id = ? AND turn_id = ?`,
        [threadId, run.turnId],
      );
      expect(rows[0]).toMatchObject({ owner_run_id: successorId, live: true });
      expect(captures).toContainEqual({
        phase: "execution-lease-release",
        code: "stale_execution_fence",
      });
    } finally {
      unregister();
    }
  });

  it("does not treat a stale parent fence as the stopped worker's lease", async () => {
    const parent = await claimTaskExecutionLease(
      "parent-task-thread",
      "parent-task-turn",
      "parent-task-owner",
    );
    const runId = "run-stopped-under-stale-parent";
    const { run, ready } = withExecutionFence(parent, () =>
      startStoppableRun({
        runId,
        threadId: "thread-stopped-under-stale-parent",
      }),
    );
    await ready;
    await markRunAborted(runId, "user");
    await pglite.query(
      "UPDATE agent_execution_leases SET lease_expires_at = clock_timestamp() - INTERVAL '1 second', updated_at = clock_timestamp() WHERE owner_run_id = ?",
      [parent.runId],
    );
    await expect(run.finalized).resolves.toBeUndefined();
  });

  it("still reports an expired lease without a durable abort", async () => {
    const runId = "run-unexplained-lease-expiry";
    const threadId = "thread-unexplained-lease-expiry";
    const { run, ready } = startStoppableRun({ runId, threadId });
    const captures: Array<{ phase?: string; code?: unknown }> = [];
    const unregister = registerErrorCaptureProvider(
      "unexplained-lease-expiry",
      (error, context) => {
        captures.push({
          phase: context.tags.phase,
          code: (error as { code?: unknown }).code,
        });
      },
    );
    try {
      await ready;
      await pglite.query(
        "UPDATE agent_execution_leases SET lease_expires_at = clock_timestamp() - INTERVAL '1 second', updated_at = clock_timestamp() WHERE owner_run_id = ?",
        [runId],
      );
      await expect(run.finalized).resolves.toBeUndefined();
      const { rows } = await pglite.query(
        "SELECT status FROM agent_runs WHERE id = ?",
        [runId],
      );
      expect(rows[0]).toMatchObject({ status: "running" });
      expect(captures).toContainEqual({
        phase: "execution-lease-release",
        code: "stale_execution_fence",
      });
    } finally {
      unregister();
    }
  });

  it("still reports unrelated release failures for a completed run", async () => {
    const captures: Array<{ phase?: string; message?: string }> = [];
    const unregister = registerErrorCaptureProvider(
      "release-unavailable",
      (error, context) => {
        captures.push({
          phase: context.tags.phase,
          message: (error as Error).message,
        });
      },
    );
    try {
      failRelease = true;
      const run = startRun(
        "run-release-unavailable",
        "thread-release-unavailable",
        async () => {},
        undefined,
        {
          executionLease: true,
          softTimeoutMs: 0,
          noProgressTimeoutMs: 0,
        },
      );
      await expect(run.finalized).resolves.toBeUndefined();
      const { rows } = await pglite.query(
        "SELECT status FROM agent_runs WHERE id = ?",
        [run.runId],
      );
      expect(rows[0]).toMatchObject({ status: "completed" });
      expect(captures).toContainEqual({
        phase: "execution-lease-release",
        message: "release unavailable",
      });
    } finally {
      failRelease = false;
      unregister();
    }
  });

  it("saves the partial reply the run streamed before Stop, marked as stopped", async () => {
    const runId = "run-user-stop-partial";
    const threadId = "thread-user-stop-partial";
    const { run, ready, completion } = startStoppableRun({
      runId,
      threadId,
      text: "14. Mangrove forests grow along tropical co",
    });
    await ready;

    await abortRunAndTurnDurably(runId, "user");
    await run.finalized;

    expect(completion.error).toBeUndefined();
    const reply = JSON.parse((await savedReply(runId)) ?? "null");
    expect(reply).toMatchObject({
      role: "assistant",
      status: { type: "complete", reason: "stop" },
      metadata: { runId, custom: { userStopped: true } },
    });
    expect(
      reply.content
        .filter((part: { type: string }) => part.type === "text")
        .map((part: { text: string }) => part.text)
        .join(""),
    ).toContain("Mangrove forests grow along tropical co");
  });

  it("saves the partial reply when another server handles the Stop", async () => {
    const runId = "run-user-stop-other-server";
    const { completion } = await stopOnAnotherServer({
      runId,
      threadId: "thread-user-stop-other-server",
      text: "45. Rain taps softly on the slow br",
    });

    expect(completion.error).toBeUndefined();
    const reply = JSON.parse((await savedReply(runId)) ?? "null");
    expect(reply).toMatchObject({
      role: "assistant",
      status: { type: "complete", reason: "stop" },
      metadata: { runId, custom: { userStopped: true } },
    });
    expect(
      reply.content
        .filter((part: { type: string }) => part.type === "text")
        .map((part: { text: string }) => part.text)
        .join(""),
    ).toContain("Rain taps softly on the slow br");
  });

  it("saves the reply only up to what the user's browser showed at Stop", async () => {
    const runId = "run-user-stop-shown-through";
    const { run, ready, completion } = startStoppableRun({
      runId,
      threadId: "thread-user-stop-shown-through",
      text: "1. Tides turn. 2. Moons pull. 3. Reefs",
    });
    await ready;

    await abortRunAndTurnDurably(runId, "user", {
      shownThroughSeq: seqOfText(run, "pull. "),
    });
    await run.finalized;

    expect(completion.error).toBeUndefined();
    const reply = JSON.parse((await savedReply(runId)) ?? "null");
    expect(reply).toMatchObject({
      status: { type: "complete", reason: "stop" },
      metadata: { runId, custom: { userStopped: true } },
    });
    expect(savedText(reply).trim()).toBe("1. Tides turn. 2. Moons pull.");
  });

  it("keeps the first Stop's cutoff when a Stop without one follows", async () => {
    const runId = "run-user-stop-twice";
    const { run, ready } = startStoppableRun({
      runId,
      threadId: "thread-user-stop-twice",
      text: "1. Tides turn. 2. Moons pull. 3. Reefs",
    });
    await ready;
    const shownThroughSeq = seqOfText(run, "pull. ");
    await abortRunAndTurnDurably(runId, "user", { shownThroughSeq });
    await run.finalized;

    expect(await markRunAborted(runId, "user")).toBe(true);

    expect((await events(runId)).at(-1)).toMatchObject({
      type: "done",
      reason: "user",
      shownThroughSeq,
    });
  });

  it("saves the reply only up to what the browser showed when another server handles the Stop", async () => {
    const runId = "run-user-stop-other-server-shown-through";
    const { completion } = await stopOnAnotherServer(
      {
        runId,
        threadId: "thread-user-stop-other-server-shown-through",
        text: "1. Tides turn. 2. Moons pull. 3. Reefs",
      },
      (run) => seqOfText(run, "turn. "),
    );

    expect(completion.error).toBeUndefined();
    const reply = JSON.parse((await savedReply(runId)) ?? "null");
    expect(savedText(reply).trim()).toBe("1. Tides turn.");
  });

  it("ends the run with the cutoff another server's Stop wrote", async () => {
    let shownThroughSeq: number | undefined;
    const { run } = await stopOnAnotherServer(
      {
        runId: "run-user-stop-other-server-terminal-cutoff",
        threadId: "thread-user-stop-other-server-terminal-cutoff",
        text: "1. Tides turn. 2. Moons pull. 3. Reefs",
      },
      (streaming) => (shownThroughSeq = seqOfText(streaming, "turn. ")),
    );

    expect(run.events.at(-1)?.event).toMatchObject({
      type: "done",
      reason: "user",
      shownThroughSeq,
    });
  });

  it("leaves a run another server stopped for the projection retry when its save fails", async () => {
    const runId = "run-user-stop-other-server-save-failed";
    const { completion } = await stopOnAnotherServer({
      runId,
      threadId: "thread-user-stop-other-server-save-failed",
      text: "A reply the thread could not take",
      beforeStopSaved: async () => {
        throw new Error("thread save failed");
      },
    });

    expect(completion.error).toMatchObject({ message: "thread save failed" });
    const { rows } = await pglite.query(
      "SELECT status, thread_projection_pending FROM agent_runs WHERE id = ?",
      [runId],
    );
    expect(rows[0]).toEqual({
      status: "aborted",
      thread_projection_pending: true,
    });
  });

  it("saves no reply for a run stopped before it wrote anything", async () => {
    const runId = "run-user-stop-empty";
    const threadId = "thread-user-stop-empty";
    const { run, ready, completion } = startStoppableRun({ runId, threadId });
    await ready;

    await abortRunAndTurnDurably(runId, "user");
    await run.finalized;

    expect(completion.error).toBeUndefined();
    expect(await savedReply(runId)).toBeNull();
  });

  it("still refuses the save once another worker claimed the turn", async () => {
    const runId = "run-user-stop-reclaimed";
    const threadId = "thread-user-stop-reclaimed";
    const { run, ready, completion } = startStoppableRun({
      runId,
      threadId,
      text: "A reply nobody owns anymore",
      // What a successor's lease claim writes to the turn's lease row.
      beforeStopSaved: async (completed) => {
        await pglite.query(
          `UPDATE agent_execution_leases
           SET generation = generation + 1,
               owner_run_id = 'run-user-stop-successor',
               lease_expires_at = clock_timestamp() + INTERVAL '1 minute'
           WHERE thread_id = ? AND turn_id = ?`,
          [threadId, completed.turnId],
        );
      },
    });
    await ready;

    await abortRunAndTurnDurably(runId, "user");
    await run.finalized;

    expect(completion.error).toMatchObject({ code: "stale_execution_fence" });
    expect(await savedReply(runId)).toBeUndefined();
    const { rows } = await pglite.query(
      `SELECT owner_run_id, lease_expires_at > clock_timestamp() AS live
       FROM agent_execution_leases WHERE thread_id = ? AND turn_id = ?`,
      [threadId, run.turnId],
    );
    expect(rows[0]).toMatchObject({
      owner_run_id: "run-user-stop-successor",
      live: true,
    });
  });

  it("leaves a stopped run whose save failed for the projection retry", async () => {
    const runId = "run-user-stop-save-failed";
    const threadId = "thread-user-stop-save-failed";
    const { run, ready, completion } = startStoppableRun({
      runId,
      threadId,
      text: "A reply the thread could not take",
      beforeStopSaved: async () => {
        throw new Error("thread save failed");
      },
    });
    await ready;

    await abortRunAndTurnDurably(runId, "user");
    await run.finalized;

    expect(completion.error).toMatchObject({ message: "thread save failed" });
    const { rows } = await pglite.query(
      "SELECT status, thread_projection_pending FROM agent_runs WHERE id = ?",
      [runId],
    );
    expect(rows[0]).toEqual({
      status: "aborted",
      thread_projection_pending: true,
    });
  });
});

function gate() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}
async function events(runId: string) {
  const result = await pglite.query(
    "SELECT seq, event_data FROM agent_run_events WHERE run_id = ? ORDER BY seq",
    [runId],
  );
  return result.rows.map((row) => ({
    seq: Number(row.seq),
    ...JSON.parse(String(row.event_data)),
  }));
}
async function publishedEvents(stream: ReadableStream<Uint8Array> | null) {
  const body = await new Response(stream).text();
  return [...body.matchAll(/^data: (.*)$/gm)].map(
    (match) => JSON.parse(String(match[1])) as { seq: number; type: string },
  );
}
async function publishedSeqs(stream: ReadableStream<Uint8Array> | null) {
  return (await publishedEvents(stream)).map(({ seq }) => seq);
}
async function terminalState(runId: string) {
  const { rows } = await pglite.query(
    "SELECT status, terminal_reason, thread_projection_pending FROM agent_runs WHERE id = ?",
    [runId],
  );
  return rows[0];
}

describe("a same-id replacement run", () => {
  it.each([
    { name: "an unleased", id: "unleased", executionLease: false },
    { name: "a leased", id: "leased", executionLease: true },
  ])(
    "appends to the events $name run already persisted",
    async ({ id, executionLease }) => {
      const runId = `run-same-id-journal-${id}`;
      const threadId = `thread-same-id-journal-${id}`;
      const options = {
        executionLease,
        softTimeoutMs: 0,
        noProgressTimeoutMs: 0,
      };
      const persisted = gate();
      const replaced = startRun(
        runId,
        threadId,
        async (send, signal) => {
          await send({ type: "text", text: "old" });
          persisted.resolve();
          await new Promise<void>((resolve) =>
            signal.addEventListener("abort", () => resolve(), { once: true }),
          );
        },
        undefined,
        options,
      );
      await persisted.promise;

      let sendError: string | undefined;
      const replacement = startRun(
        runId,
        threadId,
        async (send) => {
          await send({ type: "text", text: "new" }).catch((error: Error) => {
            sendError = error.message;
          });
        },
        undefined,
        options,
      );
      const fromStart = publishedSeqs(subscribeToRun(runId, 0));
      const resumed = publishedSeqs(subscribeToRun(runId, 1));
      await Promise.allSettled([replaced.finalized, replacement.finalized]);

      const rows = await events(runId);
      expect({ sendError, rows }).toEqual({
        sendError: undefined,
        rows: [
          { seq: 0, type: "text", text: "old" },
          { seq: 1, type: "text", text: "new" },
          { seq: 2, type: "done", durationMs: expect.any(Number) },
        ],
      });
      expect(await fromStart).toEqual([0, 1, 2]);
      expect(await resumed).toEqual([1, 2]);
      const state = await pglite.query(
        "SELECT status FROM agent_runs WHERE id = ?",
        [runId],
      );
      expect(state.rows[0]).toEqual({ status: "completed" });
    },
  );

  it.each([
    { name: "an unleased", id: "unleased", executionLease: false },
    { name: "a leased", id: "leased", executionLease: true },
  ])(
    "keeps a stream that was already following $name run",
    async ({ id, executionLease }) => {
      const runId = `run-same-id-follow-${id}`;
      const options = {
        executionLease,
        softTimeoutMs: 0,
        noProgressTimeoutMs: 0,
      };
      const persisted = gate();
      let sendReplaced!: Parameters<Parameters<typeof startRun>[2]>[0];
      const replaced = startRun(
        runId,
        runId,
        async (send, signal) => {
          sendReplaced = send;
          await send({ type: "text", text: "old" });
          persisted.resolve();
          await new Promise<void>((resolve) =>
            signal.addEventListener("abort", () => resolve(), { once: true }),
          );
        },
        undefined,
        options,
      );
      let replacement: ReturnType<typeof startRun> | undefined;
      try {
        await persisted.promise;
        const published = publishedEvents(subscribeToRun(runId, 0));
        // Still queued at replacement, so only the journal can deliver it.
        void sendReplaced({ type: "text", text: "queued" });

        replacement = startRun(
          runId,
          runId,
          async (send) => {
            await send({ type: "text", text: "new" });
          },
          undefined,
          options,
        );

        expect(await published).toMatchObject([
          { seq: 0, type: "text", text: "old" },
          { seq: 1, type: "text", text: "queued" },
          { seq: 2, type: "text", text: "new" },
          { seq: 3, type: "done" },
        ]);
        await Promise.all([replaced.finalized, replacement.finalized]);
        expect(replaced).toMatchObject({
          status: "aborted",
          abortReason: "superseded",
        });
      } finally {
        replaced.abort.abort("test-cleanup");
        replacement?.abort.abort("test-cleanup");
        await Promise.allSettled([replaced.finalized, replacement?.finalized]);
      }
    },
  );

  it.each([
    {
      name: "callback is slow to exit",
      id: "callback",
      slow: "callback",
      executionLease: true,
      runRowAlreadyInserted: false,
    },
    {
      name: "completion is slow",
      id: "completion",
      slow: "completion",
      executionLease: true,
      runRowAlreadyInserted: false,
    },
    {
      name: "callback is slow and the row is declared inserted",
      id: "inserted",
      slow: "callback",
      executionLease: true,
      runRowAlreadyInserted: true,
    },
    {
      name: "unleased callback is slow",
      id: "unleased",
      slow: "callback",
      executionLease: false,
      runRowAlreadyInserted: false,
    },
  ])(
    "keeps one journal when the replaced run's $name",
    async ({ id, slow, executionLease, runRowAlreadyInserted }) => {
      const runId = `run-same-id-slow-${id}`;
      const options = {
        executionLease,
        softTimeoutMs: 0,
        noProgressTimeoutMs: 0,
      };
      const persisted = gate();
      const settle = gate();
      const replaced = startRun(
        runId,
        runId,
        async (send, signal) => {
          await send({ type: "text", text: "old" });
          persisted.resolve();
          await new Promise<void>((resolve) =>
            signal.addEventListener("abort", () => resolve(), { once: true }),
          );
          if (slow === "callback") await settle.promise;
          await send({ type: "text", text: "late" });
        },
        async () => {
          if (slow === "completion") await settle.promise;
        },
        options,
      );
      await persisted.promise;

      const replacement = startRun(
        runId,
        runId,
        async (send) => {
          await send({ type: "text", text: "new" });
        },
        undefined,
        { ...options, runRowAlreadyInserted },
      );
      const drained = vi.spyOn(replaced, "waitForPersistence");
      try {
        await vi.waitFor(() => expect(drained).toHaveBeenCalled());
        // A claim that does not wait for the replaced run is queued by now.
        await new Promise((resolve) => setImmediate(resolve));
      } finally {
        settle.resolve();
      }
      await Promise.allSettled([replaced.finalized, replacement.finalized]);

      expect({
        abortReason: replacement.abortReason,
        rows: await events(runId),
      }).toEqual({
        abortReason: undefined,
        rows: [
          { seq: 0, type: "text", text: "old" },
          { seq: 1, type: "text", text: "new" },
          { seq: 2, type: "done", durationMs: expect.any(Number) },
        ],
      });
    },
  );

  it("leaves the lease with a replaced run that does not finish in time", async () => {
    const runId = "run-same-id-stuck";
    const options = {
      executionLease: true,
      softTimeoutMs: 0,
      noProgressTimeoutMs: 0,
    };
    const persisted = gate();
    const settle = gate();
    const replaced = startRun(
      runId,
      runId,
      async (send) => {
        await send({ type: "text", text: "old" });
        persisted.resolve();
        await settle.promise;
      },
      undefined,
      options,
    );
    try {
      await persisted.promise;

      let replacementRan = false;
      let replacement!: ReturnType<typeof startRun>;
      let published!: ReturnType<typeof publishedEvents>;
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      try {
        replacement = startRun(
          runId,
          runId,
          async () => {
            replacementRan = true;
          },
          undefined,
          options,
        );
        published = publishedEvents(subscribeToRun(runId, 0));
        const drained = vi.spyOn(replaced, "waitForPersistence");
        await vi.waitFor(() => expect(drained).toHaveBeenCalled());
        await new Promise((resolve) => setImmediate(resolve));
        await vi.advanceTimersByTimeAsync(5_000);
        await replacement.finalized;
      } finally {
        vi.useRealTimers();
      }

      expect({
        replacementRan,
        abortReason: replacement.abortReason,
        rows: await events(runId),
      }).toEqual({
        replacementRan: false,
        abortReason: "execution-lease-busy",
        rows: [{ seq: 0, type: "text", text: "old" }],
      });
      expect(await published).toMatchObject([
        { seq: 0, type: "text" },
        { seq: 1, type: "error", errorCode: "aborted_execution-lease-busy" },
      ]);
      const state = await pglite.query(
        "SELECT status FROM agent_runs WHERE id = ?",
        [runId],
      );
      expect(state.rows[0]).toEqual({ status: "running" });
    } finally {
      settle.resolve();
      await replaced.finalized;
    }
  });

  it.each([
    {
      name: "abortRunDurably",
      id: "durable",
      stop: async (runId: string) => {
        await abortRunDurably(runId);
      },
    },
    {
      name: "abortRun",
      id: "detached",
      stop: async (runId: string) => {
        abortRun(runId);
      },
    },
    {
      name: "another server",
      id: "remote",
      stop: async (runId: string) => {
        await markRunAborted(runId, "user");
      },
      // This server learns of the Stop only when its claim is refused.
      endsWaitFirst: true,
    },
  ])(
    "sequences a Stop by $name during the wait after the replaced run's events",
    async ({ id, stop, endsWaitFirst }) => {
      const runId = `run-same-id-stop-${id}`;
      const options = {
        executionLease: true,
        softTimeoutMs: 0,
        noProgressTimeoutMs: 0,
      };
      const persisted = gate();
      const settle = gate();
      const replaced = startRun(
        runId,
        runId,
        async (send) => {
          await send({ type: "text", text: "old" });
          persisted.resolve();
          await settle.promise;
        },
        undefined,
        options,
      );
      let replacement: ReturnType<typeof startRun> | undefined;
      let replacementRan = false;
      const completion = vi.fn();
      try {
        await persisted.promise;
        replacement = startRun(
          runId,
          runId,
          async () => {
            replacementRan = true;
          },
          completion,
          options,
        );
        const published = publishedEvents(subscribeToRun(runId, 0));
        const drained = vi.spyOn(replaced, "waitForPersistence");
        await vi.waitFor(() => expect(drained).toHaveBeenCalled());
        await new Promise((resolve) => setImmediate(resolve));

        await stop(runId);
        if (endsWaitFirst) settle.resolve();

        expect(await published).toMatchObject([
          { seq: 0, type: "text" },
          { seq: 1, type: "done" },
        ]);
        await replacement.abortPersistencePromise;
        expect(await events(runId)).toEqual([
          { seq: 0, type: "text", text: "old" },
          { seq: 1, type: "done", reason: "user" },
        ]);
      } finally {
        settle.resolve();
        await Promise.allSettled([replaced.finalized, replacement?.finalized]);
      }
      expect(replacementRan).toBe(false);
      // No lease was claimed, so the save goes to the projection retry.
      expect(completion).not.toHaveBeenCalled();
      expect({
        abortReason: replacement?.abortReason,
        state: await terminalState(runId),
        rows: await events(runId),
      }).toEqual({
        abortReason: "user",
        state: {
          status: "aborted",
          terminal_reason: "aborted:user",
          thread_projection_pending: true,
        },
        rows: [
          { seq: 0, type: "text", text: "old" },
          { seq: 1, type: "done", reason: "user" },
        ],
      });
    },
  );

  it.each([
    { name: "an unleased", id: "unleased", executionLease: false },
    { name: "a leased", id: "leased", executionLease: true },
  ])(
    "streams no sequence when $name replacement cannot read the journal",
    async ({ id, executionLease }) => {
      const runId = `run-same-id-unreadable-${id}`;
      const options = {
        executionLease,
        softTimeoutMs: 0,
        noProgressTimeoutMs: 0,
      };
      const persisted = gate();
      const replaced = startRun(
        runId,
        runId,
        async (send, signal) => {
          await send({ type: "text", text: "old" });
          persisted.resolve();
          await new Promise<void>((resolve) =>
            signal.addEventListener("abort", () => resolve(), { once: true }),
          );
        },
        undefined,
        options,
      );
      const completion = vi.fn();
      try {
        await persisted.promise;
        batchHarness.unreadableJournal = runId;
        const replacement = startRun(
          runId,
          runId,
          async () => {},
          completion,
          options,
        );
        const published = publishedEvents(subscribeToRun(runId, 0));

        await expect(replacement.finalized).rejects.toThrow(
          "journal unavailable",
        );
        expect(await published).toEqual([
          {
            type: "error",
            error: "Agent run ended unexpectedly",
            errorCode: "run_event_persistence_failed",
          },
        ]);
      } finally {
        batchHarness.unreadableJournal = null;
        replaced.abort.abort("test-cleanup");
        await replaced.finalized.catch(() => {});
      }
      expect(await events(runId)).toEqual([
        { seq: 0, type: "text", text: "old" },
      ]);
      expect(completion).not.toHaveBeenCalled();
      expect(await terminalState(runId)).toEqual({
        status: "errored",
        terminal_reason: "error:run_event_persistence_failed",
        thread_projection_pending: true,
      });
    },
  );

  it("leaves a stopped replacement's unread journal to the projection retry", async () => {
    const runId = "run-same-id-unreadable-stopped";
    const options = { softTimeoutMs: 0, noProgressTimeoutMs: 0 };
    const persisted = gate();
    const replaced = startRun(
      runId,
      runId,
      async (send, signal) => {
        await send({ type: "text", text: "old" });
        persisted.resolve();
        await new Promise<void>((resolve) =>
          signal.addEventListener("abort", () => resolve(), { once: true }),
        );
      },
      undefined,
      options,
    );
    const completion = vi.fn();
    try {
      await persisted.promise;
      batchHarness.unreadableJournal = runId;
      const replacement = startRun(
        runId,
        runId,
        async () => {},
        completion,
        options,
      );
      const finalized = expect(replacement.finalized).rejects.toThrow(
        "journal unavailable",
      );
      await abortRunDurably(runId);
      await finalized;
      expect(replacement.abortReason).toBe("user");
    } finally {
      batchHarness.unreadableJournal = null;
      replaced.abort.abort("test-cleanup");
      await replaced.finalized.catch(() => {});
    }
    expect(completion).not.toHaveBeenCalled();
    expect(await terminalState(runId)).toEqual({
      status: "aborted",
      terminal_reason: "aborted:user",
      thread_projection_pending: true,
    });
  });
});

describe("durable abort with queued batch events", () => {
  it("waits for the batch before aborting and releasing its lease", async () => {
    const runId = "batch-abort-current";
    const entered = gate();
    const write = gate();
    const exited = gate();
    batchHarness.gate = {
      runId,
      entered: entered.resolve,
      wait: write.promise,
      sizes: [],
    };
    const run = startRun(
      runId,
      runId,
      async (send, signal) => {
        void send({ type: "text", text: "first" });
        void send({ type: "text", text: "second" });
        await new Promise<void>((resolve) =>
          signal.addEventListener("abort", () => resolve(), { once: true }),
        );
        exited.resolve();
      },
      undefined,
      { softTimeoutMs: 0, noProgressTimeoutMs: 0, executionLease: true },
    );
    try {
      await entered.promise;
      const flush = vi.spyOn(run, "flushEvents");
      const response = abortRunDurably(runId);
      await exited.promise;
      await vi.waitFor(() => expect(flush).toHaveBeenCalledTimes(2));
      const before = await pglite.query(
        "SELECT r.status, l.lease_expires_at > clock_timestamp() AS lease_is_live FROM agent_runs r JOIN agent_execution_leases l ON l.thread_id = r.thread_id AND l.turn_id = r.turn_id WHERE r.id = ?",
        [runId],
      );
      expect(before.rows[0]).toMatchObject({
        status: "running",
        lease_is_live: true,
      });
      write.resolve();
      await expect(response).resolves.toBe(true);
      await run.finalized;
      expect(batchHarness.gate?.sizes).toEqual([2]);
      expect(await events(runId)).toEqual([
        { seq: 0, type: "text", text: "first" },
        { seq: 1, type: "text", text: "second" },
        { seq: 2, type: "done", reason: "user" },
      ]);
      const after = await pglite.query(
        "SELECT r.status, l.lease_expires_at > clock_timestamp() AS lease_is_live FROM agent_runs r JOIN agent_execution_leases l ON l.thread_id = r.thread_id AND l.turn_id = r.turn_id WHERE r.id = ?",
        [runId],
      );
      expect(after.rows[0]).toMatchObject({
        status: "aborted",
        lease_is_live: false,
      });
    } finally {
      write.resolve();
      if (!run.abort.signal.aborted) run.abort.abort("test-cleanup");
      await run.finalized.catch(() => {});
      batchHarness.gate = null;
    }
  });

  it("reports both a lost queued event and a stale abort fence", async () => {
    const runId = "batch-terminal-loss-stale-abort";
    const entered = gate();
    const write = gate();
    const driver = gate();
    batchHarness.gate = {
      runId,
      entered: entered.resolve,
      wait: write.promise,
      sizes: [],
    };
    const run = startRun(
      runId,
      runId,
      async (send) => {
        void send({ type: "text", text: "lost queued text" });
        await driver.promise;
      },
      undefined,
      { softTimeoutMs: 0, noProgressTimeoutMs: 0, executionLease: true },
    );
    const finalization = run.finalized.then(
      () => null,
      (error: unknown) => error,
    );
    try {
      await entered.promise;
      // oracle-change: a reaper's errored status displaces the run; an aborted row is now always adopted as a Stop, which no longer races into this path.
      expect(await updateRunStatusIfRunning(runId, "errored")).toBe(true);
      await vi.waitFor(() => expect(run.abort.signal.aborted).toBe(true), {
        timeout: 6_000,
      });
      write.resolve();
      const eventError = await run.flushEvents().then(
        () => null,
        (error: unknown) => error,
      );
      expect(eventError).toBeInstanceOf(AgentRunEventNotPersistedError);
      expect(eventError).toMatchObject({
        terminalRun: true,
        message: `Run event was not persisted: ${runId} sequence 0`,
      });

      await pglite.query(
        "UPDATE agent_execution_leases SET lease_expires_at = clock_timestamp() - INTERVAL '1 second', updated_at = clock_timestamp() WHERE thread_id = ? AND turn_id = ?",
        [runId, runId],
      );
      await insertRun(`${runId}-successor`, runId, runId);
      await claimTurnExecutionLease(runId, runId, `${runId}-successor`);
      driver.resolve();
      const error = await finalization;
      expect(error).toBeInstanceOf(AggregateError);
      expect((error as AggregateError).errors).toEqual([
        eventError,
        expect.objectContaining({ code: "stale_execution_fence" }),
      ]);
      expect((error as AggregateError).errors[1]).toBeInstanceOf(
        StaleExecutionFenceError,
      );
      expect(await events(runId)).not.toContainEqual(
        expect.objectContaining({ type: "text", text: "lost queued text" }),
      );
      const state = await pglite.query(
        "SELECT r.status, l.owner_run_id FROM agent_runs r JOIN agent_execution_leases l ON l.thread_id = r.thread_id AND l.turn_id = r.turn_id WHERE r.id = ?",
        [runId],
      );
      expect(state.rows[0]).toEqual({
        status: "errored",
        owner_run_id: `${runId}-successor`,
      });
    } finally {
      write.resolve();
      driver.resolve();
      if (!run.abort.signal.aborted) run.abort.abort("test-cleanup");
      await finalization;
      batchHarness.gate = null;
    }
  });

  it("reports a nonterminal event conflict and a later stale abort fence", async () => {
    const runId = "batch-nonterminal-loss-stale-abort";
    const entered = gate();
    const write = gate();
    const driver = gate();
    batchHarness.gate = {
      runId,
      entered: entered.resolve,
      wait: write.promise,
      sizes: [],
    };
    const run = startRun(
      runId,
      runId,
      async (send) => {
        void send({ type: "text", text: "lost queued text" });
        await driver.promise;
      },
      undefined,
      { softTimeoutMs: 0, noProgressTimeoutMs: 0, executionLease: true },
    );
    const finalization = run.finalized.then(
      () => null,
      (error: unknown) => error,
    );
    try {
      await entered.promise;
      await pglite.query(
        "INSERT INTO agent_run_events (run_id, seq, event_at, event_data) VALUES (?, 0, 0, ?)",
        [runId, JSON.stringify({ type: "text", text: "existing event" })],
      );
      write.resolve();
      const eventError = await run.flushEvents().then(
        () => null,
        (error: unknown) => error,
      );
      expect(eventError).toBeInstanceOf(AgentRunEventNotPersistedError);
      expect(eventError).toMatchObject({
        terminalRun: false,
        message: `Run event was not persisted: ${runId} sequence 0`,
      });
      const before = await pglite.query(
        "SELECT status FROM agent_runs WHERE id = ?",
        [runId],
      );
      expect(before.rows[0]).toEqual({ status: "running" });

      run.abort.abort("user");
      await pglite.query(
        "UPDATE agent_execution_leases SET lease_expires_at = clock_timestamp() - INTERVAL '1 second', updated_at = clock_timestamp() WHERE thread_id = ? AND turn_id = ?",
        [runId, runId],
      );
      await insertRun(`${runId}-successor`, runId, runId);
      await claimTurnExecutionLease(runId, runId, `${runId}-successor`);
      driver.resolve();
      const error = await finalization;
      expect(error).toBeInstanceOf(AggregateError);
      expect((error as AggregateError).errors).toEqual([
        eventError,
        expect.objectContaining({ code: "stale_execution_fence" }),
      ]);
      expect((error as AggregateError).errors[0]).toBe(eventError);
      expect((error as AggregateError).errors[1]).toBeInstanceOf(
        StaleExecutionFenceError,
      );
      expect(await events(runId)).toEqual([
        { seq: 0, type: "text", text: "existing event" },
      ]);
      expect(await isTurnAborted(runId, runId)).toBe(false);
      const state = await pglite.query(
        "SELECT r.status, l.owner_run_id FROM agent_runs r JOIN agent_execution_leases l ON l.thread_id = r.thread_id AND l.turn_id = r.turn_id WHERE r.id = ?",
        [runId],
      );
      expect(state.rows[0]).toEqual({
        status: "running",
        owner_run_id: `${runId}-successor`,
      });
    } finally {
      write.resolve();
      driver.resolve();
      if (!run.abort.signal.aborted) run.abort.abort("test-cleanup");
      await finalization;
      batchHarness.gate = null;
    }
  });

  it("rejects a reclaimed worker's batch without writing events or abort intent", async () => {
    const runId = "batch-abort-stale";
    const entered = gate();
    const write = gate();
    const driver = gate();
    batchHarness.gate = {
      runId,
      entered: entered.resolve,
      wait: write.promise,
      sizes: [],
    };
    const run = startRun(
      runId,
      runId,
      async (send) => {
        void send({ type: "text", text: "stale" }).catch(() => {});
        await driver.promise;
      },
      undefined,
      { softTimeoutMs: 0, noProgressTimeoutMs: 0, executionLease: true },
    );
    const finalization = run.finalized.then(
      () => null,
      (error: unknown) => error,
    );
    try {
      await entered.promise;
      await pglite.query(
        "UPDATE agent_execution_leases SET lease_expires_at = clock_timestamp() - INTERVAL '1 second', updated_at = clock_timestamp() WHERE thread_id = ? AND turn_id = ?",
        [runId, runId],
      );
      await insertRun(`${runId}-successor`, runId, runId);
      await claimTurnExecutionLease(runId, runId, `${runId}-successor`);
      const flush = vi.spyOn(run, "flushEvents");
      const response = abortRunDurably(runId);
      await vi.waitFor(() => expect(flush).toHaveBeenCalled());
      write.resolve();
      const eventError = await response.then(
        () => null,
        (error: unknown) => error,
      );
      expect(eventError).toBeInstanceOf(StaleExecutionFenceError);
      driver.resolve();
      const error = await finalization;
      expect(error).toBeInstanceOf(AggregateError);
      expect((error as AggregateError).errors).toEqual([
        eventError,
        expect.objectContaining({ code: "stale_execution_fence" }),
      ]);
      expect((error as AggregateError).errors[0]).toBe(eventError);
      expect((error as AggregateError).errors[1]).toBeInstanceOf(
        StaleExecutionFenceError,
      );
      expect((error as AggregateError).errors[1]).not.toBe(eventError);
      expect(await events(runId)).toEqual([]);
      expect(await isTurnAborted(runId, runId)).toBe(false);
      const state = await pglite.query(
        "SELECT status FROM agent_runs WHERE id = ?",
        [runId],
      );
      expect(state.rows[0]).toMatchObject({ status: "running" });
    } finally {
      write.resolve();
      driver.resolve();
      if (!run.abort.signal.aborted) run.abort.abort("test-cleanup");
      await finalization;
      batchHarness.gate = null;
    }
  });
});
