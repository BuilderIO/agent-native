import { createHash } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import type { DbExec } from "../db/client.js";
import type {
  AgentEngine,
  EngineContentPart,
  EngineEvent,
  EngineMessage,
} from "./engine/types.js";
import { withExecutionFence } from "./execution-fence.js";
import type { AgentChatEvent } from "./types.js";

let pglite: Awaited<ReturnType<typeof createTestPglite>>;

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  getDbExec: (): DbExec => ({
    async execute(input) {
      if (typeof input === "string") {
        await pglite.exec(input);
        return { rows: [], rowsAffected: 0 };
      }
      const result = await pglite.query(input.sql, input.args ?? []);
      return {
        rows: result.rows,
        rowsAffected: result.affectedRows ?? 0,
      };
    },
    transaction: (fn) => pglite.transaction(fn),
  }),
}));

const grantCheckDelaysMs = vi.hoisted(() => [] as number[]);

vi.mock("../org/service-principal-guard.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../org/service-principal-guard.js")
  >()),
  enforceServicePrincipalActionGrant: async () => {
    const delayMs = grantCheckDelaysMs.shift() ?? 0;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  },
}));

vi.mock("../db/ddl-guard.js", () => ({
  ensureColumnExists: async () => true,
  ensureIndexExists: async () => true,
  ensureTableExists: async () => true,
}));

const { claimTurnExecutionLease, ensureRunTables, insertRun, insertRunEvents } =
  await import("./run-store.js");
const { AGENT_INTERNAL_CONTINUE_PROMPT, runAgentLoop } =
  await import("./production-agent.js");
const { abortRunAndTurnDurably, startRun } = await import("./run-manager.js");
const errorCapture = await import("../server/capture-error.js");

beforeAll(async () => {
  pglite = await createTestPglite({ reuseEmptyBootstrap: true });
  await ensureRunTables();
});

afterAll(async () => {
  await pglite?.close();
});

const request: EngineMessage = {
  role: "user",
  content: [{ type: "text", text: "Create a deck." }],
};
const continuePrompt: EngineMessage = {
  role: "user",
  content: [
    {
      type: "text",
      text: `${AGENT_INTERNAL_CONTINUE_PROMPT}\n\nInternal note: The previous stream ended before the agent sent a final completion signal.`,
    },
  ],
};

function engineFor(turns: EngineContentPart[][]): AgentEngine {
  let streamCall = 0;
  return {
    name: "test",
    label: "Test",
    defaultModel: "test-model",
    supportedModels: ["test-model"],
    capabilities: {
      thinking: false,
      promptCaching: false,
      vision: false,
      computerUse: false,
      parallelToolCalls: false,
    },
    async *stream(): AsyncIterable<EngineEvent> {
      const parts = turns[streamCall++] ?? [
        { type: "text", text: "(script exhausted)" },
      ];
      yield { type: "assistant-content", parts };
      yield {
        type: "stop",
        reason: parts.some((part) => part.type === "tool-call")
          ? "tool_use"
          : "end_turn",
      };
    },
  };
}

