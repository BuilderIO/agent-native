import { AgentKitRunSlotBusyError } from "@agent-native/agentkit/client";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from "vitest";

import { approvalKeyForHistory } from "../../agent/approval-key.js";
import { APPROVED_TOOL_CALL_ALREADY_RAN_PROMPT } from "../../agent/auto-continue.js";
import { isLlmCredentialError } from "../../agent/engine/credential-errors.js";
import { RUN_NOT_STARTED_METADATA_KEY } from "../../shared/agent-chat-run-not-started.js";
import {
  AgentChatAiSetupRequiredError,
  agentEngineStatusUrlForChatApi,
  requireAgentEngineConfiguredForDispatch,
  resetAgentEngineReadinessForTests,
} from "../agent-engine-readiness.js";
import {
  subscribeChatFirstOpenApp,
  subscribeChatFirstOpenBrowser,
} from "../chat-first-state.js";
import type { AgentChatRuntime as AgentChatRuntimeFromClientBarrel } from "../index.js";
import type { AgentChatRuntime as AgentChatRuntimeFromChatBarrel } from "./index.js";
import {
  AGENT_CALL_APPROVAL_WIDGET_KIND,
  AGENT_CALL_FAILURE_REASON_KEYS,
  createAgentNativeChatRuntime as createAgentNativeChatRuntimeImpl,
  createHttpAgentChatRuntime,
  loadedSkillSlugsFromMessages,
  type AgentChatRuntime,
  type AgentChatRuntimeEvent,
  type AgentChatRuntimeKnownEvent,
  type AgentChatRuntimeMessage,
  type AgentChatRuntimeToolCall,
  type AgentChatRuntimeTurn,
  type AgentChatRuntimeTurnInput,
  type CreateAgentNativeChatRuntimeOptions,
} from "./runtime.js";

const REJECTED_LLM_CREDENTIAL_CODES = [
  "http_401",
  "http_403",
  "invalid_api_key",
  "authentication_error",
  "unauthorized",
];

async function* streamRuntimeEvents(): AsyncIterable<AgentChatRuntimeEvent> {
  yield {
    type: "message-start",
    message: { id: "message-1", role: "assistant", content: [] },
  };
  yield {
    type: "message-delta",
    messageId: "message-1",
    delta: { type: "text", text: "Hello" },
  };
  yield {
    type: "tool-start",
    toolCall: { id: "tool-1", name: "search", input: { q: "docs" } },
  };
  yield {
    type: "tool-done",
    toolCallId: "tool-1",
    toolName: "search",
    status: "completed",
    resultText: "Found docs",
  };
  yield { type: "done", reason: "complete" };
}

function sseResponse(events: unknown[], runId = "run-runtime"): Response {
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        const body = events
          .map((event) => `data: ${JSON.stringify(event)}\n\n`)
          .join("");
        controller.enqueue(new TextEncoder().encode(body));
        controller.close();
      },
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream",
        "X-Run-Id": runId,
      },
    },
  );
}

function jsonResponse(data: unknown): Response {
  return new Response(JSON.stringify(data), {
    headers: { "Content-Type": "application/json" },
  });
}

function createAgentNativeChatRuntime(
  options: CreateAgentNativeChatRuntimeOptions = {},
): AgentChatRuntime<AgentChatRuntimeKnownEvent> {
  const fetchImpl = options.fetch ?? fetch;
  return createAgentNativeChatRuntimeImpl({
    ...options,
    fetch: async (input, init) =>
      String(input).includes("/agent-engine/status")
        ? jsonResponse({ configured: true, chatEligible: true })
        : fetchImpl(input, init),
  });
}

async function drain<T>(iterable: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const item of iterable) out.push(item);
  return out;
}

describe("AgentChatRuntime types", () => {
  it("describe an external runtime with sessions, streaming, tools, and cancellation", () => {
    const runtime: AgentChatRuntime = {
      id: "external:mastra",
      kind: "external-agent",
      label: "Mastra",
      capabilities: {
        messages: {
          streaming: true,
          history: true,
          structuredContent: true,
          attachments: true,
        },
        tools: {
          events: true,
          hostTools: true,
          inputStreaming: true,
          resultStreaming: true,
        },
        sessions: {
          create: true,
          restore: true,
          persistent: true,
        },
        cancellation: {
          abortSignal: true,
          explicitCancel: true,
          interrupt: true,
        },
      },
      async createSession(input) {
        const sessionId = input?.id ?? "session-1";
        return {
          id: sessionId,
          runtimeId: "external:mastra",
          startTurn(): AgentChatRuntimeTurn {
            return {
              id: "turn-1",
              sessionId,
              events: streamRuntimeEvents(),
              cancel: async () => ({ status: "cancelled" }),
            };
          },
          cancelTurn: async () => ({ status: "cancelled" }),
        };
      },
    };

    expectTypeOf(runtime).toMatchTypeOf<AgentChatRuntime>();
    expectTypeOf(runtime.createSession).parameters.toEqualTypeOf<
      [input?: Parameters<AgentChatRuntime["createSession"]>[0]]
    >();
  });

  it("keeps normalized event and message shapes discriminated", () => {
    expectTypeOf<
      Extract<AgentChatRuntimeEvent, { type: "tool-start" }>["toolCall"]
    >().toEqualTypeOf<AgentChatRuntimeToolCall>();
    expectTypeOf<
      Extract<AgentChatRuntimeEvent, { type: "message-done" }>["message"]
    >().toEqualTypeOf<AgentChatRuntimeMessage>();
    expectTypeOf<AgentChatRuntimeKnownEvent>().toMatchTypeOf<AgentChatRuntimeEvent>();
  });

  it("exports the runtime contract from client barrels", () => {
    expectTypeOf<AgentChatRuntimeFromChatBarrel>().toEqualTypeOf<AgentChatRuntime>();
    expectTypeOf<AgentChatRuntimeFromClientBarrel>().toEqualTypeOf<AgentChatRuntime>();
  });
});

describe("agentEngineStatusUrlForChatApi", () => {
  it("preserves a public framework prefix from a rewritten chat URL", () => {
    expect(
      agentEngineStatusUrlForChatApi("/slides/_framework/agent-chat"),
    ).toBe("/slides/_framework/agent-engine/status");
    expect(
      agentEngineStatusUrlForChatApi(
        "https://api.example.test/slides/_agent-native/agent-chat",
      ),
    ).toBe("https://api.example.test/slides/_agent-native/agent-engine/status");
  });
});

describe("createHttpAgentChatRuntime", () => {
  it("sends the configured request turn id with the default request body", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done", reason: "complete" }]));
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: fetchMock as typeof fetch,
      requestTurnId: () => "turn-continued",
    });

    const session = await runtime.createSession({ id: "thread-1" });
    const turn = await session.startTurn({ prompt: "Go on" });
    await drain(turn.events);

    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).turnId).toBe(
      "turn-continued",
    );
    expect(turn.requestTurnId).toBe("turn-continued");
  });

  it("posts turns, streams runtime events, exposes run id, and cancels", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "message-start",
            message: { id: "m1", role: "assistant", content: [] },
          },
          {
            type: "message-delta",
            messageId: "m1",
            delta: { type: "text", text: "Hello" },
          },
          {
            type: "message-done",
            message: {
              id: "m1",
              role: "assistant",
              content: [{ type: "text", text: "Hello" }],
            },
          },
          { type: "done", reason: "complete" },
        ]),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true })));

    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      cancelEndpoint: ({ runId }) => `/agent/runs/${runId}/cancel`,
      fetch: fetchMock as typeof fetch,
      headers: { Authorization: "Bearer test" },
    });

    const session = await runtime.createSession({
      id: "thread-1",
      threadId: "thread-1",
    });
    const turn = await session.startTurn({ prompt: "Say hello" });
    const events = await drain(turn.events);

    expect(turn.runId).toBe("run-runtime");
    expect(events.map((event) => event.type)).toEqual([
      "message-start",
      "message-delta",
      "message-done",
      "done",
    ]);
    expect(fetchMock.mock.calls[0][0]).toBe("/agent/chat");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({
      sessionId: "thread-1",
      threadId: "thread-1",
      prompt: "Say hello",
    });

    await turn.cancel?.({ reason: "user" });
    expect(fetchMock.mock.calls[1][0]).toBe("/agent/runs/run-runtime/cancel");
  });

  it("tells the server on Stop the last event it handed on, and hands on no more", async () => {
    const encoder = new TextEncoder();
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    const send = (event: unknown) =>
      stream.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              stream = controller;
            },
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "text/event-stream",
              "X-Run-Id": "run-runtime",
            },
          },
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true })));
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      cancelEndpoint: ({ runId }) => `/agent/runs/${runId}/abort`,
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession({ id: "thread-1" })
    ).startTurn({ prompt: "Count to ten" });
    const events = turn.events[Symbol.asyncIterator]();

    send({
      type: "message-start",
      message: { id: "m1", role: "assistant", content: [] },
      seq: 0,
    });
    send({
      type: "message-delta",
      messageId: "m1",
      delta: { type: "text", text: "One," },
      seq: 1,
    });
    expect((await events.next()).value).toMatchObject({
      type: "message-start",
    });
    expect((await events.next()).value).toMatchObject({
      type: "message-delta",
    });
    send({
      type: "message-delta",
      messageId: "m1",
      delta: { type: "text", text: " two," },
      seq: 2,
    });

    await turn.cancel?.({ reason: "user" });

    expect(fetchMock.mock.calls[1][0]).toBe("/agent/runs/run-runtime/abort");
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toMatchObject({
      reason: "user",
      shownThroughSeq: 1,
    });
    expect((await events.next()).done).toBe(true);
  });

  it("tells the server it showed nothing when it stops before the first event", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(sseResponse([]))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true })));
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      cancelEndpoint: ({ runId }) => `/agent/runs/${runId}/abort`,
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession({ id: "thread-1" })
    ).startTurn({ prompt: "Count to ten" });

    await turn.cancel?.({ reason: "user" });

    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toMatchObject({
      shownThroughSeq: -1,
    });
  });

  it("sends no cutoff after an event without a sequence number", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "message-start",
            message: { id: "m1", role: "assistant", content: [] },
          },
        ]),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true })));
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      cancelEndpoint: ({ runId }) => `/agent/runs/${runId}/abort`,
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession({ id: "thread-1" })
    ).startTurn({ prompt: "Count to ten" });
    await turn.events[Symbol.asyncIterator]().next();

    await turn.cancel?.({ reason: "user" });

    expect(
      JSON.parse(String(fetchMock.mock.calls[1][1]?.body)),
    ).not.toHaveProperty("shownThroughSeq");
  });

  it("doesn't count a server event as shown until all it maps to is handed on", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([{ type: "text", text: "One,", seq: 0 }]),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true })));
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      cancelEndpoint: ({ runId }) => `/agent/runs/${runId}/abort`,
      fetch: fetchMock as typeof fetch,
      mapEvent: (event) => [
        {
          type: "message-start",
          message: { id: "m1", role: "assistant", content: [] },
        },
        {
          type: "message-delta",
          messageId: "m1",
          delta: {
            type: "text",
            text: String((event as { text?: unknown }).text),
          },
        },
      ],
    });
    const turn = await (
      await runtime.createSession({ id: "thread-1" })
    ).startTurn({ prompt: "Count to ten" });
    const events = turn.events[Symbol.asyncIterator]();
    expect((await events.next()).value).toMatchObject({
      type: "message-start",
    });

    await turn.cancel?.({ reason: "user" });

    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toMatchObject({
      shownThroughSeq: -1,
    });
    expect((await events.next()).done).toBe(true);
  });

  it("closes an unconsumed response stream without cancelling its run", async () => {
    const fetchMock = vi.fn().mockResolvedValue(sseResponse([]));
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      cancelEndpoint: "/agent/cancel",
      fetch: fetchMock as typeof fetch,
    });

    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Close the discarded stream",
    });
    await turn.closeEvents?.();

    expect(fetchMock).toHaveBeenCalledOnce();
    expect((fetchMock.mock.calls[0]?.[1]?.signal as AbortSignal).aborted).toBe(
      true,
    );
  });

  it("accepts JSON response text as a simple assistant turn", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ text: "Done" }), {
        headers: { "Content-Type": "application/json" },
      }),
    );
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: fetchMock as typeof fetch,
    });

    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "finish",
    });
    const events = await drain(turn.events);

    expect(events.map((event) => event.type)).toEqual([
      "message-start",
      "message-delta",
      "message-done",
      "done",
    ]);
    expect(
      (events[1] as Extract<AgentChatRuntimeEvent, { type: "message-delta" }>)
        .delta,
    ).toEqual({ type: "text", text: "Done" });
  });

  it("returns a durable queued receipt from an accepted HTTP 202 response", async () => {
    const queuedSubmission = {
      state: "queued" as const,
      message: {
        id: "message-queued",
        threadId: "thread-1",
        text: "Follow up after the current turn",
        createdAt: "2026-10-21T00:00:00.000Z",
      },
      activeRunId: "run-active",
    };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(queuedSubmission), {
        status: 202,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: fetchMock as typeof fetch,
    });

    const turn = await (
      await runtime.createSession({ id: "thread-1", threadId: "thread-1" })
    ).startTurn({
      prompt: queuedSubmission.message.text,
      submissionPayload: {
        threadId: "thread-1",
        id: queuedSubmission.message.id,
        text: queuedSubmission.message.text,
      },
    });

    expect(turn.queuedSubmission).toEqual(queuedSubmission);
    expect(turn.runId).toBeUndefined();
    await expect(drain(turn.events)).resolves.toEqual([]);
  });

  it.each([
    ["another thread", { threadId: "thread-other", id: "message-1" }],
    ["another submission", { threadId: "thread-1", id: "message-other" }],
  ])(
    "rejects a 202 receipt for %s and keeps the failure retryable",
    async (_, receiptIdentity) => {
      const submissionPayload = {
        threadId: "thread-1",
        id: "message-1",
        text: "Follow up",
      };
      const fetchMock = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            state: "queued",
            message: {
              ...receiptIdentity,
              text: submissionPayload.text,
              createdAt: "2026-10-21T00:00:00.000Z",
            },
          }),
          { status: 202, headers: { "Content-Type": "application/json" } },
        ),
      );
      const runtime = createHttpAgentChatRuntime({
        endpoint: "/agent/chat",
        fetch: fetchMock as typeof fetch,
      });
      const session = await runtime.createSession({
        id: "thread-1",
        threadId: "thread-1",
      });

      await expect(
        session.startTurn({ submissionPayload }),
      ).rejects.toMatchObject({
        code: "invalid_queued_submission_response",
        status: 202,
        retryable: true,
      });
    },
  );

  it("retains the same submission context after an unreadable 202 receipt", async () => {
    const submissionPayload = {
      threadId: "thread-1",
      id: "message-retry-after-202",
      text: "Retry this accepted submission",
    };
    const queuedSubmission = {
      state: "queued" as const,
      message: {
        id: submissionPayload.id,
        threadId: submissionPayload.threadId,
        text: submissionPayload.text,
        createdAt: "2026-10-21T00:00:00.000Z",
      },
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response("truncated", {
          status: 202,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(queuedSubmission), {
          status: 202,
          headers: { "Content-Type": "application/json" },
        }),
      );
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: fetchMock as typeof fetch,
      continueTurn: ({ previousTurn, startTurn }) =>
        startTurn(previousTurn ?? { submissionPayload }),
    });
    const session = await runtime.createSession({
      id: "thread-1",
      threadId: "thread-1",
    });
    let turnId: string | undefined;

    try {
      await session.startTurn({
        prompt: submissionPayload.text,
        submissionPayload,
      });
    } catch (error) {
      turnId = (error as { turnId?: string }).turnId;
      expect(error).toMatchObject({ retryable: true, status: 202 });
    }
    expect(turnId).toBeDefined();

    const retried = await session.continueTurn?.({ turnId });

    expect(retried?.queuedSubmission).toEqual(queuedSubmission);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(
      JSON.parse(fetchMock.mock.calls[1]?.[1]?.body as string),
    ).toMatchObject({
      submissionPayload,
    });
  });

  it("explains oversized requests and marks them non-retryable", async () => {
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: vi
        .fn()
        .mockResolvedValue(
          new Response("Payload too large", { status: 413 }),
        ) as typeof fetch,
    });

    await expect(
      (await runtime.createSession()).startTurn({ prompt: "finish" }),
    ).rejects.toMatchObject({
      message:
        "This request exceeded the server's size limit (HTTP 413). Start a new chat or remove large attachments or references, then retry.",
      code: "http_413",
      status: 413,
      retryable: false,
    });
  });

  it("forgets turn context when endpoint setup throws", async () => {
    const fetchMock = vi.fn();
    const continuedInputs: Array<AgentChatRuntimeTurnInput | undefined> = [];
    const runtime = createHttpAgentChatRuntime({
      endpoint: ({ turn }) => {
        if (turn.prompt === "Fail before the request") {
          throw new Error("Endpoint setup failed");
        }
        return "/agent/chat";
      },
      fetch: fetchMock as typeof fetch,
      continueTurn: ({ continuation, previousTurn }) => {
        continuedInputs.push(previousTurn);
        return {
          id: continuation.turnId ?? "continued-turn",
          sessionId: "thread-1",
          events:
            (async function* (): AsyncIterable<AgentChatRuntimeEvent> {})(),
        };
      },
    });
    const session = await runtime.createSession({ id: "thread-1" });

    await expect(
      session.startTurn({
        prompt: "Fail before the request",
        queuePromotion: {
          messageId: "failed-message",
          claimId: "failed-claim",
          turnId: "failed-turn",
        },
      }),
    ).rejects.toThrow("Endpoint setup failed");

    await session.continueTurn?.({
      turnId: "failed-turn",
      prompt: "Continue the failed turn",
    });
    await session.continueTurn?.({ prompt: "Continue the latest turn" });

    expect(continuedInputs).toEqual([undefined, undefined]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("preserves setup error codes from non-streaming HTTP failures", async () => {
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              statusCode: 403,
              statusMessage: "Connect an AI provider before chatting.",
              data: { code: "AGENT_CHAT_AI_SETUP_REQUIRED" },
            }),
            { status: 403, headers: { "Content-Type": "application/json" } },
          ),
      ) as typeof fetch,
    });

    await expect(
      (await runtime.createSession({ id: "thread-1" })).startTurn({
        prompt: "Update the slide",
      }),
    ).rejects.toMatchObject({
      code: "AGENT_CHAT_AI_SETUP_REQUIRED",
      status: 403,
    });
  });

  it("maps a run-slot 409 to a retryable AgentKit busy error", async () => {
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              statusCode: 409,
              statusMessage: "Run already in progress",
              data: {
                code: "run_slot_busy",
                activeRunId: "run-active",
                submittedRunId: "run-submitted",
                retryable: true,
              },
            }),
            { status: 409, headers: { "Content-Type": "application/json" } },
          ),
      ) as typeof fetch,
    });
    let error: unknown;
    try {
      await (
        await runtime.createSession({ id: "thread-1" })
      ).startTurn({
        prompt: "Follow up while another tab is running",
      });
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(AgentKitRunSlotBusyError);
    expect(error).toMatchObject({
      code: "run_slot_busy",
      activeRunId: "run-active",
      submittedRunId: "run-submitted",
      status: 409,
      retryable: true,
    });
  });

  it("maps a top-level typed slot-busy 409 to an AgentKit busy error", async () => {
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error: "Run already in progress for this thread",
              code: "run_slot_busy",
              retryable: true,
              activeRunId: "run-active",
              submittedRunId: "run-submitted",
            }),
            { status: 409, headers: { "Content-Type": "application/json" } },
          ),
      ) as typeof fetch,
    });
    let error: unknown;
    try {
      await (
        await runtime.createSession({ id: "thread-1" })
      ).startTurn({ prompt: "A second message" });
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(AgentKitRunSlotBusyError);
    expect(error).toMatchObject({
      code: "run_slot_busy",
      status: 409,
      retryable: true,
      activeRunId: "run-active",
      submittedRunId: "run-submitted",
    });
  });

  it("maps an accepted queue submission receipt to an AgentKit busy error", async () => {
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              data: {
                code: "queued_message_already_submitted",
                submittedRunId: "run-submitted",
              },
            }),
            { status: 409, headers: { "Content-Type": "application/json" } },
          ),
      ) as typeof fetch,
    });

    await expect(
      (await runtime.createSession({ id: "thread-1" })).startTurn({
        prompt: "Reconnect to the accepted queue submission",
      }),
    ).rejects.toMatchObject({
      code: "run_slot_busy",
      submittedRunId: "run-submitted",
      status: 409,
      retryable: true,
    });
  });

  it("maps a nested error submitted-run receipt to an AgentKit busy error", async () => {
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              error: {
                code: "run_slot_busy",
                submittedRunId: "run-submitted",
                retryable: true,
              },
            }),
            { status: 409, headers: { "Content-Type": "application/json" } },
          ),
      ) as typeof fetch,
    });

    await expect(
      (await runtime.createSession({ id: "thread-1" })).startTurn({
        prompt: "Reconnect to the accepted turn",
      }),
    ).rejects.toMatchObject({
      code: "run_slot_busy",
      submittedRunId: "run-submitted",
      status: 409,
      retryable: true,
    });
  });

  it("preserves an explicit non-slot 409 that also includes an active run ID", async () => {
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              code: "revision_conflict",
              activeRunId: "run-active",
              message: "The thread revision changed",
            }),
            { status: 409, headers: { "Content-Type": "application/json" } },
          ),
      ) as typeof fetch,
    });

    await expect(
      (await runtime.createSession({ id: "thread-1" })).startTurn({
        prompt: "Keep this request visible",
      }),
    ).rejects.toMatchObject({
      code: "revision_conflict",
      activeRunId: "run-active",
      status: 409,
    });
  });

  it("lets a transport continue a paused turn with the previous input", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([{ type: "done", reason: "tool-use" }], "run-1"),
      )
      .mockResolvedValueOnce(sseResponse([{ type: "done" }], "run-2"));
    let continuedInput: AgentChatRuntimeTurnInput | undefined;
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: fetchMock as typeof fetch,
      continueTurn: ({ continuation, previousTurn, startTurn }) => {
        continuedInput = previousTurn;
        return startTurn({
          ...previousTurn,
          prompt: continuation.prompt,
        });
      },
    });
    const session = await runtime.createSession({ id: "thread-1" });
    const first = await session.startTurn({ prompt: "Start" });
    await drain(first.events);

    const second = await session.continueTurn?.({ prompt: "Continue" });
    expect(second).toBeDefined();
    await drain(second!.events);

    expect(continuedInput).toMatchObject({ prompt: "Start" });
    expect(
      JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)),
    ).toMatchObject({
      prompt: "Continue",
    });
  });

  it("preserves retryable failure context until a continuation succeeds", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "error",
            error: "Temporary failure",
            retryable: true,
          },
          { type: "done", reason: "error" },
        ]),
      )
      .mockResolvedValueOnce(
        sseResponse([{ type: "done", reason: "complete" }]),
      );
    const continuedInputs: Array<AgentChatRuntimeTurnInput | undefined> = [];
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: fetchMock as typeof fetch,
      continueTurn: ({ continuation, previousTurn, startTurn }) => {
        continuedInputs.push(previousTurn);
        if (!previousTurn) {
          return {
            id: continuation.turnId ?? "missing-previous-turn",
            sessionId: "thread-1",
            events:
              (async function* (): AsyncIterable<AgentChatRuntimeEvent> {})(),
          };
        }
        return startTurn({
          ...previousTurn,
          prompt: continuation.prompt,
        });
      },
    });
    const session = await runtime.createSession({ id: "thread-1" });
    const originalMessages: AgentChatRuntimeMessage[] = [
      {
        id: "prior-user",
        role: "user",
        content: [{ type: "text", text: "Earlier context" }],
      },
    ];
    const first = await session.startTurn({
      prompt: "Original question",
      messages: originalMessages,
      model: "agent-model",
      reasoningEffort: "high",
      temperature: 0.2,
      providerOptions: { source: "browser" },
    });
    await drain(first.events);

    const retry = await session.continueTurn?.({
      turnId: first.id,
      prompt: "Retry question",
    });
    expect(retry).toBeDefined();
    await drain(retry!.events);

    await session.continueTurn?.({
      turnId: first.id,
      prompt: "Retry again",
    });

    expect(continuedInputs[0]).toMatchObject({
      prompt: "Original question",
      messages: originalMessages,
      model: "agent-model",
      reasoningEffort: "high",
      temperature: 0.2,
      providerOptions: { source: "browser" },
    });
    expect(continuedInputs[1]).toBeUndefined();
  });

  it("uses the named turn input after another turn starts in the session", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([{ type: "done", reason: "tool-use" }]),
      )
      .mockResolvedValueOnce(
        sseResponse([{ type: "done", reason: "complete" }]),
      )
      .mockResolvedValueOnce(
        sseResponse([{ type: "done", reason: "complete" }]),
      );
    let continuationInput: AgentChatRuntimeTurnInput | undefined;
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: fetchMock as typeof fetch,
      continueTurn: ({ continuation, previousTurn, startTurn }) => {
        continuationInput = previousTurn;
        return startTurn({
          ...previousTurn,
          prompt: continuation.prompt,
        });
      },
    });
    const session = await runtime.createSession({ id: "thread-1" });
    const approvalTurn = await session.startTurn({
      prompt: "Approval prompt",
      queuePromotion: {
        messageId: "approval-message",
        claimId: "approval-claim",
        turnId: "approval-turn",
      },
      metadata: { turnOwner: "approval" },
    });
    await drain(approvalTurn.events);

    const laterTurn = await session.startTurn({
      prompt: "Queued prompt",
      queuePromotion: {
        messageId: "queued-message",
        claimId: "queued-claim",
        turnId: "queued-turn",
      },
      metadata: { turnOwner: "queued" },
    });
    await drain(laterTurn.events);

    const continuation = await session.continueTurn?.({
      turnId: approvalTurn.id,
      prompt: "Continue approval",
    });

    expect(continuationInput).toMatchObject({
      prompt: "Approval prompt",
      metadata: { turnOwner: "approval" },
    });
    expect(continuation?.id).toBe(approvalTurn.id);
    await drain(continuation!.events);
  });
});

