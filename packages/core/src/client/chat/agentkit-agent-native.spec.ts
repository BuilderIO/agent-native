import { AgentKitClient } from "@agent-native/agentkit/client";
import {
  AGENT_NATIVE_SUBMISSION_DEADLINES_CAPABILITY_ID,
  createAgentKitProtocolVersionOffer,
  fingerprintAgentSubmissionAttachment,
  resumeEntryFromApproval,
  submissionAttachmentsMatch,
} from "@agent-native/agentkit/protocol";
import type {
  AgentEvent,
  AgentSubmissionPayload,
} from "@agent-native/agentkit/protocol";
import { describe, expect, it, vi } from "vitest";

import {
  buildUserMessage,
  foldUnstartedTurnFailure,
  mergeThreadDataForClientSave,
  upsertUserMessage,
} from "../../agent/thread-data-builder.js";
import { projectRootAssistantMessages } from "../../agent/thread-message-projection.js";
import { RUN_NOT_STARTED_METADATA_KEY } from "../../shared/agent-chat-run-not-started.js";
import { AGENT_CHAT_THREAD_ABSENCE_HEADER } from "../../shared/agent-chat.js";
import { agentTroubleCauseForCode } from "../../shared/analytics-events.js";
import {
  AgentChatAiSetupRequiredError,
  resetAgentEngineReadinessForTests,
} from "../agent-engine-readiness.js";
import { registerBeforeAgentTurnFlush } from "../application-state.js";
import {
  createAgentNativeAgentKitTransport as createAgentNativeAgentKitTransportImplementation,
  withQueuedMessageHistory,
} from "./agentkit-agent-native.js";
import { AGENT_NATIVE_PROTOCOL_METADATA_KEY } from "./agentkit-protocol.js";
import type { RunOutcomeReport } from "./run-outcome.js";
import {
  AGENT_CALL_APPROVAL_WIDGET_KIND,
  createAgentNativeChatRuntime,
  createHttpAgentChatRuntime,
  type AgentChatRuntime,
  type AgentChatRuntimeKnownEvent,
  type AgentChatRuntimeTurnInput,
} from "./runtime.js";

const runStateMocks = vi.hoisted(() => ({
  dispatchAgentChatRunning: vi.fn(),
}));

vi.mock("../use-agent-chat-running-threads.js", () => runStateMocks);

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("projectRootAssistantMessages", () => {
  it("counts event-associated durable replies when deciding whether a run is ambiguous", () => {
    const runId = "run-with-event-associated-root";
    const projection = projectRootAssistantMessages({
      rootMessages: [
        {
          id: "root-explicit",
          role: "assistant",
          status: { type: "complete" },
          content: [{ type: "text", text: "Done." }],
          metadata: { runId },
        },
        {
          id: "root-event-associated",
          role: "assistant",
          status: { type: "complete" },
          content: [{ type: "text", text: "Done." }],
        },
      ],
      snapshotMessages: [
        {
          id: "snapshot-canonical",
          role: "assistant",
          parts: [{ type: "text", text: "Done." }],
          metadata: { runId },
        },
        {
          id: "snapshot-duplicate",
          role: "assistant",
          parts: [{ type: "text", text: "Done.\nDone." }],
          metadata: { runId },
        },
      ],
      events: [
        {
          type: "message.completed",
          runId,
          message: { id: "root-event-associated", role: "assistant" },
        },
      ],
    });

    expect(projection.representedRootMessageIds).not.toContain("root-explicit");
    expect(projection.supersededSnapshotMessageIds).not.toContain(
      "snapshot-duplicate",
    );
  });

  it("keeps the durable answer when the only snapshot repeats it", () => {
    const runId = "run-with-only-repeated-snapshot";
    const projection = projectRootAssistantMessages({
      rootMessages: [
        {
          id: "root-answer",
          role: "assistant",
          status: { type: "complete" },
          content: [{ type: "text", text: "Done." }],
          metadata: { runId },
        },
      ],
      snapshotMessages: [
        {
          id: "snapshot-repeated",
          role: "assistant",
          parts: [{ type: "text", text: "Done.\nDone." }],
          metadata: { runId },
        },
      ],
    });

    expect(projection.representedRootMessageIds).not.toContain("root-answer");
    expect(projection.supersededSnapshotMessageIds).toContain(
      "snapshot-repeated",
    );
  });

  it("keeps one exact copy and suppresses additional exact and repeated copies", () => {
    const runId = "run-with-multiple-exact-snapshots";
    const projection = projectRootAssistantMessages({
      rootMessages: [
        {
          id: "root-answer",
          role: "assistant",
          status: { type: "complete" },
          content: [{ type: "text", text: "Done." }],
          metadata: { runId },
        },
      ],
      snapshotMessages: [
        {
          id: "snapshot-canonical",
          role: "assistant",
          parts: [{ type: "text", text: "Done." }],
          metadata: { runId },
        },
        {
          id: "snapshot-exact-copy",
          role: "assistant",
          parts: [{ type: "text", text: "Done." }],
          metadata: { runId },
        },
        {
          id: "snapshot-repeated-copy",
          role: "assistant",
          parts: [{ type: "text", text: "Done.\nDone." }],
          metadata: { runId },
        },
      ],
    });

    expect(
      projection.snapshotMessageIdsByRootMessageId.get("root-answer"),
    ).toBe("snapshot-canonical");
    expect(projection.supersededSnapshotMessageIds).toEqual(
      new Set(["snapshot-exact-copy", "snapshot-repeated-copy"]),
    );
  });

  it("keeps durable tool calls when an exact-text snapshot omits them", () => {
    const runId = "run-with-durable-tool-call";
    const projection = projectRootAssistantMessages({
      rootMessages: [
        {
          id: "root-answer",
          role: "assistant",
          status: { type: "complete" },
          content: [
            { type: "text", text: "Done." },
            {
              type: "tool-call",
              toolCallId: "call-1",
              toolName: "search",
              args: { query: "example" },
              result: { ok: true },
            },
          ],
          metadata: { runId },
        },
      ],
      snapshotMessages: [
        {
          id: "snapshot-canonical",
          role: "assistant",
          parts: [{ type: "text", text: "Done." }],
          metadata: { runId },
        },
        {
          id: "snapshot-repeated",
          role: "assistant",
          parts: [{ type: "text", text: "Done.\nDone." }],
          metadata: { runId },
        },
      ],
    });

    expect(projection.representedRootMessageIds).not.toContain("root-answer");
    expect(projection.supersededSnapshotMessageIds).toEqual(
      new Set(["snapshot-canonical", "snapshot-repeated"]),
    );
  });
});

function createAgentNativeAgentKitTransport(
  options: Parameters<
    typeof createAgentNativeAgentKitTransportImplementation
  >[0],
) {
  const fetchImpl = options.fetch ?? fetch;
  return createAgentNativeAgentKitTransportImplementation({
    ...options,
    fetch: (async (input, init) => {
      const url = String(input);
      if (url.includes("/_agent-native/agent-engine/status")) {
        return json({ configured: true, chatEligible: true });
      }
      if (url.endsWith("/_agent-native/agent-chat/capabilities")) {
        return json({
          [AGENT_NATIVE_SUBMISSION_DEADLINES_CAPABILITY_ID]: true,
        });
      }
      return fetchImpl(input, init);
    }) as typeof fetch,
  });
}

function resumableNativeRuntime(
  events: AgentChatRuntimeKnownEvent[],
): AgentChatRuntime {
  const runtime = createAgentNativeChatRuntime();
  runtime.readRunState = async (input) => ({
    status: "running",
    runId: input.runId ?? "run-test",
  });
  runtime.subscribe = async () =>
    (async function* () {
      yield* events;
    })();
  return runtime;
}

describe("createAgentNativeAgentKitTransport", () => {
  it.each([
    { role: "assistant", id: "partial-assistant" },
    { role: "tool", id: "tool-only" },
  ])(
    "loads a stored $role message with missing parts as empty",
    async (message) => {
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) =>
          String(input).includes("/runs/active")
            ? json({ active: false, status: "idle" })
            : json({
                id: "thread-legacy",
                threadData: JSON.stringify({
                  agentKit: {
                    messages: [
                      {
                        id: "one",
                        role: "user",
                        parts: [{ type: "text", text: "Hello" }],
                      },
                      { id: "two", role: "assistant", parts: [] },
                      { id: "three", role: "user", parts: [] },
                      message,
                    ],
                  },
                }),
              }),
        ) as typeof fetch,
      });
      const snapshot = await transport.getThreadSnapshot?.({
        threadId: "thread-legacy",
      });
      expect(
        snapshot?.messages.find((entry) => entry.id === message.id)?.parts,
      ).toEqual([]);
      await transport.dispose();
    },
  );

  it.each([
    "activity.started",
    "activity.updated",
    "activity.completed",
    "message.completed",
    "x-agent-native.persisted-event-omission",
  ])(
    "restores a redacted %s event at the historical index",
    async (eventType) => {
      const events = Array.from({ length: 19 }, (_, index) => ({
        id: `event-${index}`,
        threadId: "thread-redacted",
        runId: "run-1",
        sequence: index + 1,
        occurredAt: "2026-11-20T00:00:00.000Z",
        ...(index === 18
          ? { type: eventType, omitFromPersistedHistory: true }
          : {
              type: "x-agent-native.persisted-event-omission",
              payload: { sourceType: "legacy" },
            }),
      }));
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) =>
          String(input).includes("/runs/active")
            ? json({ active: false, status: "idle" })
            : json({
                id: "thread-redacted",
                threadData: JSON.stringify({
                  agentKit: { messages: [], events },
                }),
              }),
        ) as typeof fetch,
      });
      const snapshot = await transport.getThreadSnapshot?.({
        threadId: "thread-redacted",
      });
      expect(snapshot?.events?.[18]).toMatchObject({
        type: "x-agent-native.persisted-event-omission",
        sequence: 19,
      });
      await transport.dispose();
    },
  );

  it.each([
    { type: "activity.updated" },
    {
      type: "activity.updated",
      omitFromPersistedHistory: true,
      activity: null,
    },
  ])(
    "rejects malformed activity without a valid redaction omission",
    async (event) => {
      const storedEvent = {
        id: "e1",
        threadId: "thread-corrupt",
        runId: "r1",
        sequence: 1,
        occurredAt: "2026-11-20T00:00:00.000Z",
        ...event,
      };
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) =>
          String(input).includes("/runs/active")
            ? json({ active: false, status: "idle" })
            : json({
                id: "thread-corrupt",
                threadData: JSON.stringify({
                  agentKit: { messages: [], events: [storedEvent] },
                }),
              }),
        ) as typeof fetch,
      });
      await expect(
        transport.getThreadSnapshot?.({ threadId: "thread-corrupt" }),
      ).rejects.toMatchObject({
        name: "AgentProtocolValidationError",
        path: "threadSnapshot.events[0].activity",
      });
      await transport.dispose();
    },
  );

  it("omits a redacted tool call after validating its remaining fields", async () => {
    const threadData = {
      agentKit: {
        messages: [],
        toolCalls: [
          {
            id: "tool-1",
            status: "completed",
            runId: "run-1",
            messageId: "m1",
            omitFromPersistedHistory: true,
          },
        ],
      },
    };
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "idle" })
          : json({
              id: "thread-redacted",
              threadData: JSON.stringify(threadData),
            }),
      ) as typeof fetch,
    });
    expect(
      (await transport.getThreadSnapshot?.({ threadId: "thread-redacted" }))
        ?.toolCalls,
    ).toEqual([]);
    threadData.agentKit.toolCalls[0].status = "invalid";
    await expect(
      transport.getThreadSnapshot?.({ threadId: "thread-redacted" }),
    ).rejects.toMatchObject({
      name: "AgentProtocolValidationError",
      path: "threadSnapshot.toolCalls[0].status",
    });
    threadData.agentKit.toolCalls[0].status = "completed";
    threadData.agentKit.toolCalls[0].omitFromPersistedHistory = false;
    await expect(
      transport.getThreadSnapshot?.({ threadId: "thread-redacted" }),
    ).rejects.toMatchObject({
      name: "AgentProtocolValidationError",
      path: "threadSnapshot.toolCalls[0].name",
    });
    await transport.dispose();
  });

  it.each([null, "bad", {}])(
    "rejects corrupt stored message parts: %s",
    async (parts) => {
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) =>
          String(input).includes("/runs/active")
            ? json({ active: false, status: "idle" })
            : json({
                id: "thread-corrupt",
                threadData: JSON.stringify({
                  agentKit: {
                    messages: [{ id: "bad", role: "assistant", parts }],
                  },
                }),
              }),
        ) as typeof fetch,
      });
      await expect(
        transport.getThreadSnapshot?.({ threadId: "thread-corrupt" }),
      ).rejects.toMatchObject({
        name: "AgentProtocolValidationError",
        path: "threadSnapshot.messages[0].parts",
      });
      await transport.dispose();
    },
  );

  it.each([
    {
      supported: true,
      response: json({
        [AGENT_NATIVE_SUBMISSION_DEADLINES_CAPABILITY_ID]: true,
      }),
    },
    { supported: false, response: json({ error: "Not found" }, 404) },
  ])(
    "reports deadline support from the server endpoint ($supported)",
    async ({ supported, response }) => {
      const apiUrl = "https://provider.example.test/_agent-native/agent-chat";
      const capabilityUrl = `${apiUrl}/capabilities`;
      const fetcher = vi.fn(async (input: RequestInfo | URL) =>
        String(input) === capabilityUrl
          ? response
          : json({ error: "Not found" }, 404),
      );
      const runtime = createAgentNativeChatRuntime({
        apiUrl,
        fetch: fetcher as typeof fetch,
      });
      const transport = createAgentNativeAgentKitTransportImplementation({
        apiUrl,
        fetch: fetcher as typeof fetch,
        runtime,
      });

      const discovery = await transport.discoverCapabilities?.({
        protocol: createAgentKitProtocolVersionOffer(),
      });

      expect(
        discovery?.legacy?.[AGENT_NATIVE_SUBMISSION_DEADLINES_CAPABILITY_ID],
      ).toBe(supported);
      expect(
        discovery?.capabilities.find(
          (capability) =>
            capability.id === AGENT_NATIVE_SUBMISSION_DEADLINES_CAPABILITY_ID,
        )?.state,
      ).toBe(supported ? "available" : "unsupported");
      expect(
        discovery?.capabilities.find(
          (capability) => capability.id === "messageQueue",
        )?.state,
      ).toBe("available");
      expect(fetcher).toHaveBeenCalledWith(
        capabilityUrl,
        expect.objectContaining({ method: "GET", cache: "no-store" }),
      );
    },
  );

  it("waits for the visible selection to flush before making any turn request", async () => {
    const pending = Promise.withResolvers<void>();
    const started = Promise.withResolvers<void>();
    const unregister = registerBeforeAgentTurnFlush(() => {
      started.resolve();
      return pending.promise;
    });
    const fetcher = vi.fn(async () =>
      json({ error: "Test request reached server" }, 503),
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher,
    });
    try {
      const request = transport.startRun({
        threadId: "thread-1",
        messages: [
          {
            id: "user-1",
            role: "user",
            parts: [{ type: "text", text: "Reply to this" }],
          },
        ],
      });
      const rejected = (async () => {
        await expect(request).rejects.toThrow();
      })();
      await started.promise;
      expect(fetcher).not.toHaveBeenCalled();
      pending.resolve();
      await rejected;
      expect(fetcher).toHaveBeenCalled();
    } finally {
      pending.resolve();
      unregister();
      await transport.dispose();
    }
  });

  it("keeps an accepted submission receipt without loading its active run", async () => {
    const fetcher = vi.fn(async () =>
      json(
        {
          data: {
            code: "queued_message_already_submitted",
            activeRunId: "run-active",
            submittedRunId: "run-submitted",
          },
        },
        409,
      ),
    ) as typeof fetch;
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher,
    });

    await expect(
      transport.startRun({
        threadId: "thread-1",
        messages: [
          {
            id: "user-1",
            role: "user",
            parts: [{ type: "text", text: "Reconnect to the accepted turn" }],
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: "run_slot_busy",
      activeRunId: "run-active",
      submittedRunId: "run-submitted",
      status: 409,
    });

    expect(fetcher).toHaveBeenCalledOnce();
    await transport.dispose();
  });

  it.each(["HTTP 503", "network rejection"] as const)(
    "retries capability discovery after a transient %s failure",
    async (failure) => {
      const apiUrl = "https://provider.example.test/_agent-native/agent-chat";
      const capabilityUrl = `${apiUrl}/capabilities`;
      let capabilityRequests = 0;
      let promptDispatches = 0;
      const fetcher = vi.fn(
        async (input: RequestInfo | URL, init?: RequestInit) => {
          if (String(input).endsWith("/_agent-native/agent-engine/status")) {
            return json({ configured: true, chatEligible: true });
          }
          if (String(input) === capabilityUrl) {
            capabilityRequests += 1;
            if (capabilityRequests === 1) {
              if (failure === "network rejection") {
                throw new Error("Network unavailable");
              }
              return json({ error: "Temporarily unavailable" }, 503);
            }
            return json({
              [AGENT_NATIVE_SUBMISSION_DEADLINES_CAPABILITY_ID]: true,
            });
          }
          if (
            String(input) === apiUrl &&
            (init?.method ?? "GET").toUpperCase() === "POST"
          ) {
            promptDispatches += 1;
            return new Response(
              `data: ${JSON.stringify({ type: "done" })}\n\n`,
              {
                headers: {
                  "content-type": "text/event-stream",
                  "x-run-id": "run-after-capability-retry",
                },
              },
            );
          }
          return json({ error: "Not found" }, 404);
        },
      );
      const transport = createAgentNativeAgentKitTransportImplementation({
        apiUrl,
        fetch: fetcher as typeof fetch,
        runtime: createAgentNativeChatRuntime({
          apiUrl,
          fetch: fetcher as typeof fetch,
        }),
      });
      const client = new AgentKitClient({ transport });

      try {
        await expect(
          client.sendMessage({
            threadId: "thread-capability-retry",
            text: "First try",
            metadata: {
              custom: {
                agentNativeSubmissionExpiresAt: Date.now() + 60_000,
              },
            },
          }),
        ).rejects.toMatchObject({
          code: "capability_unavailable",
          retryable: true,
        });
        expect(promptDispatches).toBe(0);
        expect(
          client
            .getSnapshot()
            .capabilityDiscovery?.capabilities.find(
              (candidate) =>
                candidate.id ===
                AGENT_NATIVE_SUBMISSION_DEADLINES_CAPABILITY_ID,
            ),
        ).toMatchObject({ state: "unavailable", error: { retryable: true } });

        const run = await client.sendMessage({
          threadId: "thread-capability-retry",
          text: "Retry after discovery recovers",
          metadata: {
            custom: {
              agentNativeSubmissionExpiresAt: Date.now() + 60_000,
            },
          },
        });
        await run.completed;

        expect(capabilityRequests).toBe(2);
        expect(promptDispatches).toBe(1);
      } finally {
        await client.shutdown();
      }
    },
  );

  it("does not send a deadline-bound prompt to an older server", async () => {
    const apiUrl = "https://provider.example.test/_agent-native/agent-chat";
    const capabilityUrl = `${apiUrl}/capabilities`;
    let promptDispatches = 0;
    const fetcher = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input) === capabilityUrl) {
          return json({ error: "Not found" }, 404);
        }
        if (
          String(input) === apiUrl &&
          (init?.method ?? "GET").toUpperCase() === "POST"
        ) {
          promptDispatches += 1;
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransportImplementation({
      apiUrl,
      fetch: fetcher as typeof fetch,
      runtime: createAgentNativeChatRuntime({
        apiUrl,
        fetch: fetcher as typeof fetch,
      }),
    });
    const client = new AgentKitClient({ transport });

    try {
      await expect(
        client.sendMessage({
          threadId: "thread-old-server",
          text: "Retry the saved prompt",
          metadata: {
            custom: {
              agentNativeSubmissionExpiresAt: Date.now() + 60_000,
            },
          },
        }),
      ).rejects.toMatchObject({ code: "capability_unsupported" });

      expect(promptDispatches).toBe(0);
      expect(client.getThread("thread-old-server").messages).toEqual([]);
    } finally {
      await client.shutdown();
    }
  });

  it("keeps ordinary prompts usable when the deadline endpoint is unavailable", async () => {
    const apiUrl = "https://provider.example.test/_agent-native/agent-chat";
    const capabilityUrl = `${apiUrl}/capabilities`;
    let capabilityRequests = 0;
    let promptDispatches = 0;
    const fetcher = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input).endsWith("/_agent-native/agent-engine/status")) {
          return json({ configured: true, chatEligible: true });
        }
        if (String(input) === capabilityUrl) {
          capabilityRequests += 1;
          return json({ error: "Temporarily unavailable" }, 503);
        }
        if (
          String(input) === apiUrl &&
          (init?.method ?? "GET").toUpperCase() === "POST"
        ) {
          promptDispatches += 1;
          return new Response(`data: ${JSON.stringify({ type: "done" })}\n\n`, {
            headers: {
              "content-type": "text/event-stream",
              "x-run-id": "run-ordinary-prompt",
            },
          });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransportImplementation({
      apiUrl,
      fetch: fetcher as typeof fetch,
      runtime: createAgentNativeChatRuntime({
        apiUrl,
        fetch: fetcher as typeof fetch,
      }),
    });
    const client = new AgentKitClient({ transport });

    try {
      const run = await client.sendMessage({
        threadId: "thread-ordinary-prompt",
        text: "Continue normally",
      });
      await run.completed;

      expect(await client.getCapabilities()).not.toHaveProperty(
        AGENT_NATIVE_SUBMISSION_DEADLINES_CAPABILITY_ID,
      );
      expect(capabilityRequests).toBe(1);
      expect(promptDispatches).toBe(1);
    } finally {
      await client.shutdown();
    }
  });

  it("blocks a client send through the constructed transport when AI is missing", async () => {
    resetAgentEngineReadinessForTests();
    const statusUrl =
      "https://provider.example.test/_agent-native/agent-engine/status";
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === statusUrl) {
        return json({ configured: true, chatEligible: false });
      }
      return json({ error: "Unexpected prompt dispatch" }, 500);
    });
    const transport = createAgentNativeAgentKitTransportImplementation({
      apiUrl: "https://provider.example.test/_agent-native/agent-chat",
      engine: "openai",
      fetch: fetcher as typeof fetch,
    });
    const client = new AgentKitClient({ transport });

    try {
      await expect(
        client.sendMessage({ threadId: "thread-no-ai", text: "Blocked" }),
      ).rejects.toBeInstanceOf(AgentChatAiSetupRequiredError);
      expect(fetcher.mock.calls.map(([input]) => String(input))).toEqual([
        statusUrl,
      ]);
    } finally {
      await client.shutdown();
      resetAgentEngineReadinessForTests();
    }
  });

  it("propagates snapshot cancellation and does not retry after abort", async () => {
    const threadId = "cancelled-snapshot";
    const calls: Array<{ method: string; init?: RequestInit }> = [];
    let threadReads = 0;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        calls.push({ method, init });
        if (url.endsWith(`/threads/${threadId}`) && method === "GET") {
          threadReads += 1;
          return threadReads === 1
            ? json({ error: "Not found" }, 404)
            : json({
                id: threadId,
                threadData: JSON.stringify({ messages: [] }),
              });
        }
        if (url.endsWith("/threads") && method === "POST") {
          return json({ error: "Already exists" }, 409);
        }
        if (url.endsWith(`/threads/${threadId}`) && method === "PUT") {
          return new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener(
              "abort",
              () => reject(init.signal?.reason),
              { once: true },
            );
          });
        }
        return json({ error: "Unexpected request" }, 500);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });
    const abortController = new AbortController();

    try {
      const persistence = transport.persistThreadSnapshot?.(
        {
          threadId,
          snapshot: {
            id: threadId,
            createdAt: "2026-10-01T00:00:00.000Z",
            updatedAt: "2026-10-01T00:00:01.000Z",
            messages: [
              {
                id: "user-message",
                role: "user",
                parts: [{ type: "text", text: "Save this message" }],
              },
            ],
          },
        },
        { signal: abortController.signal },
      );
      await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(4));
      abortController.abort();

      await expect(persistence).rejects.toMatchObject({ name: "AbortError" });
      expect(calls.map(({ method }) => method)).toEqual([
        "GET",
        "POST",
        "GET",
        "PUT",
      ]);
      expect(
        calls.every(({ init }) => init?.signal === abortController.signal),
      ).toBe(true);
    } finally {
      abortController.abort();
      await transport.dispose();
    }
  });

  it("uses the transport engine when checking AI readiness", async () => {
    resetAgentEngineReadinessForTests();
    const localFetch = vi.fn(async () => json({ chatEligible: true }));
    const localTransport = createAgentNativeAgentKitTransportImplementation({
      apiUrl: "https://mobile.example.test/_agent-native/agent-chat",
      engine: "codex-cli",
      fetch: localFetch as typeof fetch,
    });

    await expect(
      localTransport.assertAiSetupReady?.({}),
    ).resolves.toBeUndefined();
    expect(localFetch).not.toHaveBeenCalled();

    const providerFetch = vi.fn(async () => json({ chatEligible: true }));
    const providerTransport = createAgentNativeAgentKitTransportImplementation({
      apiUrl: "https://provider.example.test/_agent-native/agent-chat",
      engine: "openai",
      fetch: providerFetch as typeof fetch,
    });
    await expect(
      providerTransport.assertAiSetupReady?.({}),
    ).resolves.toBeUndefined();
    expect(providerFetch).toHaveBeenCalledOnce();
    expect(String(providerFetch.mock.calls[0]?.[0])).toBe(
      "https://provider.example.test/_agent-native/agent-engine/status",
    );
    resetAgentEngineReadinessForTests();
  });

  it("starts the send deadline before resolving async auth headers and recovers", async ({
    onTestFinished,
  }) => {
    vi.useFakeTimers();
    resetAgentEngineReadinessForTests();
    onTestFinished(() => {
      vi.useRealTimers();
      resetAgentEngineReadinessForTests();
    });
    const headers = vi
      .fn<() => Promise<HeadersInit>>()
      .mockImplementationOnce(() => new Promise(() => {}))
      .mockResolvedValue({ Authorization: "Bearer test" });
    const fetcher = vi.fn(async () =>
      json({ configured: true, chatEligible: true }),
    );
    const transport = createAgentNativeAgentKitTransportImplementation({
      apiUrl: "https://headers.example.test/_agent-native/agent-chat",
      engine: "openai",
      fetch: fetcher as typeof fetch,
      headers,
    });

    const settled = vi.fn();
    void transport
      .assertAiSetupReady?.({ threadId: "thread-header-timeout" })
      .then(settled, settled);
    await vi.advanceTimersByTimeAsync(14_999);
    expect(settled).not.toHaveBeenCalled();
    expect(headers).toHaveBeenCalledOnce();
    expect(fetcher).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        name: AgentChatAiSetupRequiredError.name,
        state: "unavailable",
      }),
    );
    await expect(
      transport.assertAiSetupReady?.({ threadId: "thread-header-timeout" }),
    ).resolves.toBeUndefined();
    expect(headers).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("creates a missing thread when its first snapshot races the user-message save", async () => {
    const requests: Array<{ url: string; method: string; body?: string }> = [];
    let created = false;
    let savedThreadData: string | undefined;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        requests.push({
          url,
          method,
          ...(typeof init?.body === "string" ? { body: init.body } : {}),
        });
        if (url.startsWith("/_agent-native/agent-chat/threads/first-save")) {
          if (method === "GET" && !created) {
            return json({ error: "Thread not found" }, 404);
          }
          if (method === "PUT") {
            savedThreadData = JSON.parse(String(init?.body)).threadData;
            return json({ ok: true });
          }
          return json({
            id: "first-save",
            title: "First prompt",
            threadData: JSON.stringify({}),
          });
        }
        if (
          url ===
            "/_agent-native/agent-chat/threads?scopeType=workspace-app&scopeId=app-one" &&
          method === "POST"
        ) {
          created = true;
          expect(JSON.parse(String(init?.body))).toEqual({
            id: "first-save",
            title: "First prompt",
          });
          return json({
            id: "first-save",
            title: "First prompt",
            threadData: JSON.stringify({}),
          });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
      scope: { type: "workspace-app", id: "app-one" },
      isolateHistoryByScope: true,
    });

    await transport.persistThreadSnapshot?.({
      threadId: "first-save",
      snapshot: {
        id: "first-save",
        title: "First prompt",
        createdAt: "2026-09-30T00:00:00.000Z",
        updatedAt: "2026-09-30T00:00:00.000Z",
        messages: [
          {
            id: "prompt-1",
            role: "user",
            parts: [{ type: "text", text: "Make a launch deck" }],
          },
        ],
      },
    });

    expect(requests.map(({ method }) => method)).toEqual([
      "GET",
      "POST",
      "PUT",
    ]);
    expect(requests[1]?.url).toBe(
      "/_agent-native/agent-chat/threads?scopeType=workspace-app&scopeId=app-one",
    );
    expect(JSON.parse(savedThreadData ?? "{}").agentKit.messages).toEqual([
      expect.objectContaining({ id: "prompt-1", role: "user" }),
    ]);
  });

  it("creates a thread its first run has not saved from the typed absent read, without a 404", async () => {
    const requests: Array<{ url: string; method: string }> = [];
    let typedAbsenceRequested = false;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        requests.push({ url, method });
        if (url.includes("/_agent-native/agent-engine/status")) {
          return json({ configured: true, chatEligible: true });
        }
        if (method === "GET") {
          typedAbsenceRequested =
            new Headers(init?.headers).get(AGENT_CHAT_THREAD_ABSENCE_HEADER) ===
            "typed";
          return json({ absent: true });
        }
        if (method === "POST") {
          return json({ id: "unsaved", title: "", threadData: "{}" });
        }
        return json({ ok: true });
      },
    );
    const transport = createAgentNativeAgentKitTransportImplementation({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await transport.persistThreadSnapshot?.({
      threadId: "unsaved",
      snapshot: {
        id: "unsaved",
        createdAt: "2026-10-14T00:00:00.000Z",
        updatedAt: "2026-10-14T00:00:00.000Z",
        messages: [],
      },
    });

    expect(requests.filter(({ url }) => url.includes("/threads"))).toEqual([
      { url: "/_agent-native/agent-chat/threads/unsaved", method: "GET" },
      { url: "/_agent-native/agent-chat/threads", method: "POST" },
      { url: "/_agent-native/agent-chat/threads/unsaved", method: "PUT" },
    ]);
    expect(typedAbsenceRequested).toBe(true);
  });

  it("scrubs inline image data before sending a thread snapshot PUT", async () => {
    const threadId = "snapshot-inline-image-data";
    const inlineData = "data:image/png;base64,INLINE_SNAPSHOT_PIXELS";
    let savedBody: string | undefined;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.includes(`/threads/${threadId}`) && init?.method === "PUT") {
          savedBody = String(init.body);
          return json({ ok: true });
        }
        if (url.includes(`/threads/${threadId}`)) {
          return json({
            id: threadId,
            threadData: JSON.stringify({ agentKit: { messages: [] } }),
          });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await transport.persistThreadSnapshot?.({
      threadId,
      snapshot: {
        id: threadId,
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-10-01T00:00:00.000Z",
        messages: [
          {
            id: "user-image-prompt",
            role: "user",
            parts: [
              { type: "text", text: `Describe this reference: ${inlineData}` },
            ],
          },
        ],
      },
    });

    expect(savedBody).toBeDefined();
    expect(savedBody).not.toContain("data:image/");
    expect(savedBody).not.toContain("INLINE_SNAPSHOT_PIXELS");
    expect(savedBody).toContain("[inline image/png data omitted]");
    await transport.dispose();
  });

  it("merges raced snapshot widgets by their globally unique ID", async () => {
    const threadId = "snapshot-widget-race";
    const previousWidget = {
      messageId: "assistant-before-continuation",
      widget: {
        id: "tool-1:chat-ui",
        kind: "release.summary",
        data: { toolCallId: "tool-1", toolName: "publish" },
      },
    };
    const incomingWidget = {
      messageId: "assistant-after-continuation",
      widget: {
        id: "tool-1:chat-ui",
        kind: "release.summary",
        data: { toolCallId: "tool-1", toolName: "publish" },
      },
    };
    let threadReads = 0;
    let savedThreadData: string | undefined;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.endsWith(`/threads/${threadId}`) && method === "GET") {
          threadReads += 1;
          if (threadReads === 1)
            return json({ error: "Thread not found" }, 404);
          return json({
            id: threadId,
            threadData: JSON.stringify({
              messages: [],
              agentKit: {
                messages: [
                  {
                    id: "assistant-before-continuation",
                    role: "assistant",
                    status: "complete",
                    parts: [{ type: "text", text: "Publishing." }],
                  },
                ],
                widgets: [previousWidget],
              },
            }),
          });
        }
        if (url.endsWith("/threads") && method === "POST") {
          return json({ error: "Already exists" }, 409);
        }
        if (url.endsWith(`/threads/${threadId}`) && method === "PUT") {
          savedThreadData = JSON.parse(String(init?.body)).threadData;
          return json({ ok: true });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await transport.persistThreadSnapshot?.({
      threadId,
      snapshot: {
        id: threadId,
        title: "Publish summary",
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-10-01T00:00:00.000Z",
        messages: [
          {
            id: "assistant-after-continuation",
            role: "assistant",
            status: "complete",
            parts: [{ type: "text", text: "Published." }],
          },
        ],
        widgets: [incomingWidget],
      },
    });

    const persistedWidgets = JSON.parse(savedThreadData ?? "{}").agentKit
      .widgets;
    expect(persistedWidgets).toHaveLength(1);
    expect(persistedWidgets[0]).toMatchObject({
      messageId: "assistant-after-continuation",
      widget: { id: "tool-1:chat-ui", kind: "release.summary" },
    });
    await transport.dispose();
  });

  it("keeps a peer's approval card in the saved thread", async () => {
    const threadId = "snapshot-agent-call-approval";
    const approval = {
      agent: "Slides",
      id: "approval-1",
      tool: "delete-deck",
      url: "https://slides.example.com/_agent-native/a2a/approvals/approval-1",
      taskId: "task-child",
      callId: "call-1",
    };
    let savedThreadData: string | undefined;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.includes(`/threads/${threadId}`) && init?.method === "PUT") {
          savedThreadData = JSON.parse(String(init.body)).threadData;
          return json({ ok: true });
        }
        if (url.includes(`/threads/${threadId}`)) {
          return json({
            id: threadId,
            threadData: JSON.stringify({ agentKit: { messages: [] } }),
          });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await transport.persistThreadSnapshot?.({
      threadId,
      snapshot: {
        id: threadId,
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-10-01T00:00:00.000Z",
        messages: [
          {
            id: "assistant-1",
            role: "assistant",
            status: "complete",
            parts: [{ type: "text", text: "Slides needs your approval." }],
          },
        ],
        widgets: [
          {
            messageId: "assistant-1",
            widget: {
              id: "Slides:approval:approval-1",
              kind: AGENT_CALL_APPROVAL_WIDGET_KIND,
              state: "ready",
              data: approval,
            },
          },
          // Without the task to continue, the card could not do anything.
          {
            messageId: "assistant-1",
            widget: {
              id: "Slides:approval:approval-2",
              kind: AGENT_CALL_APPROVAL_WIDGET_KIND,
              data: { ...approval, id: "approval-2", taskId: undefined },
            },
          },
        ],
      },
    });

    expect(JSON.parse(savedThreadData ?? "{}").agentKit.widgets).toEqual([
      {
        messageId: "assistant-1",
        widget: {
          id: "Slides:approval:approval-1",
          kind: AGENT_CALL_APPROVAL_WIDGET_KIND,
          data: approval,
        },
      },
    ]);
    await transport.dispose();
  });

  it("hides a folded durable reply while its AgentKit run is active", async () => {
    const threadId = "thread-folded-active-reply";
    const activeRunId = "run-continuation";
    let active = true;
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith(`/threads/${threadId}`)) {
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "server-folded-answer",
                  role: "assistant",
                  content: [{ type: "text", text: "The final answer." }],
                  status: { type: "complete", reason: "stop" },
                  createdAt: "2026-10-01T00:00:01.000Z",
                  metadata: {
                    runId: "run-initial",
                    custom: { foldedRunIds: ["run-initial", activeRunId] },
                  },
                },
              },
            ],
            agentKit: { messages: [] },
          }),
        });
      }
      if (url.includes(`/runs/active?threadId=${threadId}`)) {
        return json(
          active
            ? { active: true, status: "running", runId: activeRunId }
            : { active: false, status: "completed", runId: activeRunId },
        );
      }
      return json({ error: "Not found" }, 404);
    });
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    const activeSnapshot = await transport.getThreadSnapshot?.({ threadId });
    expect(activeSnapshot?.activeRunIds).toContain(activeRunId);
    expect(activeSnapshot?.messages.map((message) => message.id)).not.toContain(
      "server-folded-answer",
    );

    active = false;
    const completedSnapshot = await transport.getThreadSnapshot?.({ threadId });
    expect(completedSnapshot?.messages.map((message) => message.id)).toContain(
      "server-folded-answer",
    );
    await transport.dispose();
  });

  it("associates a terminal run with its durable assistant message", async () => {
    const threadId = "thread-terminal-assistant";
    const runId = "run-terminal-assistant";
    const assistantMessage = {
      id: "assistant-terminal",
      role: "assistant",
      status: "complete",
      parts: [{ type: "text", text: "Recovered response." }],
    };
    const occurredAt = "2026-10-01T00:00:00.000Z";
    const runEvent = (
      sequence: number,
      type: string,
      message?: Record<string, unknown>,
    ) => ({
      id: `event-${sequence}`,
      threadId,
      runId,
      sequence,
      occurredAt,
      type,
      ...(message ? { message } : {}),
    });
    const threadData = JSON.stringify({
      messages: [],
      agentKit: {
        messages: [assistantMessage],
        events: [
          runEvent(1, "run.started"),
          runEvent(2, "message.created", {
            ...assistantMessage,
            status: "streaming",
          }),
          runEvent(3, "message.completed", assistantMessage),
          runEvent(4, "run.completed"),
        ],
        runs: [
          {
            id: runId,
            threadId,
            status: "completed",
            lastSequence: 4,
          },
        ],
        activeRunIds: [],
      },
    });
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith(`/threads/${threadId}`)) {
        return json({
          id: threadId,
          createdAt: occurredAt,
          updatedAt: occurredAt,
          threadData,
        });
      }
      if (url.includes(`/runs/active?threadId=${threadId}`)) {
        return json({ active: false, status: "completed", runId });
      }
      if (url.includes(`/runs/${runId}?threadId=${threadId}`)) {
        return json({
          id: runId,
          threadId,
          status: "completed",
          lastSequence: 4,
        });
      }
      return json({ error: "Not found" }, 404);
    });
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.runs?.find((run) => run.id === runId)).toMatchObject({
      status: "completed",
      activeMessageId: assistantMessage.id,
    });
    await transport.dispose();
  });

  it("persists bounded snapshot deltas and retries smaller chunks after a 413", async () => {
    const largeResult = "x".repeat(60_000);
    const previousToolCalls = Array.from({ length: 50 }, (_, index) => ({
      id: "previous-tool-" + index,
      name: "stored-result",
      output: largeResult,
      status: "completed" as const,
    }));
    const incomingToolCalls = Array.from({ length: 72 }, (_, index) => ({
      id: "new-tool-" + index,
      name: "new-result",
      output: largeResult,
      status: "completed" as const,
    }));
    const runId = "completed-run";
    const suggestions = Array.from({ length: 3 }, (_, index) => ({
      id: `suggestion-${index}`,
      runId,
      label: `Suggestion ${index}`,
      prompt: "p".repeat(60_000),
    }));
    let repository: Record<string, any> = {
      messages: [],
      agentKit: { toolCalls: previousToolCalls },
    };
    const attemptedSizes: number[] = [];
    const acceptedSizes: number[] = [];
    const acceptedRequests: Array<Record<string, any>> = [];
    const sentToolCallIds = new Set<string>();
    const responseLimit = 250_000;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.endsWith("/threads/large-history") && method === "GET") {
          return json({
            id: "large-history",
            title: "Large history",
            threadData: JSON.stringify(repository),
          });
        }
        if (url.endsWith("/threads/large-history") && method === "PUT") {
          const body = String(init?.body);
          const byteLength = new TextEncoder().encode(body).byteLength;
          attemptedSizes.push(byteLength);
          const incoming = JSON.parse(JSON.parse(body).threadData);
          for (const toolCall of incoming.agentKit.toolCalls ?? []) {
            sentToolCallIds.add(toolCall.id);
          }
          if (byteLength > responseLimit) {
            return json({ error: "Request too large" }, 413);
          }
          acceptedSizes.push(byteLength);
          acceptedRequests.push(incoming.agentKit);
          repository = mergeThreadDataForClientSave(repository, incoming);
          return json({ ok: true });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await transport.persistThreadSnapshot?.({
      threadId: "large-history",
      snapshot: {
        id: "large-history",
        title: "Large history",
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-10-01T00:00:01.000Z",
        messages: [
          {
            id: "new-answer",
            role: "assistant",
            parts: [{ type: "text", text: "The run completed." }],
          },
        ],
        toolCalls: incomingToolCalls,
        runs: [
          {
            id: runId,
            threadId: "large-history",
            status: "completed" as const,
            startedAt: "2026-10-01T00:00:00.000Z",
            completedAt: "2026-10-01T00:00:01.000Z",
            lastSequence: 1,
          },
        ],
        suggestions,
      },
    });

    expect(attemptedSizes.length).toBeGreaterThan(2);
    expect(Math.max(...attemptedSizes)).toBeLessThanOrEqual(4 * 1024 * 1024);
    expect(Math.max(...acceptedSizes)).toBeLessThanOrEqual(responseLimit);
    expect(sentToolCallIds.size).toBe(incomingToolCalls.length);
    expect([...sentToolCallIds].every((id) => id.startsWith("new-tool-"))).toBe(
      true,
    );
    expect(repository.agentKit.toolCalls).toHaveLength(
      previousToolCalls.length + incomingToolCalls.length,
    );
    expect(repository.agentKit.messages).toMatchObject([
      { id: "new-answer", role: "assistant" },
    ]);
    const suggestionRequests = acceptedRequests.filter((agentKit) =>
      Object.hasOwn(agentKit, "suggestions"),
    );
    expect(suggestionRequests).toHaveLength(1);
    expect(suggestionRequests[0].runs).toEqual([
      expect.objectContaining({ id: runId }),
    ]);
    expect(suggestionRequests[0].suggestions).toEqual(suggestions);
    expect(repository.agentKit.suggestions).toEqual(suggestions);
  });

  it("persists changed suggestions when a completed run advances", async () => {
    const threadId = "advanced-suggestions";
    const run = (lastSequence: number) => ({
      id: "run-1",
      threadId,
      status: "completed" as const,
      startedAt: "2026-10-01T00:00:00.000Z",
      completedAt: "2026-10-01T00:00:01.000Z",
      lastSequence,
    });
    const previousSuggestions = [
      { id: "suggestion-old", runId: "run-1", label: "Old" },
    ];
    const suggestions = [
      { id: "suggestion-new", runId: "run-1", label: "New" },
    ];
    let repository: Record<string, any> = {
      messages: [],
      agentKit: {
        messages: [],
        runs: [run(5)],
        suggestions: previousSuggestions,
      },
    };
    const writes: Array<Record<string, any>> = [];
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (!url.endsWith(`/threads/${threadId}`)) {
          return json({ error: "Not found" }, 404);
        }
        if (init?.method === "PUT") {
          const incoming = JSON.parse(JSON.parse(String(init.body)).threadData);
          writes.push(incoming.agentKit);
          repository = mergeThreadDataForClientSave(repository, incoming);
          return json({ ok: true });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify(repository),
        });
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await transport.persistThreadSnapshot?.({
      threadId,
      snapshot: {
        id: threadId,
        title: "Advanced suggestions",
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-10-01T00:00:02.000Z",
        messages: [],
        runs: [run(6)],
        suggestions,
      },
    });

    expect(
      writes.some((agentKit) => Object.hasOwn(agentKit, "suggestions")),
    ).toBe(true);
    expect(repository.agentKit.suggestions).toEqual(suggestions);
    await transport.dispose();
  });

  it("rejects an oversized suggestions snapshot before sending a write", async () => {
    const threadId = "oversized-suggestions";
    let putCount = 0;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        if (String(input).endsWith(`/threads/${threadId}`)) {
          if (init?.method === "PUT") {
            putCount += 1;
            return json({ ok: true });
          }
          return json({
            id: threadId,
            threadData: JSON.stringify({ messages: [], agentKit: {} }),
          });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await expect(
      transport.persistThreadSnapshot?.({
        threadId,
        snapshot: {
          id: threadId,
          title: "Large suggestions",
          createdAt: "2026-10-01T00:00:00.000Z",
          updatedAt: "2026-10-01T00:00:01.000Z",
          messages: [],
          runs: [
            {
              id: "large-run",
              threadId,
              status: "completed",
              startedAt: "2026-10-01T00:00:00.000Z",
              completedAt: "2026-10-01T00:00:01.000Z",
              lastSequence: 1,
            },
          ],
          suggestions: [
            {
              id: "large-suggestion",
              runId: "large-run",
              label: "Large suggestion",
              prompt: "x".repeat(4 * 1024 * 1024),
            },
          ],
        },
      }),
    ).rejects.toThrow(RangeError);

    expect(putCount).toBe(0);
    await transport.dispose();
  });

  it("replaces same-run event history when 413 retries split snapshot upserts", async () => {
    const largeLabel = "x".repeat(110_000);
    const threadId = "split-history";
    const messageId = "assistant-history";
    const runId = "run-history";
    const snapshotEvents = Array.from({ length: 20 }, (_, index) => ({
      id: `event-${index}`,
      threadId,
      runId,
      sequence: index + 1,
      occurredAt: new Date(Date.UTC(2026, 9, 1, 0, 0, index + 1)).toISOString(),
      type: "activity.started" as const,
      activity: {
        id: `activity-${index}`,
        kind: "tool" as const,
        label: largeLabel,
        status: "running" as const,
      },
    }));
    const newerSnapshotEvents = [
      ...snapshotEvents.map((event, index) =>
        index === 19
          ? {
              ...event,
              type: "activity.updated" as const,
              activity: { ...event.activity, label: "newer snapshot" },
            }
          : event,
      ),
      {
        ...snapshotEvents[0],
        id: "event-20",
        sequence: 21,
        occurredAt: "2026-10-01T00:00:21.000Z",
        activity: { ...snapshotEvents[0].activity, id: "activity-20" },
      },
    ];
    let repository: Record<string, any> = {
      messages: [],
      agentKit: {
        messages: [
          {
            id: messageId,
            role: "assistant",
            parts: [{ type: "text", text: "The answer." }],
          },
        ],
        events: [
          {
            id: "old-event",
            threadId,
            runId,
            sequence: 1,
            occurredAt: "2026-10-01T00:00:00.000Z",
            type: "run.started",
          },
        ],
        runs: [
          {
            id: runId,
            threadId,
            status: "running",
            lastSequence: 20,
          },
        ],
        _eventRunWatermarks: { [runId]: 20 },
        annotations: Array.from({ length: 20 }, (_, index) => ({
          messageId,
          annotation: {
            id: `old-annotation-${index}`,
            kind: "source",
            label: "Old source",
          },
        })),
      },
    };
    const requests: Array<Record<string, any>> = [];
    const acceptedRequests: Array<Record<string, any>> = [];
    let interleavedNewerSnapshot = false;
    const responseLimit = 300_000;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.endsWith(`/threads/${threadId}`) && method === "GET") {
          return json({
            id: threadId,
            title: "History",
            threadData: JSON.stringify(repository),
          });
        }
        if (url.endsWith(`/threads/${threadId}`) && method === "PUT") {
          const body = String(init?.body);
          const incoming = JSON.parse(JSON.parse(body).threadData);
          requests.push(incoming.agentKit);
          if (new TextEncoder().encode(body).byteLength > responseLimit) {
            return json({ error: "Request too large" }, 413);
          }
          acceptedRequests.push(incoming.agentKit);
          repository = mergeThreadDataForClientSave(repository, incoming);
          if (
            !interleavedNewerSnapshot &&
            incoming.agentKit.events?.length > 0
          ) {
            interleavedNewerSnapshot = true;
            repository = mergeThreadDataForClientSave(repository, {
              messages: [],
              agentKit: {
                _snapshotDelta: true,
                eventRunReplacements: [{ runId, lastSequence: 21 }],
                eventRunSnapshotWatermarks: [{ runId, lastSequence: 21 }],
                events: newerSnapshotEvents,
                runs: [
                  {
                    id: runId,
                    threadId,
                    status: "completed",
                    lastSequence: 21,
                  },
                ],
              },
            });
          }
          return json({ ok: true });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await transport.persistThreadSnapshot?.({
      threadId,
      snapshot: {
        id: threadId,
        title: "History",
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-10-01T00:00:01.000Z",
        messages: [
          {
            id: messageId,
            role: "assistant",
            parts: [{ type: "text", text: "The answer." }],
          },
        ],
        events: snapshotEvents,
        runs: [
          {
            id: runId,
            threadId,
            status: "completed" as const,
            lastSequence: 20,
          },
        ],
        annotations: Array.from({ length: 20 }, (_, index) => ({
          messageId,
          annotation: {
            id: `annotation-${index}`,
            kind: "source" as const,
            label: largeLabel,
          },
        })),
      },
    });

    expect(
      requests.some(
        (agentKit) =>
          agentKit.events?.length > 0 && agentKit.events.length < 20,
      ),
    ).toBe(true);
    const eventRequests = requests.filter(
      (agentKit) => agentKit.events?.length > 0,
    );
    expect(eventRequests.length).toBeGreaterThan(1);
    expect(
      eventRequests.every(
        (agentKit) =>
          agentKit.eventRunSnapshotBatches?.length === 1 &&
          agentKit.eventRunSnapshotBatches[0].runId === runId &&
          agentKit.eventRunSnapshotBatches[0].lastSequence === 20 &&
          agentKit.eventRunSnapshotBatches[0].expectedEventCount === 20,
      ),
    ).toBe(true);
    expect(
      new Set(
        eventRequests.map(
          (agentKit) => agentKit.eventRunSnapshotBatches[0].snapshotId,
        ),
      ).size,
    ).toBe(1);
    expect(
      requests.some(
        (agentKit) =>
          agentKit.annotationMessageIdsToReplace?.some(
            (entry: any) => entry.messageId === messageId,
          ) && (agentKit.annotationUpserts?.length ?? 0) < 20,
      ),
    ).toBe(true);
    expect(
      requests.some(
        (agentKit) =>
          agentKit.annotationUpserts?.length > 0 &&
          !agentKit.annotationMessageIdsToReplace?.some(
            (entry: any) => entry.messageId === messageId,
          ),
      ),
    ).toBe(true);
    const lastAnnotationChunk = acceptedRequests.reduce(
      (last, agentKit, index) =>
        (agentKit.annotationUpserts?.length ?? 0) > 0 ? index : last,
      -1,
    );
    const replacementChunk = acceptedRequests.findIndex((agentKit) =>
      agentKit.annotationMessageIdsToReplace?.some(
        (entry: any) => entry.messageId === messageId,
      ),
    );
    expect(replacementChunk).toBeGreaterThanOrEqual(lastAnnotationChunk);
    expect(requests.every((agentKit) => agentKit._snapshotDelta === true)).toBe(
      true,
    );
    expect(repository.agentKit.events).toHaveLength(21);
    expect(interleavedNewerSnapshot).toBe(true);
    expect(
      repository.agentKit.events.map((event: { id: string }) => event.id),
    ).toEqual(Array.from({ length: 21 }, (_, index) => `event-${index}`));
    expect(
      repository.agentKit.events.find(
        (event: { id: string }) => event.id === "event-19",
      )?.activity.label,
    ).toBe("newer snapshot");
    expect(repository.agentKit._eventRunWatermarks).toEqual({ [runId]: 21 });
    expect(repository.agentKit).not.toHaveProperty("_pendingEventRunSnapshots");
    expect(repository.agentKit.annotations).toHaveLength(20);
    expect(
      repository.agentKit.annotations.every((entry: any) =>
        entry.annotation.id.startsWith("annotation-"),
      ),
    ).toBe(true);
    expect(repository.agentKit).not.toHaveProperty("_snapshotDelta");
    expect(repository.agentKit).not.toHaveProperty(
      "eventRunSnapshotWatermarks",
    );
    expect(repository.agentKit).not.toHaveProperty("eventRunSnapshotBatches");
    expect(repository.agentKit).not.toHaveProperty(
      "annotationMessageIdsToReplace",
    );
    await transport.dispose();
  });

  it("keeps a prior run history when a later event chunk fails", async () => {
    const threadId = "failed-event-chunk-history";
    const runId = "run-failed-event-chunk";
    const messageId = "assistant-failed-event-chunk";
    const largeLabel = "x".repeat(110_000);
    const snapshotEvents = Array.from({ length: 6 }, (_, index) => ({
      id: `new-event-${index}`,
      threadId,
      runId,
      sequence: index + 1,
      occurredAt: new Date(Date.UTC(2026, 9, 1, 0, 0, index + 1)).toISOString(),
      type: "activity.started" as const,
      activity: {
        id: `activity-${index}`,
        kind: "tool" as const,
        label: largeLabel,
        status: "running" as const,
      },
    }));
    const snapshot = {
      id: threadId,
      title: "Retry event chunks",
      createdAt: "2026-10-01T00:00:00.000Z",
      updatedAt: "2026-10-01T00:00:01.000Z",
      messages: [
        {
          id: messageId,
          role: "assistant" as const,
          parts: [{ type: "text" as const, text: "The answer." }],
        },
      ],
      events: snapshotEvents,
      runs: [
        {
          id: runId,
          threadId,
          status: "completed" as const,
          lastSequence: snapshotEvents.length,
        },
      ],
    };
    let repository: Record<string, any> = {
      messages: [],
      agentKit: {
        messages: snapshot.messages,
        events: [
          {
            id: "old-run-start",
            threadId,
            runId,
            sequence: 1,
            occurredAt: "2026-10-01T00:00:00.000Z",
            type: "run.started",
          },
          {
            id: "old-run-completed",
            threadId,
            runId,
            sequence: 2,
            occurredAt: "2026-10-01T00:00:02.000Z",
            type: "run.completed",
          },
        ],
        runs: [
          {
            id: runId,
            threadId,
            status: "running",
            lastSequence: 2,
          },
        ],
        _eventRunWatermarks: { [runId]: 2 },
      },
    };
    let acceptedEventChunk = false;
    let failLaterEventChunks = true;
    const responseLimit = 300_000;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.endsWith(`/threads/${threadId}`) && method === "GET") {
          return json({
            id: threadId,
            title: "Retry event chunks",
            threadData: JSON.stringify(repository),
          });
        }
        if (url.endsWith(`/threads/${threadId}`) && method === "PUT") {
          const body = String(init?.body);
          const incoming = JSON.parse(JSON.parse(body).threadData);
          const agentKit = incoming.agentKit;
          const hasEvents = (agentKit.events?.length ?? 0) > 0;
          if (new TextEncoder().encode(body).byteLength > responseLimit) {
            return json({ error: "Request too large" }, 413);
          }
          if (hasEvents && acceptedEventChunk && failLaterEventChunks) {
            throw new TypeError(
              "Connection reset after the first event chunk.",
            );
          }
          repository = mergeThreadDataForClientSave(repository, incoming);
          if (hasEvents) acceptedEventChunk = true;
          return json({ ok: true });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await expect(
      transport.persistThreadSnapshot?.({ threadId, snapshot }),
    ).rejects.toThrow("Connection reset after the first event chunk.");

    expect(acceptedEventChunk).toBe(true);
    expect(repository.agentKit.events.map((event: any) => event.id)).toEqual([
      "old-run-start",
      "old-run-completed",
    ]);
    expect(repository.agentKit._eventRunWatermarks).toEqual({ [runId]: 2 });
    expect(
      Object.values(repository.agentKit._pendingEventRunSnapshots[runId])[0]
        .events.length,
    ).toBeGreaterThan(0);

    failLaterEventChunks = false;
    await transport.persistThreadSnapshot?.({ threadId, snapshot });

    expect(repository.agentKit.events.map((event: any) => event.id)).toEqual(
      snapshotEvents.map((event) => event.id),
    );
    expect(repository.agentKit._eventRunWatermarks).toEqual({
      [runId]: snapshotEvents.length,
    });
    expect(repository.agentKit).not.toHaveProperty("_pendingEventRunSnapshots");
    await transport.dispose();
  });

  it("replays a committed final event chunk when its response is lost", async () => {
    const threadId = "lost-final-event-response";
    const runId = "run-lost-final-response";
    const previousMessage = {
      id: "previous-message",
      role: "assistant" as const,
      parts: [{ type: "text" as const, text: "Earlier answer." }],
    };
    const newMessage = {
      id: "new-message",
      role: "assistant" as const,
      parts: [{ type: "text" as const, text: "New answer." }],
    };
    const events = [
      {
        id: "new-run-started",
        threadId,
        runId,
        sequence: 1,
        occurredAt: "2026-10-01T00:00:01.000Z",
        type: "run.started" as const,
      },
      {
        id: "new-run-completed",
        threadId,
        runId,
        sequence: 2,
        occurredAt: "2026-10-01T00:00:02.000Z",
        type: "run.completed" as const,
      },
    ];
    let repository: Record<string, any> = {
      messages: [],
      queuedMessages: [{ id: "queued-message", text: "Keep me" }],
      appData: { marker: "preserved" },
      agentKit: {
        messages: [previousMessage],
        events: [
          {
            id: "other-run-event",
            threadId,
            runId: "other-run",
            sequence: 1,
            occurredAt: "2026-10-01T00:00:00.000Z",
            type: "run.started",
          },
        ],
        runs: [
          {
            id: "other-run",
            threadId,
            status: "completed",
            lastSequence: 1,
          },
        ],
        _eventRunWatermarks: { "other-run": 1 },
      },
    };
    let loseFinalResponse = true;
    const committedFinalBodies: string[] = [];
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.endsWith(`/threads/${threadId}`) && method === "GET") {
          return json({
            id: threadId,
            title: "Event retry",
            threadData: JSON.stringify(repository),
          });
        }
        if (url.endsWith(`/threads/${threadId}`) && method === "PUT") {
          const body = String(init?.body);
          const incoming = JSON.parse(JSON.parse(body).threadData);
          const agentKit = incoming.agentKit;
          if ((agentKit.events?.length ?? 0) > 1) {
            return json({ error: "Split event chunks" }, 413);
          }
          const batch = agentKit.eventRunSnapshotBatches?.[0];
          repository = mergeThreadDataForClientSave(repository, incoming);
          if (batch?.complete) {
            committedFinalBodies.push(body);
            if (loseFinalResponse) {
              loseFinalResponse = false;
              const response = json({ ok: true });
              Object.defineProperty(response, "json", {
                value: async () => {
                  throw new TypeError(
                    "Connection reset while reading the committed response.",
                  );
                },
              });
              return response;
            }
          }
          return json({ ok: true });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await transport.persistThreadSnapshot?.({
      threadId,
      snapshot: {
        id: threadId,
        title: "Event retry",
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-10-01T00:00:01.000Z",
        messages: [previousMessage, newMessage],
        events,
        runs: [
          {
            id: runId,
            threadId,
            status: "completed",
            lastSequence: 2,
          },
        ],
      },
    });

    expect(committedFinalBodies).toHaveLength(2);
    expect(committedFinalBodies[1]).toBe(committedFinalBodies[0]);
    expect(repository.queuedMessages).toEqual([
      { id: "queued-message", text: "Keep me" },
    ]);
    expect(repository.appData).toEqual({ marker: "preserved" });
    expect(
      repository.agentKit.messages.map((message: any) => message.id),
    ).toEqual(["previous-message", "new-message"]);
    expect(repository.agentKit.events.map((event: any) => event.id)).toEqual([
      "other-run-event",
      "new-run-started",
      "new-run-completed",
    ]);
    expect(repository.agentKit._eventRunWatermarks).toEqual({
      "other-run": 1,
      [runId]: 2,
    });
    expect(repository.agentKit).not.toHaveProperty("_pendingEventRunSnapshots");
    expect(repository.agentKit).not.toHaveProperty("eventRunSnapshotBatches");
    expect(repository.agentKit._eventRunSnapshotCommits[runId]).toHaveLength(1);
    await transport.dispose();
  });

  it("does not overwrite a run started after the snapshot read", async () => {
    const threadId = "snapshot-concurrent-run";
    const output = "x".repeat(55_000);
    let repository: Record<string, any> = {
      messages: [],
      agentKit: { activeRunIds: [] },
    };
    const savedSnapshots: Array<Record<string, any>> = [];
    let concurrentRunStarted = false;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.endsWith(`/threads/${threadId}`) && method === "GET") {
          const response = json({
            id: threadId,
            threadData: JSON.stringify(repository),
          });
          if (!concurrentRunStarted) {
            repository.agentKit.activeRunIds = ["concurrent-run"];
            concurrentRunStarted = true;
          }
          return response;
        }
        if (url.endsWith(`/threads/${threadId}`) && method === "PUT") {
          const incoming = JSON.parse(
            JSON.parse(String(init?.body)).threadData,
          );
          savedSnapshots.push(incoming.agentKit);
          repository = mergeThreadDataForClientSave(repository, incoming);
          return json({ ok: true });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await transport.persistThreadSnapshot?.({
      threadId,
      snapshot: {
        id: threadId,
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-10-01T00:00:01.000Z",
        messages: [],
        activeRunIds: [],
        toolCalls: Array.from({ length: 80 }, (_, index) => ({
          id: `large-tool-${index}`,
          name: "large-result",
          output,
          status: "completed" as const,
        })),
      },
    });

    expect(savedSnapshots.length).toBeGreaterThan(1);
    expect(
      savedSnapshots.every(
        (agentKit) => !Object.hasOwn(agentKit, "activeRunIds"),
      ),
    ).toBe(true);
    expect(repository.agentKit.activeRunIds).toEqual(["concurrent-run"]);
    await transport.dispose();
  });

  it("keeps existing annotations if a later replacement chunk fails", async () => {
    const threadId = "failed-annotation-replacement";
    const message = {
      id: "assistant-annotation",
      role: "assistant" as const,
      parts: [{ type: "text" as const, text: "Answer." }],
    };
    let repository: Record<string, any> = {
      messages: [],
      agentKit: {
        messages: [message],
        annotations: [
          {
            messageId: message.id,
            annotation: { id: "old-annotation", kind: "source" },
          },
        ],
      },
    };
    const label = "x".repeat(80_000);
    const responseLimit = 180_000;
    let acceptedAnnotationChunks = 0;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.endsWith(`/threads/${threadId}`) && method === "GET") {
          return json({
            id: threadId,
            title: "Annotations",
            threadData: JSON.stringify(repository),
          });
        }
        if (url.includes("/runs/active")) return json({ active: false });
        if (url.endsWith(`/threads/${threadId}`) && method === "PUT") {
          const body = String(init?.body);
          const incoming = JSON.parse(JSON.parse(body).threadData);
          if (new TextEncoder().encode(body).byteLength > responseLimit) {
            return json({ error: "Request too large" }, 413);
          }
          if ((incoming.agentKit.annotationUpserts?.length ?? 0) > 0) {
            acceptedAnnotationChunks += 1;
            if (acceptedAnnotationChunks >= 2) {
              return json({ error: "Temporary persistence failure" }, 503);
            }
          }
          repository = mergeThreadDataForClientSave(repository, incoming);
          return json({ ok: true });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await expect(
      transport.persistThreadSnapshot?.({
        threadId,
        snapshot: {
          id: threadId,
          title: "Annotations",
          createdAt: "2026-10-01T00:00:00.000Z",
          updatedAt: "2026-10-01T00:00:01.000Z",
          messages: [message],
          annotations: Array.from({ length: 4 }, (_, index) => ({
            messageId: message.id,
            annotation: {
              id: `new-annotation-${index}`,
              kind: "source" as const,
              label,
            },
          })),
        },
      }),
    ).rejects.toThrow();

    expect(acceptedAnnotationChunks).toBeGreaterThanOrEqual(2);
    expect(
      repository.agentKit.annotations.some(
        (entry: any) => entry.annotation.id === "old-annotation",
      ),
    ).toBe(true);
    await transport.dispose();
  });

  it("splits oversized annotation removals into bounded markers", async () => {
    const threadId = "large-annotation-replacement";
    const message = {
      id: "assistant-large-annotation-set",
      role: "assistant" as const,
      parts: [{ type: "text" as const, text: "Answer." }],
    };
    const annotationIds = Array.from(
      { length: 64 },
      (_, index) => `annotation-${index}-${"x".repeat(2_048)}`,
    );
    const previousAnnotationIds = Array.from(
      { length: 64 },
      (_, index) => `previous-${index}-${"x".repeat(2_048)}`,
    );
    let repository: Record<string, any> = {
      messages: [],
      agentKit: {
        messages: [message],
        annotations: previousAnnotationIds.map((id) => ({
          messageId: message.id,
          annotation: { id, kind: "source" },
        })),
      },
    };
    const savedSnapshots: Array<Record<string, any>> = [];
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.endsWith(`/threads/${threadId}`) && method === "GET") {
          return json({
            id: threadId,
            threadData: JSON.stringify(repository),
          });
        }
        if (url.includes("/runs/active")) return json({ active: false });
        if (url.endsWith(`/threads/${threadId}`) && method === "PUT") {
          const incoming = JSON.parse(
            JSON.parse(String(init?.body)).threadData,
          );
          savedSnapshots.push(incoming.agentKit);
          repository = mergeThreadDataForClientSave(repository, incoming);
          return json({ ok: true });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await transport.persistThreadSnapshot?.({
      threadId,
      snapshot: {
        id: threadId,
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-10-01T00:00:01.000Z",
        messages: [message],
        annotations: annotationIds.map((id) => ({
          messageId: message.id,
          annotation: { id, kind: "source" as const },
        })),
      },
    });

    const removals = savedSnapshots.flatMap(
      (agentKit) => agentKit.annotationMessageIdsToReplace ?? [],
    );
    expect(removals.length).toBeGreaterThan(1);
    expect(
      removals.flatMap((replacement: any) => replacement.annotationsToRemove),
    ).toHaveLength(previousAnnotationIds.length);
    expect(
      removals.every(
        (replacement: any) =>
          new TextEncoder().encode(JSON.stringify(replacement)).byteLength <=
          64 * 1024,
      ),
    ).toBe(true);
    expect(repository.agentKit.annotations).toHaveLength(annotationIds.length);
    expect(
      repository.agentKit.annotations.some(
        (entry: any) => !annotationIds.includes(entry.annotation.id),
      ),
    ).toBe(false);
    await transport.dispose();
  });

  it("surfaces annotation conflicts after preserving the concurrent value", async () => {
    const threadId = "annotation-conflict";
    const message = {
      id: "assistant-annotation-conflict",
      role: "assistant" as const,
      parts: [{ type: "text" as const, text: "Answer." }],
    };
    const baseline = {
      messageId: message.id,
      annotation: {
        id: "source-1",
        kind: "source",
        label: "Original source",
      },
    };
    const desired = {
      messageId: message.id,
      annotation: {
        id: "source-1",
        kind: "source",
        label: "Snapshot edit",
      },
    };
    const concurrent = {
      messageId: message.id,
      annotation: {
        id: "source-1",
        kind: "source",
        label: "Concurrent edit",
      },
    };
    let repository: Record<string, any> = {
      messages: [],
      agentKit: { messages: [message], annotations: [baseline] },
    };
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.endsWith(`/threads/${threadId}`) && method === "GET") {
          return json({
            id: threadId,
            threadData: JSON.stringify(repository),
          });
        }
        if (url.endsWith(`/threads/${threadId}`) && method === "PUT") {
          const incoming = JSON.parse(
            JSON.parse(String(init?.body)).threadData,
          );
          repository = {
            ...repository,
            agentKit: {
              ...repository.agentKit,
              annotations: [concurrent],
            },
          };
          const annotationConflicts: Array<Record<string, unknown>> = [];
          repository = mergeThreadDataForClientSave(repository, incoming, {
            onAnnotationConflict: (conflict) =>
              annotationConflicts.push(conflict),
          });
          return json({ ok: true, annotationConflicts });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await expect(
      transport.persistThreadSnapshot?.({
        threadId,
        snapshot: {
          id: threadId,
          createdAt: "2026-10-01T00:00:00.000Z",
          updatedAt: "2026-10-01T00:00:01.000Z",
          messages: [message],
          annotations: [desired],
        },
      }),
    ).rejects.toMatchObject({
      name: "AgentAnnotationSaveConflictError",
      message: expect.stringContaining("reload the thread"),
    });

    expect(repository.agentKit.annotations).toEqual([concurrent]);
    await transport.dispose();
  });

  it("packs thousands of small lifecycle events without resending saved history", async () => {
    const threadId = "many-events";
    let repository: Record<string, any> = { messages: [], agentKit: {} };
    let putCount = 0;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.endsWith(`/threads/${threadId}`) && method === "GET") {
          return json({
            id: threadId,
            threadData: JSON.stringify(repository),
          });
        }
        if (url.endsWith(`/threads/${threadId}`) && method === "PUT") {
          putCount++;
          const incoming = JSON.parse(
            JSON.parse(String(init?.body)).threadData,
          );
          repository = mergeThreadDataForClientSave(repository, incoming);
          return json({ ok: true });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await transport.persistThreadSnapshot?.({
      threadId,
      snapshot: {
        id: threadId,
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-10-01T00:00:01.000Z",
        messages: [],
        events: Array.from({ length: 5_000 }, (_, index) => ({
          id: `event-${index}`,
          threadId,
          runId: "run-many-events",
          sequence: index + 1,
          occurredAt: new Date(Date.UTC(2026, 9, 1, 0, 0, index)).toISOString(),
          type: "run.status" as const,
          status: "running" as const,
        })),
      },
    });

    expect(putCount).toBe(1);
    expect(repository.agentKit.events).toHaveLength(5_000);
    expect(repository.agentKit.events[4_999]).toMatchObject({
      id: "event-4999",
      sequence: 5_000,
    });
    await transport.dispose();
  });

  it("keeps legacy top-level messages visible beside a partial AgentKit history", async () => {
    const threadId = "legacy-snapshot";
    const legacyMessage = {
      id: "legacy-user",
      role: "user",
      content: "The old prompt.",
      createdAt: "2026-10-01T00:00:00.000Z",
    };
    let repository: Record<string, any> = {
      messages: [legacyMessage],
      agentKit: {
        messages: [
          {
            id: "agentkit-reply",
            role: "assistant",
            parts: [{ type: "text", text: "A newer reply." }],
            status: "complete",
            createdAt: "2026-10-01T00:00:00.500Z",
          },
        ],
      },
    };
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.endsWith(`/threads/${threadId}`) && method === "GET") {
          return json({
            id: threadId,
            title: "Legacy history",
            threadData: JSON.stringify(repository),
          });
        }
        if (url.includes("/runs/active")) return json({ active: false });
        if (url.endsWith(`/threads/${threadId}/fork`) && method === "POST") {
          const body = JSON.parse(String(init?.body));
          return json({
            id: body.id,
            title: body.source.title,
            threadData: body.source.threadData,
          });
        }
        if (url.endsWith(`/threads/${threadId}`) && method === "PUT") {
          const incoming = JSON.parse(
            JSON.parse(String(init?.body)).threadData,
          );
          repository = mergeThreadDataForClientSave(repository, incoming);
          return json({ ok: true });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });
    const loaded = await transport.getThreadSnapshot?.({ threadId });
    expect(loaded?.messages.map((message) => message.id)).toEqual([
      "legacy-user",
      "agentkit-reply",
    ]);
    const legacyFork = await transport.forkThread?.({
      threadId,
      fromMessageId: "legacy-user",
    });
    const legacyForkRequest = fetcher.mock.calls.find(([input]) =>
      String(input).endsWith(`/threads/${threadId}/fork`),
    );
    const legacyForkSource = JSON.parse(
      String(legacyForkRequest?.[1]?.body),
    ).source;
    expect(legacyForkSource.messageCount).toBe(1);
    expect(legacyFork?.messages.map((message) => message.id)).toEqual([
      "legacy-user",
    ]);
    const nextMessage = {
      id: "new-assistant",
      role: "assistant" as const,
      parts: [{ type: "text" as const, text: "A new reply." }],
      createdAt: "2026-10-01T00:00:01.000Z",
    };

    await transport.persistThreadSnapshot?.({
      threadId,
      snapshot: {
        ...loaded!,
        messages: [...loaded!.messages, nextMessage],
      },
    });
    const reloaded = await transport.getThreadSnapshot?.({ threadId });

    expect(repository.agentKit.messages).toMatchObject([
      { id: "agentkit-reply", role: "assistant" },
      { id: "new-assistant", role: "assistant" },
    ]);
    expect(reloaded?.messages.map((message) => message.id)).toEqual([
      "legacy-user",
      "agentkit-reply",
      "new-assistant",
    ]);
    const fork = await transport.forkThread?.({
      threadId,
      fromMessageId: "agentkit-reply",
    });
    const forkRequest = fetcher.mock.calls
      .filter(([input]) => String(input).endsWith(`/threads/${threadId}/fork`))
      .at(-1);
    const forkSource = JSON.parse(String(forkRequest?.[1]?.body)).source;
    expect(forkSource.messageCount).toBe(2);
    expect(
      JSON.parse(forkSource.threadData).agentKit.messages.map(
        (message: { id: string }) => message.id,
      ),
    ).toEqual(["legacy-user", "agentkit-reply"]);
    expect(fork?.messages.map((message) => message.id)).toEqual([
      "legacy-user",
      "agentkit-reply",
    ]);
    await transport.dispose();
  });

  it("sizes escaped snapshot entries and retries a transient chunk failure", async () => {
    const threadId = "escaped-events";
    const largeLabel = '"\\'.repeat(150_000);
    let repository: Record<string, any> = { messages: [], agentKit: {} };
    const attemptedSizes: number[] = [];
    let failOnce = true;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.endsWith(`/threads/${threadId}`) && method === "GET") {
          return json({
            id: threadId,
            threadData: JSON.stringify(repository),
          });
        }
        if (url.endsWith(`/threads/${threadId}`) && method === "PUT") {
          const body = String(init?.body);
          attemptedSizes.push(new TextEncoder().encode(body).byteLength);
          if (failOnce) {
            failOnce = false;
            return json({ error: "Temporary storage failure" }, 503);
          }
          const incoming = JSON.parse(JSON.parse(body).threadData);
          repository = mergeThreadDataForClientSave(repository, incoming);
          return json({ ok: true });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await transport.persistThreadSnapshot?.({
      threadId,
      snapshot: {
        id: threadId,
        createdAt: "2026-10-01T00:00:00.000Z",
        updatedAt: "2026-10-01T00:00:01.000Z",
        messages: [],
        events: Array.from({ length: 4 }, (_, index) => ({
          id: `event-${index}`,
          threadId,
          runId: "run-escaped",
          sequence: index + 1,
          occurredAt: new Date(Date.UTC(2026, 9, 1, 0, 0, index)).toISOString(),
          type: "activity.started" as const,
          activity: {
            id: `activity-${index}`,
            kind: "tool",
            label: largeLabel,
            status: "running",
          },
        })),
      },
    });

    expect(attemptedSizes).toHaveLength(3);
    expect(attemptedSizes[0]).toBe(attemptedSizes[1]);
    expect(Math.max(...attemptedSizes)).toBeLessThanOrEqual(4 * 1024 * 1024);
    expect(repository.agentKit.events).toHaveLength(4);
    await transport.dispose();
  });

  it("merges the incoming snapshot into a thread after concurrent create returns 409", async () => {
    const requests: Array<{ url: string; method: string }> = [];
    let threadReads = 0;
    let serverThreadData: string | undefined;
    let savedThreadData: string | undefined;
    let savedMessageCount: number | undefined;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        requests.push({ url, method });
        if (url.endsWith("/threads/raced-thread")) {
          if (method === "GET") {
            threadReads++;
            if (threadReads === 1) {
              return json({ error: "Thread not found" }, 404);
            }
            serverThreadData = JSON.stringify({
              messages: [
                {
                  id: "legacy-only-prompt",
                  role: "user",
                  content: "Keep the legacy prompt",
                },
              ],
              agentKit: {
                messages: [
                  {
                    id: "saved-prompt",
                    role: "user",
                    parts: [{ type: "text", text: "Stale prompt text" }],
                  },
                  {
                    id: "stored-only-prompt",
                    role: "user",
                    parts: [{ type: "text", text: "Keep stored history" }],
                  },
                ],
                toolCalls: [
                  {
                    id: "shared-tool",
                    name: "old-tool-name",
                    input: { version: "stored" },
                    status: "running",
                    messageId: "saved-prompt",
                  },
                  {
                    id: "stored-only-tool",
                    name: "keep-tool",
                    output: { kept: true },
                    status: "completed",
                  },
                ],
                widgets: [
                  {
                    messageId: "saved-prompt",
                    widget: {
                      id: "saved-widget",
                      kind: "test.action",
                      data: {
                        toolCallId: "saved-tool",
                        toolName: "create-release",
                      },
                      title: "Saved action",
                    },
                  },
                ],
              },
            });
            return json({
              id: "raced-thread",
              title: "Typed prompt",
              threadData: serverThreadData,
            });
          }
          if (method === "PUT") {
            const body = JSON.parse(String(init?.body));
            serverThreadData = JSON.stringify(
              mergeThreadDataForClientSave(
                JSON.parse(serverThreadData ?? "{}"),
                JSON.parse(body.threadData),
              ),
            );
            savedThreadData = serverThreadData;
            savedMessageCount = body.messageCount;
            return json({ ok: true });
          }
        }
        if (url === "/_agent-native/agent-chat/threads" && method === "POST") {
          return json({ error: "Thread id already in use" }, 409);
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await transport.persistThreadSnapshot?.({
      threadId: "raced-thread",
      snapshot: {
        id: "raced-thread",
        title: "Typed prompt",
        createdAt: "2026-09-30T00:00:00.000Z",
        updatedAt: "2026-09-30T00:00:00.000Z",
        messages: [
          {
            id: "saved-prompt",
            role: "user",
            parts: [{ type: "text", text: "Updated prompt text" }],
          },
        ],
        toolCalls: [
          {
            id: "shared-tool",
            name: "new-tool-name",
            input: { version: "incoming" },
            output: { saved: true },
            status: "completed",
            messageId: "saved-prompt",
          },
        ],
        widgets: [
          {
            messageId: "missing-message",
            widget: {
              id: "orphan-widget",
              kind: "test.action",
              data: {
                toolCallId: "orphan-tool",
                toolName: "create-release",
              },
            },
          },
        ],
      },
    });

    expect(requests.map(({ method }) => method)).toEqual([
      "GET",
      "POST",
      "GET",
      "PUT",
    ]);
    const saved = JSON.parse(savedThreadData ?? "{}");
    expect(saved.messages.map((entry: any) => entry.message)).toEqual([
      {
        id: "legacy-only-prompt",
        role: "user",
        content: "Keep the legacy prompt",
      },
    ]);
    expect(saved.agentKit.messages).toEqual([
      expect.objectContaining({
        id: "saved-prompt",
        role: "user",
        parts: [
          expect.objectContaining({
            type: "text",
            text: "Updated prompt text",
          }),
        ],
      }),
      expect.objectContaining({
        id: "stored-only-prompt",
        role: "user",
        parts: [
          expect.objectContaining({
            type: "text",
            text: "Keep stored history",
          }),
        ],
      }),
    ]);
    expect(saved.agentKit.toolCalls).toEqual([
      {
        id: "shared-tool",
        name: "new-tool-name",
        input: { version: "incoming" },
        output: { saved: true },
        status: "completed",
        messageId: "saved-prompt",
      },
      {
        id: "stored-only-tool",
        name: "keep-tool",
        output: { kept: true },
        status: "completed",
      },
    ]);
    expect(saved.agentKit.widgets).toEqual([
      {
        messageId: "saved-prompt",
        widget: {
          id: "saved-widget",
          kind: "test.action",
          data: {
            toolCallId: "saved-tool",
            toolName: "create-release",
          },
          title: "Saved action",
        },
      },
    ]);
    expect(savedMessageCount).toBe(3);
  });

  it("preserves a thread-create failure when no accessible row exists", async () => {
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        if (String(input).endsWith("/threads/rejected-thread")) {
          return json({ error: "Thread not found" }, 404);
        }
        if (String(input).endsWith("/threads") && init?.method === "POST") {
          return json({ error: "Unavailable" }, 503);
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await expect(
      transport.persistThreadSnapshot?.({
        threadId: "rejected-thread",
        snapshot: {
          id: "rejected-thread",
          createdAt: "2026-09-30T00:00:00.000Z",
          updatedAt: "2026-09-30T00:00:00.000Z",
          messages: [],
        },
      }),
    ).rejects.toMatchObject({ status: 503 });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it.each([
    [
      "a missing state on another error code",
      { code: "forbidden", state: "missing" },
      "forbidden",
      expect.not.objectContaining({ state: expect.anything() }),
    ],
    [
      "a nested setup refusal",
      {
        error: {
          code: "AGENT_CHAT_AI_SETUP_REQUIRED",
          state: "missing",
        },
      },
      "AGENT_CHAT_AI_SETUP_REQUIRED",
      expect.objectContaining({ state: "missing" }),
    ],
  ])(
    "preserves only authoritative setup state from %s",
    async (_shape, payload, code, expectedState) => {
      const fetcher = vi.fn(
        async (input: string | URL | Request, init?: RequestInit) => {
          if (String(input).endsWith("/threads/parser-thread")) {
            return json({ error: "Thread not found" }, 404);
          }
          if (String(input).endsWith("/threads") && init?.method === "POST") {
            return json(payload, 403);
          }
          return json({ error: "Not found" }, 404);
        },
      );
      const transport = createAgentNativeAgentKitTransport({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher as typeof fetch,
      });

      const result = transport.persistThreadSnapshot?.({
        threadId: "parser-thread",
        snapshot: {
          id: "parser-thread",
          createdAt: "2026-09-30T00:00:00.000Z",
          updatedAt: "2026-09-30T00:00:00.000Z",
          messages: [],
        },
      });
      await expect(result).rejects.toMatchObject({ code, status: 403 });
      await expect(result).rejects.toEqual(expectedState);
      await transport.dispose();
    },
  );

  it.each([
    {
      isolateHistoryByScope: true,
      expectedQuery: "?scopeType=workspace-app&scopeId=app-one",
    },
    { isolateHistoryByScope: false, expectedQuery: "" },
  ])(
    "scopes thread restore and queue persistence only when history isolation is enabled",
    async ({ isolateHistoryByScope, expectedQuery }) => {
      const apiUrl = "/_agent-native/agent-chat";
      const fetcher = vi.fn(
        async (input: string | URL | Request, init?: RequestInit) => {
          const url = String(input);
          if (url.startsWith(`${apiUrl}/threads/thread-scope/queued`)) {
            const mutation = JSON.parse(String(init?.body)).mutation;
            return json({
              queuedMessages: [mutation.message],
              message: mutation.message,
            });
          }
          if (url.startsWith(`${apiUrl}/threads/thread-scope`)) {
            return json({
              id: "thread-scope",
              createdAt: "2026-09-01T00:00:00.000Z",
              updatedAt: "2026-09-01T00:00:00.000Z",
              threadData: JSON.stringify({ messages: [], queuedMessages: [] }),
            });
          }
          return json({ error: "Not found" }, 404);
        },
      );
      const transport = createAgentNativeAgentKitTransport({
        apiUrl,
        fetch: fetcher as typeof fetch,
        scope: { type: "workspace-app", id: "app-one" },
        isolateHistoryByScope,
        adapter: { createId: () => "queued-one" },
      });

      await transport.queueMessage?.({
        threadId: "thread-scope",
        text: "Run this next",
      });

      expect(
        fetcher.mock.calls
          .map(([input]) => String(input))
          .filter((url) => url.includes("/threads/thread-scope")),
      ).toEqual([`${apiUrl}/threads/thread-scope/queued${expectedQuery}`]);
      await transport.dispose();
    },
  );

  it("matches queued submission metadata to the persisted queue message", async () => {
    const threadId = "thread-queue-metadata";
    const metadata = {
      [AGENT_NATIVE_PROTOCOL_METADATA_KEY]: {
        context: { browserTabId: "tab-queue-metadata", surface: "app" },
        smartObjects: [{ id: "object-queue-metadata", kind: "document" }],
      },
    };
    let mutation: Record<string, any> | undefined;
    const fetcher = vi.fn(
      async (_input: string | URL | Request, init?: RequestInit) => {
        mutation = JSON.parse(String(init?.body)).mutation;
        return json({
          queuedMessages: [mutation?.message],
          message: mutation?.message,
        });
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
      adapter: { createId: () => "queued-metadata" },
    });

    await transport.queueMessage?.({
      threadId,
      id: "queued-metadata",
      text: "Continue with this context",
      metadata,
      submissionPayload: {
        threadId,
        id: "queued-metadata",
        text: "Continue with this context",
      },
    });

    expect(mutation?.message.metadata).toEqual(metadata);
    expect(mutation?.submissionPayload.metadata).toEqual(metadata);
    await transport.dispose();
  });

  it.each([
    "data:image/png;base64,INLINE_QUEUE_PIXELS",
    { type: "image", source: { type: "base64", data: "INLINE_QUEUE_PIXELS" } },
  ])(
    "rejects inline image bytes in queued metadata before sending",
    async (image) => {
      const fetcher = vi.fn(async () =>
        json({ error: "Unexpected request" }, 500),
      );
      const transport = createAgentNativeAgentKitTransport({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher as typeof fetch,
      });

      await expect(
        transport.queueMessage?.({
          threadId: "thread-queue-inline-metadata",
          text: "Continue",
          metadata: { custom: { image } },
        }),
      ).rejects.toThrow("queuedMessage.metadata");

      expect(fetcher).not.toHaveBeenCalled();
      await transport.dispose();
    },
  );

  it("appends queue messages from independent transports without replacing snapshots", async () => {
    const persisted: Array<Record<string, unknown>> = [];
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/threads/thread-cross-tab/queued")) {
          const mutation = JSON.parse(String(init?.body)).mutation;
          if (
            mutation.type === "append" &&
            !persisted.some((message) => message.id === mutation.message.id)
          ) {
            persisted.push(mutation.message);
          }
          return json({
            queuedMessages: persisted,
            message: mutation.message,
          });
        }
        if (url.endsWith("/threads/thread-cross-tab")) {
          return json({
            id: "thread-cross-tab",
            threadData: JSON.stringify({ queuedMessages: persisted }),
          });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    let nextId = 0;
    const createTransport = () =>
      createAgentNativeAgentKitTransport({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher as typeof fetch,
        adapter: { createId: () => `queued-${++nextId}` },
      });
    const first = createTransport();
    const second = createTransport();

    await Promise.all([
      first.queueMessage?.({ threadId: "thread-cross-tab", text: "First" }),
      second.queueMessage?.({ threadId: "thread-cross-tab", text: "Second" }),
    ]);

    expect(persisted.map((message) => message.text)).toEqual([
      "First",
      "Second",
    ]);
    expect(
      fetcher.mock.calls
        .filter(([input]) => String(input).endsWith("/queued"))
        .map(([, init]) => JSON.parse(String(init?.body))),
    ).toEqual([
      { mutation: expect.objectContaining({ type: "append" }) },
      { mutation: expect.objectContaining({ type: "append" }) },
    ]);
    await Promise.all([first.dispose(), second.dispose()]);
  });

  it("preserves the submitted-run receipt returned by a queue append", async () => {
    const message = {
      id: "queued-already-submitted",
      threadId: "thread-queue-receipt",
      text: "Run once",
      createdAt: "2026-10-01T00:00:00.000Z",
    };
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: vi.fn(async () =>
        json({
          queuedMessages: [],
          message,
          alreadySubmitted: true,
          submittedRunId: "run-submitted",
        }),
      ) as typeof fetch,
    });

    await expect(
      transport.queueMessage?.({
        threadId: message.threadId,
        id: message.id,
        text: message.text,
      }),
    ).resolves.toEqual({
      message,
      alreadySubmitted: true,
      submittedRunId: "run-submitted",
    });

    await transport.dispose();
  });

  it("rejects an already-submitted queue response without a run receipt", async () => {
    const message = {
      id: "queued-receipt-missing-run",
      threadId: "thread-queue-receipt",
      text: "Run once",
      createdAt: "2026-10-01T00:00:00.000Z",
    };
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: vi.fn(async () =>
        json({ queuedMessages: [], message, alreadySubmitted: true }),
      ) as typeof fetch,
    });

    await expect(
      transport.queueMessage?.({
        threadId: message.threadId,
        id: message.id,
        text: message.text,
      }),
    ).rejects.toThrow("must include submittedRunId");

    await transport.dispose();
  });

  it("preserves the submitted-run receipt from a queue append busy response", async () => {
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: vi.fn(async () =>
        json(
          {
            code: "run_slot_busy",
            activeRunId: "run-active",
            submittedRunId: "run-submitted",
            retryable: true,
          },
          409,
        ),
      ) as typeof fetch,
    });

    await expect(
      transport.queueMessage?.({
        threadId: "thread-queue-busy",
        id: "queued-busy",
        text: "Run once",
      }),
    ).rejects.toMatchObject({
      code: "run_slot_busy",
      activeRunId: "run-active",
      submittedRunId: "run-submitted",
      status: 409,
      retryable: true,
    });

    await transport.dispose();
  });

  it("restores action widgets from durable assistant tool results", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async () =>
        json({
          id: "thread-1",
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:01:00.000Z",
          threadData: JSON.stringify({
            messages: [
              {
                id: "assistant-1",
                role: "assistant",
                content: [
                  {
                    type: "tool-call",
                    toolCallId: "tool-1",
                    toolName: "apply-ai-filter",
                    args: { mode: "filter" },
                    result: JSON.stringify({ changed: 5 }),
                    chatUIResult: { changed: 5 },
                    chatUI: {
                      renderer: "mail.ai-filter-confirmation",
                      title: "AI filter result",
                    },
                  },
                ],
              },
            ],
          }),
        }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-1",
    });

    expect(snapshot).toMatchObject({
      toolCalls: [
        {
          id: "tool-1",
          name: "apply-ai-filter",
          input: { mode: "filter" },
          output: { changed: 5 },
          status: "completed",
          messageId: "assistant-1",
        },
      ],
      widgets: [
        {
          messageId: "assistant-1",
          widget: {
            id: "tool-1:chat-ui",
            kind: "mail.ai-filter-confirmation",
            title: "AI filter result",
            data: {
              toolCallId: "tool-1",
              toolName: "apply-ai-filter",
            },
          },
        },
      ],
    });
  });

  it("restores widgets already stored in the AgentKit snapshot", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async () =>
        json({
          id: "thread-agentkit-widget",
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:01:00.000Z",
          threadData: JSON.stringify({
            agentKit: {
              messages: [
                {
                  id: "assistant-agentkit",
                  role: "assistant",
                  parts: [{ type: "text", text: "Done." }],
                },
              ],
              widgets: [
                {
                  messageId: "assistant-agentkit",
                  widget: {
                    id: "widget-agentkit",
                    kind: "mail.ai-filter-confirmation",
                    data: { changed: 5 },
                  },
                },
              ],
            },
          }),
        }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-agentkit-widget",
    });

    expect(snapshot?.widgets).toEqual([
      {
        messageId: "assistant-agentkit",
        widget: {
          id: "widget-agentkit",
          kind: "mail.ai-filter-confirmation",
          data: { changed: 5 },
        },
      },
    ]);
  });

  it("keeps an open connection request through a save and reload", async () => {
    let threadData = JSON.stringify({
      messages: [],
      agentKit: { messages: [] },
    });
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/runs/active?threadId=thread-connect")) {
          return json({ active: false, status: "idle" });
        }
        if (url.endsWith("/threads/thread-connect") && init?.method === "PUT") {
          const incoming = JSON.parse(JSON.parse(String(init.body)).threadData);
          threadData = JSON.stringify(
            mergeThreadDataForClientSave(JSON.parse(threadData), incoming),
          );
          return json({ ok: true });
        }
        if (url.endsWith("/threads/thread-connect")) {
          return json({
            id: "thread-connect",
            createdAt: "2026-09-26T00:00:00.000Z",
            updatedAt: "2026-09-26T00:01:00.000Z",
            threadData,
          });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      fetch: fetcher as typeof fetch,
      adapter: { now: () => "2026-09-26T00:01:00.000Z" },
    });
    const event = (sequence: number, rest: object) =>
      ({
        id: `connect-${sequence}`,
        threadId: "thread-connect",
        runId: "run-connect",
        sequence,
        occurredAt: "2026-09-26T00:00:01.000Z",
        ...rest,
      }) as AgentEvent;

    await transport.persistThreadSnapshot?.({
      threadId: "thread-connect",
      snapshot: {
        id: "thread-connect",
        createdAt: "2026-09-26T00:00:00.000Z",
        updatedAt: "2026-09-26T00:01:00.000Z",
        messages: [],
        events: [
          event(1, { type: "run.started" }),
          event(2, { type: "run.status", status: "awaiting_input" }),
          event(3, {
            type: "connection.requested",
            request: {
              id: "connection-1",
              provider: "hubspot",
              reason: "connect",
              status: "requested",
              appId: "factory",
              detail: "HubSpot is not connected.",
              source: {
                id: "hubspot",
                kind: "workspace_connection",
                label: "HubSpot",
              },
              metadata: { private: "do not persist request metadata" },
            },
          }),
        ],
        runs: [
          {
            id: "run-connect",
            threadId: "thread-connect",
            status: "awaiting_input",
            lastSequence: 3,
            startedAt: "2026-09-26T00:00:01.000Z",
          },
        ],
        activeRunIds: ["run-connect"],
      },
    });

    const saved = JSON.parse(threadData);
    expect(
      saved.agentKit.events.map((entry: AgentEvent) => entry.type),
    ).toEqual(["run.started", "run.status", "connection.requested"]);
    expect(JSON.stringify(saved.agentKit)).not.toContain(
      "do not persist request metadata",
    );

    const client = new AgentKitClient({ transport });
    try {
      const thread = await client.loadThread("thread-connect");
      expect(thread.connectionRequests["connection-1"]).toEqual({
        id: "connection-1",
        provider: "hubspot",
        reason: "connect",
        status: "requested",
        appId: "factory",
        detail: "HubSpot is not connected.",
        source: {
          id: "hubspot",
          kind: "workspace_connection",
          label: "HubSpot",
        },
      });
      expect(thread.connectionRequestRunIds["connection-1"]).toBe(
        "run-connect",
      );
    } finally {
      await client.dispose();
    }
  });

  it("restores a delegated agent's step after a save and reload", async () => {
    let threadData = JSON.stringify({
      messages: [],
      agentKit: { messages: [] },
    });
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/runs/active?threadId=thread-delegate")) {
          return json({ active: false, status: "idle" });
        }
        if (
          url.endsWith("/threads/thread-delegate") &&
          init?.method === "PUT"
        ) {
          const incoming = JSON.parse(JSON.parse(String(init.body)).threadData);
          threadData = JSON.stringify(
            mergeThreadDataForClientSave(JSON.parse(threadData), incoming),
          );
          return json({ ok: true });
        }
        if (url.endsWith("/threads/thread-delegate")) {
          return json({
            id: "thread-delegate",
            createdAt: "2026-09-26T00:00:00.000Z",
            updatedAt: "2026-09-26T00:01:00.000Z",
            threadData,
          });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      fetch: fetcher as typeof fetch,
      adapter: { now: () => "2026-09-26T00:01:00.000Z" },
    });
    const event = (sequence: number, rest: object) =>
      ({
        id: `delegate-${sequence}`,
        threadId: "thread-delegate",
        runId: "run-delegate",
        sequence,
        occurredAt: `2026-09-26T00:00:${String(sequence).padStart(2, "0")}.000Z`,
        ...rest,
      }) as AgentEvent;
    const brain = { id: "brain", kind: "agent", label: "brain" };
    const participant = {
      id: "call-1",
      name: "brain",
      kind: "delegated-agent",
      activeTaskId: "task-1",
      origin: brain,
    };
    const task = {
      id: "task-1",
      title: "brain",
      kind: "delegated-agent",
      assignedAgentId: "call-1",
      source: brain,
    };
    const activity = {
      id: "call-1:activity",
      kind: "agent",
      agentId: "call-1",
      scope: "external" as const,
      source: brain,
    };

    await transport.persistThreadSnapshot?.({
      threadId: "thread-delegate",
      snapshot: {
        id: "thread-delegate",
        createdAt: "2026-09-26T00:00:00.000Z",
        updatedAt: "2026-09-26T00:01:00.000Z",
        messages: [],
        events: [
          event(1, { type: "run.started" }),
          event(2, {
            type: "agent.registered",
            agent: { ...participant, status: "working" },
          }),
          event(3, {
            type: "agent.interaction",
            interaction: {
              id: "call-1:delegated:1",
              kind: "delegated",
              agentId: "call-1",
              scope: "external",
              source: brain,
            },
          }),
          event(4, {
            type: "task.created",
            task: { ...task, status: "running" },
          }),
          event(5, {
            type: "activity.updated",
            activity: {
              ...activity,
              label: "processing",
              status: "running",
              detail: "Searching notes",
              summary: [
                {
                  type: "data",
                  data: { raw: "do not persist the raw A2A snapshot" },
                  mediaType: "application/x-agent-native-activity",
                },
              ],
            },
          }),
          event(6, {
            type: "activity.completed",
            activity: {
              ...activity,
              label: "finished",
              status: "completed",
              detail: "Done · 1 step",
              summary: [
                {
                  type: "text",
                  text: "- **search-notes** · done",
                  format: "markdown",
                },
                {
                  type: "data",
                  data: { raw: "do not persist the raw A2A snapshot" },
                  mediaType: "application/x-agent-native-activity",
                },
              ],
              metadata: { sequence: 4, durationMs: 1200, private: { a: 1 } },
            },
          }),
          event(7, {
            type: "agent.updated",
            agent: {
              ...participant,
              status: "completed",
              metadata: { durationMs: 1200 },
            },
          }),
          event(8, {
            type: "task.completed",
            task: {
              ...task,
              status: "completed",
              metadata: { durationMs: 1200 },
            },
          }),
          event(9, {
            type: "activity.completed",
            activity: {
              id: "tool-own",
              kind: "tool",
              label: "Search",
              status: "completed",
              detail: "The primary agent's own result",
            },
          }),
          event(10, { type: "run.completed" }),
        ],
        runs: [
          {
            id: "run-delegate",
            threadId: "thread-delegate",
            status: "completed",
            lastSequence: 10,
            startedAt: "2026-09-26T00:00:01.000Z",
            completedAt: "2026-09-26T00:00:09.000Z",
          },
        ],
        activeRunIds: [],
      },
    });

    const saved = JSON.parse(threadData);
    expect(
      saved.agentKit.events.map((entry: AgentEvent) => entry.type),
    ).toEqual([
      "run.started",
      "agent.registered",
      "agent.interaction",
      "task.created",
      "activity.updated",
      "activity.completed",
      "agent.updated",
      "task.completed",
      "activity.completed",
      "run.completed",
    ]);
    expect(JSON.stringify(saved.agentKit)).not.toContain(
      "do not persist the raw A2A snapshot",
    );
    expect(saved.agentKit.events[8].activity.detail).toBeUndefined();

    const client = new AgentKitClient({ transport });
    try {
      const thread = await client.loadThread("thread-delegate");
      expect(thread.agents["call-1"]).toEqual({
        ...participant,
        status: "completed",
        metadata: { durationMs: 1200 },
      });
      expect(thread.agentInteractions).toEqual([
        {
          id: "call-1:delegated:1",
          kind: "delegated",
          agentId: "call-1",
          scope: "external",
          source: brain,
        },
      ]);
      expect(thread.activities["call-1:activity"]).toEqual({
        ...activity,
        label: "finished",
        status: "completed",
        detail: "Done · 1 step",
        summary: [
          {
            type: "text",
            text: "- **search-notes** · done",
            format: "markdown",
          },
        ],
        metadata: { sequence: 4, durationMs: 1200 },
        completedAt: "2026-09-26T00:00:10.000Z",
      });
      expect(thread.tasks["task-1"]).toEqual({
        ...task,
        status: "completed",
        metadata: { durationMs: 1200 },
        completedAt: "2026-09-26T00:00:10.000Z",
      });
    } finally {
      await client.dispose();
    }
  });

  it("keeps a background task that no agent is assigned to after a reload", async () => {
    let threadData = JSON.stringify({
      messages: [],
      agentKit: { messages: [] },
    });
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/runs/active?threadId=thread-team")) {
          return json({ active: false, status: "idle" });
        }
        if (url.endsWith("/threads/thread-team") && init?.method === "PUT") {
          const incoming = JSON.parse(JSON.parse(String(init.body)).threadData);
          threadData = JSON.stringify(
            mergeThreadDataForClientSave(JSON.parse(threadData), incoming),
          );
          return json({ ok: true });
        }
        if (url.endsWith("/threads/thread-team")) {
          return json({
            id: "thread-team",
            createdAt: "2026-09-26T00:00:00.000Z",
            updatedAt: "2026-09-26T00:01:00.000Z",
            threadData,
          });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      fetch: fetcher as typeof fetch,
      adapter: { now: () => "2026-09-26T00:01:00.000Z" },
    });
    const event = (sequence: number, rest: object) =>
      ({
        id: `team-${sequence}`,
        threadId: "thread-team",
        runId: "run-team",
        sequence,
        occurredAt: `2026-09-26T00:00:0${sequence}.000Z`,
        ...rest,
      }) as AgentEvent;
    const task = {
      id: "task-1",
      title: "Pricing research",
      kind: "sub-agent",
      detail: "Research pricing pages",
    };

    await transport.persistThreadSnapshot?.({
      threadId: "thread-team",
      snapshot: {
        id: "thread-team",
        createdAt: "2026-09-26T00:00:00.000Z",
        updatedAt: "2026-09-26T00:01:00.000Z",
        messages: [],
        events: [
          event(1, { type: "run.started" }),
          event(2, {
            type: "task.created",
            task: { ...task, status: "running" },
          }),
          event(3, {
            type: "task.completed",
            task: { ...task, status: "completed" },
          }),
          event(4, { type: "run.completed" }),
        ],
        runs: [
          {
            id: "run-team",
            threadId: "thread-team",
            status: "completed",
            lastSequence: 4,
            startedAt: "2026-09-26T00:00:01.000Z",
            completedAt: "2026-09-26T00:00:04.000Z",
          },
        ],
        activeRunIds: [],
      },
    });

    // The task group reads a reloaded run's tasks from its saved events.
    expect(
      JSON.parse(threadData).agentKit.events.map(
        (entry: AgentEvent) => entry.type,
      ),
    ).toEqual([
      "run.started",
      "task.created",
      "task.completed",
      "run.completed",
    ]);
    const client = new AgentKitClient({ transport });
    try {
      const thread = await client.loadThread("thread-team");
      expect(thread.tasks["task-1"]).toMatchObject({
        title: "Pricing research",
        detail: "Research pricing pages",
        status: "completed",
      });
    } finally {
      await client.dispose();
    }
  });

  it("persists compact completed activity history without replacing messages", async () => {
    const repository = {
      queuedMessages: [{ id: "queued-after-snapshot-read", text: "Later" }],
      messages: [
        {
          id: "assistant-legacy",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "tool-history",
              toolName: "create-release",
              args: {},
              result: { ok: true },
              chatUI: { renderer: "test.action", title: "Release created" },
            },
          ],
        },
      ],
      retained: true,
      agentKit: {
        messages: [
          {
            id: "assistant-stale",
            role: "assistant",
            parts: [{ type: "text", text: "Old response." }],
          },
        ],
      },
    };
    let threadData = JSON.stringify(repository);
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/runs/active?threadId=thread-history")) {
          return json({ active: false });
        }
        if (url.endsWith("/threads/thread-history") && init?.method === "PUT") {
          const incoming = JSON.parse(JSON.parse(String(init.body)).threadData);
          threadData = JSON.stringify(
            mergeThreadDataForClientSave(JSON.parse(threadData), incoming),
          );
          return json({ ok: true });
        }
        if (url.endsWith("/threads/thread-history")) {
          return json({
            id: "thread-history",
            createdAt: "2026-09-26T00:00:00.000Z",
            updatedAt: "2026-09-26T00:01:00.000Z",
            threadData,
          });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      fetch: fetcher as typeof fetch,
      adapter: { now: () => "2026-09-26T00:01:00.000Z" },
    });

    await transport.persistThreadSnapshot?.({
      threadId: "thread-history",
      snapshot: {
        id: "thread-history",
        createdAt: "2026-09-26T00:00:00.000Z",
        updatedAt: "2026-09-26T00:01:00.000Z",
        messages: [
          {
            id: "user-approval",
            role: "user",
            parts: [
              {
                type: "file",
                name: "durable-upload.txt",
                fileId: "upload-1",
                url: "data:text/plain;base64,c2VjcmV0",
              },
              {
                type: "file",
                name: "inline-secret.txt",
                url: "data:text/plain;base64,c2VjcmV0",
              },
              {
                type: "file",
                name: "remote.txt",
                url: "https://files.example.test/remote.txt",
              },
            ],
            metadata: {
              hideUserMessage: true,
              privatePrompt: "do not persist this metadata",
              custom: {
                agentNativeRecoveryOfRunId: "run-refused",
                privateNote: "do not persist custom metadata",
              },
            },
          },
          {
            id: "assistant-history",
            role: "assistant",
            parts: [
              { type: "text", text: "Release created." },
              { type: "data", data: { private: "do not persist raw data" } },
            ],
          },
        ],
        toolCalls: [
          {
            id: "tool-history",
            name: "create-release",
            input: { release: "agentkit-acceptance" },
            output: { display: { title: "Release created" } },
            status: "completed",
            messageId: "assistant-history",
          },
          {
            id: "tool-string-history",
            name: "string-result",
            input: {},
            output: '{"value":1}',
            status: "completed",
          },
          {
            id: "tool-approval-history",
            name: "publish-release",
            input: { releaseId: "release-1" },
            output: "Awaiting human approval. This action did NOT execute.",
            status: "completed",
            runId: "run-history",
            messageId: "assistant-history",
            metadata: {
              approvalPause: true,
              approvalAskId: "approval-1",
            },
          },
          {
            id: "tool-large-history",
            name: "large-result",
            output: "x".repeat(65_536),
            status: "completed",
            messageId: "assistant-history",
          },
          {
            id: "tool-large-approval-history",
            name: "large-approval-input",
            input: { payload: "x".repeat(70_000) },
            output: "Awaiting human approval. This action did NOT execute.",
            status: "completed",
            runId: "run-large-approval",
            metadata: { approvalPause: true },
          },
        ],
        widgets: [
          {
            messageId: "assistant-history",
            widget: {
              id: "tool-history:chat-ui",
              kind: "test.action",
              data: {
                toolCallId: "tool-history",
                toolName: "create-release",
                raw: "do not persist widget payloads",
              },
              title: "Release created",
              metadata: { description: "Created one release." },
              actions: [{ id: "raw-action", label: "Discard" }],
            },
          },
          {
            messageId: "assistant-pending",
            widget: {
              id: "pending:chat-ui",
              kind: "test.action",
              data: { toolCallId: "pending", toolName: "create-release" },
            },
          },
        ],
        events: [
          {
            id: "history-1",
            threadId: "thread-history",
            runId: "run-history",
            sequence: 1,
            occurredAt: "2026-09-26T00:00:01.000Z",
            type: "run.started",
          },
          {
            id: "history-2",
            threadId: "thread-history",
            runId: "run-history",
            sequence: 2,
            occurredAt: "2026-09-26T00:00:02.000Z",
            type: "activity.started",
            activity: {
              id: "activity-history",
              kind: "tool",
              label: "Create release",
              status: "running",
            },
          },
          {
            id: "history-3",
            threadId: "thread-history",
            runId: "run-history",
            sequence: 3,
            occurredAt: "2026-09-26T00:00:03.000Z",
            type: "activity.completed",
            activity: {
              id: "activity-history",
              kind: "tool",
              label: "Create release",
              detail: "A long action result",
              status: "completed",
            },
          },
          {
            id: "history-4",
            threadId: "thread-history",
            runId: "run-history",
            sequence: 4,
            occurredAt: "2026-09-26T00:00:04.000Z",
            type: "message.completed",
            message: {
              id: "assistant-history",
              role: "assistant",
              parts: [{ type: "text", text: "Release created." }],
              status: "complete",
            },
          },
          {
            id: "history-5",
            threadId: "thread-history",
            runId: "run-history",
            sequence: 5,
            occurredAt: "2026-09-26T00:00:05.000Z",
            type: "tool.updated",
            toolCall: {
              id: "tool-history",
              name: "create-release",
              output: "Do not persist this duplicate result",
              status: "completed",
            },
          },
          {
            id: "history-6",
            threadId: "thread-history",
            runId: "run-history",
            sequence: 6,
            occurredAt: "2026-09-26T00:00:06.000Z",
            type: "run.completed",
          },
          {
            id: "history-error",
            threadId: "thread-history",
            runId: "run-error",
            sequence: 1,
            occurredAt: "2026-09-26T00:00:07.000Z",
            type: "run.failed",
            error: {
              code: "provider_error",
              message: "Provider failed. ".repeat(200),
              retryable: false,
              correlationId: "provider-trace-1",
              details: { secret: "do not persist error details" },
              metadata: { private: "do not persist error metadata" },
            },
          },
        ],
        runs: [
          {
            id: "run-history",
            threadId: "thread-history",
            status: "completed",
            lastSequence: 6,
            startedAt: "2026-09-26T00:00:01.000Z",
            completedAt: "2026-09-26T00:00:06.000Z",
          },
          {
            id: "run-error",
            threadId: "thread-history",
            status: "failed",
            lastSequence: 1,
            error: {
              code: "provider_error",
              message: "Provider failed. ".repeat(200),
              retryable: false,
              correlationId: "provider-trace-1",
              details: { secret: "do not persist error details" },
              metadata: { private: "do not persist error metadata" },
            },
          },
        ],
        activeRunIds: [],
        suggestions: [
          { id: "release-summary", label: "Summarize this release" },
        ],
        annotations: [
          {
            messageId: "assistant-history",
            annotation: {
              id: "annotation-history",
              kind: "source",
              label: "Release notes",
              url: "https://docs.example.test/release",
              start: 0,
              end: 15,
              metadata: { private: "do not persist annotation metadata" },
            },
          },
          {
            messageId: "missing-message",
            annotation: {
              id: "annotation-orphan",
              kind: "reference",
              label: "Orphan",
            },
          },
        ],
      },
    });

    const restored = await transport.getThreadSnapshot?.({
      threadId: "thread-history",
    });
    const saved = JSON.parse(threadData);

    expect(saved.messages.map((entry: any) => entry.message)).toEqual(
      repository.messages,
    );
    expect(saved.retained).toBe(true);
    expect(saved.queuedMessages).toEqual(repository.queuedMessages);
    expect(saved.agentKit.messages).toEqual([
      {
        id: "assistant-stale",
        role: "assistant",
        parts: [{ type: "text", text: "Old response." }],
      },
      {
        id: "user-approval",
        role: "user",
        parts: [
          {
            type: "file",
            name: "durable-upload.txt",
            fileId: "upload-1",
          },
          {
            type: "file",
            name: "inline-secret.txt",
            omitted: "inline-bytes",
          },
          {
            type: "file",
            name: "remote.txt",
            url: "https://files.example.test/remote.txt",
          },
        ],
        metadata: {
          hideUserMessage: true,
          custom: { agentNativeRecoveryOfRunId: "run-refused" },
        },
      },
      {
        id: "assistant-history",
        role: "assistant",
        parts: [{ type: "text", text: "Release created." }],
      },
    ]);
    expect(JSON.stringify(saved.agentKit.messages)).not.toContain(
      "do not persist custom metadata",
    );
    expect(JSON.stringify(saved.agentKit.messages)).not.toContain(
      "do not persist raw data",
    );
    expect(JSON.stringify(saved.agentKit.messages)).not.toContain("c2VjcmV0");
    expect(threadData).not.toContain("base64,");
    expect(threadData).not.toContain("data:text");
    expect(JSON.stringify(saved.agentKit.messages)).not.toContain(
      "do not persist this metadata",
    );
    expect(saved.agentKit.annotations).toEqual([
      {
        messageId: "assistant-history",
        annotation: {
          id: "annotation-history",
          kind: "source",
          label: "Release notes",
          url: "https://docs.example.test/release",
          start: 0,
          end: 15,
        },
      },
    ]);
    expect(saved.agentKit.widgets).toEqual([
      {
        messageId: "assistant-history",
        widget: {
          id: "tool-history:chat-ui",
          kind: "test.action",
          data: { toolCallId: "tool-history", toolName: "create-release" },
          title: "Release created",
          metadata: { description: "Created one release." },
        },
      },
    ]);
    expect(JSON.stringify(saved.agentKit.widgets)).not.toContain(
      "do not persist widget payloads",
    );
    expect(saved.agentKit.toolCalls).toEqual([
      {
        id: "tool-history",
        name: "create-release",
        status: "completed",
        input: { release: "agentkit-acceptance" },
        output: { display: { title: "Release created" } },
        messageId: "assistant-history",
      },
      {
        id: "tool-string-history",
        name: "string-result",
        status: "completed",
        input: {},
        output: '{"value":1}',
      },
      {
        id: "tool-approval-history",
        name: "publish-release",
        status: "completed",
        input: { releaseId: "release-1" },
        output: "Awaiting human approval. This action did NOT execute.",
        runId: "run-history",
        messageId: "assistant-history",
        metadata: { approvalPause: true, approvalAskId: "approval-1" },
      },
      {
        id: "tool-large-history",
        name: "large-result",
        status: "completed",
        messageId: "assistant-history",
        metadata: {
          agentKitSnapshot: {
            toolCallResult: "omitted",
            reason: "size_limit",
          },
        },
      },
      {
        id: "tool-large-approval-history",
        name: "large-approval-input",
        status: "completed",
        runId: "run-large-approval",
        metadata: {
          approvalPause: true,
          agentKitSnapshot: {
            toolCallResult: "omitted",
            reason: "size_limit",
            inputFingerprint: expect.stringMatching(/^fnv1a64:[0-9a-f]{16}$/),
          },
        },
      },
    ]);
    expect(
      saved.agentKit.events.map((event: AgentEvent) => event.type),
    ).toEqual([
      "run.started",
      "activity.started",
      "activity.completed",
      "message.completed",
      "x-agent-native.persisted-event-omission",
      "run.completed",
      "run.failed",
    ]);
    expect(saved.agentKit.events[2].activity.detail).toBeUndefined();
    expect(saved.agentKit.events.at(-1).error).toMatchObject({
      code: "provider_error",
      retryable: false,
      correlationId: "provider-trace-1",
    });
    expect(saved.agentKit.events.at(-1).error.message).toHaveLength(2_048);
    expect(Object.keys(saved.agentKit.events.at(-1).error).sort()).toEqual([
      "code",
      "correlationId",
      "message",
      "retryable",
    ]);
    expect(
      saved.agentKit.runs.find((run: { id: string }) => run.id === "run-error")
        ?.error,
    ).toEqual(saved.agentKit.events.at(-1).error);
    expect(JSON.stringify(saved.agentKit)).not.toContain(
      "do not persist error details",
    );
    expect(JSON.stringify(saved.agentKit)).not.toContain(
      "do not persist error metadata",
    );
    expect(restored?.events?.map((event) => event.type)).toEqual([
      "run.started",
      "activity.started",
      "activity.completed",
      "message.completed",
      "x-agent-native.persisted-event-omission",
      "run.completed",
      "run.failed",
    ]);
    expect(restored?.runs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "run-history", status: "completed" }),
        expect.objectContaining({
          id: "run-error",
          status: "failed",
          error: saved.agentKit.events.at(-1).error,
        }),
      ]),
    );
    expect(restored?.messages).toEqual([
      {
        id: "assistant-stale",
        role: "assistant",
        parts: [{ type: "text", text: "Old response." }],
      },
      {
        id: "user-approval",
        role: "user",
        parts: [
          {
            type: "file",
            name: "durable-upload.txt",
            fileId: "upload-1",
          },
          {
            type: "file",
            name: "inline-secret.txt",
            omitted: "inline-bytes",
          },
          {
            type: "file",
            name: "remote.txt",
            url: "https://files.example.test/remote.txt",
          },
        ],
        metadata: {
          hideUserMessage: true,
          custom: { agentNativeRecoveryOfRunId: "run-refused" },
        },
      },
      {
        id: "assistant-history",
        role: "assistant",
        parts: [{ type: "text", text: "Release created." }],
      },
    ]);
    expect(restored?.annotations).toEqual(saved.agentKit.annotations);
    expect(restored?.widgets).toEqual([
      {
        messageId: "assistant-history",
        widget: {
          id: "tool-history:chat-ui",
          kind: "test.action",
          data: { toolCallId: "tool-history", toolName: "create-release" },
          title: "Release created",
          metadata: { description: "Created one release." },
        },
      },
    ]);
    expect(restored?.toolCalls).toEqual([
      {
        id: "tool-history",
        name: "create-release",
        status: "completed",
        input: { release: "agentkit-acceptance" },
        output: { display: { title: "Release created" } },
        messageId: "assistant-history",
      },
      {
        id: "tool-string-history",
        name: "string-result",
        status: "completed",
        input: {},
        output: '{"value":1}',
      },
      {
        id: "tool-approval-history",
        name: "publish-release",
        status: "completed",
        input: { releaseId: "release-1" },
        output: "Awaiting human approval. This action did NOT execute.",
        runId: "run-history",
        messageId: "assistant-history",
        metadata: { approvalPause: true, approvalAskId: "approval-1" },
      },
      {
        id: "tool-large-history",
        name: "large-result",
        status: "completed",
        messageId: "assistant-history",
        metadata: {
          agentKitSnapshot: {
            toolCallResult: "omitted",
            reason: "size_limit",
          },
        },
      },
      {
        id: "tool-large-approval-history",
        name: "large-approval-input",
        status: "completed",
        runId: "run-large-approval",
        metadata: {
          approvalPause: true,
          agentKitSnapshot: {
            toolCallResult: "omitted",
            reason: "size_limit",
            inputFingerprint: expect.stringMatching(/^fnv1a64:[0-9a-f]{16}$/),
          },
        },
      },
    ]);
    expect(restored?.suggestions).toEqual([]);
    expect(saved.agentKit.suggestions).toEqual([]);
  });

  it("compacts high-volume omissions and marks a retained history prefix", async () => {
    const threadId = "thread-compact-events";
    let threadData = JSON.stringify({ messages: [], agentKit: {} });
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith(`/runs/active?threadId=${threadId}`)) {
          return json({ active: false });
        }
        if (url.endsWith(`/threads/${threadId}`) && init?.method === "PUT") {
          const incoming = JSON.parse(JSON.parse(String(init.body)).threadData);
          threadData = JSON.stringify(
            mergeThreadDataForClientSave(JSON.parse(threadData), incoming),
          );
          return json({ ok: true });
        }
        if (url.endsWith(`/threads/${threadId}`)) {
          return json({
            id: threadId,
            createdAt: "2026-09-26T00:00:00.000Z",
            updatedAt: "2026-09-26T00:01:00.000Z",
            threadData,
          });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      fetch: fetcher as typeof fetch,
    });
    const firstRetainedSequence = 5_000;
    const lastSequence = firstRetainedSequence + 1_001;
    const events: AgentEvent[] = [
      {
        id: "compact-run-start",
        threadId,
        runId: "run-compact",
        sequence: firstRetainedSequence,
        occurredAt: "2026-09-26T00:00:01.000Z",
        type: "run.started",
      },
      ...Array.from({ length: 1_000 }, (_, index) => ({
        id: `compact-delta-${index + 1}`,
        threadId,
        runId: "run-compact",
        sequence: firstRetainedSequence + index + 1,
        occurredAt: "2026-09-26T00:00:02.000Z",
        type: "message.delta" as const,
        messageId: "assistant-stream",
        text: "chunk",
      })),
      {
        id: "compact-run-completed",
        threadId,
        runId: "run-compact",
        sequence: lastSequence,
        occurredAt: "2026-09-26T00:00:03.000Z",
        type: "run.completed",
      },
    ];

    await transport.persistThreadSnapshot?.({
      threadId,
      snapshot: {
        id: threadId,
        createdAt: "2026-09-26T00:00:00.000Z",
        updatedAt: "2026-09-26T00:01:00.000Z",
        messages: [],
        toolCalls: [],
        widgets: [],
        events,
        runs: [
          {
            id: "run-compact",
            threadId,
            status: "completed",
            lastSequence,
          },
        ],
      },
    });

    const saved = JSON.parse(threadData);
    const omissionRanges = saved.agentKit.events.filter(
      (event: AgentEvent) =>
        event.type === "x-agent-native.persisted-event-omission-range",
    );
    expect(omissionRanges).toHaveLength(24);
    expect(
      omissionRanges
        .slice(0, 20)
        .map((event: any) => [event.sequence, event.payload.lastSequence]),
    ).toEqual(
      Array.from({ length: 20 }, (_, index) => [
        index * 256 + 1,
        Math.min((index + 1) * 256, firstRetainedSequence - 1),
      ]),
    );
    expect(
      omissionRanges
        .slice(20)
        .map((event: any) => [event.sequence, event.payload.lastSequence]),
    ).toEqual([
      [5_001, 5_256],
      [5_257, 5_512],
      [5_513, 5_768],
      [5_769, 6_000],
    ]);
    expect(saved.agentKit.events).toHaveLength(26);
    expect(saved.agentKit._eventRunWatermarks).toEqual({
      "run-compact": lastSequence,
    });

    const restored = await transport.getThreadSnapshot?.({ threadId });
    expect(restored?.events).toEqual(saved.agentKit.events);
    if (!restored) throw new Error("Expected the persisted snapshot to reload");

    await transport.persistThreadSnapshot?.({
      threadId,
      snapshot: restored,
    });

    expect(JSON.parse(threadData).agentKit.events).toEqual(
      saved.agentKit.events,
    );
  });

  it("rejects non-JSON tool results instead of hiding snapshot data loss", async () => {
    const fetcher = vi.fn(async () =>
      json({
        id: "thread-non-json",
        createdAt: "2026-09-26T00:00:00.000Z",
        updatedAt: "2026-09-26T00:01:00.000Z",
        threadData: JSON.stringify({}),
      }),
    );
    const transport = createAgentNativeAgentKitTransport({
      fetch: fetcher as typeof fetch,
    });
    const output: { self?: unknown } = {};
    output.self = output;

    await expect(
      transport.persistThreadSnapshot?.({
        threadId: "thread-non-json",
        snapshot: {
          id: "thread-non-json",
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:01:00.000Z",
          messages: [],
          toolCalls: [
            {
              id: "tool-circular",
              name: "circular-result",
              output,
              status: "completed",
            },
          ],
        },
      }),
    ).rejects.toThrow(/circular|cyclic/i);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("shows a turn the server refused before its run started as a failed run, not an unanswered prompt", async () => {
    const threadData = foldUnstartedTurnFailure(
      upsertUserMessage(
        {},
        buildUserMessage({
          text: "Create a pitch deck",
          runId: "turn-1",
          turnId: "turn-1",
          refusedRetry: {
            references: [{ id: "reference-1", type: "document" }],
            model: "model-original",
            effort: "high",
            requestMode: "plan",
          },
        }),
      ),
      {
        runId: "turn-1",
        threadId: "thread-refused",
        turnId: "turn-1",
        code: "missing_credentials",
        message: "No LLM provider is connected.",
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "complete" })
          : json({
              id: "thread-refused",
              threadData: JSON.stringify(threadData),
            }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-refused",
    });

    expect(snapshot?.messages).toMatchObject([
      {
        role: "user",
        parts: [{ type: "text", text: "Create a pitch deck" }],
        // What a retry after reload resends, and which prompt was refused.
        metadata: {
          references: [{ id: "reference-1", type: "document" }],
          model: "model-original",
          effort: "high",
          requestMode: "plan",
          custom: {
            submittedRunId: "turn-1",
            agentNativeRunNotStarted: true,
          },
        },
      },
    ]);
    expect(snapshot?.runs).toMatchObject([
      {
        id: "turn-1",
        threadId: "thread-refused",
        status: "failed",
        error: {
          code: "missing_credentials",
          message: "No LLM provider is connected.",
        },
      },
    ]);
    await transport.dispose();
  });

  it("reports a turn refused at its start under the id the server recorded", async () => {
    const sentTurnIds: string[] = [];
    let respond: () => Response | Promise<Response> = () =>
      json(
        {
          error: "Use Builder.io or a provider API key before chatting.",
          code: "AGENT_CHAT_AI_SETUP_REQUIRED",
          state: "missing",
        },
        403,
      );
    const fetcher = vi.fn(async (_input: unknown, init?: RequestInit) => {
      sentTurnIds.push(JSON.parse(String(init?.body)).turnId);
      return respond();
    });
    const reports: RunOutcomeReport[] = [];
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
      adapter: { onRunOutcome: (report) => reports.push(report) },
    });
    const start = () =>
      transport.startRun({
        threadId: "thread-1",
        messages: [
          {
            id: "user-1",
            role: "user",
            parts: [{ type: "text", text: "Hello" }],
          },
        ],
      });

    await expect(start()).rejects.toMatchObject({
      code: "AGENT_CHAT_AI_SETUP_REQUIRED",
      state: "missing",
      status: 403,
    });
    expect(reports).toEqual([
      expect.objectContaining({
        runId: sentTurnIds[0],
        threadId: "thread-1",
        outcome: "failed",
        code: "AGENT_CHAT_AI_SETUP_REQUIRED",
        terminalSource: "local",
      }),
    ]);
    expect(agentTroubleCauseForCode(reports[0]!.code)).toBe(
      "no_model_connected",
    );

    respond = () => {
      throw new DOMException("signal is aborted without reason", "AbortError");
    };
    await expect(start()).rejects.toMatchObject({ name: "AbortError" });
    respond = () => json({ code: "run_slot_busy" }, 409);
    await expect(start()).rejects.toMatchObject({ status: 409 });
    expect(reports).toHaveLength(1);
    await transport.dispose();
  });

  it.each([
    ["a non-setup error code", { code: "forbidden", state: "missing" }],
    [
      "a top-level setup state when the data envelope disagrees",
      {
        code: "AGENT_CHAT_AI_SETUP_REQUIRED",
        state: "missing",
        data: { state: "configured" },
      },
    ],
  ])(
    "does not infer a missing setup refusal from %s",
    async (_shape, payload) => {
      const fetcher = vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes("agent-engine/status")
          ? json({ chatEligible: true })
          : json(payload, 403),
      );
      const transport = createAgentNativeAgentKitTransport({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher as typeof fetch,
      });

      let error: unknown;
      try {
        await transport.startRun({
          threadId: "thread-1",
          messages: [
            {
              id: "user-1",
              role: "user",
              parts: [{ type: "text", text: "Hello" }],
            },
          ],
        });
      } catch (caught) {
        error = caught;
      }

      expect(error).toMatchObject({
        code:
          _shape === "a non-setup error code"
            ? "forbidden"
            : "AGENT_CHAT_AI_SETUP_REQUIRED",
        status: 403,
      });
      expect(error).not.toHaveProperty("state");
      expect(
        fetcher.mock.calls.some(
          ([input]) => !String(input).includes("agent-engine/status"),
        ),
      ).toBe(true);
      await transport.dispose();
    },
  );

  it("preserves a nested setup refusal state", async () => {
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes("agent-engine/status")
          ? json({ chatEligible: true })
          : json(
              {
                error: {
                  code: "AGENT_CHAT_AI_SETUP_REQUIRED",
                  state: "missing",
                },
              },
              403,
            ),
      ) as typeof fetch,
    });

    await expect(
      transport.startRun({
        threadId: "thread-1",
        messages: [
          {
            id: "user-1",
            role: "user",
            parts: [{ type: "text", text: "Hello" }],
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: "AGENT_CHAT_AI_SETUP_REQUIRED",
      state: "missing",
      status: 403,
    });
    await transport.dispose();
  });

  it.each([
    ["top-level", { submittedRunId: "run-submitted", retryable: true }],
    [
      "data envelope",
      {
        data: {
          code: "run_slot_busy",
          submittedRunId: "run-submitted",
          retryable: true,
        },
      },
    ],
    [
      "nested error",
      {
        error: {
          code: "run_slot_busy",
          submittedRunId: "run-submitted",
          retryable: true,
        },
      },
    ],
  ])(
    "preserves a submitted-run receipt from the %s busy payload",
    async (_shape, payload) => {
      const transport = createAgentNativeAgentKitTransport({
        apiUrl: "/_agent-native/agent-chat",
        fetch: vi.fn(async () => json(payload, 409)) as typeof fetch,
      });

      await expect(
        transport.startRun({
          threadId: "thread-1",
          messages: [
            {
              id: "user-1",
              role: "user",
              parts: [{ type: "text", text: "Reconnect to the accepted turn" }],
            },
          ],
        }),
      ).rejects.toMatchObject({
        code: "run_slot_busy",
        submittedRunId: "run-submitted",
        status: 409,
        retryable: true,
      });
      await transport.dispose();
    },
  );

  describe("a prompt the server refused before its run started", () => {
    const reference = {
      type: "file",
      path: "docs/brief.md",
      name: "brief.md",
      source: "workspace",
    };
    const retryContext = {
      references: [reference],
      model: "model-original",
      engine: "engine-original",
      effort: "high",
      requestMode: "plan",
    } as const;

    function serverRefusal() {
      return foldUnstartedTurnFailure(
        upsertUserMessage(
          {},
          buildUserMessage({
            text: "Create a pitch deck",
            runId: "turn-1",
            turnId: "turn-1",
            agentKitMessageId: "client-user-1",
            refusedRetry: retryContext,
          }),
        ),
        {
          runId: "turn-1",
          threadId: "thread-refused",
          turnId: "turn-1",
          code: "missing_credentials",
          message: "No LLM provider is connected.",
        },
      );
    }

    // A server that applies the same merge a client thread PUT goes through.
    function threadServer(initial: unknown, threadId = "thread-refused") {
      let repo = initial;
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(
          async (input: string | URL | Request, init?: RequestInit) => {
            const url = String(input);
            if (url.includes("/runs/active")) return json({ active: false });
            if (init?.method === "PUT") {
              repo = mergeThreadDataForClientSave(
                repo,
                JSON.parse(JSON.parse(String(init.body)).threadData),
              );
              return json({ ok: true });
            }
            return json({
              id: threadId,
              createdAt: "2026-10-01T00:00:00.000Z",
              updatedAt: "2026-10-01T00:00:01.000Z",
              threadData: JSON.stringify(repo),
            });
          },
        ) as typeof fetch,
        adapter: { now: () => "2026-10-01T00:00:02.000Z" },
      });
      return transport;
    }

    const refusedPrompt = (
      snapshot: Awaited<
        ReturnType<
          NonNullable<
            ReturnType<
              typeof createAgentNativeAgentKitTransport
            >["getThreadSnapshot"]
          >
        >
      >,
    ) => snapshot?.messages.find((message) => message.role === "user");

    const expectedMetadata = {
      ...retryContext,
      custom: {
        agentNativeRunNotStarted: true,
        submittedRunId: "turn-1",
        submittedTurnId: "turn-1",
      },
    };

    it("restores the selected model and request mode needed by Continue", async () => {
      const threadId = "thread-continue-selection";
      const transport = threadServer({}, threadId);
      const selected = {
        id: "user-selected-model",
        role: "user" as const,
        parts: [{ type: "text" as const, text: "Continue the design" }],
        metadata: {
          model: "provider/model-v2",
          engine: "openai",
          effort: "high",
          requestMode: "plan",
          opaqueValue: "drop this unrelated metadata",
          custom: {
            agentNativeRecoveryOfRunId: "run-needing-continue",
            opaqueValue: "drop this custom metadata",
          },
        },
      };
      const dataUrlSelection = {
        id: "user-invalid-selection",
        role: "user" as const,
        parts: [{ type: "text" as const, text: "Invalid selection" }],
        metadata: {
          model: "data:image/png;base64,not-model-metadata",
          engine: "x".repeat(257),
          effort: "invalid",
          requestMode: "continue",
        },
      };

      await transport.persistThreadSnapshot?.({
        threadId,
        snapshot: {
          id: threadId,
          createdAt: "2026-10-01T00:00:00.000Z",
          updatedAt: "2026-10-01T00:00:01.000Z",
          messages: [selected, dataUrlSelection],
        },
      });
      const reloaded = await transport.getThreadSnapshot?.({ threadId });

      expect(reloaded?.messages.map((message) => message.id)).toEqual([
        "user-selected-model",
        "user-invalid-selection",
      ]);
      expect(reloaded?.messages[0]?.metadata).toEqual({
        model: "provider/model-v2",
        engine: "openai",
        effort: "high",
        requestMode: "plan",
        custom: { agentNativeRecoveryOfRunId: "run-needing-continue" },
      });
      expect(reloaded?.messages[1]?.metadata).toBeUndefined();
      await transport.dispose();
    });

    it("retains only the lease-loss start message across terminal history compaction", async () => {
      const threadId = "thread-lease-successor";
      const transport = threadServer({}, threadId);
      const at = "2026-10-01T00:00:00.000Z";
      const source = "x-agent-native.startMessageId";
      const events: AgentEvent[] = [
        "source",
        "data:image/png;base64,unsafe",
        "other",
      ].map((id, index) => ({
        id: "event-" + index,
        threadId,
        runId: "run-" + index,
        sequence: 1,
        occurredAt: at,
        type: "run.failed",
        error: {
          code: index === 2 ? "run_failed" : "aborted_execution_lease_lost",
          message: "Run interrupted.",
          retryable: false,
        },
        metadata: { [source]: id, extra: "private-pixels" },
      }));
      try {
        await transport.persistThreadSnapshot?.({
          threadId,
          snapshot: {
            id: threadId,
            createdAt: at,
            updatedAt: at,
            messages: [],
            events,
          },
        });
        const reloaded = await transport.getThreadSnapshot?.({ threadId });
        expect(reloaded?.events?.map((event) => event.metadata)).toEqual([
          { [source]: "source" },
          undefined,
          undefined,
        ]);
        expect(JSON.stringify(reloaded)).not.toContain("private-pixels");
        expect(JSON.stringify(reloaded)).not.toContain("base64,unsafe");
      } finally {
        await transport.dispose();
      }
    });

    it("retains the submitted run and missing-image marker across reload without inline data", async () => {
      const threadId = "thread-lease-missing";
      const transport = threadServer({}, threadId);
      await transport.persistThreadSnapshot?.({
        threadId,
        snapshot: {
          id: threadId,
          createdAt: "2026-10-01T00:00:00.000Z",
          updatedAt: "2026-10-01T00:00:01.000Z",
          messages: [
            {
              id: "original",
              role: "user",
              parts: [{ type: "text", text: "Describe this image" }],
              metadata: {
                custom: {
                  submittedRunId: "run-original",
                  agentNativeRetryAttachmentsUnavailable: true,
                  ignored: "data:image/png;base64,private-pixels",
                },
              },
            },
            {
              id: "no-reference",
              role: "user",
              parts: [
                { type: "text", text: "Read the file" },
                { type: "file", name: "missing.txt" },
              ],
              metadata: { custom: { submittedRunId: "run-missing" } },
            },
          ],
        },
      });
      const reloaded = await transport.getThreadSnapshot?.({ threadId });
      expect(reloaded?.messages[0]?.metadata).toEqual({
        custom: {
          submittedRunId: "run-original",
          agentNativeRetryAttachmentsUnavailable: true,
        },
      });
      expect(reloaded?.messages[1]?.metadata).toEqual({
        custom: {
          submittedRunId: "run-missing",
          agentNativeRetryAttachmentsUnavailable: true,
        },
      });
      expect(JSON.stringify(reloaded)).not.toContain("private-pixels");
      await transport.dispose();
    });

    it.each(["original", "optimized"])(
      "preserves the durable %s image mapping through reload and explicit Continue",
      async (kind) => {
        const threadId = "thread-lease-durable";
        const at = "2026-10-01T00:00:00.000Z";
        const transport = threadServer({}, threadId);
        const object = new URL(
          "https://cdn.builder.io/o/synthetic-fixture.png",
        );
        object.searchParams.set("alt", "media");
        object.searchParams.set("token", "synthetic-test-only");
        const referenceUrl =
          kind === "original"
            ? object.href
            : "https://files.example.test/original.png";
        const url =
          kind === "optimized"
            ? object.href
            : "https://files.example.test/optimized.png";
        const image = {
          type: "image",
          name: "chart.png",
          contentType: "image/png",
          url,
          referenceUrl,
        };
        const continueRun = vi.fn(async () => ({ runId: "successor" }));
        const client = new AgentKitClient({
          transport: {
            ...transport,
            getThreadSnapshot: async () => {
              const snapshot = await transport.getThreadSnapshot?.({
                threadId,
              });
              if (!snapshot) throw new Error("Expected the saved prompt");
              return {
                ...snapshot,
                activeRunIds: [],
                runs: [
                  {
                    id: "run-original",
                    threadId,
                    status: "failed",
                    startedAt: at,
                    lastSequence: 1,
                    error: {
                      code: "aborted_execution_lease_lost",
                      message: "Interrupted",
                      retryable: false,
                    },
                  },
                ],
              };
            },
            continueRun,
            async *subscribeToRun({ runId }) {
              yield {
                id: "event",
                threadId,
                runId,
                sequence: 1,
                occurredAt: at,
                type: "run.completed",
              };
            },
          },
        });
        try {
          await transport.persistThreadSnapshot?.({
            threadId,
            snapshot: {
              id: threadId,
              createdAt: at,
              updatedAt: at,
              messages: [
                {
                  id: "source",
                  role: "user",
                  parts: [
                    {
                      type: "file",
                      name: image.name,
                      mediaType: image.contentType,
                      url: referenceUrl,
                    },
                  ],
                  metadata: {
                    custom: {
                      submittedRunId: "run-original",
                      agentNativeRetryRequestAttachments: [image],
                    },
                  },
                },
              ],
            },
          });
          await client.loadThread(threadId);
          expect(continueRun).not.toHaveBeenCalled();
          await client.continueRun(threadId, "run-original");
          expect(continueRun).toHaveBeenCalledOnce();
          expect(continueRun).toHaveBeenCalledWith(
            {
              threadId,
              runId: "run-original",
              attachments: [
                {
                  type: "file",
                  name: image.name,
                  url,
                  mediaType: image.contentType,
                },
              ],
            },
            expect.anything(),
          );
        } finally {
          await client.shutdown();
        }
      },
    );

    it("marks a single inline optimized image unavailable after reloading its durable original", async () => {
      const threadId = "thread-lease-optimized";
      const transport = threadServer({}, threadId);
      const referenceUrl = "https://files.example.test/original.png";
      const original = {
        type: "file" as const,
        name: "chart.png",
        url: referenceUrl,
        mediaType: "image/png",
      };
      try {
        await transport.persistThreadSnapshot?.({
          threadId,
          snapshot: {
            id: threadId,
            createdAt: "2026-10-01T00:00:00.000Z",
            updatedAt: "2026-10-01T00:00:01.000Z",
            messages: [
              {
                id: "source",
                role: "user",
                parts: [original],
                metadata: {
                  custom: {
                    submittedRunId: "run-original",
                    agentNativeRetryRequestAttachments: [
                      {
                        type: "image",
                        name: original.name,
                        url: "data:image/png;base64,private-pixels",
                        referenceUrl,
                      },
                    ],
                  },
                },
              },
            ],
          },
        });
        const reloaded = await transport.getThreadSnapshot?.({ threadId });
        expect(reloaded?.messages[0]).toMatchObject({
          metadata: {
            custom: {
              submittedRunId: "run-original",
              agentNativeRetryAttachmentsUnavailable: true,
              agentNativeRetryRequestAttachments: [
                { type: "image", name: original.name, url: referenceUrl },
              ],
            },
          },
        });
        expect(JSON.stringify(reloaded)).not.toContain("private-pixels");
      } finally {
        await transport.dispose();
      }
    });

    it("persists only durable retry image fields needed by Continue after reload", async () => {
      const threadId = "thread-continue-resized-image";
      const transport = threadServer({}, threadId);
      const userMessage = {
        id: "user-resized-image",
        role: "user" as const,
        parts: [{ type: "text" as const, text: "Continue with this image" }],
        metadata: {
          custom: {
            agentNativeRetryRequestAttachments: [
              {
                type: "image",
                name: "reference.png",
                contentType: "image/png",
                url: "https://files.example.test/reference-resized.png",
                referenceUrl:
                  "https://files.example.test/reference-original.png",
                data: "data:image/png;base64,inline-pixels-must-not-persist",
                ignoredField: "drop this field",
              },
              {
                type: "image",
                name: "inline-only.png",
                contentType: "image/png",
                url: "data:image/png;base64,inline-url-must-not-persist",
              },
              {
                type: "image",
                name: "inline-with-durable-reference.png",
                contentType: "image/png",
                url: "data:image/png;base64,inline-url-must-not-persist",
                referenceUrl:
                  "https://files.example.test/reference-fallback.png",
              },
              {
                type: "image",
                name: "signed-url.png",
                contentType: "image/png",
                url: "https://files.example.test/signed.png?token=signed-url-secret",
                referenceUrl:
                  "https://files.example.test/signed-reference.png#private-fragment",
              },
              {
                type: "image",
                name: "short-base64-url.png",
                contentType: "image/png",
                url: "AQID",
              },
              {
                type: "image",
                name: "short-base64-reference.png",
                contentType: "image/png",
                url: "https://files.example.test/reference-with-short-base64.png",
                referenceUrl: "AQIDBA==",
              },
              {
                type: "image",
                name: "credential-url.png",
                contentType: "image/png",
                url: "https://user:password-secret@files.example.test/private.png",
              },
              {
                type: "image",
                name: "insecure-url.png",
                contentType: "image/png",
                url: "http://files.example.test/insecure.png",
              },
              {
                type: "image",
                name: "relative-url.png",
                contentType: "image/png",
                url: "/uploads/reference.png",
              },
            ],
          },
        },
      };

      await transport.persistThreadSnapshot?.({
        threadId,
        snapshot: {
          id: threadId,
          createdAt: "2026-10-01T00:00:00.000Z",
          updatedAt: "2026-10-01T00:00:01.000Z",
          messages: [userMessage],
        },
      });
      const reloaded = await transport.getThreadSnapshot?.({ threadId });
      const serializedReload = JSON.stringify(reloaded);

      expect(reloaded?.messages[0]?.metadata).toEqual({
        custom: {
          agentNativeRetryAttachmentsUnavailable: true,
          agentNativeRetryRequestAttachments: [
            {
              type: "image",
              name: "reference.png",
              contentType: "image/png",
              url: "https://files.example.test/reference-resized.png",
              referenceUrl: "https://files.example.test/reference-original.png",
            },
            {
              type: "image",
              name: "inline-with-durable-reference.png",
              contentType: "image/png",
              url: "https://files.example.test/reference-fallback.png",
            },
            {
              type: "image",
              name: "short-base64-reference.png",
              contentType: "image/png",
              url: "https://files.example.test/reference-with-short-base64.png",
            },
          ],
        },
      });
      expect(serializedReload).toContain(
        "https://files.example.test/reference-resized.png",
      );
      expect(serializedReload).not.toContain("inline-pixels-must-not-persist");
      expect(serializedReload).not.toContain("inline-url-must-not-persist");
      expect(serializedReload).not.toContain("data:image");
      expect(serializedReload).not.toContain("signed-url-secret");
      expect(serializedReload).not.toContain("private-fragment");
      expect(serializedReload).not.toContain("password-secret");
      expect(serializedReload).not.toContain("AQID");
      expect(serializedReload).not.toContain("AQIDBA==");
      expect(serializedReload).not.toContain("insecure.png");
      expect(serializedReload).not.toContain("/uploads/reference.png");
      expect(serializedReload).not.toContain("ignoredField");
      await transport.dispose();
    });

    it("keeps its marker and retry context when the client saves the loaded thread and reloads", async () => {
      const transport = threadServer(serverRefusal());
      const loaded = await transport.getThreadSnapshot?.({
        threadId: "thread-refused",
      });
      expect(refusedPrompt(loaded)?.metadata).toMatchObject(expectedMetadata);

      await transport.persistThreadSnapshot?.({
        threadId: "thread-refused",
        snapshot: loaded!,
      });
      const reloaded = await transport.getThreadSnapshot?.({
        threadId: "thread-refused",
      });

      expect(refusedPrompt(reloaded)?.metadata).toMatchObject(expectedMetadata);
      await transport.dispose();
    });

    it("restores them when the client saves its own copy of the prompt without them", async () => {
      const transport = threadServer(serverRefusal());
      const loaded = await transport.getThreadSnapshot?.({
        threadId: "thread-refused",
      });
      // The client's copy of the same prompt: its own id, and the only
      // metadata a save keeps, as after an in-session refusal.
      const clientCopy = {
        id: "client-user-1",
        role: "user" as const,
        parts: [{ type: "text" as const, text: "Create a pitch deck" }],
        createdAt: refusedPrompt(loaded)?.createdAt,
        status: "error" as const,
      };

      await transport.persistThreadSnapshot?.({
        threadId: "thread-refused",
        snapshot: {
          ...loaded!,
          messages: loaded!.messages.map((message) =>
            message.role === "user" ? clientCopy : message,
          ),
        },
      });
      const reloaded = await transport.getThreadSnapshot?.({
        threadId: "thread-refused",
      });

      const prompt = refusedPrompt(reloaded);
      expect(prompt?.id).toBe("client-user-1");
      expect(prompt?.metadata).toMatchObject(expectedMetadata);
      expect(
        reloaded?.messages.filter((message) => message.role === "user"),
      ).toHaveLength(1);
      await transport.dispose();
    });
  });

  it("restores the complete durable reply when a same-id AgentKit snapshot is shorter", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "complete" })
          : json({
              id: "thread-short-reply",
              threadData: JSON.stringify({
                messages: [
                  {
                    message: {
                      id: "assistant-1",
                      role: "assistant",
                      status: "complete",
                      content: [
                        { type: "text", text: "Full answer with final lines" },
                      ],
                    },
                  },
                ],
                agentKit: {
                  messages: [
                    {
                      id: "assistant-1",
                      role: "assistant",
                      status: "complete",
                      parts: [{ type: "text", text: "Full answer" }],
                    },
                  ],
                },
              }),
            }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-short-reply",
    });

    expect(snapshot?.messages).toMatchObject([
      {
        id: "assistant-1",
        parts: [{ type: "text", text: "Full answer with final lines" }],
      },
    ]);
    await transport.dispose();
  });

  it("keeps restored continuation text in order around snapshot tool parts", async () => {
    const toolPart = {
      type: "data",
      mediaType: "application/x-agent-native-repository-part",
      data: {
        type: "tool-call",
        toolCallId: "tool-1",
        toolName: "lookup",
        args: { query: "release" },
      },
    };
    const nextToolPart = {
      type: "data",
      mediaType: "application/x-agent-native-repository-part",
      data: {
        type: "tool-call",
        toolCallId: "tool-2",
        toolName: "search",
        args: { query: "launch" },
      },
    };
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "complete" })
          : json({
              id: "thread-tool-interleaved-continuation",
              threadData: JSON.stringify({
                messages: [
                  {
                    message: {
                      id: "server-assistant-1",
                      role: "assistant",
                      status: "complete",
                      metadata: { runId: "run-tool-before-continuation" },
                      content: [
                        { type: "text", text: "Before" },
                        {
                          type: "tool-call",
                          toolCallId: "tool-1",
                          toolName: "lookup",
                          args: { query: "release" },
                        },
                        { type: "text", text: " mid" },
                        {
                          type: "tool-call",
                          toolCallId: "tool-2",
                          toolName: "search",
                          args: { query: "launch" },
                        },
                        { type: "text", text: " after" },
                      ],
                    },
                  },
                ],
                agentKit: {
                  messages: [
                    {
                      id: "assistant-1",
                      role: "assistant",
                      status: "complete",
                      parts: [
                        { type: "text", text: "Before" },
                        toolPart,
                        nextToolPart,
                      ],
                      metadata: { runId: "run-tool-before-continuation" },
                    },
                  ],
                },
              }),
            }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-tool-interleaved-continuation",
    });

    expect(snapshot?.messages).toMatchObject([
      {
        id: "assistant-1",
        parts: [
          { type: "text", text: "Before" },
          toolPart,
          { type: "text", text: " mid" },
          nextToolPart,
          { type: "text", text: " after" },
        ],
      },
    ]);
    await transport.dispose();
  });

  it("restores the durable reply by run ID when message IDs differ and events are absent", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "complete" })
          : json({
              id: "thread-different-ids",
              threadData: JSON.stringify({
                messages: [
                  {
                    message: {
                      id: "server-run-1",
                      role: "assistant",
                      status: "complete",
                      content: [
                        { type: "text", text: "Full answer with final lines" },
                      ],
                      metadata: { runId: "run-1" },
                    },
                  },
                ],
                agentKit: {
                  messages: [
                    {
                      id: "message-1",
                      role: "assistant",
                      status: "complete",
                      parts: [{ type: "text", text: "Full answer" }],
                      metadata: { runId: "run-1" },
                    },
                  ],
                },
              }),
            }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-different-ids",
    });

    expect(snapshot?.messages).toMatchObject([
      {
        id: "message-1",
        parts: [{ type: "text", text: "Full answer with final lines" }],
      },
    ]);
    await transport.dispose();
  });

  it("reconciles a reloaded assistant message through its run snapshot", async () => {
    const threadId = "thread-run-snapshot-reconcile";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "completed", runId: "run-1" })
          : json({
              id: threadId,
              threadData: JSON.stringify({
                messages: [
                  {
                    message: {
                      id: "server-assistant-1",
                      role: "assistant",
                      status: "complete",
                      content: [
                        { type: "text", text: "Full answer with final lines" },
                      ],
                      metadata: { runId: "run-1" },
                    },
                  },
                ],
                agentKit: {
                  messages: [
                    {
                      id: "assistant-1",
                      role: "assistant",
                      status: "streaming",
                      parts: [{ type: "text", text: "Full answer" }],
                    },
                  ],
                  events: [],
                  runs: [
                    {
                      id: "run-1",
                      threadId,
                      status: "running",
                      activeMessageId: "assistant-1",
                      lastSequence: 4,
                    },
                  ],
                },
              }),
            }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages).toMatchObject([
      {
        id: "assistant-1",
        status: "complete",
        parts: [{ type: "text", text: "Full answer with final lines" }],
      },
    ]);
    await transport.dispose();
  });

  it("uses the completed durable answer after mid-run and finished-thread reloads", async () => {
    const threadId = "thread-two-reload-answer";
    const runId = "run-two-reload-answer";
    const nonce = "two-reload-7A4C";
    const finalAnswer = `${nonce}-L1: one\n${nonce}-L40: forty`;
    const staleAnswer = `${nonce}-L1: an earlier version\n${nonce}-L40: an earlier ending`;
    let threadReads = 0;
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes(`/runs/active?threadId=${threadId}`)) {
          return json(
            threadReads === 1
              ? { active: true, status: "running", runId }
              : { active: false, status: "completed", runId },
          );
        }
        if (url.includes("/runs/latest?")) {
          return json({
            runId,
            turnId: "turn-1",
            status: threadReads === 1 ? "running" : "completed",
          });
        }
        if (url.endsWith(`/threads/${threadId}`)) {
          threadReads += 1;
          const completed = threadReads > 1;
          return json({
            id: threadId,
            threadData: JSON.stringify({
              messages: [
                {
                  message: {
                    id: "server-user",
                    role: "user",
                    content: [
                      { type: "text", text: `Write forty lines ${nonce}` },
                    ],
                    metadata: {
                      custom: {
                        agentKitMessageId: "snapshot-user",
                        submittedRunId: runId,
                        submittedTurnId: "turn-1",
                      },
                    },
                  },
                },
                ...(completed
                  ? [
                      {
                        message: {
                          id: "server-assistant",
                          role: "assistant",
                          status: { type: "complete" },
                          content: [{ type: "text", text: finalAnswer }],
                          metadata: { runId, custom: { turnId: "turn-1" } },
                        },
                      },
                    ]
                  : []),
              ],
              agentKit: {
                messages: [
                  {
                    id: "snapshot-user",
                    role: "user",
                    parts: [
                      { type: "text", text: `Write forty lines ${nonce}` },
                    ],
                  },
                  ...(completed
                    ? [
                        {
                          id: "snapshot-assistant",
                          role: "assistant",
                          status: "complete",
                          parts: [{ type: "text", text: staleAnswer }],
                          metadata: { runId },
                        },
                      ]
                    : [
                        {
                          id: "snapshot-assistant",
                          role: "assistant",
                          status: "streaming",
                          parts: [{ type: "text", text: `${nonce}-L1: one` }],
                          metadata: { runId },
                        },
                      ]),
                ],
                events: completed
                  ? ["message.created", "message.completed"].map(
                      (type, index) => ({
                        id: `${runId}:${index + 1}`,
                        type,
                        sequence: index + 1,
                        threadId,
                        runId,
                        occurredAt: "2026-10-12T00:00:00.000Z",
                        message: {
                          id: "snapshot-assistant",
                          role: "assistant",
                          status: "complete",
                          parts: [{ type: "text", text: staleAnswer }],
                        },
                      }),
                    )
                  : [],
                runs: [
                  {
                    id: runId,
                    threadId,
                    status: completed ? "completed" : "running",
                    ...(completed
                      ? {}
                      : { activeMessageId: "snapshot-assistant" }),
                    lastSequence: completed ? 2 : 0,
                  },
                ],
              },
            }),
          });
        }
        return json({ error: "Not found" }, 404);
      }) as typeof fetch,
    });

    const duringRun = await transport.getThreadSnapshot?.({ threadId });
    expect(duringRun?.activeRunIds).toContain(runId);
    expect(
      duringRun?.messages.filter((message) => message.role === "assistant"),
    ).toHaveLength(0);

    const afterCompletion = await transport.getThreadSnapshot?.({ threadId });
    expect(
      afterCompletion?.messages.filter(
        (message) => message.role === "assistant",
      ),
    ).toEqual([
      expect.objectContaining({
        id: "snapshot-assistant",
        parts: [{ type: "text", text: finalAnswer }],
      }),
    ]);
    await transport.dispose();
  });

  const approvedReply = "Created the shared skill at `skills/pop-songwriting`.";
  const approvalWaiting = "Waiting for your approval to run resources.";
  const pausedReasoning = "Reading the workspace instructions.";
  const continuationReasoning = "Writing the approved skill.";
  it.each([
    [
      "the waiting line and the reply",
      [
        { type: "reasoning", text: pausedReasoning },
        { type: "text", text: approvalWaiting },
        { type: "text", text: approvedReply },
      ],
      false,
      [pausedReasoning],
    ],
    [
      "only the reply",
      [
        { type: "reasoning", text: continuationReasoning },
        { type: "text", text: approvedReply },
      ],
      false,
      [pausedReasoning, continuationReasoning],
    ],
    [
      "only the reply, opened by the paused run",
      [
        { type: "reasoning", text: continuationReasoning },
        { type: "text", text: approvedReply },
      ],
      true,
      [pausedReasoning, continuationReasoning],
    ],
  ])(
    "keeps an approval continuation's reply after a reload when the snapshot holds %s",
    async (_shape, snapshotParts, pausedRunOpenedReply, reasoning) => {
      const threadId = "thread-approval-reload";
      const pausedRunId = "run-approval-paused";
      const continuationRunId = "run-approval-continuation";
      const submittedContinuationRunId = "run-approval-submitted";
      const turnId = "turn-approval-reload";
      const assistantId = `message-turn-${turnId}`;
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) => {
          const url = String(input);
          if (url.includes(`/runs/active?threadId=${threadId}`)) {
            return json({
              active: false,
              status: "completed",
              runId: submittedContinuationRunId,
            });
          }
          if (url.includes("/runs/latest?")) {
            return json({
              runId: submittedContinuationRunId,
              turnId,
              status: "completed",
            });
          }
          if (url.endsWith(`/threads/${threadId}`)) {
            return json({
              id: threadId,
              threadData: JSON.stringify({
                messages: [
                  {
                    message: {
                      id: `server-user-${pausedRunId}`,
                      role: "user",
                      content: [
                        {
                          type: "text",
                          text: "Can you make me a shared skill to write a pop song?",
                        },
                      ],
                      metadata: {
                        custom: {
                          submittedRunId: pausedRunId,
                          submittedTurnId: turnId,
                          agentKitMessageId: "message-user",
                        },
                      },
                    },
                    parentId: null,
                  },
                  {
                    message: {
                      id: `server-${pausedRunId}`,
                      role: "assistant",
                      status: { type: "complete", reason: "stop" },
                      content: [
                        { type: "reasoning", text: pausedReasoning },
                        {
                          type: "tool-call",
                          toolCallId: "call-read",
                          toolName: "resources",
                          args: { action: "read", path: "AGENTS.md" },
                          result: "# Agent Instructions",
                        },
                        {
                          type: "tool-call",
                          toolCallId: "call-write",
                          toolName: "resources",
                          args: {
                            action: "write",
                            path: "skills/pop-songwriting/SKILL.md",
                          },
                        },
                        { type: "text", text: approvalWaiting },
                      ],
                      metadata: {
                        runId: pausedRunId,
                        custom: { turnId, foldedRunIds: [pausedRunId] },
                      },
                    },
                    parentId: `server-user-${pausedRunId}`,
                  },
                ],
                agentKit: {
                  messages: [
                    {
                      id: "message-user",
                      role: "user",
                      status: "complete",
                      parts: [
                        {
                          type: "text",
                          text: "Can you make me a shared skill to write a pop song?",
                        },
                      ],
                    },
                    {
                      id: assistantId,
                      role: "assistant",
                      status: "complete",
                      parts: snapshotParts,
                    },
                  ],
                  events: [
                    ...(pausedRunOpenedReply
                      ? [
                          {
                            id: `${pausedRunId}:1`,
                            type: "message.created",
                            sequence: 1,
                            threadId,
                            runId: pausedRunId,
                            occurredAt: "2026-12-04T01:46:27.285Z",
                            message: {
                              id: assistantId,
                              role: "assistant",
                              parts: [],
                            },
                          },
                        ]
                      : []),
                    {
                      id: `${continuationRunId}:1`,
                      type: "message.completed",
                      sequence: 1,
                      threadId,
                      runId: continuationRunId,
                      occurredAt: "2026-12-04T01:46:52.308Z",
                      message: {
                        id: assistantId,
                        role: "assistant",
                        parts: [{ type: "text", text: approvedReply }],
                      },
                    },
                  ],
                  runs: [
                    {
                      id: pausedRunId,
                      threadId,
                      status: "completed",
                      activeMessageId: assistantId,
                      lastSequence: 1538,
                    },
                    {
                      id: continuationRunId,
                      threadId,
                      status: "completed",
                      activeMessageId: assistantId,
                      lastSequence: 1,
                    },
                    {
                      id: submittedContinuationRunId,
                      threadId,
                      status: "completed",
                      lastSequence: 0,
                    },
                  ],
                  toolCalls: [
                    {
                      id: "call-read",
                      name: "resources",
                      input: { action: "read", path: "AGENTS.md" },
                      status: "completed",
                      output: "# Agent Instructions",
                      messageId: assistantId,
                      runId: pausedRunId,
                    },
                    {
                      id: "call-write",
                      name: "resources",
                      input: {
                        action: "write",
                        path: "skills/pop-songwriting/SKILL.md",
                      },
                      status: "completed",
                      output: "Wrote skills/pop-songwriting/SKILL.md",
                      messageId: assistantId,
                      runId: continuationRunId,
                    },
                  ],
                },
              }),
            });
          }
          return json({ error: "Not found" }, 404);
        }) as typeof fetch,
      });

      const snapshot = await transport.getThreadSnapshot?.({ threadId });
      const assistantParts = snapshot?.messages
        .filter((message) => message.role === "assistant")
        .flatMap((message) => message.parts);
      expect(
        assistantParts?.flatMap((part) =>
          part.type === "text" ? [part.text] : [],
        ),
      ).toEqual([approvalWaiting, approvedReply]);
      expect(
        assistantParts?.flatMap((part) =>
          part.type === "reasoning" ? [part.text] : [],
        ),
      ).toEqual(reasoning);
      await transport.dispose();
    },
  );

  const failedRetryStaleAnswer = "An earlier version of the answer.";
  it.each([
    [
      "opened the reply and moved on",
      [
        ["snapshot-assistant", "original", "message.created", 1],
        ["snapshot-assistant", "original", "message.completed", 2],
        ["snapshot-assistant", "retry", "message.created", 1],
        ["message-retry", "retry", "message.created", 2],
      ],
      undefined,
    ],
    [
      "ended the reply empty",
      [["snapshot-assistant", "retry", "message.completed", 1]],
      "snapshot-assistant",
    ],
  ] as const)(
    "uses the completed durable answer when a failed retry %s",
    async (_shape, eventSpecs, originalActiveMessageId) => {
      const threadId = "thread-failed-retry-answer";
      const runIds = {
        original: "run-failed-retry-answer",
        retry: "run-failed-retry",
      };
      const runId = runIds.original;
      const finalAnswer = "The final answer.";
      const events = eventSpecs.map(([id, run, type, sequence]) => ({
        id: `${runIds[run]}:${sequence}`,
        type,
        sequence,
        threadId,
        runId: runIds[run],
        occurredAt: "2026-10-12T00:00:00.000Z",
        message: {
          id,
          role: "assistant",
          ...(run === "retry" && type === "message.completed"
            ? { status: "error", parts: [] }
            : {
                status: "complete",
                parts: [{ type: "text", text: failedRetryStaleAnswer }],
              }),
        },
      }));
      const lastSequence = (run: keyof typeof runIds) =>
        Math.max(
          0,
          ...eventSpecs.flatMap(([, eventRun, , sequence]) =>
            eventRun === run ? [sequence] : [],
          ),
        );
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) => {
          const url = String(input);
          if (url.includes(`/runs/active?threadId=${threadId}`)) {
            return json({ active: false, status: "completed", runId });
          }
          if (url.includes("/runs/latest?")) {
            return json({ runId, turnId: "turn-1", status: "completed" });
          }
          if (url.endsWith(`/threads/${threadId}`)) {
            return json({
              id: threadId,
              threadData: JSON.stringify({
                messages: [
                  {
                    message: {
                      id: "server-user",
                      role: "user",
                      content: [{ type: "text", text: "Answer the question" }],
                      metadata: {
                        custom: {
                          agentKitMessageId: "snapshot-user",
                          submittedRunId: runId,
                          submittedTurnId: "turn-1",
                        },
                      },
                    },
                  },
                  {
                    message: {
                      id: "server-assistant",
                      role: "assistant",
                      status: { type: "complete" },
                      content: [{ type: "text", text: finalAnswer }],
                      metadata: { runId, custom: { turnId: "turn-1" } },
                    },
                  },
                ],
                agentKit: {
                  messages: [
                    {
                      id: "snapshot-user",
                      role: "user",
                      parts: [{ type: "text", text: "Answer the question" }],
                    },
                    {
                      id: "snapshot-assistant",
                      role: "assistant",
                      status: "complete",
                      parts: [{ type: "text", text: failedRetryStaleAnswer }],
                      metadata: { runId },
                    },
                  ],
                  events,
                  runs: [
                    {
                      id: runId,
                      threadId,
                      status: "completed",
                      ...(originalActiveMessageId
                        ? { activeMessageId: originalActiveMessageId }
                        : {}),
                      lastSequence: lastSequence("original"),
                    },
                    {
                      id: runIds.retry,
                      threadId,
                      status: "failed",
                      lastSequence: lastSequence("retry"),
                    },
                  ],
                },
              }),
            });
          }
          return json({ error: "Not found" }, 404);
        }) as typeof fetch,
      });

      const snapshot = await transport.getThreadSnapshot?.({ threadId });
      expect(
        snapshot?.messages
          .filter((message) => message.role === "assistant")
          .flatMap((message) => message.parts)
          .flatMap((part) => (part.type === "text" ? [part.text] : [])),
      ).toEqual([finalAnswer]);
      await transport.dispose();
    },
  );

  const streamedDraft = "Here are the main answers so you can pick.";
  it.each([
    ["a saved reply of text", [], [{ type: "text", text: streamedDraft }]],
    [
      "a saved reply of text and an empty reasoning part",
      [{ type: "reasoning", text: "" }],
      [{ type: "text", text: streamedDraft }],
    ],
    [
      "a streamed reply of reasoning and a rejected draft",
      [],
      [
        { type: "reasoning", text: "Comparing the options." },
        {
          type: "text",
          text: `${streamedDraft}Here are the main answers, so you can pick your own.`,
        },
      ],
    ],
  ])(
    "keeps the streamed id when %s differs from the stream",
    async (_shape, leadingParts, streamedParts) => {
      const threadId = "thread-saved-reply-differs";
      const runId = "run-saved-reply-differs";
      const turnId = "turn-saved-reply-differs";
      const streamedId = "message-streamed-reply";
      const savedAnswer =
        "Here are the main answers, so you can pick your own.";
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) =>
          String(input).includes("/runs/active")
            ? json({ active: false, status: "completed", runId })
            : json({
                id: threadId,
                threadData: JSON.stringify({
                  messages: [
                    {
                      message: {
                        id: `server-user-${runId}`,
                        role: "user",
                        content: [{ type: "text", text: "Compare them" }],
                        metadata: {
                          custom: {
                            submittedRunId: runId,
                            submittedTurnId: turnId,
                            agentKitMessageId: "message-prompt",
                          },
                        },
                      },
                      parentId: null,
                    },
                    {
                      message: {
                        id: `server-${runId}`,
                        role: "assistant",
                        status: { type: "complete", reason: "stop" },
                        content: [
                          ...leadingParts,
                          { type: "text", text: savedAnswer },
                        ],
                        metadata: {
                          runId,
                          custom: {
                            turnId,
                            foldedRunIds: [runId],
                            agentNativeRunDurationMs: 19_027,
                          },
                        },
                      },
                      parentId: `server-user-${runId}`,
                    },
                  ],
                  agentKit: {
                    messages: [
                      {
                        id: "message-prompt",
                        role: "user",
                        parts: [{ type: "text", text: "Compare them" }],
                      },
                      {
                        id: streamedId,
                        role: "assistant",
                        status: "complete",
                        parts: streamedParts,
                      },
                    ],
                    events: [
                      {
                        id: `${runId}:1`,
                        type: "message.completed",
                        sequence: 1,
                        threadId,
                        runId,
                        occurredAt: "2026-10-26T21:44:13.604Z",
                        message: {
                          id: streamedId,
                          role: "assistant",
                          status: "complete",
                          parts: streamedParts,
                        },
                      },
                    ],
                    runs: [
                      {
                        id: runId,
                        threadId,
                        status: "completed",
                        lastSequence: 1,
                        activeMessageId: streamedId,
                      },
                    ],
                  },
                }),
              }),
        ) as typeof fetch,
      });

      const snapshot = await transport.getThreadSnapshot?.({ threadId });

      expect(
        snapshot?.messages.filter((message) => message.role === "assistant"),
      ).toEqual([
        expect.objectContaining({
          id: streamedId,
          parts: expect.arrayContaining([{ type: "text", text: savedAnswer }]),
          metadata: expect.objectContaining({
            runId,
            custom: expect.objectContaining({
              agentNativeRunDurationMs: 19_027,
            }),
          }),
        }),
      ]);
      await transport.dispose();
    },
  );

  it("drops repeated snapshot text and preserves distinct same-run content", async () => {
    const threadId = "thread-duplicate-assistant-snapshot";
    const runId = "run-duplicate-assistant-snapshot";
    const answer = "L1: one\nL40: forty";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "completed", runId })
          : json({
              id: threadId,
              threadData: JSON.stringify({
                messages: [
                  {
                    message: {
                      id: "server-user",
                      role: "user",
                      content: [{ type: "text", text: "Write forty lines" }],
                      metadata: {
                        custom: {
                          agentKitMessageId: "snapshot-user",
                          submittedRunId: runId,
                          submittedTurnId: "turn-1",
                        },
                      },
                    },
                  },
                  {
                    message: {
                      id: "server-assistant",
                      role: "assistant",
                      status: { type: "complete" },
                      content: [{ type: "text", text: answer }],
                      metadata: { runId, custom: { turnId: "turn-1" } },
                    },
                  },
                ],
                agentKit: {
                  messages: [
                    {
                      id: "snapshot-user",
                      role: "user",
                      parts: [{ type: "text", text: "Write forty lines" }],
                    },
                    {
                      id: "assistant-duplicate",
                      role: "assistant",
                      status: "complete",
                      parts: [{ type: "text", text: `${answer}\n${answer}` }],
                      metadata: { runId },
                    },
                    {
                      id: "assistant-duplicate-with-trailing-whitespace",
                      role: "assistant",
                      status: "complete",
                      parts: [{ type: "text", text: `${answer}\n${answer}\n` }],
                      metadata: { runId },
                    },
                    {
                      id: "assistant-extended",
                      role: "assistant",
                      status: "complete",
                      parts: [
                        {
                          type: "text",
                          text: `${answer}\nHere is the full diff: ...`,
                        },
                      ],
                      metadata: { runId },
                    },
                    {
                      id: "assistant-unmatched-reasoning",
                      role: "assistant",
                      status: "complete",
                      parts: [
                        { type: "text", text: `${answer}\n${answer}` },
                        { type: "reasoning", text: "extra reasoning" },
                      ],
                      metadata: { runId },
                    },
                    {
                      id: "assistant-unmatched-tool-call",
                      role: "assistant",
                      status: "complete",
                      parts: [
                        { type: "text", text: `${answer}\n${answer}` },
                        {
                          type: "data",
                          mediaType:
                            "application/x-agent-native-repository-part",
                          data: {
                            type: "tool-call",
                            toolCallId: "tool-unmatched",
                            toolName: "search",
                            args: { query: "extra content" },
                          },
                        },
                      ],
                      metadata: { runId },
                    },
                    {
                      id: "assistant-canonical",
                      role: "assistant",
                      status: "complete",
                      parts: [{ type: "text", text: answer }],
                      metadata: { runId },
                    },
                  ],
                  runs: [
                    {
                      id: runId,
                      threadId,
                      status: "completed",
                      lastSequence: 2,
                    },
                  ],
                },
              }),
            }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    const assistantMessages = snapshot?.messages.filter(
      (message) => message.role === "assistant",
    );
    expect(assistantMessages).toHaveLength(4);
    expect(assistantMessages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "assistant-canonical",
          role: "assistant",
          parts: [{ type: "text", text: answer }],
        }),
        expect.objectContaining({
          id: "assistant-extended",
          role: "assistant",
          parts: [
            { type: "text", text: `${answer}\nHere is the full diff: ...` },
          ],
        }),
        expect.objectContaining({ id: "assistant-unmatched-reasoning" }),
        expect.objectContaining({ id: "assistant-unmatched-tool-call" }),
      ]),
    );
    await transport.dispose();
  });

  // The shape of a thread whose page was reloaded mid-run: the page saved
  // its snapshot with only the prompt, and the server then finished the run.
  function reloadedMidRunThread(agentKitMessages: unknown[]) {
    return {
      id: "thread-reloaded",
      threadData: JSON.stringify({
        messages: [
          {
            message: {
              id: "user-1",
              role: "user",
              status: "complete",
              content: [{ type: "text", text: "Write forty lines" }],
            },
            parentId: null,
          },
          {
            message: {
              id: "server-run-1",
              role: "assistant",
              status: { type: "complete", reason: "stop" },
              content: [{ type: "text", text: "L1: one\nL40: forty" }],
              metadata: {
                runId: "run-1",
                custom: { turnId: "turn-1", foldedRunIds: ["run-1"] },
              },
            },
            parentId: "user-1",
          },
        ],
        agentKit: {
          messages: agentKitMessages,
          events: [],
          runs: [
            {
              id: "run-1",
              threadId: "thread-reloaded",
              status: "completed",
              startedAt: "2026-10-01T23:54:23.807Z",
              lastSequence: 0,
            },
          ],
          activeRunIds: [],
        },
      }),
    };
  }
  const reloadedPrompt = {
    id: "user-1",
    role: "user",
    status: "complete",
    parts: [{ type: "text", text: "Write forty lines" }],
  };

  // `active` is false once the run is no longer in flight; the finished run's
  // id and status still come back inside the reconnect window for replay.
  it.each([true, false])(
    "restores a finished run's reply the reloaded page never saved into the AgentKit snapshot (active: %s)",
    async (active) => {
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) =>
          String(input).includes("/runs/active")
            ? json({ active, status: "completed", runId: "run-1" })
            : json(reloadedMidRunThread([reloadedPrompt])),
        ) as typeof fetch,
      });

      const snapshot = await transport.getThreadSnapshot?.({
        threadId: "thread-reloaded",
      });

      expect(snapshot?.messages).toMatchObject([
        { id: "user-1", role: "user" },
        {
          id: "server-run-1",
          role: "assistant",
          parts: [{ type: "text", text: "L1: one\nL40: forty" }],
        },
      ]);
      expect(snapshot?.runs?.find((run) => run.id === "run-1")?.status).toBe(
        "completed",
      );
      expect(snapshot?.activeRunIds ?? []).toEqual([]);
      await transport.dispose();
    },
  );

  // The stale-run reaper recovered turn-1: run-1 was interrupted and run-2,
  // a successor on the same turn, carried it on.
  function recoveredTurnThread(input: {
    run1: Record<string, unknown>;
    successorReply: boolean;
    successorFailed?: boolean;
    /** The text of each message the open page saved for run-1, run-2's included. */
    pageSaw?: string[];
    /** Zero-based indexes of pageSaw messages completed by run-1. */
    completedPageSaw?: number[];
    otherTurnAnswer?: string;
    successorReplyText?: string;
  }) {
    const streamed = (
      id: string,
      sequence: number,
      runId = "run-1",
      type = "message.created",
      text = "",
    ) => ({
      id: `${runId}:${sequence}`,
      type,
      threadId: "thread-recovered",
      runId,
      sequence,
      occurredAt: "2026-10-05T17:00:50.000Z",
      message: {
        id,
        role: "assistant",
        parts: text ? [{ type: "text", text }] : [],
      },
    });
    return {
      id: "thread-recovered",
      threadData: JSON.stringify({
        messages: [
          {
            message: {
              id: "server-user-run-1",
              role: "user",
              status: "complete",
              content: [{ type: "text", text: "Handle the refund" }],
              metadata: {
                custom: {
                  submittedRunId: "run-1",
                  submittedTurnId: "turn-1",
                },
              },
            },
            parentId: null,
          },
          ...(input.successorReply
            ? [
                {
                  message: {
                    id: "server-run-2",
                    role: "assistant",
                    status: input.successorFailed
                      ? { type: "incomplete", reason: "error" }
                      : { type: "complete", reason: "stop" },
                    content: [
                      {
                        type: "text",
                        text: input.successorReplyText ?? "Refund handled.",
                      },
                    ],
                    metadata: {
                      runId: "run-2",
                      custom: { turnId: "turn-1", foldedRunIds: ["run-2"] },
                    },
                  },
                  parentId: "server-user-run-1",
                },
              ]
            : []),
          ...(input.otherTurnAnswer
            ? [
                {
                  message: {
                    id: "server-user-run-3",
                    role: "user",
                    status: "complete",
                    content: [{ type: "text", text: "Check the shipment" }],
                    metadata: {
                      custom: {
                        submittedRunId: "run-3",
                        submittedTurnId: "turn-2",
                      },
                    },
                  },
                  parentId: null,
                },
              ]
            : []),
        ],
        agentKit: {
          messages: [
            {
              id: "user-1",
              role: "user",
              status: "complete",
              parts: [{ type: "text", text: "Handle the refund" }],
            },
            ...(input.pageSaw ?? []).map((text, index) => ({
              id: `assistant-${index + 1}`,
              role: "assistant",
              status: "complete",
              parts: text ? [{ type: "text", text }] : [],
            })),
            ...(input.otherTurnAnswer
              ? [
                  {
                    id: "user-3",
                    role: "user",
                    status: "complete",
                    parts: [{ type: "text", text: "Check the shipment" }],
                    metadata: { custom: { submittedRunId: "run-3" } },
                  },
                  {
                    id: "assistant-other-turn",
                    role: "assistant",
                    status: "complete",
                    parts: [{ type: "text", text: input.otherTurnAnswer }],
                    metadata: {
                      runId: "run-3",
                      custom: { turnId: "turn-2" },
                    },
                  },
                ]
              : []),
          ],
          events: [
            ...(input.pageSaw ?? []).map((_text, index) =>
              streamed(`assistant-${index + 1}`, index + 1),
            ),
            ...(input.completedPageSaw ?? []).map((index) =>
              streamed(
                `assistant-${index + 1}`,
                (input.pageSaw?.length ?? 0) + index + 1,
                "run-1",
                "message.completed",
                input.pageSaw?.[index] ?? "",
              ),
            ),
            ...(input.otherTurnAnswer
              ? [
                  streamed(
                    "assistant-other-turn",
                    1,
                    "run-3",
                    "message.completed",
                    input.otherTurnAnswer,
                  ),
                ]
              : []),
          ],
          runs: [
            {
              id: "run-1",
              threadId: "thread-recovered",
              startedAt: "2026-10-05T17:00:48.000Z",
              lastSequence: 0,
              ...input.run1,
            },
            ...(input.otherTurnAnswer
              ? [
                  {
                    id: "run-3",
                    threadId: "thread-recovered",
                    startedAt: "2026-10-05T17:00:48.000Z",
                    lastSequence: 1,
                    status: "completed",
                    activeMessageId: "assistant-other-turn",
                  },
                ]
              : []),
          ],
          activeRunIds: [],
        },
      }),
    };
  }
  const staleRunFailure = {
    status: "failed",
    error: {
      code: "stale_run",
      message:
        "The agent stopped before it could finish. It may have hit a server timeout or the worker may have been interrupted.",
      retryable: true,
    },
  };

  it.each([
    {
      label: "the open page saved its failure",
      run1: staleRunFailure,
      active: { active: false, status: "completed", runId: "run-2" },
    },
    {
      label: "the page closed mid-run",
      run1: { status: "running" },
      active: { active: false, status: "completed", runId: "run-2" },
    },
    {
      label: "the server no longer reports the turn",
      run1: staleRunFailure,
      active: { active: false, status: "idle" },
    },
  ])(
    "does not report an interrupted run as failed once a successor finished its turn ($label)",
    async ({ run1, active }) => {
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) =>
          String(input).includes("/runs/active")
            ? json({ ...active, turnId: "turn-1" })
            : json(recoveredTurnThread({ run1, successorReply: true })),
        ) as typeof fetch,
      });

      const snapshot = await transport.getThreadSnapshot?.({
        threadId: "thread-recovered",
      });

      const run = snapshot?.runs?.find((entry) => entry.id === "run-1");
      expect(run?.status).toBe("completed");
      expect(run?.error).toBeUndefined();
      expect(
        snapshot?.runs?.filter((entry) => entry.status === "failed"),
      ).toEqual([]);
      expect(snapshot?.messages.at(-1)).toMatchObject({
        id: "server-run-2",
        parts: [{ type: "text", text: "Refund handled." }],
      });
      await transport.dispose();
    },
  );

  // Approving an action starts run-approved, which has no prompt of its own.
  // It hands the rest of the turn to run-final.
  it.each([
    {
      label: "is completed when the run after it finished the turn",
      status: { type: "complete", reason: "stop" },
      finalRun: { status: "completed", terminalReason: "done" },
      active: { active: false, status: "idle" },
      expected: "completed",
    },
    {
      label: "stays failed when the run after it failed",
      status: { type: "incomplete", reason: "error" },
      finalRun: { status: "errored", terminalReason: "error:run_failed" },
      active: { active: false, status: "idle" },
      expected: "failed",
    },
    {
      label: "stays failed when a reply saved as complete never finished",
      status: { type: "complete", reason: "stop" },
      finalRun: {
        status: "truncated",
        terminalReason: "turn_continuation_budget_exhausted",
      },
      active: { active: false, status: "idle" },
      expected: "failed",
    },
    {
      label: "stays failed when the server still reports the run before it",
      status: { type: "incomplete", reason: "error" },
      finalRun: { status: "errored", terminalReason: "error:run_failed" },
      active: {
        active: false,
        status: "completed",
        runId: "run-asked",
        turnId: "turn-1",
      },
      expected: "failed",
    },
  ])(
    "an approved action's run $label",
    async ({ status, finalRun, active, expected }) => {
      const threadId = "thread-approved-action";
      const lifecycle = {
        startedAt: 1000,
        completedAt: 2000,
        errorCode: null,
        abortReason: null,
      };
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) => {
          if (String(input).includes("/runs/active")) {
            return json(active);
          }
          return json({
            id: threadId,
            runLifecycles: {
              queriedRunIds: ["run-approved", "run-final"],
              runs: [
                {
                  ...lifecycle,
                  id: "run-approved",
                  status: "truncated",
                  terminalReason: "stream_ended",
                },
                { ...lifecycle, id: "run-final", ...finalRun },
              ],
            },
            threadData: JSON.stringify({
              messages: [
                {
                  message: {
                    id: "server-reply",
                    role: "assistant",
                    status,
                    content: [{ type: "text", text: "Saved." }],
                    metadata: {
                      runId: "run-final",
                      custom: {
                        turnId: "turn-1",
                        foldedRunIds: [
                          "run-asked",
                          "run-approved",
                          "run-final",
                        ],
                      },
                    },
                  },
                },
              ],
              agentKit: {
                messages: [],
                runs: [
                  {
                    id: "run-approved",
                    threadId,
                    status: "running",
                    lastSequence: 0,
                  },
                ],
              },
            }),
          });
        }) as typeof fetch,
      });

      const snapshot = await transport.getThreadSnapshot?.({ threadId });

      const run = snapshot?.runs?.find((entry) => entry.id === "run-approved");
      expect(run?.status).toBe(expected);
      expect(run?.error?.code).toBe(
        expected === "failed" ? "stream_ended" : undefined,
      );
      await transport.dispose();
    },
  );

  it("shows a recovered turn's reply once after the open page followed the successor", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({
              active: false,
              status: "completed",
              runId: "run-2",
              turnId: "turn-1",
            })
          : json(
              recoveredTurnThread({
                run1: { status: "completed" },
                successorReply: true,
                pageSaw: ["", "Refund handled."],
              }),
            ),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-recovered",
    });

    expect(
      snapshot?.messages.filter((message) => message.role === "assistant"),
    ).toMatchObject([
      { id: "assistant-1" },
      {
        id: "assistant-2",
        parts: [{ type: "text", text: "Refund handled." }],
      },
    ]);
    await transport.dispose();
  });

  it("replaces a completed divergent same-turn answer and preserves another turn", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({
              active: false,
              status: "completed",
              runId: "run-2",
              turnId: "turn-1",
            })
          : json(
              recoveredTurnThread({
                run1: { status: "completed" },
                successorReply: true,
                successorReplyText: "The refund was returned to your card.",
                pageSaw: ["The refund was returned to your original payment."],
                completedPageSaw: [0],
                otherTurnAnswer: "The shipment is on its way.",
              }),
            ),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-recovered",
    });

    const assistantMessages = snapshot?.messages.filter(
      (message) => message.role === "assistant",
    );
    expect(assistantMessages?.map((message) => message.id).sort()).toEqual([
      "assistant-other-turn",
      "server-run-2",
    ]);
    expect(assistantMessages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "server-run-2",
          parts: [
            { type: "text", text: "The refund was returned to your card." },
          ],
        }),
        expect.objectContaining({
          id: "assistant-other-turn",
          parts: [{ type: "text", text: "The shipment is on its way." }],
        }),
      ]),
    );
    expect(snapshot?.messages.map((message) => message.id)).toContain("user-3");
    await transport.dispose();
  });

  it.each([
    {
      label: "the page closed before the recovery",
      pageSaw: ["Checking the refund…"],
    },
    {
      label: "the page saw part of the recovery",
      pageSaw: ["Checking the refund…", "Refund"],
    },
    {
      label: "the interrupted attempt only quoted the answer",
      pageSaw: ["Still pending. Expected confirmation: Refund handled."],
    },
  ])(
    "keeps a recovered turn's saved reply the page never fully showed ($label)",
    async ({ pageSaw }) => {
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) =>
          String(input).includes("/runs/active")
            ? json({ active: false, status: "idle" })
            : json(
                recoveredTurnThread({
                  run1: { status: "running" },
                  successorReply: true,
                  pageSaw,
                }),
              ),
        ) as typeof fetch,
      });

      const snapshot = await transport.getThreadSnapshot?.({
        threadId: "thread-recovered",
      });

      expect(snapshot?.messages.at(-1)).toMatchObject({
        id: "server-run-2",
        parts: [{ type: "text", text: "Refund handled." }],
      });
      await transport.dispose();
    },
  );

  it("follows the successor still running an interrupted run's turn instead of failing the run", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({
              active: true,
              status: "running",
              runId: "run-2",
              turnId: "turn-1",
            })
          : json(
              recoveredTurnThread({
                run1: staleRunFailure,
                successorReply: false,
              }),
            ),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-recovered",
    });

    expect(
      snapshot?.runs?.find((run) => run.id === "run-1"),
    ).not.toHaveProperty("error");
    expect(snapshot?.activeRunIds).toEqual(["run-2"]);
    await transport.dispose();
  });

  it("keeps an interrupted run's failure when the run that carried its turn on failed too", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "idle" })
          : json(
              recoveredTurnThread({
                run1: staleRunFailure,
                successorReply: true,
                successorFailed: true,
              }),
            ),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-recovered",
    });

    expect(snapshot?.runs?.find((run) => run.id === "run-1")).toMatchObject({
      status: "failed",
      error: { code: "stale_run" },
    });
    await transport.dispose();
  });

  it("keeps an interrupted run's failure when no newer run carried its turn", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes("/runs/active")) {
          return json({
            active: false,
            status: "failed",
            runId: "run-1",
            turnId: "turn-1",
            terminalReason: "error:stale_run",
          });
        }
        if (url.includes("/runs/latest?")) {
          return json({
            runId: "run-1",
            turnId: "turn-1",
            status: "errored",
            terminalReason: "error:stale_run",
          });
        }
        if (url.endsWith("/runs/run-1/events?after=0")) {
          return new Response(
            `data: ${JSON.stringify({ type: "error", error: "The run stopped.", errorCode: "stale_run", seq: 1 })}\n\n`,
            { headers: { "content-type": "text/event-stream" } },
          );
        }
        return json(
          recoveredTurnThread({ run1: staleRunFailure, successorReply: false }),
        );
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-recovered",
    });
    expect(snapshot?.runs?.find((run) => run.id === "run-1")).toMatchObject({
      status: "failed",
    });
    await transport.dispose();
  });

  it("reports a finished run's failure after the server stops calling it active", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({
              active: false,
              status: "completed",
              runId: "run-timeout",
              terminalReason: "run_timeout",
            })
          : json({
              id: "thread-timeout",
              threadData: JSON.stringify({
                messages: [],
                agentKit: {
                  messages: [],
                  runs: [
                    {
                      id: "run-timeout",
                      threadId: "thread-timeout",
                      status: "running",
                      lastSequence: 0,
                    },
                  ],
                  activeRunIds: ["run-timeout"],
                },
              }),
            }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-timeout",
    });

    expect(
      snapshot?.runs?.find((run) => run.id === "run-timeout")?.error,
    ).toMatchObject({ code: "run_timeout", retryable: true });
    expect(snapshot?.activeRunIds ?? []).toEqual([]);
    await transport.dispose();
  });

  // A continuation run folds into the first run's durable reply. The page saw
  // the first run, then reloaded before the continuation finished.
  function foldedContinuationThread(options: {
    snapshotSawContinuation: boolean;
    endsWithToolPart?: boolean;
    textAfterTool?: string;
  }) {
    const assistantEvent = (runId: string, id: string) => ({
      id: `event-${runId}`,
      type: "message.created",
      threadId: "thread-folded",
      runId,
      sequence: 1,
      occurredAt: "2026-10-01T23:54:00.000Z",
      message: { id, role: "assistant", parts: [] },
    });
    return {
      id: "thread-folded",
      threadData: JSON.stringify({
        messages: [
          {
            message: {
              id: "user-1",
              role: "user",
              status: "complete",
              content: [{ type: "text", text: "Write forty lines" }],
            },
            parentId: null,
          },
          {
            message: {
              id: "server-run-2",
              role: "assistant",
              status: { type: "complete", reason: "stop" },
              content: [{ type: "text", text: "First half. Second half." }],
              metadata: {
                runId: "run-2",
                custom: { foldedRunIds: ["run-1", "run-2"] },
              },
            },
            parentId: "user-1",
          },
        ],
        agentKit: {
          messages: [
            reloadedPrompt,
            {
              id: "message-1",
              role: "assistant",
              status: "complete",
              parts: [
                { type: "text", text: "First half." },
                ...(options.endsWithToolPart
                  ? [
                      { type: "data", data: { toolCallId: "tool-1" } },
                      ...(options.textAfterTool
                        ? [{ type: "text", text: options.textAfterTool }]
                        : []),
                    ]
                  : []),
              ],
            },
            ...(options.snapshotSawContinuation
              ? [
                  {
                    id: "message-2",
                    role: "assistant",
                    status: "complete",
                    parts: [{ type: "text", text: " Second half." }],
                  },
                ]
              : []),
          ],
          events: [
            assistantEvent("run-1", "message-1"),
            ...(options.snapshotSawContinuation
              ? [assistantEvent("run-2", "message-2")]
              : []),
          ],
          runs: ["run-1", "run-2"].map((id) => ({
            id,
            threadId: "thread-folded",
            status: "completed",
            startedAt: "2026-10-01T23:54:00.000Z",
            lastSequence: 0,
          })),
          activeRunIds: [],
        },
      }),
    };
  }

  it("completes the first run's reply with a continuation the reloaded page never saw", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "complete" })
          : json(foldedContinuationThread({ snapshotSawContinuation: false })),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-folded",
    });

    expect(snapshot?.messages).toMatchObject([
      { id: "user-1", role: "user" },
      {
        id: "message-1",
        parts: [{ type: "text", text: "First half. Second half." }],
      },
    ]);
    await transport.dispose();
  });

  it("maps a shared folded assistant snapshot to one durable reply on reload", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "complete" })
          : json({
              id: "thread-folded",
              threadData: JSON.stringify({
                messages: [
                  {
                    message: {
                      id: "user-1",
                      role: "user",
                      status: "complete",
                      content: [{ type: "text", text: "Write forty lines" }],
                    },
                    parentId: null,
                  },
                  {
                    message: {
                      id: "server-run-2",
                      role: "assistant",
                      status: { type: "complete", reason: "stop" },
                      content: [
                        { type: "text", text: "First half. Second half." },
                      ],
                      metadata: {
                        runId: "run-2",
                        custom: { foldedRunIds: ["run-1", "run-2"] },
                      },
                    },
                    parentId: "user-1",
                  },
                ],
                agentKit: {
                  messages: [
                    reloadedPrompt,
                    {
                      id: "assistant-shared",
                      role: "assistant",
                      status: "complete",
                      parts: [{ type: "text", text: "First half." }],
                    },
                  ],
                  events: [],
                  runs: ["run-1", "run-2"].map((id) => ({
                    id,
                    threadId: "thread-folded",
                    status: "completed",
                    startedAt: "2026-10-01T23:54:00.000Z",
                    lastSequence: 0,
                    activeMessageId: "assistant-shared",
                  })),
                  activeRunIds: [],
                },
              }),
            }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-folded",
    });

    expect(
      snapshot?.messages.map((message) => [
        message.id,
        message.parts.map((part) => (part.type === "text" ? part.text : "")),
      ]),
    ).toEqual([
      ["user-1", ["Write forty lines"]],
      ["assistant-shared", ["First half. Second half."]],
    ]);
    await transport.dispose();
  });

  it("appends the continuation after a tool part the reloaded page already saved", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "complete" })
          : json(
              foldedContinuationThread({
                snapshotSawContinuation: false,
                endsWithToolPart: true,
              }),
            ),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-folded",
    });

    expect(snapshot?.messages[1]?.parts).toMatchObject([
      { type: "text", text: "First half." },
      { type: "data" },
      { type: "text", text: " Second half." },
    ]);
    await transport.dispose();
  });

  it("keeps hydrated continuation text after the tool part", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "complete" })
          : json(
              foldedContinuationThread({
                snapshotSawContinuation: false,
                endsWithToolPart: true,
                textAfterTool: " Second",
              }),
            ),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-folded",
    });

    expect(snapshot?.messages[1]?.parts).toEqual([
      { type: "text", text: "First half." },
      { type: "data", data: { toolCallId: "tool-1" } },
      { type: "text", text: " Second half." },
    ]);
    await transport.dispose();
  });

  it("adds only the missing continuation when the page saw some but not all folded runs", async () => {
    const thread = foldedContinuationThread({ snapshotSawContinuation: true });
    const data = JSON.parse(thread.threadData);
    data.messages[1].message.content = [
      { type: "text", text: "First half. Second half. Third half." },
    ];
    data.messages[1].message.metadata = {
      runId: "run-3",
      custom: { foldedRunIds: ["run-1", "run-2", "run-3"] },
    };
    data.agentKit.runs.push({
      id: "run-3",
      threadId: "thread-folded",
      status: "completed",
      startedAt: "2026-10-01T23:54:00.000Z",
      lastSequence: 0,
    });
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "complete" })
          : json({ ...thread, threadData: JSON.stringify(data) }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-folded",
    });

    expect(
      snapshot?.messages.map((message) => [
        message.id,
        message.parts.map((part) => (part.type === "text" ? part.text : "")),
      ]),
    ).toEqual([
      ["user-1", ["Write forty lines"]],
      ["message-1", ["First half."]],
      ["message-2", [" Second half. Third half."]],
    ]);
    await transport.dispose();
  });

  it("restores folded reasoning only on the final saved message", async () => {
    const thread = foldedContinuationThread({ snapshotSawContinuation: true });
    const data = JSON.parse(thread.threadData);
    data.messages[1].message.content = [
      { type: "reasoning", text: "Stored full reasoning." },
      { type: "text", text: "First half. Second half. Third half." },
    ];
    data.messages[1].message.metadata = {
      runId: "run-3",
      custom: { foldedRunIds: ["run-1", "run-2", "run-3"] },
    };
    data.agentKit.runs.push({
      id: "run-3",
      threadId: "thread-folded",
      status: "completed",
      startedAt: "2026-10-01T23:54:00.000Z",
      lastSequence: 0,
    });
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "complete" })
          : json({ ...thread, threadData: JSON.stringify(data) }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-folded",
    });

    expect(
      snapshot?.messages.map((message) => ({
        id: message.id,
        parts: message.parts.map((part) =>
          part.type === "text" || part.type === "reasoning" ? part.text : "",
        ),
      })),
    ).toEqual([
      { id: "user-1", parts: ["Write forty lines"] },
      { id: "message-1", parts: ["First half."] },
      {
        id: "message-2",
        parts: ["Stored full reasoning.", " Second half. Third half."],
      },
    ]);
    await transport.dispose();
  });

  it("completes a partly streamed terminal continuation from the whole folded reply", async () => {
    const thread = foldedContinuationThread({ snapshotSawContinuation: true });
    const data = JSON.parse(thread.threadData);
    data.agentKit.messages[2].parts = [{ type: "text", text: " Second" }];
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "complete" })
          : json({ ...thread, threadData: JSON.stringify(data) }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-folded",
    });

    expect(
      snapshot?.messages.map((message) => [
        message.id,
        message.parts.map((part) => (part.type === "text" ? part.text : "")),
      ]),
    ).toEqual([
      ["user-1", ["Write forty lines"]],
      ["message-1", ["First half."]],
      ["message-2", [" Second half."]],
    ]);
    await transport.dispose();
  });

  it("keeps separate messages for continuation runs the page did watch", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "complete" })
          : json(foldedContinuationThread({ snapshotSawContinuation: true })),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-folded",
    });

    expect(
      snapshot?.messages.map((message) => [
        message.id,
        message.parts.map((part) => (part.type === "text" ? part.text : "")),
      ]),
    ).toEqual([
      ["user-1", ["Write forty lines"]],
      ["message-1", ["First half."]],
      ["message-2", [" Second half."]],
    ]);
    await transport.dispose();
  });

  it("restores the earlier folded text when only the terminal suffix was saved", async () => {
    const thread = foldedContinuationThread({ snapshotSawContinuation: true });
    const data = JSON.parse(thread.threadData);
    data.agentKit.messages = [
      reloadedPrompt,
      {
        id: "message-2",
        role: "assistant",
        status: "complete",
        parts: [{ type: "text", text: " Second half." }],
      },
    ];
    data.agentKit.events = [
      {
        id: "event-run-2",
        type: "message.created",
        threadId: "thread-folded",
        runId: "run-2",
        sequence: 1,
        occurredAt: "2026-10-01T23:54:00.000Z",
        message: { id: "message-2", role: "assistant", parts: [] },
      },
    ];
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "complete" })
          : json({ ...thread, threadData: JSON.stringify(data) }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-folded",
    });

    expect(
      snapshot?.messages.map((message) => [
        message.id,
        message.parts.map((part) => (part.type === "text" ? part.text : "")),
      ]),
    ).toEqual([
      ["user-1", ["Write forty lines"]],
      ["message-2", ["First half. Second half."]],
    ]);
    await transport.dispose();
  });

  it("does not replace unrelated or reordered AgentKit content with durable text", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) =>
        String(input).includes("/runs/active")
          ? json({ active: false, status: "complete" })
          : json({
              id: "thread-other-reply",
              threadData: JSON.stringify({
                messages: [
                  {
                    message: {
                      id: "server-other-run",
                      role: "assistant",
                      content: [{ type: "text", text: "Different answer" }],
                      metadata: { runId: "other-run" },
                    },
                  },
                  {
                    message: {
                      id: "message-1",
                      role: "assistant",
                      content: [{ type: "text", text: "Rewritten answer" }],
                    },
                  },
                  {
                    message: {
                      id: "message-2",
                      role: "assistant",
                      content: [
                        { type: "text", text: "Before tool with suffix" },
                      ],
                    },
                  },
                ],
                agentKit: {
                  messages: [
                    {
                      id: "message-1",
                      role: "assistant",
                      parts: [{ type: "text", text: "Original answer" }],
                    },
                    {
                      id: "message-2",
                      role: "assistant",
                      parts: [
                        { type: "text", text: "Before tool" },
                        {
                          type: "data",
                          mediaType: "application/json",
                          data: { tool: "done" },
                        },
                      ],
                    },
                  ],
                },
              }),
            }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-other-reply",
    });

    expect(snapshot?.messages).toMatchObject([
      { id: "message-1", parts: [{ type: "text", text: "Original answer" }] },
      {
        id: "message-2",
        parts: [
          { type: "text", text: "Before tool" },
          {
            type: "data",
            mediaType: "application/json",
            data: { tool: "done" },
          },
        ],
      },
    ]);
    await transport.dispose();
  });

  it("restores failed action calls without success widgets", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async () =>
        json({
          id: "thread-failed-widget",
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:01:00.000Z",
          threadData: JSON.stringify({
            messages: [
              {
                id: "assistant-1",
                role: "assistant",
                content: [
                  {
                    type: "tool-call",
                    toolCallId: "tool-failed",
                    toolName: "manage-draft",
                    args: { action: "create" },
                    result: "Error creating draft",
                    isError: true,
                    chatUI: { renderer: "mail.draft-created" },
                  },
                ],
              },
            ],
          }),
        }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-failed-widget",
    });

    expect(snapshot?.toolCalls).toMatchObject([
      { id: "tool-failed", status: "failed", messageId: "assistant-1" },
    ]);
    expect(snapshot?.widgets).toEqual([]);
  });

  it("keeps legacy chatUI widgets paired with parents missing from AgentKit history", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async () =>
        json({
          id: "thread-divergent-history",
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:01:00.000Z",
          threadData: JSON.stringify({
            messages: [
              {
                id: "assistant-later",
                role: "assistant",
                content: [
                  {
                    type: "tool-call",
                    toolCallId: "tool-later",
                    toolName: "create-release",
                    args: { release: "agentkit-acceptance" },
                    result: { created: true },
                    chatUI: { renderer: "test.action" },
                  },
                ],
              },
            ],
            agentKit: {
              messages: [
                {
                  id: "assistant-earlier",
                  role: "assistant",
                  parts: [{ type: "text", text: "Earlier response." }],
                },
              ],
            },
          }),
        }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-divergent-history",
    });

    expect(snapshot?.messages.map((message) => message.id)).toEqual([
      "assistant-earlier",
      "assistant-later",
    ]);
    expect(snapshot?.messages[1]).toMatchObject({
      id: "assistant-later",
      role: "assistant",
      parts: [],
    });
    expect(snapshot?.widgets).toEqual([
      {
        messageId: "assistant-later",
        widget: {
          id: "tool-later:chat-ui",
          kind: "test.action",
          data: { toolCallId: "tool-later", toolName: "create-release" },
        },
      },
    ]);
  });

  it("does not duplicate a legacy widget already embedded in AgentKit history", async () => {
    const widget = {
      id: "tool-shared:chat-ui",
      kind: "test.action",
      data: { toolCallId: "tool-shared", toolName: "create-release" },
    };
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async () =>
        json({
          id: "thread-embedded-widget",
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:01:00.000Z",
          threadData: JSON.stringify({
            messages: [
              {
                id: "assistant-legacy",
                role: "assistant",
                content: [
                  {
                    type: "tool-call",
                    toolCallId: "tool-shared",
                    toolName: "create-release",
                    args: { release: "agentkit-acceptance" },
                    result: { created: true },
                    chatUI: { renderer: "test.action" },
                  },
                ],
              },
            ],
            agentKit: {
              messages: [
                {
                  id: "assistant-canonical",
                  role: "assistant",
                  parts: [
                    { type: "text", text: "Release created." },
                    { type: "widget", widget },
                  ],
                },
              ],
            },
          }),
        }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-embedded-widget",
    });

    expect(snapshot?.messages.map((message) => message.id)).toEqual([
      "assistant-canonical",
    ]);
    expect(snapshot?.messages[0]?.parts).toContainEqual({
      type: "widget",
      widget,
    });
    expect(snapshot?.widgets).toEqual([]);
    expect(snapshot?.toolCalls).toMatchObject([
      { id: "tool-shared", output: { created: true } },
    ]);
  });

  it("attaches a legacy widget to its canonical tool message after reload", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async () =>
        json({
          id: "thread-canonical-tool-message",
          createdAt: "2026-09-26T00:00:00.000Z",
          updatedAt: "2026-09-26T00:01:00.000Z",
          threadData: JSON.stringify({
            messages: [
              {
                id: "assistant-legacy",
                role: "assistant",
                content: [
                  {
                    type: "tool-call",
                    toolCallId: "tool-shared",
                    toolName: "create-release",
                    args: { release: "agentkit-acceptance" },
                    result: { created: true },
                    chatUI: { renderer: "test.action" },
                  },
                ],
              },
            ],
            agentKit: {
              messages: [
                {
                  id: "assistant-canonical",
                  role: "assistant",
                  parts: [{ type: "text", text: "Release created." }],
                },
              ],
              toolCalls: [
                {
                  id: "tool-shared",
                  name: "create-release",
                  status: "completed",
                  messageId: "assistant-canonical",
                  output: { created: true },
                },
              ],
            },
          }),
        }),
      ) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-canonical-tool-message",
    });

    expect(snapshot?.messages.map((message) => message.id)).toEqual([
      "assistant-canonical",
    ]);
    expect(snapshot?.widgets).toEqual([
      {
        messageId: "assistant-canonical",
        widget: {
          id: "tool-shared:chat-ui",
          kind: "test.action",
          data: { toolCallId: "tool-shared", toolName: "create-release" },
        },
      },
    ]);
  });

  it("loads durable history and promotes queued work into a real stream", async () => {
    const queueWrites: unknown[] = [];
    const references = [
      {
        type: "file" as const,
        path: "/uploads/brief.pdf",
        name: "brief.pdf",
        source: "upload",
      },
    ];
    const options = { model: "test-model", reasoningEffort: "high" as const };
    let queuedMessages = [
      {
        id: "queued-1",
        text: "Continue after approval",
        createdAt: "2026-08-29T00:02:00.000Z",
        references,
        options,
      },
    ];
    let startRunBody: Record<string, unknown> | undefined;
    let threadData = JSON.stringify({
      messages: [
        {
          id: "user-1",
          role: "user",
          content: [{ type: "text", text: "Review the release" }],
        },
      ],
      queuedMessages,
    });
    let activeRunChecks = 0;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/runs/active?threadId=thread-1")) {
          activeRunChecks += 1;
          return json({ active: false, status: "complete" });
        }
        if (url.endsWith("/threads/thread-1") && !init?.method) {
          return json({
            id: "thread-1",
            title: "Release review",
            createdAt: "2026-08-29T00:00:00.000Z",
            updatedAt: "2026-08-29T00:01:00.000Z",
            threadData,
          });
        }
        if (url.endsWith("/threads/thread-1/queued")) {
          const mutation = JSON.parse(String(init?.body)).mutation;
          queueWrites.push(mutation);
          if (mutation.type === "claim") {
            const index = queuedMessages.findIndex(
              (message) => message.id === mutation.messageId,
            );
            const claimedMessage = {
              ...queuedMessages[index],
              promotionClaim: {
                id: mutation.claimId,
                expiresAt: Date.now() + 10_000,
              },
            };
            queuedMessages[index] = claimedMessage;
            return json({ queuedMessages, claimedMessage });
          }
          if (mutation.type === "release") {
            queuedMessages = queuedMessages.map((message) => {
              if (message.id !== mutation.messageId) return message;
              const { promotionClaim: _claim, ...released } = message;
              return released;
            });
          }
          return json({ queuedMessages });
        }
        if (
          url.endsWith("/threads/thread-1") &&
          String(init?.method).toUpperCase() === "PUT"
        ) {
          threadData = JSON.parse(String(init?.body)).threadData;
          return json({ ok: true });
        }
        if (url.endsWith("/_agent-native/agent-chat")) {
          startRunBody = JSON.parse(String(init?.body)) as Record<
            string,
            unknown
          >;
          const stream = [
            { type: "text", text: "Release continued." },
            {
              type: "suggestions",
              suggestions: [
                {
                  id: "review-release",
                  label: "Review release",
                  prompt: "Review the release in detail.",
                },
              ],
            },
            { type: "done" },
          ]
            .map((event) => `data: ${JSON.stringify(event)}\n\n`)
            .join("");
          return new Response(stream, {
            headers: {
              "content-type": "text/event-stream",
              "x-run-id": "run-2",
            },
          });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
      adapter: {
        now: () => "2026-08-29T00:03:00.000Z",
      },
    });

    const thread = await transport.getThreadSnapshot?.({
      threadId: "thread-1",
    });
    expect(thread).toMatchObject({
      title: "Release review",
      messages: [{ id: "user-1", role: "user" }],
      queuedMessages: [{ id: "queued-1", text: "Continue after approval" }],
    });

    const promoted = await transport.steerQueuedMessage?.({
      threadId: "thread-1",
      messageId: "queued-1",
    });
    expect(promoted).toMatchObject({
      runId: "run-2",
      capabilities: {
        feedback: true,
        messageQueue: true,
        suggestions: true,
        threadForking: true,
        threadHistory: true,
      },
    });
    expect(transport.capabilities?.suggestions).toBe(true);
    expect(startRunBody?.references).toEqual(references);
    expect(startRunBody?.options).toEqual(options);
    const events: AgentEvent[] = [];
    if (promoted) {
      for await (const event of transport.subscribeToRun({
        threadId: "thread-1",
        runId: promoted.runId,
      })) {
        events.push(event);
      }
    }

    expect(queueWrites).toEqual([
      {
        type: "claim",
        messageId: "queued-1",
        claimId: expect.any(String),
      },
    ]);
    expect(JSON.parse(threadData).agentKit.messages).toContainEqual(
      expect.objectContaining({
        id: "queued-1",
        role: "user",
        parts: [{ type: "text", text: "Continue after approval" }],
      }),
    );
    expect(activeRunChecks).toBe(1);
    expect(events.map((event) => event.type)).toEqual([
      "run.started",
      "run.status",
      "message.created",
      "message.delta",
      "suggestions.updated",
      "message.completed",
      "run.status",
      "run.completed",
    ]);
    expect(runStateMocks.dispatchAgentChatRunning).toHaveBeenCalledWith({
      isRunning: true,
      phase: "working",
      threadId: "thread-1",
      tabId: "thread-1",
      runId: "run-2",
      reason: "run.submitted",
    });
    expect(runStateMocks.dispatchAgentChatRunning).toHaveBeenCalledWith(
      expect.objectContaining({
        isRunning: true,
        phase: "responding",
        threadId: "thread-1",
        tabId: "thread-1",
        runId: "run-2",
        turnId: expect.any(String),
        reason: "response_started",
      }),
    );
    expect(runStateMocks.dispatchAgentChatRunning).toHaveBeenCalledWith(
      expect.objectContaining({
        isRunning: false,
        phase: "idle",
        threadId: "thread-1",
        tabId: "thread-1",
        runId: "run-2",
        turnId: expect.any(String),
        reason: "run.completed",
      }),
    );
    expect(
      events.find((event) => event.type === "suggestions.updated"),
    ).toMatchObject({
      suggestions: [
        {
          id: "review-release",
          label: "Review release",
          prompt: "Review the release in detail.",
        },
      ],
    });
  });

  it("preserves SDK model and reasoning selectors through queue promotion", async () => {
    const apiUrl = "/_agent-native/agent-chat";
    const threadId = "thread-queued-selectors";
    const options = {
      model: "test-model-non-default",
      reasoningEffort: "medium" as const,
    };
    let queuedMessages: Array<Record<string, unknown>> = [];
    let threadData = JSON.stringify({ messages: [], queuedMessages });
    const startRunBodies: Array<Record<string, unknown>> = [];
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = (init?.method ?? "GET").toUpperCase();
        if (url.includes("/_agent-native/agent-engine/status")) {
          return json({ configured: true, chatEligible: true });
        }
        if (url.includes(`/runs/active?threadId=${threadId}`)) {
          return json({ active: false, status: "complete" });
        }
        if (url.endsWith(`/threads/${threadId}/queued`)) {
          const mutation = JSON.parse(String(init?.body)).mutation;
          if (mutation.type === "claim") {
            queuedMessages = queuedMessages.map((queued) =>
              queued.id === mutation.messageId
                ? {
                    ...queued,
                    promotionClaim: {
                      id: mutation.claimId,
                      expiresAt: Date.now() + 10_000,
                    },
                  }
                : queued,
            );
            const claimedMessage = queuedMessages.find(
              (queued) => queued.id === mutation.messageId,
            );
            threadData = JSON.stringify({ messages: [], queuedMessages });
            return json({ queuedMessages, claimedMessage });
          }
          if (mutation.type === "release") {
            queuedMessages = queuedMessages.map((queued) => {
              if (queued.id !== mutation.messageId) return queued;
              const { promotionClaim: _claim, ...released } = queued;
              return released;
            });
          }
          threadData = JSON.stringify({ messages: [], queuedMessages });
          return json({ queuedMessages });
        }
        if (url.endsWith(`/threads/${threadId}`) && method === "PUT") {
          threadData = JSON.parse(String(init?.body)).threadData;
          return json({ ok: true });
        }
        if (url.endsWith(`/threads/${threadId}`) && method === "GET") {
          return json({
            id: threadId,
            title: "Selector preservation",
            createdAt: "2026-10-21T00:00:00.000Z",
            updatedAt: "2026-10-21T00:00:00.000Z",
            threadData,
          });
        }
        if (url.endsWith(apiUrl) && method === "POST") {
          const body = JSON.parse(String(init?.body)) as Record<
            string,
            unknown
          >;
          startRunBodies.push(body);
          if (
            typeof body.queuedMessageId === "string" &&
            typeof body.queuedMessageClaimId === "string"
          ) {
            return new Response(
              `data: ${JSON.stringify({ type: "text", text: "Promoted." })}\n\ndata: ${JSON.stringify({ type: "done" })}\n\n`,
              {
                headers: {
                  "content-type": "text/event-stream",
                  "x-run-id": "run-promoted-selectors",
                },
              },
            );
          }
          const submission = body.submissionPayload as {
            id: string;
            text: string;
          };
          const queued = {
            id: submission.id,
            threadId,
            text: submission.text,
            createdAt: "2026-10-21T00:00:01.000Z",
            options: body.options,
          };
          queuedMessages = [queued];
          threadData = JSON.stringify({ messages: [], queuedMessages });
          return json(
            { state: "queued", message: queued, activeRunId: "run-current" },
            202,
          );
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl,
      fetch: fetcher as typeof fetch,
      runtime: createAgentNativeChatRuntime({
        apiUrl,
        fetch: fetcher as typeof fetch,
      }),
      adapter: { now: () => "2026-10-21T00:00:00.000Z" },
    });
    const client = new AgentKitClient({ transport });

    try {
      const handle = await client.sendMessage({
        threadId,
        text: "Use the selected model and effort",
        options,
      });
      expect("queuedMessageId" in handle).toBe(true);
      expect(startRunBodies[0]).toMatchObject({
        options,
        model: options.model,
        effort: options.reasoningEffort,
        submissionPayload: { options },
      });
      expect(queuedMessages[0]).toMatchObject({ options });

      const promoted = await transport.steerQueuedMessage?.({
        threadId,
        messageId: (handle as { queuedMessageId: string }).queuedMessageId,
      });

      expect(promoted).toMatchObject({ runId: "run-promoted-selectors" });
      expect(startRunBodies[1]).toMatchObject({
        options,
        model: options.model,
        effort: options.reasoningEffort,
        queuedMessageId: queuedMessages[0]?.id,
        queuedMessageClaimId: expect.any(String),
      });
    } finally {
      await client.shutdown();
    }
  });

  it("persists a queue reorder as an atomic message mutation", async () => {
    const queueWrites: unknown[] = [];
    let queuedMessages = [
      {
        id: "queued-one",
        text: "First",
        createdAt: "2026-08-29T00:00:00.000Z",
      },
      {
        id: "queued-two",
        text: "Second",
        createdAt: "2026-08-29T00:00:01.000Z",
      },
      {
        id: "queued-three",
        text: "Third",
        createdAt: "2026-08-29T00:00:02.000Z",
      },
    ];
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/threads/thread-queue") && !init?.method) {
          return json({
            id: "thread-queue",
            createdAt: "2026-08-29T00:00:00.000Z",
            updatedAt: "2026-08-29T00:00:00.000Z",
            threadData: JSON.stringify({
              messages: [],
              queuedMessages,
            }),
          });
        }
        if (url.endsWith("/threads/thread-queue/queued")) {
          const mutation = JSON.parse(String(init?.body)).mutation;
          queueWrites.push(mutation);
          const index = queuedMessages.findIndex(
            (message) => message.id === mutation.messageId,
          );
          if (mutation.type === "cancel" && index >= 0) {
            queuedMessages = queuedMessages.filter(
              (message) => message.id !== mutation.messageId,
            );
          } else if (index > 0) {
            queuedMessages = [
              queuedMessages[index]!,
              ...queuedMessages.filter(
                (message) => message.id !== mutation.messageId,
              ),
            ];
          }
          return json({ queuedMessages });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await transport.listQueuedMessages?.({ threadId: "thread-queue" });
    await transport.moveQueuedMessageToTop?.({
      threadId: "thread-queue",
      messageId: "queued-three",
    });
    await transport.removeQueuedMessage?.({
      threadId: "thread-queue",
      messageId: "queued-two",
    });
    await transport.reorderQueuedMessages?.({
      threadId: "thread-queue",
      messageIds: ["queued-one", "queued-three"],
    });

    expect(queueWrites).toEqual([
      { type: "moveToTop", messageId: "queued-three" },
      { type: "cancel", messageId: "queued-two" },
      { type: "reorder", messageIds: ["queued-one", "queued-three"] },
    ]);
    await transport.dispose();
  });

  it("preserves completed side effects through the real AgentKit transport", async () => {
    const fetcher = vi.fn(async () => {
      const stream = [
        { type: "tool_start", id: "tool-1", tool: "update-slide", input: {} },
        {
          type: "tool_done",
          id: "tool-1",
          tool: "update-slide",
          result: "Updated slide 1",
          completedSideEffect: true,
        },
        { type: "done" },
      ]
        .map((event) => `data: ${JSON.stringify(event)}\n\n`)
        .join("");
      return new Response(stream, {
        headers: {
          "content-type": "text/event-stream",
          "x-run-id": "run-side-effect",
        },
      });
    });
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [
        {
          id: "user-1",
          role: "user",
          parts: [{ type: "text", text: "Update slide 1" }],
        },
      ],
    });
    const events: AgentEvent[] = [];
    for await (const event of transport.subscribeToRun({
      threadId: "thread-1",
      runId,
    })) {
      events.push(event);
    }

    expect(events.find((event) => event.type === "tool.updated")).toMatchObject(
      {
        type: "tool.updated",
        metadata: { completedSideEffect: true },
        toolCall: { metadata: { completedSideEffect: true } },
      },
    );
    await transport.dispose();
  });

  it("preserves structured tool metadata through the runtime and protocol", async () => {
    const fetcher = vi.fn(async () => {
      const stream = [
        {
          type: "tool_start",
          id: "tool-edit",
          tool: "update-file",
          input: { path: "src/app.ts" },
          structuredMeta: { toolKind: "edit", filePath: "src/app.ts" },
        },
        {
          type: "tool_done",
          id: "tool-edit",
          tool: "update-file",
          result: "Updated src/app.ts",
          structuredMeta: {
            toolKind: "edit",
            filePath: "src/app.ts",
            diff: "-old\n+new",
          },
        },
        { type: "done" },
      ]
        .map((event) => `data: ${JSON.stringify(event)}\n\n`)
        .join("");
      return new Response(stream, {
        headers: {
          "content-type": "text/event-stream",
          "x-run-id": "run-tool-meta",
        },
      });
    });
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [
        {
          id: "user-1",
          role: "user",
          parts: [{ type: "text", text: "Update src/app.ts" }],
        },
      ],
    });
    const events: AgentEvent[] = [];
    for await (const event of transport.subscribeToRun({
      threadId: "thread-1",
      runId,
    })) {
      events.push(event);
    }

    expect(events.find((event) => event.type === "tool.updated")).toMatchObject(
      {
        type: "tool.updated",
        metadata: {
          toolKind: "edit",
          filePath: "src/app.ts",
          diff: "-old\n+new",
        },
        toolCall: {
          metadata: {
            toolKind: "edit",
            filePath: "src/app.ts",
            diff: "-old\n+new",
          },
        },
      },
    );
    await transport.dispose();
  });

  it("carries the credentials a tool ran with into its metadata", async () => {
    const fetcher = vi.fn(async () => {
      const stream = [
        {
          type: "tool_start",
          id: "tool-edit",
          tool: "update-file",
          input: { path: "src/app.ts" },
        },
        {
          type: "tool_done",
          id: "tool-edit",
          tool: "update-file",
          result: "Updated src/app.ts",
          credentialSources: [
            {
              provider: "hubspot",
              providerLabel: "HubSpot",
              method: "oauth",
              secretScope: "user",
            },
          ],
        },
        { type: "done" },
      ]
        .map((event) => `data: ${JSON.stringify(event)}\n\n`)
        .join("");
      return new Response(stream, {
        headers: {
          "content-type": "text/event-stream",
          "x-run-id": "run-tool-meta",
        },
      });
    });
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [
        {
          id: "user-1",
          role: "user",
          parts: [{ type: "text", text: "Update src/app.ts" }],
        },
      ],
    });
    const events: AgentEvent[] = [];
    for await (const event of transport.subscribeToRun({
      threadId: "thread-1",
      runId,
    })) {
      events.push(event);
    }

    const credentialSources = [
      {
        provider: "hubspot",
        providerLabel: "HubSpot",
        method: "oauth",
        secretScope: "user",
      },
    ];
    expect(events.find((event) => event.type === "tool.updated")).toMatchObject(
      {
        type: "tool.updated",
        metadata: { credentialSources },
        toolCall: { metadata: { credentialSources } },
      },
    );
    await transport.dispose();
  });

  it("shows the missing-final-response notice for a completed tool-only turn", async () => {
    const fetcher = vi.fn(async () => {
      const stream = [
        { type: "tool_start", id: "tool-1", tool: "update-slide", input: {} },
        {
          type: "tool_done",
          id: "tool-1",
          tool: "update-slide",
          result: "Updated slide 1",
          completedSideEffect: true,
        },
        { type: "done" },
      ]
        .map((event) => `data: ${JSON.stringify(event)}\n\n`)
        .join("");
      return new Response(stream, {
        headers: {
          "content-type": "text/event-stream",
          "x-run-id": "run-no-final",
        },
      });
    });
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [
        {
          id: "user-1",
          role: "user",
          parts: [{ type: "text", text: "Update slide 1" }],
        },
      ],
    });
    const events: AgentEvent[] = [];
    for await (const event of transport.subscribeToRun({
      threadId: "thread-1",
      runId,
    })) {
      events.push(event);
    }

    expect(
      events.find((event) => event.type === "message.completed"),
    ).toMatchObject({
      type: "message.completed",
      message: {
        metadata: {
          custom: {
            runWarning: {
              errorCode: "final_response_missing_after_tool",
              recoverable: true,
            },
          },
        },
        parts: [
          {
            type: "text",
            text: expect.stringContaining(
              "stopped before sending a final message",
            ),
          },
        ],
      },
    });
    await transport.dispose();
  });

  it("preserves the loop-limit error and iteration detail", async () => {
    const fetcher = vi.fn(async () => {
      const stream = [
        { type: "text", text: "I am still working." },
        { type: "loop_limit", maxIterations: 25 },
      ]
        .map((event) => `data: ${JSON.stringify(event)}\n\n`)
        .join("");
      return new Response(stream, {
        headers: {
          "content-type": "text/event-stream",
          "x-run-id": "run-loop-limit",
        },
      });
    });
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [
        { id: "user-1", role: "user", parts: [{ type: "text", text: "Work" }] },
      ],
    });
    const events: AgentEvent[] = [];
    for await (const event of transport.subscribeToRun({
      threadId: "thread-1",
      runId,
    })) {
      events.push(event);
    }

    expect(events.at(-1)).toMatchObject({
      type: "run.failed",
      error: {
        code: "loop_limit",
        retryable: false,
        details: { maxIterations: 25 },
      },
    });
    await transport.dispose();
  });

  it("preserves thread-load authentication errors as typed failures", async () => {
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: vi.fn(async () =>
        json(
          {
            statusMessage: "Your session has expired.",
            data: {
              code: "session_expired",
              details: { loginUrl: "/login" },
            },
          },
          401,
        ),
      ) as typeof fetch,
    });

    await expect(
      transport.getThreadSnapshot?.({ threadId: "thread-expired" }),
    ).rejects.toMatchObject({
      message: "Your session has expired.",
      code: "session_expired",
      status: 401,
      retryable: false,
      details: { loginUrl: "/login" },
    });
    await transport.dispose();
  });

  it("restores an active continuation into the durable reply identity", async () => {
    const requestUrls: string[] = [];
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        requestUrls.push(url);
        if (url.endsWith("/threads/thread-resume") && !init?.method) {
          return json({
            id: "thread-resume",
            threadData: JSON.stringify({
              messages: [
                {
                  message: {
                    id: "server-run-initial",
                    role: "assistant",
                    content: [{ type: "text", text: "Waiting for approval." }],
                    status: { type: "complete", reason: "stop" },
                    metadata: {
                      runId: "run-initial",
                      custom: {
                        foldedRunIds: ["run-initial", "run-durable"],
                      },
                    },
                  },
                },
                {
                  message: {
                    id: "server-user-run-durable",
                    role: "user",
                    content: [{ type: "text", text: "Continue the report" }],
                    metadata: { custom: { submittedRunId: "run-durable" } },
                  },
                },
              ],
              agentKit: { messages: [] },
            }),
          });
        }
        if (
          url.includes("/runs/latest?threadId=thread-resume&runId=run-durable")
        ) {
          return json({
            runId: "run-durable",
            threadId: "thread-resume",
            turnId: "turn-resume",
            startedAt: Date.now(),
            status: "running",
            dispatchMode: "background-processing",
            terminalReason: null,
          });
        }
        if (url.includes("/runs/active?threadId=thread-resume")) {
          return json({
            active: true,
            status: "running",
            runId: "run-durable",
          });
        }
        if (url.endsWith("/runs/run-durable/events?after=0")) {
          const stream = [
            { type: "text", text: "Recovered response", seq: 1 },
            { type: "done", seq: 2 },
          ]
            .map((event) => `data: ${JSON.stringify(event)}\n\n`)
            .join("");
          return new Response(stream, {
            headers: { "content-type": "text/event-stream" },
          });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
      runtime: createAgentNativeChatRuntime({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher as typeof fetch,
      }),
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-resume",
    });
    expect(snapshot?.activeRunIds).toContain("run-durable");
    expect(snapshot?.messages).toMatchObject([
      {
        id: "server-user-run-durable",
        role: "user",
        parts: [{ type: "text", text: "Continue the report" }],
      },
    ]);
    expect(transport.capabilities?.resumableRuns).toBe(true);

    const events: AgentEvent[] = [];
    for await (const event of transport.subscribeToRun({
      threadId: "thread-resume",
      runId: "run-durable",
    })) {
      events.push(event);
    }

    expect(requestUrls).toContain(
      "/_agent-native/agent-chat/runs/run-durable/events?after=0",
    );
    expect(events[0]?.type).toBe("run.started");
    expect(
      events.find((event) => event.type === "message.completed"),
    ).toMatchObject({
      type: "message.completed",
      message: {
        id: "server-run-initial",
        parts: [{ type: "text", text: "Recovered response" }],
      },
    });
    expect(
      events.flatMap((event) =>
        (event.type === "message.created" ||
          event.type === "message.completed") &&
        event.message.role === "assistant"
          ? [event.message.id]
          : [],
      ),
    ).toEqual(["server-run-initial", "server-run-initial"]);
    expect(
      events.flatMap((event) =>
        event.type === "message.delta" || event.type === "reasoning.delta"
          ? [event.messageId]
          : [],
      ),
    ).toEqual(["server-run-initial"]);
    expect(events.at(-1)?.type).toBe("run.completed");
    await transport.dispose();
  });

  it("restores a folded reply mapping from AgentKit-only saved history", async () => {
    const threadId = "thread-agentkit-folded-history";
    const continuationMetadata = {
      [AGENT_NATIVE_PROTOCOL_METADATA_KEY]: {
        observability: { interruptedRunId: "run-initial" },
      },
    };
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith(`/threads/${threadId}`)) {
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [],
            agentKit: {
              messages: [
                {
                  id: "assistant-folded-reply",
                  role: "assistant",
                  status: "complete",
                  parts: [{ type: "text", text: "Waiting for approval." }],
                },
              ],
              activeRunIds: ["run-initial"],
              runs: [
                {
                  id: "run-initial",
                  threadId,
                  status: "running",
                  lastSequence: 1,
                  activeMessageId: "assistant-folded-reply",
                },
              ],
            },
          }),
        });
      }
      if (url.includes(`/runs/active?threadId=${threadId}`)) {
        return json({ active: false, status: "idle" });
      }
      return json({ error: "Not found" }, 404);
    });
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
      runtime: resumableNativeRuntime([
        {
          type: "message-start",
          metadata: continuationMetadata,
          message: {
            id: "assistant-continuation-message",
            role: "assistant",
            content: [],
          },
        },
        {
          type: "message-delta",
          metadata: continuationMetadata,
          messageId: "assistant-continuation-message",
          delta: { type: "text", text: "The report is complete." },
        },
        {
          type: "message-done",
          metadata: continuationMetadata,
          message: {
            id: "assistant-continuation-message",
            role: "assistant",
            content: [{ type: "text", text: "The report is complete." }],
          },
        },
        { type: "done", reason: "complete" },
      ]),
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });
    expect(snapshot?.messages.map((message) => message.id)).toContain(
      "assistant-folded-reply",
    );

    const events: AgentEvent[] = [];
    for await (const event of transport.subscribeToRun({
      threadId,
      runId: "run-continuation",
    })) {
      events.push(event);
    }

    expect(
      events.flatMap((event) =>
        (event.type === "message.created" ||
          event.type === "message.completed") &&
        event.message.role === "assistant"
          ? [event.message.id]
          : [],
      ),
    ).toEqual(["assistant-folded-reply", "assistant-folded-reply"]);
    expect(
      events.flatMap((event) =>
        event.type === "message.delta" ? [event.messageId] : [],
      ),
    ).toEqual(["assistant-folded-reply"]);
    await transport.dispose();
  });

  it("preserves distinct assistant message IDs within one run", async () => {
    const threadId = "thread-distinct-assistant-messages";
    const transport = createAgentNativeAgentKitTransport({
      runtime: resumableNativeRuntime([
        {
          type: "message-start",
          message: {
            id: "assistant-tool-step",
            role: "assistant",
            content: [{ type: "text", text: "Calling the tool." }],
          },
        },
        {
          type: "message-done",
          message: {
            id: "assistant-tool-step",
            role: "assistant",
            content: [{ type: "text", text: "Calling the tool." }],
          },
        },
        {
          type: "message-start",
          message: {
            id: "assistant-final-answer",
            role: "assistant",
            content: [{ type: "text", text: "The task is complete." }],
          },
        },
        {
          type: "message-done",
          message: {
            id: "assistant-final-answer",
            role: "assistant",
            content: [{ type: "text", text: "The task is complete." }],
          },
        },
        { type: "done", reason: "complete" },
      ]),
    });
    const events: AgentEvent[] = [];
    for await (const event of transport.subscribeToRun({
      threadId,
      runId: "run-distinct-assistant-messages",
    })) {
      events.push(event);
    }

    expect(
      events.flatMap((event) =>
        event.type === "message.created" && event.message.role === "assistant"
          ? [event.message.id]
          : [],
      ),
    ).toEqual(["assistant-tool-step", "assistant-final-answer"]);
    expect(
      events.flatMap((event) =>
        event.type === "message.completed" && event.message.role === "assistant"
          ? [event.message.id]
          : [],
      ),
    ).toEqual(["assistant-tool-step", "assistant-final-answer"]);
    await transport.dispose();
  });

  it("preserves prefix and final snapshot segments when an exact same-run root is represented", async () => {
    const threadId = "thread-prefix-final-projection";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active"))
          return json({ active: false, status: "idle" });
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "server-run-one",
                  role: "assistant",
                  content: [{ type: "text", text: "Answer complete" }],
                  status: { type: "complete", reason: "stop" },
                  metadata: {
                    runId: "run-one",
                    custom: { foldedRunIds: ["run-one"] },
                  },
                },
              },
            ],
            agentKit: {
              _mergeRootMessages: true,
              events: ["segment-prefix", "segment-final"].map((id, index) => ({
                id: `event-${index}`,
                type: "message.completed",
                sequence: index + 1,
                threadId,
                runId: "run-one",
                occurredAt: "2026-10-11T00:00:00Z",
                message: {
                  id,
                  role: "assistant",
                  status: "complete",
                  parts: [
                    {
                      type: "text",
                      text:
                        id === "segment-prefix" ? "Answer" : "Answer complete",
                    },
                  ],
                },
              })),
              messages: [
                {
                  id: "segment-prefix",
                  role: "assistant",
                  status: "complete",
                  parts: [{ type: "text", text: "Answer" }],
                  metadata: { runId: "run-one" },
                },
                {
                  id: "segment-final",
                  role: "assistant",
                  status: "complete",
                  parts: [{ type: "text", text: "Answer complete" }],
                  metadata: { runId: "run-one" },
                },
              ],
            },
          }),
        });
      }) as typeof fetch,
    });
    try {
      const snapshot = await transport.getThreadSnapshot?.({ threadId });
      expect(snapshot?.messages.map((message) => message.id)).toEqual([
        "segment-prefix",
        "segment-final",
      ]);
      expect(snapshot?.messages.map((message) => message.parts)).toEqual([
        [{ type: "text", text: "Answer" }],
        [{ type: "text", text: "Answer complete" }],
      ]);
    } finally {
      await transport.dispose();
    }
  });

  it("restores a queued image turn kept only at the top level when the snapshot merges root messages", async () => {
    const threadId = "thread-queued-image-root";
    const uploadUrl =
      "https://cdn.example.com/objects/7d3f1a2b-4c5d-4e6f-8a9b-0c1d2e3f4a5b";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active"))
          return json({ active: false, status: "idle" });
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "user-first",
                  role: "user",
                  content: [{ type: "text", text: "First image" }],
                },
              },
              {
                message: {
                  id: "user-queued-image",
                  role: "user",
                  content: [{ type: "text", text: "Queued image" }],
                  attachments: [
                    {
                      type: "image",
                      name: "queued.png",
                      contentType: "image/png",
                      status: { type: "complete" },
                      content: [{ type: "image", image: uploadUrl }],
                    },
                  ],
                },
              },
            ],
            agentKit: {
              _mergeRootMessages: true,
              messages: [
                {
                  id: "user-first",
                  role: "user",
                  parts: [{ type: "text", text: "First image" }],
                },
              ],
            },
          }),
        });
      }) as typeof fetch,
    });
    try {
      const snapshot = await transport.getThreadSnapshot?.({ threadId });
      const queued = snapshot?.messages.find(
        (message) => message.id === "user-queued-image",
      );
      expect(queued?.parts).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ type: "file", url: uploadUrl }),
        ]),
      );
    } finally {
      await transport.dispose();
    }
  });

  it("drops an exact same-run server mirror without collapsing AgentKit messages", async () => {
    const threadId = "thread-server-reply-mirror";
    const runId = "run-server-reply-mirror";
    const assistantMessages = [
      {
        id: "assistant-tool-step",
        role: "assistant" as const,
        status: "complete" as const,
        parts: [{ type: "text" as const, text: "Calling the tool." }],
      },
      {
        id: "assistant-final-answer",
        role: "assistant" as const,
        status: "complete" as const,
        parts: [{ type: "text" as const, text: "The task is complete." }],
      },
    ];
    const events = assistantMessages.flatMap((message, index) => {
      const sequence = index * 2 + 1;
      const base = {
        threadId,
        runId,
        occurredAt: `2026-10-01T00:00:0${sequence}Z`,
      };
      return [
        {
          ...base,
          id: `${runId}:${sequence}`,
          sequence,
          type: "message.created" as const,
          message,
        },
        {
          ...base,
          id: `${runId}:${sequence + 1}`,
          sequence: sequence + 1,
          type: "message.completed" as const,
          message,
        },
      ];
    });

    const loadMessages = async (
      rootText: string,
      rootToolCallResult: unknown = { message: "Hello, AgentKit Browser!" },
      rootReasoning = false,
      snapshotFinalStatus: "complete" | "streaming" = "complete",
    ) => {
      const snapshotAssistantMessages = assistantMessages.map((message) =>
        message.id === "assistant-final-answer"
          ? { ...message, status: snapshotFinalStatus }
          : message,
      );
      const transport = createAgentNativeAgentKitTransport({
        apiUrl: "/_agent-native/agent-chat",
        fetch: vi.fn(async (input: string | URL | Request) => {
          const url = String(input);
          if (url.endsWith(`/threads/${threadId}`)) {
            return json({
              id: threadId,
              threadData: JSON.stringify({
                messages: [
                  {
                    message: {
                      id: `server-${runId}`,
                      role: "assistant",
                      content: [
                        ...(rootReasoning
                          ? [{ type: "reasoning", text: "Stored rationale." }]
                          : []),
                        {
                          type: "tool-call",
                          toolCallId: "call-hello",
                          toolName: "hello",
                          args: { name: "AgentKit Browser" },
                          result: rootToolCallResult,
                        },
                        { type: "text", text: rootText },
                      ],
                      status: { type: "complete", reason: "stop" },
                      metadata: {
                        runId,
                        custom: { foldedRunIds: [runId] },
                      },
                    },
                  },
                ],
                agentKit: {
                  messages: snapshotAssistantMessages,
                  toolCalls: [
                    {
                      id: "call-hello",
                      name: "hello",
                      input: { name: "AgentKit Browser" },
                      output: { message: "Hello, AgentKit Browser!" },
                      status: "completed",
                      runId,
                      messageId: "assistant-final-answer",
                    },
                  ],
                  events,
                  _mergeRootMessages: true,
                },
              }),
            });
          }
          if (url.includes(`/runs/active?threadId=${threadId}`)) {
            return json({ active: false, status: "idle" });
          }
          return json({ error: "Not found" }, 404);
        }) as typeof fetch,
      });
      const snapshot = await transport.getThreadSnapshot?.({ threadId });
      await transport.dispose();
      return {
        messageIds: snapshot?.messages.map((message) => message.id),
        toolCallIds: snapshot?.toolCalls.map((toolCall) => toolCall.id),
        ...(rootReasoning
          ? {
              reasoningByMessage: snapshot?.messages.map((message) => ({
                id: message.id,
                text: message.parts
                  .filter((part) => part.type === "reasoning")
                  .map((part) => part.text)
                  .join(""),
              })),
              statusByMessage: snapshot?.messages.map((message) => ({
                id: message.id,
                status: message.status,
              })),
            }
          : {}),
      };
    };

    await expect(loadMessages("The task is complete.")).resolves.toEqual({
      messageIds: ["assistant-tool-step", "assistant-final-answer"],
      toolCallIds: ["call-hello"],
    });
    await expect(
      loadMessages("A different durable response."),
    ).resolves.toEqual({
      messageIds: [
        `server-${runId}`,
        "assistant-tool-step",
        "assistant-final-answer",
      ],
      toolCallIds: ["call-hello"],
    });
    await expect(
      loadMessages("The task is complete. Additional details follow."),
    ).resolves.toEqual({
      messageIds: [
        `server-${runId}`,
        "assistant-tool-step",
        "assistant-final-answer",
      ],
      toolCallIds: ["call-hello"],
    });
    // The stored root keeps the model-facing result text; the snapshot output
    // is the structured result. The same call must still count as mirrored.
    await expect(
      loadMessages(
        "The task is complete.",
        JSON.stringify(
          { message: "Hello, AgentKit Browser!", detail: "model-only" },
          null,
          2,
        ),
      ),
    ).resolves.toEqual({
      messageIds: ["assistant-tool-step", "assistant-final-answer"],
      toolCallIds: ["call-hello"],
    });
    await expect(
      loadMessages("The task is complete.", undefined, true, "streaming"),
    ).resolves.toEqual({
      messageIds: ["assistant-tool-step", "assistant-final-answer"],
      toolCallIds: ["call-hello"],
      reasoningByMessage: [
        { id: "assistant-tool-step", text: "" },
        { id: "assistant-final-answer", text: "Stored rationale." },
      ],
      statusByMessage: [
        { id: "assistant-tool-step", status: "complete" },
        { id: "assistant-final-answer", status: "complete" },
      ],
    });
  });

  it("restores reasoning from a durable assistant mirror without duplicating the reply", async () => {
    const threadId = "thread-reasoning-mirror";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.endsWith(`/threads/${threadId}`)) {
          return json({
            id: threadId,
            threadData: JSON.stringify({
              messages: [
                {
                  message: {
                    id: "server-run-1",
                    role: "assistant",
                    content: [
                      { type: "reasoning", text: "Stored rationale." },
                      { type: "text", text: "Done." },
                    ],
                    status: { type: "complete", reason: "stop" },
                    metadata: { runId: "run-1" },
                  },
                },
              ],
              agentKit: {
                messages: [
                  {
                    id: "assistant-1",
                    role: "assistant",
                    status: "complete",
                    parts: [{ type: "text", text: "Done." }],
                    metadata: { runId: "run-1" },
                  },
                ],
              },
            }),
          });
        }
        if (url.includes(`/runs/active?threadId=${threadId}`)) {
          return json({ active: false, status: "idle" });
        }
        return json({ error: "Not found" }, 404);
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages).toMatchObject([
      {
        id: "assistant-1",
        parts: [
          { type: "reasoning", text: "Stored rationale." },
          { type: "text", text: "Done." },
        ],
      },
    ]);
    await transport.dispose();
  });

  it("names the tool calls each restored reasoning part introduced", async () => {
    const threadId = "thread-reasoning-tool-order";
    const toolCall = (toolCallId: string) => ({
      type: "tool-call",
      toolCallId,
      toolName: "web-search",
      args: { query: toolCallId },
      result: "ok",
    });
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.endsWith(`/threads/${threadId}`)) {
          return json({
            id: threadId,
            threadData: JSON.stringify({
              messages: [
                {
                  message: {
                    id: "server-run-1",
                    role: "assistant",
                    content: [
                      toolCall("call-before"),
                      { type: "reasoning", text: "**Searching** first." },
                      toolCall("call-1"),
                      toolCall("call-2"),
                      { type: "reasoning", text: "**Reading** next." },
                      { type: "reasoning", text: "**Reading** pages." },
                      toolCall("call-3"),
                      { type: "reasoning", text: "**Answering**." },
                      { type: "text", text: "Done." },
                    ],
                    status: { type: "complete", reason: "stop" },
                    metadata: { runId: "run-1" },
                  },
                },
              ],
              agentKit: {
                messages: [
                  {
                    id: "assistant-1",
                    role: "assistant",
                    status: "complete",
                    parts: [{ type: "text", text: "Done." }],
                    metadata: { runId: "run-1" },
                  },
                ],
              },
            }),
          });
        }
        if (url.includes(`/runs/active?threadId=${threadId}`)) {
          return json({ active: false, status: "idle" });
        }
        return json({ error: "Not found" }, 404);
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(
      snapshot?.messages[0]?.parts.filter((part) => part.type === "reasoning"),
    ).toEqual([
      {
        type: "reasoning",
        text: "**Searching** first.",
        visibility: "summary",
        toolCallIds: ["call-1", "call-2"],
      },
      { type: "reasoning", text: "**Reading** next.", visibility: "summary" },
      {
        type: "reasoning",
        text: "**Reading** pages.",
        visibility: "summary",
        toolCallIds: ["call-3"],
      },
      { type: "reasoning", text: "**Answering**.", visibility: "summary" },
    ]);
    await transport.dispose();
  });

  it.each([
    {
      case: "attributed",
      messageStatus: "streaming",
      messageRunId: "run-replay",
    },
    {
      case: "attributed",
      messageStatus: "complete",
      messageRunId: "run-replay",
    },
    {
      case: "unattributed",
      messageStatus: "streaming",
      messageRunId: undefined,
    },
  ] as const)(
    "rebuilds a $messageStatus assistant once during $case active replay",
    async ({ messageStatus, messageRunId }) => {
      const threadId = "thread-partial-assistant-replay";
      const requestUrls: string[] = [];
      const fetcher = vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        requestUrls.push(url);
        if (url.endsWith(`/threads/${threadId}`)) {
          return json({
            id: threadId,
            threadData: JSON.stringify({
              messages: [],
              agentKit: {
                messages: [
                  {
                    id:
                      messageStatus === "complete"
                        ? "server-run-replay"
                        : "assistant-partial",
                    role: "assistant",
                    status: messageStatus,
                    parts: [{ type: "text", text: "Slow stream" }],
                    ...(messageRunId
                      ? { metadata: { runId: messageRunId } }
                      : {}),
                  },
                ],
              },
            }),
          });
        }
        if (url.includes(`/runs/active?threadId=${threadId}`)) {
          return json({ active: true, status: "running", runId: "run-replay" });
        }
        if (url.includes("/runs/latest?") && url.includes("runId=run-replay")) {
          return json({
            runId: "run-replay",
            turnId: "turn-replay",
            status: "running",
          });
        }
        if (url.endsWith("/runs/run-replay/events?after=0")) {
          const stream = [
            { type: "text", text: "Slow stream", seq: 1 },
            { type: "text", text: " resumed after reload.", seq: 2 },
            { type: "done", seq: 3 },
          ]
            .map((event) => `data: ${JSON.stringify(event)}\n\n`)
            .join("");
          return new Response(stream, {
            headers: { "content-type": "text/event-stream" },
          });
        }
        return json({ error: "Not found" }, 404);
      }) as typeof fetch;
      const transport = createAgentNativeAgentKitTransport({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher,
        runtime: createAgentNativeChatRuntime({
          apiUrl: "/_agent-native/agent-chat",
          fetch: fetcher,
        }),
      });
      const client = new AgentKitClient({ transport });

      await client.loadThread(threadId);
      await vi.waitFor(() =>
        expect(client.getThread(threadId).runs["run-replay"]?.status).toBe(
          "completed",
        ),
      );
      expect(client.getThread(threadId).runs["run-replay"]).toMatchObject({
        status: "completed",
      });

      expect(requestUrls).toContain(
        "/_agent-native/agent-chat/runs/run-replay/events?after=0",
      );
      const assistantMessages = client
        .getThread(threadId)
        .messages.filter((message) => message.role === "assistant");
      expect(assistantMessages).toHaveLength(1);
      expect(assistantMessages[0]?.parts).toEqual([
        { type: "text", text: "Slow stream resumed after reload." },
      ]);

      await client.shutdown();
      await transport.dispose();
    },
  );

  it("keeps a prior assistant projection when another run replays from sequence zero", async () => {
    const threadId = "thread-prior-assistant-replay";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: true, status: "running", runId: "run-new" });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "server-prior-assistant",
                  role: "assistant",
                  content: [{ type: "text", text: "Prior answer" }],
                  status: { type: "complete" },
                  metadata: { runId: "run-prior" },
                },
              },
            ],
            agentKit: {
              messages: [
                {
                  id: "snapshot-prior-assistant",
                  role: "assistant",
                  status: "streaming",
                  parts: [{ type: "text", text: "Prior answer" }],
                  metadata: { runId: "run-prior" },
                },
              ],
            },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages.map((message) => message.id)).toEqual([
      "snapshot-prior-assistant",
    ]);
    await transport.dispose();
  });

  it("drops only the replayed run's saved events so its replay starts at sequence zero", async () => {
    const threadId = "thread-running-replay-events";
    const event = (runId: string, sequence: number) => ({
      id: `${runId}:${sequence}`,
      threadId,
      runId,
      sequence,
      occurredAt: "2026-01-01T00:00:00.000Z",
      type: "run.status",
      status: "running",
    });
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: true, status: "running", runId: "run-live" });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [],
            agentKit: {
              messages: [],
              events: [event("run-prior", 1), event("run-live", 1)],
            },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.events?.map((saved) => saved.id)).toEqual(["run-prior:1"]);
    expect(snapshot?.runs?.find((run) => run.id === "run-live")).toMatchObject({
      lastSequence: 0,
    });
    await transport.dispose();
  });

  it("clears partial projections for paused runs replayed from sequence zero", async () => {
    for (const status of ["awaiting_approval", "awaiting_input"] as const) {
      const threadId = `thread-${status}-replay`;
      const runId = `run-${status}`;
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) => {
          if (String(input).includes("/runs/active")) {
            return json({ active: true, status, runId });
          }
          return json({
            id: threadId,
            threadData: JSON.stringify({
              messages: [],
              agentKit: {
                messages: [
                  {
                    id: "assistant-partial",
                    role: "assistant",
                    status: "streaming",
                    parts: [
                      { type: "text", text: "Partial approval response" },
                    ],
                    metadata: { runId },
                  },
                ],
              },
            }),
          });
        }) as typeof fetch,
      });

      const snapshot = await transport.getThreadSnapshot?.({ threadId });

      expect(snapshot?.activeRunIds).toContain(runId);
      expect(snapshot?.messages.map((message) => message.id)).not.toContain(
        "assistant-partial",
      );
      await transport.dispose();
    }
  });

  it("preserves run_timeout failures without ending a pending redispatch", async () => {
    for (const awaitingRedispatch of [false, true]) {
      const threadId = `thread-timeout-${awaitingRedispatch}`;
      const runId = `run-timeout-${awaitingRedispatch}`;
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) => {
          if (String(input).includes("/runs/active")) {
            return json({
              active: true,
              status: "completed",
              runId,
              terminalReason: "run_timeout",
              awaitingRedispatch,
            });
          }
          return json({
            id: threadId,
            threadData: JSON.stringify({
              messages: awaitingRedispatch
                ? [
                    {
                      message: {
                        id: "assistant-continuation-chunk",
                        role: "assistant",
                        content: [{ type: "text", text: "Partial response" }],
                        status: { type: "complete" },
                        metadata: {
                          runId,
                          custom: {
                            continued: true,
                            foldedRunIds: [runId],
                          },
                        },
                      },
                    },
                  ]
                : [],
              agentKit: { messages: [] },
            }),
          });
        }) as typeof fetch,
      });

      const snapshot = await transport.getThreadSnapshot?.({ threadId });

      expect(snapshot?.runs?.find((run) => run.id === runId)?.status).toBe(
        awaitingRedispatch ? "running" : "failed",
      );
      if (awaitingRedispatch) {
        expect(snapshot?.activeRunIds).toContain(runId);
      } else {
        expect(
          snapshot?.runs?.find((run) => run.id === runId)?.error,
        ).toMatchObject({
          code: "run_timeout",
          retryable: true,
        });
        expect(snapshot?.activeRunIds).not.toContain(runId);
      }
      await transport.dispose();
    }
  });

  it.each(["loop_limit", "max_tokens", "stream_ended"] as const)(
    "restores legacy truncated run status for %s",
    async (terminalReason) => {
      const threadId = `thread-truncated-${terminalReason}`;
      const runId = `run-truncated-${terminalReason}`;
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) => {
          if (String(input).includes("/runs/active")) {
            return json({
              active: true,
              status: "completed",
              runId,
              terminalReason,
            });
          }
          return json({
            id: threadId,
            threadData: JSON.stringify({
              messages: [],
              agentKit: { messages: [] },
            }),
          });
        }) as typeof fetch,
      });

      const snapshot = await transport.getThreadSnapshot?.({ threadId });

      expect(snapshot?.runs).toContainEqual(
        expect.objectContaining({
          id: runId,
          status: "failed",
          error: expect.objectContaining({ code: terminalReason }),
        }),
      );
      await transport.dispose();
    },
  );

  it("discovers active runs with the default Agent-Native runtime", async () => {
    const requestUrls: string[] = [];
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      requestUrls.push(url);
      if (url.endsWith("/threads/thread-default-runtime")) {
        return json({
          id: "thread-default-runtime",
          threadData: JSON.stringify({
            messages: [],
            agentKit: { messages: [] },
          }),
        });
      }
      if (url.includes("/runs/active?threadId=thread-default-runtime")) {
        return json({ active: true, status: "running", runId: "run-default" });
      }
      return json({ error: "Not found" }, 404);
    });
    const transport = createAgentNativeAgentKitTransport({
      fetch: fetcher as typeof fetch,
      runtime: createAgentNativeChatRuntime({
        fetch: fetcher as typeof fetch,
      }),
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-default-runtime",
    });

    expect(requestUrls).toContain(
      "/_agent-native/agent-chat/runs/active?threadId=thread-default-runtime",
    );
    expect(snapshot?.activeRunIds).toContain("run-default");
    await transport.dispose();
  });

  it("preserves a paused protocol run when Core reports the turn as terminal", async () => {
    const threadId = "thread-active-runtime-alias";
    let approvalPending = true;
    async function* approvalEvents(): AsyncIterable<AgentChatRuntimeKnownEvent> {
      yield {
        type: "approval-request",
        approvalId: "approval-1",
        toolCallId: "tool-1",
        toolName: "publish",
        message: "Publish the release?",
      };
      yield { type: "done", reason: "tool-use" };
    }
    async function* completionEvents(): AsyncIterable<AgentChatRuntimeKnownEvent> {
      yield { type: "done", reason: "complete" };
    }
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith(`/threads/${threadId}`)) {
        return json({
          id: threadId,
          threadData: JSON.stringify({ messages: [], agentKit: {} }),
        });
      }
      if (url.includes(`/runs/active?threadId=${threadId}`)) {
        return approvalPending
          ? json({
              active: false,
              status: "completed",
              runId: "runtime-before-approval",
            })
          : json({
              active: true,
              status: "running",
              runId: "runtime-after-approval",
            });
      }
      return json({ error: "Not found" }, 404);
    });
    const runtime = createAgentNativeChatRuntime({
      fetch: fetcher as typeof fetch,
    });
    runtime.createSession = async () => ({
      id: threadId,
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-before-approval",
        runId: "runtime-before-approval",
        sessionId: threadId,
        events: approvalEvents(),
      }),
      continueTurn: async () => ({
        id: "turn-after-approval",
        runId: "runtime-after-approval",
        sessionId: threadId,
        events: completionEvents(),
      }),
    });
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
      runtime,
      adapter: { createId: () => "protocol-after-approval" },
    });
    const { runId } = await transport.startRun({
      threadId,
      messages: [
        {
          id: "user-1",
          role: "user",
          parts: [{ type: "text", text: "Publish it" }],
        },
      ],
    });
    const initialIterator = transport
      .subscribeToRun({ threadId, runId })
      [Symbol.asyncIterator]();
    while (true) {
      const next = await initialIterator.next();
      expect(next.done).toBe(false);
      if (next.value?.type === "approval.requested") break;
    }
    const pausedSnapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(pausedSnapshot?.runs).toContainEqual(
      expect.objectContaining({
        id: runId,
        status: "awaiting_approval",
      }),
    );
    expect(pausedSnapshot?.activeRunIds).toContain(runId);
    approvalPending = false;
    const resumed = await transport.resumeRun?.({
      threadId,
      runId,
      resume: [
        resumeEntryFromApproval({
          approvalId: "approval-1",
          response: { decision: "approve" },
        }),
      ],
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(resumed?.runId).toBe("protocol-after-approval");
    expect(snapshot?.activeRunIds).toEqual(["protocol-after-approval"]);
    await initialIterator.return?.();
    await transport.dispose();
  });

  it("does not discover server runs for a custom runtime", async () => {
    const requestUrls: string[] = [];
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      requestUrls.push(url);
      if (url.endsWith("/threads/thread-custom-runtime")) {
        return json({
          id: "thread-custom-runtime",
          threadData: JSON.stringify({
            messages: [],
            agentKit: { messages: [] },
          }),
        });
      }
      return json({ error: "Not found" }, 404);
    });
    const transport = createAgentNativeAgentKitTransport({
      fetch: fetcher as typeof fetch,
      runtime: createHttpAgentChatRuntime({
        kind: "agent-native",
        endpoint: "/external-agent-chat",
        fetch: fetcher as typeof fetch,
      }),
    });

    await transport.getThreadSnapshot?.({
      threadId: "thread-custom-runtime",
    });

    expect(requestUrls.some((url) => url.includes("/runs/active"))).toBe(false);
    await transport.dispose();
  });

  it.each([
    { status: "completed", storedFailure: false },
    { status: "failed", storedFailure: false },
    { status: "cancelled", storedFailure: false },
    { status: "failed", storedFailure: true },
  ] as const)(
    "restores the terminal reply when $status follows an older thread snapshot (stored failure: $storedFailure)",
    async ({ status, storedFailure }) => {
      const threadId = `thread-terminal-race-${status}`;
      const serverStatus =
        status === "failed"
          ? "errored"
          : status === "cancelled"
            ? "aborted"
            : status;
      let releaseSnapshot!: () => void;
      let snapshotRead!: () => void;
      const snapshotGate = new Promise<void>((resolve) => {
        releaseSnapshot = resolve;
      });
      const snapshotCaptured = new Promise<void>((resolve) => {
        snapshotRead = resolve;
      });
      let savedMessages = [
        {
          message: {
            id: "user-1",
            role: "user",
            content: [{ type: "text", text: "Hello" }],
            metadata: {
              custom: {
                submittedRunId: "run-terminal",
              },
            },
          },
        },
      ];
      const fetcher = vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.endsWith(`/threads/${threadId}`)) {
          const captured = JSON.stringify({
            messages: savedMessages,
            agentKit: {
              messages: [],
              ...(storedFailure
                ? {
                    runs: [
                      {
                        id: "run-terminal",
                        threadId,
                        status: "failed",
                        lastSequence: 0,
                        error: { code: "runtime_error", message: "Run failed" },
                      },
                    ],
                  }
                : {}),
            },
          });
          snapshotRead();
          await snapshotGate;
          return json({
            id: threadId,
            threadData: captured,
            runLifecycles: {
              queriedRunIds: ["run-terminal"],
              runs: [
                {
                  id: "run-terminal",
                  status: storedFailure ? "errored" : "running",
                  startedAt: 1000,
                  completedAt: null,
                  errorCode: null,
                  abortReason: null,
                  terminalReason: null,
                },
              ],
            },
          });
        }
        if (url.includes(`/runs/active?threadId=${threadId}`)) {
          return json({
            active: false,
            status: serverStatus,
            runId: "run-terminal",
            ...(status === "cancelled" ? { terminalReason: "user" } : {}),
          });
        }
        if (
          url.includes("/runs/latest?") &&
          url.includes("runId=run-terminal")
        ) {
          return json({
            runId: "run-terminal",
            turnId: "turn-terminal",
            status: serverStatus,
            ...(status === "cancelled" ? { terminalReason: "user" } : {}),
          });
        }
        if (url.endsWith("/runs/run-terminal/events?after=0")) {
          const stream = [
            { type: "text", text: "Terminal reply", seq: 1 },
            ...(status === "failed"
              ? [{ type: "error", error: "Run failed", seq: 2 }]
              : []),
            {
              type: "done",
              reason:
                status === "cancelled"
                  ? "user"
                  : status === "failed"
                    ? "error"
                    : "complete",
              seq: status === "failed" ? 3 : 2,
            },
          ]
            .map((event) => `data: ${JSON.stringify(event)}\n\n`)
            .join("");
          return new Response(stream, {
            headers: { "content-type": "text/event-stream" },
          });
        }
        return json({ error: "Not found" }, 404);
      }) as typeof fetch;
      const transport = createAgentNativeAgentKitTransport({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher,
        runtime: createAgentNativeChatRuntime({
          apiUrl: "/_agent-native/agent-chat",
          fetch: fetcher,
        }),
      });
      const client = new AgentKitClient({ transport });
      const loading = client.loadThread(threadId);
      await snapshotCaptured;
      releaseSnapshot();
      await loading;
      savedMessages = [
        ...savedMessages,
        {
          message: {
            id: "assistant-1",
            role: "assistant",
            content: [{ type: "text", text: "Terminal reply" }],
            metadata: {
              custom: {
                submittedRunId: "run-terminal",
                submittedTurnId: "turn-terminal",
              },
            },
          },
        },
      ];
      expect(
        client
          .getThread(threadId)
          .messages.filter((message) => message.role === "assistant")
          .map((message) => message.parts),
      ).toEqual([[{ type: "text", text: "Terminal reply" }]]);
      expect(client.getThread(threadId).runs["run-terminal"]?.status).toBe(
        status,
      );
      expect(
        vi
          .mocked(fetcher)
          .mock.calls.some(([input]) =>
            String(input).endsWith("/runs/run-terminal/events?after=0"),
          ),
      ).toBe(true);
      await client.shutdown();
      await transport.dispose();
    },
  );

  it.each([
    {
      name: "completed",
      status: "completed",
      storedLifecycle: { status: "running" },
      expectedErrorCode: undefined,
    },
    {
      name: "failed",
      status: "failed",
      storedLifecycle: { status: "running" },
      expectedErrorCode: "run_failed",
    },
    {
      name: "cancelled",
      status: "cancelled",
      storedLifecycle: { status: "running" },
      expectedErrorCode: undefined,
    },
    {
      name: "failed with a richer stored failure",
      status: "failed",
      storedLifecycle: { status: "errored", errorCode: "provider_overloaded" },
      expectedErrorCode: "provider_overloaded",
    },
  ] as const)(
    "keeps the newer $name terminal run when the thread read still reported it running",
    async ({ status, storedLifecycle, expectedErrorCode }) => {
      const threadId = `thread-lifecycle-race-${status}`;
      const serverStatus =
        status === "failed"
          ? "errored"
          : status === "cancelled"
            ? "aborted"
            : status;
      const fetcher = vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.endsWith(`/threads/${threadId}`)) {
          return json({
            id: threadId,
            threadData: JSON.stringify({
              messages: [
                {
                  message: {
                    id: "user-1",
                    role: "user",
                    content: [{ type: "text", text: "Hello" }],
                    metadata: { custom: { submittedRunId: "run-terminal" } },
                  },
                },
              ],
              agentKit: {
                messages: [],
                runs: [
                  {
                    id: "run-terminal",
                    threadId,
                    status: "running",
                    lastSequence: 0,
                  },
                ],
              },
            }),
            runLifecycles: {
              queriedRunIds: ["run-terminal"],
              runs: [
                {
                  id: "run-terminal",
                  startedAt: 1000,
                  completedAt: null,
                  errorCode: null,
                  abortReason: null,
                  terminalReason: null,
                  ...storedLifecycle,
                },
              ],
            },
          });
        }
        if (url.includes(`/runs/active?threadId=${threadId}`)) {
          return json({
            active: false,
            status: serverStatus,
            runId: "run-terminal",
            ...(status === "cancelled" ? { terminalReason: "user" } : {}),
          });
        }
        if (url.includes("/runs/latest?")) {
          return json({
            runId: "run-terminal",
            turnId: "turn-terminal",
            status: serverStatus,
            ...(status === "cancelled" ? { terminalReason: "user" } : {}),
          });
        }
        if (url.endsWith("/runs/run-terminal/events?after=0")) {
          const stream = [
            { type: "text", text: "Terminal reply", seq: 1 },
            ...(status === "failed"
              ? [{ type: "error", error: "Run failed", seq: 2 }]
              : []),
            {
              type: "done",
              reason:
                status === "cancelled"
                  ? "user"
                  : status === "failed"
                    ? "error"
                    : "complete",
              seq: status === "failed" ? 3 : 2,
            },
          ]
            .map((event) => `data: ${JSON.stringify(event)}\n\n`)
            .join("");
          return new Response(stream, {
            headers: { "content-type": "text/event-stream" },
          });
        }
        return json({ error: "Not found" }, 404);
      }) as typeof fetch;
      const transport = createAgentNativeAgentKitTransport({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher,
        runtime: createAgentNativeChatRuntime({
          apiUrl: "/_agent-native/agent-chat",
          fetch: fetcher,
        }),
      });
      const snapshot = await transport.getThreadSnapshot?.({ threadId });
      const run = snapshot?.runs?.find((entry) => entry.id === "run-terminal");
      expect(run?.status).toBe(status);
      expect(run?.error?.code).toBe(expectedErrorCode);
      expect(snapshot?.activeRunIds).toEqual([]);
      expect(
        snapshot?.messages
          .filter((message) => message.role === "assistant")
          .map((message) => message.parts),
      ).toEqual([[{ type: "text", text: "Terminal reply" }]]);
      await transport.dispose();
    },
  );

  it.each([
    { lifecycleCode: null, expectedCode: "quota_exceeded" },
    {
      lifecycleCode: "provider_overloaded",
      expectedCode: "provider_overloaded",
    },
  ] as const)(
    "keeps a saved failure's message and retryability when the lifecycle row says errored with code $lifecycleCode",
    async ({ lifecycleCode, expectedCode }) => {
      const threadId = "thread-lifecycle-saved-failure";
      const fetcher = vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.endsWith(`/threads/${threadId}`)) {
          return json({
            id: threadId,
            threadData: JSON.stringify({
              messages: [
                {
                  message: {
                    id: "user-1",
                    role: "user",
                    content: [{ type: "text", text: "Hello" }],
                    metadata: { custom: { submittedRunId: "run-terminal" } },
                  },
                },
                {
                  message: {
                    id: "assistant-1",
                    role: "assistant",
                    content: [{ type: "text", text: "Partial" }],
                    status: { type: "incomplete", reason: "error" },
                    metadata: {
                      runId: "run-terminal",
                      custom: {
                        runError: {
                          message: "Quota exceeded",
                          errorCode: "quota_exceeded",
                          recoverable: true,
                        },
                      },
                    },
                  },
                },
              ],
              agentKit: {
                messages: [],
                runs: [
                  {
                    id: "run-terminal",
                    threadId,
                    status: "running",
                    lastSequence: 0,
                  },
                ],
              },
            }),
            runLifecycles: {
              queriedRunIds: ["run-terminal"],
              runs: [
                {
                  id: "run-terminal",
                  status: "errored",
                  startedAt: 1000,
                  completedAt: 2000,
                  errorCode: lifecycleCode,
                  abortReason: null,
                  terminalReason: null,
                },
              ],
            },
          });
        }
        if (url.includes(`/runs/active?threadId=${threadId}`)) {
          return json({
            active: false,
            status: "errored",
            runId: "run-terminal",
          });
        }
        return json({ error: "Not found" }, 404);
      }) as typeof fetch;
      const transport = createAgentNativeAgentKitTransport({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher,
        runtime: createAgentNativeChatRuntime({
          apiUrl: "/_agent-native/agent-chat",
          fetch: fetcher,
        }),
      });
      const snapshot = await transport.getThreadSnapshot?.({ threadId });
      const run = snapshot?.runs?.find((entry) => entry.id === "run-terminal");
      expect(run?.status).toBe("failed");
      expect(run?.error).toMatchObject({
        code: expectedCode,
        message: "Quota exceeded",
        retryable: true,
      });
      await transport.dispose();
    },
  );

  it("restores a terminal reply longer than the retained event window", async () => {
    const threadId = "thread-terminal-long-reply";
    const chunkCount = 1_500;
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith(`/threads/${threadId}`)) {
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "user-1",
                  role: "user",
                  content: [{ type: "text", text: "Hello" }],
                  metadata: { custom: { submittedRunId: "run-terminal" } },
                },
              },
            ],
            agentKit: { messages: [] },
          }),
        });
      }
      if (url.includes(`/runs/active?threadId=${threadId}`)) {
        return json({
          active: false,
          status: "completed",
          runId: "run-terminal",
        });
      }
      if (url.includes("/runs/latest?")) {
        return json({
          runId: "run-terminal",
          turnId: "turn-terminal",
          status: "completed",
        });
      }
      if (url.endsWith("/runs/run-terminal/events?after=0")) {
        const stream = [
          ...Array.from({ length: chunkCount }, (_, index) => ({
            type: "text",
            text: "x",
            seq: index + 1,
          })),
          { type: "done", reason: "complete", seq: chunkCount + 1 },
        ]
          .map((event) => `data: ${JSON.stringify(event)}\n\n`)
          .join("");
        return new Response(stream, {
          headers: { "content-type": "text/event-stream" },
        });
      }
      return json({ error: "Not found" }, 404);
    }) as typeof fetch;
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher,
      runtime: createAgentNativeChatRuntime({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher,
      }),
    });
    const snapshot = await transport.getThreadSnapshot?.({ threadId });
    expect(
      snapshot?.messages
        .filter((message) => message.role === "assistant")
        .map((message) => message.parts),
    ).toEqual([[{ type: "text", text: "x".repeat(chunkCount) }]]);
    await transport.dispose();
  });

  it("replays a completed run whose saved reply is only an incomplete prefix", async () => {
    const threadId = "thread-terminal-incomplete-prefix";
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith(`/threads/${threadId}`)) {
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "user-1",
                  role: "user",
                  content: [{ type: "text", text: "Hello" }],
                  metadata: { custom: { submittedRunId: "run-terminal" } },
                },
              },
              {
                message: {
                  id: "assistant-prefix",
                  role: "assistant",
                  content: [{ type: "text", text: "Terminal" }],
                  status: { type: "incomplete", reason: "error" },
                  metadata: { runId: "run-terminal" },
                },
              },
            ],
            agentKit: { messages: [] },
          }),
        });
      }
      if (url.includes(`/runs/active?threadId=${threadId}`)) {
        return json({
          active: false,
          status: "completed",
          runId: "run-terminal",
        });
      }
      if (url.includes("/runs/latest?")) {
        return json({
          runId: "run-terminal",
          turnId: "turn-terminal",
          status: "completed",
        });
      }
      if (url.endsWith("/runs/run-terminal/events?after=0")) {
        const stream = [
          { type: "text", text: "Terminal", seq: 1 },
          { type: "text", text: " reply", seq: 2 },
          { type: "done", reason: "complete", seq: 3 },
        ]
          .map((event) => `data: ${JSON.stringify(event)}\n\n`)
          .join("");
        return new Response(stream, {
          headers: { "content-type": "text/event-stream" },
        });
      }
      return json({ error: "Not found" }, 404);
    }) as typeof fetch;
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher,
      runtime: createAgentNativeChatRuntime({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher,
      }),
    });
    const snapshot = await transport.getThreadSnapshot?.({ threadId });
    expect(
      snapshot?.messages
        .filter((message) => message.role === "assistant")
        .map((message) => message.parts),
    ).toEqual([[{ type: "text", text: "Terminal reply" }]]);
    await transport.dispose();
  });

  it.each([
    {
      name: "restores the full reply when durable events are available",
      durableEvents: true,
      expected: { reply: [[{ type: "text", text: "abcdefghijkl" }]] },
    },
    {
      name: "fails explicitly when no durable source can supply the trimmed prefix",
      durableEvents: false,
      expected: { error: expect.any(String) },
    },
  ])(
    "$name after this adapter retained the finished run with a trimmed prefix",
    async ({ durableEvents, expected }) => {
      const threadId = "thread-terminal-trimmed-retained";
      const chunkCount = 12;
      const events = [
        ...Array.from({ length: chunkCount }, (_, index) => ({
          type: "text",
          text: String.fromCharCode(97 + index),
          seq: index + 1,
        })),
        { type: "done", reason: "complete", seq: chunkCount + 1 },
      ];
      const sse = () =>
        new Response(
          events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""),
          {
            headers: {
              "content-type": "text/event-stream",
              "X-Run-Id": "run-terminal",
            },
          },
        );
      const fetcher = vi.fn(
        async (input: string | URL | Request, init?: RequestInit) => {
          const url = String(input);
          if (url.includes("/_agent-native/agent-engine/status")) {
            return json({ configured: true, chatEligible: true });
          }
          if (url.endsWith(`/threads/${threadId}`)) {
            return json({
              id: threadId,
              threadData: JSON.stringify({
                messages: [
                  {
                    message: {
                      id: "user-1",
                      role: "user",
                      content: [{ type: "text", text: "Hello" }],
                      metadata: { custom: { submittedRunId: "run-terminal" } },
                    },
                  },
                  {
                    message: {
                      id: "assistant-prefix",
                      role: "assistant",
                      content: [{ type: "text", text: "abc" }],
                      status: { type: "incomplete", reason: "error" },
                      metadata: { runId: "run-terminal" },
                    },
                  },
                ],
                agentKit: { messages: [] },
              }),
            });
          }
          if (url.includes(`/runs/active?threadId=${threadId}`)) {
            return json({
              active: false,
              status: "completed",
              runId: "run-terminal",
            });
          }
          if (url.includes("/runs/latest?")) {
            return json({
              runId: "run-terminal",
              turnId: "turn-terminal",
              status: "completed",
            });
          }
          if (
            init?.method === "POST" ||
            (durableEvents && url.endsWith("/runs/run-terminal/events?after=0"))
          ) {
            return sse();
          }
          return json({ error: "Not found" }, 404);
        },
      ) as typeof fetch;
      const transport = createAgentNativeAgentKitTransport({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher,
        adapter: { maxRetainedEvents: 3 },
        runtime: createAgentNativeChatRuntime({
          apiUrl: "/_agent-native/agent-chat",
          fetch: fetcher,
        }),
      });
      const { runId } = await transport.startRun({
        threadId,
        messages: [
          {
            id: "user-1",
            role: "user",
            parts: [{ type: "text", text: "Hello" }],
          },
        ],
      });
      const delivered: unknown[] = [];
      for await (const event of transport.subscribeToRun({
        threadId,
        runId,
      })) {
        delivered.push(event);
      }
      expect(delivered.length).toBeGreaterThan(3);
      const outcome = await Promise.resolve(
        transport.getThreadSnapshot?.({ threadId }),
      ).then(
        (snapshot) => ({
          reply: snapshot?.messages
            .filter((message) => message.role === "assistant")
            .map((message) => message.parts),
        }),
        (error: unknown) => ({
          error: error instanceof Error ? error.message : String(error),
        }),
      );
      expect(outcome).toEqual(expected);
      await transport.dispose();
    },
  );

  it("does not report a recovered reply when terminal events are absent", async () => {
    const threadId = "thread-terminal-no-events";
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith(`/threads/${threadId}`)) {
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "user-1",
                  role: "user",
                  content: [{ type: "text", text: "Hello" }],
                  metadata: { custom: { submittedRunId: "run-terminal" } },
                },
              },
            ],
            agentKit: { messages: [] },
          }),
        });
      }
      if (url.includes(`/runs/active?threadId=${threadId}`)) {
        return json({
          active: false,
          status: "completed",
          runId: "run-terminal",
        });
      }
      if (url.includes("/runs/latest?")) {
        return json({
          runId: "run-terminal",
          turnId: "turn-terminal",
          status: "completed",
        });
      }
      if (url.endsWith("/runs/run-terminal/events?after=0")) {
        return new Response("", {
          headers: { "content-type": "text/event-stream" },
        });
      }
      return json({ error: "Not found" }, 404);
    }) as typeof fetch;
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher,
      runtime: createAgentNativeChatRuntime({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher,
      }),
    });
    const client = new AgentKitClient({ transport });
    await expect(client.loadThread(threadId)).rejects.toThrow(
      "Could not replay durable events",
    );
    await client.shutdown();
    await transport.dispose();
  });

  it.each([
    { source: "durable", status: "completed" },
    { source: "durable", status: "failed" },
    { source: "snapshot", status: "completed" },
    { source: "snapshot", status: "cancelled" },
  ] as const)(
    "completes a partial $source assistant once when the $status run is terminal",
    async ({ source, status }) => {
      const threadId = `thread-terminal-partial-${source}-${status}`;
      const serverStatus =
        status === "failed"
          ? "errored"
          : status === "cancelled"
            ? "aborted"
            : status;
      const user = {
        message: {
          id: "user-1",
          role: "user",
          content: [{ type: "text", text: "Hello" }],
          metadata: { custom: { submittedRunId: "run-terminal" } },
        },
      };
      const fetcher = vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.endsWith(`/threads/${threadId}`)) {
          return json({
            id: threadId,
            threadData: JSON.stringify({
              messages:
                source === "durable"
                  ? [
                      user,
                      {
                        message: {
                          id: "assistant-partial",
                          role: "assistant",
                          content: [{ type: "text", text: "Terminal" }],
                          status: { type: "running" },
                          metadata: { runId: "run-terminal" },
                        },
                      },
                    ]
                  : [user],
              agentKit: {
                messages:
                  source === "snapshot"
                    ? [
                        {
                          id: "assistant-prior",
                          role: "assistant",
                          status: "streaming",
                          parts: [{ type: "text", text: "Earlier" }],
                          metadata: { runId: "run-prior" },
                        },
                        {
                          id: "assistant-partial",
                          role: "assistant",
                          status: "streaming",
                          parts: [{ type: "text", text: "Terminal" }],
                        },
                      ]
                    : [],
                ...(source === "snapshot"
                  ? {
                      events: [
                        {
                          id: "run-prior:1",
                          threadId,
                          runId: "run-prior",
                          sequence: 1,
                          occurredAt: "2026-10-01T00:00:00.000Z",
                          type: "message.created",
                          message: {
                            id: "assistant-prior",
                            role: "assistant",
                            parts: [{ type: "text", text: "Earlier" }],
                          },
                        },
                        {
                          id: "run-terminal:1",
                          threadId,
                          runId: "run-terminal",
                          sequence: 1,
                          occurredAt: "2026-10-01T00:00:00.000Z",
                          type: "message.created",
                          message: {
                            id: "assistant-partial",
                            role: "assistant",
                            parts: [{ type: "text", text: "Terminal" }],
                          },
                        },
                      ],
                    }
                  : {}),
              },
            }),
          });
        }
        if (url.includes(`/runs/active?threadId=${threadId}`)) {
          return json({
            active: false,
            status: serverStatus,
            runId: "run-terminal",
            ...(status === "cancelled" ? { terminalReason: "user" } : {}),
          });
        }
        if (url.includes("/runs/latest?")) {
          return json({
            runId: "run-terminal",
            turnId: "turn-terminal",
            status: serverStatus,
            ...(status === "cancelled" ? { terminalReason: "user" } : {}),
          });
        }
        if (url.endsWith("/runs/run-terminal/events?after=0")) {
          const stream = [
            { type: "text", text: "Terminal", seq: 1 },
            { type: "text", text: " reply", seq: 2 },
            ...(status === "failed"
              ? [{ type: "error", error: "Run failed", seq: 3 }]
              : []),
            {
              type: "done",
              reason:
                status === "cancelled"
                  ? "user"
                  : status === "failed"
                    ? "error"
                    : "complete",
              seq: status === "failed" ? 4 : 3,
            },
          ]
            .map((event) => `data: ${JSON.stringify(event)}\n\n`)
            .join("");
          return new Response(stream, {
            headers: { "content-type": "text/event-stream" },
          });
        }
        return json({ error: "Not found" }, 404);
      }) as typeof fetch;
      const transport = createAgentNativeAgentKitTransport({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher,
        runtime: createAgentNativeChatRuntime({
          apiUrl: "/_agent-native/agent-chat",
          fetch: fetcher,
        }),
      });
      const snapshot = await transport.getThreadSnapshot?.({ threadId });
      const events = snapshot?.events ?? [];
      expect(events.map((event) => [event.runId, event.sequence])).toEqual(
        expect.arrayContaining([
          ["run-terminal", 1],
          ["run-terminal", 2],
        ]),
      );
      expect(
        events
          .filter((event) => event.runId === "run-prior")
          .map((event) => event.sequence),
      ).toEqual(source === "snapshot" ? [1] : []);
      expect(
        events.filter((event) => event.runId === "run-terminal").length,
      ).toBeGreaterThanOrEqual(3);
      expect(
        events.some(
          (event) =>
            event.type === "message.created" &&
            event.runId === "run-terminal" &&
            event.message.id === "assistant-partial",
        ),
      ).toBe(false);
      const client = new AgentKitClient({ transport });
      await client.loadThread(threadId);
      const assistants = client
        .getThread(threadId)
        .messages.filter((message) => message.role === "assistant");
      expect(assistants.map((message) => message.parts)).toEqual([
        ...(source === "snapshot" ? [[{ type: "text", text: "Earlier" }]] : []),
        [{ type: "text", text: "Terminal reply" }],
      ]);
      expect(client.getThread(threadId).runs["run-terminal"]?.status).toBe(
        status,
      );
      await client.shutdown();
      await transport.dispose();
    },
  );

  it("stops waiting for terminal replay when the run lookup hangs", async () => {
    let readStarted!: () => void;
    let releaseRead!: () => void;
    const started = new Promise<void>((resolve) => {
      readStarted = resolve;
    });
    const gate = new Promise<void>((resolve) => {
      releaseRead = resolve;
    });
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      if (String(input).includes("/runs/latest?")) {
        readStarted();
        await gate;
        return json({
          runId: "run-terminal",
          turnId: "turn-terminal",
          status: "completed",
        });
      }
      return json({ error: "Not found" }, 404);
    }) as typeof fetch;
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher,
      runtime: createAgentNativeChatRuntime({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher,
      }),
    });
    const controller = new AbortController();
    const replay = transport.replayTerminalRun({
      threadId: "thread-timeout",
      runId: "run-terminal",
      signal: controller.signal,
    });
    await started;
    controller.abort(new Error("Replay timed out"));
    await expect(replay).rejects.toThrow("Replay timed out");
    releaseRead();
    await transport.dispose();
  });

  it("rejects a terminal replay that ends in a different status than the server reports", async () => {
    const threadId = "thread-terminal-status-mismatch";
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith(`/threads/${threadId}`)) {
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "user-1",
                  role: "user",
                  content: [{ type: "text", text: "Hello" }],
                  metadata: { custom: { submittedRunId: "run-terminal" } },
                },
              },
            ],
            agentKit: { messages: [] },
          }),
        });
      }
      if (url.includes(`/runs/active?threadId=${threadId}`)) {
        return json({
          active: false,
          status: "completed",
          runId: "run-terminal",
        });
      }
      if (url.includes("/runs/latest?")) {
        return json({
          runId: "run-terminal",
          turnId: "turn-terminal",
          status: "completed",
        });
      }
      if (url.endsWith("/runs/run-terminal/events?after=0")) {
        const stream = [
          { type: "text", text: "Partial", seq: 1 },
          { type: "error", error: "Run failed", seq: 2 },
          { type: "done", reason: "error", seq: 3 },
        ]
          .map((event) => `data: ${JSON.stringify(event)}\n\n`)
          .join("");
        return new Response(stream, {
          headers: { "content-type": "text/event-stream" },
        });
      }
      return json({ error: "Not found" }, 404);
    }) as typeof fetch;
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher,
      runtime: createAgentNativeChatRuntime({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher,
      }),
    });
    await expect(transport.getThreadSnapshot?.({ threadId })).rejects.toThrow(
      "Could not replay the terminal run run-terminal",
    );
    await transport.dispose();
  });

  it("cancels the stalled authority lookup when a terminal replay is aborted", async () => {
    let lookupSignal: AbortSignal | undefined;
    let lookupStarted!: () => void;
    const started = new Promise<void>((resolve) => {
      lookupStarted = resolve;
    });
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        if (String(input).includes("/runs/latest?")) {
          lookupSignal = init?.signal ?? undefined;
          lookupStarted();
          return new Promise<Response>(() => {});
        }
        return json({ error: "Not found" }, 404);
      },
    ) as typeof fetch;
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher,
      runtime: createAgentNativeChatRuntime({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetcher,
      }),
    });
    const controller = new AbortController();
    const replay = transport.replayTerminalRun({
      threadId: "thread-abort-lookup",
      runId: "run-terminal",
      signal: controller.signal,
    });
    await started;
    controller.abort(new Error("Replay timed out"));
    await expect(replay).rejects.toThrow("Replay timed out");
    expect(lookupSignal?.aborted).toBe(true);
    await transport.dispose();
  });

  it("restores an already saved terminal reply without replaying it", async () => {
    const threadId = "thread-terminal-saved";
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith(`/threads/${threadId}`)) {
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "user-1",
                  role: "user",
                  content: [{ type: "text", text: "Hello" }],
                  metadata: { custom: { submittedRunId: "run-terminal" } },
                },
              },
              {
                message: {
                  id: "assistant-1",
                  role: "assistant",
                  content: [{ type: "text", text: "Terminal reply" }],
                  metadata: { runId: "run-terminal" },
                },
              },
            ],
            agentKit: { messages: [] },
          }),
        });
      }
      if (url.includes(`/runs/active?threadId=${threadId}`)) {
        return json({
          active: false,
          status: "completed",
          runId: "run-terminal",
        });
      }
      return json({ error: "Unexpected request" }, 404);
    }) as typeof fetch;
    const transport = createAgentNativeAgentKitTransport({ fetch: fetcher });
    const snapshot = await transport.getThreadSnapshot?.({ threadId });
    expect(snapshot?.events).toBeUndefined();
    const client = new AgentKitClient({ transport });
    await client.loadThread(threadId);
    expect(
      client
        .getThread(threadId)
        .messages.filter((message) => message.role === "assistant")
        .map((message) => message.parts),
    ).toEqual([[{ type: "text", text: "Terminal reply" }]]);
    expect(
      vi
        .mocked(fetcher)
        .mock.calls.some(([input]) => String(input).includes("/events?")),
    ).toBe(false);
    await client.shutdown();
    await transport.dispose();
  });

  it("restores completed turns from durable thread messages after the page was away", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({
            active: true,
            status: "completed",
            runId: "run-finished",
          });
        }
        return json({
          id: "thread-finished-while-away",
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "server-user-run-finished",
                  role: "user",
                  content: [{ type: "text", text: "Finish the report" }],
                  attachments: [
                    {
                      id: "attachment-report",
                      type: "file",
                      name: "report.pdf",
                      content: [
                        {
                          type: "file",
                          url: "https://files.example/report.pdf",
                          mimeType: "application/pdf",
                          filename: "report.pdf",
                        },
                      ],
                    },
                    {
                      id: "attachment-chart",
                      type: "image",
                      name: "chart.png",
                      content: [
                        {
                          type: "image",
                          image: "https://files.example/chart.png",
                          mimeType: "image/png",
                          filename: "chart.png",
                        },
                      ],
                    },
                  ],
                  metadata: { custom: { submittedRunId: "run-finished" } },
                },
              },
              {
                message: {
                  id: "server-assistant-run-finished",
                  role: "assistant",
                  content: [{ type: "text", text: "The report is finished." }],
                  metadata: { runId: "run-finished" },
                },
              },
            ],
            agentKit: { messages: [] },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-finished-while-away",
    });

    expect(snapshot?.messages).toMatchObject([
      {
        id: "server-user-run-finished",
        role: "user",
        parts: [
          { type: "text", text: "Finish the report" },
          {
            type: "file",
            name: "report.pdf",
            url: "https://files.example/report.pdf",
            mediaType: "application/pdf",
          },
          {
            type: "file",
            name: "chart.png",
            url: "https://files.example/chart.png",
            mediaType: "image/png",
          },
        ],
      },
      {
        id: "server-assistant-run-finished",
        role: "assistant",
        parts: [{ type: "text", text: "The report is finished." }],
      },
    ]);
    expect(snapshot?.runs).toContainEqual(
      expect.objectContaining({ id: "run-finished", status: "completed" }),
    );
    expect(snapshot?.activeRunIds).not.toContain("run-finished");
    await transport.dispose();
  });

  it("does not append a second copy of an attachment-bearing prompt", async () => {
    const threadId = "thread-attachment-prompt-reconcile";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: false, status: "idle" });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "server-user-attachment-prompt",
                  role: "user",
                  createdAt: "2026-09-01T00:00:00.000Z",
                  content: [{ type: "text", text: "Read this report" }],
                  attachments: [
                    {
                      id: "server-attachment-1",
                      type: "file",
                      name: "report.pdf",
                      contentType: "application/pdf",
                      content: [
                        {
                          type: "file",
                          url: "https://files.example/report.pdf",
                          mimeType: "application/pdf",
                          filename: "report.pdf",
                        },
                      ],
                    },
                  ],
                  metadata: {
                    custom: { submittedRunId: "run-attachment-prompt" },
                  },
                },
              },
            ],
            agentKit: {
              messages: [
                {
                  id: "snapshot-user-attachment-prompt",
                  role: "user",
                  createdAt: "2026-09-01T00:00:00.000Z",
                  parts: [
                    { type: "text", text: "Read this report" },
                    {
                      type: "file",
                      name: "report.pdf",
                      url: "https://files.example/report.pdf",
                      mediaType: "application/pdf",
                    },
                  ],
                },
              ],
            },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages.map((message) => message.id)).toEqual([
      "snapshot-user-attachment-prompt",
    ]);
    await transport.dispose();
  });

  it("keeps text-file attachment bodies out of the transcript projection", async () => {
    const threadId = "thread-text-attachment-projection";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: false, status: "idle" });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "server-user-text-attachment",
                  role: "user",
                  content: [{ type: "text", text: "Review this file" }],
                  attachments: [
                    {
                      id: "server-attachment-text",
                      type: "file",
                      name: "notes.txt",
                      contentType: "text/plain",
                      content: [
                        {
                          type: "text",
                          text: '<attachment name="notes.txt">private body</attachment>',
                        },
                      ],
                    },
                  ],
                  metadata: {
                    custom: { submittedRunId: "run-text-attachment" },
                  },
                },
              },
            ],
            agentKit: { messages: [] },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages[0]?.parts).toEqual([
      { type: "text", text: "Review this file" },
      {
        type: "file",
        name: "notes.txt",
        fileId: "server-attachment-text",
        mediaType: "text/plain",
      },
    ]);
    expect(JSON.stringify(snapshot?.messages)).not.toContain("private body");
    await transport.dispose();
  });

  it.each([
    { userStopped: false, expectedStatus: "completed" },
    { userStopped: true, expectedStatus: "cancelled" },
  ] as const)(
    "restores a stale run as $expectedStatus when its durable reply is userStopped=$userStopped",
    async ({ userStopped, expectedStatus }) => {
      const threadId = "thread-stale-run";
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) => {
          const url = String(input);
          if (url.includes("/runs/active")) {
            return json({ active: false, status: "idle" });
          }
          return json({
            id: threadId,
            threadData: JSON.stringify({
              messages: [
                {
                  message: {
                    id: "durable-user-stale",
                    role: "user",
                    content: [{ type: "text", text: "Summarize this" }],
                    createdAt: "2026-09-01T00:00:00.000Z",
                    metadata: { custom: { submittedRunId: "run-stale" } },
                  },
                },
                {
                  message: {
                    id: "durable-assistant-stale",
                    role: "assistant",
                    content: [{ type: "text", text: "The summary." }],
                    createdAt: "2026-09-01T00:00:01.000Z",
                    status: { type: "complete" },
                    metadata: {
                      runId: "run-stale",
                      custom: { ...(userStopped ? { userStopped: true } : {}) },
                    },
                  },
                },
              ],
              agentKit: {
                messages: [],
                activeRunIds: ["run-stale"],
                runs: [
                  {
                    id: "run-stale",
                    threadId,
                    status: "running",
                    lastSequence: 1,
                  },
                ],
              },
            }),
          });
        }) as typeof fetch,
      });

      const snapshot = await transport.getThreadSnapshot?.({ threadId });

      expect(snapshot?.messages.map((message) => message.id)).toEqual([
        "durable-user-stale",
        "durable-assistant-stale",
      ]);
      expect(snapshot?.runs).toContainEqual(
        expect.objectContaining({ id: "run-stale", status: expectedStatus }),
      );
      expect(snapshot?.activeRunIds).not.toContain("run-stale");
      await transport.dispose();
    },
  );

  it("preserves saved run state when active status is unreadable", async () => {
    const threadId = "thread-unreadable-active-run-status";
    const runId = "run-saved-before-unreadable-status";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: false, status: "unknown" });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [],
            agentKit: {
              messages: [],
              activeRunIds: [runId],
              runs: [
                {
                  id: runId,
                  threadId,
                  status: "running",
                  lastSequence: 1,
                },
              ],
            },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.activeRunIds).toContain(runId);
    expect(snapshot?.runs).toContainEqual(
      expect.objectContaining({ id: runId, status: "running" }),
    );
    await transport.dispose();
  });

  it.each([
    { status: "awaiting_approval", active: true },
    { status: "awaiting_input", active: true },
    { status: "failed", active: true },
    { status: "cancelled", active: true },
    { status: "awaiting_approval", active: false },
    { status: "awaiting_input", active: false },
  ] as const)(
    "preserves durable assistant run state $status when active=$active",
    async ({ status, active }) => {
      const threadId = `thread-durable-status-${status}-${active}`;
      const runId = `run-${status}`;
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) => {
          if (String(input).includes("/runs/active")) {
            return json({
              active,
              status: active ? status : "idle",
              runId,
              ...(active && status === "failed"
                ? { terminalReason: "provider_unavailable" }
                : {}),
            });
          }
          return json({
            id: threadId,
            threadData: JSON.stringify({
              messages: [
                {
                  message: {
                    id: `assistant-${runId}`,
                    role: "assistant",
                    content: [{ type: "text", text: "Before the pause" }],
                    status: { type: "complete" },
                    metadata: { runId },
                  },
                },
              ],
              agentKit: {
                messages: [],
                activeRunIds:
                  status === "awaiting_approval" || status === "awaiting_input"
                    ? [runId]
                    : [],
                runs: [
                  {
                    id: runId,
                    threadId,
                    status,
                    lastSequence: 1,
                  },
                ],
              },
            }),
          });
        }) as typeof fetch,
      });

      const snapshot = await transport.getThreadSnapshot?.({ threadId });

      expect(snapshot?.runs).toContainEqual(
        expect.objectContaining({ id: runId, status }),
      );
      if (status === "awaiting_approval" || status === "awaiting_input") {
        expect(snapshot?.activeRunIds).toContain(runId);
      } else {
        expect(snapshot?.activeRunIds).not.toContain(runId);
      }
      if (status === "failed" && active) {
        expect(snapshot?.runs).toContainEqual(
          expect.objectContaining({
            id: runId,
            status: "failed",
            error: expect.objectContaining({
              code: "provider_unavailable",
              metadata: { terminalReason: "provider_unavailable" },
            }),
          }),
        );
      }
      await transport.dispose();
    },
  );

  it("restores a durable failed assistant reply without a saved run snapshot", async () => {
    const threadId = "thread-durable-failed-assistant";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: false, status: "idle" });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "assistant-failed-durable",
                  role: "assistant",
                  content: [{ type: "text", text: "The request failed." }],
                  status: { type: "incomplete", reason: "error" },
                  metadata: {
                    runId: "run-failed-durable",
                    custom: {
                      runError: {
                        message: "Provider unavailable",
                        errorCode: "provider_unavailable",
                      },
                    },
                  },
                },
              },
            ],
            agentKit: { messages: [] },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages).toContainEqual(
      expect.objectContaining({
        id: "assistant-failed-durable",
        role: "assistant",
        status: "error",
        metadata: {
          runId: "run-failed-durable",
          custom: {
            runError: {
              message: "Provider unavailable",
              errorCode: "provider_unavailable",
            },
          },
        },
      }),
    );
    await transport.dispose();
  });

  it("merges durable assistant failure status and details into stale projections", async () => {
    const threadId = "thread-stale-assistant-failure";
    const runId = "run-stale-assistant-failure";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({
            active: true,
            status: "failed",
            runId,
            terminalReason: "provider_unavailable",
          });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "assistant-stale-failure",
                  role: "assistant",
                  content: [{ type: "text", text: "The request failed." }],
                  status: { type: "incomplete", reason: "error" },
                  metadata: {
                    runId,
                    custom: {
                      runError: {
                        message: "Provider unavailable",
                        errorCode: "provider_unavailable",
                        details: "The provider rejected the request.",
                        recoverable: true,
                      },
                    },
                  },
                },
              },
            ],
            agentKit: {
              messages: [
                {
                  id: "assistant-stale-failure",
                  role: "assistant",
                  parts: [{ type: "text", text: "The request failed." }],
                  status: "streaming",
                  metadata: { runId, custom: { snapshotField: true } },
                },
              ],
              runs: [
                { id: runId, threadId, status: "running", lastSequence: 1 },
              ],
            },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages).toContainEqual(
      expect.objectContaining({
        id: "assistant-stale-failure",
        status: "error",
        metadata: {
          runId,
          custom: {
            snapshotField: true,
            runError: {
              message: "Provider unavailable",
              errorCode: "provider_unavailable",
              details: "The provider rejected the request.",
              recoverable: true,
            },
          },
        },
      }),
    );
    expect(snapshot?.runs).toContainEqual(
      expect.objectContaining({
        id: runId,
        status: "failed",
        error: {
          code: "provider_unavailable",
          message: "Provider unavailable",
          details: "The provider rejected the request.",
          retryable: true,
          metadata: { terminalReason: "provider_unavailable" },
        },
      }),
    );
    await transport.dispose();
  });

  it("keeps partial replies and shows a persisted failure through the run only", async () => {
    const threadId = "thread-gateway-failure";
    const runId = "run-gateway-failure";
    const message =
      "The model gateway returned no error details and the chat couldn't recover. Wait a moment and retry, or start a new chat if it keeps happening.";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: false, status: "failed", runId });
        }
        return json({
          id: threadId,
          runLifecycles: {
            queriedRunIds: [runId],
            runs: [
              {
                id: runId,
                status: "errored",
                startedAt: 1,
                completedAt: 2,
                errorCode: "builder_gateway_error",
                terminalReason: "error:builder_gateway_error",
                abortReason: null,
              },
            ],
          },
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "assistant-partial-reply",
                  role: "assistant",
                  content: [
                    {
                      type: "text",
                      text: `Checked the available data.\n\nError: ${message}\n\n[Start new chat](agent-native:new-chat)`,
                    },
                  ],
                  status: { type: "incomplete", reason: "error" },
                  metadata: {
                    runId,
                    custom: {
                      runError: { errorCode: "builder_gateway_error", message },
                    },
                  },
                },
              },
            ],
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });
    expect(snapshot?.messages).toContainEqual(
      expect.objectContaining({
        id: "assistant-partial-reply",
        parts: [{ type: "text", text: "Checked the available data." }],
      }),
    );
    expect(snapshot?.runs).toContainEqual(
      expect.objectContaining({
        id: runId,
        error: expect.objectContaining({
          code: "builder_gateway_error",
          message,
        }),
      }),
    );
    await transport.dispose();
  });

  it("restores each durable assistant message from a multi-message run", async () => {
    const threadId = "thread-multiple-durable-assistant-messages";
    const runId = "run-multiple-durable-assistant-messages";
    const durableMessages = [
      {
        id: "assistant-tool-request",
        text: "Calling the tool.",
        at: "2026-09-01T00:00:01.000Z",
      },
      {
        id: "assistant-final-answer",
        text: "The task is complete.",
        at: "2026-09-01T00:00:02.000Z",
      },
    ];
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: false, status: "idle" });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: durableMessages.map((message) => ({
              message: {
                id: message.id,
                role: "assistant",
                content: [{ type: "text", text: message.text }],
                createdAt: message.at,
                status: { type: "complete" },
                metadata: { runId },
              },
            })),
            agentKit: {
              messages: [
                {
                  id: "assistant-tool-request",
                  role: "assistant",
                  status: "streaming",
                  parts: [{ type: "text", text: "Calling the tool" }],
                  metadata: { runId },
                },
              ],
              events: durableMessages.map((message, index) => ({
                id: `event-${message.id}`,
                threadId,
                runId,
                sequence: index + 1,
                occurredAt: message.at,
                type: "message.completed",
                message: {
                  id: message.id,
                  role: "assistant",
                  parts: [{ type: "text", text: message.text }],
                  status: "complete",
                },
              })),
            },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages.map((message) => message.id)).toEqual(
      durableMessages.map((message) => message.id),
    );
    expect(snapshot?.messages[0]).toMatchObject({
      id: "assistant-tool-request",
      status: "complete",
      parts: [{ type: "text", text: "Calling the tool." }],
    });
    await transport.dispose();
  });

  it("orders recovered messages with existing turns by creation time", async () => {
    const threadId = "thread-chronological-recovery";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: false, status: "idle" });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "durable-user-one",
                  role: "user",
                  content: [{ type: "text", text: "First request" }],
                  createdAt: "2026-09-02T00:00:00.000Z",
                  metadata: { custom: { submittedRunId: "run-one" } },
                },
              },
              {
                message: {
                  id: "durable-assistant-one",
                  role: "assistant",
                  content: [{ type: "text", text: "First response" }],
                  createdAt: "2026-09-02T00:00:01.000Z",
                  status: { type: "complete" },
                  metadata: { runId: "run-one" },
                },
              },
              {
                message: {
                  id: "durable-user-two",
                  role: "user",
                  content: [{ type: "text", text: "Second request" }],
                  createdAt: "2026-09-03T00:00:00.000Z",
                  metadata: { custom: { submittedRunId: "run-two" } },
                },
              },
              {
                message: {
                  id: "durable-assistant-two",
                  role: "assistant",
                  content: [{ type: "text", text: "Second response" }],
                  createdAt: "2026-09-03T00:00:01.000Z",
                  status: { type: "complete" },
                  metadata: { runId: "run-two" },
                },
              },
            ],
            agentKit: {
              messages: [
                {
                  id: "snapshot-user-old",
                  role: "user",
                  parts: [{ type: "text", text: "Older request" }],
                  createdAt: "2026-09-01T00:00:00.000Z",
                },
                {
                  id: "snapshot-assistant-old",
                  role: "assistant",
                  parts: [{ type: "text", text: "Older response" }],
                  createdAt: "2026-09-01T00:00:01.000Z",
                },
              ],
            },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages.map((message) => message.id)).toEqual([
      "snapshot-user-old",
      "snapshot-assistant-old",
      "durable-user-one",
      "durable-assistant-one",
      "durable-user-two",
      "durable-assistant-two",
    ]);
    await transport.dispose();
  });

  it("hydrates a single-run partial snapshot from the complete durable reply", async () => {
    const threadId = "thread-partial-durable-reply";
    const runId = "run-partial-durable-reply";
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.endsWith(`/threads/${threadId}`)) {
          return json({
            id: threadId,
            threadData: JSON.stringify({
              messages: [
                {
                  message: {
                    id: `server-${runId}`,
                    role: "assistant",
                    content: [{ type: "text", text: "Answer complete" }],
                    status: { type: "complete" },
                    metadata: { runId },
                  },
                },
              ],
              agentKit: {
                messages: [
                  {
                    id: "snapshot-answer",
                    role: "assistant",
                    status: "streaming",
                    parts: [{ type: "text", text: "Answer" }],
                    metadata: { runId },
                  },
                ],
                events: [
                  {
                    id: `${runId}:1`,
                    threadId,
                    runId,
                    sequence: 1,
                    occurredAt: "2026-10-01T00:00:00.000Z",
                    type: "message.created",
                    message: {
                      id: "snapshot-answer",
                      role: "assistant",
                      parts: [{ type: "text", text: "Answer" }],
                    },
                  },
                ],
                _mergeRootMessages: true,
              },
            }),
          });
        }
        if (url.includes(`/runs/active?threadId=${threadId}`)) {
          return json({ active: false, status: "idle" });
        }
        return json({ error: "Not found" }, 404);
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages.map((message) => message.id)).toEqual([
      "snapshot-answer",
    ]);
    expect(snapshot?.messages[0]?.parts).toEqual([
      { type: "text", text: "Answer complete" },
    ]);
    expect(snapshot?.messages[0]?.status).toBe("complete");
    await transport.dispose();
  });

  it("keeps mirrored answers in turn order and restores their durable timestamps", async () => {
    const threadId = "thread-mirrored-turn-order";
    const turns = [
      {
        runId: "run-one",
        userId: "client-user-one",
        answerId: "client-answer-one",
        promptAt: "2026-10-07T16:00:00.000Z",
        answerAt: "2026-10-07T16:00:12.000Z",
      },
      {
        runId: "run-two",
        userId: "client-user-two",
        answerId: "client-answer-two",
        promptAt: "2026-10-07T16:00:08.000Z",
        answerAt: "2026-10-07T16:00:20.000Z",
      },
      {
        runId: "run-three",
        userId: "client-user-three",
        answerId: "client-answer-three",
        promptAt: "2026-10-07T16:00:21.000Z",
        answerAt: "2026-10-07T16:00:30.000Z",
      },
      {
        runId: "run-four",
        userId: "client-user-four",
        answerId: "client-answer-four",
        promptAt: "2026-10-07T16:00:31.000Z",
        answerAt: "2026-10-07T16:00:40.000Z",
      },
    ];
    const durableMessages = turns.flatMap((turn, index) => {
      const toolCallId = `call-${turn.runId}`;
      const result = {
        answer:
          index === 2
            ? "Answer 3 with completed suffix"
            : `Answer ${index + 1}`,
      };
      return [
        {
          message: {
            id: `server-user-${turn.runId}`,
            role: "user",
            content: [{ type: "text", text: `Question ${index + 1}` }],
            createdAt: turn.promptAt,
            metadata: {
              custom: {
                submittedRunId: turn.runId,
                agentKitMessageId: turn.userId,
              },
            },
          },
        },
        {
          message: {
            id: `server-answer-${turn.runId}`,
            role: "assistant",
            content: [
              {
                type: "tool-call",
                toolCallId,
                toolName: "lookup",
                args: { runId: turn.runId },
                result,
              },
              { type: "text", text: result.answer },
            ],
            createdAt: turn.answerAt,
            status: { type: "complete" },
            metadata: { runId: turn.runId },
          },
        },
      ];
    });
    const agentKitMessages = turns.flatMap((turn, index) => [
      {
        id: turn.userId,
        role: "user",
        parts: [{ type: "text", text: `Question ${index + 1}` }],
        ...(index === 1 ? {} : { createdAt: turn.promptAt }),
      },
      {
        id: turn.answerId,
        role: "assistant",
        status: "complete",
        parts: [
          {
            type: "text",
            text: index === 2 ? "Answer 3" : `Answer ${index + 1}`,
          },
        ],
      },
    ]);
    const events = turns.slice(0, 2).map((turn) => ({
      id: `event-${turn.answerId}`,
      threadId,
      runId: turn.runId,
      sequence: 1,
      occurredAt: turn.answerAt,
      type: "message.completed",
      message: {
        id: turn.answerId,
        role: "assistant",
        parts: [{ type: "text", text: `Answer ${turns.indexOf(turn) + 1}` }],
      },
    }));
    const toolCalls = turns.map((turn, index) => ({
      id: `call-${turn.runId}`,
      name: "lookup",
      input: { runId: turn.runId },
      output: {
        answer:
          index === 2
            ? "Answer 3 with completed suffix"
            : `Answer ${index + 1}`,
      },
      status: "completed",
      runId: turn.runId,
      messageId: turn.answerId,
    }));
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: false, status: "idle" });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: durableMessages,
            agentKit: {
              messages: agentKitMessages,
              events,
              runs: turns.map((turn) => ({
                id: turn.runId,
                threadId,
                lastSequence: 0,
                status: "completed",
              })),
              toolCalls,
            },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages.map((message) => message.id)).toEqual(
      turns.flatMap((turn) => [turn.userId, turn.answerId]),
    );
    expect(snapshot?.messages.map((message) => message.createdAt)).toEqual(
      turns.flatMap((turn) => [turn.promptAt, turn.answerAt]),
    );
    expect(
      snapshot?.messages
        .filter((message) => message.role === "assistant")
        .map((message) =>
          message.parts
            .filter((part) => part.type === "text")
            .map((part) => part.text)
            .join(""),
        ),
    ).toEqual([
      "Answer 1",
      "Answer 2",
      "Answer 3 with completed suffix",
      "Answer 4",
    ]);
    await transport.dispose();
  });

  it("keeps same-text durable prompts when snapshot matching is ambiguous", async () => {
    const threadId = "thread-ambiguous-prompt";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: false, status: "idle" });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "durable-prompt-one",
                  role: "user",
                  content: [{ type: "text", text: "Repeat this" }],
                  createdAt: "2026-09-02T00:00:00.000Z",
                  metadata: { custom: { submittedRunId: "run-one" } },
                },
              },
              {
                message: {
                  id: "durable-prompt-two",
                  role: "user",
                  content: [{ type: "text", text: "Repeat this" }],
                  createdAt: "2026-09-03T00:00:00.000Z",
                  metadata: { custom: { submittedRunId: "run-two" } },
                },
              },
            ],
            agentKit: {
              messages: [
                {
                  id: "snapshot-prompt-unmatched",
                  role: "user",
                  parts: [{ type: "text", text: "Repeat this" }],
                  createdAt: "2026-09-01T00:00:00.000Z",
                },
              ],
            },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages.map((message) => message.id)).toEqual([
      "snapshot-prompt-unmatched",
      "durable-prompt-one",
      "durable-prompt-two",
    ]);
    await transport.dispose();
  });

  it("reconciles repeated prompts when snapshot and durable timestamps match", async () => {
    const threadId = "thread-repeated-prompt-reconcile";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: false, status: "idle" });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: ["run-one", "run-two"].map((runId, index) => ({
              message: {
                id: `durable-prompt-${index + 1}`,
                role: "user",
                content: [{ type: "text", text: "Retry this prompt" }],
                createdAt: `2026-09-03T00:00:0${index}.000Z`,
                metadata: { custom: { submittedRunId: runId } },
              },
            })),
            agentKit: {
              messages: [
                {
                  id: "snapshot-prompt-one",
                  role: "user",
                  parts: [{ type: "text", text: "Retry this prompt" }],
                  createdAt: "2026-09-03T00:00:00.000Z",
                },
                {
                  id: "snapshot-prompt-two",
                  role: "user",
                  parts: [{ type: "text", text: "Retry this prompt" }],
                  createdAt: "2026-09-03T00:00:01.000Z",
                },
              ],
            },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages.map((message) => message.id)).toEqual([
      "snapshot-prompt-one",
      "snapshot-prompt-two",
    ]);
    await transport.dispose();
  });

  it("uses the submitted AgentKit message ID to match differently timed prompts", async () => {
    const threadId = "thread-agentkit-message-id-reconcile";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: false, status: "idle" });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "durable-prompt",
                  role: "user",
                  content: [{ type: "text", text: "One submitted prompt" }],
                  createdAt: "2026-09-03T00:00:00.500Z",
                  metadata: {
                    custom: {
                      submittedRunId: "run-one",
                      agentKitMessageId: "message-agentkit-one",
                    },
                  },
                },
              },
            ],
            agentKit: {
              _mergeRootMessages: true,
              messages: [
                {
                  id: "message-agentkit-one",
                  role: "user",
                  parts: [{ type: "text", text: "One submitted prompt" }],
                  createdAt: "2026-09-03T00:00:00.000Z",
                },
              ],
            },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages.map((message) => message.id)).toEqual([
      "message-agentkit-one",
    ]);
    await transport.dispose();
  });

  it("keeps equal text from different AgentKit message IDs as separate turns", async () => {
    const threadId = "thread-agentkit-message-id-distinct";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: false, status: "idle" });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "durable-new-repeat",
                  role: "user",
                  content: [{ type: "text", text: "Repeat this prompt" }],
                  createdAt: "2026-09-04T00:00:00.000Z",
                  metadata: {
                    custom: {
                      submittedRunId: "run-new-repeat",
                      agentKitMessageId: "message-new-repeat",
                    },
                  },
                },
              },
            ],
            agentKit: {
              messages: [
                {
                  id: "message-old-repeat",
                  role: "user",
                  parts: [{ type: "text", text: "Repeat this prompt" }],
                  createdAt: "2026-09-04T00:00:00.000Z",
                },
              ],
            },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages.map((message) => message.id)).toEqual([
      "message-old-repeat",
      "durable-new-repeat",
    ]);
    await transport.dispose();
  });

  it("preserves a newer durable prompt that repeats stale snapshot text", async () => {
    const threadId = "thread-identical-prompt-new-turn";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: false, status: "idle" });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "durable-new-repeat",
                  role: "user",
                  content: [{ type: "text", text: "Repeat this prompt" }],
                  createdAt: "2026-09-04T00:00:00.000Z",
                  metadata: { custom: { submittedRunId: "run-new-repeat" } },
                },
              },
            ],
            agentKit: {
              messages: [
                {
                  id: "snapshot-old-repeat",
                  role: "user",
                  parts: [{ type: "text", text: "Repeat this prompt" }],
                  createdAt: "2026-09-01T00:00:00.000Z",
                },
              ],
            },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages.map((message) => message.id)).toEqual([
      "snapshot-old-repeat",
      "durable-new-repeat",
    ]);
    await transport.dispose();
  });

  it("does not hydrate stale runs as active after an explicit idle result", async () => {
    const threadId = "thread-idle-stale-run";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: false, status: "idle" });
        }
        return json({
          id: threadId,
          threadData: JSON.stringify({
            messages: [],
            agentKit: {
              messages: [],
              activeRunIds: ["run-stale"],
              runs: [
                {
                  id: "run-stale",
                  threadId,
                  status: "running",
                  lastSequence: 1,
                },
              ],
            },
          }),
        });
      }) as typeof fetch,
    });
    const client = new AgentKitClient({ transport });

    const thread = await client.loadThread(threadId);

    expect(thread.activeRunIds).toEqual([]);
    expect(thread.runs["run-stale"]).toMatchObject({
      status: "failed",
      error: { code: "run_state_unavailable", retryable: true },
    });
    await client.shutdown();
    await transport.dispose();
  });

  it.each([
    { abortReason: "execution_lease_lost", terminalReason: null },
    { abortReason: null, terminalReason: "aborted:execution_lease_lost" },
  ])(
    "keeps lease loss non-retryable after reload ($abortReason, $terminalReason)",
    async ({ abortReason, terminalReason }) => {
      const threadId = "thread-lease-loss",
        runId = "run-lease-loss";
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) => {
          if (String(input).includes("/runs/active"))
            return json({ active: false, status: "idle" });
          return json({
            id: threadId,
            runLifecycles: {
              queriedRunIds: [runId],
              runs: [
                {
                  id: runId,
                  status: "aborted",
                  startedAt: 1,
                  completedAt: 2,
                  errorCode: null,
                  abortReason,
                  terminalReason,
                },
              ],
            },
            threadData: JSON.stringify({
              messages: [],
              agentKit: {
                messages: [],
                runs: [
                  { id: runId, threadId, status: "running", lastSequence: 2 },
                ],
              },
            }),
          });
        }) as typeof fetch,
      });
      const snapshot = await transport.getThreadSnapshot?.({ threadId });
      expect(snapshot?.runs).toMatchObject([
        {
          id: runId,
          status: "failed",
          error: {
            code: "aborted_execution_lease_lost",
            message:
              "The agent run stopped because the server lost track of it. Unsaved output may be missing.",
            retryable: false,
          },
        },
      ]);
      expect(snapshot?.activeRunIds).not.toContain(runId);
      await transport.dispose();
    },
  );

  it("projects SQL lifecycle fields while preserving protocol state and confirmed missing rows", async () => {
    const threadId = "thread-sql-run-lifecycles";
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: false, status: "idle" });
        }
        return json({
          id: threadId,
          runLifecycles: {
            queriedRunIds: [
              "run-sql-failure",
              "run-awaiting-approval",
              "run-continuation-abort",
              "run-no-sql-row",
            ],
            runs: [
              {
                id: "run-sql-failure",
                status: "errored",
                startedAt: 1000,
                completedAt: 2000,
                errorCode: "run_timeout",
                abortReason: null,
                terminalReason: "run_timeout",
              },
              {
                id: "run-awaiting-approval",
                status: "aborted",
                startedAt: 3000,
                completedAt: null,
                errorCode: null,
                abortReason: "user_cancelled",
                terminalReason: "user_cancelled",
              },
              {
                id: "run-continuation-abort",
                status: "aborted",
                startedAt: 5000,
                completedAt: 6000,
                errorCode: null,
                abortReason: "run_timeout",
                terminalReason: "aborted:run_timeout",
              },
            ],
          },
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "run-not-started-notice",
                  role: "assistant",
                  status: { type: "complete" },
                  content: [{ type: "text", text: "The run did not start." }],
                  metadata: {
                    runId: "run-sql-failure",
                    custom: { [RUN_NOT_STARTED_METADATA_KEY]: true },
                  },
                },
              },
            ],
            agentKit: {
              messages: [],
              runs: [
                {
                  id: "run-sql-failure",
                  threadId,
                  status: "completed",
                  lastSequence: 8,
                  activeMessageId: "assistant-sql-failure",
                  startedAt: "2026-09-01T00:00:00.000Z",
                  completedAt: "2026-09-01T00:01:00.000Z",
                  metadata: { custom: { preserved: true } },
                },
                {
                  id: "run-awaiting-approval",
                  threadId,
                  status: "awaiting_approval",
                  lastSequence: 4,
                  startedAt: "2026-09-02T00:00:00.000Z",
                  completedAt: "2026-09-02T00:01:00.000Z",
                  error: { code: "stale_error", message: "Old failure" },
                },
                {
                  id: "run-continuation-abort",
                  threadId,
                  status: "cancelled",
                  lastSequence: 6,
                },
                {
                  id: "run-no-sql-row",
                  threadId,
                  status: "failed",
                  lastSequence: 3,
                  startedAt: "2026-09-03T00:00:00.000Z",
                  error: { code: "legacy_failure", message: "Legacy state" },
                },
              ],
            },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({ threadId });

    expect(snapshot?.messages.map((message) => message.id)).not.toContain(
      "run-not-started-notice",
    );
    expect(snapshot?.runs).toContainEqual(
      expect.objectContaining({
        id: "run-sql-failure",
        status: "failed",
        lastSequence: 8,
        activeMessageId: "assistant-sql-failure",
        startedAt: new Date(1000).toISOString(),
        completedAt: new Date(2000).toISOString(),
        metadata: { custom: { preserved: true } },
        error: expect.objectContaining({
          code: "run_timeout",
          metadata: { terminalReason: "run_timeout" },
        }),
      }),
    );
    expect(snapshot?.runs).toContainEqual(
      expect.objectContaining({
        id: "run-awaiting-approval",
        status: "awaiting_approval",
        startedAt: new Date(3000).toISOString(),
      }),
    );
    const awaitingApproval = snapshot?.runs?.find(
      (run) => run.id === "run-awaiting-approval",
    );
    expect(awaitingApproval).not.toHaveProperty("completedAt");
    expect(awaitingApproval).not.toHaveProperty("error");
    expect(snapshot?.runs).toContainEqual(
      expect.objectContaining({
        id: "run-continuation-abort",
        status: "failed",
        error: expect.objectContaining({
          code: "run_timeout",
          retryable: true,
        }),
      }),
    );
    expect(snapshot?.runs).toContainEqual(
      expect.objectContaining({
        id: "run-no-sql-row",
        status: "failed",
        startedAt: "2026-09-03T00:00:00.000Z",
        error: { code: "legacy_failure", message: "Legacy state" },
      }),
    );
    await transport.dispose();
  });

  it.each([
    { serverStatus: "errored", expectedStatus: "failed" },
    {
      serverStatus: "aborted",
      terminalReason: "aborted:user",
      expectedStatus: "cancelled",
    },
    {
      serverStatus: "aborted",
      terminalReason: "aborted:run_timeout",
      expectedStatus: "failed",
      expectedError: {
        code: "run_timeout",
        retryable: true,
        metadata: { terminalReason: "aborted:run_timeout" },
      },
    },
    {
      serverStatus: "aborted",
      terminalReason: "aborted:no_progress",
      expectedStatus: "failed",
      expectedError: {
        code: "no_progress",
        retryable: true,
        metadata: { terminalReason: "aborted:no_progress" },
      },
    },
    { serverStatus: "truncated", expectedStatus: "failed" },
  ])(
    "maps the terminal server status $serverStatus into a visible run state",
    async ({ serverStatus, terminalReason, expectedStatus, expectedError }) => {
      const threadId = `thread-status-${serverStatus}`;
      const transport = createAgentNativeAgentKitTransport({
        fetch: vi.fn(async (input: string | URL | Request) => {
          if (String(input).includes("/runs/active")) {
            return json({
              active: true,
              status: serverStatus,
              runId: "run-terminal",
              ...(terminalReason ? { terminalReason } : {}),
            });
          }
          return json({
            id: threadId,
            threadData: JSON.stringify({
              messages: [],
              agentKit: { messages: [] },
            }),
          });
        }) as typeof fetch,
      });

      const snapshot = await transport.getThreadSnapshot?.({ threadId });

      expect(snapshot?.runs).toContainEqual(
        expect.objectContaining({ id: "run-terminal", status: expectedStatus }),
      );
      expect(snapshot?.activeRunIds).not.toContain("run-terminal");
      if (serverStatus === "truncated") {
        expect(snapshot?.runs).toContainEqual(
          expect.objectContaining({
            id: "run-terminal",
            error: expect.objectContaining({ code: "run_truncated" }),
          }),
        );
      }
      if (expectedError) {
        expect(snapshot?.runs).toContainEqual(
          expect.objectContaining({
            id: "run-terminal",
            status: "failed",
            error: expect.objectContaining(expectedError),
          }),
        );
      }
      await transport.dispose();
    },
  );

  it("does not duplicate a submitted prompt already in the thread snapshot", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async (input: string | URL | Request) => {
        if (String(input).includes("/runs/active")) {
          return json({ active: false, status: "complete" });
        }
        return json({
          id: "thread-deduped-prompt",
          threadData: JSON.stringify({
            messages: [
              {
                message: {
                  id: "server-user-run-durable",
                  role: "user",
                  content: [{ type: "text", text: "Repeat this prompt" }],
                  createdAt: "2026-09-04T00:00:00.000Z",
                  metadata: { custom: { submittedRunId: "run-durable" } },
                },
              },
            ],
            agentKit: {
              messages: [
                {
                  id: "client-user-message",
                  role: "user",
                  parts: [{ type: "text", text: "Repeat this prompt" }],
                  createdAt: "2026-09-04T00:00:00.000Z",
                },
              ],
            },
          }),
        });
      }) as typeof fetch,
    });

    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-deduped-prompt",
    });

    expect(snapshot?.messages).toHaveLength(1);
    expect(snapshot?.messages[0]).toMatchObject({
      id: "client-user-message",
      role: "user",
      parts: [{ type: "text", text: "Repeat this prompt" }],
    });
    await transport.dispose();
  });

  it("keeps submission attachment identity across host runtime mapping", async () => {
    const file = {
      type: "file" as const,
      name: "report.pdf",
      mediaType: "application/pdf",
      fileId: "file-report",
      url: "https://files.example.test/report.pdf",
    };
    const requestAttachment = {
      type: "image" as const,
      name: "chart.png",
      contentType: "image/png",
      data: "data:image/png;base64,SGVsbG8=",
      url: "https://files.example.test/chart-resized.png",
      referenceUrl: "https://files.example.test/chart-original.png",
    };
    const submissionPayload: AgentSubmissionPayload = {
      threadId: "thread-local-attachments",
      id: "message-local-attachments",
      text: "Review these attachments.",
      attachments: [
        {
          type: "file",
          name: file.name,
          mediaType: file.mediaType,
          fingerprint: fingerprintAgentSubmissionAttachment(file, "file"),
        },
      ],
      requestAttachments: [
        {
          type: "image",
          name: requestAttachment.name,
          contentType: requestAttachment.contentType,
          fingerprint: fingerprintAgentSubmissionAttachment(
            requestAttachment,
            "image",
          ),
        },
      ],
    };
    let mappedAttachments: AgentChatRuntimeTurnInput["attachments"];
    const startTurn = vi.fn(async (input: AgentChatRuntimeTurnInput) => {
      mappedAttachments = input.attachments;
      return {
        id: "turn-local-attachments",
        runId: "run-local-attachments",
        sessionId: "thread-local-attachments",
        events: (async function* () {
          yield { type: "done", reason: "complete" } as const;
        })(),
      };
    });
    const runtime: AgentChatRuntime = {
      id: "test:local-attachments",
      kind: "external-agent",
      label: "Local test runtime",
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
        sessions: { create: true, restore: true, persistent: true },
        cancellation: {
          abortSignal: true,
          explicitCancel: true,
          interrupt: true,
        },
      },
      async createSession(input) {
        return {
          id: input?.id ?? "thread-local-attachments",
          threadId: input?.threadId,
          runtimeId: "test:local-attachments",
          startTurn,
        };
      },
    };
    const transport = createAgentNativeAgentKitTransport({
      runtime,
      fetch: vi.fn(async () => json({ error: "Unexpected request" }, 500)),
    });

    const { runId } = await transport.startRun({
      threadId: submissionPayload.threadId,
      messages: [
        {
          id: "user-local-attachments",
          role: "user",
          parts: [{ type: "text", text: submissionPayload.text }, file],
        },
      ],
      requestAttachments: [requestAttachment],
      submissionPayload,
    });
    for await (const _event of transport.subscribeToRun({
      threadId: submissionPayload.threadId,
      runId,
    })) {
      // Drain the local run to close its event pump.
    }

    expect(mappedAttachments).toEqual([
      expect.objectContaining({
        type: "file",
        name: file.name,
        id: file.fileId,
        mediaType: file.mediaType,
        contentType: file.mediaType,
        url: file.url,
      }),
      expect.objectContaining({
        type: "file",
        name: requestAttachment.name,
        contentType: requestAttachment.contentType,
        url: requestAttachment.referenceUrl,
        referenceOnly: true,
      }),
      expect.objectContaining({
        type: "image",
        name: requestAttachment.name,
        contentType: requestAttachment.contentType,
        data: requestAttachment.data,
        url: requestAttachment.url,
        referenceUrl: requestAttachment.referenceUrl,
      }),
    ]);
    expect(
      submissionAttachmentsMatch(submissionPayload, mappedAttachments ?? []),
    ).toBe(true);
    await transport.dispose();
  });

  it("runs the supplied host runtime through AgentKit", async () => {
    const fetcher = vi.fn(async () =>
      json({ error: "Unexpected request" }, 500),
    );
    const startTurn = vi.fn(async ({ sessionId }: { sessionId?: string }) => ({
      id: "turn-local",
      runId: "run-local",
      sessionId: sessionId ?? "thread-local",
      events: (async function* () {
        yield {
          type: "message-start",
          message: {
            id: "assistant-local",
            role: "assistant",
            content: [],
          },
        } as const;
        yield {
          type: "message-delta",
          messageId: "assistant-local",
          delta: { type: "text", text: "Local runtime reply." },
        } as const;
        yield {
          type: "message-done",
          message: {
            id: "assistant-local",
            role: "assistant",
            content: [{ type: "text", text: "Local runtime reply." }],
          },
        } as const;
        yield { type: "done", reason: "complete" } as const;
      })(),
    }));
    const runtime: AgentChatRuntime = {
      id: "test:local",
      kind: "external-agent",
      label: "Local test runtime",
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
        sessions: { create: true, restore: true, persistent: true },
        cancellation: {
          abortSignal: true,
          explicitCancel: true,
          interrupt: true,
        },
      },
      async createSession(input) {
        const sessionId = input?.id ?? "thread-local";
        return {
          id: sessionId,
          threadId: input?.threadId,
          runtimeId: "test:local",
          startTurn: ({ abortSignal: _abortSignal }) =>
            startTurn({ sessionId }),
        };
      },
    };
    const transport = createAgentNativeAgentKitTransport({
      runtime,
      fetch: fetcher,
    });

    const { runId } = await transport.startRun({
      threadId: "thread-local",
      messages: [
        {
          id: "user-local",
          role: "user",
          parts: [{ type: "text", text: "Use the local runtime." }],
        },
      ],
    });
    const events: AgentEvent[] = [];
    for await (const event of transport.subscribeToRun({
      threadId: "thread-local",
      runId,
    })) {
      events.push(event);
    }

    expect(startTurn).toHaveBeenCalledOnce();
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "message.completed",
        message: expect.objectContaining({
          id: "assistant-local",
          role: "assistant",
        }),
      }),
    );
    expect(events.at(-1)).toMatchObject({ type: "run.completed" });
    expect(fetcher).not.toHaveBeenCalled();
    await transport.dispose();
  });

  it("releases a claimed queue item when starting its run fails", async () => {
    const queueWrites: unknown[] = [];
    const queuedImage = {
      type: "image",
      name: "optimized.png",
      contentType: "image/png",
      url: "https://storage.example.test/optimized.png",
      referenceUrl: "https://storage.example.test/original.png",
    };
    let queuedMessages = [
      {
        id: "queued-terminal",
        text: "Try again",
        attachments: [
          {
            type: "file",
            name: "original.png",
            mediaType: "image/png",
            url: "https://storage.example.test/original.png",
          },
        ],
        requestAttachments: [queuedImage],
      },
    ];
    let startRunRequests = 0;
    let startRunBody: Record<string, unknown> | undefined;
    let claimId: string | undefined;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/threads/thread-terminal") && !init?.method) {
          return json({
            id: "thread-terminal",
            threadData: JSON.stringify({
              queuedMessages,
            }),
          });
        }
        if (url.endsWith("/threads/thread-terminal/queued")) {
          const mutation = JSON.parse(String(init?.body)).mutation;
          queueWrites.push(mutation);
          if (mutation.type === "claim") {
            claimId = mutation.claimId;
            const claimedMessage = {
              ...queuedMessages[0],
              promotionClaim: {
                id: claimId,
                expiresAt: Date.now() + 10_000,
              },
            };
            queuedMessages[0] = claimedMessage;
            return json({ queuedMessages, claimedMessage });
          }
          if (mutation.type === "release") {
            const { promotionClaim: _claim, ...released } = queuedMessages[0];
            queuedMessages[0] = released;
          }
          return json({ queuedMessages });
        }
        if (url.endsWith("/_agent-native/agent-chat")) {
          startRunRequests += 1;
          startRunBody = JSON.parse(String(init?.body)) as Record<
            string,
            unknown
          >;
          return json({ error: "Deterministic start rejection" }, 502);
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await expect(
      transport.steerQueuedMessage?.({
        threadId: "thread-terminal",
        messageId: "queued-terminal",
      }),
    ).rejects.toThrow("Deterministic start rejection");

    expect(startRunRequests).toBe(1);
    expect(startRunBody?.attachments).toEqual([
      {
        type: "file",
        name: "original.png",
        contentType: "image/png",
        mediaType: "image/png",
        url: "https://storage.example.test/original.png",
        referenceOnly: true,
      },
      {
        type: "image",
        name: "optimized.png",
        contentType: "image/png",
        url: "https://storage.example.test/optimized.png",
        referenceUrl: "https://storage.example.test/original.png",
      },
    ]);
    expect(queueWrites).toHaveLength(2);
    expect(queueWrites[0]).toEqual({
      type: "claim",
      messageId: "queued-terminal",
      claimId: expect.any(String),
    });
    expect(queueWrites[1]).toMatchObject({
      type: "release",
      messageId: "queued-terminal",
      claimId,
    });
    expect(queuedMessages).toMatchObject([
      {
        id: "queued-terminal",
        text: "Try again",
        attachments: [
          {
            type: "file",
            url: "https://storage.example.test/original.png",
          },
        ],
        requestAttachments: [queuedImage],
      },
    ]);
    await transport.dispose();
  });

  it("keeps a receipt-managed queued prompt when the before-turn flush fails", async () => {
    const threadId = "thread-flush-queue";
    const messageId = "queued-flush";
    const queuedMessages = [
      { id: messageId, threadId, text: "Keep this prompt" },
    ];
    const mutations: string[] = [];
    const unregister = registerBeforeAgentTurnFlush(async () => {
      throw new Error("State save failed");
    });
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/runs/active?")) return json({});
        if (url.endsWith(`/queue/${messageId}/receipt`))
          return json({ state: "queued" });
        if (url.endsWith(`/threads/${threadId}/queued`)) {
          mutations.push(JSON.parse(String(init?.body)).mutation.type);
          return json({ queuedMessages, receiptManaged: true });
        }
        if (url.endsWith(`/threads/${threadId}`)) {
          return json({
            id: threadId,
            threadData: JSON.stringify({ queuedMessages }),
          });
        }
        return json({ error: "Unexpected request" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });
    try {
      for (let i = 0; i < 2; i++) {
        await expect(
          transport.steerQueuedMessage?.({ threadId, messageId }),
        ).rejects.toMatchObject({ code: "queue_item_busy" });
      }
      await expect(
        transport.steerQueuedMessage?.({ threadId, messageId }),
      ).rejects.toThrow("State save failed");
      expect(mutations).not.toContain("remove");
    } finally {
      unregister();
      await transport.dispose();
    }
  });

  it("reattaches to a queue run submitted by the inbox drain", async () => {
    const threadId = "thread-receipt-managed";
    const queueWrites: Array<Record<string, unknown>> = [];
    const queuedMessages = [
      {
        id: "queued-receipt-managed",
        threadId,
        text: "Let the inbox retry this prompt",
      },
    ];
    let startRequests = 0;
    let receiptReads = 0;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (
          url.endsWith(
            `/threads/${threadId}/queue/queued-receipt-managed/receipt`,
          )
        ) {
          receiptReads += 1;
          return receiptReads === 1
            ? json({ state: "queued" })
            : json({ state: "submitted", submittedRunId: "run-inbox-drain" });
        }
        if (url.endsWith(`/threads/${threadId}/queued`)) {
          const mutation = JSON.parse(String(init?.body)).mutation;
          queueWrites.push(mutation);
          return json({ queuedMessages, receiptManaged: true });
        }
        if (url.endsWith(`/threads/${threadId}`)) {
          return json({
            id: threadId,
            threadData: JSON.stringify({ queuedMessages }),
          });
        }
        if (url.endsWith("/_agent-native/agent-chat")) {
          startRequests += 1;
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await expect(
      transport.steerQueuedMessage?.({
        threadId,
        messageId: "queued-receipt-managed",
      }),
    ).rejects.toMatchObject({ code: "queue_item_busy", retryable: true });
    await expect(
      transport.steerQueuedMessage?.({
        threadId,
        messageId: "queued-receipt-managed",
      }),
    ).resolves.toEqual({ runId: "run-inbox-drain", alreadySubmitted: true });

    expect(startRequests).toBe(0);
    expect(receiptReads).toBe(2);
    expect(queueWrites).toEqual([
      {
        type: "claim",
        messageId: "queued-receipt-managed",
        claimId: expect.any(String),
      },
      {
        type: "claim",
        messageId: "queued-receipt-managed",
        claimId: expect.any(String),
      },
    ]);
    expect(queuedMessages).toEqual([
      expect.objectContaining({ id: "queued-receipt-managed" }),
    ]);
    await transport.dispose();
  });

  it("returns a typed busy promotion to the client for automatic retry", async () => {
    const threadId = "thread-busy";
    const queueWrites: Array<Record<string, unknown>> = [];
    const queuedMessages: Array<Record<string, unknown>> = [
      {
        id: "queued-busy",
        threadId,
        text: "Wait for the current run",
        createdAt: "2026-09-01T00:00:00.000Z",
      },
    ];
    let startRequests = 0;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith(`/threads/${threadId}/queued`)) {
          const mutation = JSON.parse(String(init?.body)).mutation;
          queueWrites.push(mutation);
          if (mutation.type === "claim") {
            const claimedMessage = {
              ...queuedMessages[0],
              promotionClaim: {
                id: mutation.claimId,
                expiresAt: Date.now() + 10_000,
              },
            };
            queuedMessages[0] = claimedMessage;
            return json({ queuedMessages, claimedMessage });
          }
          if (mutation.type === "release") {
            queuedMessages[0] = {
              id: "queued-busy",
              threadId,
              text: "Wait for the current run",
              createdAt: "2026-09-01T00:00:00.000Z",
            };
          }
          return json({ queuedMessages });
        }
        if (url.endsWith(`/threads/${threadId}`)) {
          return json({
            id: threadId,
            threadData: JSON.stringify({ queuedMessages }),
          });
        }
        if (
          url.endsWith("/_agent-native/agent-chat") &&
          init?.method === "POST"
        ) {
          startRequests += 1;
          return json(
            {
              error: "Run already in progress for this thread",
              code: "run_slot_busy",
              retryable: true,
              activeRunId: "run-active",
            },
            409,
          );
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await expect(
      transport.steerQueuedMessage?.({
        threadId,
        messageId: "queued-busy",
      }),
    ).rejects.toMatchObject({
      code: "run_slot_busy",
      activeRunId: "run-active",
      retryable: true,
    });

    expect(startRequests).toBe(1);
    expect(queueWrites).toMatchObject([
      { type: "claim", messageId: "queued-busy", claimId: expect.any(String) },
      {
        type: "release",
        messageId: "queued-busy",
        claimId: expect.any(String),
      },
    ]);
    expect(queueWrites[1]?.claimId).toBe(queueWrites[0]?.claimId);
    expect(queuedMessages[0]).not.toHaveProperty("promotionClaim");
    await transport.dispose();
  });

  it("reattaches a queued promotion when busy includes its submitted run receipt", async () => {
    const threadId = "thread-submitted-promotion";
    const queueWrites: Array<Record<string, unknown>> = [];
    let queuedMessages: Array<Record<string, unknown>> = [
      {
        id: "queued-submitted",
        threadId,
        text: "Already accepted elsewhere",
        createdAt: "2026-09-01T00:00:00.000Z",
      },
    ];
    let startRequests = 0;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith(`/threads/${threadId}/queued`)) {
          const mutation = JSON.parse(String(init?.body)).mutation;
          queueWrites.push(mutation);
          if (mutation.type === "claim") {
            const claimedMessage = {
              ...queuedMessages[0],
              promotionClaim: {
                id: mutation.claimId,
                expiresAt: Date.now() + 10_000,
              },
            };
            queuedMessages[0] = claimedMessage;
            return json({ queuedMessages, claimedMessage });
          }
          return json({ queuedMessages });
        }
        if (url.endsWith(`/threads/${threadId}`)) {
          return json({
            id: threadId,
            threadData: JSON.stringify({ queuedMessages }),
          });
        }
        if (
          url.endsWith("/_agent-native/agent-chat") &&
          init?.method === "POST"
        ) {
          startRequests += 1;
          queuedMessages = [];
          return json(
            {
              data: {
                code: "run_slot_busy",
                retryable: true,
                submittedRunId: "run-submitted",
              },
            },
            409,
          );
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await expect(
      transport.steerQueuedMessage?.({
        threadId,
        messageId: "queued-submitted",
      }),
    ).resolves.toEqual({ runId: "run-submitted", alreadySubmitted: true });

    expect(startRequests).toBe(1);
    expect(queueWrites).toMatchObject([
      {
        type: "claim",
        messageId: "queued-submitted",
        claimId: expect.any(String),
      },
    ]);
    await transport.dispose();
  });

  it("does not cancel a finished run an older server still reports as active", async () => {
    const threadId = "thread-old-server";
    const queuedMessages: Array<Record<string, unknown>> = [
      {
        id: "queued-old",
        threadId,
        text: "Send after the finished run",
        createdAt: "2026-09-01T00:00:00.000Z",
      },
    ];
    let startRequests = 0;
    const requests: string[] = [];
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        requests.push(`${init?.method ?? "GET"} ${url}`);
        if (url.includes("/runs/active")) {
          // Before `active` meant in flight: a run inside the reconnect window.
          return json({
            active: true,
            runId: "run-done",
            status: "completed",
          });
        }
        if (url.endsWith(`/threads/${threadId}/queued`)) {
          const mutation = JSON.parse(String(init?.body)).mutation;
          if (mutation.type === "claim") {
            const claimedMessage = {
              ...queuedMessages[0],
              promotionClaim: {
                id: mutation.claimId,
                expiresAt: Date.now() + 10_000,
              },
            };
            queuedMessages[0] = claimedMessage;
            return json({ queuedMessages, claimedMessage });
          }
          return json({ queuedMessages });
        }
        if (url.endsWith(`/threads/${threadId}`)) {
          return json({
            id: threadId,
            threadData: JSON.stringify({ queuedMessages }),
          });
        }
        if (
          url.endsWith("/_agent-native/agent-chat") &&
          init?.method === "POST"
        ) {
          startRequests += 1;
          return json(
            { error: "busy", code: "run_slot_busy", retryable: true },
            409,
          );
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    await expect(
      transport.steerQueuedMessage?.({
        threadId,
        messageId: "queued-old",
        interruptActiveRun: true,
      }),
    ).rejects.toMatchObject({ code: "run_slot_busy" });

    expect(startRequests).toBe(1);
    expect(requests.some((request) => /cancel/i.test(request))).toBe(false);
    await transport.dispose();
  });

  it("distinguishes a missing thread from an empty durable queue", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async () =>
        json({ error: "Not found" }, 404),
      ) as typeof fetch,
    });

    await expect(
      transport.listQueuedMessages?.({ threadId: "missing-thread" }),
    ).rejects.toThrow("thread missing-thread does not exist");
  });

  it("uses the scoped receipt endpoint to check queued submission status", async () => {
    const threadId = "thread-queued-receipt-status";
    let receiptExists = true;
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      if (
        String(input).endsWith(
          `/threads/${threadId}/queue/queued-message/receipt`,
        )
      ) {
        return receiptExists
          ? json({ state: "submitted", submittedRunId: "run-submitted" })
          : json({ error: "Not found" }, 404);
      }
      return json({ error: "Not found" }, 404);
    });
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
    });

    try {
      await expect(
        transport.getQueuedSubmissionStatus?.({
          threadId,
          messageId: "queued-message",
        }),
      ).resolves.toEqual({
        state: "submitted",
        submittedRunId: "run-submitted",
      });
      expect(fetcher).toHaveBeenCalledWith(
        `/_agent-native/agent-chat/threads/${threadId}/queue/queued-message/receipt`,
        expect.objectContaining({ headers: expect.any(Headers) }),
      );
      expect(fetcher).toHaveBeenCalledTimes(1);

      receiptExists = false;
      await expect(
        transport.getQueuedSubmissionStatus?.({
          threadId,
          messageId: "queued-message",
        }),
      ).resolves.toBeNull();
      expect(fetcher).toHaveBeenCalledTimes(2);
    } finally {
      await transport.dispose();
    }
  });

  it("preserves an unreadable error response as an explicit request failure", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(
        async () =>
          ({
            ok: false,
            status: 502,
            text: async () => {
              throw new Error("response body unavailable");
            },
          }) as Response,
      ) as typeof fetch,
    });

    await expect(
      transport.submitFeedback?.({
        threadId: "thread-1",
        messageId: "assistant-1",
        value: "negative",
      }),
    ).rejects.toThrow(
      "Agent chat request failed with 502, and its error body could not be read.",
    );
  });

  it("explains an oversized request and marks it non-retryable", async () => {
    const transport = createAgentNativeAgentKitTransport({
      fetch: vi.fn(async () =>
        json({ error: "Payload too large" }, 413),
      ) as typeof fetch,
    });

    await expect(
      transport.submitFeedback?.({
        threadId: "thread-1",
        messageId: "assistant-1",
        value: "negative",
      }),
    ).rejects.toMatchObject({
      message:
        "This request exceeded the server's size limit (HTTP 413). Start a new chat or remove large attachments or references, then retry.",
      code: "http_413",
      status: 413,
      retryable: false,
    });
  });

  it("persists response feedback and forks durable history from a message", async () => {
    const requests: Array<{ url: string; body: unknown }> = [];
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/threads/thread-1") && !init?.method) {
          return json({
            id: "thread-1",
            title: "Release review",
            threadData: JSON.stringify({
              messages: [
                {
                  id: "user-1",
                  role: "user",
                  content: [{ type: "text", text: "Review it" }],
                },
              ],
              agentKit: {
                messages: [
                  {
                    id: "user-1",
                    role: "user",
                    parts: [{ type: "text", text: "Review it" }],
                    metadata: {
                      custom: {
                        legacyImage: {
                          type: "image",
                          name: "legacy-reference.png",
                          data: "data:image/png;base64,LEGACY_FORK_PIXEL_URL",
                          base64: "LEGACY_FORK_RAW_BASE64",
                          url: "data:image/png;base64,LEGACY_FORK_PIXEL_URL",
                        },
                      },
                    },
                  },
                  {
                    id: "assistant-1",
                    role: "assistant",
                    parts: [{ type: "text", text: "Ready." }],
                  },
                  {
                    id: "user-2",
                    role: "user",
                    parts: [{ type: "text", text: "Publish it" }],
                  },
                ],
                widgets: [
                  {
                    messageId: "assistant-1",
                    widget: {
                      id: "widget-retained",
                      kind: "test.action",
                      data: {
                        toolCallId: "tool-retained",
                        toolName: "publish",
                      },
                    },
                  },
                  {
                    messageId: "user-2",
                    widget: {
                      id: "widget-later",
                      kind: "test.action",
                      data: { toolCallId: "tool-later", toolName: "publish" },
                    },
                  },
                ],
                toolCalls: [
                  {
                    id: "tool-retained",
                    name: "publish",
                    status: "completed",
                    messageId: "assistant-1",
                  },
                  {
                    id: "tool-later",
                    name: "publish",
                    status: "completed",
                    messageId: "user-2",
                  },
                ],
              },
            }),
          });
        }
        if (url.endsWith("/threads/thread-1/fork")) {
          const body = JSON.parse(String(init?.body)) as {
            id: string;
            source: { threadData: string; fromMessageId?: string };
          };
          requests.push({ url, body });
          return json({
            id: body.id,
            title: "Release review",
            threadData: body.source.threadData,
          });
        }
        if (url.endsWith("/observability/feedback")) {
          requests.push({ url, body: JSON.parse(String(init?.body)) });
          return json({ id: "feedback-1" });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      feedbackUrl: "/_agent-native/observability/feedback",
      fetch: fetcher as typeof fetch,
      adapter: { createId: () => "thread-fork" },
    });

    expect(transport.capabilities).toMatchObject({
      feedback: true,
      threadForking: true,
    });
    await transport.submitFeedback?.({
      threadId: "thread-1",
      messageId: "assistant-1",
      runId: "run-1",
      messageSeq: 2,
      value: "positive",
    });
    const fork = await transport.forkThread?.({
      threadId: "thread-1",
      fromMessageId: "assistant-1",
    });

    expect(requests[0]).toMatchObject({
      url: "/_agent-native/observability/feedback",
      body: {
        threadId: "thread-1",
        runId: "run-1",
        messageSeq: 2,
        feedbackType: "thumbs_up",
        value: { messageId: "assistant-1", value: "positive" },
      },
    });
    const forkBody = requests[1]?.body as {
      source?: {
        threadData?: string;
        messageCount?: number;
        fromMessageId?: string;
      };
    };
    expect(forkBody.source?.messageCount).toBe(2);
    expect(forkBody.source?.fromMessageId).toBe("assistant-1");
    const serializedForkSource = JSON.stringify(
      JSON.parse(forkBody.source?.threadData ?? "{}"),
    );
    expect(serializedForkSource).not.toContain("data:image/");
    expect(serializedForkSource).not.toContain("LEGACY_FORK_RAW_BASE64");
    expect(serializedForkSource).toContain('"omitted":"inline-bytes"');
    expect(
      JSON.parse(forkBody.source?.threadData ?? "{}").messages,
    ).toHaveLength(1);
    expect(
      JSON.parse(forkBody.source?.threadData ?? "{}").agentKit.messages.map(
        (message: { id: string }) => message.id,
      ),
    ).toEqual(["user-1", "assistant-1"]);
    expect(
      JSON.parse(forkBody.source?.threadData ?? "{}").agentKit.widgets.map(
        (widget: { widget: { id: string } }) => widget.widget.id,
      ),
    ).toEqual(["widget-retained"]);
    expect(
      JSON.parse(forkBody.source?.threadData ?? "{}").agentKit.toolCalls.map(
        (toolCall: { id: string }) => toolCall.id,
      ),
    ).toEqual(["tool-retained"]);
    expect(fork).toMatchObject({
      id: "thread-fork",
      messages: [{ id: "user-1" }, { id: "assistant-1" }],
      widgets: [
        {
          messageId: "assistant-1",
          widget: { id: "widget-retained" },
        },
      ],
    });
  });

  it("carries first-party screen scope and security references without overstating capabilities", async () => {
    let requestBody: Record<string, unknown> | undefined;
    const fetcher = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/_agent-native/agent-chat")) {
          requestBody = JSON.parse(String(init?.body)) as Record<
            string,
            unknown
          >;
          return new Response(`data: ${JSON.stringify({ type: "done" })}\n\n`, {
            headers: {
              "content-type": "text/event-stream",
              "x-run-id": "run-context-1",
            },
          });
        }
        return json({ error: "Not found" }, 404);
      },
    );
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetcher as typeof fetch,
      browserTabId: "tab-1",
      surface: "app",
      mode: "plan",
      scope: { type: "issue", id: "issue-42", label: "Issue 42" },
      adapter: {
        capabilities: { actions: true, resumableRuns: true, uploads: true },
        metadata: {
          "x-agent-native": {
            context: {
              route: {
                id: "/issues/42",
                kind: "route",
                label: "Issue 42",
              },
              screen: {
                id: "issue-detail",
                kind: "screen",
                label: "Issue",
              },
            },
            identity: {
              actor: { id: "user-1", kind: "user", label: "Ada" },
              workspace: {
                id: "workspace-1",
                kind: "workspace",
                label: "Core",
              },
              organization: {
                id: "org-1",
                kind: "organization",
                label: "Example",
              },
            },
            access: { decisionId: "access-1" },
            audit: { eventId: "audit-1" },
          },
        },
      },
    });

    const { runId, capabilities } = await transport.startRun({
      threadId: "thread-1",
      messages: [
        {
          id: "user-1",
          role: "user",
          parts: [{ type: "text", text: "Inspect this issue" }],
        },
      ],
    });
    const events: AgentEvent[] = [];
    for await (const event of transport.subscribeToRun({
      threadId: "thread-1",
      runId,
    })) {
      events.push(event);
    }

    expect(requestBody?.metadata).toMatchObject({
      "x-agent-native": {
        context: {
          browserTabId: "tab-1",
          mode: "plan",
          route: { id: "/issues/42" },
          screen: { id: "issue-detail" },
          scope: { type: "issue", id: "issue-42" },
          focusedObjects: [{ id: "issue-42", kind: "issue" }],
        },
        identity: {
          actor: { id: "user-1" },
          workspace: { id: "workspace-1" },
          organization: { id: "org-1" },
        },
        access: { decisionId: "access-1" },
        audit: { eventId: "audit-1" },
        smartObjects: [{ id: "issue-42", kind: "issue" }],
      },
    });
    expect(events[0]?.metadata).toMatchObject({
      "x-agent-native": {
        context: { browserTabId: "tab-1" },
        identity: { actor: { id: "user-1" } },
        observability: {
          protocolRunId: "run-context-1",
          runtimeRunId: "run-context-1",
        },
      },
    });
    expect(capabilities).toMatchObject({
      actions: false,
      feedback: true,
      messageQueue: true,
      resumableRuns: true,
      threadForking: true,
      threadHistory: true,
      uploads: true,
    });
  });
});

describe("withQueuedMessageHistory inline attachments", () => {
  const inline = (name: string) => ({
    type: "image" as const,
    name,
    contentType: "image/jpeg",
    data: "AAAA",
  });
  const omitted = (name: string) => ({
    type: "file",
    name,
    mediaType: "image/jpeg",
    omitted: "inline-bytes",
  });

  it("keeps every same-named URL-less inline image", () => {
    const [message] = withQueuedMessageHistory([], {
      id: "q1",
      text: "look",
      requestAttachments: [
        inline("image.jpg"),
        inline("image.jpg"),
        inline("other.jpg"),
      ],
    } as never);
    expect(message.parts.filter((part) => part.type === "file")).toEqual([
      omitted("image.jpg"),
      omitted("image.jpg"),
      omitted("other.jpg"),
    ]);
  });

  it("does not duplicate an inline image already stored on the message", () => {
    const [message] = withQueuedMessageHistory([], {
      id: "q2",
      text: "look",
      attachments: [omitted("image.jpg")],
      requestAttachments: [inline("image.jpg"), inline("image.jpg")],
    } as never);
    expect(message.parts.filter((part) => part.type === "file")).toHaveLength(
      2,
    );
  });

  it("matches inline images on both name and media type", () => {
    const stored = [omitted("a.jpg")];
    const run = (name: string, contentType: string) =>
      withQueuedMessageHistory([], {
        id: "q",
        text: "t",
        attachments: stored,
        requestAttachments: [{ ...inline(name), contentType }],
      } as never)[0].parts.filter((part) => part.type === "file").length;
    expect(run("a.jpg", "image/jpeg")).toBe(1);
    expect(run("b.jpg", "image/jpeg")).toBe(2);
    expect(run("a.jpg", "image/png")).toBe(2);
  });

  it("does not let a URL-backed match absorb a distinct inline image", () => {
    const url = "https://storage.example.test/image.jpg";
    const [message] = withQueuedMessageHistory([], {
      id: "q",
      text: "t",
      attachments: [
        { type: "file", name: "image.jpg", mediaType: "image/jpeg", url },
      ],
      requestAttachments: [
        { ...inline("image.jpg"), url },
        inline("image.jpg"),
      ],
    } as never);
    expect(message.parts.filter((part) => part.type === "file")).toEqual([
      { type: "file", name: "image.jpg", mediaType: "image/jpeg", url },
      omitted("image.jpg"),
    ]);
  });

  it.each([false, true])(
    "keeps a distinct inline image when its same-named URL-backed image is %s in the request",
    (includeUrlInRequest) => {
      const url = "https://storage.example.test/image.jpg";
      const [message] = withQueuedMessageHistory([], {
        id: "q",
        text: "t",
        attachments: [
          { type: "file", name: "image.jpg", mediaType: "image/jpeg", url },
        ],
        requestAttachments: [
          inline("image.jpg"),
          ...(includeUrlInRequest ? [{ ...inline("image.jpg"), url }] : []),
        ],
      } as never);
      expect(message.parts.filter((part) => part.type === "file")).toEqual([
        { type: "file", name: "image.jpg", mediaType: "image/jpeg", url },
        omitted("image.jpg"),
      ]);
    },
  );

  it("merges into an existing message by URL, or by name when URL-less", () => {
    const url = "https://storage.example.test/one.jpg";
    const existing = {
      id: "q",
      role: "user",
      parts: [
        { type: "text", text: "t" },
        omitted("inline.jpg"),
        { type: "file", name: "one.jpg", mediaType: "image/jpeg", url },
      ],
    };
    const [message] = withQueuedMessageHistory([existing as never], {
      id: "q",
      text: "t",
      attachments: [
        { type: "file", name: "one.jpg", mediaType: "image/jpeg", url },
        {
          type: "file",
          name: "two.jpg",
          mediaType: "image/jpeg",
          url: "https://storage.example.test/two.jpg",
        },
      ],
      requestAttachments: [inline("inline.jpg"), inline("inline.jpg")],
    } as never);
    expect(
      message.parts.map((part) => (part as { name?: string }).name),
    ).toEqual([undefined, "inline.jpg", "one.jpg", "two.jpg", "inline.jpg"]);
  });

  it("ignores request attachments without inline data or a URL", () => {
    const [message] = withQueuedMessageHistory([], {
      id: "q3",
      text: "look",
      requestAttachments: [{ type: "image", name: "x.jpg" }],
    } as never);
    expect(message.parts.filter((part) => part.type === "file")).toEqual([]);
  });
});

describe("a finished run whose events stop short of its terminal event", () => {
  type Stored = {
    role: string;
    text?: string;
    runId?: string;
    status?: unknown;
    custom?: Record<string, unknown>;
    content?: unknown[];
  };

  const reply = (overrides: Partial<Stored> = {}): Stored => ({
    role: "assistant",
    text: "Hello world",
    runId: "run-1",
    status: { type: "complete" },
    ...overrides,
  });

  async function followCutRun(
    saved: readonly Stored[] | null,
    adapter: { textFormat?: "plain" | "markdown" } = {},
  ) {
    const threadReads: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), "http://localhost");
      if (url.pathname.endsWith("/runs/latest")) {
        return json({
          runId: "run-1",
          turnId: "turn-1",
          startedAt: Date.now(),
          status: "completed",
          terminalReason: "done",
        });
      }
      if (url.pathname.endsWith("/runs/run-1/events")) {
        const after = Number(url.searchParams.get("after") ?? 0);
        return new Response(
          after > 0
            ? ""
            : `data: ${JSON.stringify({ type: "text", text: "Hello ", seq: 0 })}\n\n`,
          {
            headers: {
              "Content-Type": "text/event-stream",
              "X-Run-Id": "run-1",
            },
          },
        );
      }
      if (url.pathname.endsWith("/threads/thread-1")) {
        threadReads.push(url.pathname);
        if (saved === null) return json({ error: "Not found" }, 404);
        return json({
          id: "thread-1",
          threadData: JSON.stringify({
            messages: saved.map((message, index) => ({
              message: {
                id: `saved-${index}`,
                role: message.role,
                content: message.content ?? [
                  { type: "text", text: message.text },
                ],
                ...(message.status === undefined
                  ? {}
                  : { status: message.status }),
                metadata: {
                  ...(message.runId === undefined
                    ? {}
                    : { runId: message.runId }),
                  ...(message.custom ? { custom: message.custom } : {}),
                },
              },
            })),
          }),
        });
      }
      return json({ error: "Not found" }, 404);
    }) as typeof fetch;
    resetAgentEngineReadinessForTests();
    const transport = createAgentNativeAgentKitTransport({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetchMock,
      ...(adapter.textFormat ? { adapter } : {}),
    });
    vi.useFakeTimers();
    try {
      const result = (async () => {
        const events: AgentEvent[] = [];
        for await (const event of transport.subscribeToRun({
          threadId: "thread-1",
          runId: "run-1",
        })) {
          events.push(event);
        }
        return events;
      })();
      await vi.advanceTimersByTimeAsync(120_000);
      const events = await result;
      await transport.dispose();
      const terminal = events.filter(
        (event) =>
          event.type === "run.completed" ||
          event.type === "run.failed" ||
          event.type === "run.cancelled",
      );
      const deltas = events
        .filter((event) => event.type === "message.delta")
        .map((event) => event.text);
      return { terminal, deltas, threadReads };
    } finally {
      vi.useRealTimers();
    }
  }

  it("completes the reply from the assistant reply saved for the run", async () => {
    const { terminal, deltas, threadReads } = await followCutRun([
      { role: "user", text: "Say hello", runId: "run-1" },
      reply(),
    ]);

    expect(threadReads).toEqual(["/_agent-native/agent-chat/threads/thread-1"]);
    expect(deltas).toEqual(["Hello ", "world"]);
    expect(terminal).toMatchObject([{ type: "run.completed" }]);
  });

  it("uses the run's latest saved reply and only its text parts", async () => {
    const { terminal, deltas } = await followCutRun(
      [
        reply({ text: "Goodbye" }),
        reply({ text: "Hello there" }),
        reply({
          content: [
            { type: "text", text: "Hello " },
            { type: "reasoning", text: "greeting" },
            { type: "text", text: "world" },
          ],
        }),
      ],
      { textFormat: "markdown" },
    );

    expect(deltas).toEqual(["Hello ", "world"]);
    expect(terminal).toMatchObject([{ type: "run.completed" }]);
  });

  it("accepts a saved reply that records no status or stop", async () => {
    const { terminal, deltas } = await followCutRun([
      reply({ status: undefined, custom: { userStopped: false } }),
    ]);

    expect(deltas).toEqual(["Hello ", "world"]);
    expect(terminal).toMatchObject([{ type: "run.completed" }]);
  });

  it.each<{ label: string; saved: readonly Stored[] | null }>([
    { label: "the thread is gone", saved: null },
    { label: "the thread saved no messages", saved: [] },
    {
      label: "only a user message carries the run",
      saved: [{ role: "user", text: "Hello world", runId: "run-1" }],
    },
    {
      label: "the saved reply belongs to another run",
      saved: [reply({ runId: "run-0" })],
    },
    {
      label: "the saved reply has no run",
      saved: [reply({ runId: undefined })],
    },
    {
      label: "the saved reply is incomplete",
      saved: [reply({ status: { type: "incomplete" } })],
    },
    {
      label: "the saved reply is still streaming",
      saved: [reply({ status: { type: "running" } })],
    },
    {
      label: "the user stopped the saved reply",
      saved: [reply({ custom: { userStopped: true } })],
    },
    {
      label: "the saved reply recorded a run error",
      saved: [
        reply({
          custom: { runError: { code: "stale_run", message: "Stopped" } },
        }),
      ],
    },
  ])("ends unverified, not complete, when $label", async ({ saved }) => {
    const { terminal, deltas } = await followCutRun(saved);

    expect(deltas).toEqual(["Hello "]);
    expect(terminal).toMatchObject([
      { type: "run.failed", error: { code: "run_events_incomplete" } },
    ]);
  });
});