describe("interrupted settled action receipt", () => {
  it("persists the returned write before the run manager releases its lease", async () => {
    const threadId = "thread-late-settled-receipt";
    const turnId = "turn-late-settled-receipt";
    const runId = "run-late-settled-receipt";
    const interrupt = new AbortController();
    const action = vi.fn(async () => {
      interrupt.abort();
      return "Saved once";
    });
    const run = startRun(
      runId,
      threadId,
      async (send, signal) => {
        await runAgentLoop({
          engine: engineFor([
            [{ type: "tool-call", id: "call", name: "create-deck", input: {} }],
          ]),
          model: "test-model",
          systemPrompt: "system",
          tools: [],
          messages: [request],
          actions: {
            "create-deck": {
              tool: {
                description: "Create a deck",
                parameters: { type: "object", properties: {} },
              },
              readOnly: false,
              run: action,
            },
          },
          threadId,
          turnId,
          runId,
          send,
          signal: AbortSignal.any([signal, interrupt.signal]),
        });
      },
      undefined,
      {
        executionLease: true,
        turnId,
        softTimeoutMs: 0,
        noProgressTimeoutMs: 0,
      },
    );
    await run.finalized;
    const rows = await pglite.query<{
      status: string;
      result_json: string | null;
    }>(
      "SELECT status, result_json FROM agent_execution_steps WHERE thread_id = ? AND turn_id = ?",
      [threadId, turnId],
    );
    expect(action).toHaveBeenCalledOnce();
    expect(run.events.map(({ event }) => event)).toContainEqual(
      expect.objectContaining({
        type: "tool_done",
        isError: true,
        outcomeUnknown: true,
      }),
    );
    expect(rows.rows).toHaveLength(1);
    expect(rows.rows[0]).toMatchObject({
      status: "completed",
      result_json: expect.stringContaining("Saved once"),
    });
  });

  it.each(["stop", "successor"] as const)(
    "does not wait for a pending action or record after %s",
    async (boundary) => {
      const threadId = `thread-late-${boundary}`;
      const turnId = `turn-late-${boundary}`;
      const runId = `run-late-${boundary}`;
      const interrupt = new AbortController();
      const started = Promise.withResolvers<void>();
      const returned = Promise.withResolvers<string>();
      const capture = vi
        .spyOn(errorCapture, "captureError")
        .mockImplementation(() => {});
      const action = vi.fn(() => {
        started.resolve();
        return returned.promise;
      });
      const run = startRun(
        runId,
        threadId,
        async (send, signal) => {
          await runAgentLoop({
            engine: engineFor([
              [
                {
                  type: "tool-call",
                  id: "call",
                  name: "create-deck",
                  input: {},
                },
              ],
            ]),
            model: "test-model",
            systemPrompt: "system",
            tools: [],
            messages: [request],
            actions: {
              "create-deck": {
                tool: {
                  description: "Create a deck",
                  parameters: { type: "object", properties: {} },
                },
                readOnly: false,
                run: action,
              },
            },
            threadId,
            turnId,
            runId,
            send,
            signal: AbortSignal.any([signal, interrupt.signal]),
          });
        },
        undefined,
        {
          executionLease: true,
          turnId,
          softTimeoutMs: 0,
          noProgressTimeoutMs: 0,
        },
      );
      try {
        await started.promise;
        if (boundary === "stop") await abortRunAndTurnDurably(runId, "user");
        else interrupt.abort();
        await run.finalized;
        if (boundary === "successor") {
          const successor = `${runId}-successor`;
          await insertRun(successor, threadId, turnId);
          await claimTurnExecutionLease(threadId, turnId, successor);
        }
        const query = () =>
          pglite.query<{ status: string; result_json: string | null }>(
            "SELECT status, result_json FROM agent_execution_steps WHERE thread_id = ? AND turn_id = ?",
            [threadId, turnId],
          );
        const before = (await query()).rows;
        expect(before).toHaveLength(1);
        expect(before[0]?.result_json).toBeNull();
        returned.resolve("Saved once");
        await vi.waitFor(() =>
          expect(capture).toHaveBeenCalledWith(
            expect.any(Error),
            expect.objectContaining({
              tags: expect.objectContaining({
                phase: "late-outcome-persistence",
              }),
            }),
          ),
        );
        expect((await query()).rows).toEqual(before);
        expect(action).toHaveBeenCalledOnce();
      } finally {
        returned.resolve("Saved once");
        capture.mockRestore();
      }
    },
  );
});