describe("createAgentNativeChatRuntime", () => {
  it("replays a turn's reply under the same message id after a reload", async () => {
    const replyEvents = [
      { type: "text", text: "Saved prefix", seq: 1 },
      { type: "text", text: " and the rest.", seq: 2 },
      { type: "done", reason: "complete", seq: 3 },
    ];
    const assistantIds = (events: AgentChatRuntimeKnownEvent[]) =>
      events.flatMap((event) =>
        event.type === "message-start" && event.message.role === "assistant"
          ? [event.message.id]
          : [],
      );
    const firstPage = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      fetch: vi.fn(async () => sseResponse(replyEvents)) as typeof fetch,
    });
    const session = await firstPage.createSession({
      threadId: "thread-reload",
    });
    const turn = await session.startTurn({ prompt: "Write slowly" });
    const liveIds = assistantIds(await drain(turn.events));

    const reloadedPage = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      fetch: vi.fn(async () => sseResponse(replyEvents)) as typeof fetch,
    });
    if (!reloadedPage.subscribe) throw new Error("Runs are not resumable.");
    const replayIds = assistantIds(
      await drain(
        await reloadedPage.subscribe({
          sessionId: "thread-reload",
          turnId: turn.id,
          runId: "run-runtime",
          after: 0,
        }),
      ),
    );

    expect(liveIds).toHaveLength(1);
    expect(replayIds).toEqual(liveIds);
  });

  it("keeps private live output visible but excludes its turn from later prompt history", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "tool_start",
            id: "private-read",
            tool: "read-document",
            input: { query: "PRIVATE_ARGUMENT_SENTINEL" },
            omitFromPersistedHistory: true,
          },
          {
            type: "tool_done",
            id: "private-read",
            tool: "read-document",
            result: "PRIVATE_RESULT_SENTINEL",
          },
          { type: "text", text: "PRIVATE_DERIVED_SUMMARY_SENTINEL" },
          { type: "done", reason: "complete" },
        ]),
      )
      .mockResolvedValueOnce(
        sseResponse([{ type: "done", reason: "complete" }]),
      );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({ threadId: "thread-private" });
    const firstTurn = await session.startTurn({
      prompt: "Read the private doc",
    });
    const liveEvents = await drain(firstTurn.events);
    const assistantDone = liveEvents.find(
      (event) =>
        event.type === "message-done" && event.message.role === "assistant",
    );

    expect(liveEvents).toContainEqual(
      expect.objectContaining({
        type: "tool-start",
        toolCall: expect.objectContaining({
          input: { query: "PRIVATE_ARGUMENT_SENTINEL" },
          metadata: { omitFromPersistedHistory: true },
        }),
      }),
    );
    expect(liveEvents).toContainEqual(
      expect.objectContaining({
        type: "tool-done",
        resultText: "PRIVATE_RESULT_SENTINEL",
        metadata: { omitFromPersistedHistory: true },
      }),
    );
    expect(assistantDone).toMatchObject({
      message: {
        content: [
          {
            type: "text",
            text: "PRIVATE_DERIVED_SUMMARY_SENTINEL",
            omitFromPersistedHistory: true,
          },
        ],
        metadata: {
          custom: { omitFromPersistedHistory: true },
        },
      },
    });

    const privateAssistant = assistantDone;
    if (!privateAssistant || privateAssistant.type !== "message-done") {
      throw new Error("Private assistant completion was not emitted.");
    }
    await drain(
      (
        await session.startTurn({
          prompt: "Continue using the public context",
          messages: [
            {
              id: "public-user",
              role: "user",
              content: [{ type: "text", text: "PUBLIC_HISTORY_SENTINEL" }],
            },
            {
              id: "public-assistant",
              role: "assistant",
              content: [{ type: "text", text: "PUBLIC_REPLY_SENTINEL" }],
            },
            {
              ...privateAssistant.message,
              content: [
                ...privateAssistant.message.content,
                {
                  type: "tool-call",
                  toolCallId: "private-read",
                  toolName: "read-document",
                  input: { query: "PRIVATE_ARGUMENT_SENTINEL" },
                  result: "PRIVATE_RESULT_SENTINEL",
                  omitFromPersistedHistory: true,
                },
              ],
            },
            {
              id: "current-user",
              role: "user",
              content: [
                { type: "text", text: "Continue using the public context" },
              ],
            },
          ],
        })
      ).events,
    );

    const secondBody = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    const serializedHistory = JSON.stringify({
      history: secondBody.history,
      structuredHistory: secondBody.structuredHistory,
    });
    expect(serializedHistory).toContain("PUBLIC_HISTORY_SENTINEL");
    expect(serializedHistory).toContain("PUBLIC_REPLY_SENTINEL");
    expect(serializedHistory).not.toContain("PRIVATE_ARGUMENT_SENTINEL");
    expect(serializedHistory).not.toContain("PRIVATE_RESULT_SENTINEL");
    expect(serializedHistory).not.toContain("PRIVATE_DERIVED_SUMMARY_SENTINEL");
  });

  beforeEach(() => {
    resetAgentEngineReadinessForTests();
  });

  afterEach(() => {
    resetAgentEngineReadinessForTests();
    vi.useRealTimers();
  });

  it("keeps streamed tool input that arrives without a call id", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        { type: "tool_input_delta", tool: "add-slide", text: '{"deckId"' },
        { type: "tool_input_delta", tool: "add-slide", text: ':"d1"}' },
        {
          type: "tool_input_delta",
          tool: "add-slide",
          id: "call-2",
          text: "{",
        },
        { type: "tool_start", tool: "add-slide", input: { deckId: "d1" } },
        { type: "tool_done", tool: "add-slide", result: "ok" },
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({ threadId: "thread-input" });
    const turn = await session.startTurn({ prompt: "Add a slide" });
    const events = await drain(turn.events);

    const deltas = events.flatMap((event) =>
      event.type === "tool-delta"
        ? [{ id: event.toolCallId, text: event.inputTextDelta }]
        : [],
    );
    expect(deltas.map((delta) => delta.text)).toEqual([
      '{"deckId"',
      ':"d1"}',
      "{",
    ]);
    const [first, second, third] = deltas;
    expect(first?.id).toEqual(expect.any(String));
    expect(second?.id).toBe(first?.id);
    expect(third?.id).toBe("call-2");
    // The id-less input and the tool that runs from it are the same call.
    const finished = events.find((event) => event.type === "tool-done");
    expect(finished?.type === "tool-done" && finished.toolCallId).toBe(
      first?.id,
    );
  });

  it("splits the streamed reply around a message sent into the run", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "text",
          text: "Checking the deck.",
          omitFromPersistedHistory: true,
        },
        { type: "tool_start", id: "call-1", tool: "read-deck", input: {} },
        { type: "tool_done", id: "call-1", tool: "read-deck", result: "ok" },
        {
          type: "user_message",
          message: {
            id: "queued-1",
            text: "Use the blue theme",
            createdAt: "2026-10-24T10:00:05.000Z",
            attachments: [
              {
                type: "image",
                name: "ref.png",
                url: "https://files.example.test/ref.png",
                contentType: "image/png",
              },
            ],
          },
          continuationMessageId: "server-run-runtime:after:queued-1",
        },
        { type: "text", text: "Switching to blue." },
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({ threadId: "thread-steer" });
    const turn = await session.startTurn({ prompt: "Fix the deck" });
    const events = await drain(turn.events);

    const messageEvents = events.flatMap((event) =>
      event.type === "message-start" || event.type === "message-done"
        ? [{ type: event.type, id: event.message.id, role: event.message.role }]
        : event.type === "message-delta"
          ? [{ type: event.type, id: event.messageId }]
          : [],
    );
    const firstReplyId = messageEvents[0]!.id;
    expect(messageEvents).toEqual([
      { type: "message-start", id: firstReplyId, role: "assistant" },
      { type: "message-delta", id: firstReplyId },
      { type: "message-done", id: firstReplyId, role: "assistant" },
      { type: "message-start", id: "queued-1", role: "user" },
      { type: "message-done", id: "queued-1", role: "user" },
      {
        type: "message-start",
        id: "server-run-runtime:after:queued-1",
        role: "assistant",
      },
      { type: "message-delta", id: "server-run-runtime:after:queued-1" },
      {
        type: "message-done",
        id: "server-run-runtime:after:queued-1",
        role: "assistant",
      },
    ]);
    const delivered = events.find(
      (event) =>
        event.type === "message-start" && event.message.role === "user",
    );
    expect(delivered).toMatchObject({
      message: {
        content: [
          { type: "text", text: "Use the blue theme" },
          {
            type: "file",
            url: "https://files.example.test/ref.png",
            mediaType: "image/png",
            filename: "ref.png",
          },
        ],
        createdAt: "2026-10-24T10:00:05.000Z",
        status: "complete",
      },
    });
    const assistantCompletions = events.filter(
      (event) =>
        event.type === "message-done" && event.message.role === "assistant",
    );
    expect(assistantCompletions[0]).toMatchObject({
      message: {
        metadata: { custom: { omitFromPersistedHistory: true } },
      },
    });
    expect(
      events.find(
        (event) =>
          event.type === "message-delta" && event.messageId === firstReplyId,
      ),
    ).toMatchObject({
      metadata: { omitFromPersistedHistory: true },
      delta: { text: "Checking the deck." },
    });
    expect(assistantCompletions[1]).toMatchObject({
      message: {
        content: [{ text: "Switching to blue." }],
      },
    });
    expect(
      assistantCompletions[1]?.type === "message-done" &&
        assistantCompletions[1].message.metadata?.custom,
    ).not.toMatchObject({ omitFromPersistedHistory: true });
  });

  it("rejects a user_message event without its continuation id", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "user_message",
          message: { id: "queued-1", text: "Use the blue theme" },
        },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({ threadId: "thread-steer" });
    const turn = await session.startTurn({ prompt: "Fix the deck" });

    await expect(drain(turn.events)).rejects.toThrow(
      "Agent chat user_message event requires a message and a continuation id.",
    );
  });

  it("sends a continued turn's durable attachments when the turn is no longer in memory", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done", reason: "complete" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({ threadId: "thread-reload" });
    const attachment = {
      type: "image",
      name: "ad.png",
      contentType: "image/png",
      url: "https://files.example.test/ad.png",
    };

    const continuation = await session.continueTurn?.({
      turnId: "turn-before-reload",
      prompt: "Continue",
      attachments: [attachment],
    });
    await drain(continuation!.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.attachments).toEqual([attachment]);
  });

  it("keeps an empty-prompt image turn out of prior history", async () => {
    const currentImage = {
      type: "image" as const,
      alt: "reference.png",
      mediaType: "image/png",
      data: "data:image/png;base64,CURRENT_IMAGE_BYTES",
      url: "https://files.example.test/reference.png",
    };
    const requestAttachment = {
      type: "image/png",
      name: "reference.png",
      mediaType: "image/png",
      data: currentImage.data,
      url: currentImage.url,
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done", reason: "complete" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      threadId: "thread-image-only",
    });
    const turn = await session.startTurn({
      prompt: "",
      attachments: [requestAttachment],
      messages: [
        {
          id: "prior-request",
          role: "user",
          content: [{ type: "text", text: "Earlier request" }],
        },
        {
          id: "current-image",
          role: "user",
          content: [currentImage],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const structuredHistory = (body.structuredHistory ?? []) as Array<{
      content: Array<{ type: string; url?: string }>;
    }>;

    expect(body.attachments).toEqual([requestAttachment]);
    expect(body.history).toEqual([
      { role: "user", content: "Earlier request" },
    ]);
    expect(
      structuredHistory.flatMap((message) => message.content),
    ).not.toContainEqual(
      expect.objectContaining({
        type: "image-reference",
        url: currentImage.url,
      }),
    );
  });

  it("counts a repeated history image once so an older distinct image still fits", async () => {
    const olderUrl = "https://files.example.test/older.png";
    const repeatedUrl = "https://files.example.test/repeated.png";
    const imagePart = (url: string, alt: string) => ({
      type: "image" as const,
      alt,
      mediaType: "image/png",
      data: `data:image/png;base64,${alt}`,
      url,
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done", reason: "complete" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      threadId: "thread-repeated-history-images",
    });
    const turn = await session.startTurn({
      prompt: "Compare the references",
      attachments: [],
      messages: [
        {
          id: "older-image",
          role: "user",
          content: [imagePart(olderUrl, "older.png")],
        },
        ...Array.from({ length: 7 }, (_, index) => ({
          id: `repeated-image-${index}`,
          role: "user",
          content: [imagePart(repeatedUrl, `repeated-${index}.png`)],
        })),
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const references = (
      (body.structuredHistory ?? []) as Array<{
        content: Array<{ type: string; url?: string; name?: string }>;
      }>
    )
      .flatMap((message) => message.content)
      .filter((part) => part.type === "image-reference");

    expect(references).toHaveLength(2);
    expect(references).toContainEqual(
      expect.objectContaining({ url: olderUrl, name: "older.png" }),
    );
    expect(references).toContainEqual(
      expect.objectContaining({ url: repeatedUrl, name: "repeated-6.png" }),
    );
  });

  it("does not replay a current image in approval continuation history", async () => {
    const imageUrl = "https://files.example.test/reference.png";
    const currentImage = {
      type: "image" as const,
      alt: "reference.png",
      mediaType: "image/png",
      data: "data:image/png;base64,APPROVAL_IMAGE_BYTES",
      url: imageUrl,
    };
    const requestAttachment = {
      type: "image/png",
      name: "reference.png",
      mediaType: "image/png",
      data: currentImage.data,
      url: `${imageUrl}?token=fixture#download`,
    };
    const approvalKey = "publish-release:{}";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "tool_start",
            id: "call-continue-image",
            tool: "publish-release",
            input: {},
          },
          {
            type: "approval_required",
            tool: "publish-release",
            input: {},
            approvalKey,
            toolCallId: "call-continue-image",
          },
          {
            type: "tool_done",
            id: "call-continue-image",
            tool: "publish-release",
            result: "Awaiting approval.",
            approvalPause: true,
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-approval-image-history",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-approval-image-history",
      threadId: "thread-approval-image-history",
    });
    const first = await session.startTurn({
      prompt: "Review this image before publishing.",
      submissionPayload: {
        id: "submission-image-approval",
        threadId: "thread-approval-image-history",
        text: "Review this image before publishing.",
      },
      attachments: [requestAttachment],
      messages: [
        {
          id: "originating-image",
          role: "user",
          content: [currentImage],
        },
        {
          id: "latest-assistant-history",
          role: "assistant",
          content: [{ type: "text", text: "Preparing the release." }],
        },
      ],
    });
    await drain(first.events);

    const continuation = await session.continueTurn?.({
      turnId: first.id,
      approval: { id: approvalKey, approved: true },
    });
    expect(continuation).toBeDefined();
    await drain(continuation!.events);

    for (const call of fetchMock.mock.calls) {
      const body = JSON.parse(String(call[1]?.body));
      const historyText = JSON.stringify(body.history ?? []);
      const structuredHistory = JSON.stringify(body.structuredHistory ?? []);

      expect(body.attachments).toEqual([requestAttachment]);
      expect(body.history).toContainEqual({
        role: "assistant",
        content: "Preparing the release.",
      });
      expect(historyText).not.toContain("[attached: reference.png");
      expect(structuredHistory).not.toContain("image-reference");
      expect(structuredHistory).not.toContain(imageUrl);
    }

    const continuationBody = JSON.parse(
      String(fetchMock.mock.calls[1]?.[1]?.body),
    );
    const initialBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    // The payload's `id` is no longer forwarded verbatim: it is derived from the body's
    // message id, because the server rejects a start whose payload id differs from the
    // body's agentKitMessageId ("submissionPayload does not match this message",
    // production-agent.ts). This fixture used to store an unrelated id
    // ("submission-image-approval"), which is precisely the disagreement the derivation
    // removes; threadId and text are unchanged, and the derivation itself is pinned in
    // submission-payload-derivation.spec.ts.
    expect(initialBody.submissionPayload).toEqual({
      id: initialBody.agentKitMessageId,
      threadId: "thread-approval-image-history",
      text: "Review this image before publishing.",
    });
    expect(initialBody.agentKitMessageId).toBeTypeOf("string");
    expect(continuationBody.message).toBe(
      APPROVED_TOOL_CALL_ALREADY_RAN_PROMPT,
    );
    expect(continuationBody).not.toHaveProperty("submissionPayload");
    expect(continuationBody.approvedToolCalls).toEqual([approvalKey]);
  });

  it("keeps the original request context when a run-timeout stream closes without done", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([{ type: "auto_continue", reason: "run_timeout" }]),
      )
      .mockResolvedValueOnce(
        sseResponse([{ type: "done", reason: "complete" }]),
      );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      threadId: "thread-timeout-context",
    });
    const originalMessages: AgentChatRuntimeMessage[] = [
      {
        id: "prior-user",
        role: "user",
        content: [{ type: "text", text: "Earlier context" }],
      },
    ];
    const first = await session.startTurn({
      prompt: "Original request",
      messages: originalMessages,
      metadata: { source: "browser" },
    });
    const firstEvents = await drain(first.events);

    expect(firstEvents).toMatchObject([{ type: "continuation" }]);
    expect(firstEvents.some((event) => event.type === "done")).toBe(false);

    const continuation = await session.continueTurn?.({
      turnId: first.id,
      prompt: "Continue after the time limit",
    });
    expect(continuation).toBeDefined();
    await drain(continuation!.events);

    const continuationRequest = JSON.parse(
      String(fetchMock.mock.calls[1]?.[1]?.body),
    );
    expect(continuationRequest).toMatchObject({
      message: "Continue after the time limit",
      threadId: "thread-timeout-context",
      turnId: first.id,
      history: [{ role: "user", content: "Earlier context" }],
      metadata: { source: "browser" },
    });
  });

  it("sends the browser analytics session with agent-run requests", async () => {
    const storage = new Map<string, string>([
      ["agent-native.session_id", "browser-session-42"],
      ["agent-native.session_last_activity", String(Date.now())],
    ]);
    vi.stubGlobal("window", {
      location: {
        href: "https://app.example.test/chat",
        origin: "https://app.example.test",
      },
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
      },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    try {
      const apiUrl = "/_agent-native/agent-chat";
      const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes("/agent-engine/status")
          ? jsonResponse({ configured: true, chatEligible: true })
          : sseResponse([{ type: "done" }]),
      );
      const runtime = createAgentNativeChatRuntime({
        apiUrl,
        fetch: fetchMock as typeof fetch,
      });
      const session = await runtime.createSession();
      await drain(
        (await session.startTurn({ prompt: "Create a slide" })).events,
      );

      expect(
        new Headers(
          fetchMock.mock.calls.find(([input]) => String(input) === apiUrl)?.[1]
            ?.headers,
        ).get("x-agent-native-session-id"),
      ).toBe("browser-session-42");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("omits the browser analytics session from cross-origin agent chat requests", async () => {
    const storage = new Map<string, string>([
      ["agent-native.session_id", "browser-session-42"],
      ["agent-native.session_last_activity", String(Date.now())],
    ]);
    vi.stubGlobal("window", {
      location: {
        href: "https://app.example.test/chat",
        origin: "https://app.example.test",
      },
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
      },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    try {
      const apiUrl = "https://chat.example.test/_agent-native/agent-chat";
      const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes("/agent-engine/status")
          ? jsonResponse({ configured: true, chatEligible: true })
          : sseResponse([{ type: "done" }]),
      );
      const runtime = createAgentNativeChatRuntime({
        apiUrl,
        fetch: fetchMock as typeof fetch,
      });
      const session = await runtime.createSession();
      await drain(
        (await session.startTurn({ prompt: "Create a slide" })).events,
      );

      const chatRequest = fetchMock.mock.calls.find(
        ([input]) => String(input) === apiUrl,
      )?.[1];
      expect(
        new Headers(chatRequest?.headers).get("x-agent-native-session-id"),
      ).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("sends the browser's time zone with a chat turn", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
      String(input).includes("/agent-engine/status")
        ? jsonResponse({ configured: true, chatEligible: true })
        : sseResponse([{ type: "done" }]),
    );
    const apiUrl = "/_agent-native/agent-chat";
    const runtime = createAgentNativeChatRuntime({
      apiUrl,
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession();
    await drain(
      (await session.startTurn({ prompt: "When is my next meeting?" })).events,
    );

    const chatRequest = fetchMock.mock.calls.find(
      ([input]) => String(input) === apiUrl,
    )?.[1];
    expect(new Headers(chatRequest?.headers).get("x-user-timezone")).toBe(
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
  });

  it("checks AI readiness before posting a new turn", async () => {
    resetAgentEngineReadinessForTests();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes("/_agent-native/agent-engine/status")) {
        return jsonResponse({ configured: false, chatEligible: false });
      }
      return sseResponse([{ type: "done" }]);
    });
    const runtime = createAgentNativeChatRuntimeImpl({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-readiness-gate",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession();

    await expect(
      session.startTurn({ prompt: "Blocked" }),
    ).rejects.toBeInstanceOf(AgentChatAiSetupRequiredError);
    // A definitive answer is one probe: only an unanswered probe is retried
    //.
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "/_agent-native/agent-engine/status",
    );
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url).includes("/_agent-native/agent-chat") &&
          (init?.method ?? "GET") === "POST",
      ),
    ).toBe(false);
  });

  it("waits for a pending readiness probe before posting a new turn", async () => {
    resetAgentEngineReadinessForTests();
    let resolveStatus!: (response: Response) => void;
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      if (String(input).includes("/_agent-native/agent-engine/status")) {
        return new Promise<Response>((resolve) => {
          resolveStatus = resolve;
        });
      }
      return Promise.resolve(sseResponse([{ type: "done" }]));
    });
    const apiUrl = "/_agent-native/agent-chat";
    const runtime = createAgentNativeChatRuntimeImpl({
      apiUrl,
      threadId: "thread-readiness-pending",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession();
    const turnPromise = session.startTurn({ prompt: "Wait for setup" });

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "/_agent-native/agent-engine/status",
    );
    expect(fetchMock.mock.calls.some(([url]) => String(url) === apiUrl)).toBe(
      false,
    );

    resolveStatus(jsonResponse({ configured: true, chatEligible: true }));
    const turn = await turnPromise;
    await drain(turn.events);

    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      expect.stringContaining("/_agent-native/agent-engine/status"),
      apiUrl,
    ]);
  });

  it("keeps asynchronous auth headers inside the runtime readiness deadline", async () => {
    vi.useFakeTimers();
    let resolveHeaders!: (value: HeadersInit) => void;
    const pendingHeaders = new Promise<HeadersInit>((resolve) => {
      resolveHeaders = resolve;
    });
    const headers = vi.fn(() => pendingHeaders);
    const fetchMock = vi.fn(async () => sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntimeImpl({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-readiness-headers-timeout",
      headers,
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession();
    const turn = session.startTurn({ prompt: "Wait for auth headers" });
    const blockedTurn = expect(turn).rejects.toMatchObject({
      name: AgentChatAiSetupRequiredError.name,
      state: "unavailable",
    });

    await vi.advanceTimersByTimeAsync(15_000);
    await blockedTurn;

    expect(headers).toHaveBeenCalledOnce();
    expect(fetchMock).not.toHaveBeenCalled();
    resolveHeaders({ Authorization: "Bearer test" });
  });

  it("blocks a new turn when the readiness route returns 503", async () => {
    resetAgentEngineReadinessForTests();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes("/_agent-native/agent-engine/status")) {
        return new Response("Unavailable", { status: 503 });
      }
      return sseResponse([{ type: "done" }]);
    });
    const runtime = createAgentNativeChatRuntimeImpl({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-readiness-unavailable",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession();

    await expect(
      session.startTurn({ prompt: "Do not send while unavailable" }),
    ).rejects.toMatchObject({
      name: "AgentChatAiSetupRequiredError",
      state: "unavailable",
    });
    // Still blocked: the probe retries a bounded number of times and a
    // sustained 503 is still an outage, and every probe
    // went to the readiness route.
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(3);
    for (const call of fetchMock.mock.calls) {
      expect(String(call[0])).toContain("/_agent-native/agent-engine/status");
    }
  });

  it("bounds asynchronous auth-header resolution and permits a later retry", async () => {
    let resolvePendingHeaders!: (value: HeadersInit) => void;
    const pendingHeaders = new Promise<HeadersInit>((resolve) => {
      resolvePendingHeaders = resolve;
    });
    const headers = vi.fn(() => pendingHeaders);
    const fetchMock = vi.fn(async () =>
      jsonResponse({ configured: true, chatEligible: true }),
    );
    const source = {
      statusUrl: "/_agent-native/agent-engine/status",
      fetch: fetchMock as typeof fetch,
      headers,
    };

    await expect(
      requireAgentEngineConfiguredForDispatch({ source, timeoutMs: 20 }),
    ).rejects.toMatchObject({
      name: "AgentChatAiSetupRequiredError",
      state: "unavailable",
    });
    expect(fetchMock).not.toHaveBeenCalled();

    resolvePendingHeaders({ Authorization: "Bearer test" });
    await requireAgentEngineConfiguredForDispatch({ source, timeoutMs: 100 });
    expect(headers).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("sends prior tool activity as structured history without duplicating the current prompt", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-history",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession();
    const messages: AgentChatRuntimeMessage[] = [
      {
        id: "user-old",
        role: "user",
        content: [{ type: "text", text: "Search the project brief" }],
      },
      {
        id: "assistant-1",
        role: "assistant",
        content: [
          { type: "text", text: "I retrieved the document." },
          {
            type: "tool-call",
            toolCallId: "call-document",
            toolName: "get_document",
            input: { documentId: "doc-1" },
          },
          {
            type: "tool-result",
            toolCallId: "call-document",
            toolName: "get_document",
            result: "Document title: Project Brief",
          },
          { type: "text", text: "The document title is Project Brief." },
          {
            type: "tool-call",
            toolCallId: "call-search",
            toolName: "docs-search",
            input: { query: "project brief" },
          },
          {
            type: "tool-result",
            toolCallId: "call-search",
            toolName: "docs-search",
            result: "Partial search results",
            resultText: "Tool error: Provider timed out.",
            isError: true,
          },
          {
            type: "tool-call",
            toolCallId: "call-large-input",
            toolName: "docs-search",
            inputText:
              "Tool input omitted from history because it exceeds 64 KiB.",
          },
          {
            type: "tool-result",
            toolCallId: "call-large-input",
            toolName: "docs-search",
            result: "Search completed.",
          },
        ],
      },
      {
        id: "user-current",
        role: "user",
        content: [{ type: "text", text: "Which tools did you call?" }],
      },
    ];

    const turn = await session.startTurn({
      prompt: "Which tools did you call?",
      messages,
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.structuredHistory).toEqual([
      {
        role: "user",
        content: [{ type: "text", text: "Search the project brief" }],
      },
      {
        role: "assistant",
        content: [
          { type: "text", text: "I retrieved the document." },
          {
            type: "tool-call",
            id: "call-document",
            name: "get_document",
            input: { documentId: "doc-1" },
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "call-document",
            toolName: "get_document",
            content: "Document title: Project Brief",
          },
        ],
      },
      {
        role: "assistant",
        content: [
          { type: "text", text: "The document title is Project Brief." },
          {
            type: "tool-call",
            id: "call-search",
            name: "docs-search",
            input: { query: "project brief" },
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "call-search",
            toolName: "docs-search",
            content: "Partial search results\nTool error: Provider timed out.",
            isError: true,
          },
        ],
      },
      {
        role: "assistant",
        content: [
          {
            type: "text",
            text: "Tool input omitted from history because it exceeds 64 KiB.",
          },
          {
            type: "tool-call",
            id: "call-large-input",
            name: "docs-search",
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "call-large-input",
            toolName: "docs-search",
            content: "Search completed.",
          },
        ],
      },
    ]);
    expect(body.structuredHistory).not.toContainEqual(
      expect.objectContaining({
        content: expect.arrayContaining([
          expect.objectContaining({
            text: "Which tools did you call?",
          }),
        ]),
      }),
    );
  });

  it("excludes the current prompt when a synthetic tool-history notice follows it", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-tool-history-omission-prompt-boundary",
      fetch: fetchMock as typeof fetch,
    });
    const prompt = "Which tools did you call?";
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt,
      messages: [
        {
          id: "user-prior",
          role: "user",
          content: [{ type: "text", text: "Search the project brief" }],
        },
        {
          id: "assistant-tools",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-document",
              toolName: "get_document",
              input: { documentId: "doc-1" },
            },
          ],
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: prompt }],
        },
        {
          id: "agentkit-tool-history-omission",
          role: "assistant",
          content: [
            {
              type: "text",
              text: "Some tool-call history was omitted to keep the added history under 256 KiB and 64 calls.",
            },
          ],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.history).not.toContainEqual(
      expect.objectContaining({ content: prompt }),
    );
    expect(body.structuredHistory).not.toContainEqual(
      expect.objectContaining({
        content: expect.arrayContaining([
          expect.objectContaining({ type: "text", text: prompt }),
        ]),
      }),
    );
  });

  it("excludes the current prompt after trailing assistant messages", async () => {
    const prompt = "Summarize the uploaded reference.";
    const imageUrl = "https://files.example.test/current-reference.png";
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-current-prompt-after-assistant-tail",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt,
      messages: [
        {
          id: "user-prior",
          role: "user",
          content: [{ type: "text", text: "Review the project brief." }],
        },
        {
          id: "user-current",
          role: "user",
          content: [
            { type: "text", text: prompt },
            {
              type: "image",
              alt: "current-reference.png",
              mediaType: "image/png",
              data: "data:image/png;base64,CURRENT_IMAGE_BYTES",
              url: imageUrl,
            },
          ],
        },
        {
          id: "assistant-continuation-1",
          role: "assistant",
          content: [{ type: "text", text: "I am checking the reference." }],
        },
        {
          id: "assistant-continuation-2",
          role: "assistant",
          content: [{ type: "text", text: "The review is ready." }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const history = JSON.stringify({
      history: body.history,
      structuredHistory: body.structuredHistory,
    });
    expect(history).toContain("Review the project brief.");
    expect(history).toContain("I am checking the reference.");
    expect(history).not.toContain(prompt);
    expect(history).not.toContain(imageUrl);
    expect(history).not.toContain("CURRENT_IMAGE_BYTES");
  });

  it("keeps failed turns out of history only when their run never started", async () => {
    const prompt = "Continue with a new request.";
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-unstarted-failure-history",
      fetch: fetchMock as typeof fetch,
    });
    const refusedMetadata = {
      custom: { [RUN_NOT_STARTED_METADATA_KEY]: true },
    };
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt,
      messages: [
        {
          id: "failed-start-user",
          role: "user",
          status: "error",
          content: [{ type: "text", text: "This request never started." }],
        },
        {
          id: "refused-user",
          role: "user",
          status: "complete",
          metadata: refusedMetadata,
          content: [{ type: "text", text: "This request was refused." }],
        },
        {
          id: "refused-assistant",
          role: "assistant",
          status: "error",
          metadata: refusedMetadata,
          content: [{ type: "text", text: "Chat setup is required." }],
        },
        {
          id: "started-user",
          role: "user",
          status: "complete",
          content: [
            { type: "text", text: "This request did start." },
            {
              type: "image",
              alt: "reference.png",
              mediaType: "image/png",
              url: "https://files.example.test/reference.png",
            },
          ],
        },
        {
          id: "started-assistant",
          role: "assistant",
          status: "error",
          content: [{ type: "text", text: "It returned a partial answer." }],
        },
        {
          id: "current-user",
          role: "user",
          status: "complete",
          content: [{ type: "text", text: prompt }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.history).toEqual([
      {
        role: "user",
        content:
          "This request did start.\n[attached: reference.png image/png https://files.example.test/reference.png]",
      },
      { role: "assistant", content: "It returned a partial answer." },
    ]);
    const structuredHistory = JSON.stringify(body.structuredHistory);
    expect(structuredHistory).toContain("This request did start.");
    expect(structuredHistory).toContain("It returned a partial answer.");
    expect(structuredHistory).toContain(
      "https://files.example.test/reference.png",
    );
    expect(structuredHistory).not.toContain("This request never started.");
    expect(structuredHistory).not.toContain("This request was refused.");
    expect(structuredHistory).not.toContain("Chat setup is required.");
  });

  it("keeps tool truncation boundaries aligned after filtering an unstarted turn", async () => {
    const prompt = "Continue the review.";
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-filtered-tool-history-boundary",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt,
      messages: [
        {
          id: "failed-start-user",
          role: "user",
          status: "error",
          content: [{ type: "text", text: "This request never started." }],
        },
        {
          id: "old-tool-call",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "old-boundary-call",
              toolName: "lookup",
              input: { query: "prior context" },
            },
          ],
        },
        {
          id: "newer-tool-result",
          role: "assistant",
          content: [
            {
              type: "tool-result",
              toolCallId: "old-boundary-call",
              toolName: "lookup",
              result: "ORPHAN_RESULT_MUST_BE_OMITTED",
            },
          ],
        },
        ...Array.from({ length: 1_023 }, (_, index) => ({
          id: `assistant-tail-${index}`,
          role: "assistant" as const,
          content: [],
        })),
        {
          id: "current-user",
          role: "user",
          content: [{ type: "text", text: prompt }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.structuredHistory).toBeDefined();
    const structuredHistory = JSON.stringify(body.structuredHistory);
    expect(structuredHistory).not.toContain("ORPHAN_RESULT_MUST_BE_OMITTED");
    expect(structuredHistory).not.toContain("old-boundary-call");
    expect(structuredHistory).not.toContain("This request never started.");
    expect(structuredHistory).not.toContain(prompt);
  });

  it("omits repeated current message IDs without dropping a prior identical ask", async () => {
    const prompt = "Repeat this question exactly.";
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-repeated-current-message-id",
      fetch: fetchMock as typeof fetch,
    });
    const currentMessage: AgentChatRuntimeMessage = {
      id: "user-current",
      role: "user",
      content: [
        { type: "text", text: prompt },
        { type: "data", data: { nested: { values: [1, "two"] } } },
      ],
    };
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt,
      messages: [
        {
          id: "user-prior",
          role: "user",
          content: [{ type: "text", text: prompt }],
        },
        {
          id: "assistant-prior",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-prior",
              toolName: "get_document",
              input: { documentId: "doc-1" },
            },
          ],
        },
        currentMessage,
        {
          ...currentMessage,
          content: JSON.parse(JSON.stringify(currentMessage.content)),
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.history).toEqual([{ role: "user", content: prompt }]);
    const structuredHistory = body.structuredHistory as Array<{
      content: Array<{ text?: string; type?: string }>;
    }>;
    expect(
      structuredHistory
        .flatMap((message) => message.content)
        .filter((part) => part.type === "text" && part.text === prompt),
    ).toHaveLength(1);
  });

  it("preserves distinct user content sharing the current message ID", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-colliding-user-ids",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Current question",
      messages: [
        {
          id: "shared-id",
          role: "user",
          content: [{ type: "text", text: "Prior question" }],
        },
        {
          id: "assistant-prior",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "prior-call",
              toolName: "get_document",
              input: { documentId: "doc-1" },
            },
          ],
        },
        {
          id: "shared-id",
          role: "user",
          content: [{ type: "text", text: "Current question" }],
        },
      ],
    });
    await drain(turn.events);
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.history).toEqual([{ role: "user", content: "Prior question" }]);
    expect(body.structuredHistory).toContainEqual({
      role: "user",
      content: [{ type: "text", text: "Prior question" }],
    });
  });

  it("preserves different attachments under a shared user message ID", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-colliding-attachment-ids",
      fetch: fetchMock as typeof fetch,
    });
    const priorUrl = "https://files.example.test/prior.png";
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Review this image",
      messages: [
        {
          id: "shared-id",
          role: "user",
          content: [
            { type: "text", text: "Review this image" },
            { type: "image", url: priorUrl },
          ],
        },
        {
          id: "shared-id",
          role: "user",
          content: [
            { type: "text", text: "Review this image" },
            { type: "image", url: "https://files.example.test/current.png" },
          ],
        },
      ],
    });
    await drain(turn.events);
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.history).toHaveLength(1);
    expect(body.history[0].content).toContain(priorUrl);
    expect(JSON.stringify(body.structuredHistory)).toContain(priorUrl);
  });

  it.each(["different", "cyclic", "deep"])(
    "retains same-ID content when nested equivalence is not proven (%s)",
    async (kind) => {
      let priorData: Record<string, unknown> = { value: "prior" };
      let currentData: Record<string, unknown> = { value: "current" };
      if (kind === "cyclic") {
        priorData.value = "same";
        currentData.value = "same";
        priorData.self = priorData;
        currentData.self = currentData;
      } else if (kind === "deep") {
        priorData = { value: "same" };
        currentData = { value: "same" };
        for (let index = 0; index < 80; index++) {
          priorData = { nested: priorData };
          currentData = { nested: currentData };
        }
      }
      const fetchMock = vi
        .fn()
        .mockResolvedValue(sseResponse([{ type: "done" }]));
      const runtime = createAgentNativeChatRuntime({
        apiUrl: "/_agent-native/agent-chat",
        threadId: "thread-nested-equivalence-boundary",
        fetch: fetchMock as typeof fetch,
      });
      const turn = await (
        await runtime.createSession()
      ).startTurn({
        prompt: "Current question",
        messages: [
          {
            id: "shared-id",
            role: "user",
            content: [
              { type: "text", text: "Current question" },
              { type: "data", data: priorData },
            ],
          },
          {
            id: "shared-id",
            role: "user",
            content: [
              { type: "text", text: "Current question" },
              { type: "data", data: currentData },
            ],
          },
        ],
      });
      await drain(turn.events);
      const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
      expect(body.history).toEqual([
        { role: "user", content: "Current question" },
      ]);
    },
  );

  it.each([undefined, "", " "])(
    "preserves prior user turns without a stable ID (%s)",
    async (id) => {
      const fetchMock = vi
        .fn()
        .mockResolvedValue(sseResponse([{ type: "done" }]));
      const runtime = createAgentNativeChatRuntime({
        apiUrl: "/_agent-native/agent-chat",
        threadId: "thread-missing-current-id",
        fetch: fetchMock as typeof fetch,
      });
      const turn = await (
        await runtime.createSession()
      ).startTurn({
        prompt: "Current question",
        messages: [
          {
            id: id as unknown as string,
            role: "user",
            content: [{ type: "text", text: "Prior question" }],
          },
          {
            id: id as unknown as string,
            role: "user",
            content: [{ type: "text", text: "Current question" }],
          },
        ],
      });
      await drain(turn.events);
      const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
      expect(body.history).toEqual([
        { role: "user", content: "Prior question" },
      ]);
    },
  );

  it("keeps structured history after an assistant tail longer than its scan limit", async () => {
    const prompt = "Use the final review summary.";
    const assistantTail = Array.from({ length: 1_025 }, (_, index) => ({
      id: `assistant-tail-${index}`,
      role: "assistant" as const,
      content: [
        { type: "text" as const, text: `Assistant tail note ${index}.` },
      ],
    }));
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-long-assistant-tail-structured-history",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt,
      messages: [
        {
          id: "user-prior",
          role: "user",
          content: [{ type: "text", text: "Review the project brief." }],
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: prompt }],
        },
        ...assistantTail,
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const structuredHistory = body.structuredHistory as Array<{
      content: Array<{ type: string; text?: string }>;
    }>;
    const historyText = structuredHistory
      .flatMap((message) => message.content)
      .filter((part) => part.type === "text")
      .map((part) => part.text ?? "")
      .join("\n");

    expect(historyText).toContain("Assistant tail note 1024.");
    expect(historyText).not.toContain(prompt);
  });

  it("does not pin the current prompt when a system tail hides its position", async () => {
    const prompt = "Use the final review summary.";
    const systemTail = Array.from({ length: 1_025 }, (_, index) => ({
      id: `system-tail-${index}`,
      role: "system" as const,
      content: [
        { type: "text" as const, text: `System context note ${index}.` },
      ],
    }));
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-long-system-tail-structured-history",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt,
      messages: [
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: prompt }],
        },
        ...systemTail,
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const structuredHistory = body.structuredHistory as Array<{
      content: Array<{ type: string; text?: string }>;
    }>;
    const historyText = structuredHistory
      .flatMap((message) => message.content)
      .filter((part) => part.type === "text")
      .map((part) => part.text ?? "")
      .join("\n");

    expect(historyText).not.toContain(prompt);
  });

  it("keeps assistant conclusion text after its tool result", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-tool-result-conclusion-order",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "What did the search find?",
      messages: [
        {
          id: "assistant-completed-tool",
          role: "assistant",
          content: [
            { type: "text", text: "I will search." },
            {
              type: "tool-call",
              toolCallId: "call-search",
              toolName: "search",
              input: { query: "release" },
            },
            {
              type: "tool-result",
              toolCallId: "call-search",
              toolName: "search",
              result: "The release is ready.",
            },
            { type: "text", text: "The release is ready to publish." },
          ],
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "What did the search find?" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.structuredHistory).toEqual([
      {
        role: "assistant",
        content: [
          { type: "text", text: "I will search." },
          {
            type: "tool-call",
            id: "call-search",
            name: "search",
            input: { query: "release" },
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "call-search",
            toolName: "search",
            content: "The release is ready.",
          },
        ],
      },
      {
        role: "assistant",
        content: [{ type: "text", text: "The release is ready to publish." }],
      },
    ]);
  });

  it("bounds non-serializable tool inputs and results in structured history", async () => {
    const cyclicInput: Record<string, unknown> = {};
    cyclicInput.self = cyclicInput;
    const cyclicResult: Record<string, unknown> = {};
    cyclicResult.self = cyclicResult;
    const oversizedInput = "x".repeat(64 * 1024);
    const oversizedResult = "y".repeat(64 * 1024 + 1);
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-non-serializable-history",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession();
    const turn = await session.startTurn({
      prompt: "Continue",
      messages: [
        {
          id: "assistant-tools",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-cyclic-input",
              toolName: "cyclic-input",
              input: cyclicInput,
            },
            {
              type: "tool-call",
              toolCallId: "call-bigint-input",
              toolName: "bigint-input",
              input: 1n,
            },
            {
              type: "tool-call",
              toolCallId: "call-oversized-input",
              toolName: "oversized-input",
              input: oversizedInput,
            },
            {
              type: "tool-result",
              toolCallId: "call-cyclic-result",
              result: cyclicResult,
              resultText: "The cyclic tool result was omitted.",
            },
            {
              type: "tool-result",
              toolCallId: "call-bigint-result",
              result: 1n,
              resultText: "x".repeat(4 * 1024 + 1),
            },
            {
              type: "tool-result",
              toolCallId: "call-oversized-result",
              result: oversizedResult,
              resultText: "The result exceeded the per-value size limit.",
            },
          ],
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "Continue" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.structuredHistory).toEqual([
      {
        role: "assistant",
        content: [
          {
            type: "text",
            text: "Tool input omitted from history because it could not be serialized.",
          },
          { type: "tool-call", id: "call-cyclic-input", name: "cyclic-input" },
          {
            type: "text",
            text: "Tool input omitted from history because it could not be serialized.",
          },
          { type: "tool-call", id: "call-bigint-input", name: "bigint-input" },
          {
            type: "text",
            text: "Tool input omitted from history because it exceeds 64 KiB.",
          },
          {
            type: "tool-call",
            id: "call-oversized-input",
            name: "oversized-input",
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "call-cyclic-result",
            content:
              "Tool result omitted from history because it could not be serialized.\nThe cyclic tool result was omitted.",
          },
          {
            type: "tool-result",
            toolCallId: "call-bigint-result",
            content:
              "Tool result omitted from history because it could not be serialized.",
          },
          {
            type: "tool-result",
            toolCallId: "call-oversized-result",
            content:
              "Tool result omitted from history because it exceeds 64 KiB.\nThe result exceeded the per-value size limit.",
          },
        ],
      },
    ]);
  });

  it("stops serializing nested tool values when they exceed 64 KiB", async () => {
    let inputTailRead = false;
    let resultTailRead = false;
    const nestedInput: Record<string, unknown> = {
      nested: { values: Array.from({ length: 20_000 }, (_, index) => index) },
    };
    Object.defineProperty(nestedInput, "late", {
      enumerable: true,
      get() {
        inputTailRead = true;
        return "late input";
      },
    });
    const nestedResult: Record<string, unknown> = {
      nested: { values: Array.from({ length: 20_000 }, (_, index) => index) },
    };
    Object.defineProperty(nestedResult, "late", {
      enumerable: true,
      get() {
        resultTailRead = true;
        return "late result";
      },
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-bounded-json-serialization",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue",
      messages: [
        {
          id: "assistant-tools",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-large-nested-input",
              toolName: "search",
              input: nestedInput,
            },
            {
              type: "tool-result",
              toolCallId: "call-large-nested-result",
              result: nestedResult,
              resultText: "Bounded result summary.",
            },
          ],
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "Continue" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const parts = (
      body.structuredHistory as Array<{
        content: Array<{ type: string; text?: string; content?: string }>;
      }>
    ).flatMap((message) => message.content);

    expect(inputTailRead).toBe(false);
    expect(resultTailRead).toBe(false);
    expect(parts).toContainEqual({
      type: "text",
      text: "Tool input omitted from history because it exceeds 64 KiB.",
    });
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "tool-result",
        content:
          "Tool result omitted from history because it exceeds 64 KiB.\nBounded result summary.",
      }),
    );
  });

  it("measures escaped JSON bytes for tool input and result strings", async () => {
    const escapeHeavy = "\u0001".repeat(11 * 1024);
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-escaped-json-value-cap",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue",
      messages: [
        {
          id: "assistant-tools",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-escaped-input",
              toolName: "search",
              input: escapeHeavy,
            },
            {
              type: "tool-result",
              toolCallId: "call-escaped-result",
              result: escapeHeavy,
            },
          ],
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "Continue" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const parts = (
      body.structuredHistory as Array<{
        content: Array<{ type: string; text?: string; content?: string }>;
      }>
    ).flatMap((message) => message.content);

    expect(parts).toContainEqual({
      type: "text",
      text: "Tool input omitted from history because it exceeds 64 KiB.",
    });
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "tool-result",
        content: "Tool result omitted from history because it exceeds 64 KiB.",
      }),
    );
  });

  it("bounds omitted-property and deeply nested tool serialization work", async () => {
    let latePropertyRead = false;
    const omittedProperties: Record<string, unknown> = {};
    for (let index = 0; index < 40_000; index++) {
      const value = index % 3;
      omittedProperties[`omitted-${index}`] =
        value === 0 ? undefined : value === 1 ? () => undefined : Symbol();
    }
    Object.defineProperty(omittedProperties, "late", {
      enumerable: true,
      get() {
        latePropertyRead = true;
        return "late value";
      },
    });
    const objectKeys = Object.keys;
    const objectKeysSpy = vi.spyOn(Object, "keys");
    objectKeysSpy.mockImplementation((value: object) => {
      if (value === omittedProperties) {
        throw new Error("Object.keys must not materialize bounded input keys");
      }
      return objectKeys(value);
    });

    let deeplyNested: unknown = "leaf";
    for (let index = 0; index < 600; index++) {
      deeplyNested = { child: deeplyNested };
    }
    let toJSONReceiver: unknown;
    const toJSON = Object.assign(
      function (this: unknown) {
        toJSONReceiver = this;
        return { serialized: true };
      },
      {
        call: () => {
          throw new Error("toJSON.call must not be invoked");
        },
      },
    );
    const functionWithToJSON = Object.assign(() => undefined, { toJSON });

    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-bounded-serialization-work",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue",
      messages: [
        {
          id: "assistant-tools",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-many-omissions",
              toolName: "search",
              input: omittedProperties,
            },
            {
              type: "tool-call",
              toolCallId: "call-deep-value",
              toolName: "search",
              input: deeplyNested,
            },
            {
              type: "tool-call",
              toolCallId: "call-function-to-json",
              toolName: "search",
              input: functionWithToJSON,
            },
          ],
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "Continue" }],
        },
      ],
    });
    try {
      await drain(turn.events);
    } finally {
      objectKeysSpy.mockRestore();
    }

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const parts = (
      body.structuredHistory as Array<{
        content: Array<{
          type: string;
          id?: string;
          input?: unknown;
          text?: string;
        }>;
      }>
    ).flatMap((message) => message.content);

    expect(latePropertyRead).toBe(false);
    expect(toJSONReceiver).toBe(functionWithToJSON);
    expect(
      parts.filter(
        (part) =>
          part.text ===
          "Tool input omitted from history because serialization exceeded its work limit.",
      ),
    ).toHaveLength(2);
    expect(parts).toContainEqual({
      type: "tool-call",
      id: "call-function-to-json",
      name: "search",
      input: { serialized: true },
    });
  });

  it("reads each enumerable proxy property once like JSON.stringify", async () => {
    let descriptorReads = 0;
    const proxyInput = new Proxy(
      {},
      {
        ownKeys: () => ["value"],
        getOwnPropertyDescriptor: (_target, key) => {
          if (key !== "value") return undefined;
          descriptorReads++;
          return descriptorReads === 1
            ? { configurable: true, enumerable: true, value: 1, writable: true }
            : undefined;
        },
        get: (_target, key) => (key === "value" ? 1 : undefined),
      },
    );
    const expected = JSON.stringify(proxyInput);
    descriptorReads = 0;

    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-proxy-tool-history",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue",
      messages: [
        {
          id: "assistant-tools",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-proxy-input",
              toolName: "search",
              input: proxyInput,
            },
          ],
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "Continue" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const toolCall = (
      body.structuredHistory as Array<{
        content: Array<{ type: string; id?: string; input?: unknown }>;
      }>
    )
      .flatMap((message) => message.content)
      .find((part) => part.type === "tool-call");

    expect(descriptorReads).toBe(1);
    expect(toolCall).toMatchObject({
      id: "call-proxy-input",
      input: JSON.parse(expected!),
    });
  });

  it("keeps inherited properties out of bounded tool JSON", async () => {
    const input = Object.assign(Object.create({ inherited: "omit" }), {
      own: "keep",
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-inherited-tool-property",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue",
      messages: [
        {
          id: "assistant-tools",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-inherited-property",
              toolName: "search",
              input,
            },
          ],
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "Continue" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const toolCall = (
      body.structuredHistory as Array<{
        content: Array<{ type: string; id?: string; input?: unknown }>;
      }>
    )
      .flatMap((message) => message.content)
      .find((part) => part.type === "tool-call");

    expect(toolCall).toMatchObject({
      id: "call-inherited-property",
      input: { own: "keep" },
    });
  });

  it("bounds whitespace history and result summaries before adding them", async () => {
    const whitespaceText = " ".repeat(300 * 1024);
    const whitespaceInputText = " ".repeat(70 * 1024);
    const whitespaceResultText = " ".repeat(70 * 1024);
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-bounded-whitespace-history",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue",
      messages: [
        {
          id: "assistant-tools",
          role: "assistant",
          content: [
            { type: "text", text: whitespaceText },
            {
              type: "tool-call",
              toolCallId: "call-whitespace-input-text",
              toolName: "search",
              inputText: whitespaceInputText,
            },
            {
              type: "tool-result",
              toolCallId: "call-whitespace-result-text",
              result: { found: true },
              resultText: whitespaceResultText,
            },
          ],
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "Continue" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const parts = (
      body.structuredHistory as Array<{
        content: Array<{ type: string; text?: string; content?: string }>;
      }>
    ).flatMap((message) => message.content);

    expect(parts).not.toContainEqual({ type: "text", text: whitespaceText });
    expect(parts).toContainEqual({
      type: "text",
      text: "Some history was omitted to keep structured history within 256 KiB and 64 tool entries.",
    });
    expect(parts).toContainEqual({
      type: "text",
      text: "Tool input omitted from history because it exceeds 64 KiB.",
    });
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "tool-result",
        toolCallId: "call-whitespace-result-text",
        content: "Tool result omitted from history because it exceeds 64 KiB.",
      }),
    );
  });

  it("projects only a bounded suffix of prior structured tool history", async () => {
    let discardedInputRead = false;
    const oldestCall = {
      type: "tool-call" as const,
      toolCallId: "call-0",
      toolName: "search",
      input: {},
    };
    Object.defineProperty(oldestCall, "input", {
      enumerable: true,
      get() {
        discardedInputRead = true;
        return { query: "discarded" };
      },
    });
    const toolContent = [
      oldestCall,
      ...Array.from({ length: 70 }, (_, index) => {
        const id = `call-${index + 1}`;
        return [
          {
            type: "tool-call" as const,
            toolCallId: id,
            toolName: "search",
            input: { query: id },
          },
          {
            type: "tool-result" as const,
            toolCallId: id,
            result: { result: id },
          },
        ];
      }).flat(),
    ];
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-bounded-source-window",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue",
      messages: [
        { id: "assistant-tools", role: "assistant", content: toolContent },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "Continue" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const history = body.structuredHistory as Array<{
      role: "user" | "assistant";
      content: Array<{ type: string; id?: string; text?: string }>;
    }>;
    const parts = history.flatMap((message) => message.content);
    const calls = parts.filter((part) => part.type === "tool-call");

    expect(discardedInputRead).toBe(false);
    expect(calls).toHaveLength(64);
    expect(calls[0]?.id).toBe("call-7");
    expect(calls.at(-1)?.id).toBe("call-70");
    expect(history.at(-1)).toEqual({
      role: "assistant",
      content: [
        {
          type: "text",
          text: "Some history was omitted to keep structured history within 256 KiB and 64 tool entries.",
        },
      ],
    });
  });

  it("keeps the newest tool window when recent text is interleaved", async () => {
    const toolAndTextContent = [
      ...Array.from({ length: 65 }, (_, index) => {
        const id = `call-${index + 1}`;
        return [
          {
            type: "tool-call" as const,
            toolCallId: id,
            toolName: "search",
            input: { query: id },
          },
          {
            type: "tool-result" as const,
            toolCallId: id,
            result: { result: id },
          },
        ];
      }).flat(),
      ...Array.from({ length: 200 }, (_, index) => ({
        type: index % 2 ? ("reasoning" as const) : ("text" as const),
        text: `Recent note ${index}.`,
      })),
    ];
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-tool-window-with-recent-text",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue",
      messages: [
        {
          id: "assistant-tools-and-text",
          role: "assistant",
          content: toolAndTextContent,
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "Continue" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const parts = (
      body.structuredHistory as Array<{
        content: Array<{ type: string; id?: string }>;
      }>
    ).flatMap((message) => message.content);
    const calls = parts.filter((part) => part.type === "tool-call");
    const results = parts.filter((part) => part.type === "tool-result");

    expect(calls).toHaveLength(64);
    expect(calls[0]?.id).toBe("call-2");
    expect(calls.at(-1)?.id).toBe("call-65");
    expect(results).toHaveLength(64);
  });

  it("carries configured history limits into the follow-up message", async () => {
    const toolContent = Array.from({ length: 120 }, (_, index) => {
      const id = `call-${index + 1}`;
      return [
        {
          type: "tool-call" as const,
          toolCallId: id,
          toolName: "search",
          input: { query: id },
        },
        {
          type: "tool-result" as const,
          toolCallId: id,
          result: index === 0 ? "x".repeat(80 * 1024) : { result: id },
        },
      ];
    }).flat();
    const send = async (historyLimits?: {
      maxToolCalls?: number;
      maxBytes?: number;
      maxValueBytes?: number;
    }) => {
      const fetchMock = vi
        .fn()
        .mockResolvedValue(sseResponse([{ type: "done" }]));
      const runtime = createAgentNativeChatRuntime({
        apiUrl: "/_agent-native/agent-chat",
        threadId: "thread-configured-history-limits",
        fetch: fetchMock as typeof fetch,
        ...(historyLimits ? { historyLimits } : {}),
      });
      const turn = await (
        await runtime.createSession()
      ).startTurn({
        prompt: "Continue",
        messages: [
          { id: "assistant-tools", role: "assistant", content: toolContent },
          {
            id: "user-current",
            role: "user",
            content: [{ type: "text", text: "Continue" }],
          },
        ],
      });
      await drain(turn.events);
      const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
      const parts = (
        body.structuredHistory as Array<{
          content: Array<{ type: string; id?: string; text?: string }>;
        }>
      ).flatMap((message) => message.content);
      return parts;
    };

    const defaults = await send();
    expect(defaults.filter((part) => part.type === "tool-call")).toHaveLength(
      64,
    );

    const raised = await send({
      maxToolCalls: 120,
      maxBytes: 1024 * 1024,
      maxValueBytes: 128 * 1024,
    });
    const raisedCalls = raised.filter((part) => part.type === "tool-call");
    expect(raisedCalls).toHaveLength(120);
    expect(raisedCalls[0]?.id).toBe("call-1");
    expect(JSON.stringify(raised)).not.toContain("exceeds 64 KiB");
    expect(JSON.stringify(raised)).not.toContain("history was omitted");

    const lowered = await send({ maxToolCalls: 10 });
    expect(lowered.filter((part) => part.type === "tool-call")).toHaveLength(
      10,
    );
    expect(JSON.stringify(lowered)).toContain(
      "within 256 KiB and 10 tool entries",
    );
  });

  it("omits unmatched boundary results when their calls fall outside the source window", async () => {
    let boundaryResultRead = false;
    const boundaryCall = {
      type: "tool-call" as const,
      toolCallId: "call-boundary",
      toolName: "search",
      input: { query: "boundary" },
    };
    const boundaryResult = {
      type: "tool-result" as const,
      toolCallId: "call-boundary",
      result: "boundary result",
    };
    Object.defineProperty(boundaryResult, "result", {
      enumerable: true,
      get() {
        boundaryResultRead = true;
        return "boundary result";
      },
    });
    const toolContent = [
      boundaryCall,
      ...Array.from({ length: 64 }, (_, index) => {
        const id = `call-${index}`;
        return [
          {
            type: "tool-call" as const,
            toolCallId: id,
            toolName: "search",
            input: { query: id },
          },
          {
            type: "tool-result" as const,
            toolCallId: id,
            result: `result-${id}`,
          },
        ];
      }).flat(),
      boundaryResult,
    ];
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-truncated-boundary-result",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue",
      messages: [
        { id: "assistant-tools", role: "assistant", content: toolContent },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "Continue" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const history = body.structuredHistory as Array<{
      role: "user" | "assistant";
      content: Array<{ type: string; toolCallId?: string; text?: string }>;
    }>;
    const parts = history.flatMap((message) => message.content);
    const calls = parts.filter((part) => part.type === "tool-call");
    const results = parts.filter((part) => part.type === "tool-result");

    expect(boundaryResultRead).toBe(false);
    expect(calls).toHaveLength(63);
    expect(results).toHaveLength(63);
    expect(results.some((part) => part.toolCallId === "call-boundary")).toBe(
      false,
    );
    expect(history.at(-1)?.role).toBe("assistant");
    expect(parts).toContainEqual({
      type: "text",
      text: "Some history was omitted to keep structured history within 256 KiB and 64 tool entries.",
    });
  });

  it("caps direct runtime tool history at 64 calls", async () => {
    const toolContent = Array.from({ length: 65 }, (_, index) => {
      const id = `call-${index}`;
      return [
        {
          type: "tool-call" as const,
          toolCallId: id,
          toolName: "search",
          input: { query: id },
        },
        {
          type: "tool-result" as const,
          toolCallId: id,
          toolName: "search",
          result: { result: id },
        },
      ];
    }).flat();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-tool-history-call-cap",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue",
      messages: [
        {
          id: "assistant-tools",
          role: "assistant",
          content: toolContent,
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "Continue" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const history = body.structuredHistory as Array<{
      content: Array<{
        type: string;
        id?: string;
        text?: string;
        toolCallId?: string;
      }>;
    }>;
    const parts = history.flatMap((message) => message.content);
    const calls = parts.filter((part) => part.type === "tool-call");
    const results = parts.filter((part) => part.type === "tool-result");
    const omission = parts.find(
      (part) =>
        part.text ===
        "Some history was omitted to keep structured history within 256 KiB and 64 tool entries.",
    );

    expect(calls).toHaveLength(64);
    expect(calls[0]?.id).toBe("call-1");
    expect(calls.at(-1)?.id).toBe("call-64");
    expect(results).toHaveLength(64);
    expect(omission).toBeDefined();
  });

  it("caps direct runtime orphan tool results at 64 entries", async () => {
    const results = Array.from({ length: 129 }, (_, index) => ({
      type: "tool-result" as const,
      toolCallId: `orphan-${index}`,
      result: `result-${index}`,
    }));
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-orphan-result-cap",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue",
      messages: [
        {
          id: "assistant-results",
          role: "assistant",
          content: results,
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "Continue" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const parts = (
      body.structuredHistory as Array<{
        content: Array<{
          type: string;
          toolCallId?: string;
          text?: string;
        }>;
      }>
    ).flatMap((message) => message.content);
    const toolResults = parts.filter((part) => part.type === "tool-result");

    expect(toolResults).toHaveLength(64);
    expect(toolResults[0]?.toolCallId).toBe("orphan-65");
    expect(toolResults.at(-1)?.toolCallId).toBe("orphan-128");
    expect(parts).toContainEqual({
      type: "text",
      text: "Some history was omitted to keep structured history within 256 KiB and 64 tool entries.",
    });
  });

  it("caps direct runtime tool history at 256 KiB", async () => {
    const largeInput = "x".repeat(60 * 1024);
    const toolContent = Array.from({ length: 5 }, (_, index) => {
      const id = `call-${index}`;
      return [
        {
          type: "tool-call" as const,
          toolCallId: id,
          toolName: "search",
          input: largeInput,
        },
        {
          type: "tool-result" as const,
          toolCallId: id,
          toolName: "search",
          result: { result: id },
        },
      ];
    }).flat();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-tool-history-byte-cap",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue",
      messages: [
        {
          id: "assistant-tools",
          role: "assistant",
          content: toolContent,
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "Continue" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const history = body.structuredHistory as Array<{
      content: Array<{ type: string; text?: string }>;
    }>;
    const parts = history.flatMap((message) => message.content);
    const calls = parts.filter((part) => part.type === "tool-call");
    const results = parts.filter((part) => part.type === "tool-result");
    const historyBytes = new TextEncoder().encode(
      JSON.stringify(body.structuredHistory),
    ).byteLength;

    expect(calls.length).toBeLessThan(5);
    expect(results).toHaveLength(calls.length);
    expect(historyBytes).toBeLessThanOrEqual(256 * 1024);
    expect(parts).toContainEqual({
      type: "text",
      text: "Some history was omitted to keep structured history within 256 KiB and 64 tool entries.",
    });
  });

  it("keeps the initial ask over later text and excludes assistant reasoning", async () => {
    const firstAsk = "a".repeat(100 * 1024);
    const largeUserText = "u".repeat(160 * 1024);
    const largeAssistantReasoning = "r".repeat(140 * 1024);
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-tool-history-with-text-cap",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue",
      messages: [
        {
          id: "user-first",
          role: "user",
          content: [{ type: "text", text: firstAsk }],
        },
        {
          id: "user-old",
          role: "user",
          content: [{ type: "text", text: largeUserText }],
        },
        {
          id: "assistant-tools",
          role: "assistant",
          content: [
            { type: "reasoning", text: largeAssistantReasoning },
            {
              type: "tool-call",
              toolCallId: "call-latest",
              toolName: "search",
              input: { query: "latest" },
            },
            {
              type: "tool-result",
              toolCallId: "call-latest",
              toolName: "search",
              result: "Found the latest result.",
            },
          ],
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "Continue" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const history = body.structuredHistory as Array<{
      role: "user" | "assistant";
      content: Array<{
        type: string;
        id?: string;
        text?: string;
        toolCallId?: string;
      }>;
    }>;
    const parts = history.flatMap((message) => message.content);
    const historyBytes = new TextEncoder().encode(
      JSON.stringify(body.structuredHistory),
    ).byteLength;

    expect(historyBytes).toBeLessThanOrEqual(256 * 1024);
    expect(parts).toContainEqual(
      expect.objectContaining({ type: "tool-call", id: "call-latest" }),
    );
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "tool-result",
        toolCallId: "call-latest",
      }),
    );
    expect(parts).toContainEqual({
      type: "text",
      text: "Some history was omitted to keep structured history within 256 KiB and 64 tool entries.",
    });
    expect(history.at(-1)).toEqual({
      role: "assistant",
      content: [
        {
          type: "text",
          text: "Some history was omitted to keep structured history within 256 KiB and 64 tool entries.",
        },
      ],
    });
    expect(parts).toContainEqual({ type: "text", text: firstAsk });
    expect(parts).not.toContainEqual(
      expect.objectContaining({ text: largeUserText }),
    );
    expect(JSON.stringify(body)).not.toContain("rrrr");
  });

  it("resends attachments when the user explicitly continues a stopped run", async () => {
    const requestAttachment = {
      type: "image/png",
      name: "reference.png",
      mediaType: "image/png",
      data: "data:image/png;base64,RESIZED_IMAGE_BYTES",
      url: "https://files.example.test/reference-resized.png",
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse(
          [
            {
              type: "tool_start",
              id: "call-continue-image",
              tool: "inspect-image",
              input: {},
            },
            {
              type: "approval_required",
              id: "call-continue-image",
              tool: "inspect-image",
              input: {},
              approvalKey: "inspect-image:{}",
              toolCallId: "call-continue-image",
            },
            {
              type: "tool_done",
              id: "call-continue-image",
              tool: "inspect-image",
              result: "Awaiting approval.",
              approvalPause: true,
            },
            { type: "done" },
          ],
          "run-continue-attachment",
        ),
      )
      .mockResolvedValueOnce(
        sseResponse(
          [
            { type: "text", text: "I finished reviewing the image." },
            { type: "done" },
          ],
          "run-continue-attachment-next",
        ),
      );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-continue-attachment",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-continue-attachment",
      threadId: "thread-continue-attachment",
    });
    const first = await session.startTurn({
      prompt: "Review this image",
      attachments: [requestAttachment],
    });
    await drain(first.events);

    const continuation = await session.continueTurn?.({
      turnId: first.id,
      prompt: "Continue reviewing the same image",
    });
    expect(continuation).toBeDefined();
    await drain(continuation!.events);

    const firstBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const continuationBody = JSON.parse(
      String(fetchMock.mock.calls[1]?.[1]?.body),
    );
    expect(firstBody.attachments).toEqual([requestAttachment]);
    expect(continuationBody.attachments).toEqual([requestAttachment]);
    expect(continuationBody.message).toBe("Continue reviewing the same image");
  });

  it("pins initial and attachment-bearing prompts as bounded history stubs", async () => {
    const initialPrompt = "Build the launch page from this brief.";
    const attachmentPrompt = "Use these references and keep the layout calm.";
    const privateImageBytes = "PRIVATE_HISTORY_IMAGE_BYTES";
    const laterText = "Later note. ".repeat(6_000);
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-pinned-attachment-history",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue",
      messages: [
        {
          id: "user-initial",
          role: "user",
          content: [{ type: "text", text: initialPrompt }],
        },
        {
          id: "user-with-attachments",
          role: "user",
          content: [
            { type: "text", text: attachmentPrompt },
            {
              type: "image",
              alt: "reference.png",
              mediaType: "image/png",
              data: `data:image/png;base64,${privateImageBytes}`,
              url: `data:image/png;base64,${privateImageBytes}`,
            },
            {
              type: "file",
              filename: "requirements.pdf",
              mediaType: "application/pdf",
              url: "https://files.example.test/requirements.pdf?token=private#download",
            },
          ],
        },
        {
          id: "assistant-tool-call",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-history-stub",
              toolName: "read_brief",
              input: {},
            },
          ],
        },
        {
          id: "user-tool-result",
          role: "user",
          content: [
            {
              type: "tool-result",
              toolCallId: "call-history-stub",
              toolName: "read_brief",
              result: "Brief read.",
            },
          ],
        },
        ...Array.from({ length: 5 }, (_, index) => ({
          id: `user-later-${index}`,
          role: "user" as const,
          content: [{ type: "text" as const, text: `${index}: ${laterText}` }],
        })),
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "Continue" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const structuredHistory = body.structuredHistory as Array<{
      content: Array<{ type: string; text?: string }>;
    }>;
    const parts = structuredHistory.flatMap((message) => message.content);
    const serializedHistory = JSON.stringify(body.structuredHistory);
    const plainHistoryText = (body.history as Array<{ content: string }>)
      .map((message) => message.content)
      .join("\n");

    expect(serializedHistory).toContain(initialPrompt);
    expect(serializedHistory).toContain(attachmentPrompt);
    expect(serializedHistory).toContain(
      "[attached: reference.png image/png no durable URL available]",
    );
    expect(serializedHistory).toContain(
      "[attached: requirements.pdf application/pdf https://files.example.test/requirements.pdf]",
    );
    expect(serializedHistory).not.toContain("data:image/");
    expect(serializedHistory).not.toContain(privateImageBytes);
    expect(serializedHistory).not.toContain("private");
    expect(serializedHistory).toContain(
      "Some history was omitted to keep structured history within 256 KiB and 64 tool entries.",
    );
    expect(
      parts.some((part) => part.type === "text" && part.text === "Continue"),
    ).toBe(false);
    expect(plainHistoryText).toContain(
      "[attached: reference.png image/png no durable URL available]",
    );
    expect(plainHistoryText).not.toContain(privateImageBytes);
  });

  it("preserves safe prior image references without replaying inline bytes", async () => {
    const privateImageBytes = "PRIVATE_PRIOR_IMAGE_BYTES";
    const safeUrl = "https://files.example.test/reference.png";
    const signedUrl =
      "https://files.example.test/signed.png?token=private-image-secret";
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-image-reference-history",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "What is in the picture?",
      messages: [
        {
          id: "user-prior-images",
          role: "user",
          content: [
            { type: "text", text: "Use these as visual references." },
            {
              type: "image",
              alt: "reference.png",
              mediaType: "image/png",
              data: `data:image/png;base64,${privateImageBytes}`,
              url: safeUrl,
            },
            {
              type: "image",
              alt: "signed.png",
              mediaType: "image/png",
              data: `data:image/png;base64,${privateImageBytes}`,
              url: signedUrl,
            },
          ],
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "What is in the picture?" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const structuredHistory = body.structuredHistory as Array<{
      content: Array<{ type: string; url?: string; name?: string }>;
    }>;
    const parts = structuredHistory.flatMap((message) => message.content);
    const serializedHistory = JSON.stringify(structuredHistory);

    expect(parts).toContainEqual({
      type: "image-reference",
      url: safeUrl,
      name: "reference.png",
      mediaType: "image/png",
    });
    expect(
      parts.some(
        (part) => part.type === "image-reference" && part.name === "signed.png",
      ),
    ).toBe(false);
    expect(serializedHistory).toContain(
      "[attached: signed.png image/png https://files.example.test/signed.png]",
    );
    expect(serializedHistory).not.toContain("token=private-image-secret");
    expect(serializedHistory).not.toContain("data:image/");
    expect(serializedHistory).not.toContain(privateImageBytes);
  });

  it("pins every attachment-bearing prompt across 45 prior user turns", async () => {
    const initialAsk =
      "Create a LinkedIn ad at exactly 1200x627 and keep one fixed canvas.";
    const privateImageBytes = "PRIVATE_45_TURN_IMAGE_BYTES";
    const messages = Array.from({ length: 45 }, (_, index) => ({
      id: `user-turn-${index}`,
      role: "user" as const,
      content: [
        {
          type: "text" as const,
          text:
            index === 0 ? initialAsk : `Update ${index} using this reference.`,
        },
        {
          type: "image" as const,
          alt: `reference-${index}.png`,
          mediaType: "image/png",
          data: `data:image/png;base64,${privateImageBytes}-${index}`,
          url:
            index === 17
              ? `data:image/png;base64,${privateImageBytes}-17`
              : index === 18
                ? "not-a-valid-url"
                : `https://files.example.test/reference-${index}.png?token=secret-${index}`,
        },
        ...(index % 5 === 0
          ? [
              {
                type: "file" as const,
                filename: `brief-${index}.pdf`,
                mediaType: "application/pdf",
                url: `https://files.example.test/brief-${index}.pdf?token=secret-${index}`,
              },
            ]
          : []),
      ],
    }));
    messages.push(
      {
        id: "assistant-history-tool-call",
        role: "assistant" as const,
        content: [
          {
            type: "tool-call" as const,
            toolCallId: "call-45-turn-history",
            toolName: "read_brief",
            input: {},
          },
        ],
      },
      {
        id: "user-history-tool-result",
        role: "user" as const,
        content: [
          {
            type: "tool-result" as const,
            toolCallId: "call-45-turn-history",
            toolName: "read_brief",
            result: "Brief read.",
          },
        ],
      },
    );
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-45-turn-attachments",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue from the original format brief.",
      messages,
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const structuredHistory = body.structuredHistory as Array<{
      content: Array<{ type: string; text?: string }>;
    }>;
    const serializedHistory = JSON.stringify(structuredHistory);
    const historyText = structuredHistory
      .flatMap((message) => message.content)
      .filter((part) => part.type === "text")
      .map((part) => part.text ?? "")
      .join("\n");

    expect(historyText).toContain(initialAsk);
    for (let index = 0; index < 45; index++) {
      const imageUrl =
        index === 17 || index === 18
          ? "no durable URL available"
          : `https://files.example.test/reference-${index}.png`;
      expect(historyText).toContain(
        `[attached: reference-${index}.png image/png ${imageUrl}]`,
      );
      if (index % 5 === 0) {
        expect(historyText).toContain(
          `[attached: brief-${index}.pdf application/pdf https://files.example.test/brief-${index}.pdf]`,
        );
      }
    }
    expect(serializedHistory).not.toContain("data:image/");
    expect(serializedHistory).not.toContain(privateImageBytes);
    expect(serializedHistory).not.toContain("token=secret-");
  });

  it("reserves the original and latest asks before a long attachment history", async () => {
    const initialAsk =
      "Create a LinkedIn ad at exactly 1200x627 and keep one fixed canvas.";
    const latestAsk = "Keep the fixed canvas and change the headline.";
    const imageBytes = "PRIVATE_LONG_HISTORY_IMAGE_BYTES";
    const messages = [
      {
        id: "original-brief",
        role: "user" as const,
        content: [{ type: "text" as const, text: initialAsk }],
      },
      ...Array.from({ length: 130 }, (_, index) => ({
        id: `attachment-turn-${index}`,
        role: "user" as const,
        content: [
          {
            type: "text" as const,
            text: `Update ${index} using this reference.`,
          },
          {
            type: "image" as const,
            alt: `reference-${index}.png`,
            mediaType: "image/png",
            data: `data:image/png;base64,${imageBytes}-${index}`,
            url: `https://files.example.test/reference-${index}.png`,
          },
        ],
      })),
      ...Array.from({ length: 12 }, (_, index) => ({
        id: `recent-note-${index}`,
        role: "assistant" as const,
        content: [
          { type: "text" as const, text: `Recent working note ${index}` },
        ],
      })),
      {
        id: "latest-brief",
        role: "user" as const,
        content: [{ type: "text" as const, text: latestAsk }],
      },
    ];
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-long-attachment-history",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue from those instructions.",
      messages,
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const structuredHistory = body.structuredHistory as Array<{
      content: Array<{ type: string; text?: string }>;
    }>;
    const historyText = structuredHistory
      .flatMap((message) => message.content)
      .filter((part) => part.type === "text")
      .map((part) => part.text ?? "")
      .join("\n");

    expect(historyText).toContain(initialAsk);
    expect(historyText).toContain(latestAsk);
    expect(historyText).toContain("Recent working note 4");
    expect(historyText).toContain("Recent working note 11");
    expect(historyText).toContain(
      "[attached: reference-129.png image/png https://files.example.test/reference-129.png]",
    );
    expect(historyText).not.toContain("data:image/");
    expect(historyText).not.toContain(imageBytes);
  });

  it("pins the first and latest prior asks across a long assistant tail", async () => {
    const originalAsk =
      "Create a LinkedIn ad at exactly 1200x627 with a fixed canvas.";
    const latestPriorAsk = "Keep the format and make the headline more direct.";
    const currentPrompt = "Use the shorter headline option.";
    const assistantTail = Array.from({ length: 140 }, (_, index) => ({
      id: `assistant-tail-${index}`,
      role: "assistant" as const,
      content: [
        { type: "reasoning" as const, text: `Private scratch ${index}.` },
        { type: "text" as const, text: `Working note ${index}.` },
      ],
    }));
    const messages = [
      {
        id: "original-size-format-ask",
        role: "user" as const,
        content: [{ type: "text" as const, text: originalAsk }],
      },
      {
        id: "latest-prior-ask",
        role: "user" as const,
        content: [{ type: "text" as const, text: latestPriorAsk }],
      },
      ...assistantTail,
      {
        id: "current-prompt",
        role: "user" as const,
        content: [{ type: "text" as const, text: currentPrompt }],
      },
    ];
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-pin-latest-prior-ask",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({ prompt: currentPrompt, messages });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const structuredHistory = body.structuredHistory as Array<{
      content: Array<{ type: string; text?: string }>;
    }>;
    const historyText = structuredHistory
      .flatMap((message) => message.content)
      .filter((part) => part.type === "text")
      .map((part) => part.text ?? "")
      .join("\n");

    expect(historyText).toContain(originalAsk);
    expect(historyText).toContain(latestPriorAsk);
    expect(historyText).toContain("Working note 139.");
    expect(historyText).not.toContain(currentPrompt);
    expect(JSON.stringify(body)).not.toContain("Private scratch");
  });

  it("omits oversized tool-call and result identifiers and names", async () => {
    const oversizedId = "i".repeat(64 * 1024 + 1);
    const oversizedName = "n".repeat(64 * 1024 + 1);
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-tool-history-metadata-cap",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Continue",
      messages: [
        {
          id: "assistant-tools",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: oversizedId,
              toolName: "search",
              input: {},
            },
            {
              type: "tool-result",
              toolCallId: oversizedId,
              toolName: "search",
              result: "Omit this result.",
            },
            {
              type: "tool-call",
              toolCallId: "call-large-name",
              toolName: oversizedName,
              input: {},
            },
            {
              type: "tool-result",
              toolCallId: "call-large-name",
              toolName: oversizedName,
              result: "Omit this result too.",
            },
            {
              type: "tool-call",
              toolCallId: "call-large-result-name",
              toolName: "search",
              input: {},
            },
            {
              type: "tool-result",
              toolCallId: "call-large-result-name",
              toolName: oversizedName,
              result: "Omit this result as well.",
            },
            {
              type: "tool-call",
              toolCallId: "call-valid",
              toolName: "search",
              input: {},
            },
            {
              type: "tool-result",
              toolCallId: "call-valid",
              toolName: "search",
              result: "Keep this result.",
            },
          ],
        },
        {
          id: "user-current",
          role: "user",
          content: [{ type: "text", text: "Continue" }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const serializedHistory = JSON.stringify(body.structuredHistory);
    const parts = (
      body.structuredHistory as Array<{
        content: Array<{
          type: string;
          id?: string;
          name?: string;
          toolCallId?: string;
          toolName?: string;
          text?: string;
        }>;
      }>
    ).flatMap((message) => message.content);

    expect(serializedHistory).not.toContain(oversizedId);
    expect(serializedHistory).not.toContain(oversizedName);
    expect(
      parts.filter(
        (part) =>
          part.text ===
          "Tool call omitted from history because its ID or name exceeds 64 KiB.",
      ),
    ).toHaveLength(2);
    expect(
      parts.filter(
        (part) =>
          part.text ===
          "Tool result omitted from history because its ID or name exceeds 64 KiB.",
      ),
    ).toHaveLength(3);
    expect(
      parts.filter((part) => part.type === "tool-call").map((part) => part.id),
    ).toEqual(["call-large-result-name", "call-valid"]);
    expect(
      parts
        .filter((part) => part.type === "tool-result")
        .map((part) => part.toolCallId),
    ).toEqual(["call-valid"]);
  });

  it("wraps the existing Agent-Native chat endpoint and normalizes SSE events", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "thinking",
          text: "Inspecting ",
          partId: "reasoning-1",
        },
        {
          type: "reasoning",
          text: "the schema.",
          partId: "reasoning-1",
          signature: "sig-native",
        },
        { type: "text", text: "Looking" },
        { type: "tool_start", id: "tool-1", tool: "list-forms", input: {} },
        {
          type: "tool_done",
          id: "tool-1",
          tool: "list-forms",
          result: "ok",
        },
        { type: "thinking", text: "Double-checking the result." },
        {
          type: "suggestions",
          suggestions: [
            {
              id: "review-result",
              label: "Review result",
              prompt: "Review the result in detail.",
            },
          ],
        },
        { type: "done", durationMs: 5_027 },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-forms",
      mode: "plan",
      fetch: fetchMock as typeof fetch,
    });

    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "How many forms?",
    });
    const events = await drain(turn.events);

    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({
      message: "How many forms?",
      threadId: "thread-forms",
      mode: "plan",
      turnId: turn.id,
    });
    expect(events.map((event) => event.type)).toEqual([
      "message-start",
      "message-delta",
      "message-delta",
      "message-delta",
      "tool-start",
      "tool-done",
      "message-delta",
      "suggestions",
      "message-done",
      "done",
    ]);
    expect(events[1]).toMatchObject({
      type: "message-delta",
      delta: {
        type: "reasoning",
        text: "Inspecting ",
        partId: "reasoning-1",
      },
    });
    expect(events[2]).toMatchObject({
      type: "message-delta",
      delta: {
        type: "reasoning",
        text: "the schema.",
        partId: "reasoning-1",
        signature: "sig-native",
      },
    });
    expect(events.at(-2)).toMatchObject({
      type: "message-done",
      message: {
        metadata: { custom: { agentNativeRunDurationMs: 5_027 } },
        content: [
          {
            type: "reasoning",
            id: "reasoning-1",
            text: "Inspecting the schema.",
            signature: "sig-native",
          },
          { type: "text", text: "Looking" },
          { type: "reasoning", text: "Double-checking the result." },
          {
            type: "text",
            text: "The agent completed the list forms action, but stopped before sending a final message. Review the completed tool card above or ask the agent to continue.",
          },
        ],
      },
    });
    expect(events.at(-3)).toMatchObject({
      type: "suggestions",
      suggestions: [
        {
          id: "review-result",
          label: "Review result",
          prompt: "Review the result in detail.",
        },
      ],
    });
  });

  it("drops a cleared draft back to the last completed tool", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        sseResponse([
          { type: "text", text: "Checking the forms." },
          { type: "tool_start", id: "tool-1", tool: "list-forms", input: {} },
          { type: "tool_done", id: "tool-1", tool: "list-forms", result: "ok" },
          { type: "thinking", text: "Drafting the answer." },
          { type: "text", text: "You have three forms." },
          { type: "clear" },
          { type: "thinking", text: "Checking the receipts." },
          { type: "text", text: "You have two forms." },
          { type: "done" },
        ]),
      );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-cleared-draft",
      fetch: fetchMock as typeof fetch,
    });

    const turn = await (
      await runtime.createSession()
    ).startTurn({ prompt: "How many forms?" });
    const events = await drain(turn.events);

    expect(
      events.find((event) => event.type === "message-replace"),
    ).toMatchObject({
      message: {
        content: [
          { type: "text", text: "Checking the forms." },
          { type: "text", text: "" },
        ],
      },
    });
    expect(events.find((event) => event.type === "message-done")).toMatchObject(
      {
        message: {
          content: [
            { type: "text", text: "Checking the forms." },
            { type: "reasoning", text: "Checking the receipts." },
            { type: "text", text: "You have two forms." },
          ],
        },
      },
    );
  });

  it("clears all streamed text across completed tools when requested", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        sseResponse([
          { type: "text", text: "Earlier step." },
          { type: "tool_start", id: "tool-1", tool: "query", input: {} },
          { type: "tool_done", id: "tool-1", tool: "query", result: "1" },
          { type: "text", text: "Rejected draft." },
          { type: "clear", allText: true },
          { type: "text", text: "Replacement answer." },
          { type: "done" },
        ]),
      );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-cleared-all-text",
      fetch: fetchMock as typeof fetch,
    });

    const turn = await (
      await runtime.createSession()
    ).startTurn({ prompt: "Query and summarize." });
    const events = await drain(turn.events);

    expect(
      events.find((event) => event.type === "message-replace"),
    ).toMatchObject({
      message: { content: [{ type: "text", text: "" }] },
    });
    expect(events.find((event) => event.type === "message-done")).toMatchObject(
      {
        message: {
          content: [{ type: "text", text: "Replacement answer." }],
        },
      },
    );
  });

  it("forwards queued promotion identity with a stable turn ID", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-queued",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: "Run the queued prompt",
      queuePromotion: {
        messageId: "queued-1",
        claimId: "claim-1",
        turnId: "queue-queued-1",
      },
    });

    await drain(turn.events);

    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({
      message: "Run the queued prompt",
      turnId: "queue-queued-1",
      queuedMessageId: "queued-1",
      queuedMessageClaimId: "claim-1",
    });
  });

  it("forwards pending-selection suppression to the agent request", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        sseResponse([{ type: "text", text: "Done" }, { type: "done" }]),
      );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-selection",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession();
    const turn = await session.startTurn({
      prompt: "Use this selection once",
      metadata: { agentNativeSkipPendingSelectionContext: true },
    });
    await drain(turn.events);

    expect(
      JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)),
    ).toMatchObject({
      message: "Use this selection once",
      skipPendingSelectionContext: true,
    });
  });

  it("forwards the selected engine from turn metadata", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      engine: "configured-engine",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession();
    const turn = await session.startTurn({
      prompt: "Use the selected engine",
      metadata: { engine: "selected-engine" },
    });
    await drain(turn.events);

    expect(
      JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)),
    ).toMatchObject({
      message: "Use the selected engine",
      engine: "selected-engine",
      metadata: { engine: "selected-engine" },
    });
  });

  it("forwards the submitted AgentKit message ID to durable chat persistence", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }], "run-identity"));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({ id: "thread-identity" });
    const turn = await session.startTurn({
      prompt: "Submit this message",
      messages: [
        {
          id: "message-agentkit-1",
          role: "user",
          content: [{ type: "text", text: "Submit this message" }],
        },
      ],
    });
    await drain(turn.events);

    expect(
      JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)),
    ).toMatchObject({
      message: "Submit this message",
      agentKitMessageId: "message-agentkit-1",
    });
  });

  it("preserves workspace connection source metadata in connection requests", async () => {
    const source = {
      id: "google_drive",
      kind: "workspace_connection",
      label: "Google Drive",
    };
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "connection_required",
          requestId: "request-google-drive",
          provider: "google_drive",
          connectionReason: "connect",
          appId: "dispatch",
          source,
        },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      fetch: fetchMock as typeof fetch,
    });

    const events = await drain(
      (
        await (await runtime.createSession()).startTurn({
          prompt: "Read this Google Doc",
        })
      ).events,
    );

    expect(events).toContainEqual(
      expect.objectContaining({
        type: "connection-request",
        requestId: "request-google-drive",
        source,
      }),
    );
  });

  it("keeps raw structured action results separate from display text", async () => {
    const result = {
      draft: { subject: "Launch notes" },
      deepLink: "/_agent-native/open?composeDraftId=draft-1",
    };
    const resultText = JSON.stringify(result, null, 2);
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        { type: "tool_start", id: "tool-1", tool: "manage-draft", input: {} },
        {
          type: "tool_done",
          id: "tool-1",
          tool: "manage-draft",
          result: resultText,
          chatUI: { renderer: "mail.draft-created" },
          chatUIResult: result,
        },
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      fetch: fetchMock as typeof fetch,
    });

    const events = await drain(
      (
        await (await runtime.createSession()).startTurn({
          prompt: "Create a draft",
        })
      ).events,
    );
    const toolDone = events.find((event) => event.type === "tool-done");

    expect(toolDone).toMatchObject({
      result,
      resultText,
      chatUI: { renderer: "mail.draft-created" },
    });
  });

  it("exposes truthful rich capabilities for the Agent-Native stream", () => {
    const runtime = createAgentNativeChatRuntime();

    expect(runtime.capabilities.rich).toEqual({
      annotations: false,
      citations: false,
      widgets: true,
      clientEffects: false,
      uploadProgress: false,
      participants: true,
      interactions: true,
      tasks: true,
      taskGroups: false,
      extensions: true,
      connectionRequests: true,
    });
  });

  it("uses the configured streaming origin after minting a same-origin token", async () => {
    const apiUrl = "/_agent-native/agent-chat";
    const streamingUrl = "https://stream.example.test/agent-chat";
    const storage = new Map<string, string>([
      ["agent-native.session_id", "browser-session-42"],
      ["agent-native.session_last_activity", String(Date.now())],
    ]);
    vi.stubGlobal("window", {
      location: {
        href: "https://app.example.test/chat",
        origin: "https://app.example.test",
      },
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
      },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    try {
      const fetchMock = vi.fn(
        async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          if (url.includes("/_agent-native/agent-engine/status")) {
            return Response.json({ configured: true, chatEligible: true });
          }
          if (url === `${apiUrl}/stream-token`) {
            return Response.json({ token: "short-lived-token" });
          }
          if (url === streamingUrl) {
            return sseResponse([
              { type: "text", text: "streamed" },
              { type: "done" },
            ]);
          }
          return sseResponse([
            { type: "text", text: "primary" },
            { type: "done" },
          ]);
        },
      );
      const runtime = createAgentNativeChatRuntime({
        apiUrl,
        streamingUrl,
        fetch: fetchMock as typeof fetch,
      });

      const session = await runtime.createSession({
        threadId: "thread-streaming",
      });
      await drain((await session.startTurn({ prompt: "Stream this" })).events);

      expect(
        fetchMock.mock.calls
          .map(([input]) => String(input))
          .filter((url) => !url.includes("/_agent-native/agent-engine/status")),
      ).toEqual([`${apiUrl}/stream-token`, streamingUrl]);
      const tokenRequest = fetchMock.mock.calls.find(
        ([input]) => String(input) === `${apiUrl}/stream-token`,
      )?.[1];
      const streamRequest = fetchMock.mock.calls.find(
        ([input]) => String(input) === streamingUrl,
      )?.[1];
      expect(tokenRequest).toMatchObject({
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });
      expect(new Headers(streamRequest?.headers).get("Authorization")).toBe(
        "Bearer short-lived-token",
      );
      expect(
        new Headers(streamRequest?.headers).get("x-agent-native-session-id"),
      ).toBeNull();
      expect(streamRequest?.credentials).toBe("omit");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("falls back to the primary route when the streaming origin cannot connect", async () => {
    const apiUrl = "/_agent-native/agent-chat";
    const streamingUrl = "https://stream.example.test/agent-chat";
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === `${apiUrl}/stream-token`) {
          return Response.json({ token: "short-lived-token" });
        }
        if (url === streamingUrl) throw new TypeError("Failed to fetch");
        return sseResponse([
          { type: "text", text: "primary" },
          { type: "done" },
        ]);
      },
    );
    const runtime = createAgentNativeChatRuntime({
      apiUrl,
      streamingUrl,
      fetch: fetchMock as typeof fetch,
    });

    const session = await runtime.createSession({
      threadId: "thread-fallback",
    });
    const events = await drain(
      (await session.startTurn({ prompt: "Use fallback" })).events,
    );

    expect(fetchMock.mock.calls.map(([input]) => String(input))).toEqual([
      `${apiUrl}/stream-token`,
      streamingUrl,
      apiUrl,
    ]);
    expect(events.some((event) => event.type === "message-done")).toBe(true);
  });

  it("does not warn about a missing final for an action-settled run", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        { type: "tool_start", tool: "save", id: "call-1", input: {} },
        { type: "tool_done", tool: "save", id: "call-1", result: "saved" },
        { type: "done", reason: "action_settled" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      fetch: fetchMock as typeof fetch,
    });
    const events = await drain(
      (await (await runtime.createSession()).startTurn({ prompt: "Save" }))
        .events,
    );
    expect(JSON.stringify(events)).not.toContain("final_response_missing");
    expect(JSON.stringify(events)).not.toContain(
      "without sending a final message",
    );
    expect(events.at(-1)).toMatchObject({ type: "done", reason: "complete" });
  });

  it("keeps a failed tool visible even if the terminal claims settlement", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        { type: "tool_start", tool: "save", id: "call-1", input: {} },
        {
          type: "tool_done",
          tool: "save",
          id: "call-1",
          result: "failed",
          isError: true,
        },
        { type: "done", reason: "action_settled" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      fetch: fetchMock as typeof fetch,
    });
    const events = await drain(
      (await (await runtime.createSession()).startTurn({ prompt: "Save" }))
        .events,
    );
    expect(JSON.stringify(events)).toContain(
      "final_response_missing_after_tool",
    );
    expect(JSON.stringify(events)).toContain("failed");
  });

  it("keeps legacy status events while adding structured activity", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "activity",
          id: "prepare-1",
          label: "Preparing action input",
          tool: "publish-release",
          progressBytes: 512,
          seq: 2,
        },
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      fetch: fetchMock as typeof fetch,
    });

    const events = await drain(
      (await (await runtime.createSession()).startTurn({ prompt: "Publish" }))
        .events,
    );

    expect(events).toMatchObject([
      {
        type: "status",
        message: "Preparing action input",
        metadata: {
          seq: 2,
          tool: "publish-release",
          progressBytes: 512,
          compatibilityMirror: "activity",
        },
      },
      {
        type: "activity",
        operation: "update",
        activity: {
          id: "prepare-1",
          kind: "tool",
          label: "Preparing action input",
          status: "running",
          metadata: {
            seq: 2,
            tool: "publish-release",
            progressBytes: 512,
          },
        },
      },
      {
        type: "message-start",
        message: {
          id: expect.any(String),
          role: "assistant",
          content: [],
        },
      },
      {
        type: "message-done",
        message: {
          id: expect.any(String),
          role: "assistant",
          metadata: {
            custom: {
              runWarning: {
                errorCode: "final_response_missing",
                message:
                  "The agent stopped without sending a final message. Ask the agent to continue or retry.",
                recoverable: true,
              },
            },
          },
          content: [
            {
              type: "text",
              text: "The agent stopped without sending a final message. Ask the agent to continue or retry.",
            },
          ],
        },
      },
      { type: "done" },
    ]);
  });

  it("writes a delegated agent's streamed reply as one message when the call ends", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "agent_call",
          agent: "Researcher",
          status: "start",
          agentCallId: "call-1",
          seq: 1,
        },
        {
          type: "agent_call_text",
          agent: "Researcher",
          agentCallId: "call-1",
          text: "The largest",
          seq: 2,
        },
        {
          type: "agent_call_text",
          agent: "Researcher",
          agentCallId: "call-1",
          text: " lake is Ladoga.",
          seq: 3,
        },
        {
          type: "agent_call",
          agent: "Researcher",
          status: "start",
          agentCallId: "call-2",
          seq: 4,
        },
        {
          type: "agent_call_text",
          agent: "Researcher",
          agentCallId: "call-2",
          text: "Second call.",
          seq: 5,
        },
        {
          type: "agent_call",
          agent: "Researcher",
          status: "done",
          agentCallId: "call-1",
          seq: 6,
        },
        {
          type: "agent_call",
          agent: "Researcher",
          status: "done",
          agentCallId: "call-2",
          seq: 7,
        },
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      threadId: "thread-stream",
      fetch: fetchMock as typeof fetch,
    });

    const events = await drain(
      (
        await (await runtime.createSession({ id: "thread-stream" })).startTurn({
          prompt: "Ask the researcher",
        })
      ).events,
    );

    const messages = events.flatMap((event) =>
      event.type === "interaction" && event.interaction.kind === "messaged"
        ? [[event.interaction.id, event.interaction.detail]]
        : [],
    );
    expect(messages).toEqual([
      ["call-1:message:0", "The largest lake is Ladoga."],
      ["call-2:message:0", "Second call."],
    ]);
  });

  it("writes a delegated agent's held reply before the turn's error", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "agent_call",
          agent: "Researcher",
          status: "start",
          agentCallId: "call-1",
        },
        {
          type: "agent_call_text",
          agent: "Researcher",
          agentCallId: "call-1",
          text: "Partial answer",
        },
        { type: "error", error: "The run stopped." },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      threadId: "thread-cut",
      fetch: fetchMock as typeof fetch,
    });

    const events = await drain(
      (
        await (await runtime.createSession({ id: "thread-cut" })).startTurn({
          prompt: "Ask the researcher",
        })
      ).events,
    );

    const messageIndex = events.findIndex(
      (event) =>
        event.type === "interaction" && event.interaction.kind === "messaged",
    );
    expect(events[messageIndex]).toMatchObject({
      interaction: {
        id: "call-1:message:0",
        participantId: "call-1",
        detail: "Partial answer",
        source: { id: "Researcher" },
      },
    });
    expect(messageIndex).toBeGreaterThanOrEqual(0);
    expect(messageIndex).toBeLessThan(
      events.findIndex((event) => event.type === "error"),
    );
  });

  it("writes a new message for what a delegated agent says after a pause", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "agent_call",
          agent: "Researcher",
          status: "start",
          agentCallId: "call-1",
        },
        {
          type: "agent_call_text",
          agent: "Researcher",
          agentCallId: "call-1",
          text: "Before.",
        },
        {
          type: "agent_call",
          agent: "Researcher",
          status: "pending",
          agentCallId: "call-1",
        },
        {
          type: "agent_call_text",
          agent: "Researcher",
          agentCallId: "call-1",
          text: "After.",
        },
        {
          type: "agent_call",
          agent: "Researcher",
          status: "done",
          agentCallId: "call-1",
        },
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      threadId: "thread-pause",
      fetch: fetchMock as typeof fetch,
    });

    const events = await drain(
      (
        await (await runtime.createSession({ id: "thread-pause" })).startTurn({
          prompt: "Ask the researcher",
        })
      ).events,
    );

    expect(
      events.flatMap((event) =>
        event.type === "interaction" && event.interaction.kind === "messaged"
          ? [[event.interaction.id, event.interaction.detail]]
          : [],
      ),
    ).toEqual([
      ["call-1:message:0", "Before."],
      ["call-1:message:1", "After."],
    ]);
  });

  it("caps a delegated agent's message at a marked preview", async () => {
    const piece = "x".repeat(400);
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        ...[1, 2, 3, 4].map((seq) => ({
          type: "agent_call_text",
          agent: "Researcher",
          agentCallId: "call-1",
          text: piece,
          seq,
        })),
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      threadId: "thread-long",
      fetch: fetchMock as typeof fetch,
    });

    const events = await drain(
      (
        await (await runtime.createSession({ id: "thread-long" })).startTurn({
          prompt: "Ask the researcher",
        })
      ).events,
    );

    const details = events.flatMap((event) =>
      event.type === "interaction" && event.interaction.kind === "messaged"
        ? [event.interaction.detail ?? ""]
        : [],
    );
    expect(details.map((detail) => detail.length)).toEqual([601]);
    expect(details[0]?.endsWith("…")).toBe(true);
  });

  it("normalizes delegated-agent activity and task lifecycles without flattening them", async () => {
    const snapshot = {
      kind: "agent-native/agent-activity",
      version: 1,
      sequence: 4,
      startedAt: 1_000,
      updatedAt: 2_500,
      durationMs: 1_500,
      activePhase: "tool",
      reasoning: ["Inspect the workspace"],
      toolCalls: [{ name: "read-file", status: "running" }],
    } as const;
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "agent_call",
          agent: "Planck",
          status: "start",
          agentCallId: "agent-call-1",
          taskId: "remote-task-1",
          seq: 1,
        },
        {
          type: "agent_call_progress",
          agent: "Planck",
          agentCallId: "agent-call-1",
          state: "working",
          elapsedSeconds: 12,
          detail: "Reading the protocol contract",
          seq: 2,
        },
        {
          type: "agent_call_text",
          agent: "Planck",
          agentCallId: "agent-call-1",
          text: "Found the runtime boundary.",
          seq: 3,
        },
        {
          type: "agent_call_activity",
          agent: "Planck",
          agentCallId: "agent-call-1",
          snapshot,
          seq: 4,
        },
        {
          type: "agent_call",
          agent: "Planck",
          status: "done",
          agentCallId: "agent-call-1",
          taskId: "remote-task-1",
          durationMs: 1_500,
          terminalCode: "completed",
          seq: 5,
        },
        {
          type: "agent_task",
          taskId: "local-task-1",
          threadId: "thread-rich",
          description: "Review runtime contracts",
          status: "running",
          seq: 6,
        },
        {
          type: "agent_task_update",
          taskId: "local-task-1",
          preview: "Runtime contract located",
          currentStep: "Map event types",
          seq: 7,
        },
        {
          type: "agent_task_complete",
          taskId: "local-task-1",
          summary: "Mapped the runtime contract.",
          seq: 8,
        },
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      threadId: "thread-rich",
      fetch: fetchMock as typeof fetch,
    });

    const events = await drain(
      (
        await (await runtime.createSession({ id: "thread-rich" })).startTurn({
          prompt: "Review it",
        })
      ).events,
    );

    expect(events.map((event) => event.type)).toEqual([
      "participant",
      "interaction",
      "task",
      "participant",
      "activity",
      "activity",
      // No "completed" interaction: the activity row already reports the end.
      "participant",
      "interaction",
      "task",
      "task",
      "task",
      "task",
      "message-start",
      "message-done",
      "done",
    ]);
    expect(events[0]).toMatchObject({
      type: "participant",
      operation: "register",
      participant: {
        id: "agent-call-1",
        name: "Planck",
        status: "working",
        activeTaskId: "remote-task-1",
      },
    });
    // Progress replaces the participant, so it keeps the task the call named.
    expect(events[3]).toMatchObject({
      type: "participant",
      operation: "update",
      participant: { status: "working", activeTaskId: "remote-task-1" },
    });
    expect(events[4]).toMatchObject({
      type: "activity",
      activity: {
        id: "agent-call-1:progress",
        label: "processing",
        detail: "Reading the protocol contract",
        data: { state: "working", elapsedSeconds: 12 },
      },
    });
    expect(events[7]).toMatchObject({
      type: "interaction",
      interaction: {
        id: "agent-call-1:message:0",
        kind: "messaged",
        detail: "Found the runtime boundary.",
      },
    });
    expect(events[5]).toMatchObject({
      type: "activity",
      activity: {
        id: "agent-call-1:activity",
        label: "processing",
        data: snapshot,
        metadata: { sequence: 4, durationMs: 1_500 },
      },
    });
    // The participant chip names the app; no row label may repeat it.
    const rowLabels = events.flatMap((event) =>
      event.type === "interaction"
        ? [event.interaction.label]
        : event.type === "activity"
          ? [event.activity.label]
          : [],
    );
    expect(rowLabels).toHaveLength(4);
    expect(rowLabels).not.toContain("Planck");
    expect(rowLabels).not.toContain("working");
    expect(events[7]).not.toHaveProperty("interaction.label");
    expect(events[6]).toMatchObject({
      type: "participant",
      operation: "update",
      participant: {
        status: "completed",
        metadata: { durationMs: 1_500, terminalCode: "completed" },
      },
    });
    expect(events.at(-1)).toMatchObject({ type: "done" });
  });

  it("titles a background task by its name and keeps its description as detail", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "agent_task",
          taskId: "named",
          threadId: "child-1",
          description: "Research pricing pages",
          name: "Pricing research",
          status: "running",
        },
        {
          type: "agent_task",
          taskId: "unnamed",
          threadId: "child-2",
          description: "Write the hero copy",
          status: "completed",
        },
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      threadId: "thread-tasks",
      fetch: fetchMock as typeof fetch,
    });
    const events = await drain(
      (
        await (await runtime.createSession({ id: "thread-tasks" })).startTurn({
          prompt: "Plan it",
        })
      ).events,
    );
    const tasks = events.flatMap((event) =>
      event.type === "task" ? [event] : [],
    );
    expect(tasks[0]?.task).toMatchObject({
      title: "Pricing research",
      detail: "Research pricing pages",
    });
    expect(tasks[1]).toMatchObject({
      operation: "complete",
      task: { title: "Write the hero copy", status: "completed" },
    });
    expect(tasks[1]?.task).not.toHaveProperty("detail");
  });

  it("keeps a background task's name and thread through its progress", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "agent_task",
          taskId: "task-1",
          threadId: "child-1",
          description: "Research pricing pages",
          name: "Pricing research",
          status: "running",
        },
        {
          type: "agent_task_update",
          taskId: "task-1",
          currentStep: "Reading the pricing page",
          preview: "Found three tiers",
        },
        {
          type: "agent_task_complete",
          taskId: "task-1",
          summary: "Three tiers, from $10.",
        },
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      threadId: "thread-progress",
      fetch: fetchMock as typeof fetch,
    });
    const events = await drain(
      (
        await (
          await runtime.createSession({ id: "thread-progress" })
        ).startTurn({ prompt: "Plan it" })
      ).events,
    );
    const tasks = events.flatMap((event) =>
      event.type === "task" ? [event] : [],
    );
    expect(tasks.map((event) => event.operation)).toEqual([
      "create",
      "update",
      "complete",
    ]);
    expect(tasks[1]?.task).toMatchObject({
      title: "Pricing research",
      threadId: "child-1",
      detail: "Reading the pricing page",
      summary: "Found three tiers",
    });
    expect(tasks[2]?.task).toMatchObject({
      title: "Pricing research",
      threadId: "child-1",
      status: "completed",
      summary: "Three tiers, from $10.",
    });
  });

  it("maps a failed agent_call to a reason key instead of the app name or raw code", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "agent_call",
          agent: "Brain",
          status: "start",
          agentCallId: "call-start",
          seq: 1,
        },
        {
          type: "agent_call",
          agent: "Brain",
          status: "error",
          agentCallId: "call-precondition",
          taskId: "remote-task-1",
          terminalCode: "permanent_precondition",
          seq: 2,
        },
        {
          type: "agent_call",
          agent: "Brain",
          status: "error",
          agentCallId: "call-auth",
          terminalCode: "a2a_auth_rejected",
          seq: 3,
        },
        {
          type: "agent_call",
          agent: "Brain",
          status: "error",
          agentCallId: "call-unknown",
          terminalCode: "a2a_task_failed",
          seq: 4,
        },
        {
          type: "agent_call",
          agent: "Brain",
          status: "error",
          agentCallId: "call-prototype",
          terminalCode: "constructor",
          seq: 5,
        },
        {
          type: "agent_call",
          agent: "Brain",
          status: "error",
          agentCallId: "call-no-code",
          seq: 6,
        },
        {
          type: "agent_call",
          agent: "Brain",
          status: "error",
          agentCallId: "call-budget",
          terminalCode: "run_budget_exhausted",
          seq: 7,
        },
        {
          type: "agent_call",
          agent: "Brain",
          status: "error",
          agentCallId: "call-timeout",
          terminalCode: "timeout_without_task",
          seq: 8,
        },
        {
          type: "agent_call",
          agent: "Brain",
          status: "error",
          agentCallId: "call-response",
          terminalCode: "a2a_response_too_large",
          seq: 9,
        },
        {
          type: "agent_call",
          agent: "Brain",
          status: "pending",
          agentCallId: "call-pending",
          terminalCode: "input_required",
          seq: 10,
        },
        {
          type: "agent_call",
          agent: "Brain",
          status: "error",
          agentCallId: "call-setup",
          terminalCode: "missing_credentials",
          seq: 11,
        },
        {
          type: "agent_call",
          agent: "Brain",
          status: "error",
          agentCallId: "call-child-precondition",
          terminalCode: "a2a_child_permanent_precondition",
          seq: 12,
        },
        {
          type: "agent_call",
          agent: "Brain",
          status: "error",
          agentCallId: "call-blocked",
          terminalCode: "a2a_target_blocked_this_turn",
          seq: 13,
        },
        ...REJECTED_LLM_CREDENTIAL_CODES.map((terminalCode, index) => ({
          type: "agent_call",
          agent: "Brain",
          status: "error",
          agentCallId: `call-rejected-${terminalCode}`,
          terminalCode,
          seq: 14 + index,
        })),
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      fetch: fetchMock as typeof fetch,
    });

    const events = await drain(
      (await (await runtime.createSession()).startTurn({ prompt: "Ask" }))
        .events,
    );
    const interaction = (callId: string) =>
      events.find(
        (event) =>
          event.type === "interaction" &&
          event.interaction.participantId === callId,
      );
    const reasonKey = (callId: string) => {
      const event = interaction(callId);
      return event?.type === "interaction"
        ? event.interaction.metadata?.failureReasonKey
        : undefined;
    };

    expect(reasonKey("call-setup")).toBe("agentChat.agent.failureReason.setup");
    expect(reasonKey("call-auth")).toBe("agentChat.agent.failureReason.auth");
    // A rejected LLM key renders like any other rejected credential, not as the
    // generic failure its terminal code would otherwise fall back to.
    for (const terminalCode of REJECTED_LLM_CREDENTIAL_CODES) {
      expect(isLlmCredentialError(undefined, terminalCode)).toBe(true);
      expect(reasonKey(`call-rejected-${terminalCode}`)).toBe(
        "agentChat.agent.failureReason.auth",
      );
    }
    expect(reasonKey("call-budget")).toBe(
      "agentChat.agent.failureReason.budget",
    );
    expect(reasonKey("call-timeout")).toBe(
      "agentChat.agent.failureReason.timeout",
    );
    expect(reasonKey("call-response")).toBe(
      "agentChat.agent.failureReason.response",
    );
    // permanent_precondition also stops attachment, SSRF, and plan-mode
    // failures, so it must not claim a setup step would fix the call.
    for (const callId of [
      "call-precondition",
      "call-child-precondition",
      "call-blocked",
      "call-unknown",
      "call-prototype",
      "call-no-code",
    ]) {
      expect(reasonKey(callId)).toBe("agentChat.agent.failureReason.failed");
    }
    expect(reasonKey("call-start")).toBeUndefined();
    expect(reasonKey("call-pending")).toBeUndefined();
    expect(AGENT_CALL_FAILURE_REASON_KEYS).toEqual(
      expect.arrayContaining(
        events.flatMap((event) =>
          event.type === "interaction" &&
          typeof event.interaction.metadata?.failureReasonKey === "string"
            ? [event.interaction.metadata.failureReasonKey]
            : [],
        ),
      ),
    );

    for (const callId of [
      "call-start",
      "call-setup",
      "call-precondition",
      "call-child-precondition",
      "call-blocked",
      "call-auth",
      "call-unknown",
      "call-prototype",
      "call-no-code",
      "call-budget",
      "call-timeout",
      "call-response",
      "call-pending",
    ]) {
      const event = interaction(callId);
      if (event?.type !== "interaction") throw new Error(callId);
      expect(event.interaction.label).toBeUndefined();
      expect(event.interaction.object).toBeUndefined();
      expect(event.interaction.detail).toBeUndefined();
    }

    expect(interaction("call-precondition")).toMatchObject({
      interaction: { kind: "failed" },
    });
    expect(
      events.find(
        (event) =>
          event.type === "participant" &&
          event.participant.id === "call-precondition",
      ),
    ).toMatchObject({
      participant: {
        status: "failed",
        metadata: { terminalCode: "permanent_precondition" },
      },
    });
    expect(events.find((event) => event.type === "task")).toMatchObject({
      task: {
        id: "remote-task-1",
        status: "failed",
        metadata: { terminalCode: "permanent_precondition" },
      },
    });
  });

  it("shows an approval card for a peer call paused on approval in its app", async () => {
    const approval = {
      id: "approval-1",
      tool: "delete-deck",
      url: "https://slides.example.com/_agent-native/a2a/approvals/approval-1",
    };
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "agent_call",
          agent: "Slides",
          status: "pending",
          agentCallId: "call-1",
          taskId: "task-child",
          approval,
          seq: 1,
        },
        // Without a task to continue, or with a link that is not a web page,
        // the call shows only its paused row.
        {
          type: "agent_call",
          agent: "Slides",
          status: "pending",
          agentCallId: "call-no-task",
          approval,
          seq: 2,
        },
        {
          type: "agent_call",
          agent: "Slides",
          status: "pending",
          agentCallId: "call-script",
          taskId: "task-script",
          approval: { ...approval, url: "javascript:alert(1)" },
          seq: 3,
        },
        // A later call on the same task that finds the approval still pending.
        {
          type: "agent_call",
          agent: "Slides",
          status: "pending",
          agentCallId: "call-2",
          taskId: "task-child",
          approval,
          seq: 4,
        },
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      fetch: fetchMock as typeof fetch,
    });

    const events = await drain(
      (await (await runtime.createSession()).startTurn({ prompt: "Ask" }))
        .events,
    );
    const widgets = events.filter((event) => event.type === "widget");

    const card = (callId: string) => ({
      operation: "create",
      widget: {
        id: "Slides:approval:approval-1",
        kind: AGENT_CALL_APPROVAL_WIDGET_KIND,
        state: "ready",
        data: { agent: "Slides", ...approval, taskId: "task-child", callId },
      },
    });
    // Both calls write the same card, each naming itself as the waiting call.
    expect(widgets).toHaveLength(2);
    expect(widgets[0]).toMatchObject(card("call-1"));
    expect(widgets[1]).toMatchObject(card("call-2"));
  });

  it("surfaces native and MCP action renderers as composable widgets", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "tool_done",
          id: "tool-1",
          tool: "build-report",
          result: "Report ready",
          chatUI: {
            renderer: "core.data-table",
            title: "Report",
          },
          mcpApp: {
            serverId: "analytics",
            toolName: "build-report",
            originalToolName: "build_report",
            resourceUri: "ui://analytics/report",
            toolInput: { reportId: "report-1" },
            toolResult: { reportId: "report-1" },
          },
        },
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      fetch: fetchMock as typeof fetch,
    });

    const events = await drain(
      (await (await runtime.createSession()).startTurn({ prompt: "Build" }))
        .events,
    );

    expect(events.map((event) => event.type)).toEqual([
      "tool-done",
      "widget",
      "widget",
      "message-start",
      "message-done",
      "done",
    ]);
    expect(events[1]).toMatchObject({
      type: "widget",
      widget: {
        id: "tool-1:chat-ui",
        kind: "core.data-table",
        title: "Report",
        data: { toolCallId: "tool-1", toolName: "build-report" },
      },
    });
    expect(events[2]).toMatchObject({
      type: "widget",
      widget: {
        id: "tool-1:mcp-app",
        kind: "mcp-app",
        object: {
          id: "ui://analytics/report",
          kind: "mcp-resource",
        },
      },
    });
  });

  it("forwards only explicit namespaced rich envelopes as extensions", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "rich_event",
          seq: 9,
          event: {
            namespace: "com.agent-native.review",
            name: "checkpoint.created",
            version: 1,
            data: { state: "ready" },
            references: [
              {
                kind: "trace",
                id: "trace-1",
                label: "Release trace",
              },
            ],
            metadata: { actionId: "release-review" },
          },
        },
        { type: "unregistered_future_event", payload: "ignored" },
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      fetch: fetchMock as typeof fetch,
    });

    const events = await drain(
      (await (await runtime.createSession()).startTurn({ prompt: "Review" }))
        .events,
    );

    expect(events).toEqual([
      {
        type: "extension",
        sessionId: expect.any(String),
        turnId: expect.any(String),
        namespace: "com.agent-native.review",
        name: "checkpoint.created",
        version: 1,
        data: { state: "ready" },
        references: [{ kind: "trace", id: "trace-1", label: "Release trace" }],
        metadata: { seq: 9, actionId: "release-review" },
      },
      {
        type: "message-start",
        sessionId: expect.any(String),
        turnId: expect.any(String),
        message: {
          id: expect.any(String),
          role: "assistant",
          content: [],
        },
      },
      {
        type: "message-done",
        sessionId: expect.any(String),
        turnId: expect.any(String),
        message: {
          id: expect.any(String),
          role: "assistant",
          metadata: {
            custom: {
              runWarning: {
                errorCode: "final_response_missing",
                message:
                  "The agent stopped without sending a final message. Ask the agent to continue or retry.",
                recoverable: true,
              },
            },
          },
          content: [
            {
              type: "text",
              text: "The agent stopped without sending a final message. Ask the agent to continue or retry.",
            },
          ],
        },
      },
      {
        type: "done",
        sessionId: expect.any(String),
        turnId: expect.any(String),
        reason: "complete",
      },
    ]);
  });

  it("carries the model-side toolCallId from approval_required", async () => {
    // The server sends the paused call's id as `toolCallId`, never as `id`.
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        {
          type: "tool_start",
          id: "call-1",
          tool: "start-prospect-run",
          input: {},
        },
        {
          type: "approval_required",
          tool: "start-prospect-run",
          input: {},
          approvalKey: "start-prospect-run:{}",
          toolCallId: "call-1",
          allowPersistentApproval: false,
        },
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-approval",
      fetch: fetchMock as typeof fetch,
    });

    const session = await runtime.createSession();
    const turn = await session.startTurn({ prompt: "run it" });
    const events = await drain(turn.events);

    expect(
      events.find((event) => event.type === "approval-request"),
    ).toMatchObject({
      approvalId: "start-prospect-run:{}",
      toolCallId: "call-1",
      toolName: "start-prospect-run",
      allowPersistentApproval: false,
    });
    expect(events.at(-1)).toMatchObject({
      type: "done",
      reason: "tool-use",
    });
    expect(session.continueTurn).toBeTypeOf("function");
  });

  it("matches an id-less approval to the unique same-name call with matching input", async () => {
    const approvalInput = {
      to: "second@example.test",
      delivery: { attempts: 2, watchers: ["primary", { id: "backup" }] },
    };
    const otherInput = {
      to: "first@example.test",
      delivery: { attempts: 2, watchers: ["primary", { id: "other" }] },
    };
    const approvalKey = `send-email:${JSON.stringify(approvalInput)}`;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "tool_start",
            id: "call-1",
            tool: "send-email",
            input: otherInput,
          },
          {
            type: "tool_start",
            id: "call-2",
            tool: "send-email",
            input: approvalInput,
          },
          {
            type: "approval_required",
            tool: "send-email",
            input: approvalInput,
            approvalKey,
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-idless-approval-input-match",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-idless-approval-input-match",
      threadId: "thread-idless-approval-input-match",
    });
    const first = await session.startTurn({ prompt: "Send the second email" });
    const firstEvents = await drain(first.events);
    expect(
      firstEvents.find((event) => event.type === "approval-request"),
    ).toMatchObject({ toolCallId: "call-2" });

    const continuation = await session.continueTurn?.({
      turnId: first.id,
      approval: { id: approvalKey, approved: true },
    });
    expect(continuation).toBeDefined();
    await drain(continuation!.events);

    const request = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    const parts = (
      request.structuredHistory as Array<{
        content: Array<{ type: string; id?: string; name?: string }>;
      }>
    ).flatMap((message) => message.content);
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        id: "call-2",
        name: "send-email",
      }),
    );
    expect(parts).not.toContainEqual(
      expect.objectContaining({ type: "tool-call", id: "call-1" }),
    );
  });

  it("keeps large approved inputs within the structured-history budget", async () => {
    const input = { payload: "x".repeat(140 * 1024) };
    const approvalKey = `send-large-data:${JSON.stringify(input)}`;
    const approvalAskId = "large-approval-ask";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "tool_start",
            id: "call-large-input",
            tool: "send-large-data",
            input,
          },
          {
            type: "approval_required",
            tool: "send-large-data",
            input,
            approvalKey,
            askId: approvalAskId,
            toolCallId: "call-large-input",
          },
          {
            type: "tool_done",
            id: "call-large-input",
            tool: "send-large-data",
            result: "Awaiting human approval. This action did NOT execute.",
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-large-approval-history",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-large-approval-history",
      threadId: "thread-large-approval-history",
    });
    const first = await session.startTurn({ prompt: "Send the large data" });
    await drain(first.events);

    const continuation = await session.continueTurn?.({
      turnId: first.id,
      approval: { id: approvalAskId, approved: true },
    });
    expect(continuation).toBeDefined();
    await drain(continuation!.events);

    const request = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    expect(request.approvedToolCalls).toEqual([approvalKey]);
    expect(request.approvedToolCallAskIds).toEqual([approvalAskId]);
    const callPart = (
      request.structuredHistory as Array<{
        content: Array<Record<string, unknown>>;
      }>
    )
      .flatMap((message) => message.content)
      .find(
        (part) => part.type === "tool-call" && part.id === "call-large-input",
      );
    expect(callPart).toMatchObject({
      type: "tool-call",
      id: "call-large-input",
      name: "send-large-data",
      input,
      approvalAskId,
    });
    expect(callPart).not.toHaveProperty("approvalKey");
    expect(
      new TextEncoder().encode(JSON.stringify(request.structuredHistory))
        .byteLength,
    ).toBeLessThanOrEqual(256 * 1024);
  });

  it("resumes the exact approved tool call with false-valued arguments", async () => {
    const approvedInput = { dryRun: false };
    const approvalKey = 'publish-release:{"dryRun":false}';
    const approvalAskId = "agent-tool-approval-ask-1";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          { type: "text", text: "Waiting for approval. " },
          {
            type: "tool_start",
            id: "call-0",
            tool: "read-release",
            input: {},
          },
          {
            type: "tool_done",
            id: "call-0",
            tool: "read-release",
            result: "Release lookup failed.",
            isError: true,
          },
          {
            type: "text",
            text: "Release lookup failed; requesting approval. ",
          },
          {
            type: "tool_start",
            id: "call-1",
            tool: "publish-release",
            input: approvedInput,
          },
          {
            type: "approval_required",
            tool: "publish-release",
            input: approvedInput,
            approvalKey,
            askId: approvalAskId,
            toolCallId: "call-1",
          },
          {
            type: "tool_done",
            id: "call-1",
            tool: "publish-release",
            result: "Awaiting human approval. This action did NOT execute.",
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "tool_start",
            id: "call-1",
            tool: "publish-release",
            input: approvedInput,
          },
          {
            type: "tool_done",
            id: "call-1",
            tool: "publish-release",
            result:
              "Audit note: the report contains ‘awaiting human approval’ and ‘did not execute’.",
            completedSideEffect: true,
            approvalPause: false,
          },
          { type: "text", text: "Release published." },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-approval",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-approval",
      threadId: "thread-approval",
    });
    const first = await session.startTurn({ prompt: "Publish it" });
    const firstEvents = await drain(first.events);
    expect(firstEvents).toContainEqual(
      expect.objectContaining({
        type: "approval-request",
        approvalId: approvalAskId,
      }),
    );
    expect(firstEvents).toContainEqual(
      expect.objectContaining({
        type: "tool-done",
        toolCallId: "call-1",
        approvalPause: true,
        approvalAskId,
      }),
    );

    const continuation = await session.continueTurn?.({
      turnId: first.id,
      prompt: "Use the result in a concise reply.",
      approval: {
        id: approvalAskId,
        approved: true,
      },
    });
    expect(continuation).toBeDefined();
    const events = await drain(continuation!.events);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "tool-done",
        toolCallId: "call-1",
        completedSideEffect: true,
        approvalPause: false,
      }),
    );

    expect(
      JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)),
    ).toMatchObject({
      message: "Use the result in a concise reply.",
      threadId: "thread-approval",
      turnId: first.id,
      internalContinuation: true,
      approvedToolCalls: [approvalKey],
      approvedToolCallAskIds: [approvalAskId],
      structuredHistory: expect.arrayContaining([
        {
          role: "user",
          content: [
            {
              type: "tool-result",
              toolCallId: "call-0",
              content: "Release lookup failed.",
              isError: true,
            },
          ],
        },
        {
          role: "assistant",
          content: [
            {
              type: "tool-call",
              id: "call-1",
              name: "publish-release",
              input: approvedInput,
              approvalAskId,
            },
          ],
        },
        {
          role: "user",
          content: [
            {
              type: "tool-result",
              toolCallId: "call-1",
              content: "Awaiting human approval. This action did NOT execute.",
              approvalPause: true,
              approvalAskId,
            },
          ],
        },
      ]),
    });
    const continuationBody = JSON.parse(
      String(fetchMock.mock.calls[1]?.[1]?.body),
    );
    expect(continuationBody.structuredHistory.slice(-6)).toEqual([
      {
        role: "assistant",
        content: [{ type: "text", text: "Waiting for approval. " }],
      },
      {
        role: "assistant",
        content: [
          { type: "tool-call", id: "call-0", name: "read-release", input: {} },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "call-0",
            content: "Release lookup failed.",
            isError: true,
          },
        ],
      },
      {
        role: "assistant",
        content: [
          {
            type: "text",
            text: "Release lookup failed; requesting approval. ",
          },
        ],
      },
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            id: "call-1",
            name: "publish-release",
            input: approvedInput,
            approvalAskId,
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "call-1",
            content: "Awaiting human approval. This action did NOT execute.",
            approvalPause: true,
            approvalAskId,
          },
        ],
      },
    ]);
    expect(events.at(-1)).toMatchObject({
      type: "done",
      reason: "complete",
    });
    const initialMessage = firstEvents.find(
      (event) => event.type === "message-start",
    );
    expect(initialMessage).toMatchObject({
      type: "message-start",
      message: { id: expect.any(String) },
    });
    expect(events.some((event) => event.type === "message-start")).toBe(false);
    expect(events.find((event) => event.type === "message-done")).toMatchObject(
      {
        message: {
          id:
            initialMessage?.type === "message-start"
              ? initialMessage.message.id
              : undefined,
          content: [
            { type: "text", text: "Waiting for approval. " },
            {
              type: "text",
              text: "Release lookup failed; requesting approval. ",
            },
            { type: "text", text: "Release published." },
          ],
        },
      },
    );

    const nextContinuation = await session.continueTurn?.({
      turnId: first.id,
      prompt: "Check the release status.",
    });
    expect(nextContinuation).toBeDefined();
    await drain(nextContinuation!.events);

    const nextRequest = JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body));
    expect(nextRequest.message).toBe("Check the release status.");
    expect(nextRequest).not.toHaveProperty("approvedToolCalls");
  });

  it("does not ask the model to rerun an approved call and keeps waiting text before the result", async () => {
    const approvedInput = { path: "skills/pop-song/SKILL.md" };
    const approvalKey = `resources:${JSON.stringify(approvedInput)}`;
    const approvalAskId = "agent-tool-approval-ask-repeat";
    const waitingText = "Waiting for your approval to run resources.";
    const resultText = "Wrote resource: skills/pop-song/SKILL.md (12 bytes)";
    const doneText = "Done — I created the shared skill.";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          { type: "text", text: waitingText },
          {
            type: "tool_start",
            id: "call-write",
            tool: "resources",
            input: approvedInput,
          },
          {
            type: "approval_required",
            tool: "resources",
            input: approvedInput,
            approvalKey,
            askId: approvalAskId,
            toolCallId: "call-write",
          },
          {
            type: "tool_done",
            id: "call-write",
            tool: "resources",
            result: "Awaiting human approval. This action did NOT execute.",
            approvalPause: true,
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "tool_start",
            id: "call-write",
            tool: "resources",
            input: approvedInput,
          },
          {
            type: "tool_done",
            id: "call-write",
            tool: "resources",
            result: resultText,
            completedSideEffect: true,
            approvalPause: false,
          },
          { type: "text", text: doneText },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-approved-repeat",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-approved-repeat",
      threadId: "thread-approved-repeat",
    });
    const first = await session.startTurn({ prompt: "Make a shared skill" });
    const firstEvents = await drain(first.events);
    const initialMessage = firstEvents.find(
      (event) => event.type === "message-start",
    );

    const continuation = await session.continueTurn?.({
      turnId: first.id,
      approval: { id: approvalAskId, approved: true },
    });
    expect(continuation).toBeDefined();
    if (!continuation) {
      throw new Error("expected an approval continuation");
    }
    const continuationEvents = await drain(continuation.events);

    const approvalRequest = JSON.parse(
      String(fetchMock.mock.calls[1]?.[1]?.body),
    );
    expect(approvalRequest.message).toBe(APPROVED_TOOL_CALL_ALREADY_RAN_PROMPT);
    expect(approvalRequest.message).not.toContain("Go ahead and run");
    expect(approvalRequest).not.toHaveProperty("approvedContinuationPrompt");

    const completedMessage = continuationEvents.find(
      (event) => event.type === "message-done",
    );
    expect(completedMessage).toMatchObject({
      type: "message-done",
      message: {
        id:
          initialMessage?.type === "message-start"
            ? initialMessage.message.id
            : undefined,
        content: [
          { type: "text", text: waitingText },
          { type: "text", text: doneText },
        ],
      },
    });

    const historyTexts = (
      (approvalRequest.structuredHistory ?? []) as Array<{
        content: Array<Record<string, unknown>>;
      }>
    )
      .flatMap((message) => message.content)
      .flatMap((part) => {
        if (part.type === "text" && typeof part.text === "string") {
          return [part.text];
        }
        if (part.type === "tool-result" && typeof part.content === "string") {
          return [part.content];
        }
        return [];
      });
    const waitingInApprovalHistory = historyTexts.findIndex((text) =>
      text.includes("Waiting for your approval to run resources."),
    );
    const pauseResultAt = historyTexts.findIndex((text) =>
      text.includes("Awaiting human approval"),
    );
    expect(waitingInApprovalHistory).toBeGreaterThanOrEqual(0);
    expect(pauseResultAt).toBeGreaterThanOrEqual(0);
    expect(waitingInApprovalHistory).toBeLessThan(pauseResultAt);

    const followUp = await session.startTurn({
      prompt: "Thanks",
      messages: [
        {
          id: "originating-user",
          role: "user",
          content: [{ type: "text", text: "Make a shared skill" }],
        },
        {
          id:
            initialMessage?.type === "message-start"
              ? initialMessage.message.id
              : "assistant-1",
          role: "assistant",
          content: [
            { type: "text", text: waitingText },
            {
              type: "tool-call",
              toolCallId: "call-write",
              toolName: "resources",
              input: approvedInput,
              approval: { approvalKey, askId: approvalAskId },
            },
            {
              type: "tool-result",
              toolCallId: "call-write",
              toolName: "resources",
              result: resultText,
            },
            { type: "text", text: doneText },
          ],
        },
      ],
    });
    await drain(followUp.events);

    const followUpRequest = JSON.parse(
      String(fetchMock.mock.calls[2]?.[1]?.body),
    );
    expect(followUpRequest.message).toBe("Thanks");
    expect(JSON.stringify(followUpRequest)).not.toContain(
      "Go ahead and run the requested action.",
    );
    const orderedTexts = (
      (followUpRequest.structuredHistory ??
        followUpRequest.history ??
        []) as Array<{
        content?: Array<Record<string, unknown>>;
        role?: string;
      }>
    ).flatMap((message) => {
      if (Array.isArray(message.content)) {
        return message.content.flatMap((part) => {
          if (part.type === "text" && typeof part.text === "string") {
            return [part.text];
          }
          if (part.type === "tool-result" && typeof part.content === "string") {
            return [part.content];
          }
          return [];
        });
      }
      return typeof message.content === "string" ? [message.content] : [];
    });
    const waitingAt = orderedTexts.findIndex((text) =>
      text.includes("Waiting for your approval to run resources."),
    );
    const resultAt = orderedTexts.findIndex((text) =>
      text.includes("Wrote resource:"),
    );
    const doneAt = orderedTexts.findIndex((text) =>
      text.includes("Done — I created the shared skill."),
    );
    expect(waitingAt).toBeGreaterThanOrEqual(0);
    expect(resultAt).toBeGreaterThanOrEqual(0);
    expect(waitingAt).toBeLessThan(resultAt);
    expect(doneAt === -1 || waitingAt < doneAt).toBe(true);
  });

  it("sends approver instructions with the already-ran note on an approval continuation", async () => {
    const approvedInput = { path: "docs/api.md" };
    const approvalKey = `resources:${JSON.stringify(approvedInput)}`;
    const approvalAskId = "agent-tool-approval-ask-instructions";
    const callerPrompt =
      "Also mention the breaking change in the release summary.";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "text",
            text: "Waiting for your approval to run resources.",
          },
          {
            type: "tool_start",
            id: "call-write",
            tool: "resources",
            input: approvedInput,
          },
          {
            type: "approval_required",
            tool: "resources",
            input: approvedInput,
            approvalKey,
            askId: approvalAskId,
            toolCallId: "call-write",
          },
          {
            type: "tool_done",
            id: "call-write",
            tool: "resources",
            result: "Awaiting human approval. This action did NOT execute.",
            approvalPause: true,
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(
        sseResponse([
          { type: "text", text: "Done — the release summary mentions it." },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-approved-instructions",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-approved-instructions",
      threadId: "thread-approved-instructions",
    });
    const first = await session.startTurn({ prompt: "Document the API" });
    await drain(first.events);

    const continuation = await session.continueTurn?.({
      turnId: first.id,
      approval: { id: approvalAskId, approved: true },
      prompt: callerPrompt,
    });
    expect(continuation).toBeDefined();
    if (!continuation) {
      throw new Error("expected an approval continuation");
    }
    await drain(continuation.events);

    const approvalRequest = JSON.parse(
      String(fetchMock.mock.calls[1]?.[1]?.body),
    );
    expect(approvalRequest.message).toBe(callerPrompt);
    expect(approvalRequest.approvedContinuationPrompt).toBe(true);
    expect(approvalRequest.approvedToolCalls).toEqual([approvalKey]);
    expect(approvalRequest.approvedToolCallAskIds).toEqual([approvalAskId]);

    const laterContinuation = await session.continueTurn?.({
      prompt: "Continue",
    });
    expect(laterContinuation).toBeDefined();
    if (!laterContinuation) {
      throw new Error("expected a later continuation");
    }
    await drain(laterContinuation.events);
    const laterRequest = JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body));
    expect(laterRequest.message).toBe("Continue");
    expect(laterRequest).not.toHaveProperty("approvedContinuationPrompt");
    expect(laterRequest).not.toHaveProperty("approvedToolCalls");
    expect(laterRequest).not.toHaveProperty("approvedToolCallAskIds");
  });

  it("attaches a renewed approval ask to the exact resumed paused call", async () => {
    const approvalInput = { destination: "release-channel" };
    const approvalKey = `publish-release:${JSON.stringify(approvalInput)}`;
    const firstAskId = "release-approval-first";
    const renewedAskId = "release-approval-renewed";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "tool_start",
            id: "call-publish-release",
            tool: "publish-release",
            input: approvalInput,
          },
          {
            type: "approval_required",
            tool: "publish-release",
            input: approvalInput,
            approvalKey,
            askId: firstAskId,
            toolCallId: "call-publish-release",
          },
          {
            type: "tool_done",
            id: "call-publish-release",
            tool: "publish-release",
            result: "Awaiting approval. This action did NOT execute.",
            approvalPause: true,
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "tool_start",
            id: "call-publish-release",
            tool: "publish-release",
            input: approvalInput,
          },
          {
            type: "approval_required",
            tool: "publish-release",
            input: approvalInput,
            approvalKey,
            askId: renewedAskId,
            toolCallId: "call-publish-release",
          },
          {
            type: "tool_done",
            id: "call-publish-release",
            tool: "publish-release",
            result: "Awaiting fresh approval. This action did NOT execute.",
            approvalPause: true,
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "tool_start",
            id: "call-publish-release",
            tool: "publish-release",
            input: approvalInput,
          },
          {
            type: "tool_done",
            id: "call-publish-release",
            tool: "publish-release",
            result: "Release published.",
            completedSideEffect: true,
            approvalPause: false,
          },
          { type: "done" },
        ]),
      );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-renewed-approval",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-renewed-approval",
      threadId: "thread-renewed-approval",
    });
    const first = await session.startTurn({ prompt: "Publish the release" });
    await drain(first.events);

    const firstContinuation = await session.continueTurn?.({
      turnId: first.id,
      approval: { id: firstAskId, approved: true },
    });
    expect(firstContinuation).toBeDefined();
    expect(firstContinuation!.id).not.toBe(first.id);
    const renewedEvents = await drain(firstContinuation!.events);
    expect(renewedEvents).toContainEqual(
      expect.objectContaining({
        type: "approval-request",
        approvalId: renewedAskId,
        toolCallId: "call-publish-release",
      }),
    );

    const renewedContinuation = await session.continueTurn?.({
      turnId: firstContinuation!.id,
      approval: { id: renewedAskId, approved: true },
    });
    expect(renewedContinuation).toBeDefined();
    await drain(renewedContinuation!.events);

    const request = JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body));
    expect(request.turnId).toBe(first.id);
    expect(request.approvedToolCallAskIds).toEqual([renewedAskId]);
    expect(request.structuredHistory).toEqual(
      expect.arrayContaining([
        {
          role: "assistant",
          content: [
            {
              type: "tool-call",
              id: "call-publish-release",
              name: "publish-release",
              input: approvalInput,
              approvalAskId: renewedAskId,
            },
          ],
        },
        {
          role: "user",
          content: [
            {
              type: "tool-result",
              toolCallId: "call-publish-release",
              content: "Awaiting human approval. This action did NOT execute.",
              approvalPause: true,
              approvalAskId: renewedAskId,
            },
          ],
        },
      ]),
    );
  });

  it("rejects a key-only approval when multiple pending calls share its key", async () => {
    const approvalInput = { destination: "release-channel" };
    const approvalKey = `publish-release:${JSON.stringify(approvalInput)}`;
    const fetchMock = vi.fn().mockResolvedValueOnce(
      sseResponse([
        {
          type: "tool_start",
          id: "call-publish-release-1",
          tool: "publish-release",
          input: approvalInput,
        },
        {
          type: "approval_required",
          tool: "publish-release",
          input: approvalInput,
          approvalKey,
          toolCallId: "call-publish-release-1",
        },
        {
          type: "tool_done",
          id: "call-publish-release-1",
          tool: "publish-release",
          result: "Awaiting approval. This action did NOT execute.",
          approvalPause: true,
        },
        {
          type: "tool_start",
          id: "call-publish-release-2",
          tool: "publish-release",
          input: approvalInput,
        },
        {
          type: "approval_required",
          tool: "publish-release",
          input: approvalInput,
          approvalKey,
          toolCallId: "call-publish-release-2",
        },
        {
          type: "tool_done",
          id: "call-publish-release-2",
          tool: "publish-release",
          result: "Awaiting approval. This action did NOT execute.",
          approvalPause: true,
        },
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-ambiguous-approval",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-ambiguous-approval",
      threadId: "thread-ambiguous-approval",
    });
    const turn = await session.startTurn({ prompt: "Publish the release" });
    await drain(turn.events);

    let continuationError: unknown;
    try {
      session.continueTurn?.({
        turnId: turn.id,
        approval: { id: approvalKey, approved: true },
      });
    } catch (error) {
      continuationError = error;
    }
    expect(continuationError).toMatchObject({
      code: "approved_tool_call_history_ambiguous",
      status: 422,
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("does not replay stale approval metadata for a completed empty-result call", async () => {
    const approvalInput = { release: "1.2.3" };
    const approvalKey = 'publish-release:{"release":"1.2.3"}';
    const pendingApprovalAskId = "agent-tool-approval-pending";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "tool_start",
            id: "call-empty-result",
            tool: "publish-release",
            input: approvalInput,
          },
          {
            type: "approval_required",
            tool: "publish-release",
            approvalKey,
            input: approvalInput,
            toolCallId: "call-empty-result",
            askId: "agent-tool-approval-completed",
          },
          {
            type: "tool_done",
            id: "call-empty-result",
            tool: "publish-release",
            result: "",
            completedSideEffect: true,
            approvalPause: false,
          },
          {
            type: "tool_start",
            id: "call-pending",
            tool: "publish-release",
            input: approvalInput,
          },
          {
            type: "approval_required",
            tool: "publish-release",
            approvalKey,
            input: approvalInput,
            toolCallId: "call-pending",
            askId: pendingApprovalAskId,
          },
          {
            type: "tool_done",
            id: "call-pending",
            tool: "publish-release",
            result: "Awaiting human approval. This action did NOT execute.",
            approvalPause: true,
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-stale-empty-approval",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-stale-empty-approval",
      threadId: "thread-stale-empty-approval",
    });
    const first = await session.startTurn({ prompt: "Publish it" });
    await drain(first.events);

    const continuation = await session.continueTurn?.({
      turnId: first.id,
      approval: { id: pendingApprovalAskId, approved: true },
    });
    expect(continuation).toBeDefined();
    await drain(continuation!.events);

    const request = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    const history = request.structuredHistory as Array<{
      content: Array<{ type: string; content?: string; toolCallId?: string }>;
    }>;
    const parts = history.flatMap((message) => message.content);
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "tool-result",
        toolCallId: "call-empty-result",
        content: "",
      }),
    );
    expect(parts).not.toContainEqual(
      expect.objectContaining({
        type: "tool-result",
        toolCallId: "call-empty-result",
        content: expect.stringContaining("did NOT execute"),
      }),
    );
  });

  it("does not send an ask id as the approved tool key when no call is linked", async () => {
    const approvalAskId = "agent-tool-approval-unlinked";
    const fetchMock = vi.fn().mockResolvedValueOnce(
      sseResponse([
        {
          type: "tool_start",
          id: "call-read-release",
          tool: "read-release",
          input: {},
        },
        {
          type: "approval_required",
          tool: "publish-release",
          input: { version: "1.2.3" },
          approvalKey: 'publish-release:{"version":"1.2.3"}',
          askId: approvalAskId,
          toolCallId: "missing-call-id",
        },
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-unlinked-approval",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-unlinked-approval",
      threadId: "thread-unlinked-approval",
    });
    const first = await session.startTurn({ prompt: "Publish the release" });
    const events = await drain(first.events);

    expect(events).toContainEqual(
      expect.objectContaining({
        type: "approval-request",
        approvalId: approvalAskId,
      }),
    );
    expect(session.continueTurn).toBeDefined();
    expect(() =>
      session.continueTurn!({
        turnId: first.id,
        approval: { id: approvalAskId, approved: true },
      }),
    ).toThrow("The agent run failed.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    {
      label: "ask-ID approval",
      approval: {
        approvalKey: "send-large-data:approved-input",
        askId: "missing-input-ask",
      },
      metadata: {
        agentNativeApprovedToolCalls: ["send-large-data:approved-input"],
        agentNativeApprovedToolCallAskIds: ["missing-input-ask"],
      },
      resultAskId: "missing-input-ask",
      selector: "ask-id",
    },
    {
      label: "legacy key-only approval",
      approval: {
        approvalKey: "send-large-data:approved-input",
        askId: undefined,
      },
      metadata: {
        agentNativeApprovedToolCalls: ["send-large-data:approved-input"],
        agentNativeApprovedToolCallAskIds: undefined,
      },
      resultAskId: undefined,
      selector: "legacy",
    },
  ])(
    "fails closed when an approved replay has no input ($label)",
    async ({ approval, metadata, resultAskId, selector }) => {
      const fetchMock = vi.fn();
      const runtime = createAgentNativeChatRuntime({
        apiUrl: "/_agent-native/agent-chat",
        threadId: `thread-missing-approved-input-${selector}`,
        fetch: fetchMock as typeof fetch,
      });
      const session = await runtime.createSession();
      const toolCallId = "call-missing-approved-input";

      await expect(
        Promise.resolve().then(() =>
          session.startTurn({
            prompt: "Approve sending the data",
            metadata,
            messages: [
              {
                id: "old-approved-call",
                role: "assistant",
                content: [
                  {
                    type: "tool-call",
                    toolCallId,
                    toolName: "send-large-data",
                    approval,
                  },
                ],
              },
              {
                id: "old-approved-result",
                role: "user",
                content: [
                  {
                    type: "tool-result",
                    toolCallId,
                    toolName: "send-large-data",
                    result:
                      "Awaiting human approval. This action did NOT execute.",
                    approvalPause: true,
                    ...(resultAskId ? { approvalAskId: resultAskId } : {}),
                  },
                ],
              },
            ],
          }),
        ),
      ).rejects.toMatchObject({
        code: "approved_tool_call_input_unavailable",
        status: 422,
        retryable: false,
      });
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("keeps an explicit empty input for an approved replay", async () => {
    const approvalKey = "send-large-data:{}";
    const approvalAskId = "empty-input-ask";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-explicit-empty-approved-input",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession();
    const turn = await session.startTurn({
      prompt: "Approve sending the data",
      metadata: {
        agentNativeApprovedToolCalls: [approvalKey],
        agentNativeApprovedToolCallAskIds: [approvalAskId],
      },
      messages: [
        {
          id: "old-approved-call",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-empty-approved-input",
              toolName: "send-large-data",
              input: {},
              approval: { approvalKey, askId: approvalAskId },
            },
          ],
        },
        {
          id: "old-approved-result",
          role: "user",
          content: [
            {
              type: "tool-result",
              toolCallId: "call-empty-approved-input",
              toolName: "send-large-data",
              result: "Awaiting human approval. This action did NOT execute.",
              approvalPause: true,
              approvalAskId,
            },
          ],
        },
      ],
    });
    await drain(turn.events);

    const request = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const parts = (
      request.structuredHistory as Array<{
        content: Array<Record<string, unknown>>;
      }>
    ).flatMap((message) => message.content);
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        id: "call-empty-approved-input",
        input: {},
      }),
    );
  });

  it("fails explicitly when an approved input cannot fit its history envelope", async () => {
    const input = { payload: "x".repeat(262_000) };
    const approvalAskId = "agent-tool-approval-large-input";
    const fetchMock = vi.fn().mockResolvedValueOnce(
      sseResponse([
        {
          type: "tool_start",
          id: "call-large-input",
          tool: "publish-release",
          input,
        },
        {
          type: "approval_required",
          tool: "publish-release",
          input,
          approvalKey: "publish-release:large-input",
          askId: approvalAskId,
          toolCallId: "call-large-input",
        },
        {
          type: "tool_done",
          id: "call-large-input",
          tool: "publish-release",
          result: "Awaiting human approval. This action did NOT execute.",
          approvalPause: true,
        },
        { type: "done" },
      ]),
    );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-large-approved-input",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-large-approved-input",
      threadId: "thread-large-approved-input",
    });
    const first = await session.startTurn({ prompt: "Publish the release" });
    await drain(first.events);

    expect(session.continueTurn).toBeDefined();
    await expect(
      session.continueTurn!({
        turnId: first.id,
        approval: { id: approvalAskId, approved: true },
      }),
    ).rejects.toMatchObject({
      code: "http_413",
      status: 413,
      retryable: false,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("resumes an approved tool call that has no result part", async () => {
    const approvedInput = { content: "Create a shared skill." };
    const approvalKey = 'write-resource:{"content":"Create a shared skill."}';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "tool_start",
            id: "call-prior",
            tool: "read-resource",
            input: { path: "skills/example/SKILL.md" },
          },
          {
            type: "tool_start",
            id: "call-approved",
            tool: "write-resource",
            input: approvedInput,
          },
          {
            type: "approval_required",
            tool: "write-resource",
            input: approvedInput,
            approvalKey,
            toolCallId: "call-approved",
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-pending-approval-result",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-pending-approval-result",
      threadId: "thread-pending-approval-result",
    });
    const first = await session.startTurn({ prompt: "Write this skill." });
    await drain(first.events);

    const continuation = await session.continueTurn?.({
      turnId: first.id,
      approval: { id: approvalKey, approved: true },
    });
    expect(continuation).toBeDefined();
    await drain(continuation!.events);

    const body = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    expect(body).toMatchObject({
      approvedToolCalls: [approvalKey],
      structuredHistory: expect.arrayContaining([
        {
          role: "assistant",
          content: [
            {
              type: "tool-call",
              id: "call-approved",
              name: "write-resource",
              input: approvedInput,
              approvalKey,
            },
          ],
        },
        {
          role: "user",
          content: [
            {
              type: "tool-result",
              toolCallId: "call-approved",
              content: "Awaiting human approval. This action did NOT execute.",
              approvalPause: true,
            },
          ],
        },
      ]),
    });
    expect(JSON.stringify(body.structuredHistory)).not.toContain("call-prior");
  });

  it("preserves the original brief in bounded history without assistant reasoning", async () => {
    const originalBrief =
      "Create a LinkedIn ad at exactly 1200x627. Keep it on one static canvas.";
    const laterContext = Array.from({ length: 140 }, (_, index) => ({
      id: `assistant-context-${index}`,
      role: "assistant" as const,
      content: [
        { type: "reasoning" as const, text: `Private scratch ${index}.` },
        { type: "text" as const, text: `Prior design context ${index}.` },
      ],
    }));
    const currentFollowUp = "Make it more vivid.";
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-preserve-original-brief",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({
      prompt: currentFollowUp,
      messages: [
        {
          id: "user-original-brief",
          role: "user",
          content: [{ type: "text", text: originalBrief }],
        },
        ...laterContext,
        {
          id: "user-current-follow-up",
          role: "user",
          content: [{ type: "text", text: currentFollowUp }],
        },
      ],
    });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const history = body.structuredHistory as Array<{
      role: "user" | "assistant";
      content: Array<{ type: string; text?: string }>;
    }>;
    const parts = history.flatMap((message) => message.content);
    const visibleText = parts
      .filter(
        (part) =>
          part.type === "text" &&
          part.text !==
            "Some history was omitted to keep structured history within 256 KiB and 64 tool entries.",
      )
      .map((part) => part.text);
    const historyBytes = new TextEncoder().encode(
      JSON.stringify(body.structuredHistory),
    ).byteLength;
    const plainHistoryText = (body.history as Array<{ content: string }>)
      .map((message) => message.content)
      .join("\n");

    expect(visibleText).toEqual([
      originalBrief,
      ...laterContext.slice(-127).map((message) => message.content[1]!.text),
    ]);
    expect(visibleText).toHaveLength(128);
    expect(visibleText).not.toContain(currentFollowUp);
    expect(JSON.stringify(body)).not.toContain("Private scratch");
    expect(plainHistoryText).toContain(originalBrief);
    expect(plainHistoryText).not.toContain(currentFollowUp);
    expect(plainHistoryText).not.toContain("Private scratch");
    expect(historyBytes).toBeLessThanOrEqual(256 * 1024);
    expect(parts).toContainEqual({
      type: "text",
      text: "Some history was omitted to keep structured history within 256 KiB and 64 tool entries.",
    });
  });

  it("keeps the first ask and earlier attachments through a 45-turn agentic thread", async () => {
    const firstAsk = "LinkedIn ad 1200x627 PNG";
    const messages: AgentChatRuntimeMessage[] = [
      {
        id: "user-0",
        role: "user",
        content: [
          { type: "text", text: firstAsk },
          {
            type: "file",
            filename: "brand.png",
            mediaType: "image/png",
            url: "https://files.example.test/brand.png",
          },
          {
            type: "image",
            alt: "inline.png",
            mediaType: "image/png",
            data: "data:image/png;base64,SGVsbG8=",
          },
        ],
      },
    ];
    for (let turn = 1; turn < 45; turn++) {
      messages.push(
        {
          id: `user-${turn}`,
          role: "user",
          content: [
            { type: "text", text: `Follow-up ${turn}` },
            ...(turn === 20
              ? [
                  {
                    type: "file" as const,
                    filename: "logo.svg",
                    mediaType: "image/svg+xml",
                    url: "https://files.example.test/logo.svg",
                  },
                ]
              : []),
          ],
        },
        {
          id: `assistant-${turn}`,
          role: "assistant",
          content: [
            { type: "reasoning", text: `Scratch ${turn}` },
            ...Array.from({ length: 12 }, (_, call) => [
              {
                type: "tool-call" as const,
                toolCallId: `call-${turn}-${call}`,
                toolName: "edit-design",
                input: { step: call },
              },
              {
                type: "tool-result" as const,
                toolCallId: `call-${turn}-${call}`,
                toolName: "edit-design",
                result: { ok: true },
              },
            ]).flat(),
            { type: "text", text: `Finished step ${turn}.` },
          ],
        },
      );
    }
    const currentPrompt = "Make the headline bigger";
    messages.push({
      id: "user-current",
      role: "user",
      content: [{ type: "text", text: currentPrompt }],
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-45-turn-agentic",
      fetch: fetchMock as typeof fetch,
    });
    const turn = await (
      await runtime.createSession()
    ).startTurn({ prompt: currentPrompt, messages });
    await drain(turn.events);

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const history = body.structuredHistory as Array<{
      role: "user" | "assistant";
      content: Array<{ type: string; text?: string }>;
    }>;
    const texts = history
      .flatMap((message) => message.content)
      .flatMap((part) => (part.type === "text" ? [part.text] : []));
    const serialized = JSON.stringify(body);

    expect(texts).toContain(
      `${firstAsk}\n[attached: brand.png image/png https://files.example.test/brand.png]\n[attached: inline.png image/png no durable URL available]`,
    );
    expect(texts).toContain(
      "Follow-up 20\n[attached: logo.svg image/svg+xml https://files.example.test/logo.svg]",
    );
    expect(texts).not.toContain(currentPrompt);
    expect(serialized).not.toContain("Scratch");
    expect(serialized).not.toContain("base64,");
    expect(
      new TextEncoder().encode(JSON.stringify(history)).byteLength,
    ).toBeLessThanOrEqual(256 * 1024);
    expect(texts).toContain(
      "Some history was omitted to keep structured history within 256 KiB and 64 tool entries.",
    );
  });

  it("keeps the pending approval pair ahead of oversized continuation history", async () => {
    const approvalInput = {
      release: "agentkit-acceptance",
      environment: "production",
    };
    const approvalKey =
      'accept-agentkit-release:{"environment":"production","release":"agentkit-acceptance"}';
    const serverApprovalResult =
      'Awaiting human approval to run "accept-agentkit-release". This action did NOT execute — a human must approve this specific call before it can run. The turn is paused; do not retry.';
    const approvalResult =
      "Awaiting human approval. This action did NOT execute.";
    const trailingText = "x".repeat(256 * 1024 - 300);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          { type: "text", text: "Waiting for approval." },
          {
            type: "tool_start",
            id: "call-approved-release",
            tool: "accept-agentkit-release",
            input: approvalInput,
          },
          {
            type: "approval_required",
            tool: "accept-agentkit-release",
            input: approvalInput,
            approvalKey,
            toolCallId: "call-approved-release",
          },
          {
            type: "tool_done",
            id: "call-approved-release",
            tool: "accept-agentkit-release",
            result: serverApprovalResult,
            approvalPause: true,
          },
          { type: "text", text: trailingText },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-prioritized-approval-history",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-prioritized-approval-history",
      threadId: "thread-prioritized-approval-history",
    });
    const first = await session.startTurn({ prompt: "Accept the release" });
    await drain(first.events);

    const continuation = await session.continueTurn?.({
      turnId: first.id,
      approval: { id: approvalKey, approved: true },
    });
    expect(continuation).toBeDefined();
    await drain(continuation!.events);

    const request = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    const structuredHistory = request.structuredHistory as Array<{
      content: Array<{
        type: string;
        id?: string;
        name?: string;
        toolCallId?: string;
        content?: string;
      }>;
    }>;
    const parts = structuredHistory.flatMap((message) => message.content);
    const toolResultIds = parts
      .filter((part) => part.type === "tool-result")
      .map((part) => part.toolCallId);

    expect(request).toMatchObject({
      message: APPROVED_TOOL_CALL_ALREADY_RAN_PROMPT,
      approvedToolCalls: [approvalKey],
    });
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        id: "call-approved-release",
        name: "accept-agentkit-release",
      }),
    );
    expect(toolResultIds).toContain("call-approved-release");
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "tool-result",
        toolCallId: "call-approved-release",
        content: approvalResult,
      }),
    );
    expect(parts).not.toContainEqual(
      expect.objectContaining({
        type: "tool-result",
        toolCallId: "call-approved-release",
        content: serverApprovalResult,
      }),
    );
    expect(parts).not.toContainEqual({ type: "text", text: trailingText });
  });

  it("bounds a completed sibling input while preserving the selected approval", async () => {
    const approvalInput = { payload: "a".repeat(72 * 1024) };
    const siblingInput = { payload: "s".repeat(210 * 1024) };
    const approvalKey = `send-large-data:${JSON.stringify(approvalInput)}`;
    const approvalAskId = "selected-large-call-approval";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "tool_start",
            id: "call-selected-large",
            tool: "send-large-data",
            input: approvalInput,
          },
          {
            type: "approval_required",
            tool: "send-large-data",
            input: approvalInput,
            approvalKey,
            askId: approvalAskId,
            toolCallId: "call-selected-large",
          },
          {
            type: "tool_done",
            id: "call-selected-large",
            tool: "send-large-data",
            result: "Awaiting approval. This action did NOT execute.",
            approvalPause: true,
          },
          {
            type: "tool_start",
            id: "call-skipped-large-sibling",
            tool: "send-large-data",
            input: siblingInput,
          },
          {
            type: "tool_done",
            id: "call-skipped-large-sibling",
            tool: "send-large-data",
            result: "Skipped after the earlier action paused the run.",
            completedSideEffect: false,
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-large-approval-sibling",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-large-approval-sibling",
      threadId: "thread-large-approval-sibling",
    });
    const first = await session.startTurn({ prompt: "Send the data" });
    await drain(first.events);

    const continuation = await session.continueTurn?.({
      turnId: first.id,
      approval: { id: approvalAskId, approved: true },
    });
    expect(continuation).toBeDefined();
    await drain(continuation!.events);

    const request = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    const parts = (
      request.structuredHistory as Array<{
        content: Array<{
          type: string;
          id?: string;
          name?: string;
          input?: unknown;
          toolCallId?: string;
          content?: string;
          text?: string;
        }>;
      }>
    ).flatMap((message) => message.content);
    expect(request.approvedToolCallAskIds).toEqual([approvalAskId]);
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        id: "call-selected-large",
        name: "send-large-data",
        input: approvalInput,
      }),
    );
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "tool-result",
        toolCallId: "call-selected-large",
        approvalPause: true,
        approvalAskId,
      }),
    );
    expect(JSON.stringify(request.structuredHistory)).not.toContain(
      siblingInput.payload,
    );
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "text",
        text: expect.stringContaining("Tool input omitted"),
      }),
    );
  });

  it("preserves approved tool inputs above the ordinary history value limit", async () => {
    const approvalInput = { payload: "x".repeat(70 * 1024) };
    const approvalKey = `send-large-data:${JSON.stringify(approvalInput)}`;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "tool_start",
            id: "call-large-approved",
            tool: "send-large-data",
            input: approvalInput,
          },
          {
            type: "approval_required",
            tool: "send-large-data",
            input: approvalInput,
            approvalKey,
            toolCallId: "call-large-approved",
          },
          {
            type: "tool_done",
            id: "call-large-approved",
            tool: "send-large-data",
            result: "Awaiting human approval. This action did NOT execute.",
            approvalPause: true,
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-large-approved-input",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-large-approved-input",
      threadId: "thread-large-approved-input",
    });
    const first = await session.startTurn({ prompt: "Send the data" });
    await drain(first.events);

    const continuation = await session.continueTurn?.({
      turnId: first.id,
      approval: { id: approvalKey, approved: true },
    });
    expect(continuation).toBeDefined();
    await drain(continuation!.events);

    const request = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    const parts = (
      request.structuredHistory as Array<{
        content: Array<{
          type: string;
          id?: string;
          name?: string;
          input?: unknown;
        }>;
      }>
    ).flatMap((message) => message.content);
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        id: "call-large-approved",
        name: "send-large-data",
        input: approvalInput,
      }),
    );
  });

  it("preserves only the selected oversized input when reloaded history repeats its approval key", async () => {
    const approvedInput = { payload: "x".repeat(78 * 1024) };
    const approvalKey = `send-large-data:${JSON.stringify(approvedInput)}`;
    const approvalHistoryKey = approvalKeyForHistory(approvalKey);
    const approvalAskId = "selected-reloaded-large-approval";
    const siblingApprovalAskId = "completed-sibling-large-approval";
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-reloaded-large-approval",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-reloaded-large-approval",
      threadId: "thread-reloaded-large-approval",
    });
    const turn = await session.startTurn({
      prompt: "Approve sending the data",
      metadata: {
        agentNativeApprovedToolCalls: [approvalHistoryKey],
        agentNativeApprovedToolCallAskIds: [approvalAskId],
        agentNativeContinuationTurnId: "prior-turn",
        agentNativeInternalContinuation: true,
      },
      messages: [
        {
          id: "old-other-call",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-other-large",
              toolName: "send-large-data",
              input: approvedInput,
              approval: {
                approvalKey: approvalHistoryKey,
                askId: siblingApprovalAskId,
              },
            },
          ],
        },
        {
          id: "old-other-result",
          role: "user",
          content: [
            {
              type: "tool-result",
              toolCallId: "call-other-large",
              toolName: "send-large-data",
              result: "An earlier call completed.",
              approvalPause: false,
              approvalAskId: siblingApprovalAskId,
            },
          ],
        },
        {
          id: "old-approved-call",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-approved-large",
              toolName: "send-large-data",
              input: approvedInput,
              approval: {
                approvalKey: approvalHistoryKey,
                askId: approvalAskId,
              },
            },
          ],
        },
        {
          id: "old-approved-result",
          role: "user",
          content: [
            {
              type: "tool-result",
              toolCallId: "call-approved-large",
              toolName: "send-large-data",
              result: "The action paused before execution.",
              approvalPause: true,
              approvalAskId,
            },
          ],
        },
        {
          id: "current-prompt",
          role: "user",
          content: [{ type: "text", text: "Approve sending the data" }],
        },
      ],
    });
    await drain(turn.events);

    const request = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    const parts = (
      request.structuredHistory as Array<{
        content: Array<Record<string, unknown>>;
      }>
    ).flatMap((message) => message.content);
    expect(request.approvedToolCalls).toEqual([approvalHistoryKey]);
    expect(request.approvedToolCallAskIds).toEqual([approvalAskId]);
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        id: "call-approved-large",
        input: approvedInput,
      }),
    );
    expect(parts).not.toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        id: "call-other-large",
        input: approvedInput,
      }),
    );
    expect(
      new TextEncoder().encode(JSON.stringify(request.structuredHistory))
        .byteLength,
    ).toBeLessThanOrEqual(256 * 1024);
  });

  it("rejects key-only oversized replay when reloaded history repeats its approval key", async () => {
    const input = { payload: "x".repeat(78 * 1024) };
    const approvalKey = `send-large-data:${JSON.stringify(input)}`;
    const fetchMock = vi.fn();
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-reloaded-ambiguous-large-approval",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-reloaded-ambiguous-large-approval",
      threadId: "thread-reloaded-ambiguous-large-approval",
    });

    await expect(
      session.startTurn({
        prompt: "Approve sending the data",
        metadata: {
          agentNativeApprovedToolCalls: [approvalKey],
          agentNativeContinuationTurnId: "prior-turn",
          agentNativeInternalContinuation: true,
        },
        messages: [
          {
            id: "completed-sibling-call",
            role: "assistant",
            content: [
              {
                type: "tool-call",
                toolCallId: "call-completed-sibling",
                toolName: "send-large-data",
                input,
                approval: { approvalKey, askId: "completed-sibling-ask" },
              },
            ],
          },
          {
            id: "completed-sibling-result",
            role: "user",
            content: [
              {
                type: "tool-result",
                toolCallId: "call-completed-sibling",
                toolName: "send-large-data",
                result: "The earlier action completed.",
                approvalPause: false,
                approvalAskId: "completed-sibling-ask",
              },
            ],
          },
          {
            id: "pending-call",
            role: "assistant",
            content: [
              {
                type: "tool-call",
                toolCallId: "call-pending-large",
                toolName: "send-large-data",
                input,
                approval: { approvalKey, askId: "pending-large-ask" },
              },
            ],
          },
          {
            id: "pending-result",
            role: "user",
            content: [
              {
                type: "tool-result",
                toolCallId: "call-pending-large",
                toolName: "send-large-data",
                result: "The action paused before execution.",
                approvalPause: true,
                approvalAskId: "pending-large-ask",
              },
            ],
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: "approved_tool_call_history_ambiguous",
      status: 422,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("replays the approved call when its paused result was not streamed", async () => {
    const approvalContent = `# Shared skill\n\n${"x".repeat(2600)}`;
    const approvalInput = {
      action: "write",
      content: approvalContent,
      path: "skills/example/SKILL.md",
      scope: "shared",
    };
    const approvalKey = `resources:${JSON.stringify(approvalInput)}`;
    const skippedToolEvents = Array.from({ length: 64 }, (_, index) => {
      const id = `call-skipped-${index}`;
      return [
        {
          type: "tool_start",
          id,
          tool: "resources",
          input: { ...approvalInput, path: `skills/skipped-${index}/SKILL.md` },
        },
        {
          type: "tool_done",
          id,
          tool: "resources",
          result:
            "Not executed: write-resource was called after an earlier action paused this turn.",
          completedSideEffect: false,
        },
      ];
    }).flat();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "tool_start",
            id: "call-unapproved-pending",
            tool: "resources",
            input: { ...approvalInput, path: "skills/other/SKILL.md" },
          },
          {
            type: "tool_start",
            id: "call-approved-pending",
            tool: "resources",
            input: approvalInput,
          },
          {
            type: "approval_required",
            tool: "resources",
            input: approvalInput,
            approvalKey,
            toolCallId: "call-approved-pending",
          },
          ...skippedToolEvents,
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-missing-paused-tool-result",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-missing-paused-tool-result",
      threadId: "thread-missing-paused-tool-result",
    });
    const first = await session.startTurn({ prompt: "Write this resource" });
    await drain(first.events);

    const continuation = await session.continueTurn?.({
      turnId: first.id,
      approval: { id: approvalKey, approved: true },
    });
    expect(continuation).toBeDefined();
    await drain(continuation!.events);

    const request = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    const parts = (
      request.structuredHistory as Array<{
        content: Array<{
          type: string;
          id?: string;
          name?: string;
          input?: unknown;
          toolCallId?: string;
          content?: string;
        }>;
      }>
    ).flatMap((message) => message.content);

    expect(request.approvedToolCalls).toEqual([approvalKey]);
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        id: "call-approved-pending",
        name: "resources",
        input: approvalInput,
      }),
    );
    expect(parts).toContainEqual(
      expect.objectContaining({
        type: "tool-result",
        toolCallId: "call-approved-pending",
        content: expect.stringContaining("did NOT execute"),
      }),
    );
    expect(parts).not.toContainEqual(
      expect.objectContaining({
        type: "tool-call",
        id: "call-unapproved-pending",
      }),
    );
  });

  it("rejects a key-only approval with many same-key pending calls", async () => {
    const approvalInput = { path: "skills/example/SKILL.md" };
    const approvalKey = `resources:${JSON.stringify(approvalInput)}`;
    const approvedCalls = Array.from({ length: 64 }, (_, index) => {
      const id = `call-approved-${index}`;
      return [
        {
          type: "tool_start",
          id,
          tool: "resources",
          input: approvalInput,
        },
        {
          type: "approval_required",
          tool: "resources",
          input: approvalInput,
          approvalKey,
          toolCallId: id,
        },
      ];
    }).flat();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          ...approvedCalls,
          {
            type: "tool_start",
            id: "call-later-skipped",
            tool: "resources",
            input: { path: "skills/other/SKILL.md" },
          },
          {
            type: "tool_done",
            id: "call-later-skipped",
            tool: "resources",
            result: "Not executed after the turn paused.",
            completedSideEffect: false,
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-repeated-approval-key-capacity",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-repeated-approval-key-capacity",
      threadId: "thread-repeated-approval-key-capacity",
    });
    const first = await session.startTurn({ prompt: "Write the resource" });
    await drain(first.events);

    let continuationError: unknown;
    try {
      session.continueTurn?.({
        turnId: first.id,
        approval: { id: approvalKey, approved: true },
      });
    } catch (error) {
      continuationError = error;
    }
    expect(continuationError).toMatchObject({
      code: "approved_tool_call_history_ambiguous",
      status: 422,
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("bounds supplemental approval history and omits oversized metadata", async () => {
    const oversizedToolCallId = "i".repeat(64 * 1024 + 1);
    const oversizedToolName = "n".repeat(64 * 1024 + 1);
    const approvalKey = `${oversizedToolName}:{}`;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          { type: "text", text: "x".repeat(280 * 1024) },
          {
            type: "tool_start",
            id: oversizedToolCallId,
            tool: oversizedToolName,
            input: {},
          },
          {
            type: "approval_required",
            tool: oversizedToolName,
            input: {},
            approvalKey,
            toolCallId: oversizedToolCallId,
          },
          {
            type: "tool_done",
            id: oversizedToolCallId,
            tool: oversizedToolName,
            result: "Result omitted with oversized metadata.",
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(sseResponse([{ type: "done" }]));
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-bounded-approval-history",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({
      id: "thread-bounded-approval-history",
      threadId: "thread-bounded-approval-history",
    });
    const first = await session.startTurn({ prompt: "Run it" });
    await drain(first.events);
    const continuation = await session.continueTurn?.({
      turnId: first.id,
      approval: { id: approvalKey, approved: true },
    });
    expect(continuation).toBeDefined();
    await drain(continuation!.events);

    const body = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    const history = body.structuredHistory as Array<{
      content: Array<{
        type: string;
        id?: string;
        name?: string;
        toolCallId?: string;
        text?: string;
      }>;
    }>;
    const parts = history.flatMap((message) => message.content);
    const historyBytes = new TextEncoder().encode(
      JSON.stringify(body.structuredHistory),
    ).byteLength;

    expect(historyBytes).toBeLessThanOrEqual(256 * 1024);
    expect(JSON.stringify(body.structuredHistory)).not.toContain(
      oversizedToolCallId,
    );
    expect(JSON.stringify(body.structuredHistory)).not.toContain(
      oversizedToolName,
    );
    expect(parts).toContainEqual({
      type: "text",
      text: "Tool call omitted from history because its ID or name exceeds 64 KiB.",
    });
    expect(parts).toContainEqual({
      type: "text",
      text: "Tool result omitted from history because its ID or name exceeds 64 KiB.",
    });
    expect(parts.some((part) => part.type === "tool-call")).toBe(false);
    expect(parts.some((part) => part.type === "tool-result")).toBe(false);
    expect(parts).toContainEqual({
      type: "text",
      text: "Some history was omitted to keep structured history within 256 KiB and 64 tool entries.",
    });
  });

  it("resolves a denied approval without starting another agent run", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "approval_required",
            tool: "publish-release",
            approvalKey: "publish-release:{}",
            askId: "agent-tool-approval-denied",
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), { status: 200 }),
      );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-denial",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({ id: "thread-denial" });
    const first = await session.startTurn({ prompt: "Publish it" });
    await drain(first.events);

    const continuation = await session.continueTurn?.({
      turnId: first.id,
      approval: {
        id: "agent-tool-approval-denied",
        approved: false,
      },
    });
    expect(continuation).toBeDefined();
    expect(await drain(continuation!.events)).toEqual([
      { type: "done", reason: "complete" },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "/_agent-native/agent-chat/threads/thread-denial/approval-resolution",
    );
    expect(JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body))).toEqual({
      approvalId: "agent-tool-approval-denied",
      decision: "deny",
    });
  });

  it("does not complete a denied approval when the server did not apply it", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "approval_required",
            tool: "publish-release",
            approvalKey: "publish-release:{}",
            askId: "agent-tool-approval-denied",
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: "Approval denial could not be applied",
            code: "approval_denial_not_applied",
            retryable: false,
          }),
          {
            status: 409,
          },
        ),
      );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-denial",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({ id: "thread-denial" });
    const first = await session.startTurn({ prompt: "Publish it" });
    await drain(first.events);

    await expect(
      session.continueTurn?.({
        turnId: first.id,
        approval: {
          id: "agent-tool-approval-denied",
          approved: false,
        },
      }),
    ).rejects.toThrow("Approval denial could not be applied");
  });

  it("dismisses a denial card when the approval was already resolved", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        sseResponse([
          {
            type: "approval_required",
            tool: "publish-release",
            approvalKey: "publish-release:{}",
            askId: "agent-tool-approval-resolved",
          },
          { type: "done" },
        ]),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: "Approval is no longer pending",
            code: "approval_not_pending",
            retryable: false,
          }),
          { status: 409 },
        ),
      );
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      threadId: "thread-denial",
      fetch: fetchMock as typeof fetch,
    });
    const session = await runtime.createSession({ id: "thread-denial" });
    const first = await session.startTurn({ prompt: "Publish it" });
    await drain(first.events);

    const continuation = await session.continueTurn?.({
      turnId: first.id,
      approval: {
        id: "agent-tool-approval-resolved",
        approved: false,
      },
    });

    expect(continuation).toBeDefined();
    expect(await drain(continuation!.events)).toEqual([
      { type: "done", reason: "complete" },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("loadedSkillSlugsFromMessages", () => {
  const read = (
    id: string,
    slug: string,
    result: string,
    isError = false,
  ): AgentChatRuntimeMessage[] => [
    {
      id: `${id}-call`,
      role: "assistant",
      content: [
        {
          type: "tool-call",
          toolCallId: id,
          toolName: "docs-search",
          input: { slug },
        },
      ],
    },
    {
      id: `${id}-result`,
      role: "user",
      content: [
        {
          type: "tool-result",
          toolCallId: id,
          toolName: "docs-search",
          resultText: result,
          ...(isError ? { isError: true } : {}),
        },
      ],
    },
  ];

  it("lists successful skill reads across turns, most recent last", () => {
    expect(
      loadedSkillSlugsFromMessages([
        ...read("a", "skill-slide-design", "# Skill: slide-design\n..."),
        ...read("b", "skill-slide-editing", "# Skill: slide-editing\n..."),
        ...read("c", "skill-missing", "Doc not found: skill-missing"),
        ...read("d", "skill-broken", "# Skill: broken", true),
        ...read("e", "agents-template", "# Template AGENTS.md"),
        ...read("f", "skill-slide-design", "# Skill: slide-design\n..."),
      ]),
    ).toEqual(["skill-slide-editing", "skill-slide-design"]);
  });
});