async function runCreateDecks(opts: {
  threadId: string;
  turnId: string;
  runId: string;
  titles: (string | { title: string; theme?: string })[];
  messages: EngineMessage[];
  internalContinuation?: boolean;
  retrySafe?: boolean;
  parallelSafe?: boolean;
  ownerEmail?: string;
  run: (args: { title: string }) => Promise<string>;
}): Promise<AgentChatEvent[]> {
  await insertRun(opts.runId, opts.threadId, opts.turnId);
  // The previous run's lease is gone, as it is after a crash or checkpoint.
  await pglite.query(
    `UPDATE agent_execution_leases
        SET lease_expires_at = clock_timestamp() - INTERVAL '1 millisecond', updated_at = clock_timestamp()
      WHERE thread_id = ? AND turn_id = ?`,
    [opts.threadId, opts.turnId],
  );
  const fence = await claimTurnExecutionLease(
    opts.threadId,
    opts.turnId,
    opts.runId,
  );
  const events: AgentChatEvent[] = [];
  await withExecutionFence(fence, () =>
    runAgentLoop({
      engine: engineFor([
        opts.titles.map((title, index) => ({
          type: "tool-call" as const,
          id: `${opts.runId}-call-${index}`,
          name: "create-deck",
          input: typeof title === "string" ? { title } : title,
        })),
        [{ type: "text", text: "The deck is ready." }],
      ]),
      model: "test-model",
      systemPrompt: "system",
      tools: [],
      messages: opts.messages,
      actions: {
        "create-deck": {
          tool: {
            description: "Create a deck",
            parameters: {
              type: "object",
              properties: {
                title: { type: "string" },
                theme: { type: "string" },
              },
              required: ["title"],
            },
          },
          readOnly: false,
          retrySafe: opts.retrySafe ?? true,
          ...(opts.parallelSafe ? { parallelSafe: true } : {}),
          run: opts.run,
        },
      },
      threadId: opts.threadId,
      turnId: opts.turnId,
      ...(opts.internalContinuation ? { internalContinuation: true } : {}),
      ...(opts.ownerEmail ? { ownerEmail: opts.ownerEmail } : {}),
      send: (event) => events.push(event),
      signal: new AbortController().signal,
    }),
  );
  return events;
}

/**
 * Rewrites a prior run's step as the release before call-derived IDs left it:
 * under the slot-only ID, with the ledger holding its start and, when asked,
 * its result.
 */
async function recordUnderSlotOnlyId(opts: {
  threadId: string;
  priorRunId: string;
  priorEvents: AgentChatEvent[];
  slot: number;
  dispatchedOnly?: boolean;
  withResult?: boolean;
}): Promise<string> {
  const priorStart = opts.priorEvents.find(
    (event) =>
      event.type === "tool_start" &&
      event.id === `${opts.priorRunId}-call-${opts.slot}`,
  );
  if (priorStart?.type !== "tool_start" || !priorStart.executionStepId) {
    throw new Error("The prior run did not start a durable step");
  }
  const checkpoint = createHash("sha256")
    .update(JSON.stringify([request]))
    .digest("hex");
  const slotOnlyStepId = `model-step:${createHash("sha256")
    .update(`${checkpoint}:${opts.slot}`)
    .digest("hex")}`;
  await pglite.query(
    `UPDATE agent_execution_steps
        SET step_id = ?, operation_id = ?${
          opts.dispatchedOnly
            ? ", status = 'dispatched', result_json = NULL, error_json = NULL"
            : ""
        }
      WHERE thread_id = ? AND step_id = ?`,
    [slotOnlyStepId, slotOnlyStepId, opts.threadId, priorStart.executionStepId],
  );
  const priorDone = opts.priorEvents.find(
    (event) => event.type === "tool_done" && event.id === priorStart.id,
  );
  if (opts.withResult && !priorDone) {
    throw new Error("The prior run did not finish its durable step");
  }
  await insertRunEvents(opts.priorRunId, [
    {
      seq: opts.slot * 2,
      eventAt: Date.now(),
      eventData: JSON.stringify({
        ...priorStart,
        executionStepId: slotOnlyStepId,
      }),
    },
    ...(opts.withResult && priorDone
      ? [
          {
            seq: opts.slot * 2 + 1,
            eventAt: Date.now(),
            eventData: JSON.stringify({
              ...priorDone,
              executionStepId: slotOnlyStepId,
            }),
          },
        ]
      : []),
  ]);
  return slotOnlyStepId;
}

async function stepRows(threadId: string) {
  const { rows } = await pglite.query(
    `SELECT step_id, tool_name, input_json, status
       FROM agent_execution_steps
      WHERE thread_id = ?
      ORDER BY created_at`,
    [threadId],
  );
  return rows as {
    step_id: string;
    tool_name: string;
    input_json: string;
    status: string;
  }[];
}

describe("durable execution step identity", () => {
  it("distinguishes tool results combined with continuation instructions", async () => {
    const makeMessages = (result: string): EngineMessage[] => [
      structuredClone(request),
      {
        role: "assistant",
        content: [
          { type: "tool-call", id: "read-1", name: "read-data", input: {} },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "read-1",
            toolName: "read-data",
            toolInput: "{}",
            content: result,
          },
          ...structuredClone(continuePrompt.content),
        ],
      },
    ];
    const run = vi.fn(async () => "saved");
    const a = await runCreateDecks({
      threadId: "hash-a",
      turnId: "turn-a",
      runId: "run-hash-a",
      titles: ["Deck"],
      messages: makeMessages("result A"),
      internalContinuation: true,
      run,
    });
    const b = await runCreateDecks({
      threadId: "hash-b",
      turnId: "turn-b",
      runId: "run-hash-b",
      titles: ["Deck"],
      messages: makeMessages("result B"),
      internalContinuation: true,
      run,
    });
    const ids = [a, b].map((events) =>
      events.find(
        (event) => event.type === "tool_start" && event.tool === "create-deck",
      ),
    );
    expect(ids[0]).toMatchObject({ executionStepId: expect.any(String) });
    expect(ids[1]).toMatchObject({ executionStepId: expect.any(String) });
    expect(ids[0]?.executionStepId).not.toBe(ids[1]?.executionStepId);
  });
  it("runs a different call when a continuation resumes from the same checkpoint", async () => {
    const threadId = "thread-resume-different-call";
    const turnId = "turn-resume-different-call";
    const run = vi.fn(async ({ title }: { title: string }) => `Saved ${title}`);

    await runCreateDecks({
      threadId,
      turnId,
      runId: "run-before-interruption",
      titles: ["Q3 plan"],
      messages: [request],
      run,
    });
    // The interrupted run's tool call never reached history, so the
    // continuation asks the model again from the same checkpoint.
    const events = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-after-interruption",
      titles: ["Q3 planning deck"],
      messages: [request, continuePrompt],
      internalContinuation: true,
      run,
    });

    expect(events).not.toContainEqual(
      expect.objectContaining({ type: "error" }),
    );
    expect(run).toHaveBeenCalledTimes(2);
    expect(run).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: "Q3 planning deck" }),
      expect.anything(),
    );
    const rows = await stepRows(threadId);
    expect(rows).toHaveLength(2);
    expect(new Set(rows.map((row) => row.step_id)).size).toBe(2);
    expect(rows.every((row) => row.status === "completed")).toBe(true);
  });

  it.each([false, true])(
    "replays the same call when a continuation resumes from the same checkpoint (trim prior turn: %s)",
    async (trim) => {
      const threadId = "thread-resume-same-call-" + trim;
      const turnId = "turn-resume-same-call-" + trim;
      const run = vi.fn(
        async ({ title }: { title: string }) => `Saved ${title}`,
      );

      const previous: EngineMessage[] = trim
        ? [
            {
              role: "user",
              content: [{ type: "text", text: "Earlier question" }],
            },
            {
              role: "assistant",
              content: [{ type: "text", text: "Earlier answer" }],
            },
          ]
        : [];
      const original = await runCreateDecks({
        threadId,
        turnId,
        runId: "run-before-replay-" + trim,
        titles: ["Q3 plan"],
        messages: [...previous, request],
        run,
      });
      const events = await runCreateDecks({
        threadId,
        turnId,
        runId: "run-after-replay-" + trim,
        titles: ["Q3 plan"],
        messages: [request, continuePrompt],
        internalContinuation: true,
        run,
      });

      const originalStep = original.find(
        (e) => e.type === "tool_start" && e.tool === "create-deck",
      )?.executionStepId;
      expect(originalStep).toEqual(expect.any(String));
      expect(
        events
          .filter((e) => e.type === "tool_start" && e.tool === "create-deck")
          .map((e) => e.executionStepId),
      ).toEqual([originalStep]);
      expect(
        events.filter(
          (e) => e.type === "tool_done" && e.tool === "create-deck",
        ),
      ).toHaveLength(1);
      expect(run).toHaveBeenCalledTimes(1);
      expect(events).toContainEqual(
        expect.objectContaining({
          type: "tool_done",
          id: "run-after-replay-" + trim + "-call-0",
          result: expect.stringContaining("Saved Q3 plan"),
        }),
      );
      expect(await stepRows(threadId)).toHaveLength(1);
    },
  );

  it("replays the same call when a continuation moves it to another slot", async () => {
    const threadId = "thread-resume-moved-call";
    const turnId = "turn-resume-moved-call";
    const run = vi.fn(async ({ title }: { title: string }) => `Saved ${title}`);

    await runCreateDecks({
      threadId,
      turnId,
      runId: "run-before-move",
      titles: ["Q3 plan", "Q3 plan"],
      messages: [request],
      run,
    });
    const events = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-after-move",
      titles: ["Q4 plan", "Q3 plan", "Q3 plan", "Q3 plan"],
      messages: [request, continuePrompt],
      internalContinuation: true,
      run,
    });

    expect(run.mock.calls.map(([args]) => args.title)).toEqual([
      "Q3 plan",
      "Q3 plan",
      "Q4 plan",
      "Q3 plan",
    ]);
    for (const id of ["run-after-move-call-1", "run-after-move-call-2"]) {
      expect(events).toContainEqual(
        expect.objectContaining({
          type: "tool_done",
          id,
          result: expect.stringContaining("Saved Q3 plan"),
        }),
      );
    }
    expect(await stepRows(threadId)).toHaveLength(4);
  });

  it("replays the same call when a continuation reorders its argument keys", async () => {
    const threadId = "thread-resume-reordered-keys";
    const turnId = "turn-resume-reordered-keys";
    const run = vi.fn(async ({ title }: { title: string }) => `Saved ${title}`);

    await runCreateDecks({
      threadId,
      turnId,
      runId: "run-before-reorder",
      titles: [{ title: "Q3 plan", theme: "dark" }],
      messages: [request],
      run,
    });
    const events = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-after-reorder",
      titles: [{ theme: "dark", title: "Q3 plan" }],
      messages: [request, continuePrompt],
      internalContinuation: true,
      run,
    });

    expect(events).not.toContainEqual(
      expect.objectContaining({ type: "error" }),
    );
    expect(run).toHaveBeenCalledTimes(1);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "tool_done",
        id: "run-after-reorder-call-0",
        result: expect.stringContaining("Saved Q3 plan"),
      }),
    );
    expect(await stepRows(threadId)).toHaveLength(1);
  });

  it("replays a step recorded under the slot-only ID before this release", async () => {
    const threadId = "thread-resume-slot-only-step";
    const turnId = "turn-resume-slot-only-step";
    const run = vi.fn(async ({ title }: { title: string }) => `Saved ${title}`);

    const priorEvents = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-before-release",
      titles: ["Q3 plan"],
      messages: [request],
      run,
    });
    const slotOnlyStepId = await recordUnderSlotOnlyId({
      threadId,
      priorRunId: "run-before-release",
      priorEvents,
      slot: 0,
    });

    const events = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-after-release",
      titles: ["Q3 plan"],
      messages: [request, continuePrompt],
      internalContinuation: true,
      run,
    });

    expect(run).toHaveBeenCalledTimes(1);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "tool_done",
        id: "run-after-release-call-0",
        executionStepId: slotOnlyStepId,
        result: expect.stringContaining("Saved Q3 plan"),
      }),
    );
    expect((await stepRows(threadId)).map((row) => row.step_id)).toEqual([
      slotOnlyStepId,
    ]);
  });

  it("replays a slot-only step from before this release when its call moves", async () => {
    const threadId = "thread-resume-moved-slot-only-step";
    const turnId = "turn-resume-moved-slot-only-step";
    const run = vi.fn(async ({ title }: { title: string }) => `Saved ${title}`);

    const priorEvents = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-before-release-move",
      titles: ["Q4 plan", "Q3 plan"],
      messages: [request],
      run,
    });
    const slotOnlyStepId = await recordUnderSlotOnlyId({
      threadId,
      priorRunId: "run-before-release-move",
      priorEvents,
      slot: 1,
    });

    const events = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-after-release-move",
      titles: ["Q3 plan"],
      messages: [request, continuePrompt],
      internalContinuation: true,
      run,
    });

    expect(run.mock.calls.map(([args]) => args.title)).toEqual([
      "Q4 plan",
      "Q3 plan",
    ]);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "tool_done",
        id: "run-after-release-move-call-0",
        executionStepId: slotOnlyStepId,
        result: expect.stringContaining("Saved Q3 plan"),
      }),
    );
  });

  it("replays a finished slot-only step from before this release when its call moves", async () => {
    const threadId = "thread-resume-moved-finished-slot-only-step";
    const turnId = "turn-resume-moved-finished-slot-only-step";
    const run = vi.fn(async ({ title }: { title: string }) => `Saved ${title}`);

    const priorEvents = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-before-release-finished",
      titles: ["Q4 plan", "Q3 plan"],
      messages: [request],
      run,
    });
    const slotOnlyStepId = await recordUnderSlotOnlyId({
      threadId,
      priorRunId: "run-before-release-finished",
      priorEvents,
      slot: 1,
      withResult: true,
    });

    const events = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-after-release-finished",
      titles: ["Q3 plan"],
      messages: [request, continuePrompt],
      internalContinuation: true,
      run,
    });

    expect(run.mock.calls.map(([args]) => args.title)).toEqual([
      "Q4 plan",
      "Q3 plan",
    ]);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "tool_done",
        id: "run-after-release-finished-call-0",
        executionStepId: slotOnlyStepId,
        result: expect.stringContaining("Saved Q3 plan"),
      }),
    );
  });

  it("pairs repeated finished slot-only steps from before this release in order", async () => {
    const threadId = "thread-resume-repeated-finished-slot-only-steps";
    const turnId = "turn-resume-repeated-finished-slot-only-steps";
    let saves = 0;
    const run = vi.fn(
      async ({ title }: { title: string }) => `Saved ${title} as #${++saves}`,
    );

    const priorEvents = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-before-release-repeated",
      titles: ["Q4 plan", "Q3 plan", "Q3 plan"],
      messages: [request],
      run,
    });
    const slotOnlyStepIds: string[] = [];
    for (const slot of [1, 2]) {
      slotOnlyStepIds.push(
        await recordUnderSlotOnlyId({
          threadId,
          priorRunId: "run-before-release-repeated",
          priorEvents,
          slot,
          withResult: true,
        }),
      );
    }

    const events = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-after-release-repeated",
      titles: ["Q3 plan", "Q3 plan"],
      messages: [request, continuePrompt],
      internalContinuation: true,
      run,
    });

    expect(run).toHaveBeenCalledTimes(3);
    for (const [index, executionStepId] of slotOnlyStepIds.entries()) {
      expect(events).toContainEqual(
        expect.objectContaining({
          type: "tool_done",
          id: `run-after-release-repeated-call-${index}`,
          executionStepId,
          result: expect.stringContaining(`Saved Q3 plan as #${index + 2}`),
        }),
      );
    }
  });

  it("pairs repeated finished slot-only steps by start order when they finished out of order", async () => {
    const threadId = "thread-resume-reversed-finished-slot-only-steps";
    const turnId = "turn-resume-reversed-finished-slot-only-steps";
    const priorRunId = "run-before-release-reversed";
    let saves = 0;
    const run = vi.fn(
      async ({ title }: { title: string }) => `Saved ${title} as #${++saves}`,
    );

    const priorEvents = await runCreateDecks({
      threadId,
      turnId,
      runId: priorRunId,
      titles: ["Q4 plan", "Q3 plan", "Q3 plan"],
      messages: [request],
      run,
    });
    const slotOnlyStepIds: string[] = [];
    for (const slot of [1, 2]) {
      slotOnlyStepIds.push(
        await recordUnderSlotOnlyId({
          threadId,
          priorRunId,
          priorEvents,
          slot,
        }),
      );
    }
    // The second call finished first.
    await insertRunEvents(
      priorRunId,
      [2, 1].map((slot, index) => {
        const priorDone = priorEvents.find(
          (event) =>
            event.type === "tool_done" &&
            event.id === `${priorRunId}-call-${slot}`,
        );
        if (!priorDone) throw new Error("The prior run did not finish");
        return {
          seq: 10 + index,
          eventAt: Date.now(),
          eventData: JSON.stringify({
            ...priorDone,
            executionStepId: slotOnlyStepIds[slot - 1],
          }),
        };
      }),
    );

    const events = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-after-release-reversed",
      titles: ["Q3 plan", "Q3 plan"],
      messages: [request, continuePrompt],
      internalContinuation: true,
      run,
    });

    expect(run).toHaveBeenCalledTimes(3);
    for (const [index, executionStepId] of slotOnlyStepIds.entries()) {
      expect(events).toContainEqual(
        expect.objectContaining({
          type: "tool_done",
          id: `run-after-release-reversed-call-${index}`,
          executionStepId,
          result: expect.stringContaining(`Saved Q3 plan as #${index + 2}`),
        }),
      );
    }
  });

  it("pairs a finished and an interrupted slot-only step from before this release by start order", async () => {
    const threadId = "thread-resume-mixed-slot-only-steps";
    const turnId = "turn-resume-mixed-slot-only-steps";
    const priorRunId = "run-before-release-mixed";
    let saves = 0;
    const run = vi.fn(
      async ({ title }: { title: string }) => `Saved ${title} as #${++saves}`,
    );

    const priorEvents = await runCreateDecks({
      threadId,
      turnId,
      runId: priorRunId,
      titles: ["Q4 plan", "Q3 plan", "Q3 plan"],
      messages: [request],
      retrySafe: false,
      run,
    });
    const finishedStepId = await recordUnderSlotOnlyId({
      threadId,
      priorRunId,
      priorEvents,
      slot: 1,
      withResult: true,
    });
    const interruptedStepId = await recordUnderSlotOnlyId({
      threadId,
      priorRunId,
      priorEvents,
      slot: 2,
      dispatchedOnly: true,
    });

    const events = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-after-release-mixed",
      titles: ["Q3 plan", "Q3 plan"],
      messages: [request, continuePrompt],
      internalContinuation: true,
      retrySafe: false,
      run,
    });

    expect(run).toHaveBeenCalledTimes(3);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "tool_done",
        id: "run-after-release-mixed-call-0",
        executionStepId: finishedStepId,
        result: expect.stringContaining("Saved Q3 plan as #2"),
      }),
    );
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "tool_done",
        id: "run-after-release-mixed-call-1",
        executionStepId: interruptedStepId,
        errorCode: "write_tool_outcome_unknown",
      }),
    );
  });

  it("pairs repeated finished slot-only steps in call order when parallel checks finish out of order", async () => {
    const threadId = "thread-resume-parallel-finished-slot-only-steps";
    const turnId = "turn-resume-parallel-finished-slot-only-steps";
    const priorRunId = "run-before-release-parallel";
    let saves = 0;
    const run = vi.fn(
      async ({ title }: { title: string }) => `Saved ${title} as #${++saves}`,
    );

    const priorEvents = await runCreateDecks({
      threadId,
      turnId,
      runId: priorRunId,
      titles: ["Q4 plan", "Q3 plan", "Q3 plan"],
      messages: [request],
      run,
    });
    const priorResults: string[] = [];
    const slotOnlyStepIds: string[] = [];
    for (const slot of [1, 2]) {
      const priorDone = priorEvents.find(
        (event) =>
          event.type === "tool_done" &&
          event.id === `${priorRunId}-call-${slot}`,
      );
      if (priorDone?.type !== "tool_done") {
        throw new Error("The prior run did not finish");
      }
      priorResults.push(priorDone.result);
      slotOnlyStepIds.push(
        await recordUnderSlotOnlyId({
          threadId,
          priorRunId,
          priorEvents,
          slot,
          withResult: true,
        }),
      );
    }
    // The first call's grant check settles after the second's.
    grantCheckDelaysMs.push(30, 0);

    const events = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-after-release-parallel",
      titles: ["Q3 plan", "Q3 plan"],
      messages: [request, continuePrompt],
      internalContinuation: true,
      parallelSafe: true,
      ownerEmail: "svc-deck-bot@service.org-parallel",
      run,
    });
    grantCheckDelaysMs.length = 0;

    expect(run).toHaveBeenCalledTimes(3);
    for (const [index, executionStepId] of slotOnlyStepIds.entries()) {
      expect(events).toContainEqual(
        expect.objectContaining({
          type: "tool_done",
          id: `run-after-release-parallel-call-${index}`,
          executionStepId,
          result: expect.stringContaining(priorResults[index]!),
        }),
      );
    }
  });

  it("holds each repeated write whose slot-only step from before this release may have run", async () => {
    const threadId = "thread-resume-repeated-dispatched-steps";
    const turnId = "turn-resume-repeated-dispatched-steps";
    const priorRunId = "run-before-release-repeated-dispatch";
    const run = vi.fn(async ({ title }: { title: string }) => `Saved ${title}`);

    const priorEvents = await runCreateDecks({
      threadId,
      turnId,
      runId: priorRunId,
      titles: ["Q4 plan", "Q3 plan", "Q3 plan"],
      messages: [request],
      retrySafe: false,
      run,
    });
    for (const slot of [1, 2]) {
      await recordUnderSlotOnlyId({
        threadId,
        priorRunId,
        priorEvents,
        slot,
        dispatchedOnly: true,
      });
    }

    const events = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-after-release-repeated-dispatch",
      titles: ["Q3 plan", "Q3 plan"],
      messages: [request, continuePrompt],
      internalContinuation: true,
      retrySafe: false,
      run,
    });

    // Identical interrupted entries may be attempts of one call, so neither
    // claims a step; the interruptions still hold the write.
    expect(run).toHaveBeenCalledTimes(3);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "tool_done",
        id: "run-after-release-repeated-dispatch-call-0",
        isError: true,
        result: expect.stringContaining("interrupted 2 time(s)"),
      }),
    );
    // Holding the first write stops the turn before the second is tried.
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "tool_done",
        id: "run-after-release-repeated-dispatch-call-1",
        result: expect.stringContaining("Not executed"),
      }),
    );
    expect(
      (await stepRows(threadId)).filter((row) => row.status !== "prepared"),
    ).toHaveLength(3);
  });

  it("holds a moved write whose slot-only step from before this release may have run", async () => {
    const threadId = "thread-resume-moved-dispatched-step";
    const turnId = "turn-resume-moved-dispatched-step";
    const run = vi.fn(async ({ title }: { title: string }) => `Saved ${title}`);

    const priorEvents = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-before-release-dispatch",
      titles: ["Q4 plan", "Q3 plan"],
      messages: [request],
      retrySafe: false,
      run,
    });
    await recordUnderSlotOnlyId({
      threadId,
      priorRunId: "run-before-release-dispatch",
      priorEvents,
      slot: 1,
      dispatchedOnly: true,
    });

    const events = await runCreateDecks({
      threadId,
      turnId,
      runId: "run-after-release-dispatch",
      titles: ["Q3 plan"],
      messages: [request, continuePrompt],
      internalContinuation: true,
      retrySafe: false,
      run,
    });

    expect(run.mock.calls.map(([args]) => args.title)).toEqual([
      "Q4 plan",
      "Q3 plan",
    ]);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "tool_done",
        id: "run-after-release-dispatch-call-0",
        isError: true,
        errorCode: "write_tool_outcome_unknown",
      }),
    );
    expect(await stepRows(threadId)).toHaveLength(2);
  });
});
