import {
  createAgentThreadState,
  reduceAgentEvent,
} from "@agent-native/agentkit/client";
import type {
  AgentApprovalResponse,
  AgentEvent,
  AgentMessage,
} from "@agent-native/agentkit/protocol";
import {
  AGENT_TOOL_CALL_HISTORY_MEDIA_TYPE,
  AGENT_TOOL_RESULT_HISTORY_MEDIA_TYPE,
  agentEventSequenceEnd,
  createAgentKitProtocolVersionOffer,
  fingerprintAgentSubmissionAttachment,
  parseAgentEvent,
  resumeEntryFromApproval,
  submissionAttachmentsMatch,
} from "@agent-native/agentkit/protocol";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../extensions/url-safety.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../extensions/url-safety.js")>()),
  ssrfSafeFetch: (input: RequestInfo | URL, init?: RequestInit) =>
    globalThis.fetch(input, init),
}));

import { approvalKeyForHistory } from "../../agent/approval-key.js";
import {
  AUTO_CONTINUE_PROMPT,
  CONTINUE_OF_RUN_METADATA_KEY,
} from "../../agent/auto-continue.js";
import { buildUserContentWithAttachments } from "../../agent/production-agent.js";
import {
  BACKGROUND_FUNCTION_WALL_HEADROOM_MS,
  BACKGROUND_FUNCTION_WALL_MS,
} from "../../app-config/run-lifecycle-invariants.js";
import { preUploadAttachments } from "../../file-upload/pre-upload-attachments.js";
import {
  registerFileUploadProvider,
  unregisterFileUploadProvider,
} from "../../file-upload/registry.js";
import { PNG_BASE64 } from "../../file-upload/test-image-fixtures.js";
import {
  subscribeChatFirstOpenApp,
  subscribeChatFirstOpenBrowser,
} from "../chat-first-state.js";
import { createAgentKitProtocolAdapter } from "./agentkit-protocol.js";
import {
  MAX_SUBSCRIBE_FAILURES,
  RUN_UNVERIFIED_MESSAGE,
} from "./run-outcome.js";
import { createAgentNativeChatRuntime as createAgentNativeChatRuntimeImplementation } from "./runtime.js";
import type {
  AgentChatRuntime,
  AgentChatRuntimeEvent,
  AgentChatRuntimeTurn,
  AgentChatRuntimeTurnInput,
  ServerRunState,
} from "./runtime.js";

function createAgentNativeChatRuntime(
  options?: Parameters<typeof createAgentNativeChatRuntimeImplementation>[0],
) {
  const fetchImpl = options?.fetch ?? fetch;
  return createAgentNativeChatRuntimeImplementation({
    ...options,
    fetch: (async (input, init) => {
      if (String(input).includes("/_agent-native/agent-engine/status")) {
        return Response.json({ configured: true, chatEligible: true });
      }
      return fetchImpl(input, init);
    }) as typeof fetch,
  });
}

async function drain<T>(iterable: AsyncIterable<T>): Promise<T[]> {
  const values: T[] = [];
  for await (const value of iterable) values.push(value);
  return values;
}

function userMessage(text: string, id = "user-1"): AgentMessage {
  return {
    id,
    role: "user",
    parts: [{ type: "text", text }],
  };
}

function approvalResponse(
  decision: "approve" | "deny",
  input?: Record<string, unknown>,
): AgentApprovalResponse {
  return {
    decision,
    ...(input ? { input } : {}),
  };
}

const trustedMetadata = {
  actor: { id: "host-actor" },
  workspace: { id: "host-workspace" },
  organization: { id: "host-organization" },
  access: [{ id: "host-access" }],
  audit: { id: "host-audit" },
  trace: { traceId: "host-trace" },
  custom: "host-default",
  "x-agent-native": {
    identity: {
      actor: { id: "host-native-actor" },
      workspace: { id: "host-native-workspace" },
      organization: { id: "host-native-organization" },
    },
    access: { scope: "host" },
    audit: { id: "host-native-audit" },
    trace: { traceId: "host-native-trace" },
    context: { route: "host-default" },
  },
};

const callerMetadata = {
  actor: { id: "caller-actor" },
  workspace: { id: "caller-workspace" },
  organization: { id: "caller-organization" },
  access: [{ id: "caller-access" }],
  audit: { id: "caller-audit" },
  trace: { traceId: "caller-trace" },
  custom: "caller-value",
  "x-agent-native": {
    identity: {
      actor: { id: "caller-native-actor" },
      workspace: { id: "caller-native-workspace" },
      organization: { id: "caller-native-organization" },
    },
    access: { scope: "caller" },
    audit: { id: "caller-native-audit" },
    trace: { traceId: "caller-native-trace" },
    context: { route: "caller-route" },
  },
};

function expectTrustedMetadata(metadata: unknown): void {
  expect(metadata).toMatchObject({
    actor: trustedMetadata.actor,
    workspace: trustedMetadata.workspace,
    organization: trustedMetadata.organization,
    access: trustedMetadata.access,
    audit: trustedMetadata.audit,
    trace: trustedMetadata.trace,
    custom: "caller-value",
    "x-agent-native": {
      identity: trustedMetadata["x-agent-native"].identity,
      access: trustedMetadata["x-agent-native"].access,
      audit: trustedMetadata["x-agent-native"].audit,
      trace: trustedMetadata["x-agent-native"].trace,
      context: { route: "caller-route" },
    },
  });
}

function createRuntime(
  events: () => AsyncIterable<AgentChatRuntimeEvent>,
  overrides: Partial<AgentChatRuntime> = {},
): AgentChatRuntime {
  return {
    id: "runtime-test",
    kind: "external-agent",
    label: "Test runtime",
    capabilities: {
      messages: { streaming: true, history: true, attachments: true },
      ...overrides.capabilities,
    },
    async createSession() {
      return {
        id: "thread-1",
        runtimeId: "runtime-test",
        startTurn: async () => ({
          id: "turn-1",
          runId: "core-run-1",
          sessionId: "thread-1",
          events: events(),
        }),
      };
    },
    ...overrides,
  };
}

describe("a cleared draft", () => {
  async function replyParts(stream: Record<string, unknown>[]) {
    const transport = createAgentKitProtocolAdapter(
      createAgentNativeChatRuntime({
        apiUrl: "/_agent-native/agent-chat",
        fetch: (async () =>
          new Response(
            stream
              .map(
                (event, seq) =>
                  `data: ${JSON.stringify({ ...event, seq })}\n\n`,
              )
              .join(""),
            {
              headers: {
                "Content-Type": "text/event-stream",
                "X-Run-Id": "run-cleared",
              },
            },
          )) as typeof fetch,
      }),
    );
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Answer the question")],
    });
    let thread = createAgentThreadState("thread-1");
    let beforeCompletion: AgentMessage["parts"] | undefined;
    for await (const event of transport.subscribeToRun({
      threadId: "thread-1",
      runId,
    })) {
      if (event.type === "message.completed" && !beforeCompletion) {
        beforeCompletion = thread.messages.find(
          (message) => message.role === "assistant",
        )?.parts;
      }
      thread = reduceAgentEvent(thread, event);
    }
    await transport.dispose();
    return {
      beforeCompletion,
      final: thread.messages.find((message) => message.role === "assistant")
        ?.parts,
    };
  }

  const draft = [
    { type: "thinking", text: "Drafting." },
    { type: "text", text: "Answer A." },
    { type: "clear" },
  ];

  it("leaves the stream showing only what the agent wrote after it", async () => {
    const parts = await replyParts([
      ...draft,
      { type: "thinking", text: "Retrying." },
      { type: "text", text: "Answer B." },
      { type: "done" },
    ]);
    const answer = [
      expect.objectContaining({ type: "reasoning", text: "Retrying." }),
      expect.objectContaining({ type: "text", text: "Answer B." }),
    ];

    expect(parts.beforeCompletion).toEqual(answer);
    expect(parts.final).toEqual(answer);
  });

  it("starts the rewrite after a kept tool call as its own paragraph", async () => {
    const parts = await replyParts([
      { type: "text", text: "Checking." },
      { type: "tool_start", id: "tool-1", tool: "search", input: { q: "a" } },
      { type: "tool_done", id: "tool-1", tool: "search", result: "ok" },
      { type: "text", text: "Answer A." },
      { type: "clear" },
      { type: "text", text: "Answer B." },
      { type: "done" },
    ]);

    expect(parts.beforeCompletion).toEqual([
      expect.objectContaining({ type: "text", text: "Checking." }),
      expect.objectContaining({ type: "text", text: "Answer B." }),
    ]);
  });

  it("does not come back when the run then fails", async () => {
    const parts = await replyParts([
      ...draft,
      { type: "error", error: "The model stopped." },
    ]);

    expect(parts.final ?? []).toEqual([]);
  });
});

describe("createAgentKitProtocolAdapter", () => {
  it.each([undefined, false, true])(
    "preserves optional retryability (%s)",
    async (retryable) => {
      async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
        yield {
          type: "error",
          error: "fixture failure",
          ...(retryable === undefined ? {} : { recoverable: retryable }),
        };
      }
      const transport = createAgentKitProtocolAdapter(createRuntime(events));
      await transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Start")],
      });
      const received = await drain(
        transport.subscribeToRun({ threadId: "thread-1", runId: "core-run-1" }),
      );
      const failure = received.find((event) => event.type === "run.failed");
      expect(failure?.type).toBe("run.failed");
      expect(Object.hasOwn(failure?.error ?? {}, "retryable")).toBe(
        retryable !== undefined,
      );
      expect(failure?.error.retryable).toBe(retryable);
      await transport.dispose();
    },
  );

  it("shows live lease loss once without offering to resume the run", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "error",
        code: "aborted_execution_lease_lost",
        error: "The agent run was stopped before it finished.",
        recoverable: false,
      };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Start")],
      metadata: { "x-agent-native.startMessageId": "unrelated" },
    });
    const received = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId: "core-run-1" }),
    );
    expect(
      received.filter((event) => event.type === "run.failed"),
    ).toMatchObject([
      {
        metadata: { "x-agent-native.startMessageId": "user-1" },
        error: {
          code: "aborted_execution_lease_lost",
          message:
            "The agent run stopped because the server lost track of it. Unsaved output may be missing.",
          retryable: false,
        },
      },
    ]);
    await transport.dispose();
  });

  it("identifies the initiating prompt when a reconnected worker loses its lease", async () => {
    let running = true;
    const transport = createAgentKitProtocolAdapter(
      createRuntime(async function* () {}, {
        capabilities: { messages: { streaming: true }, resumableRuns: true },
        async readRunState() {
          return {
            runId: "restored",
            turnId: "turn-1",
            startMessageId: "source",
            status: running ? "running" : "aborted",
            terminalReason: running ? null : "aborted:execution_lease_lost",
          };
        },
        async subscribe() {
          running = false;
          return (async function* (): AsyncIterable<AgentChatRuntimeEvent> {})();
        },
      }),
    );
    try {
      const events = await drain(
        transport.subscribeToRun({ threadId: "thread-1", runId: "restored" }),
      );
      expect(events.find((event) => event.type === "run.failed")).toMatchObject(
        {
          metadata: { "x-agent-native.startMessageId": "source" },
          error: { code: "aborted_execution_lease_lost", retryable: false },
        },
      );
    } finally {
      await transport.dispose();
    }
  });

  it("maps runtime suggestion IDs to the protocol run ID", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "suggestions",
        suggestions: [
          {
            id: "suggestion-1",
            label: "Continue",
            prompt: "Continue the task",
            runId: "runtime-run-1",
          },
        ],
      };
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(
      createRuntime(events, {
        async createSession() {
          return {
            id: "thread-1",
            runtimeId: "runtime-test",
            startTurn: async () => ({
              id: "turn-1",
              runId: "protocol-run-1",
              sessionId: "thread-1",
              events: events(),
            }),
          };
        },
      }),
    );

    await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Start")],
    });
    const received = await drain(
      transport.subscribeToRun({
        threadId: "thread-1",
        runId: "protocol-run-1",
      }),
    );

    expect(
      received.find((event) => event.type === "suggestions.updated"),
    ).toMatchObject({
      runId: "protocol-run-1",
      suggestions: [{ id: "suggestion-1", runId: "protocol-run-1" }],
    });
  });

  it("forwards retry attachments as hidden internal continuations", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const startTurn = vi.fn(async (_input: AgentChatRuntimeTurnInput) => ({
      id: "turn-retry",
      runId: "run-retry",
      sessionId: "thread-1",
      events: events(),
    }));
    const runtime = createRuntime(events, {
      async createSession() {
        return {
          id: "thread-1",
          runtimeId: "runtime-test",
          startTurn,
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);

    await transport.startRun({
      threadId: "thread-1",
      messages: [
        {
          ...userMessage("Retry the uploaded deck"),
          metadata: { custom: { agentNativeRecoveryAction: "retry" } },
          parts: [
            { type: "text", text: "Retry the uploaded deck" },
            {
              type: "file",
              name: "portfolio.pptx",
              fileId: "file-1",
              mediaType:
                "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            },
          ],
        },
      ],
    });

    expect(startTurn).toHaveBeenCalledOnce();
    expect(startTurn.mock.calls[0][0]).toMatchObject({
      attachments: [
        {
          name: "portfolio.pptx",
          id: "file-1",
          mediaType:
            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        },
      ],
      metadata: { agentNativeInternalContinuation: true },
    });
  });

  it("forwards prior tool activity as structured history on the next turn", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const startTurn = vi.fn(async (_input: AgentChatRuntimeTurnInput) => ({
      id: "turn-history",
      runId: "run-history",
      sessionId: "thread-1",
      events: events(),
    }));
    const runtime = createRuntime(events, {
      async createSession() {
        return {
          id: "thread-1",
          runtimeId: "runtime-test",
          startTurn,
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);

    await transport.startRun({
      threadId: "thread-1",
      messages: [
        userMessage("Expand the document"),
        {
          id: "assistant-1",
          role: "assistant",
          parts: [
            { type: "text", text: "I retrieved the document." },
            {
              type: "data",
              mediaType: "application/x-agent-native-tool-call",
              data: {
                id: "call-get-document",
                name: "get_document",
                input: { documentId: "doc-1" },
                approvalKey: "get_document:approved",
                approvalAskId: "agent-tool-approval-doc-1",
              },
            },
            {
              type: "data",
              mediaType: "application/x-agent-native-tool-result",
              data: {
                id: "call-get-document",
                name: "get_document",
                resultText: "Document title: Project Brief",
                approvalPause: true,
                approvalAskId: "agent-tool-approval-doc-1",
              },
            },
            {
              type: "data",
              mediaType: "application/x-agent-native-tool-call",
              data: {
                id: "call-search-1",
                name: "docs-search",
                input: { query: "project brief" },
              },
            },
            {
              type: "data",
              mediaType: "application/x-agent-native-tool-result",
              data: {
                id: "call-search-1",
                name: "docs-search",
                result: [{ title: "Project Brief" }],
              },
            },
            {
              type: "data",
              mediaType: "application/x-agent-native-tool-call",
              data: {
                id: "call-search-2",
                name: "docs-search",
                input: { query: "roadmap" },
              },
            },
            {
              type: "data",
              mediaType: "application/x-agent-native-tool-result",
              data: {
                id: "call-search-2",
                name: "docs-search",
                resultText: "Provider timed out.",
                isError: true,
              },
            },
          ],
        },
        userMessage("Which tools did you call?"),
      ],
    });

    expect(startTurn.mock.calls[0]?.[0]).toMatchObject({
      prompt: "Which tools did you call?",
      messages: [
        expect.objectContaining({
          role: "user",
          content: [{ type: "text", text: "Expand the document" }],
        }),
        expect.objectContaining({
          id: "assistant-1",
          role: "assistant",
          content: [
            { type: "text", text: "I retrieved the document." },
            {
              type: "tool-call",
              toolCallId: "call-get-document",
              toolName: "get_document",
              input: { documentId: "doc-1" },
              approval: {
                approvalKey: "get_document:approved",
                askId: "agent-tool-approval-doc-1",
              },
            },
            {
              type: "tool-result",
              toolCallId: "call-get-document",
              toolName: "get_document",
              resultText: "Document title: Project Brief",
              approvalPause: true,
              approvalAskId: "agent-tool-approval-doc-1",
            },
            {
              type: "tool-call",
              toolCallId: "call-search-1",
              toolName: "docs-search",
              input: { query: "project brief" },
            },
            {
              type: "tool-result",
              toolCallId: "call-search-1",
              toolName: "docs-search",
              result: [{ title: "Project Brief" }],
            },
            {
              type: "tool-call",
              toolCallId: "call-search-2",
              toolName: "docs-search",
              input: { query: "roadmap" },
            },
            {
              type: "tool-result",
              toolCallId: "call-search-2",
              toolName: "docs-search",
              resultText: "Provider timed out.",
              isError: true,
            },
          ],
        }),
        expect.objectContaining({
          role: "user",
          content: [{ type: "text", text: "Which tools did you call?" }],
        }),
      ],
    });
  });

  it("forwards the after-setup resume marker to the turn the server claims it from", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const startTurn = vi.fn(async (_input: AgentChatRuntimeTurnInput) => ({
      id: "turn-resume",
      runId: "run-resume",
      sessionId: "thread-1",
      events: events(),
    }));
    const runtime = createRuntime(events, {
      async createSession() {
        return {
          id: "thread-1",
          runtimeId: "runtime-test",
          startTurn,
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const custom = {
      agentNativeRecoveryAction: "retry",
      agentNativeRecoveryOfRunId: "run-refused",
      agentNativeResumeAfterSetup: true,
    };

    await transport.startRun({
      threadId: "thread-1",
      messages: [{ ...userMessage("Create a deck"), metadata: { custom } }],
      options: { metadata: { custom } },
    });

    expect(startTurn.mock.calls[0][0].metadata).toMatchObject({
      agentNativeInternalContinuation: true,
      custom,
    });
  });

  it("dispatches completed app and browser tools through the AgentKit transport", async () => {
    const listeners = new Map<string, Set<(event: unknown) => void>>();
    const fakeWindow = {
      addEventListener(type: string, listener: (event: unknown) => void) {
        const current = listeners.get(type) ?? new Set();
        current.add(listener);
        listeners.set(type, current);
      },
      removeEventListener(type: string, listener: (event: unknown) => void) {
        listeners.get(type)?.delete(listener);
      },
      dispatchEvent(event: { type: string }) {
        for (const listener of listeners.get(event.type) ?? []) listener(event);
        return true;
      },
    };
    class FakeCustomEvent {
      readonly type: string;
      readonly detail: unknown;

      constructor(type: string, init: { detail: unknown }) {
        this.type = type;
        this.detail = init.detail;
      }
    }
    vi.stubGlobal("window", fakeWindow);
    vi.stubGlobal("CustomEvent", FakeCustomEvent);
    const appDetails: unknown[] = [];
    const browserDetails: unknown[] = [];
    const unsubscribeApp = subscribeChatFirstOpenApp((detail) =>
      appDetails.push(detail),
    );
    const unsubscribeBrowser = subscribeChatFirstOpenBrowser((detail) =>
      browserDetails.push(detail),
    );
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "tool-done",
        toolCallId: "app-1",
        toolName: "open_app",
        status: "completed",
        resultText: JSON.stringify({ app: "mail", path: "/inbox" }),
      };
      yield {
        type: "tool-done",
        toolCallId: "browser-1",
        toolName: "open_browser",
        status: "completed",
        resultText: JSON.stringify({
          url: "https://example.test/docs",
          title: "Docs",
        }),
      };
      yield { type: "done", reason: "complete" };
    }

    try {
      const transport = createAgentKitProtocolAdapter(createRuntime(events));
      const { runId } = await transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Open the mail app")],
      });
      await drain(transport.subscribeToRun({ threadId: "thread-1", runId }));
      expect(appDetails).toEqual([{ app: "mail", path: "/inbox" }]);
      expect(browserDetails).toEqual([
        { url: "https://example.test/docs", title: "Docs" },
      ]);
    } finally {
      unsubscribeApp();
      unsubscribeBrowser();
      vi.unstubAllGlobals();
    }
  });

  it("shows a run-code program that exited nonzero as a failed call", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "tool-done",
        toolCallId: "code-failed",
        toolName: "run-code",
        status: "completed",
        resultText:
          "exitCode: 1\n\nstderr:\nUnhandled error: Cannot read properties of null",
      };
      yield {
        type: "tool-done",
        toolCallId: "code-ok",
        toolName: "run-code",
        status: "completed",
        resultText: "stdout:\nexitCode: 1 is just text here",
      };
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Run it")],
    });
    const tools = Object.fromEntries(
      (await drain(transport.subscribeToRun({ threadId: "thread-1", runId })))
        .flatMap((event) => (event.type === "tool.updated" ? [event] : []))
        .map((event) => [event.toolCall.id, event.toolCall]),
    );
    expect(tools["code-failed"]).toMatchObject({
      status: "failed",
      error: {
        code: "program_failed",
        message: "Cannot read properties of null",
      },
    });
    expect(tools["code-ok"]).toMatchObject({ status: "completed" });
    expect(tools["code-ok"]?.error).toBeUndefined();
  });

  it("resumes a durable runtime stream from the last observed event cursor", async () => {
    async function* disconnected(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "status",
        message: "Connected to the runtime",
        metadata: { seq: 4 },
      };
      throw new TypeError("The stream connection was interrupted.");
    }
    const resume = vi.fn(
      async (
        input: Parameters<NonNullable<AgentChatRuntime["resume"]>>[0],
      ) => ({
        id: input.turnId ?? "turn-1",
        sessionId: input.sessionId ?? "thread-1",
        runId: input.runId,
        events: (async function* () {
          yield {
            type: "message-start",
            metadata: { seq: 5 },
            message: {
              id: "assistant-resumed",
              role: "assistant",
              content: [],
            },
          } as const;
          yield {
            type: "message-delta",
            metadata: { seq: 6 },
            messageId: "assistant-resumed",
            delta: { type: "text", text: "Resumed after reconnect." },
          } as const;
          yield {
            type: "message-done",
            metadata: { seq: 7 },
            message: {
              id: "assistant-resumed",
              role: "assistant",
              content: [{ type: "text", text: "Resumed after reconnect." }],
            },
          } as const;
          yield {
            type: "done",
            reason: "complete",
            metadata: { seq: 8 },
          } as const;
        })(),
      }),
    );
    const runtime = createRuntime(disconnected, {
      capabilities: {
        messages: { streaming: true, history: true, attachments: true },
        resumableRuns: true,
      },
      resume,
    });
    const transport = createAgentKitProtocolAdapter(runtime);

    expect(transport.capabilities?.resumableRuns).toBe(true);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Continue after reconnect")],
    });
    const events = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    expect(resume).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: "thread-1",
        runId,
        after: 5,
      }),
    );
    expect(
      events.find((event) => event.type === "message.completed"),
    ).toMatchObject({
      type: "message.completed",
      message: {
        parts: [{ type: "text", text: "Resumed after reconnect." }],
      },
    });
    expect(events.at(-1)?.type).toBe("run.completed");
    await transport.dispose();
  });

  it("bounds retries when a durable resume endpoint keeps failing", async () => {
    async function* disconnected(): AsyncIterable<AgentChatRuntimeEvent> {
      throw new TypeError("The stream connection was interrupted.");
    }
    const resume = vi.fn(async () => {
      throw new TypeError("The resume connection was interrupted.");
    });
    const transport = createAgentKitProtocolAdapter(
      createRuntime(disconnected, {
        capabilities: {
          messages: { streaming: true, history: true, attachments: true },
          resumableRuns: true,
        },
        resume,
      }),
    );

    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Recover")],
    });
    const events = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    expect(resume).toHaveBeenCalledTimes(3);
    expect(events.at(-1)).toMatchObject({
      type: "run.failed",
      error: { message: "The resume connection was interrupted." },
    });
    await transport.dispose();
  });

  it("rejects resume entries on ordinary Core run starts", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events);
    const createSession = vi.spyOn(runtime, "createSession");
    const transport = createAgentKitProtocolAdapter(runtime);

    await expect(
      transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Continue")],
        resume: [
          resumeEntryFromApproval({
            approvalId: "approval-1",
            response: approvalResponse("approve"),
          }),
        ],
      }),
    ).rejects.toThrow("startRun.resume");
    expect(createSession).not.toHaveBeenCalled();
  });

  it("forwards file parts from the latest user message as turn attachments", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events);
    let startedTurn: unknown;
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: "runtime-test",
      startTurn: async (turn) => {
        startedTurn = turn;
        return {
          id: "turn-1",
          runId: "core-run-1",
          sessionId: "thread-1",
          events: events(),
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);

    await transport.startRun({
      threadId: "thread-1",
      messages: [
        {
          id: "original",
          role: "user",
          parts: [{ type: "text", text: "Summarize the report" }],
        },
        {
          id: "retry",
          role: "user",
          parts: [
            { type: "text", text: "Summarize the report" },
            {
              type: "file",
              name: "brief.pdf",
              mediaType: "application/pdf",
              url: "/uploads/brief.pdf",
            },
          ],
          metadata: {
            custom: { agentNativeRecoveryAction: "retry" },
          },
        },
      ],
    });

    expect(startedTurn).toMatchObject({
      prompt: "Summarize the report",
      metadata: { agentNativeInternalContinuation: true },
      attachments: [
        {
          name: "brief.pdf",
          mediaType: "application/pdf",
          url: "/uploads/brief.pdf",
        },
      ],
    });
  });

  it("preserves uploaded image bytes from protocol parts through model content", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events);
    let startedTurn: AgentChatRuntimeTurnInput | undefined;
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: "runtime-test",
      startTurn: async (turn) => {
        startedTurn = turn;
        return {
          id: "turn-1",
          runId: "core-run-1",
          sessionId: "thread-1",
          events: events(),
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const imageUrl = `data:image/png;base64,${PNG_BASE64}`;

    await transport.startRun({
      threadId: "thread-1",
      messages: [
        {
          id: "user-image",
          role: "user",
          parts: [
            { type: "text", text: "Match this visual reference" },
            {
              type: "file",
              name: "reference.png",
              // AgentKitAssistantChat used this sentinel before it learned to
              // retain the data URL's real MIME type.
              mediaType: "image",
              url: imageUrl,
            },
          ],
        },
      ],
    });

    expect(startedTurn?.attachments).toMatchObject([
      {
        type: "image",
        name: "reference.png",
        mediaType: "image/png",
        contentType: "image/png",
        url: imageUrl,
      },
    ]);
    const preUploaded = await preUploadAttachments({
      attachments:
        startedTurn?.attachments?.map((attachment) => ({
          ...attachment,
          type: attachment.type ?? "file",
        })) ?? [],
      ownerEmail: null,
    });
    expect(
      buildUserContentWithAttachments({
        text: "Match this visual reference",
        attachments: preUploaded.attachments,
      }),
    ).toContainEqual({
      type: "image",
      data: PNG_BASE64,
      mediaType: "image/png",
    });
  });

  it("hydrates a provider-owned upload URL through protocol, runtime, and model input", async () => {
    const providerId = "agentkit-protocol-owned-attachment-test";
    registerFileUploadProvider({
      id: providerId,
      name: "Protocol attachment test storage",
      isConfigured: () => true,
      isOwnedUrl: (url) =>
        new URL(url).origin === "https://storage.example.test",
      upload: async () => ({
        url: "https://storage.example.test/uploads/test.png",
        provider: providerId,
      }),
    });
    const fetchMock = vi.fn(
      async () =>
        new Response(Buffer.from(PNG_BASE64, "base64"), {
          status: 200,
          headers: {
            "content-type": "image/png",
            "content-length": String(
              Buffer.from(PNG_BASE64, "base64").byteLength,
            ),
          },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    try {
      async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
        yield { type: "done", reason: "complete" };
      }
      const runtime = createRuntime(events);
      let startedTurn: AgentChatRuntimeTurnInput | undefined;
      runtime.createSession = async () => ({
        id: "thread-1",
        runtimeId: "runtime-test",
        startTurn: async (turn) => {
          startedTurn = turn;
          return {
            id: "turn-1",
            runId: "core-run-1",
            sessionId: "thread-1",
            events: events(),
          };
        },
      });
      const transport = createAgentKitProtocolAdapter(runtime);
      await transport.startRun({
        threadId: "thread-1",
        messages: [
          {
            id: "user-owned-image",
            role: "user",
            parts: [
              { type: "text", text: "Use the attached reference" },
              {
                type: "file",
                name: "reference.png",
                mediaType: "image/png",
                url: "https://storage.example.test/uploads/test.png",
              },
            ],
          },
        ],
      });

      const preUploaded = await preUploadAttachments({
        attachments:
          startedTurn?.attachments?.map((attachment) => ({
            ...attachment,
            type: attachment.type ?? "file",
          })) ?? [],
        ownerEmail: null,
      });
      expect(preUploaded.readFailures).toEqual([]);
      expect(
        buildUserContentWithAttachments({
          text: "Use the attached reference",
          attachments: preUploaded.attachments,
        }),
      ).toContainEqual({
        type: "image",
        data: PNG_BASE64,
        mediaType: "image/png",
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      unregisterFileUploadProvider(providerId);
      vi.unstubAllGlobals();
    }
  });

  it("keeps an unknown file MIME as a model file part instead of dropping it", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events);
    let startedTurn: AgentChatRuntimeTurnInput | undefined;
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: "runtime-test",
      startTurn: async (turn) => {
        startedTurn = turn;
        return {
          id: "turn-1",
          runId: "core-run-1",
          sessionId: "thread-1",
          events: events(),
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const fileUrl = `data:application/x-unrecognized;base64,${PNG_BASE64}`;

    await transport.startRun({
      threadId: "thread-1",
      messages: [
        {
          id: "user-file",
          role: "user",
          parts: [
            { type: "text", text: "Inspect this file" },
            {
              type: "file",
              name: "unknown.bin",
              // The data URL's explicit MIME must beat a stale image sentinel.
              mediaType: "image",
              url: fileUrl,
            },
          ],
        },
      ],
    });

    expect(startedTurn?.attachments).toMatchObject([
      {
        type: "file",
        name: "unknown.bin",
        mediaType: "application/x-unrecognized",
        contentType: "application/x-unrecognized",
      },
    ]);
    const preUploaded = await preUploadAttachments({
      attachments:
        startedTurn?.attachments?.map((attachment) => ({
          ...attachment,
          type: attachment.type ?? "file",
        })) ?? [],
      ownerEmail: null,
    });
    expect(
      buildUserContentWithAttachments({
        text: "Inspect this file",
        attachments: preUploaded.attachments,
      }),
    ).toContainEqual({
      type: "file",
      data: PNG_BASE64,
      mediaType: "application/x-unrecognized",
      filename: "unknown.bin",
    });
  });

  it("pauses for a typed connection request and resumes the same run", async () => {
    async function* connectionEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "connection-request",
        requestId: "connection-1",
        provider: "slack",
        reason: "connect",
        appId: "dispatch",
        detail: "Connect Slack to verify the workflow.",
      };
      await new Promise<void>(() => {});
    }
    const continueTurn = vi.fn(async () => ({
      id: "turn-2",
      sessionId: "thread-1",
      events: (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
        yield { type: "done", reason: "complete" };
      })(),
    }));
    const runtime = createRuntime(connectionEvents, {
      capabilities: {
        messages: { streaming: true },
        rich: { connectionRequests: true },
      },
    });
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        sessionId: "thread-1",
        events: connectionEvents(),
      }),
      continueTurn,
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const discovery = await transport.discoverCapabilities?.({
      protocol: { protocol: "agentkit", versions: [1] },
    });
    expect(discovery?.capabilities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "connectionRequests",
          state: "available",
        }),
      ]),
    );
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Verify Slack")],
    });
    const iterator = transport
      .subscribeToRun({ threadId: "thread-1", runId })
      [Symbol.asyncIterator]();
    const observed: AgentEvent[] = [];
    while (true) {
      const next = await iterator.next();
      if (next.done) break;
      observed.push(next.value);
      if (next.value.type === "connection.requested") break;
    }
    expect(observed.at(-1)).toMatchObject({
      type: "connection.requested",
      request: {
        provider: "slack",
        reason: "connect",
        status: "requested",
      },
    });
    expect((await iterator.next()).done).toBe(true);

    await transport.resolveConnectionRequest?.({
      threadId: "thread-1",
      runId,
      requestId: "connection-1",
      response: { status: "connected", connectionId: "workspace-slack" },
    });
    const resumed = await drain(
      transport.subscribeToRun({
        threadId: "thread-1",
        runId,
        afterSequence: observed.at(-1)?.sequence,
      }),
    );

    expect(continueTurn).toHaveBeenCalledWith({
      turnId: "turn-1",
      connection: {
        id: "slack",
        status: "connected",
        connectionId: "workspace-slack",
        message: undefined,
      },
      abortSignal: expect.any(AbortSignal),
    });
    expect(resumed.at(-1)?.type).toBe("run.completed");
  });

  it("settles an excluded decline after the backing run has expired", async () => {
    async function* noEvents(): AsyncIterable<AgentChatRuntimeEvent> {}
    const transport = createAgentKitProtocolAdapter(
      createRuntime(noEvents, {
        capabilities: {
          messages: { streaming: true },
          resumableRuns: true,
          rich: { connectionRequests: true },
        },
        async readRunState() {
          return {
            status: "missing",
            pendingConnectionRequestId: null,
          };
        },
        async subscribe() {
          return noEvents();
        },
      }),
    );

    await expect(
      transport.resolveConnectionRequest?.({
        threadId: "thread-1",
        runId: "expired-run",
        requestId: "expired-request",
        response: { status: "declined" },
      }),
    ).resolves.toBeUndefined();
    await transport.dispose();
  });

  it("does not accept a decline when a non-resumable run cannot be verified", async () => {
    async function* noEvents(): AsyncIterable<AgentChatRuntimeEvent> {}
    const transport = createAgentKitProtocolAdapter(
      createRuntime(noEvents, {
        capabilities: {
          messages: { streaming: true },
          rich: { connectionRequests: true },
        },
      }),
    );

    await expect(
      transport.resolveConnectionRequest?.({
        threadId: "thread-1",
        runId: "unknown-run",
        requestId: "unknown-request",
        response: { status: "declined" },
      }),
    ).rejects.toThrow("Unknown AgentKit run: unknown-run");
    await transport.dispose();
  });

  it("does not treat an unrecorded live successor request as a stale decline", async () => {
    async function* noEvents(): AsyncIterable<AgentChatRuntimeEvent> {}
    let markSubscriptionStarted!: () => void;
    const subscriptionStarted = new Promise<void>((resolve) => {
      markSubscriptionStarted = resolve;
    });
    let releaseSubscription!: () => void;
    const subscriptionEnded = new Promise<void>((resolve) => {
      releaseSubscription = resolve;
    });
    const subscribe = vi.fn(
      async ({ abortSignal }: { abortSignal?: AbortSignal }) => {
        markSubscriptionStarted();
        return (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
          await new Promise<void>((resolve) => {
            if (abortSignal?.aborted) {
              resolve();
              return;
            }
            abortSignal?.addEventListener("abort", resolve, { once: true });
          });
          releaseSubscription();
        })();
      },
    );
    const transport = createAgentKitProtocolAdapter(
      createRuntime(noEvents, {
        capabilities: {
          messages: { streaming: true },
          resumableRuns: true,
          rich: { connectionRequests: true },
        },
        async createSession() {
          return {
            id: "thread-1",
            runtimeId: "runtime-test",
            startTurn: async () => ({
              id: "turn-1",
              runId: "successor-run",
              sessionId: "thread-1",
              events: noEvents(),
            }),
          };
        },
        async readRunState() {
          return {
            status: "running",
            runId: "successor-run",
            turnId: "turn-1",
            terminalReason: null,
            pendingConnectionRequestId: null,
          };
        },
        subscribe,
      }),
    );

    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const decline = transport.resolveConnectionRequest!({
        threadId: "thread-1",
        runId: "previous-run",
        requestId: "previous-request",
        response: { status: "declined" },
      });
      await subscriptionStarted;
      await expect(
        Promise.race([
          decline,
          new Promise((resolve) => {
            timeout = setTimeout(() => resolve("still waiting"), 50);
          }),
        ]),
      ).rejects.toThrow(
        "Could not verify whether the restored connection request is still pending.",
      );
      expect(subscribe).toHaveBeenCalledWith(
        expect.objectContaining({ runId: "successor-run" }),
      );
    } finally {
      if (timeout) clearTimeout(timeout);
      await transport.dispose();
      await subscriptionEnded;
    }
  });

  it("retries a restored decline after its first replay wait times out", async () => {
    vi.useFakeTimers();
    async function* noEvents(): AsyncIterable<AgentChatRuntimeEvent> {}
    let markSubscriptionStarted!: () => void;
    const subscriptionStarted = new Promise<void>((resolve) => {
      markSubscriptionStarted = resolve;
    });
    let releaseRequestReplay!: () => void;
    const requestReplay = new Promise<void>((resolve) => {
      releaseRequestReplay = resolve;
    });
    let releaseSubscription!: () => void;
    const subscriptionEnded = new Promise<void>((resolve) => {
      releaseSubscription = resolve;
    });
    const subscribe = vi.fn(async () => {
      markSubscriptionStarted();
      return (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
        try {
          await requestReplay;
          yield {
            type: "connection-request",
            requestId: "restored-request",
            provider: "gong",
            reason: "connect",
          };
        } finally {
          releaseSubscription();
        }
      })();
    });
    const continueTurn = vi.fn(async () => ({
      id: "turn-2",
      runId: "run-2",
      sessionId: "thread-1",
      events: noEvents(),
    }));
    const transport = createAgentKitProtocolAdapter(
      createRuntime(noEvents, {
        capabilities: {
          messages: { streaming: true },
          resumableRuns: true,
          rich: { connectionRequests: true },
        },
        async createSession() {
          return {
            id: "thread-1",
            runtimeId: "runtime-test",
            startTurn: async () => ({
              id: "turn-1",
              runId: "restored-run",
              sessionId: "thread-1",
              events: noEvents(),
            }),
            continueTurn,
          };
        },
        async readRunState() {
          return {
            status: "running",
            runId: "restored-run",
            turnId: "turn-1",
            terminalReason: null,
            pendingConnectionRequestId: "restored-request",
          };
        },
        subscribe,
      }),
    );

    try {
      const decline = transport.resolveConnectionRequest!({
        threadId: "thread-1",
        runId: "restored-run",
        requestId: "restored-request",
        response: { status: "declined" },
      });
      const declineAssertion = expect(decline).rejects.toMatchObject({
        code: "connection_request_unverified",
        retryable: true,
        message:
          "Could not verify whether the restored connection request is still pending.",
      });
      await subscriptionStarted;
      await vi.advanceTimersByTimeAsync(5_000);
      await declineAssertion;
      expect(continueTurn).not.toHaveBeenCalled();
      expect(subscribe).toHaveBeenCalledWith(
        expect.objectContaining({ runId: "restored-run", after: 0 }),
      );

      const retry = transport.resolveConnectionRequest!({
        threadId: "thread-1",
        runId: "restored-run",
        requestId: "restored-request",
        response: { status: "declined" },
      });
      releaseRequestReplay();
      await retry;
      expect(continueTurn).toHaveBeenCalledOnce();
      expect(subscribe).toHaveBeenCalledOnce();
    } finally {
      releaseRequestReplay();
      vi.useRealTimers();
      await transport.dispose();
      await subscriptionEnded;
    }
  });

  it("does not apply a restored decline replay check to later requests", async () => {
    async function* noEvents(): AsyncIterable<AgentChatRuntimeEvent> {}
    async function* laterConnectionEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "connection-request",
        requestId: "later-request",
        provider: "calendar",
        reason: "connect",
      };
    }
    let continuationCount = 0;
    const continueTurn = vi.fn(async () => {
      continuationCount += 1;
      return continuationCount === 1
        ? {
            id: "turn-2",
            runId: "run-2",
            sessionId: "thread-1",
            events: laterConnectionEvents(),
          }
        : {
            id: "turn-3",
            runId: "run-3",
            sessionId: "thread-1",
            events: noEvents(),
          };
    });
    const transport = createAgentKitProtocolAdapter(
      createRuntime(noEvents, {
        capabilities: {
          messages: { streaming: true },
          resumableRuns: true,
          rich: { connectionRequests: true },
        },
        async createSession() {
          return {
            id: "thread-1",
            runtimeId: "runtime-test",
            startTurn: async () => ({
              id: "turn-1",
              runId: "restored-run",
              sessionId: "thread-1",
              events: noEvents(),
            }),
            continueTurn,
          };
        },
        async readRunState() {
          return {
            status: "running",
            runId: "restored-run",
            turnId: "turn-1",
            terminalReason: null,
            pendingConnectionRequestId: "restored-request",
          };
        },
        async subscribe() {
          return (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
            yield {
              type: "connection-request",
              requestId: "restored-request",
              provider: "gong",
              reason: "connect",
            };
          })();
        },
      }),
    );

    try {
      await transport.resolveConnectionRequest?.({
        threadId: "thread-1",
        runId: "restored-run",
        requestId: "restored-request",
        response: { status: "declined" },
      });
      for await (const event of transport.subscribeToRun({
        threadId: "thread-1",
        runId: "run-2",
      })) {
        if (
          event.type === "connection.requested" &&
          event.request.id === "later-request"
        ) {
          break;
        }
      }
      await transport.resolveConnectionRequest?.({
        threadId: "thread-1",
        runId: "run-2",
        requestId: "later-request",
        response: { status: "declined" },
      });

      expect(continueTurn).toHaveBeenCalledTimes(2);
    } finally {
      await transport.dispose();
    }
  });

  it("restores the pending request before declining an excluded provider", async () => {
    async function* noEvents(): AsyncIterable<AgentChatRuntimeEvent> {}
    const subscribe = vi.fn(async () => {
      return (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
        yield {
          type: "connection-request",
          requestId: "restored-request",
          provider: "gong",
          reason: "connect",
        };
      })();
    });
    const continueTurn = vi.fn(async () => ({
      id: "turn-2",
      runId: "run-2",
      sessionId: "thread-1",
      events: noEvents(),
    }));
    const transport = createAgentKitProtocolAdapter(
      createRuntime(noEvents, {
        capabilities: {
          messages: { streaming: true },
          resumableRuns: true,
          rich: { connectionRequests: true },
        },
        async createSession() {
          return {
            id: "thread-1",
            runtimeId: "runtime-test",
            startTurn: async () => ({
              id: "turn-1",
              runId: "run-1",
              sessionId: "thread-1",
              events: noEvents(),
            }),
            continueTurn,
          };
        },
        async readRunState() {
          return {
            status: "running",
            runId: "successor-run",
            turnId: "turn-1",
            terminalReason: null,
            pendingConnectionRequestId: "restored-request",
          };
        },
        subscribe,
      }),
    );

    await expect(
      transport.resolveConnectionRequest?.({
        threadId: "thread-1",
        runId: "run-1",
        requestId: "restored-request",
        response: { status: "declined" },
      }),
    ).resolves.toBeUndefined();

    expect(subscribe).toHaveBeenCalledWith(
      expect.objectContaining({ runId: "successor-run", after: 0 }),
    );
    expect(continueTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        turnId: "turn-1",
        connection: { id: "gong", status: "declined" },
      }),
    );
    await transport.dispose();
  });

  it("replays declined requests for resumable runtimes without run authority", async () => {
    async function* noEvents(): AsyncIterable<AgentChatRuntimeEvent> {}
    async function* connectionEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "connection-request",
        requestId: "resumed-request",
        provider: "gong",
        reason: "connect",
      };
    }
    const continueTurn = vi.fn(async () => ({
      id: "turn-2",
      runId: "run-2",
      sessionId: "thread-1",
      events: noEvents(),
    }));
    const resume = vi.fn(async ({ runId }: { runId: string }) => ({
      id: "turn-1",
      runId,
      sessionId: "thread-1",
      events: connectionEvents(),
    }));
    const transport = createAgentKitProtocolAdapter(
      createRuntime(noEvents, {
        capabilities: {
          messages: { streaming: true },
          resumableRuns: true,
          rich: { connectionRequests: true },
        },
        async createSession() {
          return {
            id: "thread-1",
            runtimeId: "runtime-test",
            startTurn: async () => ({
              id: "turn-1",
              runId: "run-1",
              sessionId: "thread-1",
              events: noEvents(),
            }),
            continueTurn,
          };
        },
        resume,
      }),
    );

    await expect(
      transport.resolveConnectionRequest?.({
        threadId: "thread-1",
        runId: "restored-run",
        requestId: "resumed-request",
        response: { status: "declined" },
      }),
    ).resolves.toBeUndefined();

    expect(resume).toHaveBeenCalledWith(
      expect.objectContaining({ runId: "restored-run" }),
    );
    expect(continueTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        turnId: "turn-1",
        connection: { id: "gong", status: "declined" },
      }),
    );
    await transport.dispose();
  });

  it("only ignores a stale decline when its pending run was cancelled", async () => {
    const cancel = vi.fn(async () => ({ status: "cancelled" as const }));
    const continueTurn = vi.fn();
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "connection-request",
        requestId: "cancelled-request",
        provider: "gong",
        reason: "connect",
      };
    }
    const runtime = createRuntime(events, {
      capabilities: {
        messages: { streaming: true },
        rich: { connectionRequests: true },
      },
    });
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        runId: "cancelled-run",
        sessionId: "thread-1",
        events: events(),
        cancel,
      }),
      continueTurn,
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Open the connection request")],
    });
    const iterator = transport
      .subscribeToRun({ threadId: "thread-1", runId })
      [Symbol.asyncIterator]();
    while (true) {
      const next = await iterator.next();
      if (next.value?.type === "connection.requested") break;
    }
    expect((await iterator.next()).done).toBe(true);

    await transport.cancelRun({ threadId: "thread-1", runId });

    await expect(
      transport.resolveConnectionRequest?.({
        threadId: "thread-1",
        runId,
        requestId: "cancelled-request",
        response: { status: "declined" },
      }),
    ).resolves.toBeUndefined();
    for (const status of ["connected", "failed"] as const) {
      await expect(
        transport.resolveConnectionRequest?.({
          threadId: "thread-1",
          runId,
          requestId: "cancelled-request",
          response: { status },
        }),
      ).rejects.toThrow("already terminal");
    }
    expect(continueTurn).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledWith({ reason: "user" });
    await transport.dispose();
  });

  it.each(["succeeds", "fails"] as const)(
    "settles connection failure after a pending stop %s",
    async (stopOutcome) => {
      const stop = Promise.withResolvers<{ status: "cancelled" }>();
      async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
        yield {
          type: "connection-request",
          requestId: "connection-1",
          provider: "slack",
          reason: "connect",
        };
      }
      const runtime = createRuntime(events, {
        capabilities: {
          messages: { streaming: true },
          rich: { connectionRequests: true },
        },
      });
      runtime.createSession = async () => ({
        id: "thread-1",
        runtimeId: runtime.id,
        startTurn: async () => ({
          id: "turn-1",
          runId: "runtime-run-1",
          sessionId: "thread-1",
          events: events(),
          cancel: () => stop.promise,
        }),
      });
      const transport = createAgentKitProtocolAdapter(runtime);
      try {
        const { runId } = await transport.startRun({
          threadId: "thread-1",
          messages: [userMessage("Verify Slack")],
        });
        const paused = await drain(
          transport.subscribeToRun({ threadId: "thread-1", runId }),
        );
        const resolveConnectionRequest = transport.resolveConnectionRequest;
        if (!resolveConnectionRequest)
          throw new Error("Expected connection support");
        const resolveConnection = () =>
          resolveConnectionRequest({
            threadId: "thread-1",
            runId,
            requestId: "connection-1",
            response: {
              status: "failed",
              message: "Slack rejected the setup.",
            },
          });
        const cancelling = transport.cancelRun({ threadId: "thread-1", runId });
        const cancellationResult = cancelling.then(
          () => "cancelled",
          () => "failed",
        );
        let readerFinished = false;
        const remaining = drain(
          transport.subscribeToRun({
            threadId: "thread-1",
            runId,
            afterSequence: paused.at(-1)?.sequence,
          }),
        ).then((events) => {
          readerFinished = true;
          return events;
        });
        const resolution = resolveConnection().then(
          () => "resolved",
          (error: unknown) => error,
        );
        await new Promise<void>((resolve) => setImmediate(resolve));
        const finishedBeforeStop = readerFinished;
        if (stopOutcome === "succeeds") stop.resolve({ status: "cancelled" });
        else stop.reject(new Error("Stop failed"));
        expect(await cancellationResult).toBe(
          stopOutcome === "succeeds" ? "cancelled" : "failed",
        );
        const resolutionResult = await resolution;
        if (stopOutcome === "succeeds") {
          expect(resolutionResult).toBeInstanceOf(Error);
          expect(String(resolutionResult)).toContain("already terminal");
        } else {
          expect(resolutionResult).toBe("resolved");
        }
        const terminal = await remaining;
        expect(finishedBeforeStop).toBe(false);
        expect(terminal.map((event) => event.type)).toEqual(
          stopOutcome === "succeeds"
            ? ["run.status", "run.cancelled"]
            : ["connection.updated", "run.status", "run.failed"],
        );
        expect(terminal.at(-1)).toMatchObject(
          stopOutcome === "succeeds"
            ? { type: "run.cancelled" }
            : { type: "run.failed", error: { code: "connection_failed" } },
        );
        expect(
          terminal.filter(
            (event) =>
              event.type === "run.cancelled" ||
              event.type === "run.failed" ||
              event.type === "run.completed",
          ),
        ).toHaveLength(1);
      } finally {
        await transport.dispose();
      }
    },
  );

  it.each(["fails", "succeeds"] as const)(
    "keeps a live reader through a queued connection continuation that %s",
    async (outcome) => {
      const stop = Promise.withResolvers<{ status: "cancelled" }>();
      const continuationStarted = Promise.withResolvers<void>();
      const continuation = Promise.withResolvers<AgentChatRuntimeTurn>();
      async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
        yield {
          type: "connection-request",
          requestId: "connection-1",
          provider: "slack",
          reason: "connect",
        };
      }
      const runtime = createRuntime(events, {
        capabilities: {
          messages: { streaming: true },
          rich: { connectionRequests: true },
        },
      });
      const continueTurn = vi.fn(() => {
        continuationStarted.resolve();
        return continuation.promise;
      });
      runtime.createSession = async () => ({
        id: "thread-1",
        runtimeId: runtime.id,
        startTurn: async () => ({
          id: "turn-1",
          runId: "runtime-run-1",
          sessionId: "thread-1",
          events: events(),
          cancel: () => stop.promise,
        }),
        continueTurn,
      });
      const transport = createAgentKitProtocolAdapter(runtime);
      try {
        const { runId } = await transport.startRun({
          threadId: "thread-1",
          messages: [userMessage("Connect Slack")],
        });
        const paused = await drain(
          transport.subscribeToRun({ threadId: "thread-1", runId }),
        );
        const cancellation = transport.cancelRun({
          threadId: "thread-1",
          runId,
        });
        const stopped = expect(cancellation).rejects.toThrow("Stop failed");
        let readerFinished = false;
        const reader = drain(
          transport.subscribeToRun({
            threadId: "thread-1",
            runId,
            afterSequence: paused.at(-1)?.sequence,
          }),
        ).then((received) => {
          readerFinished = true;
          return received;
        });
        if (!transport.resolveConnectionRequest)
          throw new Error("Expected connection support");
        const resolution = transport.resolveConnectionRequest({
          threadId: "thread-1",
          runId,
          requestId: "connection-1",
          response: { status: "connected", connectionId: "connection-ref" },
        });
        const result = resolution.then(
          () => "resolved",
          (error: unknown) => error,
        );
        stop.reject(new Error("Stop failed"));
        await stopped;
        await continuationStarted.promise;
        await new Promise<void>((resolve) => setImmediate(resolve));
        const endedBeforeContinuation = readerFinished;
        if (outcome === "fails") {
          continuation.reject(new Error("Continuation failed"));
        } else {
          continuation.resolve({
            id: "turn-2",
            runId: "runtime-run-2",
            sessionId: "thread-1",
            events: (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
              yield { type: "done", reason: "complete" };
            })(),
          });
        }
        const resolutionResult = await result;
        const received = await reader;
        expect(endedBeforeContinuation).toBe(false);
        expect(continueTurn).toHaveBeenCalledOnce();
        expect(
          received
            .filter((event) => event.type === "connection.updated")
            .map((event) =>
              event.type === "connection.updated"
                ? event.request.status
                : undefined,
            ),
        ).toEqual(
          outcome === "fails"
            ? ["connecting", "failed"]
            : ["connecting", "connected"],
        );
        if (outcome === "fails") {
          expect(resolutionResult).toBeInstanceOf(Error);
          expect(String(resolutionResult)).toContain("Continuation failed");
        } else {
          expect(resolutionResult).toBe("resolved");
          expect(received.at(-1)?.type).toBe("run.completed");
        }
      } finally {
        await transport.dispose();
      }
    },
  );

  it("terminates a paused run when connection setup fails", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "connection-request",
        requestId: "connection-1",
        provider: "slack",
        reason: "connect",
      };
    }
    const transport = createAgentKitProtocolAdapter(
      createRuntime(events, {
        capabilities: {
          messages: { streaming: true },
          rich: { connectionRequests: true },
        },
      }),
    );
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Verify Slack")],
    });
    const paused = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    await transport.resolveConnectionRequest?.({
      threadId: "thread-1",
      runId,
      requestId: "connection-1",
      response: { status: "failed", message: "Slack rejected the setup." },
    });
    const terminal = await drain(
      transport.subscribeToRun({
        threadId: "thread-1",
        runId,
        afterSequence: paused.at(-1)?.sequence,
      }),
    );

    expect(terminal.map((event) => event.type)).toEqual([
      "connection.updated",
      "run.status",
      "run.failed",
    ]);
    expect(terminal.at(-1)).toMatchObject({
      type: "run.failed",
      error: {
        code: "connection_failed",
        message: "Slack rejected the setup.",
      },
    });
    await expect(
      transport.getRun?.({ threadId: "thread-1", runId }),
    ).resolves.toMatchObject({ status: "failed" });
  });

  it("preserves inline runtime files as valid AgentKit file parts", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "message-start",
        message: {
          id: "assistant-1",
          role: "assistant",
          content: [
            {
              type: "image",
              data: "aW1hZ2U=",
              mediaType: "image/png",
              alt: "Preview",
            },
            {
              type: "file",
              data: "data:text/plain;base64,dGV4dA==",
              mediaType: "text/plain",
              filename: "notes.txt",
            },
          ],
        },
      };
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Show the files")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );
    const message = result.find((event) => event.type === "message.created");

    expect(message).toMatchObject({
      type: "message.created",
      message: {
        parts: [
          {
            type: "file",
            name: "Preview",
            mediaType: "image/png",
            url: "data:image/png;base64,aW1hZ2U=",
          },
          {
            type: "file",
            name: "notes.txt",
            mediaType: "text/plain",
            url: "data:text/plain;base64,dGV4dA==",
          },
        ],
      },
    });
    result.forEach((event) =>
      expect(() => parseAgentEvent(event)).not.toThrow(),
    );
  });

  it("serializes approval metadata with structured tool history", async () => {
    const askId = "agent-tool-approval-11111111-2222-4333-8444-555555555555";
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "message-start",
        message: {
          id: "assistant-approval-history",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-approval-history",
              toolName: "send-large-data",
              input: { payload: "large" },
              approval: {
                approvalKey: "send-large-data:approved",
                askId,
                label: "Review the exact shared change before saving.",
              },
            },
            {
              type: "tool-result",
              toolCallId: "call-approval-history",
              toolName: "send-large-data",
              result: "The action paused.",
              approvalPause: true,
              approvalAskId: askId,
            },
          ],
        },
      };
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Save approval history")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );
    const created = result.find((event) => event.type === "message.created");

    expect(created).toMatchObject({
      type: "message.created",
      message: {
        parts: [
          {
            type: "data",
            mediaType: AGENT_TOOL_CALL_HISTORY_MEDIA_TYPE,
            data: {
              id: "call-approval-history",
              name: "send-large-data",
              input: { payload: "large" },
              approvalKey: askId,
              approvalAskId: askId,
              approvalLabel: "Review the exact shared change before saving.",
            },
          },
          {
            type: "data",
            mediaType: AGENT_TOOL_RESULT_HISTORY_MEDIA_TYPE,
            data: {
              id: "call-approval-history",
              name: "send-large-data",
              result: "The action paused.",
              approvalPause: true,
              approvalAskId: askId,
            },
          },
        ],
      },
    });
  });

  it.each([
    {
      label: "private message without an ask id",
      askId: undefined,
      privateMessage: true,
      privatePart: false,
    },
    {
      label: "private part with a malformed ask id",
      askId: "agent-tool-approval-malformed",
      privateMessage: false,
      privatePart: true,
    },
    {
      label: "public part with a malformed ask id",
      askId: "agent-tool-approval-malformed",
      privateMessage: false,
      privatePart: false,
    },
  ])("omits approval replay metadata for $label", async (scenario) => {
    const rawKey = 'send-email:{"body":"synthetic-private-body"}';
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "message-start",
        message: {
          id: "assistant-private-approval",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-private-approval",
              toolName: "send-email",
              input: {},
              approval: {
                approvalKey: rawKey,
                label: "private approval preview sentinel",
                ...(scenario.askId ? { askId: scenario.askId } : {}),
              },
              ...(scenario.privatePart
                ? { omitFromPersistedHistory: true }
                : {}),
            },
          ],
          ...(scenario.privateMessage
            ? { metadata: { custom: { omitFromPersistedHistory: true } } }
            : {}),
        },
      };
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-private-approval",
      messages: [userMessage("Continue")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-private-approval", runId }),
    );
    const created = result.find((event) => event.type === "message.created");
    expect(created).toBeDefined();
    if (created?.type !== "message.created") return;
    const callPart = created.message.parts.find(
      (part) =>
        part.type === "data" &&
        part.mediaType === AGENT_TOOL_CALL_HISTORY_MEDIA_TYPE,
    );
    expect(callPart).not.toHaveProperty("data.approvalKey");
    expect(callPart).not.toHaveProperty("data.approvalAskId");
    expect(callPart).not.toHaveProperty("data.approvalLabel");
    expect(JSON.stringify(callPart)).not.toContain(rawKey);
    expect(JSON.stringify(callPart)).not.toContain(
      "private approval preview sentinel",
    );
  });

  it("keeps ask-ID approval history within the protocol event budget", async () => {
    const input = { payload: "x".repeat(140 * 1024) };
    const approvalKey = `send-large-data:${JSON.stringify(input)}`;
    const askId = "agent-tool-approval-aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "message-start",
        message: {
          id: "assistant-large-approval-history",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-large-approval-history",
              toolName: "send-large-data",
              input,
              approval: { approvalKey, askId },
            },
            {
              type: "tool-result",
              toolCallId: "call-large-approval-history",
              toolName: "send-large-data",
              result: "The action paused.",
              approvalPause: true,
              approvalAskId: askId,
            },
          ],
        },
      };
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-large-approval-history",
      messages: [userMessage("Save the approval history")],
    });
    const result = await drain(
      transport.subscribeToRun({
        threadId: "thread-large-approval-history",
        runId,
      }),
    );
    const created = result.find((event) => event.type === "message.created")!;
    if (created.type !== "message.created") {
      throw new Error("Approval history message event was not created");
    }
    const callPart = created.message.parts.find(
      (part) =>
        part.type === "data" &&
        part.mediaType === AGENT_TOOL_CALL_HISTORY_MEDIA_TYPE,
    );
    expect(callPart).toMatchObject({
      type: "data",
      mediaType: AGENT_TOOL_CALL_HISTORY_MEDIA_TYPE,
      data: {
        id: "call-large-approval-history",
        name: "send-large-data",
        input,
        approvalKey: askId,
        approvalAskId: askId,
      },
    });
    expect(
      new TextEncoder().encode(JSON.stringify(created) ?? "").byteLength,
    ).toBeLessThan(256 * 1024);
  });

  it("preserves raw keys for legacy key-only approval history", async () => {
    const approvalKey = "send-large-data:approved";
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "message-start",
        message: {
          id: "assistant-legacy-approval-history",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "call-legacy-approval-history",
              toolName: "send-large-data",
              input: { payload: "small" },
              approval: { approvalKey },
            },
          ],
        },
      };
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-legacy-approval-history",
      messages: [userMessage("Save legacy approval history")],
    });
    const result = await drain(
      transport.subscribeToRun({
        threadId: "thread-legacy-approval-history",
        runId,
      }),
    );

    expect(result).toContainEqual(
      expect.objectContaining({
        type: "message.created",
        message: expect.objectContaining({
          parts: expect.arrayContaining([
            expect.objectContaining({
              type: "data",
              mediaType: AGENT_TOOL_CALL_HISTORY_MEDIA_TYPE,
              data: expect.objectContaining({ approvalKey }),
            }),
          ]),
        }),
      }),
    );
  });

  it("translates Core turn events and supports in-process sequence replay", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "message-start",
        message: {
          id: "assistant-1",
          role: "assistant",
          content: [],
        },
      };
      yield {
        type: "message-delta",
        messageId: "assistant-1",
        delta: { type: "text", text: "Done." },
      };
      yield {
        type: "tool-start",
        toolCall: { id: "tool-1", name: "run_checks", input: { count: 1 } },
      };
      yield {
        type: "tool-delta",
        toolCallId: "tool-1",
        toolName: "run_checks",
        resultTextDelta: "1 passed",
      };
      yield {
        type: "tool-done",
        toolCallId: "tool-1",
        toolName: "run_checks",
        status: "completed",
        result: { passed: 1 },
        resultText: "1 passed",
      };
      yield { type: "done", reason: "complete" };
    }

    const transport = createAgentKitProtocolAdapter(createRuntime(events), {
      now: () => "2026-08-28T00:00:00.000Z",
    });
    expect(transport.capabilities?.resumableRuns).toBe(false);
    const discovery = await transport.discoverCapabilities?.({
      protocol: createAgentKitProtocolVersionOffer(),
      requested: ["resumableRuns"],
    });
    // The boolean projection and the descriptor must agree. Reporting
    // "degraded" here while the projection says false is what made replay read
    // as unfinished rather than deliberately out of scope.
    expect(discovery?.capabilities).toEqual([
      expect.objectContaining({
        id: "resumableRuns",
        state: "unsupported",
        description: expect.stringContaining("process-local"),
      }),
    ]);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Run the checks")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    expect(result.find((event) => event.type === "run.failed")).toBeUndefined();
    expect(result.map((event) => event.type)).toEqual([
      "run.started",
      "run.status",
      "message.created",
      "message.delta",
      "tool.started",
      "activity.started",
      "tool.delta",
      "tool.updated",
      "activity.completed",
      "message.completed",
      "run.status",
      "run.completed",
    ]);
    expect(result.map((event) => event.sequence)).toEqual(
      result.map((_, index) => index + 1),
    );
    expect(result[2]).toMatchObject({
      type: "message.created",
      message: { id: "assistant-1" },
    });
    expect(result[6]).toMatchObject({
      type: "tool.delta",
      toolCallId: "tool-1",
      outputTextDelta: "1 passed",
    });
    expect(result[4]).toMatchObject({
      type: "tool.started",
      toolCall: { id: "tool-1", runId, messageId: "assistant-1" },
    });
    expect(result[7]).toMatchObject({
      type: "tool.updated",
      toolCall: {
        name: "run_checks",
        output: { passed: 1 },
        messageId: "assistant-1",
      },
    });
    expect(result[5]).toMatchObject({
      type: "activity.started",
      activity: { kind: "check", label: "Run checks" },
    });

    const replay = await drain(
      transport.subscribeToRun({
        threadId: "thread-1",
        runId,
        afterSequence: 8,
      }),
    );
    expect(replay.map((event) => event.sequence)).toEqual([9, 10, 11, 12]);

    await expect(
      transport.getRun?.({ threadId: "thread-1", runId }),
    ).resolves.toMatchObject({
      status: "completed",
      lastSequence: 12,
    });
  });

  it("does not associate a tool call with an already completed assistant message", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "message-start",
        message: { id: "assistant-1", role: "assistant", content: [] },
      };
      yield {
        type: "message-done",
        message: {
          id: "assistant-1",
          role: "assistant",
          content: [{ type: "text", text: "That reply is complete." }],
        },
      };
      yield {
        type: "tool-start",
        toolCall: { id: "tool-1", name: "search", input: { query: "next" } },
      };
      yield {
        type: "tool-done",
        toolCallId: "tool-1",
        toolName: "search",
        status: "completed",
        result: { found: true },
      };
      yield { type: "done", reason: "complete" };
    }

    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Search")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    expect(result.find((event) => event.type === "tool.started")).toMatchObject(
      {
        type: "tool.started",
        toolCall: { id: "tool-1" },
      },
    );
    expect(
      result.find((event) => event.type === "tool.started"),
    ).not.toHaveProperty("toolCall.messageId");
    expect(
      result.find((event) => event.type === "tool.updated"),
    ).not.toHaveProperty("toolCall.messageId");
  });

  it("associates a completed tool-first call with the next assistant message", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "tool-start",
        toolCall: {
          id: "tool-1",
          name: "search",
          input: { query: "agentkit" },
        },
      };
      yield {
        type: "tool-done",
        toolCallId: "tool-1",
        toolName: "search",
        status: "completed",
        result: { found: true },
        completedSideEffect: true,
      };
      yield {
        type: "message-start",
        message: {
          id: "assistant-1",
          role: "assistant",
          content: [{ type: "text", text: "I found it." }],
        },
      };
      yield { type: "done", reason: "complete" };
    }

    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Search")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );
    const toolUpdates = result.filter((event) => event.type === "tool.updated");

    expect(toolUpdates).toHaveLength(2);
    expect(toolUpdates[0]).not.toHaveProperty("toolCall.messageId");
    expect(toolUpdates[1]).toMatchObject({
      type: "tool.updated",
      toolCall: {
        id: "tool-1",
        name: "search",
        input: { query: "agentkit" },
        output: { found: true },
        status: "completed",
        runId,
        metadata: { completedSideEffect: true },
        messageId: "assistant-1",
      },
    });
    const messageCreatedSequence = result.find(
      (event) => event.type === "message.created",
    )?.sequence;
    expect(toolUpdates[1]!.sequence).toBeGreaterThan(messageCreatedSequence!);
  });

  it("persists approval pause metadata on a completed tool call", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "tool-start",
        toolCall: {
          id: "call-1",
          name: "publish-release",
          input: { releaseId: "release-1" },
        },
      };
      yield {
        type: "tool-done",
        toolCallId: "call-1",
        toolName: "publish-release",
        status: "completed",
        result: "Awaiting human approval. This action did NOT execute.",
        approvalPause: true,
        approvalAskId: "approval-1",
      };
      yield { type: "done", reason: "complete" };
    }

    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Publish it")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    expect(result.find((event) => event.type === "tool.updated")).toMatchObject(
      {
        type: "tool.updated",
        toolCall: {
          id: "call-1",
          name: "publish-release",
          status: "completed",
          runId,
          metadata: {
            approvalPause: true,
            approvalAskId: "approval-1",
          },
        },
      },
    );
  });

  it("keeps an explicit tool-first message association over later assistant messages", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "tool-start",
        toolCall: {
          id: "tool-1",
          name: "search",
          input: { query: "agentkit" },
        },
      };
      yield {
        type: "tool-done",
        toolCallId: "tool-1",
        toolName: "search",
        status: "completed",
        result: { found: true },
        metadata: { messageId: "assistant-explicit" },
      };
      yield {
        type: "message-start",
        message: {
          id: "assistant-later",
          role: "assistant",
          content: [{ type: "text", text: "A later response." }],
        },
      };
      yield { type: "done", reason: "complete" };
    }

    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Search")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );
    const toolUpdates = result.filter((event) => event.type === "tool.updated");

    expect(toolUpdates).toHaveLength(1);
    expect(toolUpdates[0]).toMatchObject({
      type: "tool.updated",
      toolCall: { id: "tool-1", messageId: "assistant-explicit" },
    });
    expect(
      result.find((event) => event.type === "message.created"),
    ).toMatchObject({
      message: { id: "assistant-later" },
    });
  });

  it("does not associate tool-first calls with a nonassistant message", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "message-start",
        message: { id: "user-1", role: "user", content: [] },
      };
      yield {
        type: "tool-start",
        toolCall: {
          id: "tool-1",
          name: "search",
          input: { query: "agentkit" },
        },
      };
      yield {
        type: "tool-done",
        toolCallId: "tool-1",
        toolName: "search",
        status: "completed",
        result: { found: true },
      };
      yield {
        type: "message-start",
        message: { id: "assistant-1", role: "assistant", content: [] },
      };
      yield { type: "done", reason: "complete" };
    }

    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Search")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );
    const started = result.find((event) => event.type === "tool.started");
    const attached = result.filter((event) => event.type === "tool.updated");

    expect(started).not.toHaveProperty("toolCall.messageId");
    expect(attached).toHaveLength(2);
    expect(attached[0]).not.toHaveProperty("toolCall.messageId");
    expect(attached[1]).toMatchObject({
      toolCall: { id: "tool-1", messageId: "assistant-1" },
    });
  });

  it("bounds pending tool-first associations to the retained event limit", async () => {
    const toolsReady = Promise.withResolvers<void>();
    const continueToAssistant = Promise.withResolvers<void>();
    const assistantReady = Promise.withResolvers<void>();
    const continueAfterAssistant = Promise.withResolvers<void>();
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      for (let index = 1; index <= 3; index += 1) {
        yield {
          type: "tool-start",
          toolCall: {
            id: `tool-${index}`,
            name: "search",
            input: { query: `query-${index}` },
          },
        };
        yield {
          type: "tool-done",
          toolCallId: `tool-${index}`,
          toolName: "search",
          status: "completed",
          result: { found: true },
        };
      }
      toolsReady.resolve();
      await continueToAssistant.promise;
      yield {
        type: "message-start",
        message: { id: "assistant-1", role: "assistant", content: [] },
      };
      assistantReady.resolve();
      await continueAfterAssistant.promise;
      yield { type: "done", reason: "complete" };
    }

    const transport = createAgentKitProtocolAdapter(createRuntime(events), {
      maxRetainedEvents: 1,
    });
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Search")],
    });
    await toolsReady.promise;
    const beforeAssistant = await transport.getRun?.({
      threadId: "thread-1",
      runId,
    });

    continueToAssistant.resolve();
    await assistantReady.promise;
    const afterAssistant = await transport.getRun?.({
      threadId: "thread-1",
      runId,
    });
    expect(afterAssistant!.lastSequence - beforeAssistant!.lastSequence).toBe(
      2,
    );

    continueAfterAssistant.resolve();
    await vi.waitFor(async () => {
      await expect(
        transport.getRun?.({ threadId: "thread-1", runId }),
      ).resolves.toMatchObject({ status: "completed" });
    });
  });

  it("attaches tool-first chatUI widgets to the next assistant message", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "tool-start",
        toolCall: {
          id: "tool-1",
          name: "preview-inbox",
          input: { query: "priority inbox" },
        },
      };
      yield {
        type: "tool-done",
        toolCallId: "tool-1",
        toolName: "preview-inbox",
        status: "completed",
        result: { count: 3, status: "ready" },
        chatUI: { renderer: "mail.inbox-preview" },
      };
      yield {
        type: "widget",
        operation: "create",
        widget: {
          id: "tool-1:chat-ui",
          kind: "mail.inbox-preview",
          title: "Inbox preview",
          data: { toolCallId: "tool-1", toolName: "preview-inbox" },
        },
      };
      yield {
        type: "message-start",
        message: { id: "assistant-1", role: "assistant", content: [] },
      };
      yield { type: "done", reason: "complete" };
    }

    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Preview the inbox")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    expect(result.find((event) => event.type === "tool.updated")).toMatchObject(
      {
        toolCall: {
          id: "tool-1",
          name: "preview-inbox",
          input: { query: "priority inbox" },
          output: { count: 3, status: "ready" },
        },
      },
    );
    expect(
      result.find((event) => event.type === "widget.created"),
    ).toMatchObject({
      type: "widget.created",
      widget: {
        id: "tool-1:chat-ui",
        kind: "mail.inbox-preview",
        data: { toolCallId: "tool-1", toolName: "preview-inbox" },
      },
    });
    expect(
      result.find((event) => event.type === "widget.updated"),
    ).toMatchObject({
      messageId: "assistant-1",
      widget: { id: "tool-1:chat-ui", kind: "mail.inbox-preview" },
    });
  });

  it("attaches pending widgets to a message when the run ends without assistant text", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "tool-start",
        toolCall: {
          id: "tool-1",
          name: "manage-draft",
          input: { action: "create" },
        },
      };
      yield {
        type: "tool-done",
        toolCallId: "tool-1",
        toolName: "manage-draft",
        status: "completed",
        result: { subject: "Launch notes" },
        chatUI: { renderer: "mail.draft-created" },
      };
      yield {
        type: "widget",
        operation: "create",
        widget: {
          id: "tool-1:chat-ui",
          kind: "mail.draft-created",
          data: { toolCallId: "tool-1", toolName: "manage-draft" },
        },
      };
      yield { type: "done", reason: "complete" };
    }

    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Create a draft")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );
    const message = result.find(
      (event) =>
        event.type === "message.created" && event.message.role === "assistant",
    );

    expect(message?.type).toBe("message.created");
    if (message?.type !== "message.created") return;
    expect(
      result.find((event) => event.type === "widget.updated"),
    ).toMatchObject({
      messageId: message.message.id,
      widget: { id: "tool-1:chat-ui", kind: "mail.draft-created" },
    });
    expect(
      result.find(
        (event) =>
          event.type === "message.completed" &&
          event.message.id === message.message.id,
      ),
    ).toBeDefined();
    expect(result.at(-1)?.type).toBe("run.completed");
  });

  it("does not attach a late widget to an already completed assistant message", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "message-start",
        message: { id: "assistant-1", role: "assistant", content: [] },
      };
      yield {
        type: "message-done",
        message: { id: "assistant-1", role: "assistant", content: [] },
      };
      yield {
        type: "widget",
        operation: "create",
        widget: {
          id: "tool-1:chat-ui",
          kind: "mail.draft-created",
          data: { toolCallId: "tool-1", toolName: "manage-draft" },
        },
      };
      yield {
        type: "message-start",
        message: { id: "assistant-2", role: "assistant", content: [] },
      };
      yield { type: "done", reason: "complete" };
    }

    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Create a draft")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    expect(
      result.find((event) => event.type === "widget.created"),
    ).not.toHaveProperty("messageId");
    expect(
      result.find((event) => event.type === "widget.updated"),
    ).toMatchObject({
      messageId: "assistant-2",
      widget: { id: "tool-1:chat-ui", kind: "mail.draft-created" },
    });
    expect(
      result.some(
        (event) =>
          event.type === "widget.updated" && event.messageId === "assistant-1",
      ),
    ).toBe(false);
  });

  it("advertises host-owned feedback only when the operation is wired", () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const withoutFeedback = createAgentKitProtocolAdapter(
      createRuntime(events),
    );
    const withFeedback = createAgentKitProtocolAdapter(createRuntime(events), {
      operations: { submitFeedback: async () => undefined },
    });

    expect(withoutFeedback.capabilities?.feedback).toBe(false);
    expect(withFeedback.capabilities?.feedback).toBe(true);
  });

  it("closes omitted tool lifecycles before publishing a terminal run", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "tool-start",
        toolCall: {
          id: "tool-1",
          name: "search",
          input: { query: "agentkit" },
        },
      };
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Search")],
    });

    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );
    const toolUpdated = result.find((event) => event.type === "tool.updated");
    expect(toolUpdated).toMatchObject({
      toolCall: {
        id: "tool-1",
        name: "search",
        input: { query: "agentkit" },
        status: "completed",
      },
    });
    expect(result.map((event) => event.type)).toEqual([
      "run.started",
      "run.status",
      "tool.started",
      "activity.started",
      "tool.updated",
      "activity.completed",
      "run.status",
      "run.completed",
    ]);
    expect(result.at(-1)?.type).toBe("run.completed");
  });

  it("does not append runtime events after a terminal marker", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
      yield { type: "status", message: "Late runtime update" };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Finish")],
    });

    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    expect(result.map((event) => event.type)).toEqual([
      "run.started",
      "run.status",
      "run.status",
      "run.completed",
    ]);
    expect(result.some((event) => event.type === "activity.updated")).toBe(
      false,
    );
  });

  it("retains usage reported before a completion marker without usage", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "usage",
        usage: { inputTokens: 12, outputTokens: 7, totalTokens: 19 },
      };
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Summarize it")],
    });

    await drain(transport.subscribeToRun({ threadId: "thread-1", runId }));

    await expect(
      transport.getRun({ threadId: "thread-1", runId }),
    ).resolves.toMatchObject({
      usage: { inputTokens: 12, outputTokens: 7, totalTokens: 19 },
    });
  });

  it("preserves event capabilities but rejects operation claims without implementations", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events), {
      capabilities: {
        actions: true,
        feedback: true,
        messageQueue: true,
        resumableRuns: true,
        suggestions: true,
        threadForking: true,
        threadHistory: true,
        uploads: true,
      },
    });

    expect(transport.capabilities).toMatchObject({
      actions: false,
      feedback: false,
      messageQueue: false,
      resumableRuns: false,
      suggestions: true,
      threadForking: false,
      threadHistory: false,
      uploads: false,
    });
    await expect(
      transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Continue")],
      }),
    ).resolves.toMatchObject({
      capabilities: { suggestions: true, threadHistory: false },
    });
  });

  it("advertises and delegates host-owned durable thread forks", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const forkThread = vi.fn(async () => ({
      id: "thread-fork",
      createdAt: "2026-08-29T00:00:00.000Z",
      updatedAt: "2026-08-29T00:00:00.000Z",
    }));
    const transport = createAgentKitProtocolAdapter(createRuntime(events), {
      operations: { forkThread },
    });

    expect(transport.capabilities?.threadForking).toBe(true);
    await expect(
      transport.forkThread?.({
        threadId: "thread-1",
        fromMessageId: "assistant-1",
      }),
    ).resolves.toMatchObject({ id: "thread-fork" });
    expect(forkThread).toHaveBeenCalledWith({
      threadId: "thread-1",
      fromMessageId: "assistant-1",
    });
  });

  it("carries explicit and host-default text formats through streamed replies", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "message-start",
        message: {
          id: "assistant-format-1",
          role: "assistant",
          content: [],
        },
      };
      yield {
        type: "message-delta",
        messageId: "assistant-format-1",
        delta: { type: "text", text: "**formatted**" },
      };
      yield {
        type: "message-done",
        message: {
          id: "assistant-format-1",
          role: "assistant",
          content: [
            { type: "text", text: "**formatted**", format: "markdown" },
          ],
        },
      };
      yield { type: "done", reason: "complete" };
    }

    const transport = createAgentKitProtocolAdapter(createRuntime(events), {
      textFormat: "markdown",
    });
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Explain the result")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    expect(result).toContainEqual(
      expect.objectContaining({
        type: "message.delta",
        format: "markdown",
      }),
    );
    expect(result).toContainEqual(
      expect.objectContaining({
        type: "message.completed",
        message: expect.objectContaining({
          parts: [{ type: "text", text: "**formatted**", format: "markdown" }],
        }),
      }),
    );
  });

  it("completes an active message when the runtime omits message-done", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "message-start",
        message: {
          id: "assistant-terminal",
          role: "assistant",
          content: [],
        },
      };
      yield {
        type: "message-delta",
        messageId: "assistant-terminal",
        delta: { type: "text", text: "Partial response" },
      };
      yield { type: "done", reason: "complete" };
    }

    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Finish the response")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );
    const messageCompletionIndex = result.findIndex(
      (event) =>
        event.type === "message.completed" &&
        event.message.id === "assistant-terminal",
    );
    const terminalIndex = result.findIndex(
      (event) => event.type === "run.status" && event.status === "completed",
    );

    expect(messageCompletionIndex).toBeGreaterThan(-1);
    expect(messageCompletionIndex).toBeLessThan(terminalIndex);
    expect(result[messageCompletionIndex]).toMatchObject({
      type: "message.completed",
      message: {
        id: "assistant-terminal",
        status: "complete",
        parts: [],
      },
    });
    await expect(
      transport.getRun?.({ threadId: "thread-1", runId }),
    ).resolves.toMatchObject({ activeMessageId: "assistant-terminal" });
  });

  it("marks an active message as failed at an error terminal boundary", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "message-start",
        message: {
          id: "assistant-failed",
          role: "assistant",
          content: [],
        },
      };
      yield {
        type: "message-delta",
        messageId: "assistant-failed",
        delta: { type: "text", text: "Partial response" },
      };
      yield { type: "done", reason: "error" };
    }

    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Finish the response")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );
    const completion = result.find(
      (event) =>
        event.type === "message.completed" &&
        event.message.id === "assistant-failed",
    );

    expect(completion).toMatchObject({
      type: "message.completed",
      message: {
        id: "assistant-failed",
        status: "error",
        parts: [],
      },
    });
    expect(result.findIndex((event) => event === completion)).toBeLessThan(
      result.findIndex(
        (event) => event.type === "run.status" && event.status === "failed",
      ),
    );
  });

  it("forwards provider-neutral run options into the Core turn", async () => {
    let receivedInput: unknown;
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events);
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async (input) => {
        receivedInput = input;
        return {
          id: "turn-1",
          sessionId: "thread-1",
          events: events(),
        };
      },
    });

    const transport = createAgentKitProtocolAdapter(runtime);
    await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Inspect it")],
      options: {
        model: "frontier",
        reasoningEffort: "high",
        toolChoice: "auto",
        parallelToolCalls: true,
        locale: "en-CA",
      },
    });

    expect(receivedInput).toMatchObject({
      model: "frontier",
      reasoningEffort: "high",
      providerOptions: { toolChoice: "auto", parallelToolCalls: true },
      metadata: { locale: "en-CA" },
    });
  });

  it("preserves message status when adapting protocol history", async () => {
    let receivedInput: unknown;
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events);
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async (input) => {
        receivedInput = input;
        return {
          id: "turn-1",
          sessionId: "thread-1",
          events: events(),
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);

    await transport.startRun({
      threadId: "thread-1",
      messages: [
        {
          ...userMessage("The first request did not start."),
          id: "failed-user",
          status: "error",
        },
        { ...userMessage("Start this request."), id: "current-user" },
      ],
    });

    expect(receivedInput).toMatchObject({
      messages: [
        expect.objectContaining({ id: "failed-user", status: "error" }),
        expect.objectContaining({ id: "current-user" }),
      ],
    });
  });

  it("protects host metadata when creating a thread", async () => {
    let receivedMetadata: unknown;
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events);
    runtime.createSession = async (input) => {
      receivedMetadata = input?.metadata;
      return {
        id: input?.id ?? "thread-created",
        runtimeId: runtime.id,
        threadId: input?.threadId,
        startTurn: async () => ({
          id: "turn-created",
          sessionId: input?.id ?? "thread-created",
          events: events(),
        }),
      };
    };
    const transport = createAgentKitProtocolAdapter(runtime, {
      metadata: trustedMetadata,
    });

    await transport.createThread?.({
      id: "thread-created",
      metadata: callerMetadata,
    });

    expectTrustedMetadata(receivedMetadata);
  });

  it("protects host metadata when opening an implicit runtime session", async () => {
    let receivedMetadata: unknown;
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events);
    runtime.getSession = async () => null;
    runtime.createSession = async (input) => {
      receivedMetadata = input?.metadata;
      return {
        id: "thread-opened",
        runtimeId: runtime.id,
        threadId: "thread-opened",
        startTurn: async () => ({
          id: "turn-opened",
          sessionId: "thread-opened",
          events: events(),
        }),
      };
    };
    const transport = createAgentKitProtocolAdapter(runtime, {
      metadata: trustedMetadata,
    });

    const { runId } = await transport.startRun({
      threadId: "thread-opened",
      messages: [userMessage("Open it")],
      metadata: callerMetadata,
    });
    await drain(transport.subscribeToRun({ threadId: "thread-opened", runId }));

    expectTrustedMetadata(receivedMetadata);
  });

  it("protects host metadata when starting a run", async () => {
    let receivedMetadata: unknown;
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events);
    runtime.getSession = async () => ({
      id: "thread-existing",
      runtimeId: runtime.id,
      threadId: "thread-existing",
      startTurn: async (input) => {
        receivedMetadata = input.metadata;
        return {
          id: "turn-existing",
          sessionId: "thread-existing",
          metadata: callerMetadata,
          events: events(),
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime, {
      metadata: trustedMetadata,
    });

    const { runId } = await transport.startRun({
      threadId: "thread-existing",
      messages: [userMessage("Start it")],
      metadata: callerMetadata,
    });
    const replay = await drain(
      transport.subscribeToRun({ threadId: "thread-existing", runId }),
    );

    expectTrustedMetadata(receivedMetadata);
    expectTrustedMetadata(replay[0]?.metadata);
  });

  it("protects host metadata when forking a thread", async () => {
    let receivedMetadata: unknown;
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events, {
      capabilities: {
        messages: { streaming: true },
        sessions: { create: true, persistent: true, fork: true },
      },
    });
    runtime.getSession = async () => ({
      id: "thread-source",
      runtimeId: runtime.id,
      threadId: "thread-source",
      startTurn: async () => ({
        id: "turn-source",
        sessionId: "thread-source",
        events: events(),
      }),
      snapshot: async () => ({
        id: "thread-source",
        runtimeId: runtime.id,
        threadId: "thread-source",
        metadata: callerMetadata,
      }),
    });
    runtime.createSession = async (input) => {
      receivedMetadata = input?.metadata;
      return {
        id: input?.id ?? "thread-forked",
        runtimeId: runtime.id,
        threadId: input?.threadId,
        startTurn: async () => ({
          id: "turn-forked",
          sessionId: input?.id ?? "thread-forked",
          events: events(),
        }),
      };
    };
    const transport = createAgentKitProtocolAdapter(runtime, {
      createId: () => "thread-forked",
      metadata: trustedMetadata,
    });

    await transport.forkThread?.({
      threadId: "thread-source",
      metadata: callerMetadata,
    });

    expectTrustedMetadata(receivedMetadata);
  });

  it("protects host metadata on action, upload, queue, and feedback operations", async () => {
    let actionMetadata: unknown;
    let uploadMetadata: unknown;
    let queueMetadata: unknown;
    let feedbackMetadata: unknown;
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events), {
      metadata: trustedMetadata,
      operations: {
        async invokeAction(input) {
          actionMetadata = input.invocation.metadata;
          return {
            invocationId: input.invocation.id,
            status: "completed",
          };
        },
        async createUpload(input) {
          uploadMetadata = input.descriptor.metadata;
          return {
            uploadId: "upload-1",
            method: "PUT",
            url: "https://example.com/upload",
          };
        },
        async queueMessage(input) {
          queueMetadata = input.metadata;
          return {
            message: {
              id: "queued-1",
              threadId: input.threadId,
              text: input.text,
              createdAt: "2026-08-29T00:00:00.000Z",
              metadata: input.metadata,
            },
          };
        },
        async submitFeedback(input) {
          feedbackMetadata = input.metadata;
        },
      },
    });

    await transport.invokeAction?.({
      invocation: {
        id: "invocation-1",
        action: "publish",
        threadId: "thread-1",
        metadata: callerMetadata,
      },
    });
    await transport.createUpload?.({
      threadId: "thread-1",
      descriptor: {
        name: "release.txt",
        mediaType: "text/plain",
        size: 12,
        metadata: callerMetadata,
      },
    });
    await transport.queueMessage?.({
      threadId: "thread-1",
      text: "Publish after approval",
      metadata: callerMetadata,
    });
    await transport.submitFeedback?.({
      threadId: "thread-1",
      messageId: "assistant-1",
      value: "positive",
      metadata: callerMetadata,
    });

    expectTrustedMetadata(actionMetadata);
    expectTrustedMetadata(uploadMetadata);
    expectTrustedMetadata(queueMetadata);
    expectTrustedMetadata(feedbackMetadata);
  });

  it("restores existing Core sessions and projects their message history", async () => {
    let created = false;
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events);
    runtime.createSession = async () => {
      created = true;
      throw new Error("should not create");
    };
    runtime.getSession = async () => ({
      id: "thread-1",
      threadId: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        sessionId: "thread-1",
        events: events(),
      }),
      snapshot: async () => ({
        id: "thread-1",
        threadId: "thread-1",
        runtimeId: runtime.id,
        messages: [
          {
            id: "assistant-existing",
            role: "assistant",
            content: [{ type: "text", text: "Existing response" }],
          },
        ],
      }),
    });

    const transport = createAgentKitProtocolAdapter(runtime);
    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-1",
    });
    await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Continue")],
    });

    expect(created).toBe(false);
    expect(snapshot?.messages[0]).toMatchObject({
      id: "assistant-existing",
      parts: [{ type: "text", text: "Existing response" }],
    });
  });

  it("restores approval preview labels from persisted protocol history", async () => {
    const label = "Review the exact shared change before saving.";
    let resumedApprovalLabel: string | undefined;
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events, {
      async getSession() {
        return {
          id: "thread-approval-label",
          runtimeId: "runtime-test",
          async snapshot() {
            return {
              id: "thread-approval-label",
              messages: [
                {
                  id: "assistant-shared-write",
                  role: "assistant",
                  content: [
                    {
                      type: "tool-call",
                      toolCallId: "shared-write-call",
                      toolName: "resources",
                      input: { path: "LEARNINGS.md" },
                      approval: {
                        approvalKey: "resources:shared-write",
                        label,
                      },
                    },
                  ],
                },
              ],
            };
          },
          async startTurn(input) {
            const toolCall = input.messages.at(0)?.content.at(0);
            if (toolCall?.type === "tool-call") {
              resumedApprovalLabel = toolCall.approval?.label;
            }
            return {
              id: "turn-approval-label",
              sessionId: "thread-approval-label",
              events: events(),
            };
          },
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const snapshot = await transport.getThreadSnapshot?.({
      threadId: "thread-approval-label",
    });
    expect(snapshot?.messages[0]?.parts[0]).toMatchObject({
      type: "data",
      mediaType: AGENT_TOOL_CALL_HISTORY_MEDIA_TYPE,
      data: { approvalLabel: label },
    });
    await transport.startRun({
      threadId: "thread-approval-label",
      messages: [...(snapshot?.messages ?? []), userMessage("Continue")],
    });

    expect(resumedApprovalLabel).toBe(label);
  });

  it("omits absent runtime run ids from initial and replacement run metadata", async () => {
    let continueTurnCalled = false;
    async function* approvalEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "approval-request",
        approvalId: "approval-1",
        toolCallId: "tool-1",
        toolName: "publish",
        message: "Publish the release?",
      };
      yield { type: "done", reason: "tool-use" };
    }
    const runtime = createRuntime(approvalEvents, {
      capabilities: {
        messages: { streaming: true },
        tools: { events: true, approvals: true },
      },
    });
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        runId: "runtime-run-1",
        sessionId: "thread-1",
        events: approvalEvents(),
      }),
      continueTurn: async () => {
        continueTurnCalled = true;
        async function* resumed(): AsyncIterable<AgentChatRuntimeEvent> {
          yield { type: "done", reason: "complete" };
        }
        return {
          sessionId: "thread-1",
          events: resumed(),
        };
      },
    });

    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Publish it")],
    });
    const startedRun = await transport.getRun?.({
      threadId: "thread-1",
      runId,
    });
    expect(startedRun?.metadata).toHaveProperty(
      "x-agent-native.observability.runtimeRunId",
      "runtime-run-1",
    );
    const stream = transport.subscribeToRun({ threadId: "thread-1", runId });
    const iterator = stream[Symbol.asyncIterator]();
    let approvalSeen = false;
    while (!approvalSeen) {
      const next = await iterator.next();
      expect(next.done).toBe(false);
      approvalSeen = next.value?.type === "approval.requested";
    }

    const resumed = await transport.resumeRun?.({
      threadId: "thread-1",
      runId,
      resume: [
        resumeEntryFromApproval({
          approvalId: "approval-1",
          response: approvalResponse("approve"),
        }),
      ],
    });
    expect(resumed?.runId).not.toBe(runId);
    const replacementRun = await transport.getRun?.({
      threadId: "thread-1",
      runId: resumed!.runId,
    });
    expect(replacementRun?.metadata).not.toHaveProperty(
      "x-agent-native.observability.runtimeRunId",
    );
    expect(replacementRun?.metadata).not.toHaveProperty(
      "x-agent-native.observability.turnId",
    );
    expect(await iterator.next()).toMatchObject({ done: true });
    const remaining = await drain(
      transport.subscribeToRun({
        threadId: "thread-1",
        runId: resumed!.runId,
      }),
    );

    expect(continueTurnCalled).toBe(true);
    expect(remaining.map((event) => event.type)).toContain("approval.resolved");
    expect(remaining.map((event) => event.type)).toContain("run.completed");
    remaining.forEach((event) =>
      expect(() => parseAgentEvent(event)).not.toThrow(),
    );
  });

  it("attaches a replayed start through a runtime alias to the run that owns it", async () => {
    async function* approvalEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "approval-request",
        approvalId: "approval-1",
        toolCallId: "tool-1",
        toolName: "publish",
        message: "Publish the release?",
      };
      yield { type: "done", reason: "tool-use" };
    }
    async function* completedEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(approvalEvents, {
      capabilities: {
        messages: { streaming: true },
        tools: { events: true, approvals: true },
      },
    });
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: vi
        .fn()
        .mockResolvedValueOnce({
          id: "turn-1",
          runId: "runtime-run-1",
          sessionId: "thread-1",
          events: approvalEvents(),
        })
        .mockResolvedValueOnce({
          id: "turn-3",
          runId: "runtime-run-2",
          sessionId: "thread-1",
          events: completedEvents(),
        }),
      continueTurn: async () => ({
        id: "turn-3",
        runId: "runtime-run-2",
        sessionId: "thread-1",
        events: completedEvents(),
      }),
    });

    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Publish it")],
    });
    const stream = transport.subscribeToRun({ threadId: "thread-1", runId });
    const iterator = stream[Symbol.asyncIterator]();
    let approvalSeen = false;
    while (!approvalSeen) {
      const next = await iterator.next();
      expect(next.done).toBe(false);
      approvalSeen = next.value?.type === "approval.requested";
    }
    const resumed = await transport.resumeRun?.({
      threadId: "thread-1",
      runId,
      resume: [
        resumeEntryFromApproval({
          approvalId: "approval-1",
          response: approvalResponse("approve"),
        }),
      ],
    });
    expect(resumed?.runId).not.toBe("runtime-run-2");

    const replay = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Publish it")],
      queuePromotion: {
        messageId: "queued-message",
        claimId: "claim-1",
        turnId: "turn-queued-message",
      },
    });

    expect(replay.runId).toBe(resumed!.runId);
  });

  it("omits a missing runtime run id from initial run metadata", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events);
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        sessionId: "thread-1",
        events: events(),
      }),
    });

    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Run it")],
    });
    const startedRun = await transport.getRun?.({
      threadId: "thread-1",
      runId,
    });
    expect(startedRun?.metadata).not.toHaveProperty(
      "x-agent-native.observability.runtimeRunId",
    );
  });

  it("omits a missing runtime turn id from initial run metadata", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events);
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        sessionId: "thread-1",
        events: events(),
      }),
    });

    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Run it")],
    });
    const startedRun = await transport.getRun?.({
      threadId: "thread-1",
      runId,
    });
    expect(startedRun?.metadata).not.toHaveProperty(
      "x-agent-native.observability.turnId",
    );
    const eventsReceived = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );
    eventsReceived.forEach((event) =>
      expect(() => parseAgentEvent(event)).not.toThrow(),
    );
  });

  it("includes a provided runtime turn id in replacement run metadata", async () => {
    async function* approvalEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "approval-request",
        approvalId: "approval-1",
        toolCallId: "tool-1",
        toolName: "publish",
        message: "Publish the release?",
      };
      yield { type: "done", reason: "tool-use" };
    }
    const runtime = createRuntime(approvalEvents, {
      capabilities: {
        messages: { streaming: true },
        tools: { events: true, approvals: true },
      },
    });
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        runId: "runtime-run-1",
        sessionId: "thread-1",
        events: approvalEvents(),
      }),
      continueTurn: async () => ({
        id: "turn-2",
        sessionId: "thread-1",
        events: (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
          yield { type: "done", reason: "complete" };
        })(),
      }),
    });

    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Publish it")],
    });
    const iterator = transport
      .subscribeToRun({ threadId: "thread-1", runId })
      [Symbol.asyncIterator]();
    let approvalSeen = false;
    while (!approvalSeen) {
      const next = await iterator.next();
      expect(next.done).toBe(false);
      approvalSeen = next.value?.type === "approval.requested";
    }

    const resumed = await transport.resumeRun?.({
      threadId: "thread-1",
      runId,
      resume: [
        resumeEntryFromApproval({
          approvalId: "approval-1",
          response: approvalResponse("approve"),
        }),
      ],
    });
    const replacementRun = await transport.getRun?.({
      threadId: "thread-1",
      runId: resumed!.runId,
    });

    expect(replacementRun?.metadata).toHaveProperty(
      "x-agent-native.observability.turnId",
      "turn-2",
    );
    expect(await iterator.next()).toMatchObject({ done: true });
    const replacementEvents = await drain(
      transport.subscribeToRun({
        threadId: "thread-1",
        runId: resumed!.runId,
      }),
    );
    replacementEvents.forEach((event) =>
      expect(() => parseAgentEvent(event)).not.toThrow(),
    );
  });

  it("resolves a resumed runtime run ID to its protocol run", async () => {
    async function* approvalEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "approval-request",
        approvalId: "approval-1",
        toolCallId: "tool-1",
        toolName: "publish",
        message: "Publish the release?",
      };
      yield { type: "done", reason: "tool-use" };
    }
    async function* continuationEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "message-start",
        message: {
          id: "assistant-after-approval",
          role: "assistant",
          content: [],
        },
      };
      yield {
        type: "widget",
        operation: "create",
        widget: {
          id: "tool-1:chat-ui",
          kind: "release.summary",
          data: { toolCallId: "tool-1", toolName: "publish" },
        },
      };
      yield {
        type: "message-done",
        message: {
          id: "assistant-after-approval",
          role: "assistant",
          content: [],
        },
      };
      yield { type: "done", reason: "complete" };
    }
    const resume = vi.fn(async () => ({
      id: "turn-restored",
      runId: "runtime-after-approval",
      sessionId: "thread-1",
      events: continuationEvents(),
    }));
    const runtime = createRuntime(approvalEvents, {
      capabilities: {
        messages: { streaming: true },
        tools: { events: true, approvals: true },
        resumableRuns: true,
      },
      resume,
    });
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-before-approval",
        runId: "runtime-before-approval",
        sessionId: "thread-1",
        events: approvalEvents(),
      }),
      continueTurn: async () => ({
        id: "turn-after-approval",
        runId: "runtime-after-approval",
        sessionId: "thread-1",
        events: continuationEvents(),
      }),
    });

    const transport = createAgentKitProtocolAdapter(runtime, {
      createId: () => "protocol-after-approval",
    });
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Publish it")],
    });
    const initial = transport.subscribeToRun({ threadId: "thread-1", runId });
    const initialIterator = initial[Symbol.asyncIterator]();
    while (true) {
      const next = await initialIterator.next();
      expect(next.done).toBe(false);
      if (next.value?.type === "approval.requested") break;
    }

    const resumed = await transport.resumeRun?.({
      threadId: "thread-1",
      runId,
      resume: [
        resumeEntryFromApproval({
          approvalId: "approval-1",
          response: approvalResponse("approve"),
        }),
      ],
    });
    expect(resumed?.runId).toBe("protocol-after-approval");
    expect(
      await transport.getRun?.({
        threadId: "thread-1",
        runId: "runtime-after-approval",
      }),
    ).toMatchObject({ id: "protocol-after-approval" });

    const replayed = await drain(
      transport.subscribeToRun({
        threadId: "thread-1",
        runId: "runtime-after-approval",
      }),
    );

    expect(resume).not.toHaveBeenCalled();
    expect(
      replayed.filter((event) => event.type === "message.completed"),
    ).toHaveLength(1);
    expect(
      replayed.filter(
        (event) =>
          event.type === "widget.created" || event.type === "widget.updated",
      ),
    ).toHaveLength(1);
    expect(new Set(replayed.map((event) => event.runId))).toEqual(
      new Set(["protocol-after-approval"]),
    );
    await initialIterator.return?.();
  });

  it("reuses the active protocol run when authority exposes its successor", async () => {
    let releaseInitialStream!: () => void;
    const initialStreamGate = new Promise<void>((resolve) => {
      releaseInitialStream = resolve;
    });
    async function* initialEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      await initialStreamGate;
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(initialEvents, {
      capabilities: {
        messages: { streaming: true },
        resumableRuns: true,
      },
      async readRunState() {
        return {
          status: "running",
          runId: "runtime-after-queue",
          turnId: "turn-queued-message",
          terminalReason: null,
        };
      },
      async subscribe() {
        return (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
          yield { type: "done", reason: "complete" };
        })();
      },
      async createSession() {
        return {
          id: "thread-1",
          runtimeId: "runtime-test",
          startTurn: async () => ({
            id: "turn-queued-message",
            runId: "runtime-before-queue",
            sessionId: "thread-1",
            events: initialEvents(),
          }),
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime, {
      createId: () => "protocol-queued-run",
    });
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Start the queued turn")],
    });

    const successorIterator = transport
      .subscribeToRun({
        threadId: "thread-1",
        runId: "runtime-after-queue",
      })
      [Symbol.asyncIterator]();
    const [activeRun, successorEvent] = await Promise.all([
      transport.getRun?.({
        threadId: "thread-1",
        runId: "runtime-after-queue",
      }),
      successorIterator.next(),
    ]);

    expect(activeRun).toMatchObject({
      id: runId,
      status: "running",
    });
    expect(successorEvent).toMatchObject({
      done: false,
      value: { runId },
    });
    await successorIterator.return?.();
    releaseInitialStream();
    const replay = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );
    expect(replay.some((event) => event.type === "run.completed")).toBe(true);
    await transport.dispose();
  });

  it("rejects a replayed start through a runtime alias for a different turn", async () => {
    let releaseContinuation!: () => void;
    const continuationGate = new Promise<void>((resolve) => {
      releaseContinuation = resolve;
    });
    async function* approvalEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "approval-request",
        approvalId: "approval-1",
        toolCallId: "tool-1",
        toolName: "publish",
        message: "Publish the release?",
      };
      yield { type: "done", reason: "tool-use" };
    }
    async function* completedEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    async function* heldContinuationEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      await continuationGate;
      yield { type: "done", reason: "complete" };
    }
    const replayClosed = vi.fn();
    const replayCancelled = vi.fn(async () => ({
      status: "cancelled" as const,
    }));
    const runtime = createRuntime(approvalEvents, {
      capabilities: {
        messages: { streaming: true },
        tools: { events: true, approvals: true },
      },
    });
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: vi
        .fn()
        .mockResolvedValueOnce({
          id: "turn-1",
          runId: "runtime-run-1",
          sessionId: "thread-1",
          events: approvalEvents(),
        })
        .mockResolvedValueOnce({
          id: "turn-2",
          runId: "runtime-run-2",
          sessionId: "thread-1",
          events: completedEvents(),
          closeEvents: replayClosed,
          cancel: replayCancelled,
        }),
      continueTurn: async () => ({
        id: "turn-3",
        runId: "runtime-run-2",
        sessionId: "thread-1",
        events: heldContinuationEvents(),
      }),
    });

    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Publish it")],
    });
    const iterator = transport
      .subscribeToRun({ threadId: "thread-1", runId })
      [Symbol.asyncIterator]();
    try {
      let approvalSeen = false;
      while (!approvalSeen) {
        const next = await iterator.next();
        expect(next.done).toBe(false);
        approvalSeen = next.value?.type === "approval.requested";
      }
      await transport.resumeRun?.({
        threadId: "thread-1",
        runId,
        resume: [
          resumeEntryFromApproval({
            approvalId: "approval-1",
            response: approvalResponse("approve"),
          }),
        ],
      });

      await expect(
        transport.startRun({
          threadId: "thread-1",
          messages: [userMessage("Publish it")],
        }),
      ).rejects.toThrow("Duplicate AgentKit run id: runtime-run-2");
      expect(replayClosed).toHaveBeenCalledOnce();
      expect(replayCancelled).not.toHaveBeenCalled();
    } finally {
      releaseContinuation();
      await iterator.return?.();
      await transport.dispose();
    }
  });

  it("reuses a runtime alias after its previous owner is terminal", async () => {
    async function* approvalEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "approval-request",
        approvalId: "approval-1",
        toolCallId: "tool-1",
        toolName: "publish",
        message: "Publish the release?",
      };
      yield { type: "done", reason: "tool-use" };
    }
    async function* completedEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const startTurn = vi
      .fn()
      .mockResolvedValueOnce({
        id: "turn-1",
        runId: "runtime-run-1",
        sessionId: "thread-1",
        events: approvalEvents(),
      })
      .mockResolvedValueOnce({
        id: "turn-4",
        runId: "runtime-run-2",
        sessionId: "thread-1",
        events: completedEvents(),
      });
    const runtime = createRuntime(approvalEvents, {
      capabilities: {
        messages: { streaming: true },
        tools: { events: true, approvals: true },
      },
    });
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn,
      continueTurn: async () => ({
        id: "turn-3",
        runId: "runtime-run-2",
        sessionId: "thread-1",
        events: completedEvents(),
      }),
    });
    const transport = createAgentKitProtocolAdapter(runtime);

    try {
      const { runId } = await transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Publish it")],
      });
      const iterator = transport
        .subscribeToRun({ threadId: "thread-1", runId })
        [Symbol.asyncIterator]();
      let approvalSeen = false;
      while (!approvalSeen) {
        const next = await iterator.next();
        expect(next.done).toBe(false);
        approvalSeen = next.value?.type === "approval.requested";
      }
      await transport.resumeRun?.({
        threadId: "thread-1",
        runId,
        resume: [
          resumeEntryFromApproval({
            approvalId: "approval-1",
            response: approvalResponse("approve"),
          }),
        ],
      });
      await iterator.return?.();
      await drain(transport.subscribeToRun({ threadId: "thread-1", runId }));

      const reused = await transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Publish the next release")],
      });
      expect(reused.runId).toBe("runtime-run-2");
      expect(startTurn).toHaveBeenCalledTimes(2);
      const events = await drain(
        transport.subscribeToRun({ threadId: "thread-1", runId: reused.runId }),
      );
      expect(events.some((event) => event.type === "run.completed")).toBe(true);
    } finally {
      await transport.dispose();
    }
  });

  it("reuses a restored run when its queued turn starts afterward", async () => {
    const startTurn = vi.fn(async () => {
      throw new Error("the restored queued turn must not start twice");
    });
    async function* waitForAbort(
      signal?: AbortSignal,
    ): AsyncIterable<AgentChatRuntimeEvent> {
      if (!signal) return;
      await new Promise<void>((resolve) => {
        signal.addEventListener("abort", resolve, { once: true });
      });
    }
    const runtime = createRuntime(
      async function* (): AsyncIterable<AgentChatRuntimeEvent> {
        yield { type: "done", reason: "complete" };
      },
      {
        capabilities: {
          messages: { streaming: true },
          resumableRuns: true,
        },
        async readRunState() {
          return {
            status: "running",
            runId: "runtime-restored-queue",
            turnId: "turn-queued-message",
            startMessageId: "user-1",
            terminalReason: null,
          };
        },
        async subscribe(input) {
          return waitForAbort(input.abortSignal);
        },
        async createSession() {
          return {
            id: "thread-1",
            runtimeId: "runtime-test",
            startTurn,
          };
        },
      },
    );
    const transport = createAgentKitProtocolAdapter(runtime);
    const restoredIterator = transport
      .subscribeToRun({
        threadId: "thread-1",
        runId: "runtime-restored-queue",
      })
      [Symbol.asyncIterator]();

    const restoredStart = await restoredIterator.next();
    expect(restoredStart).toMatchObject({
      done: false,
      value: { runId: "runtime-restored-queue", type: "run.started" },
    });

    const promoted = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Promote the queued turn")],
      queuePromotion: {
        messageId: "queued-message",
        claimId: "claim-1",
        turnId: "turn-queued-message",
      },
    });

    expect(promoted.runId).toBe("runtime-restored-queue");
    expect(startTurn).not.toHaveBeenCalled();
    await restoredIterator.return?.();
    await transport.dispose();
  });

  it("coalesces overlapping starts for the same queued turn", async () => {
    let releaseTurn!: (turn: AgentChatRuntimeTurn) => void;
    const turnPromise = new Promise<AgentChatRuntimeTurn>((resolve) => {
      releaseTurn = resolve;
    });
    let reportStartTurnCalled!: () => void;
    const startTurnCalled = new Promise<void>((resolve) => {
      reportStartTurnCalled = resolve;
    });
    const startTurn = vi.fn(() => {
      reportStartTurnCalled();
      return turnPromise;
    });
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events, {
      async createSession() {
        return {
          id: "thread-1",
          runtimeId: "runtime-test",
          startTurn,
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const input = {
      threadId: "thread-1",
      messages: [userMessage("Promote the queued turn")],
      queuePromotion: {
        messageId: "queued-message",
        claimId: "claim-1",
        turnId: "turn-queued-message",
      },
    };

    const first = transport.startRun(input);
    await startTurnCalled;
    const second = transport.startRun(input);
    releaseTurn({
      id: "turn-queued-message",
      runId: "runtime-queued-run",
      sessionId: "thread-1",
      events: events(),
    });
    const [firstResult, secondResult] = await Promise.all([first, second]);

    expect(firstResult.runId).toBe(secondResult.runId);
    expect(startTurn).toHaveBeenCalledOnce();
    await drain(
      transport.subscribeToRun({
        threadId: "thread-1",
        runId: firstResult.runId,
      }),
    );
    await transport.dispose();
  });

  it("emits the promoted queue message ID on run events", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const startTurn = vi.fn(async () => ({
      id: "turn-queued-message",
      runId: "runtime-queued-run",
      sessionId: "thread-1",
      metadata: { custom: { agentNativeQueuedMessageId: "runtime-value" } },
      events: events(),
    }));
    const runtime = createRuntime(events, {
      async createSession() {
        return {
          id: "thread-1",
          runtimeId: "runtime-test",
          startTurn,
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);

    try {
      const { runId } = await transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Promote the queued turn")],
        metadata: { custom: { agentNativeQueuedMessageId: "caller-value" } },
        queuePromotion: {
          messageId: "queued-message",
          claimId: "claim-1",
          turnId: "turn-queued-message",
        },
      });
      const runEvents = await drain(
        transport.subscribeToRun({ threadId: "thread-1", runId }),
      );

      expect(startTurn).toHaveBeenCalledWith(
        expect.objectContaining({
          metadata: {
            custom: { agentNativeQueuedMessageId: "queued-message" },
          },
        }),
      );
      expect(runEvents[0]).toMatchObject({
        type: "run.started",
        metadata: {
          custom: { agentNativeQueuedMessageId: "queued-message" },
        },
      });
      for (const event of runEvents.slice(1)) {
        expect(event.metadata).toMatchObject({
          custom: { agentNativeQueuedMessageId: "queued-message" },
        });
      }
    } finally {
      await transport.dispose();
    }
  });

  it("reuses a replayed runtime run ID for the same submission and closes its stream", async () => {
    let startCount = 0;
    const discardedStreamClosed = vi.fn(async () => ({
      done: true as const,
      value: undefined,
    }));
    const discardedTurnClosed = vi.fn();
    const discardedTurnCancelled = vi.fn(async () => ({
      status: "cancelled" as const,
    }));
    const discardedEvents: AsyncIterable<AgentChatRuntimeEvent> = {
      [Symbol.asyncIterator]: () => {
        return {
          next: vi.fn(async () => ({ done: true as const, value: undefined })),
          return: discardedStreamClosed,
        };
      },
    };
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const startTurn = vi.fn(async () => {
      startCount += 1;
      return {
        id: "turn-replayed",
        runId: "runtime-run-replayed",
        sessionId: "thread-1",
        events: startCount === 1 ? events() : discardedEvents,
        ...(startCount === 1
          ? {}
          : {
              closeEvents: discardedTurnClosed,
              cancel: discardedTurnCancelled,
            }),
      };
    });
    const runtime = createRuntime(events, {
      async createSession() {
        return {
          id: "thread-1",
          runtimeId: "runtime-test",
          startTurn,
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);

    const first = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Start", "user-start")],
    });
    const replay = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Start", "user-start")],
    });

    expect(replay.runId).toBe(first.runId);
    expect(startTurn).toHaveBeenCalledTimes(2);
    expect(discardedStreamClosed).toHaveBeenCalledOnce();
    expect(discardedTurnClosed).toHaveBeenCalledOnce();
    expect(discardedTurnCancelled).not.toHaveBeenCalled();
    await transport.dispose();
  });

  it("preserves replay results and duplicate errors when discarded cleanup fails", async () => {
    let startCount = 0;
    const cleanupFailure = new Error("discarded stream cleanup failed");
    const discardedIteratorNext = vi.fn(async () => ({
      done: true as const,
      value: undefined,
    }));
    const discardedIteratorReturn = vi.fn(() => {
      throw cleanupFailure;
    });
    const discardedEvents: AsyncIterable<AgentChatRuntimeEvent> = {
      [Symbol.asyncIterator]: () => ({
        next: discardedIteratorNext,
        return: discardedIteratorReturn,
      }),
    };
    const closeEvents = vi.fn(async () => {
      throw cleanupFailure;
    });
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events, {
      async createSession() {
        return {
          id: "thread-1",
          runtimeId: "runtime-test",
          startTurn: async () => {
            startCount += 1;
            return {
              id: "turn-replayed",
              runId: "runtime-run-replayed",
              sessionId: "thread-1",
              events: startCount === 1 ? events() : discardedEvents,
              ...(startCount === 1 ? {} : { closeEvents }),
            };
          },
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const first = await transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Start", "user-start")],
      });
      const replay = await transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Start", "user-start")],
      });

      expect(replay.runId).toBe(first.runId);
      await expect(
        transport.startRun({
          threadId: "thread-1",
          messages: [userMessage("Different submission", "user-different")],
        }),
      ).rejects.toThrow("Duplicate AgentKit run id: runtime-run-replayed");
      await vi.waitFor(() => {
        expect(discardedIteratorNext).toHaveBeenCalledTimes(2);
        expect(discardedIteratorReturn).toHaveBeenCalledTimes(2);
        expect(closeEvents).toHaveBeenCalledTimes(2);
      });
      expect(consoleWarn).toHaveBeenCalled();
    } finally {
      consoleWarn.mockRestore();
      await transport.dispose();
    }
  });

  it("drains discarded replay streams when the runtime has no close hook", async () => {
    let startCount = 0;
    const discardedQueue: AgentChatRuntimeEvent[] = [];
    const discardedWaiters: Array<
      (result: IteratorResult<AgentChatRuntimeEvent>) => void
    > = [];
    let discardedClosed = false;
    const discardedIteratorNext = vi.fn(
      (): Promise<IteratorResult<AgentChatRuntimeEvent>> => {
        const value = discardedQueue.shift();
        if (value) return Promise.resolve({ done: false, value });
        if (discardedClosed) {
          return Promise.resolve({ done: true, value: undefined });
        }
        return new Promise((resolve) => discardedWaiters.push(resolve));
      },
    );
    const discardedEvents: AsyncIterable<AgentChatRuntimeEvent> = {
      [Symbol.asyncIterator]: () => ({ next: discardedIteratorNext }),
    };
    const pushDiscardedEvent = (event: AgentChatRuntimeEvent) => {
      const waiter = discardedWaiters.shift();
      if (waiter) waiter({ done: false, value: event });
      else discardedQueue.push(event);
    };
    const finishDiscardedEvents = () => {
      discardedClosed = true;
      while (discardedWaiters.length > 0) {
        discardedWaiters.shift()?.({ done: true, value: undefined });
      }
    };
    const cancelled = vi.fn(async () => ({ status: "cancelled" as const }));
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const startTurn = vi.fn(async () => {
      startCount += 1;
      return {
        id: "turn-replayed",
        runId: "runtime-run-replayed",
        sessionId: "thread-1",
        events: startCount === 1 ? events() : discardedEvents,
        ...(startCount === 1 ? {} : { cancel: cancelled }),
      };
    });
    const runtime = createRuntime(events, {
      async createSession() {
        return {
          id: "thread-1",
          runtimeId: "runtime-test",
          startTurn,
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);

    try {
      const first = await transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Start")],
      });
      const replay = await transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Replay")],
      });

      expect(replay.runId).toBe(first.runId);
      expect(startTurn).toHaveBeenCalledTimes(2);
      expect(discardedIteratorNext).toHaveBeenCalledOnce();
      pushDiscardedEvent({ type: "done", reason: "complete" });
      pushDiscardedEvent({ type: "done", reason: "complete" });
      await vi.waitFor(() => {
        expect(discardedIteratorNext).toHaveBeenCalledTimes(3);
        expect(discardedQueue).toHaveLength(0);
        expect(discardedWaiters).toHaveLength(1);
      });
      expect(cancelled).not.toHaveBeenCalled();
    } finally {
      finishDiscardedEvents();
      await transport.dispose();
    }
  });

  it("attaches an exact run ID replay when the runtime turn changes", async () => {
    let turn = 0;
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const discardedTurnClosed = vi.fn();
    const discardedTurnCancelled = vi.fn(async () => ({
      status: "cancelled" as const,
    }));
    const runtime = createRuntime(events, {
      async createSession() {
        return {
          id: "thread-1",
          runtimeId: "runtime-test",
          startTurn: async () => {
            turn += 1;
            return {
              id: `turn-${turn}`,
              runId: "runtime-run-duplicate",
              sessionId: "thread-1",
              events: events(),
              ...(turn === 1
                ? {}
                : {
                    closeEvents: discardedTurnClosed,
                    cancel: discardedTurnCancelled,
                  }),
            };
          },
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);

    await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Start", "user-start")],
    });
    const replay = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Start", "user-start")],
    });

    expect(replay.runId).toBe("runtime-run-duplicate");
    expect(discardedTurnClosed).toHaveBeenCalledOnce();
    expect(discardedTurnCancelled).not.toHaveBeenCalled();
    await transport.dispose();
  });

  it("rejects a duplicate run ID for a different submission on the same turn", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events, {
      async createSession() {
        return {
          id: "thread-1",
          runtimeId: "runtime-test",
          startTurn: async () => ({
            id: "turn-same",
            runId: "runtime-run-duplicate-submission",
            sessionId: "thread-1",
            events: events(),
          }),
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);

    await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Start", "user-start")],
    });
    await expect(
      transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Different submission", "user-different")],
      }),
    ).rejects.toThrow(
      "Duplicate AgentKit run id: runtime-run-duplicate-submission",
    );
    await transport.dispose();
  });

  it("reuses a restored runtime run for its submission after the turn changes", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    async function* waitForAbort(
      signal?: AbortSignal,
    ): AsyncIterable<AgentChatRuntimeEvent> {
      if (!signal) return;
      await new Promise<void>((resolve) => {
        signal.addEventListener("abort", resolve, { once: true });
      });
    }
    const startTurn = vi.fn(async () => ({
      id: "turn-replayed-after-restore",
      runId: "runtime-restored-replay",
      sessionId: "thread-1",
      events: events(),
    }));
    const runtime = createRuntime(events, {
      capabilities: {
        messages: { streaming: true },
        resumableRuns: true,
      },
      async readRunState() {
        return {
          status: "running",
          runId: "runtime-restored-replay",
          turnId: "turn-original",
          startMessageId: "user-original",
          terminalReason: null,
        };
      },
      async subscribe(input) {
        return waitForAbort(input.abortSignal);
      },
      async createSession() {
        return { id: "thread-1", runtimeId: "runtime-test", startTurn };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const restored = transport
      .subscribeToRun({
        threadId: "thread-1",
        runId: "runtime-restored-replay",
      })
      [Symbol.asyncIterator]();
    await expect(restored.next()).resolves.toMatchObject({
      done: false,
      value: { runId: "runtime-restored-replay", type: "run.started" },
    });

    const replay = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Retry the original submission", "user-original")],
    });

    expect(replay.runId).toBe("runtime-restored-replay");
    expect(startTurn).toHaveBeenCalledOnce();
    await restored.return?.();
    await transport.dispose();
  });

  it("reuses a queued start while restoring its runtime successor", async () => {
    let releaseTurn!: (turn: AgentChatRuntimeTurn) => void;
    const turnPromise = new Promise<AgentChatRuntimeTurn>((resolve) => {
      releaseTurn = resolve;
    });
    let releaseAuthorityRead!: () => void;
    const authorityReadGate = new Promise<void>((resolve) => {
      releaseAuthorityRead = resolve;
    });
    let reportAuthorityReadCalled!: () => void;
    const authorityReadCalled = new Promise<void>((resolve) => {
      reportAuthorityReadCalled = resolve;
    });
    let reportStartTurnCalled!: () => void;
    const startTurnCalled = new Promise<void>((resolve) => {
      reportStartTurnCalled = resolve;
    });
    const startTurn = vi.fn(() => {
      reportStartTurnCalled();
      return turnPromise;
    });
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events, {
      capabilities: {
        messages: { streaming: true },
        resumableRuns: true,
      },
      async readRunState() {
        reportAuthorityReadCalled();
        await authorityReadGate;
        return {
          status: "running",
          runId: "runtime-successor",
          turnId: "turn-queued-message",
          terminalReason: null,
        };
      },
      async subscribe() {
        return (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
          yield { type: "done", reason: "complete" };
        })();
      },
      async createSession() {
        return {
          id: "thread-1",
          runtimeId: "runtime-test",
          startTurn,
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const input = {
      threadId: "thread-1",
      messages: [userMessage("Promote the queued turn")],
      queuePromotion: {
        messageId: "queued-message",
        claimId: "claim-1",
        turnId: "turn-queued-message",
      },
    };

    const start = transport.startRun(input);
    await startTurnCalled;
    const restoredIterator = transport
      .subscribeToRun({
        threadId: "thread-1",
        runId: "runtime-successor",
      })
      [Symbol.asyncIterator]();
    const restoredStartPromise = restoredIterator.next();
    await authorityReadCalled;
    releaseAuthorityRead();
    const restoredBeforeStartFinished = await Promise.race([
      restoredStartPromise.then(() => true),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 0)),
    ]);
    expect(restoredBeforeStartFinished).toBe(false);
    releaseTurn({
      id: "turn-queued-message",
      runId: "runtime-initial",
      sessionId: "thread-1",
      events: events(),
    });
    const [{ runId }, restoredStart] = await Promise.all([
      start,
      restoredStartPromise,
    ]);

    expect(startTurn).toHaveBeenCalledOnce();
    expect(restoredStart).toMatchObject({
      done: false,
      value: { runId, type: "run.started" },
    });
    await restoredIterator.return?.();
    await transport.dispose();
  });

  it("restores a runtime run after its queued promotion fails", async () => {
    let rejectTurn!: (error: Error) => void;
    const turnPromise = new Promise<AgentChatRuntimeTurn>(
      (_resolve, reject) => {
        rejectTurn = reject;
      },
    );
    let reportStartTurnCalled!: () => void;
    const startTurnCalled = new Promise<void>((resolve) => {
      reportStartTurnCalled = resolve;
    });
    const startTurn = vi.fn(() => {
      reportStartTurnCalled();
      return turnPromise;
    });
    async function* waitForAbort(
      signal?: AbortSignal,
    ): AsyncIterable<AgentChatRuntimeEvent> {
      if (!signal) return;
      await new Promise<void>((resolve) => {
        signal.addEventListener("abort", resolve, { once: true });
      });
    }
    const runtime = createRuntime(
      async function* (): AsyncIterable<AgentChatRuntimeEvent> {
        yield { type: "done", reason: "complete" };
      },
      {
        capabilities: {
          messages: { streaming: true },
          resumableRuns: true,
        },
        async readRunState() {
          return {
            status: "running",
            runId: "runtime-restored-failed-queue",
            turnId: "turn-queued-message",
            startMessageId: "user-1",
            terminalReason: null,
          };
        },
        async subscribe(input) {
          return waitForAbort(input.abortSignal);
        },
        async createSession() {
          return {
            id: "thread-1",
            runtimeId: "runtime-test",
            startTurn,
          };
        },
      },
    );
    const transport = createAgentKitProtocolAdapter(runtime);
    const promotion = transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Promote the queued turn")],
      queuePromotion: {
        messageId: "queued-message",
        claimId: "claim-1",
        turnId: "turn-queued-message",
      },
    });
    await startTurnCalled;
    const restoredIterator = transport
      .subscribeToRun({
        threadId: "thread-1",
        runId: "runtime-restored-failed-queue",
      })
      [Symbol.asyncIterator]();
    const restoredStart = restoredIterator.next();
    rejectTurn(new Error("queued promotion failed"));

    await expect(promotion).rejects.toThrow("queued promotion failed");
    await expect(restoredStart).resolves.toMatchObject({
      done: false,
      value: {
        runId: "runtime-restored-failed-queue",
        type: "run.started",
      },
    });

    await restoredIterator.return?.();
    await transport.dispose();
  });

  it("closes duplicate event streams when concurrent restores race", async () => {
    let releaseResumes!: () => void;
    const resumeGate = new Promise<void>((resolve) => {
      releaseResumes = resolve;
    });
    let reportBothResumes!: () => void;
    const bothResumes = new Promise<void>((resolve) => {
      reportBothResumes = resolve;
    });
    let resumeCount = 0;
    const turnClosed = [vi.fn(), vi.fn()];
    const iteratorClosed = [
      vi.fn(async () => ({ done: true as const, value: undefined })),
      vi.fn(async () => ({ done: true as const, value: undefined })),
    ];
    const runtime = createRuntime(
      async function* (): AsyncIterable<AgentChatRuntimeEvent> {},
      {
        capabilities: {
          messages: { streaming: true, history: true, attachments: true },
          resumableRuns: true,
        },
        async resume({ sessionId, runId }) {
          const index = resumeCount++;
          if (resumeCount === 2) reportBothResumes();
          await resumeGate;
          return {
            id: "restored-turn",
            sessionId,
            runId,
            events: {
              [Symbol.asyncIterator]: () => ({
                next: () =>
                  new Promise<IteratorResult<AgentChatRuntimeEvent>>(() => {}),
                return: iteratorClosed[index],
              }),
            },
            closeEvents: turnClosed[index],
          };
        },
      },
    );
    const transport = createAgentKitProtocolAdapter(runtime);
    const first = transport
      .subscribeToRun({ threadId: "thread-1", runId: "restored-run" })
      [Symbol.asyncIterator]();
    const second = transport
      .subscribeToRun({ threadId: "thread-1", runId: "restored-run" })
      [Symbol.asyncIterator]();
    const firstEvent = first.next();
    const secondEvent = second.next();

    await bothResumes;
    releaseResumes();
    await Promise.all([firstEvent, secondEvent]);

    expect(
      turnClosed.filter((close) => close.mock.calls.length > 0),
    ).toHaveLength(1);
    expect(
      iteratorClosed.filter((close) => close.mock.calls.length > 0),
    ).toHaveLength(1);
    await first.return?.();
    await second.return?.();
    await transport.dispose();
  });

  it("omits a missing runtime turn id from restored run metadata", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events, {
      capabilities: {
        messages: { streaming: true, history: true, attachments: true },
        resumableRuns: true,
      },
      async resume({ sessionId, runId }) {
        return { sessionId, runId, events: events() };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);

    const restoredEvents = await drain(
      transport.subscribeToRun({
        threadId: "thread-1",
        runId: "restored-run",
      }),
    );

    expect(restoredEvents.at(-1)?.type).toBe("run.completed");
    expect(() =>
      restoredEvents.forEach((event) => parseAgentEvent(event)),
    ).not.toThrow();
    await transport.dispose();
  });

  it("cancels a paused Core turn after its approval stream closes", async () => {
    const cancel = vi.fn(async () => ({ status: "cancelled" as const }));
    async function* approvalEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "approval-request",
        approvalId: "approval-1",
        toolCallId: "tool-1",
        toolName: "publish",
        message: "Publish?",
      };
    }
    const runtime = createRuntime(approvalEvents, {
      capabilities: {
        messages: { streaming: true },
        tools: { events: true, approvals: true },
      },
    });
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        runId: "runtime-run-1",
        sessionId: "thread-1",
        events: approvalEvents(),
        cancel,
      }),
    });

    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Publish")],
    });
    const iterator = transport
      .subscribeToRun({ threadId: "thread-1", runId })
      [Symbol.asyncIterator]();
    while (true) {
      const next = await iterator.next();
      if (next.value?.type === "approval.requested") break;
    }
    expect(await iterator.next()).toMatchObject({ done: true });

    await transport.cancelRun({ threadId: "thread-1", runId });

    // A user Stop is the server's turn-wide stop reason, so a pending
    // successor run cannot keep the turn going after the user asked to stop.
    expect(cancel).toHaveBeenCalledWith({ reason: "user" });
    await expect(
      transport.getRun?.({ threadId: "thread-1", runId }),
    ).resolves.toMatchObject({ status: "cancelled" });
  });

  it("keeps readers attached until a cancel whose stream closes first settles", async () => {
    const streamClosed = Promise.withResolvers<void>();
    const cancelSettled = Promise.withResolvers<void>();
    async function* activeEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "status", message: "Working" };
      await streamClosed.promise;
    }
    const cancel = vi.fn(async () => {
      streamClosed.resolve();
      await cancelSettled.promise;
      return { status: "cancelled" as const };
    });
    const runtime = createRuntime(activeEvents);
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        runId: "runtime-run-1",
        sessionId: "thread-1",
        events: activeEvents(),
        cancel,
      }),
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Copy the slides")],
    });
    const iterator = transport
      .subscribeToRun({ threadId: "thread-1", runId })
      [Symbol.asyncIterator]();
    while (true) {
      const next = await iterator.next();
      if (next.value?.type === "activity.updated") break;
    }
    const remaining: AgentEvent[] = [];
    const drained = (async () => {
      while (true) {
        const next = await iterator.next();
        if (next.done) return;
        remaining.push(next.value);
      }
    })();

    const cancelling = transport.cancelRun({ threadId: "thread-1", runId });
    await vi.waitFor(() => expect(cancel).toHaveBeenCalledOnce());
    // Let the closed stream end the pump and wake the reader.
    await new Promise((resolve) => setTimeout(resolve, 0));
    cancelSettled.resolve();
    await cancelling;
    await drained;

    expect(remaining.map((event) => event.type)).toEqual(
      expect.arrayContaining(["run.status", "run.cancelled"]),
    );
    expect(remaining.at(-1)?.type).toBe("run.cancelled");
    await transport.dispose();
  });

  it("makes a second Stop wait until the first has stopped the run", async () => {
    const streamClosed = Promise.withResolvers<void>();
    const cancelSettled = Promise.withResolvers<void>();
    async function* activeEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "status", message: "Working" };
      await streamClosed.promise;
    }
    const cancel = vi.fn(async () => {
      streamClosed.resolve();
      await cancelSettled.promise;
      return { status: "cancelled" as const };
    });
    const runtime = createRuntime(activeEvents);
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        runId: "runtime-run-1",
        sessionId: "thread-1",
        events: activeEvents(),
        cancel,
      }),
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Copy the slides")],
    });
    const iterator = transport
      .subscribeToRun({ threadId: "thread-1", runId })
      [Symbol.asyncIterator]();
    const drained = (async () => {
      while (!(await iterator.next()).done) {}
    })();

    const first = transport.cancelRun({ threadId: "thread-1", runId });
    await vi.waitFor(() => expect(cancel).toHaveBeenCalledOnce());
    let secondReturned = false;
    const second = transport
      .cancelRun({ threadId: "thread-1", runId })
      .then(() => {
        secondReturned = true;
      });
    // fixed-sleep-ok: gives a second Stop a turn to return early, which it must not
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(secondReturned).toBe(false);

    cancelSettled.resolve();
    await Promise.all([first, second]);
    await drained;

    expect(cancel).toHaveBeenCalledOnce();
    await expect(
      transport.getRun?.({ threadId: "thread-1", runId }),
    ).resolves.toMatchObject({ status: "cancelled" });
    await transport.dispose();
  });

  it("keeps the text a run streamed before the server stopped it", async () => {
    const stopSent = Promise.withResolvers<void>();
    const trailingArrived = Promise.withResolvers<void>();
    async function* activeEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "message-start",
        message: { id: "assistant-1", role: "assistant", content: [] },
      };
      yield {
        type: "message-delta",
        messageId: "assistant-1",
        delta: { type: "text", text: "44. A salmon rests" },
      };
      await stopSent.promise;
      await trailingArrived.promise;
      yield {
        type: "message-delta",
        messageId: "assistant-1",
        delta: { type: "text", text: " in the shadow.\n45. R" },
      };
      yield { type: "done", reason: "complete" };
    }
    const cancel = vi.fn(async () => {
      stopSent.resolve();
      return { status: "cancelled" as const };
    });
    const runtime = createRuntime(activeEvents);
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        runId: "runtime-run-1",
        sessionId: "thread-1",
        events: activeEvents(),
        cancel,
      }),
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("List river sentences")],
    });
    const iterator = transport
      .subscribeToRun({ threadId: "thread-1", runId })
      [Symbol.asyncIterator]();
    let streamed = await iterator.next();
    while (streamed.value?.type !== "message.delta") {
      streamed = await iterator.next();
    }
    const remaining: AgentEvent[] = [];
    const drained = (async () => {
      for (
        let next = await iterator.next();
        !next.done;
        next = await iterator.next()
      ) {
        remaining.push(next.value);
      }
    })();

    const cancelling = transport.cancelRun({ threadId: "thread-1", runId });
    await vi.waitFor(() => expect(cancel).toHaveBeenCalledOnce());
    // fixed-sleep-ok: lets the Stop request return before the trailing text arrives
    await new Promise((resolve) => setTimeout(resolve, 0));
    trailingArrived.resolve();
    await cancelling;
    await drained;

    expect(
      remaining.flatMap((event) =>
        event.type === "message.delta" ? [event.text] : [],
      ),
    ).toEqual([" in the shadow.\n45. R"]);
    expect(remaining.map((event) => event.type)).not.toContain("run.completed");
    expect(remaining.at(-1)?.type).toBe("run.cancelled");
    await transport.dispose();
  });

  it("settles a Stop only once its readers have taken the stopped reply's text", async () => {
    const stopSent = Promise.withResolvers<void>();
    const trailingArrived = Promise.withResolvers<void>();
    async function* activeEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "message-start",
        message: { id: "assistant-1", role: "assistant", content: [] },
      };
      yield {
        type: "message-delta",
        messageId: "assistant-1",
        delta: { type: "text", text: "44. A salmon rests" },
      };
      await stopSent.promise;
      await trailingArrived.promise;
      yield {
        type: "message-delta",
        messageId: "assistant-1",
        delta: { type: "text", text: " in the shadow." },
      };
      yield { type: "done", reason: "complete" };
    }
    const cancel = vi.fn(async () => {
      stopSent.resolve();
      return { status: "cancelled" as const };
    });
    const runtime = createRuntime(activeEvents);
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        runId: "runtime-run-1",
        sessionId: "thread-1",
        events: activeEvents(),
        cancel,
      }),
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("List river sentences")],
    });
    const iterator = transport
      .subscribeToRun({ threadId: "thread-1", runId })
      [Symbol.asyncIterator]();
    let streamed = await iterator.next();
    while (streamed.value?.type !== "message.delta") {
      streamed = await iterator.next();
    }

    const stop = { settled: false };
    const cancelling = transport
      .cancelRun({ threadId: "thread-1", runId })
      .then(() => {
        stop.settled = true;
      });
    await vi.waitFor(() => expect(cancel).toHaveBeenCalledOnce());
    trailingArrived.resolve();
    // fixed-sleep-ok: gives the Stop time to settle early, before the reader takes the trailing text
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(stop.settled).toBe(false);

    const taken: AgentEvent[] = [];
    while (!stop.settled) {
      const next = await iterator.next();
      if (next.done) break;
      taken.push(next.value);
    }
    await cancelling;

    expect(
      taken.flatMap((event) =>
        event.type === "message.delta" ? [event.text] : [],
      ),
    ).toEqual([" in the shadow."]);
    await transport.dispose();
  });

  it("releases readers when a cancel whose stream closed first fails", async () => {
    const streamClosed = Promise.withResolvers<void>();
    async function* activeEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "status", message: "Working" };
      await streamClosed.promise;
      yield { type: "done", reason: "complete" };
    }
    const cancel = vi.fn(async () => {
      streamClosed.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
      throw new Error("Cancel request failed");
    });
    const runtime = createRuntime(activeEvents);
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        runId: "runtime-run-1",
        sessionId: "thread-1",
        events: activeEvents(),
        cancel,
      }),
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Copy the slides")],
    });
    const iterator = transport
      .subscribeToRun({ threadId: "thread-1", runId })
      [Symbol.asyncIterator]();
    while (true) {
      const next = await iterator.next();
      if (next.value?.type === "activity.updated") break;
    }
    const drained = (async () => {
      while (!(await iterator.next()).done) {}
    })();

    await expect(
      transport.cancelRun({ threadId: "thread-1", runId }),
    ).rejects.toThrow("Cancel request failed");
    await expect(drained).resolves.toBeUndefined();
    await transport.dispose();
  });

  it("leaves a paused Core turn to the server when the adapter is disposed", async () => {
    const cancel = vi.fn(async () => ({ status: "cancelled" as const }));
    const disposeSession = vi.fn(async () => undefined);
    async function* approvalEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "approval-request",
        approvalId: "approval-1",
        toolCallId: "tool-1",
        toolName: "publish",
        message: "Publish?",
      };
    }
    const runtime = createRuntime(approvalEvents, {
      capabilities: {
        messages: { streaming: true },
        tools: { events: true, approvals: true },
      },
    });
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        runId: "runtime-run-1",
        sessionId: "thread-1",
        events: approvalEvents(),
        cancel,
      }),
      dispose: disposeSession,
    });

    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Publish")],
    });
    const events = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );
    expect(events.map((event) => event.type)).toContain("approval.requested");

    await transport.dispose();

    expect(cancel).not.toHaveBeenCalled();
    expect(disposeSession).toHaveBeenCalledOnce();
  });

  it("tells the approval card its server approval id and whether it can persist", async () => {
    async function* approvalEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "approval-request",
        approvalId: "agent-tool-approval-1",
        askId: "agent-tool-approval-1",
        toolCallId: "tool-1",
        toolName: "publish",
        message: "Publish?",
        allowPersistentApproval: false,
      };
    }
    const transport = createAgentKitProtocolAdapter(
      createRuntime(approvalEvents, {
        capabilities: {
          messages: { streaming: true },
          tools: { events: true, approvals: true },
        },
      }),
    );
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Publish")],
    });
    const events = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    expect(events).toContainEqual(
      expect.objectContaining({
        type: "approval.requested",
        request: expect.objectContaining({
          metadata: expect.objectContaining({
            approvalAskId: "agent-tool-approval-1",
            allowPersistentApproval: false,
          }),
        }),
      }),
    );
  });

  it.each([true, undefined])(
    "tells the card whether the action wrote the question (%s)",
    async (actionQuestion) => {
      async function* approvalEvents(): AsyncIterable<AgentChatRuntimeEvent> {
        yield {
          type: "approval-request",
          approvalId: "approval-1",
          toolCallId: "tool-1",
          toolName: "publish",
          message: "Publish?",
          ...(actionQuestion ? { actionQuestion } : {}),
        };
      }
      const transport = createAgentKitProtocolAdapter(
        createRuntime(approvalEvents, {
          capabilities: {
            messages: { streaming: true },
            tools: { events: true, approvals: true },
          },
        }),
      );
      const { runId } = await transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Publish")],
      });
      const events = await drain(
        transport.subscribeToRun({ threadId: "thread-1", runId }),
      );
      const requested = events.find(
        (event) => event.type === "approval.requested",
      );
      expect(requested?.request.metadata?.actionQuestion).toBe(actionQuestion);
    },
  );

  it("binds approval decisions to the exact pending request and fails closed", async () => {
    const continueTurn = vi.fn(
      async (input?: {
        approval?: { id: string; approved: boolean; message?: string };
      }) => ({
        id: "turn-2",
        sessionId: "thread-1",
        events: (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
          yield { type: "done", reason: "complete" };
        })(),
        metadata: input?.approval,
      }),
    );
    async function* approvalEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "approval-request",
        approvalId: "approval-current",
        toolCallId: "tool-1",
        toolName: "publish",
        message: "Publish?",
      };
      yield { type: "done", reason: "tool-use" };
    }
    const runtime = createRuntime(approvalEvents, {
      capabilities: {
        messages: { streaming: true },
        tools: { events: true, approvals: true },
      },
    });
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        sessionId: "thread-1",
        events: approvalEvents(),
      }),
      continueTurn,
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Publish")],
    });
    const iterator = transport
      .subscribeToRun({ threadId: "thread-1", runId })
      [Symbol.asyncIterator]();
    while (true) {
      const next = await iterator.next();
      if (next.value?.type === "approval.requested") break;
    }

    await expect(
      transport.resumeRun?.({
        threadId: "thread-1",
        runId,
        resume: [
          resumeEntryFromApproval({
            approvalId: "approval-stale",
            response: approvalResponse("approve"),
          }),
        ],
      }),
    ).rejects.toThrow(
      "Approval response approval-stale does not match pending approval approval-current",
    );
    await expect(
      transport.resumeRun?.({
        threadId: "thread-1",
        runId,
        resume: [
          {
            interruptId: "approval-current",
            status: "resolved",
            payload: {} as AgentApprovalResponse,
          },
        ],
      }),
    ).rejects.toThrow("must include decision");
    await expect(
      transport.resumeRun?.({
        threadId: "thread-1",
        runId,
        resume: [
          {
            interruptId: "approval-current",
            status: "resolved",
            payload: { decision: "approve", optionIds: [1] },
          },
        ],
      }),
    ).rejects.toThrow("optionIds[0]");
    await expect(
      transport.resumeRun?.({
        threadId: "thread-1",
        runId,
        resume: [
          {
            interruptId: "approval-current",
            status: "resolved",
            payload: { decision: "approve", optionId: 1 },
          },
        ],
      }),
    ).rejects.toThrow("optionId");
    expect(continueTurn).not.toHaveBeenCalled();

    const resumed = await transport.resumeRun?.({
      threadId: "thread-1",
      runId,
      resume: [
        resumeEntryFromApproval({
          approvalId: "approval-current",
          optionId: "approve",
          response: {
            ...approvalResponse("deny", { message: "Not yet" }),
            optionIds: ["approve"],
            other: "Use the staging channel",
          },
        }),
      ],
    });
    expect(await iterator.next()).toMatchObject({ done: true });
    await drain(
      transport.subscribeToRun({
        threadId: "thread-1",
        runId: resumed!.runId,
      }),
    );

    expect(continueTurn).toHaveBeenCalledWith({
      turnId: "turn-1",
      approval: {
        id: "approval-current",
        approved: false,
        message: '{"message":"Not yet","other":"Use the staging channel"}',
      },
      abortSignal: expect.any(AbortSignal),
    });
    await expect(
      transport.resumeRun?.({
        threadId: "thread-1",
        runId,
        resume: [
          resumeEntryFromApproval({
            approvalId: "approval-current",
            response: approvalResponse("approve"),
          }),
        ],
      }),
    ).rejects.toThrow("already terminal");
  });

  it.each(["cancel", "dispose", "failed cancel"] as const)(
    "settles an approval continuation racing %s",
    async (ending) => {
      const continuationStarted = Promise.withResolvers<void>();
      const continuationResult = Promise.withResolvers<AgentChatRuntimeTurn>();
      const cancelResult = Promise.withResolvers<{ status: "cancelled" }>();
      const closeEvents = vi.fn();
      async function* approvalEvents(): AsyncIterable<AgentChatRuntimeEvent> {
        yield {
          type: "approval-request",
          approvalId: "approval-1",
          message: "Publish?",
        };
      }
      const runtime = createRuntime(approvalEvents, {
        capabilities: {
          messages: { streaming: true },
          tools: { events: true, approvals: true },
        },
      });
      runtime.createSession = async () => ({
        id: "thread-1",
        runtimeId: runtime.id,
        startTurn: async () => ({
          id: "turn-1",
          runId: "runtime-run-1",
          sessionId: "thread-1",
          events: approvalEvents(),
          cancel: () => cancelResult.promise,
        }),
        continueTurn: async () => {
          continuationStarted.resolve();
          return continuationResult.promise;
        },
      });
      const transport = createAgentKitProtocolAdapter(runtime);
      const { runId } = await transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Publish")],
      });
      await drain(transport.subscribeToRun({ threadId: "thread-1", runId }));
      if (!transport.resumeRun) throw new Error("Expected approval support");
      const continuation = transport.resumeRun({
        threadId: "thread-1",
        runId,
        resume: [
          resumeEntryFromApproval({
            approvalId: "approval-1",
            response: approvalResponse("approve"),
          }),
        ],
      });
      await continuationStarted.promise;
      const cancellation =
        ending === "dispose"
          ? undefined
          : transport.cancelRun({ threadId: "thread-1", runId });
      if (ending === "cancel") {
        cancelResult.resolve({ status: "cancelled" });
        await cancellation;
      } else if (ending === "dispose") {
        await transport.dispose();
      }
      continuationResult.resolve({
        id: "turn-2",
        runId: "runtime-run-2",
        sessionId: "thread-1",
        events: (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
          yield { type: "done", reason: "complete" };
        })(),
        closeEvents,
      });
      if (ending === "failed cancel") {
        let settled = false;
        void continuation.then(
          () => {
            settled = true;
          },
          () => {
            settled = true;
          },
        );
        await new Promise<void>((resolve) => setImmediate(resolve));
        expect(settled).toBe(false);
        const failure = expect(cancellation).rejects.toThrow("Cancel failed");
        cancelResult.reject(new Error("Cancel failed"));
        await failure;
        const resumed = await continuation;
        const events = await drain(
          transport.subscribeToRun({
            threadId: "thread-1",
            runId: resumed.runId,
          }),
        );
        expect(events.at(-1)?.type).toBe("run.completed");
        expect(closeEvents).not.toHaveBeenCalled();
        await transport.dispose();
        return;
      }
      await expect(continuation).rejects.toThrow("already terminal");
      expect(closeEvents).toHaveBeenCalledOnce();
      if (ending === "cancel") {
        await expect(
          transport.getRun?.({ threadId: "thread-1", runId }),
        ).resolves.toMatchObject({ status: "cancelled" });
        await transport.dispose();
      }
    },
  );

  it("retags open tool and activity records on approval continuation", async () => {
    async function* approvalEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "tool-start",
        toolCall: { id: "tool-1", name: "publish", input: {} },
      };
      yield {
        type: "approval-request",
        approvalId: "approval-1",
        toolCallId: "tool-1",
        toolName: "publish",
        message: "Publish?",
      };
      yield { type: "done", reason: "tool-use" };
    }
    async function* completedEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(approvalEvents, {
      capabilities: {
        messages: { streaming: true },
        tools: { events: true, approvals: true },
      },
    });
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        runId: "runtime-run-1",
        sessionId: "thread-1",
        events: approvalEvents(),
      }),
      continueTurn: async () => ({
        id: "turn-2",
        runId: "runtime-run-2",
        sessionId: "thread-1",
        events: completedEvents(),
      }),
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Publish")],
    });
    await drain(transport.subscribeToRun({ threadId: "thread-1", runId }));

    const resumed = await transport.resumeRun?.({
      threadId: "thread-1",
      runId,
      resume: [
        resumeEntryFromApproval({
          approvalId: "approval-1",
          response: approvalResponse("deny"),
        }),
      ],
    });
    const continuationEvents = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId: resumed!.runId }),
    );

    const completedTool = continuationEvents.find(
      (event) => event.type === "tool.updated",
    );
    expect(completedTool).toMatchObject({
      runId: resumed!.runId,
      toolCall: { id: "tool-1", runId: resumed!.runId, status: "completed" },
    });
    const completedActivity = continuationEvents.find(
      (event) => event.type === "activity.completed",
    );
    expect(completedActivity).toMatchObject({
      runId: resumed!.runId,
      activity: { id: "tool-1", runId: resumed!.runId, status: "completed" },
    });
    continuationEvents.forEach((event) =>
      expect(() => parseAgentEvent(event)).not.toThrow(),
    );
    await transport.dispose();
  });

  it("reports an incomplete Core stream instead of claiming completion", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "status", message: "Working" };
    }

    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Inspect it")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    expect(result.at(-1)).toMatchObject({
      type: "run.failed",
      error: { code: "stream_ended" },
    });
    expect(result.some((event) => event.type === "run.completed")).toBe(false);
  });

  it("reads the durable pending connection request for a restored run", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        runId: "run-1",
        status: "running",
        startMessageId: "user-start",
        pendingConnectionRequestId: "request-1",
      }),
    ) as typeof fetch;
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetchMock,
    });

    await expect(
      runtime.readRunState?.({
        sessionId: "thread-1",
        runId: "run-1",
        includePendingConnectionRequest: true,
      }),
    ).resolves.toMatchObject({
      status: "running",
      runId: "run-1",
      startMessageId: "user-start",
      pendingConnectionRequestId: "request-1",
    });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "includePendingConnectionRequest=true",
    );
  });

  it("does not treat an unreadable pending request as absent", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ runId: "run-1", status: "running" }),
    ) as typeof fetch;
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetchMock,
    });

    await expect(
      runtime.readRunState?.({
        sessionId: "thread-1",
        runId: "run-1",
        includePendingConnectionRequest: true,
      }),
    ).rejects.toMatchObject({ code: "run_state_unreadable" });
  });

  it("follows native server-driven continuation runs", async () => {
    const sseResponse = (events: unknown[], runId: string) =>
      new Response(
        events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""),
        {
          headers: {
            "Content-Type": "text/event-stream",
            "X-Run-Id": runId,
          },
        },
      );
    const continuationRunIds = ["run-2", "run-3"];
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input), "http://localhost");
        const method = String(init?.method ?? "GET").toUpperCase();
        if (method === "POST") {
          return sseResponse(
            [
              { type: "text", text: "part one ", seq: 0 },
              { type: "auto_continue", reason: "run_timeout", seq: 1 },
            ],
            "run-1",
          );
        }
        if (url.pathname.endsWith("/runs/latest")) {
          return Response.json({
            runId: continuationRunIds.shift(),
            status: "running",
          });
        }
        const runId = url.pathname.split("/").at(-2);
        if (runId === "run-1") return sseResponse([], runId);
        if (runId === "run-2") {
          return sseResponse(
            [
              { type: "text", text: "part two ", seq: 0 },
              { type: "auto_continue", reason: "run_timeout", seq: 1 },
            ],
            runId,
          );
        }
        if (runId === "run-3") {
          return sseResponse(
            [
              { type: "text", text: "part three", seq: 0 },
              { type: "done", seq: 1 },
            ],
            runId,
          );
        }
        throw new Error(`Unexpected runtime request: ${url}`);
      },
    ) as typeof fetch;
    const runtime = createAgentNativeChatRuntime({
      apiUrl: "/_agent-native/agent-chat",
      fetch: fetchMock,
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Continue the long answer")],
    });

    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    expect(result.find((event) => event.type === "run.failed")).toBeUndefined();
    expect(result.at(-1)?.type).toBe("run.completed");
    expect(
      result.find((event) => event.type === "message.completed"),
    ).toMatchObject({
      type: "message.completed",
      message: {
        parts: [{ type: "text", text: "part one part two part three" }],
      },
    });
    const eventRequests = fetchMock.mock.calls
      .map(([input]) => new URL(String(input), "http://localhost"))
      .filter(
        (url) =>
          url.pathname.includes("/runs/") && url.pathname.endsWith("/events"),
      );
    expect(
      eventRequests.map((url) => [url.pathname, url.searchParams.get("after")]),
    ).toEqual([
      ["/_agent-native/agent-chat/runs/run-2/events", "0"],
      ["/_agent-native/agent-chat/runs/run-3/events", "0"],
    ]);
    await transport.dispose();
  });

  it("keeps optimized durable URLs beside inline pixels and original references", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const startTurn = vi.fn(async (_input: AgentChatRuntimeTurnInput) => ({
      id: "turn-resized-image",
      runId: "run-resized-image",
      sessionId: "thread-1",
      events: events(),
    }));
    const runtime = createRuntime(events, {
      async createSession() {
        return {
          id: "thread-1",
          runtimeId: "runtime-test",
          startTurn,
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const originalUrl = "https://files.example.test/reference-original.png";
    const resizedUrl = "https://files.example.test/reference-resized.jpg";

    await transport.startRun({
      threadId: "thread-1",
      messages: [
        {
          ...userMessage("Use this reference"),
          parts: [
            { type: "text", text: "Use this reference" },
            {
              type: "file",
              name: "reference-original.png",
              mediaType: "image/png",
              url: originalUrl,
            },
          ],
        },
      ],
      requestAttachments: [
        {
          type: "image",
          name: "reference-original.png",
          contentType: "image/jpeg",
          data: "data:image/jpeg;base64,UkVTSVpFRA==",
          url: resizedUrl,
          referenceUrl: originalUrl,
        },
      ],
    });

    expect(startTurn).toHaveBeenCalledOnce();
    expect(startTurn.mock.calls[0]?.[0].attachments).toEqual([
      {
        type: "file",
        name: "reference-original.png",
        contentType: "image/png",
        mediaType: "image/png",
        url: originalUrl,
        referenceOnly: true,
      },
      {
        type: "image",
        name: "reference-original.png",
        contentType: "image/jpeg",
        data: "data:image/jpeg;base64,UkVTSVpFRA==",
        url: resizedUrl,
        referenceUrl: originalUrl,
      },
    ]);
    await transport.dispose();
  });

  it.each([
    ["matching URL", (url: string) => ({ url, referenceUrl: url })],
    ["reference URL only", (url: string) => ({ referenceUrl: url })],
  ])(
    "keeps an unchanged image's original file identity (%s)",
    async (_label, urls) => {
      async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
        yield { type: "done", reason: "complete" };
      }
      const startTurn = vi.fn(async (_input: AgentChatRuntimeTurnInput) => ({
        id: "turn-same-image-url",
        runId: "run-same-image-url",
        sessionId: "thread-1",
        events: events(),
      }));
      const runtime = createRuntime(events, {
        async createSession() {
          return {
            id: "thread-1",
            runtimeId: "runtime-test",
            startTurn,
          };
        },
      });
      const transport = createAgentKitProtocolAdapter(runtime);
      const originalUrl = "https://files.example.test/reference-original.png";

      await transport.startRun({
        threadId: "thread-1",
        messages: [
          {
            ...userMessage("Use this reference"),
            parts: [
              { type: "text", text: "Use this reference" },
              {
                type: "file",
                name: "reference-original.png",
                mediaType: "image/png",
                url: originalUrl,
              },
            ],
          },
        ],
        requestAttachments: [
          {
            type: "image",
            name: "reference-original.png",
            contentType: "image/png",
            data: "data:image/png;base64,UkVQTEFDRUQ=",
            ...urls(originalUrl),
          },
        ],
      });

      // The original stays as a reference so the file fingerprint the client
      // submitted still matches; the image carries only the url the client sent.
      expect(startTurn.mock.calls[0]?.[0].attachments).toEqual([
        {
          type: "file",
          name: "reference-original.png",
          contentType: "image/png",
          mediaType: "image/png",
          url: originalUrl,
          referenceOnly: true,
        },
        {
          type: "image",
          name: "reference-original.png",
          contentType: "image/png",
          data: "data:image/png;base64,UkVQTEFDRUQ=",
          ...(urls(originalUrl).url ? { url: originalUrl } : {}),
          referenceUrl: originalUrl,
        },
      ]);
      // The server rejects a turn whose mapped attachments do not satisfy the
      // fingerprints the client submitted for the same inputs.
      const submittedFile = {
        type: "file" as const,
        name: "reference-original.png",
        mediaType: "image/png",
        url: originalUrl,
      };
      const submittedImage = {
        type: "image" as const,
        name: "reference-original.png",
        contentType: "image/png",
        data: "data:image/png;base64,UkVQTEFDRUQ=",
        ...urls(originalUrl),
      };
      expect(
        submissionAttachmentsMatch(
          {
            attachments: [
              {
                type: "file",
                name: submittedFile.name,
                mediaType: submittedFile.mediaType,
                fingerprint: fingerprintAgentSubmissionAttachment(
                  submittedFile,
                  "file",
                ),
              },
            ],
            requestAttachments: [
              {
                type: "image",
                name: submittedImage.name,
                contentType: submittedImage.contentType,
                fingerprint: fingerprintAgentSubmissionAttachment(
                  submittedImage,
                  "image",
                ),
              },
            ],
          },
          startTurn.mock.calls[0]?.[0].attachments ?? [],
        ),
      ).toBe(true);
      await transport.dispose();
    },
  );

  it("preserves turn context through client time-limit continuation", async () => {
    const sseResponse = (events: unknown[], runId: string) =>
      new Response(
        events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""),
        {
          headers: {
            "Content-Type": "text/event-stream",
            "X-Run-Id": runId,
          },
        },
      );
    let turnId: string | undefined;
    let continuationRequest: Record<string, unknown> | undefined;
    const originalPrompt = "Create a 1080x1350 Instagram post";
    const referenceUrl = "https://files.example.test/instagram-reference.png";
    const visionUrl =
      "https://files.example.test/instagram-reference-resized.jpg";
    const olderMessages: AgentMessage[] = [
      { ...userMessage("Earlier project context"), id: "user-earlier" },
      {
        id: "user-current",
        role: "user",
        parts: [
          { type: "text", text: originalPrompt },
          {
            type: "file",
            name: "instagram-reference.png",
            mediaType: "image/png",
            url: referenceUrl,
          },
        ],
      },
      {
        id: "assistant-long-run",
        role: "assistant",
        parts: [
          ...Array.from({ length: 130 }, (_, index) => ({
            type: "text" as const,
            text: `Recent working note ${index}`,
          })),
          {
            type: "data",
            mediaType: AGENT_TOOL_CALL_HISTORY_MEDIA_TYPE,
            data: { id: "call-design", name: "edit-design", input: {} },
          },
        ],
      },
    ];
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input), "http://localhost");
        const method = String(init?.method ?? "GET").toUpperCase();
        if (method === "POST") {
          const request = JSON.parse(String(init?.body)) as Record<
            string,
            unknown
          >;
          if (request.autoContinueOfRunId === "run-1") {
            continuationRequest = request;
            return sseResponse(
              [
                { type: "text", text: "part two", seq: 0 },
                { type: "done", seq: 1 },
              ],
              "run-2",
            );
          }
          turnId = String(request.turnId);
          return sseResponse(
            [
              { type: "text", text: "part one ", seq: 0 },
              { type: "auto_continue", reason: "run_timeout", seq: 1 },
            ],
            "run-1",
          );
        }
        if (url.pathname.endsWith("/runs/latest")) {
          return Response.json({
            runId: "run-1",
            status: "truncated",
            terminalReason: "run_timeout",
            turnId,
            dispatchMode: "foreground",
          });
        }
        if (url.pathname.endsWith("/runs/run-1/events")) {
          return sseResponse([], "run-1");
        }
        throw new Error(`Unexpected runtime request: ${url}`);
      },
    ) as typeof fetch;
    const transport = createAgentKitProtocolAdapter(
      createAgentNativeChatRuntime({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetchMock,
      }),
    );
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: olderMessages,
      requestAttachments: [
        {
          type: "image",
          name: "instagram-reference.png",
          contentType: "image/jpeg",
          url: visionUrl,
          referenceUrl,
        },
      ],
      options: {
        model: "continuation-context-model",
        reasoningEffort: "high",
        metadata: { turnContextMarker: "preserved" },
      },
    });

    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    expect(result.at(-1)?.type).toBe("run.completed");
    expect(continuationRequest).toMatchObject({
      model: "continuation-context-model",
      effort: "high",
      autoContinueOfRunId: "run-1",
      history: expect.arrayContaining([
        { role: "user", content: "Earlier project context" },
        { role: "user", content: originalPrompt },
      ]),
      attachments: [
        {
          type: "file",
          name: "instagram-reference.png",
          contentType: "image/png",
          url: referenceUrl,
          referenceOnly: true,
        },
        {
          type: "image",
          name: "instagram-reference.png",
          contentType: "image/jpeg",
          url: visionUrl,
        },
      ],
      structuredHistory: expect.arrayContaining([
        {
          role: "user",
          content: [{ type: "text", text: originalPrompt }],
        },
      ]),
      metadata: { turnContextMarker: "preserved" },
    });
    expect(
      (
        continuationRequest?.attachments as Array<{ type?: string }> | undefined
      )?.filter((attachment) => attachment.type === "image"),
    ).toHaveLength(1);
    expect(JSON.stringify(continuationRequest?.history ?? [])).not.toContain(
      referenceUrl,
    );
    expect(
      JSON.stringify(continuationRequest?.structuredHistory ?? []),
    ).not.toContain(referenceUrl);
    await transport.dispose();
  });

  it("waits for a server continuation before failing an ended chunk", async () => {
    vi.useFakeTimers();
    try {
      const sseResponse = (events: unknown[], runId: string) =>
        new Response(
          events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""),
          {
            headers: {
              "Content-Type": "text/event-stream",
              "X-Run-Id": runId,
            },
          },
        );
      let latestReads = 0;
      const fetchMock = vi.fn(
        async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = new URL(String(input), "http://localhost");
          const method = String(init?.method ?? "GET").toUpperCase();
          if (method === "POST") {
            return sseResponse(
              [
                { type: "text", text: "part one ", seq: 0 },
                { type: "auto_continue", reason: "run_timeout", seq: 1 },
              ],
              "run-1",
            );
          }
          if (url.pathname.endsWith("/runs/latest")) {
            latestReads += 1;
            return Response.json(
              latestReads < 5
                ? {
                    runId: "run-1",
                    status: "truncated",
                    terminalReason: "run_timeout",
                  }
                : { runId: "run-2", status: "running" },
            );
          }
          const runId = url.pathname.split("/").at(-2);
          if (runId === "run-1") return sseResponse([], runId);
          if (runId === "run-2") {
            return sseResponse(
              [
                { type: "text", text: "part two", seq: 0 },
                { type: "done", seq: 1 },
              ],
              runId,
            );
          }
          throw new Error(`Unexpected runtime request: ${url}`);
        },
      ) as typeof fetch;
      const transport = createAgentKitProtocolAdapter(
        createAgentNativeChatRuntime({
          apiUrl: "/_agent-native/agent-chat",
          fetch: fetchMock,
        }),
      );
      const { runId } = await transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Continue the long answer")],
      });
      const resultPromise = drain(
        transport.subscribeToRun({ threadId: "thread-1", runId }),
      );

      await vi.advanceTimersByTimeAsync(10_000);
      const result = await resultPromise;

      expect(latestReads).toBe(5);
      expect(
        result.find((event) => event.type === "run.failed"),
      ).toBeUndefined();
      expect(result.at(-1)?.type).toBe("run.completed");
      expect(
        result.find((event) => event.type === "message.completed"),
      ).toMatchObject({
        type: "message.completed",
        message: {
          parts: [{ type: "text", text: "part one part two" }],
        },
      });
      await transport.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps resuming an active durable background run after stream EOFs", async () => {
    vi.useFakeTimers();
    try {
      const sseResponse = (events: unknown[], runId: string) =>
        new Response(
          events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""),
          {
            headers: {
              "Content-Type": "text/event-stream",
              "X-Run-Id": runId,
            },
          },
        );
      const startedAt = Date.now();
      let latestReads = 0;
      const fetchMock = vi.fn(
        async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = new URL(String(input), "http://localhost");
          const method = String(init?.method ?? "GET").toUpperCase();
          if (method === "POST") {
            return sseResponse(
              [{ type: "text", text: "part one", seq: 0 }],
              "run-1",
            );
          }
          if (url.pathname.endsWith("/runs/latest")) {
            latestReads += 1;
            return Response.json({
              runId: "run-1",
              startedAt,
              status: latestReads < 5 ? "running" : "completed",
              dispatchMode: "background-processing",
            });
          }
          const runId = url.pathname.split("/").at(-2);
          return sseResponse(
            latestReads < 5 ? [] : [{ type: "done", seq: 1 }],
            runId!,
          );
        },
      ) as typeof fetch;
      const transport = createAgentKitProtocolAdapter(
        createAgentNativeChatRuntime({
          apiUrl: "/_agent-native/agent-chat",
          fetch: fetchMock,
        }),
      );
      const { runId } = await transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Resume after an interrupted stream")],
      });
      const resultPromise = drain(
        transport.subscribeToRun({ threadId: "thread-1", runId }),
      );

      await vi.advanceTimersByTimeAsync(10_000);
      const result = await resultPromise;

      expect(latestReads).toBe(5);
      expect(
        result.find((event) => event.type === "run.failed"),
      ).toBeUndefined();
      expect(result.at(-1)?.type).toBe("run.completed");
      await transport.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps restored background runs attached after stream EOFs", async () => {
    vi.useFakeTimers();
    try {
      const sseResponse = (events: unknown[], runId: string) =>
        new Response(
          events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""),
          {
            headers: {
              "Content-Type": "text/event-stream",
              "X-Run-Id": runId,
            },
          },
        );
      const startedAt = Date.now();
      let latestReads = 0;
      const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(String(input), "http://localhost");
        if (url.pathname.endsWith("/runs/latest")) {
          latestReads += 1;
          return Response.json({
            runId: latestReads === 1 ? "run-2" : "run-3",
            turnId: "turn-1",
            startedAt,
            status: latestReads < 5 ? "running" : "completed",
            dispatchMode: "background-processing",
          });
        }
        const runId = url.pathname.split("/").at(-2);
        if (!runId) throw new Error(`Unexpected runtime request: ${url}`);
        return sseResponse(
          latestReads < 5 ? [] : [{ type: "done", seq: 1 }],
          runId,
        );
      }) as typeof fetch;
      const transport = createAgentKitProtocolAdapter(
        createAgentNativeChatRuntime({
          apiUrl: "/_agent-native/agent-chat",
          fetch: fetchMock,
        }),
      );
      const resultPromise = drain(
        transport.subscribeToRun({ threadId: "thread-1", runId: "run-1" }),
      );

      await vi.advanceTimersByTimeAsync(10_000);
      const result = await resultPromise;

      expect(latestReads).toBe(5);
      expect(
        fetchMock.mock.calls
          .map(([input]) => new URL(String(input), "http://localhost"))
          .filter((url) => url.pathname.endsWith("/runs/latest"))
          .map((url) => [
            url.searchParams.get("runId"),
            url.searchParams.get("turnId"),
          ]),
      ).toEqual([
        // The run id names the turn on the server, which matters when the
        // client's turn id is not the server's (an approval continuation).
        ["run-1", null],
        ["run-2", "turn-1"],
        ["run-3", "turn-1"],
        ["run-3", "turn-1"],
        ["run-3", "turn-1"],
      ]);
      expect(
        fetchMock.mock.calls
          .map(([input]) => new URL(String(input), "http://localhost"))
          .filter((url) => url.pathname.endsWith("/events"))
          .map((url) => url.pathname.split("/").at(-2)),
      ).toEqual(["run-2", "run-3", "run-3", "run-3", "run-3"]);
      expect(
        result.find((event) => event.type === "run.failed"),
      ).toBeUndefined();
      expect(result.at(-1)?.type).toBe("run.completed");
      await transport.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  /**
   * A restored background run the server keeps calling running while its
   * events endpoint refuses every reconnect. Resolves with the events seen,
   * the `/runs/latest` reads made, and when (fake clock) the run ended.
   */
  function followRefusingBackgroundRun(startedAt: number | undefined) {
    let latestReads = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), "http://localhost");
      if (url.pathname.endsWith("/runs/latest")) {
        latestReads += 1;
        return Response.json({
          runId: "run-1",
          turnId: "turn-1",
          ...(startedAt === undefined ? {} : { startedAt }),
          status: "running",
          dispatchMode: "background-processing",
        });
      }
      return Response.json({ error: "Service unavailable" }, { status: 503 });
    }) as typeof fetch;
    const transport = createAgentKitProtocolAdapter(
      createAgentNativeChatRuntime({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetchMock,
      }),
    );
    let endedAtMs: number | undefined;
    const result = drain(
      transport.subscribeToRun({ threadId: "thread-1", runId: "run-1" }),
    ).finally(() => {
      endedAtMs = Date.now();
    });
    return {
      result,
      latestReads: () => latestReads,
      endedAtMs: () => endedAtMs,
      advanceUntilEnded: async (limitMs: number) => {
        for (let elapsed = 0; endedAtMs === undefined && elapsed < limitMs; ) {
          await vi.advanceTimersByTimeAsync(1_000);
          elapsed += 1_000;
        }
      },
      dispose: () => transport.dispose(),
    };
  }

  const unverifiedEventsFailure = {
    type: "run.failed",
    error: {
      code: "run_events_unreachable",
      message: RUN_UNVERIFIED_MESSAGE,
      retryable: true,
    },
  };

  it("keeps restored background retries inside the original run deadline", async () => {
    vi.useFakeTimers();
    try {
      // Past startedAt + wall − headroom: no extension, the usual budget ends it.
      const followed = followRefusingBackgroundRun(Date.now() - 14 * 60_000);
      await followed.advanceUntilEnded(5 * 60_000);
      const result = await followed.result;

      expect(followed.latestReads()).toBe(MAX_SUBSCRIBE_FAILURES + 1);
      expect(
        result.filter((event) => event.type === "run.failed"),
      ).toMatchObject([unverifiedEventsFailure]);
      await followed.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it("caps restored background retries when the start time is unavailable", async () => {
    vi.useFakeTimers();
    try {
      const followed = followRefusingBackgroundRun(undefined);
      await followed.advanceUntilEnded(5 * 60_000);
      const result = await followed.result;

      expect(followed.latestReads()).toBe(MAX_SUBSCRIBE_FAILURES + 1);
      expect(
        result.filter((event) => event.type === "run.failed"),
      ).toMatchObject([unverifiedEventsFailure]);
      await followed.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps a running background run attached past the reconnect budget until its wall deadline", async () => {
    vi.useFakeTimers();
    try {
      const startedAt = Date.now();
      const followed = followRefusingBackgroundRun(startedAt);

      await vi.advanceTimersByTimeAsync(5 * 60_000);
      expect(followed.endedAtMs()).toBeUndefined();
      expect(followed.latestReads()).toBeGreaterThan(
        MAX_SUBSCRIBE_FAILURES + 1,
      );

      await followed.advanceUntilEnded(10 * 60_000);
      const result = await followed.result;
      expect(followed.endedAtMs()).toBeGreaterThanOrEqual(
        startedAt +
          BACKGROUND_FUNCTION_WALL_MS -
          BACKGROUND_FUNCTION_WALL_HEADROOM_MS,
      );
      expect(
        result.filter((event) => event.type === "run.failed"),
      ).toMatchObject([unverifiedEventsFailure]);
      await followed.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it("deduplicates compatibility activity mirrors and closes activity on completion", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      for (const label of ["Starting agent", "Contacting model"]) {
        yield {
          type: "status",
          message: label,
          metadata: { compatibilityMirror: "activity" },
        };
        yield {
          type: "activity",
          operation: "update",
          activity: {
            id: `activity:${label}`,
            kind: "status",
            label,
            status: "running",
            scope: "thread",
          },
        };
      }
      yield { type: "done", reason: "complete" };
    }

    const transport = createAgentKitProtocolAdapter(createRuntime(events), {
      now: () => "2026-08-31T00:00:00.000Z",
    });
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Explain the app")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );
    const activityEvents = result.filter(
      (event) =>
        event.type === "activity.started" ||
        event.type === "activity.updated" ||
        event.type === "activity.completed",
    );

    expect(
      activityEvents.map((event) => ({
        type: event.type,
        id: event.activity.id,
        label: event.activity.label,
        status: event.activity.status,
      })),
    ).toEqual([
      {
        type: "activity.updated",
        id: "activity:Starting agent",
        label: "Starting agent",
        status: "running",
      },
      {
        type: "activity.updated",
        id: "activity:Contacting model",
        label: "Contacting model",
        status: "running",
      },
      {
        type: "activity.completed",
        id: "activity:Starting agent",
        label: "Starting agent",
        status: "completed",
      },
      {
        type: "activity.completed",
        id: "activity:Contacting model",
        label: "Contacting model",
        status: "completed",
      },
    ]);
    expect(result.at(-1)?.type).toBe("run.completed");
  });

  it("stops reading but never cancels an in-flight server run when the adapter is disposed", async () => {
    // Regression: unmounting a chat view disposed the adapter, which aborted
    // in-flight background runs (`aborted:adapter-dispose`, e.g. Clips
    // `clips-ai-request:*` runs). Disposal is not a user Stop.
    const cancelled = vi.fn(async () => ({ status: "cancelled" as const }));
    const runtimeCancel = vi.fn(async () => ({ status: "cancelled" as const }));
    let turnSignal: AbortSignal | undefined;
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      await new Promise(() => undefined);
    }
    const runtime = createRuntime(events);
    runtime.cancel = runtimeCancel;
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async (input: AgentChatRuntimeTurnInput) => {
        turnSignal = input.abortSignal;
        return {
          id: "turn-1",
          runId: "runtime-run-1",
          sessionId: "thread-1",
          events: events(),
          cancel: cancelled,
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime);

    await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Inspect it")],
    });
    expect(turnSignal?.aborted).toBe(false);
    await transport.dispose();

    expect(cancelled).not.toHaveBeenCalled();
    expect(runtimeCancel).not.toHaveBeenCalled();
    expect(turnSignal?.aborted).toBe(true);
  });

  it("carries Agent-Native context, identity, access, audit, trace, and delegation metadata", async () => {
    let receivedInput: { metadata?: Record<string, unknown> } | undefined;
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "status",
        message: "Inspecting the focused record",
        metadata: {
          "x-agent-native": {
            trace: { spanId: "span-tool-1" },
          },
        },
      };
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events);
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async (input) => {
        receivedInput = input;
        return {
          id: "turn-1",
          runId: "runtime-run-1",
          sessionId: "thread-1",
          metadata: {
            "x-agent-native": {
              observability: { browserSessionId: "browser-session-1" },
            },
          },
          events: events(),
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime, {
      metadata: {
        "x-agent-native": {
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
          access: { decisionId: "access-1", role: "editor" },
          audit: { eventId: "audit-1" },
          trace: { traceId: "trace-1" },
          delegation: {
            protocol: "a2a",
            taskId: "task-1",
            parentRunId: "parent-run-1",
          },
        },
      },
    });

    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Inspect it")],
      metadata: {
        "x-agent-native": {
          context: {
            route: { id: "/issues/42", kind: "route", label: "Issue 42" },
            screen: { id: "issue-detail", kind: "screen", label: "Issue" },
            focusedObjects: [{ id: "42", kind: "issue", label: "Issue 42" }],
          },
          smartObjects: [{ id: "42", kind: "issue", label: "Issue 42" }],
          identity: {
            actor: { id: "spoofed-user", kind: "user", label: "Spoofed" },
          },
          access: { decisionId: "spoofed-access", role: "owner" },
          audit: { eventId: "spoofed-audit" },
        },
      },
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    expect(receivedInput?.metadata).toMatchObject({
      "x-agent-native": {
        context: {
          route: { id: "/issues/42" },
          screen: { id: "issue-detail" },
          focusedObjects: [{ id: "42" }],
        },
        identity: {
          actor: { id: "user-1" },
          workspace: { id: "workspace-1" },
          organization: { id: "org-1" },
        },
        access: { decisionId: "access-1" },
        audit: { eventId: "audit-1" },
        trace: { traceId: "trace-1" },
        delegation: { taskId: "task-1", parentRunId: "parent-run-1" },
      },
    });
    expect(result[0]?.metadata).toMatchObject({
      "x-agent-native": {
        observability: {
          browserSessionId: "browser-session-1",
          protocolRunId: "runtime-run-1",
          runtimeRunId: "runtime-run-1",
          runtimeId: "runtime-test",
          sessionId: "thread-1",
          turnId: "turn-1",
        },
      },
    });
    expect(
      result.find((event) => event.type === "activity.updated")?.metadata,
    ).toMatchObject({
      "x-agent-native": {
        identity: { actor: { id: "user-1" } },
        trace: { traceId: "trace-1", spanId: "span-tool-1" },
      },
    });
    await expect(
      transport.getRun?.({ threadId: "thread-1", runId }),
    ).resolves.toMatchObject({
      metadata: {
        "x-agent-native": {
          access: { decisionId: "access-1" },
          audit: { eventId: "audit-1" },
          delegation: { taskId: "task-1" },
        },
      },
    });
  });

  it("maps explicitly structured action and smart-object metadata", async () => {
    const actionMetadata = {
      "x-agent-native": {
        action: {
          name: "publish-release",
          invocationId: "invocation-1",
          description: "Publish the selected release",
          inputSchema: {
            type: "object",
            properties: { releaseId: { type: "string" } },
          },
          outputSchema: { type: "object" },
          resultLinks: [
            {
              id: "release-1",
              kind: "release",
              label: "Release 1",
              uri: "/releases/release-1",
            },
          ],
        },
        activity: {
          kind: "write",
          label: "Publish release",
          scope: "workspace",
          object: {
            id: "release-1",
            kind: "release",
            label: "Release 1",
            uri: "/releases/release-1",
          },
        },
        smartObjects: [
          {
            id: "release-1",
            kind: "release",
            label: "Release 1",
          },
        ],
      },
    };
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "tool-start",
        toolCall: {
          id: "tool-1",
          name: "opaque_runtime_tool",
          input: { releaseId: "release-1" },
          metadata: actionMetadata,
        },
      };
      yield {
        type: "tool-done",
        toolCallId: "tool-1",
        toolName: "opaque_runtime_tool",
        status: "completed",
        result: { published: true },
        metadata: {
          "x-agent-native": {
            action: {
              resultLinks: [
                {
                  id: "release-1",
                  kind: "release",
                  label: "Published release",
                  uri: "/published/release-1",
                },
              ],
            },
          },
        },
      };
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events));

    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Publish it")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    expect(
      result.find((event) => event.type === "action.started"),
    ).toMatchObject({
      invocation: {
        id: "invocation-1",
        action: "publish-release",
        payload: { releaseId: "release-1" },
        metadata: {
          "x-agent-native": {
            action: {
              inputSchema: { type: "object" },
              outputSchema: { type: "object" },
              resultLinks: [{ id: "release-1" }],
            },
          },
        },
      },
    });
    expect(
      result.find((event) => event.type === "action.completed"),
    ).toMatchObject({
      result: {
        invocationId: "invocation-1",
        status: "completed",
        data: { published: true },
        metadata: {
          "x-agent-native": {
            action: { resultLinks: [{ uri: "/published/release-1" }] },
          },
        },
      },
    });
    expect(
      result.find((event) => event.type === "activity.started"),
    ).toMatchObject({
      activity: {
        kind: "write",
        label: "Publish release",
        scope: "workspace",
        object: { id: "release-1", uri: "/releases/release-1" },
      },
    });
  });

  it("keeps failed action events valid when the runtime omits an error", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "tool-start",
        toolCall: {
          id: "tool-1",
          name: "opaque_runtime_tool",
          metadata: {
            "x-agent-native": {
              action: {
                name: "publish-release",
                invocationId: "invocation-1",
              },
            },
          },
        },
      };
      yield {
        type: "tool-done",
        toolCallId: "tool-1",
        toolName: "opaque_runtime_tool",
        status: "failed",
        resultText: "Provider rejected the release.",
      };
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events));
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Publish it")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );
    const failedAction = result.find((event) => event.type === "action.failed");

    expect(parseAgentEvent(failedAction)).toMatchObject({
      type: "action.failed",
      result: {
        invocationId: "invocation-1",
        status: "failed",
        error: {
          code: "tool_error",
          message: "Provider rejected the release.",
        },
      },
    });
  });

  it("releases a paused approval reader before continuing the turn", async () => {
    const continueTurn = vi.fn(async () => ({
      id: "turn-2",
      sessionId: "thread-1",
      events: (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
        yield { type: "done", reason: "complete" };
      })(),
    }));
    async function* approvalEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "approval-request",
        approvalId: "approval-1",
        toolCallId: "tool-1",
        toolName: "publish",
        message: "Publish?",
      };
      await new Promise<void>(() => {});
    }
    const runtime = createRuntime(approvalEvents, {
      capabilities: {
        messages: { streaming: true },
        tools: { events: true, approvals: true },
      },
    });
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        sessionId: "thread-1",
        events: approvalEvents(),
      }),
      continueTurn,
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Publish")],
    });
    const iterator = transport
      .subscribeToRun({ threadId: "thread-1", runId })
      [Symbol.asyncIterator]();
    while (true) {
      const next = await iterator.next();
      if (next.value?.type === "approval.requested") break;
    }

    const resumed = await transport.resumeRun!({
      threadId: "thread-1",
      runId,
      resume: [
        resumeEntryFromApproval({
          approvalId: "approval-1",
          response: approvalResponse("approve"),
        }),
      ],
    });
    expect(resumed.runId).not.toBe(runId);
    expect(await iterator.next()).toMatchObject({ done: true });
    const remaining = await drain(
      transport.subscribeToRun({
        threadId: "thread-1",
        runId: resumed.runId,
      }),
    );

    expect(continueTurn).toHaveBeenCalledOnce();
    expect(remaining.some((event) => event.type === "run.completed")).toBe(
      true,
    );
  });

  it("reuses the continued owner when a queued turn keeps its id", async () => {
    async function* approvalEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "approval-request",
        approvalId: "approval-1",
        toolCallId: "tool-1",
        toolName: "publish",
        message: "Publish?",
      };
      await new Promise<void>(() => {});
    }
    const startTurn = vi.fn(async () => ({
      id: "turn-queued",
      runId: "runtime-queued",
      sessionId: "thread-1",
      events: approvalEvents(),
    }));
    const continueTurn = vi.fn(async () => ({
      id: "turn-queued",
      runId: "runtime-continued",
      sessionId: "thread-1",
      events: (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
        yield { type: "done", reason: "complete" };
      })(),
    }));
    const runtime = createRuntime(async function* () {}, {
      capabilities: {
        messages: { streaming: true, history: true, attachments: true },
        tools: { events: true, approvals: true },
      },
    });
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: "runtime-test",
      startTurn,
      continueTurn,
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const queuePromotion = {
      messageId: "queued-message",
      claimId: "claim-1",
      turnId: "turn-queued",
    };

    try {
      const { runId } = await transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Publish this queued item")],
        queuePromotion,
      });
      const iterator = transport
        .subscribeToRun({ threadId: "thread-1", runId })
        [Symbol.asyncIterator]();
      while (true) {
        const next = await iterator.next();
        if (next.value?.type === "approval.requested") break;
      }

      const resumed = await transport.resumeRun!({
        threadId: "thread-1",
        runId,
        resume: [
          resumeEntryFromApproval({
            approvalId: "approval-1",
            response: approvalResponse("approve"),
          }),
        ],
      });
      const promoted = await transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Publish this queued item")],
        queuePromotion,
      });

      expect(promoted.runId).toBe(resumed.runId);
      expect(startTurn).toHaveBeenCalledOnce();
      expect(continueTurn).toHaveBeenCalledOnce();
      await iterator.return?.();
      const events = await drain(
        transport.subscribeToRun({
          threadId: "thread-1",
          runId: resumed.runId,
        }),
      );
      expect(events.some((event) => event.type === "run.completed")).toBe(true);
    } finally {
      await transport.dispose();
    }
  });

  describe("continuing a stopped run", () => {
    function stoppedRunRuntime(state: ServerRunState) {
      const continueTurn = vi.fn(async () => ({
        id: "turn-1",
        runId: "run-continued",
        sessionId: "thread-1",
        events: (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
          yield { type: "done", reason: "complete" };
        })(),
      }));
      const readRunState = vi.fn(async () => state);
      const runtime = createRuntime(async function* () {}, {
        readRunState,
        subscribe: async () => (async function* () {})(),
      });
      runtime.createSession = async () => ({
        id: "thread-1",
        runtimeId: runtime.id,
        startTurn: async () => {
          throw new Error("Continuing must not start a new turn.");
        },
        continueTurn,
      });
      return { runtime, continueTurn, readRunState };
    }

    it("continues the turn the server says the run ended, after a reload", async () => {
      const { runtime, continueTurn, readRunState } = stoppedRunRuntime({
        status: "errored",
        runId: "run-crashed",
        turnId: "turn-1",
        terminalReason: "stale_run",
      });
      const transport = createAgentKitProtocolAdapter(runtime);

      const { runId } = await transport.continueRun!({
        threadId: "thread-1",
        runId: "run-crashed",
      });
      const events = await drain(
        transport.subscribeToRun({ threadId: "thread-1", runId }),
      );

      expect(readRunState).toHaveBeenCalledWith(
        expect.objectContaining({
          sessionId: "thread-1",
          runId: "run-crashed",
        }),
      );
      expect(continueTurn).toHaveBeenCalledWith({
        turnId: "turn-1",
        prompt: AUTO_CONTINUE_PROMPT,
        metadata: { [CONTINUE_OF_RUN_METADATA_KEY]: "run-crashed" },
        abortSignal: expect.any(AbortSignal),
      });
      expect(runId).toBe("run-continued");
      expect(events.map((event) => event.type)).toContain("run.completed");
    });

    it("binds a successor lease loss to the server's original prompt", async () => {
      const { runtime, continueTurn } = stoppedRunRuntime({
        status: "aborted",
        runId: "run-original",
        turnId: "turn-1",
        startMessageId: "source",
        terminalReason: "aborted:execution_lease_lost",
      });
      continueTurn.mockImplementationOnce(async () => ({
        id: "turn-1",
        runId: "run-successor",
        sessionId: "thread-1",
        events: (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
          yield {
            type: "error",
            code: "aborted_execution_lease_lost",
            error: "Stopped.",
            recoverable: false,
          };
        })(),
      }));
      const transport = createAgentKitProtocolAdapter(runtime);
      try {
        if (!transport.continueRun) throw new Error("Missing continuation");
        const { runId } = await transport.continueRun({
          threadId: "thread-1",
          runId: "run-original",
        });
        const events = await drain(
          transport.subscribeToRun({ threadId: "thread-1", runId }),
        );
        expect(
          events.find((event) => event.type === "run.failed"),
        ).toMatchObject({
          runId: "run-successor",
          metadata: { "x-agent-native.startMessageId": "source" },
          error: { code: "aborted_execution_lease_lost", retryable: false },
        });
        expect(continueTurn).toHaveBeenCalledOnce();
      } finally {
        await transport.dispose();
      }
    });

    it("closes a continued turn when protocol run indexing rejects it", async () => {
      let releaseInitialStream!: () => void;
      const initialStreamGate = new Promise<void>((resolve) => {
        releaseInitialStream = resolve;
      });
      async function* initialEvents(): AsyncIterable<AgentChatRuntimeEvent> {
        await initialStreamGate;
      }
      const closeEvents = vi.fn();
      const cancel = vi.fn(async () => ({ status: "cancelled" as const }));
      const iteratorReturn = vi.fn(async () => ({
        done: true as const,
        value: undefined,
      }));
      const continuedEvents: AsyncIterable<AgentChatRuntimeEvent> = {
        [Symbol.asyncIterator]: () => ({
          next: vi.fn(async () => ({
            done: false as const,
            value: { type: "done", reason: "complete" as const },
          })),
          return: iteratorReturn,
        }),
      };
      const readRunState = vi.fn(async () => ({
        status: "errored" as const,
        runId: "duplicate-run-id",
        turnId: "turn-1",
        terminalReason: "stale_run" as const,
      }));
      const continueTurn = vi.fn(async () => ({
        id: "turn-continued",
        runId: "duplicate-run-id",
        sessionId: "thread-1",
        events: continuedEvents,
        closeEvents,
        cancel,
      }));
      const runtime = createRuntime(initialEvents, {
        readRunState,
        subscribe: async () => (async function* () {})(),
      });
      runtime.createSession = async () => ({
        id: "thread-1",
        runtimeId: runtime.id,
        startTurn: async () => ({
          id: "turn-1",
          runId: "duplicate-run-id",
          sessionId: "thread-1",
          events: initialEvents(),
        }),
        continueTurn,
      });
      const transport = createAgentKitProtocolAdapter(runtime);

      try {
        await transport.startRun({
          threadId: "thread-1",
          messages: [userMessage("Start the original turn")],
        });

        await expect(
          transport.continueRun!({
            threadId: "thread-1",
            runId: "duplicate-run-id",
          }),
        ).rejects.toThrow("Duplicate AgentKit run id: duplicate-run-id");
        expect(closeEvents).toHaveBeenCalledOnce();
        expect(iteratorReturn).toHaveBeenCalledOnce();
        expect(cancel).not.toHaveBeenCalled();
      } finally {
        releaseInitialStream();
        await transport.dispose();
      }
    });

    it("preserves the persisted message identity for a continued run", async () => {
      const startTurn = vi.fn(async () => ({
        id: "turn-replayed",
        runId: "run-continued",
        sessionId: "thread-1",
        events: (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
          yield { type: "done", reason: "complete" };
        })(),
      }));
      const continueTurn = vi.fn(async () => ({
        id: "turn-continued",
        runId: "run-continued",
        sessionId: "thread-1",
        events: (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
          yield { type: "done", reason: "complete" };
        })(),
      }));
      const runtime = createRuntime(async function* () {}, {
        readRunState: async () => ({
          status: "errored",
          runId: "run-crashed",
          turnId: "turn-1",
          startMessageId: "user-original",
          terminalReason: "stale_run",
        }),
        subscribe: async () => (async function* () {})(),
      });
      runtime.createSession = async () => ({
        id: "thread-1",
        runtimeId: runtime.id,
        startTurn,
        continueTurn,
      });
      const transport = createAgentKitProtocolAdapter(runtime);

      try {
        await transport.continueRun!({
          threadId: "thread-1",
          runId: "run-crashed",
        });
        const replay = await transport.startRun({
          threadId: "thread-1",
          messages: [
            userMessage("Retry the original submission", "user-original"),
          ],
        });

        expect(replay.runId).toBe("run-continued");
        expect(continueTurn).toHaveBeenCalledOnce();
        expect(startTurn).toHaveBeenCalledOnce();
      } finally {
        await transport.dispose();
      }
    });

    it("re-sends the turn's durable attachment references, never inline bytes", async () => {
      const { runtime, continueTurn } = stoppedRunRuntime({
        status: "errored",
        runId: "run-crashed",
        turnId: "turn-1",
        terminalReason: "stale_run",
      });
      const transport = createAgentKitProtocolAdapter(runtime);

      await transport.continueRun!({
        threadId: "thread-1",
        runId: "run-crashed",
        attachments: [
          {
            type: "file",
            name: "ad.png",
            mediaType: "image/png",
            url: "https://files.example.test/ad.png",
          },
          {
            type: "file",
            name: "inline.png",
            mediaType: "image/png",
            url: "data:image/png;base64,SGVsbG8=",
          },
        ],
      });

      expect(continueTurn).toHaveBeenCalledWith(
        expect.objectContaining({
          attachments: [
            {
              type: "image",
              name: "ad.png",
              mediaType: "image/png",
              contentType: "image/png",
              url: "https://files.example.test/ad.png",
            },
          ],
        }),
      );
      expect(JSON.stringify(continueTurn.mock.calls)).not.toContain("base64,");
    });

    it("refuses with a typed error when the server has no such run", async () => {
      const { runtime, continueTurn } = stoppedRunRuntime({
        status: "missing",
      });
      const transport = createAgentKitProtocolAdapter(runtime);

      await expect(
        transport.continueRun!({ threadId: "thread-1", runId: "run-gone" }),
      ).rejects.toMatchObject({ code: "continue_unavailable" });
      expect(continueTurn).not.toHaveBeenCalled();
    });
  });

  it("retries session creation after a failed attempt", async () => {
    let attempts = 0;
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(events);
    runtime.createSession = async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("temporary session failure");
      return {
        id: "thread-1",
        runtimeId: runtime.id,
        startTurn: async () => ({
          id: "turn-1",
          sessionId: "thread-1",
          events: events(),
        }),
      };
    };
    const transport = createAgentKitProtocolAdapter(runtime);
    const input = {
      threadId: "thread-1",
      messages: [userMessage("Retry")],
    };

    await expect(transport.startRun(input)).rejects.toThrow(
      "temporary session failure",
    );
    await expect(transport.startRun(input)).resolves.toMatchObject({
      runId: "turn-1",
    });
    expect(attempts).toBe(2);
  });

  it("ends readers without inventing a terminal event and disposes sessions on disposal", async () => {
    let releaseSessionDisposal!: () => void;
    const sessionDisposalReleased = new Promise<void>((resolve) => {
      releaseSessionDisposal = resolve;
    });
    const cancelled = vi.fn(async () => ({ status: "cancelled" as const }));
    const sessionDisposed = vi.fn(async () => {
      await sessionDisposalReleased;
    });
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      await new Promise(() => undefined);
    }
    const runtime = createRuntime(events);
    runtime.cancel = cancelled;
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async () => ({
        id: "turn-1",
        runId: "runtime-run-1",
        sessionId: "thread-1",
        events: events(),
      }),
      dispose: sessionDisposed,
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Wait")],
    });
    const iterator = transport
      .subscribeToRun({ threadId: "thread-1", runId })
      [Symbol.asyncIterator]();
    await iterator.next();

    let disposalSettled = false;
    const disposing = transport.dispose().then(() => {
      disposalSettled = true;
    });
    const remaining: AgentEvent[] = [];
    while (true) {
      const next = await iterator.next();
      if (next.done) break;
      remaining.push(next.value);
    }

    await vi.waitFor(() => expect(sessionDisposed).toHaveBeenCalledOnce());
    expect(disposalSettled).toBe(false);
    releaseSessionDisposal();
    await disposing;

    expect(cancelled).not.toHaveBeenCalled();
    expect(
      remaining.filter(
        (event) =>
          event.type === "run.cancelled" ||
          event.type === "run.failed" ||
          event.type === "run.completed",
      ),
    ).toEqual([]);
    expect(disposalSettled).toBe(true);
    await expect(
      transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Again")],
      }),
    ).rejects.toThrow("disposed");
  });

  it("resolves the runtime session before cancelling a run restored after reload", async () => {
    const cancelled = vi.fn(async () => ({ status: "cancelled" as const }));
    const session = {
      id: "runtime-session-1",
      runtimeId: "runtime-test",
      threadId: "thread-1",
      startTurn: async () => ({
        id: "turn-1",
        sessionId: "runtime-session-1",
        events: (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
          yield { type: "done", reason: "complete" };
        })(),
      }),
    };
    const getSession = vi.fn(async () => session);
    const runtime = createRuntime(
      async function* (): AsyncIterable<AgentChatRuntimeEvent> {
        yield { type: "done", reason: "complete" };
      },
      { getSession, cancel: cancelled },
    );
    const transport = createAgentKitProtocolAdapter(runtime);

    await transport.cancelRun({
      threadId: "thread-1",
      runId: "run-restored-after-reload",
    });

    expect(getSession).toHaveBeenCalledWith({ sessionId: "thread-1" });
    expect(cancelled).toHaveBeenCalledWith({
      sessionId: "runtime-session-1",
      runId: "run-restored-after-reload",
      reason: "protocol-cancel",
    });
    await transport.dispose();
  });

  it("falls back to session cancellation when runtime cancellation is unsupported", async () => {
    const stopped = Promise.withResolvers<void>();
    const cancelTurn = vi.fn(async () => {
      stopped.resolve();
      return { status: "cancelled" as const };
    });
    const session = {
      id: "runtime-session-2",
      runtimeId: "runtime-test",
      threadId: "thread-1",
      cancelTurn,
      startTurn: async () => ({
        id: "unused-turn",
        sessionId: "runtime-session-2",
        events: (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
          await stopped.promise;
        })(),
      }),
    };
    const getSession = vi.fn(async () => session);
    const runtimeCancel = vi.fn(async () => ({
      status: "unsupported" as const,
    }));
    const resume = vi.fn(
      async (
        input: Parameters<NonNullable<AgentChatRuntime["resume"]>>[0],
      ) => ({
        id: "turn-restored-2",
        sessionId: input.sessionId,
        runId: input.runId,
        events: (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
          await stopped.promise;
        })(),
      }),
    );
    const runtime = createRuntime(
      async function* (): AsyncIterable<AgentChatRuntimeEvent> {},
      {
        capabilities: {
          messages: { streaming: true, history: true },
          resumableRuns: true,
        },
        getSession,
        cancel: runtimeCancel,
        resume,
      },
    );
    const transport = createAgentKitProtocolAdapter(runtime);

    await transport.cancelRun({
      threadId: "thread-1",
      runId: "run-restored-with-session-cancel",
    });

    expect(runtimeCancel).toHaveBeenCalledWith({
      sessionId: "runtime-session-2",
      runId: "run-restored-with-session-cancel",
      reason: "protocol-cancel",
    });
    expect(resume).toHaveBeenCalledWith({
      sessionId: "runtime-session-2",
      runId: "run-restored-with-session-cancel",
      after: 0,
      abortSignal: expect.any(AbortSignal),
    });
    expect(cancelTurn).toHaveBeenCalledWith({
      turnId: "turn-restored-2",
      runId: "run-restored-with-session-cancel",
      reason: "user",
    });
    await expect(
      transport.getRun?.({
        threadId: "thread-1",
        runId: "run-restored-with-session-cancel",
      }),
    ).resolves.toMatchObject({ status: "cancelled" });
    await transport.dispose();
  });

  it("does not cancel a known run through a different thread", async () => {
    const cancelled = vi.fn(async () => ({ status: "cancelled" as const }));
    async function* activeEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      await new Promise<void>(() => {});
    }
    const runtime = createRuntime(activeEvents, { cancel: cancelled });
    runtime.createSession = async (input) => ({
      id: "runtime-session-1",
      runtimeId: runtime.id,
      threadId: input?.threadId,
      startTurn: async () => ({
        id: "turn-1",
        runId: "run-thread-1",
        sessionId: "runtime-session-1",
        events: activeEvents(),
      }),
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Keep this run scoped")],
    });

    await expect(
      transport.cancelRun({
        threadId: "thread-2",
        runId: "run-thread-1",
      }),
    ).rejects.toThrow("Unknown AgentKit run: run-thread-1");
    expect(cancelled).not.toHaveBeenCalled();

    cancelled.mockClear();
    await transport.dispose();
  });

  it("bounds process-local event retention and resumes a stale cursor from the earliest retained event", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      for (let index = 0; index < 6; index += 1) {
        yield {
          type: "status",
          id: `status-${index}`,
          message: `Step ${index}`,
        };
      }
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events), {
      maxRetainedEvents: 4,
    });
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Run")],
    });
    await vi.waitFor(async () => {
      const run = await transport.getRun?.({ threadId: "thread-1", runId });
      expect(run?.status).toBe("completed");
    });

    const fromStart = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );
    const [omitted, ...retained] = fromStart;
    expect(omitted).toMatchObject({
      type: "x-agent-native.persisted-event-omission-range",
      sequence: 1,
    });
    expect(retained).toHaveLength(4);
    const firstRetainedSequence = retained.at(0)?.sequence ?? 0;
    expect(
      (omitted as { payload: { lastSequence: number } }).payload.lastSequence,
    ).toBe(firstRetainedSequence - 1);
    expect(retained.map((event) => event.sequence)).toEqual(
      retained.map((_, index) => firstRetainedSequence + index),
    );
    expect(
      retained.some(
        (event) =>
          event.type === "run.completed" ||
          (event.type === "run.status" && event.status === "completed"),
      ),
    ).toBe(true);
    const run = await transport.getRun?.({ threadId: "thread-1", runId });
    const replay = await drain(
      transport.subscribeToRun({
        threadId: "thread-1",
        runId,
        afterSequence: (run?.lastSequence ?? 0) - 2,
      }),
    );
    expect(replay.map((event) => event.sequence)).toEqual([
      (run?.lastSequence ?? 0) - 1,
      run?.lastSequence,
    ]);
    expect(run).toMatchObject({
      status: "completed",
      startedAt: expect.any(String),
      completedAt: expect.any(String),
    });
  });

  it("keeps a paused reader alive when appends prune past its cursor", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      await gate;
      for (let index = 0; index < 12; index += 1) {
        yield {
          type: "status",
          id: `status-${index}`,
          message: `Step ${index}`,
        };
      }
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events), {
      maxRetainedEvents: 3,
    });
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Run")],
    });

    const reader = transport
      .subscribeToRun({ threadId: "thread-1", runId })
      [Symbol.asyncIterator]();
    const first = await reader.next();
    expect(first.done).toBe(false);
    expect(first.value).toMatchObject({ sequence: 1 });
    expect(first.value?.type).not.toBe(
      "x-agent-native.persisted-event-omission-range",
    );

    release();
    await vi.waitFor(async () => {
      const run = await transport.getRun?.({ threadId: "thread-1", runId });
      expect(run?.status).toBe("completed");
    });

    const rest: AgentEvent[] = [];
    for (;;) {
      const next = await reader.next();
      if (next.done) break;
      rest.push(next.value);
    }
    expect(rest[0]).toMatchObject({
      type: "x-agent-native.persisted-event-omission-range",
      sequence: 2,
    });
    let covered = 1;
    for (const event of rest) {
      expect(event.sequence).toBe(covered + 1);
      covered = agentEventSequenceEnd(event);
    }
    const run = await transport.getRun?.({ threadId: "thread-1", runId });
    expect(covered).toBe(run?.lastSequence);
  });

  it("retains completed runs by least-recent access within a configured bound", async () => {
    let currentTimeMs = Date.parse("2026-08-29T00:00:00.000Z");
    let runCount = 0;
    async function* completedEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(completedEvents);
    runtime.createSession = async () => ({
      id: "thread-retention",
      runtimeId: runtime.id,
      startTurn: async () => {
        runCount += 1;
        return {
          id: `turn-${runCount}`,
          runId: `run-${runCount}`,
          sessionId: "thread-retention",
          events: completedEvents(),
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime, {
      maxRetainedRuns: 2,
      retainedRunTtlMs: 60_000,
      now: () => new Date(currentTimeMs).toISOString(),
    });
    const completeRun = async (text: string) => {
      const result = await transport.startRun({
        threadId: "thread-retention",
        messages: [userMessage(text)],
      });
      await drain(
        transport.subscribeToRun({
          threadId: "thread-retention",
          runId: result.runId,
        }),
      );
      return result.runId;
    };

    const first = await completeRun("First");
    currentTimeMs += 10;
    const second = await completeRun("Second");
    currentTimeMs += 10;
    await transport.getRun?.({ threadId: "thread-retention", runId: first });
    currentTimeMs += 10;
    const third = await completeRun("Third");

    await expect(
      transport.getRun?.({ threadId: "thread-retention", runId: first }),
    ).resolves.not.toBeNull();
    await expect(
      transport.getRun?.({ threadId: "thread-retention", runId: second }),
    ).resolves.toBeNull();
    await expect(
      transport.getRun?.({ threadId: "thread-retention", runId: third }),
    ).resolves.not.toBeNull();
    expect(transport.capabilities?.["x-run-replay-retention"]).toMatchObject({
      maxCompletedRuns: 2,
      completedRunTtlMs: 60_000,
    });
  });

  it("expires completed runs after the replay TTL", async () => {
    vi.useFakeTimers();
    let currentTimeMs = Date.parse("2026-08-29T00:00:00.000Z");
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(createRuntime(events), {
      retainedRunTtlMs: 1_000,
      now: () => new Date(currentTimeMs).toISOString(),
    });
    try {
      const { runId } = await transport.startRun({
        threadId: "thread-ttl",
        messages: [userMessage("Expire")],
      });
      await drain(transport.subscribeToRun({ threadId: "thread-ttl", runId }));
      await expect(
        transport.getRun?.({ threadId: "thread-ttl", runId }),
      ).resolves.not.toBeNull();

      currentTimeMs += 1_000;
      await vi.advanceTimersByTimeAsync(1_000);

      await expect(
        transport.getRun?.({ threadId: "thread-ttl", runId }),
      ).resolves.toBeNull();
      await expect(
        drain(transport.subscribeToRun({ threadId: "thread-ttl", runId })),
      ).rejects.toThrow("Unknown AgentKit run");
    } finally {
      await transport.dispose();
      vi.useRealTimers();
    }
  });

  it("retains a paused run during a pending stop and resumes after the stop fails", async () => {
    const stop = Promise.withResolvers<{ status: "cancelled" }>();
    let runCount = 0;
    async function* approvalEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "approval-request",
        approvalId: "approval-1",
        message: "Publish?",
      };
    }
    async function* completedEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(completedEvents, {
      capabilities: {
        messages: { streaming: true },
        tools: { events: true, approvals: true },
      },
    });
    runtime.createSession = async () => ({
      id: "thread-1",
      runtimeId: runtime.id,
      startTurn: async (input) => {
        runCount += 1;
        return {
          id: `turn-${runCount}`,
          runId: `runtime-run-${runCount}`,
          sessionId: "thread-1",
          events:
            input.prompt === "Publish" ? approvalEvents() : completedEvents(),
          cancel: () => stop.promise,
        };
      },
      continueTurn: async () => ({
        id: "continued-turn",
        runId: "continued-run",
        sessionId: "thread-1",
        events: completedEvents(),
      }),
    });
    const transport = createAgentKitProtocolAdapter(runtime, {
      maxRetainedRuns: 1,
    });
    try {
      const paused = await transport.startRun({
        threadId: "thread-1",
        messages: [userMessage("Publish")],
      });
      await drain(
        transport.subscribeToRun({ threadId: "thread-1", runId: paused.runId }),
      );
      const cancelling = transport.cancelRun({
        threadId: "thread-1",
        runId: paused.runId,
      });
      const cancellationFailure =
        expect(cancelling).rejects.toThrow("Stop failed");
      for (const text of ["First", "Second"]) {
        const completed = await transport.startRun({
          threadId: "thread-1",
          messages: [userMessage(text)],
        });
        await drain(
          transport.subscribeToRun({
            threadId: "thread-1",
            runId: completed.runId,
          }),
        );
      }
      const retained = await transport.getRun?.({
        threadId: "thread-1",
        runId: paused.runId,
      });
      stop.reject(new Error("Stop failed"));
      await cancellationFailure;
      expect(retained).not.toBeNull();
      if (!transport.resumeRun) throw new Error("Expected approval support");
      const resumed = await transport.resumeRun({
        threadId: "thread-1",
        runId: paused.runId,
        resume: [
          resumeEntryFromApproval({
            approvalId: "approval-1",
            response: approvalResponse("approve"),
          }),
        ],
      });
      const events = await drain(
        transport.subscribeToRun({
          threadId: "thread-1",
          runId: resumed.runId,
        }),
      );
      expect(events.at(-1)?.type).toBe("run.completed");
    } finally {
      await transport.dispose();
    }
  });

  it("never evicts an active run when completed-run retention is pruned", async () => {
    let runCount = 0;
    async function* activeEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      await new Promise(() => undefined);
    }
    async function* completedEvents(): AsyncIterable<AgentChatRuntimeEvent> {
      yield { type: "done", reason: "complete" };
    }
    const runtime = createRuntime(completedEvents);
    runtime.createSession = async () => ({
      id: "thread-active-retention",
      runtimeId: runtime.id,
      startTurn: async (input) => {
        runCount += 1;
        return {
          id: `turn-${runCount}`,
          runId: `run-${runCount}`,
          sessionId: "thread-active-retention",
          events:
            input.prompt === "Stay active" ? activeEvents() : completedEvents(),
        };
      },
    });
    const transport = createAgentKitProtocolAdapter(runtime, {
      maxRetainedRuns: 1,
    });
    const active = await transport.startRun({
      threadId: "thread-active-retention",
      messages: [userMessage("Stay active")],
    });
    const completedIds: string[] = [];
    for (const text of ["Complete one", "Complete two"]) {
      const completed = await transport.startRun({
        threadId: "thread-active-retention",
        messages: [userMessage(text)],
      });
      completedIds.push(completed.runId);
      await drain(
        transport.subscribeToRun({
          threadId: "thread-active-retention",
          runId: completed.runId,
        }),
      );
    }

    await expect(
      transport.getRun?.({
        threadId: "thread-active-retention",
        runId: active.runId,
      }),
    ).resolves.toMatchObject({ status: "running" });
    await expect(
      transport.getRun?.({
        threadId: "thread-active-retention",
        runId: completedIds[0]!,
      }),
    ).resolves.toBeNull();
    await expect(
      transport.getRun?.({
        threadId: "thread-active-retention",
        runId: completedIds[1]!,
      }),
    ).resolves.not.toBeNull();
    await transport.dispose();
  });

  it("projects rich runtime events without collapsing structured data", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {
      yield {
        type: "message-start",
        message: { id: "assistant-1", role: "assistant", content: [] },
      };
      yield {
        type: "annotation",
        operation: "create",
        annotation: {
          id: "source-1",
          kind: "source",
          label: "Release notes",
          url: "https://example.com/release",
          messageId: "assistant-1",
        },
      };
      yield {
        type: "annotation",
        operation: "update",
        annotation: {
          id: "source-1",
          kind: "source",
          label: "Updated release notes",
        },
      };
      yield {
        type: "annotation",
        operation: "remove",
        annotation: {
          id: "source-1",
          kind: "source",
          label: "Updated release notes",
        },
      };
      yield {
        type: "widget",
        operation: "create",
        widget: { id: "widget-1", kind: "release", data: { ready: true } },
      };
      yield {
        type: "widget",
        operation: "update",
        widget: { id: "widget-1", kind: "release", data: { ready: false } },
      };
      yield {
        type: "widget",
        operation: "remove",
        widget: { id: "widget-1", kind: "release" },
      };
      yield {
        type: "participant",
        operation: "register",
        participant: {
          id: "agent-1",
          name: "Planner",
          kind: "subagent",
          status: "working",
        },
      };
      yield {
        type: "interaction",
        interaction: {
          id: "interaction-1",
          kind: "delegated",
          participantId: "agent-1",
          scope: "workspace",
        },
      };
      yield {
        type: "activity",
        operation: "start",
        activity: {
          id: "activity-1",
          kind: "search",
          label: "Inspect releases",
          status: "running",
          participantId: "agent-1",
          data: { query: "release" },
        },
      };
      yield {
        type: "task",
        operation: "update",
        task: {
          id: "task-1",
          title: "Review release",
          status: "awaiting-input",
          assignedParticipantId: "agent-1",
          progress: 0.5,
          summary: "Waiting for review",
        },
      };
      yield {
        type: "task-group",
        operation: "create",
        taskGroup: {
          id: "group-1",
          title: "Release review",
          status: "running",
          taskIds: ["task-1"],
        },
      };
      yield {
        type: "task-group",
        operation: "update",
        taskGroup: {
          id: "group-1",
          title: "Release review",
          status: "running",
          taskIds: ["task-1", "task-2"],
        },
      };
      yield {
        type: "task-group",
        operation: "complete",
        taskGroup: {
          id: "group-1",
          title: "Release review",
          status: "completed",
          taskIds: ["task-1", "task-2"],
        },
      };
      yield {
        type: "upload-progress",
        uploadId: "upload-1",
        status: "uploading",
        bytesSent: 5,
        bytesTotal: 10,
      };
      yield {
        type: "client-effect",
        effectId: "effect-1",
        kind: "deeplink",
        name: "open-release",
        data: { releaseId: "release-1" },
      };
      yield {
        type: "extension",
        namespace: "agent-native",
        name: "audit-checkpoint",
        version: 1,
        data: { auditId: "audit-1" },
      };
      yield {
        type: "x-vendor.signal",
        value: "preserved",
      } as AgentChatRuntimeEvent;
      yield { type: "done", reason: "complete" };
    }
    const transport = createAgentKitProtocolAdapter(
      createRuntime(events, {
        capabilities: {
          messages: { streaming: true },
          rich: {
            annotations: true,
            widgets: true,
            participants: true,
            interactions: true,
            tasks: true,
            uploadProgress: true,
            clientEffects: true,
            extensions: true,
          },
        },
      }),
      {
        metadata: {
          "x-agent-native": {
            context: { browserTabId: "tab-1" },
            audit: { eventId: "audit-1" },
            trace: { traceId: "trace-1" },
          },
        },
      },
    );
    const { runId } = await transport.startRun({
      threadId: "thread-1",
      messages: [userMessage("Review")],
    });
    const result = await drain(
      transport.subscribeToRun({ threadId: "thread-1", runId }),
    );

    expect(result.map((event) => event.type)).toEqual(
      expect.arrayContaining([
        "annotation.created",
        "annotation.updated",
        "annotation.removed",
        "widget.created",
        "widget.updated",
        "widget.removed",
        "agent.registered",
        "agent.interaction",
        "activity.started",
        "task.updated",
        "task-group.created",
        "task-group.updated",
        "task-group.completed",
        "upload.progress",
        "client.deeplink",
        "x-agent-native.audit-checkpoint",
        "x-vendor.signal",
      ]),
    );
    expect(result).not.toContainEqual(
      expect.objectContaining({ type: "x-core.runtime-event" }),
    );
    expect(result).not.toContainEqual(
      expect.objectContaining({
        type: expect.stringMatching(
          /^x-core\.(?:annotation|widget|task-group)\./u,
        ),
      }),
    );
    expect(result.find((event) => event.type === "task.updated")).toMatchObject(
      {
        task: {
          assignedAgentId: "agent-1",
          status: "awaiting_input",
          summary: [{ type: "text", text: "Waiting for review" }],
          metadata: { runtimeProgress: 0.5 },
        },
        metadata: {
          "x-agent-native": {
            audit: { eventId: "audit-1" },
            trace: { traceId: "trace-1" },
          },
        },
      },
    );
    expect(
      result.find((event) => event.type === "x-vendor.signal"),
    ).toMatchObject({ payload: { value: "preserved" } });
    expect(
      result.find((event) => event.type === "task-group.completed"),
    ).toMatchObject({
      taskGroup: {
        id: "group-1",
        title: "Release review",
        status: "completed",
        taskIds: ["task-1", "task-2"],
      },
    });

    const discovery = await transport.discoverCapabilities?.({
      protocol: { protocol: "agentkit", versions: [1] },
      requested: [
        "widgets",
        "citations",
        "multiAgentActivity",
        "clientEffects",
        "taskGroups",
        "uploads",
        "resumableRuns",
      ],
    });
    expect(discovery?.capabilities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "widgets", state: "available" }),
        expect.objectContaining({ id: "citations", state: "available" }),
        expect.objectContaining({
          id: "multiAgentActivity",
          state: "available",
        }),
        expect.objectContaining({ id: "clientEffects", state: "available" }),
        expect.objectContaining({ id: "taskGroups", state: "unavailable" }),
        expect.objectContaining({ id: "uploads", state: "degraded" }),
        expect.objectContaining({ id: "resumableRuns", state: "unsupported" }),
      ]),
    );
  });
});

describe("aborting a terminal replay", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function replayRuntime(providerHonorsAbort: boolean) {
    let releaseRead!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseRead = resolve;
    });
    let readStarted!: () => void;
    const started = new Promise<void>((resolve) => {
      readStarted = resolve;
    });
    let readSignal: AbortSignal | undefined;
    const readRunState = vi.fn(
      async (input: { abortSignal?: AbortSignal }): Promise<ServerRunState> => {
        if (readRunState.mock.calls.length > 1) return { status: "missing" };
        readSignal = input.abortSignal;
        readStarted();
        await new Promise<void>((resolve, reject) => {
          void gate.then(resolve);
          if (providerHonorsAbort) {
            input.abortSignal?.addEventListener(
              "abort",
              () => reject(input.abortSignal?.reason),
              { once: true },
            );
          }
        });
        return {
          status: "running",
          runId: "run-terminal",
          turnId: "turn-terminal",
          terminalReason: null,
        };
      },
    );
    const getSession = vi.fn(async () => ({
      id: "thread-1",
      runtimeId: "runtime-test",
      startTurn: async () => {
        throw new Error("A replay never starts a turn.");
      },
    }));
    const subscribe = vi.fn(async () =>
      (async function* (): AsyncIterable<AgentChatRuntimeEvent> {
        yield { type: "done", reason: "complete" };
      })(),
    );
    const resume = vi.fn(async () => ({
      id: "turn-terminal",
      sessionId: "thread-1",
      runId: "run-terminal",
      events: subscribe(),
    }));
    const runtime = createRuntime(async function* () {}, {
      capabilities: { messages: { streaming: true }, resumableRuns: true },
      readRunState,
      getSession,
      subscribe,
      resume: resume as unknown as AgentChatRuntime["resume"],
    });
    return {
      runtime,
      readRunState,
      getSession,
      subscribe,
      resume,
      started,
      releaseRead,
      readSignal: () => readSignal,
    };
  }

  it.each([
    { providerHonorsAbort: true },
    { providerHonorsAbort: false },
  ] as const)(
    "registers nothing after the replay is cancelled (provider honors abort: $providerHonorsAbort)",
    async ({ providerHonorsAbort }) => {
      const fixture = replayRuntime(providerHonorsAbort);
      const transport = createAgentKitProtocolAdapter(fixture.runtime);
      const controller = new AbortController();
      const replay = transport.replayTerminalRun({
        threadId: "thread-1",
        runId: "run-terminal",
        signal: controller.signal,
      });
      const settled = Promise.resolve(replay).then(
        () => undefined,
        (error: unknown) => error,
      );
      await fixture.started;
      const abortReason = new DOMException("Replay timed out", "AbortError");
      controller.abort(abortReason);
      expect(fixture.readSignal()?.aborted).toBe(true);
      await expect(settled).resolves.toBe(abortReason);
      fixture.releaseRead();
      await vi.advanceTimersByTimeAsync(0);

      expect(fixture.subscribe).not.toHaveBeenCalled();
      expect(fixture.resume).not.toHaveBeenCalled();
      expect(fixture.readRunState).toHaveBeenCalledTimes(1);
      await expect(
        transport.getRun?.({ threadId: "thread-1", runId: "run-terminal" }),
      ).resolves.toBeNull();
      await transport.dispose();
    },
  );

  it("stops a restore whose runtime session lookup finishes after the replay is cancelled", async () => {
    const fixture = replayRuntime(false);
    let releaseSession!: () => void;
    const sessionGate = new Promise<void>((resolve) => {
      releaseSession = resolve;
    });
    let sessionRequested!: () => void;
    const sessionAsked = new Promise<void>((resolve) => {
      sessionRequested = resolve;
    });
    fixture.getSession.mockImplementation(async () => {
      sessionRequested();
      await sessionGate;
      return {
        id: "thread-1",
        runtimeId: "runtime-test",
        startTurn: async () => {
          throw new Error("A replay never starts a turn.");
        },
      };
    });
    const transport = createAgentKitProtocolAdapter(fixture.runtime);
    const controller = new AbortController();
    const replay = transport.replayTerminalRun({
      threadId: "thread-1",
      runId: "run-terminal",
      signal: controller.signal,
    });
    const settled = Promise.resolve(replay).then(
      () => undefined,
      (error: unknown) => error,
    );
    await sessionAsked;
    const abortReason = new DOMException("Replay timed out", "AbortError");
    controller.abort(abortReason);
    await expect(settled).resolves.toBe(abortReason);
    releaseSession();
    await vi.advanceTimersByTimeAsync(0);

    expect(fixture.subscribe).not.toHaveBeenCalled();
    expect(fixture.resume).not.toHaveBeenCalled();
    expect(fixture.readRunState).not.toHaveBeenCalled();
    await expect(
      transport.getRun?.({ threadId: "thread-1", runId: "run-terminal" }),
    ).resolves.toBeNull();
    await transport.dispose();
  });
  it("closes a resumed turn that a runtime without run authority returns after the replay is cancelled", async () => {
    let releaseResume!: () => void;
    const resumeGate = new Promise<void>((resolve) => {
      releaseResume = resolve;
    });
    let resumeRequested!: () => void;
    const resumeAsked = new Promise<void>((resolve) => {
      resumeRequested = resolve;
    });
    const closeEvents = vi.fn(async () => {});
    const subscribe = vi.fn(async () => (async function* () {})());
    const resume = vi.fn(async () => {
      resumeRequested();
      await resumeGate;
      return {
        id: "turn-terminal",
        sessionId: "thread-1",
        runId: "run-terminal",
        events: (async function* (): AsyncIterable<AgentChatRuntimeEvent> {})(),
        closeEvents,
      };
    });
    const runtime = createRuntime(async function* () {}, {
      capabilities: { messages: { streaming: true }, resumableRuns: true },
      getSession: async () => ({
        id: "thread-1",
        runtimeId: "runtime-test",
        startTurn: async () => {
          throw new Error("A replay never starts a turn.");
        },
      }),
      resume,
      subscribe,
    });
    const transport = createAgentKitProtocolAdapter(runtime);
    const controller = new AbortController();
    const settled = Promise.resolve(
      transport.replayTerminalRun({
        threadId: "thread-1",
        runId: "run-terminal",
        signal: controller.signal,
      }),
    ).then(
      () => undefined,
      (error: unknown) => error,
    );
    await resumeAsked;
    const abortReason = new DOMException("Replay timed out", "AbortError");
    controller.abort(abortReason);
    await expect(settled).resolves.toBe(abortReason);
    releaseResume();
    await vi.advanceTimersByTimeAsync(0);

    expect(closeEvents).toHaveBeenCalledTimes(1);
    expect(subscribe).not.toHaveBeenCalled();
    await expect(
      transport.getRun?.({ threadId: "thread-1", runId: "run-terminal" }),
    ).resolves.toBeNull();
    await transport.dispose();
  });
});

describe("exclusive runtime fork boundaries", () => {
  it.each([
    ["first", 0],
    ["later", 2],
  ] as const)(
    "forks before %s without resuming excluded state",
    async (beforeMessageId, count) => {
      async function* events(): AsyncIterable<AgentChatRuntimeEvent> {}
      const messages = [
        userMessage("First", "first"),
        {
          id: "answer",
          role: "assistant" as const,
          parts: [{ type: "text" as const, text: "Old answer" }],
        },
        userMessage("Later", "later"),
      ];
      const createSession = vi.fn(
        async (input: Parameters<AgentChatRuntime["createSession"]>[0]) => ({
          id: input?.id ?? "new",
          runtimeId: "runtime-test",
          threadId: input?.id,
          startTurn: async () => ({
            id: "turn",
            sessionId: input?.id ?? "new",
            events: events(),
          }),
        }),
      );
      const runtime = createRuntime(events, {
        capabilities: {
          messages: { streaming: true, history: true, attachments: true },
          sessions: { create: true, persistent: true, fork: true },
        },
        createSession,
        getSession: async () => ({
          id: "source",
          runtimeId: "runtime-test",
          threadId: "source",
          startTurn: async () => ({
            id: "turn",
            sessionId: "source",
            events: events(),
          }),
          snapshot: async () => ({
            id: "source",
            runtimeId: "runtime-test",
            threadId: "source",
            messages,
            resumeState: { old: "late-answer" },
          }),
        }),
      });
      const transport = createAgentKitProtocolAdapter(runtime, {
        createId: () => "exclusive",
      });
      await transport.forkThread?.({ threadId: "source", beforeMessageId });
      expect(createSession).toHaveBeenCalledWith(
        expect.objectContaining({ messages: messages.slice(0, count) }),
      );
      expect(createSession.mock.calls[0]?.[0]).not.toHaveProperty(
        "resumeState",
      );
      await expect(
        transport.forkThread?.({
          threadId: "source",
          beforeMessageId: "unknown",
        }),
      ).rejects.toThrow("Unknown message");
      await expect(
        transport.forkThread?.({
          threadId: "source",
          beforeMessageId: "first",
          fromMessageId: "answer",
        }),
      ).rejects.toThrow();
    },
  );
  it("preserves full and inclusive runtime continuation state", async () => {
    async function* events(): AsyncIterable<AgentChatRuntimeEvent> {}
    const messages = [
      userMessage("First", "first"),
      userMessage("Later", "later"),
    ];
    const createSession = vi.fn(
      async (input: Parameters<AgentChatRuntime["createSession"]>[0]) => ({
        id: input?.id ?? "fork",
        runtimeId: "runtime-test",
        startTurn: async () => ({
          id: "turn",
          sessionId: "fork",
          events: events(),
        }),
      }),
    );
    const runtime = createRuntime(events, {
      capabilities: {
        messages: { streaming: true, history: true, attachments: true },
        sessions: { create: true, persistent: true, fork: true },
      },
      createSession,
      getSession: async () => ({
        id: "source",
        runtimeId: "runtime-test",
        startTurn: async () => ({
          id: "turn",
          sessionId: "source",
          events: events(),
        }),
        snapshot: async () => ({
          id: "source",
          runtimeId: "runtime-test",
          messages,
          resumeState: { continuation: "original-provider-state" },
        }),
      }),
    });
    const transport = createAgentKitProtocolAdapter(runtime, {
      createId: () => "fork",
    });
    for (const fromMessageId of [undefined, "first"]) {
      await transport.forkThread?.({
        threadId: "source",
        ...(fromMessageId ? { fromMessageId } : {}),
      });
      expect(createSession.mock.calls.at(-1)?.[0]).toMatchObject({
        resumeState: { continuation: "original-provider-state" },
      });
    }
  });
});

describe("a finished run whose events stop short of its terminal event", () => {
  type Wire = { type: string; [key: string]: unknown };
  const HELLO: Wire = { type: "text", text: "Hello " };
  const TOOL_START: Wire = {
    type: "tool_start",
    tool: "search",
    id: "call-1",
    input: { q: "x" },
  };
  const TOOL_DONE: Wire = {
    type: "tool_done",
    tool: "search",
    id: "call-1",
    result: "found",
  };

  async function followCutRun(
    wires: readonly Wire[],
    options: Parameters<typeof createAgentKitProtocolAdapter>[1] = {},
    server: { status: string; terminalReason: string; runId?: string } = {
      status: "completed",
      terminalReason: "done",
    },
  ) {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), "http://localhost");
      if (url.pathname.endsWith("/runs/latest")) {
        return Response.json({
          runId: "run-1",
          turnId: "turn-1",
          startedAt: Date.now(),
          ...server,
        });
      }
      const eventsRunId = /\/runs\/([^/]+)\/events$/.exec(url.pathname)?.[1];
      if (eventsRunId) {
        const after = Number(url.searchParams.get("after") ?? 0);
        return new Response(
          wires
            .map((wire, seq) => ({ ...wire, seq }))
            .filter((event) => event.seq >= after)
            .map((event) => `data: ${JSON.stringify(event)}\n\n`)
            .join(""),
          {
            headers: {
              "Content-Type": "text/event-stream",
              "X-Run-Id": eventsRunId,
            },
          },
        );
      }
      throw new Error(`Unexpected runtime request: ${url}`);
    }) as typeof fetch;
    const transport = createAgentKitProtocolAdapter(
      createAgentNativeChatRuntime({
        apiUrl: "/_agent-native/agent-chat",
        fetch: fetchMock,
      }),
      options,
    );
    vi.useFakeTimers();
    try {
      const result = drain(
        transport.subscribeToRun({ threadId: "thread-1", runId: "run-1" }),
      );
      await vi.advanceTimersByTimeAsync(120_000);
      const events = await result;
      await transport.dispose();
      return events;
    } finally {
      vi.useRealTimers();
    }
  }

  function shownText(events: readonly AgentEvent[]): string {
    return events
      .reduce(reduceAgentEvent, createAgentThreadState("thread-1"))
      .messages.filter((message) => message.role === "assistant")
      .flatMap((message) => message.parts)
      .map((part) => (part.type === "text" ? part.text : ""))
      .join("");
  }

  const terminals = (events: readonly AgentEvent[]) =>
    events.filter(
      (event) =>
        event.type === "run.completed" ||
        event.type === "run.failed" ||
        event.type === "run.cancelled",
    );

  const incompleteFailure = {
    type: "run.failed",
    error: {
      code: "run_events_incomplete",
      message: RUN_UNVERIFIED_MESSAGE,
      retryable: true,
    },
  };

  it("finishes the open reply with the rest of the saved reply", async () => {
    const readSavedReplyText = vi.fn(async () => "Hello world");
    const events = await followCutRun([HELLO], { readSavedReplyText });

    expect(readSavedReplyText).toHaveBeenCalledTimes(1);
    expect(readSavedReplyText).toHaveBeenCalledWith({
      threadId: "thread-1",
      runId: "run-1",
      signal: expect.any(AbortSignal),
    });
    const created = events.filter((event) => event.type === "message.created");
    expect(created).toHaveLength(1);
    const deltas = events.filter((event) => event.type === "message.delta");
    expect(deltas.at(-1)).toEqual(
      expect.objectContaining({
        type: "message.delta",
        messageId: created[0]?.message.id,
        text: "world",
      }),
    );
    expect(deltas.at(-1)).not.toHaveProperty("format");
    expect(terminals(events)).toMatchObject([{ type: "run.completed" }]);
    expect(shownText(events)).toBe("Hello world");
  });

  it("marks the appended text with the adapter's text format", async () => {
    const events = await followCutRun([HELLO], {
      readSavedReplyText: async () => "Hello world",
      textFormat: "markdown",
    });

    expect(
      events.filter((event) => event.type === "message.delta").at(-1),
    ).toMatchObject({ text: "world", format: "markdown" });
    expect(terminals(events)).toMatchObject([{ type: "run.completed" }]);
  });

  it("completes without new text when the saved reply is what was shown", async () => {
    const events = await followCutRun([HELLO], {
      readSavedReplyText: async () => "Hello ",
    });

    expect(
      events
        .filter((event) => event.type === "message.delta")
        .map((event) => event.text),
    ).toEqual(["Hello "]);
    expect(
      events.filter((event) => event.type === "message.created"),
    ).toHaveLength(1);
    expect(terminals(events)).toMatchObject([{ type: "run.completed" }]);
    expect(shownText(events)).toBe("Hello ");
  });

  it("starts an assistant reply for the saved text when none was shown", async () => {
    const events = await followCutRun([], {
      readSavedReplyText: async () => "Hello world",
      textFormat: "markdown",
    });

    const created = events.filter((event) => event.type === "message.created");
    expect(created).toMatchObject([
      { message: { role: "assistant", parts: [] } },
    ]);
    expect(
      events.filter((event) => event.type === "message.delta"),
    ).toMatchObject([
      {
        messageId: created[0]?.message.id,
        text: "Hello world",
        format: "markdown",
      },
    ]);
    expect(terminals(events)).toMatchObject([{ type: "run.completed" }]);
    expect(shownText(events)).toBe("Hello world");
  });

  it("continues the shown reply across a tool call", async () => {
    const events = await followCutRun([HELLO, TOOL_START, TOOL_DONE], {
      readSavedReplyText: async () => "Hello world",
    });

    expect(
      events.filter((event) => event.type === "message.created"),
    ).toHaveLength(1);
    expect(terminals(events)).toMatchObject([{ type: "run.completed" }]);
    expect(shownText(events)).toBe("Hello world");
  });

  for (const saved of [
    { label: "saved no reply", read: async () => null },
    {
      label: "saved a reply that does not extend the shown one",
      read: async () => "Goodbye",
    },
    {
      label: "saved reply cannot be read",
      read: async (): Promise<string | null> => {
        throw new Error("thread unavailable");
      },
    },
  ]) {
    it(`ends unverified, not complete, when the server ${saved.label}`, async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        const events = await followCutRun([HELLO], {
          readSavedReplyText: saved.read,
        });

        expect(terminals(events)).toMatchObject([incompleteFailure]);
        expect(shownText(events)).toBe("Hello ");
      } finally {
        warn.mockRestore();
      }
    });
  }

  it("reads the saved reply of the successor run the server ended", async () => {
    const readSavedReplyText = vi.fn(async () => "Hello world");
    const events = await followCutRun(
      [HELLO],
      { readSavedReplyText },
      { status: "completed", terminalReason: "done", runId: "run-2" },
    );

    expect(readSavedReplyText).toHaveBeenCalledWith(
      expect.objectContaining({ runId: "run-2" }),
    );
    expect(terminals(events)).toMatchObject([{ type: "run.completed" }]);
  });

  it("ends unverified when no saved reply reader is configured", async () => {
    const events = await followCutRun([HELLO]);

    expect(terminals(events)).toMatchObject([incompleteFailure]);
    expect(shownText(events)).toBe("Hello ");
  });

  it("reads no saved reply when the run's events reach their terminal event", async () => {
    const readSavedReplyText = vi.fn(async () => "Hello world");
    const events = await followCutRun([HELLO, { type: "done" }], {
      readSavedReplyText,
    });

    expect(readSavedReplyText).not.toHaveBeenCalled();
    expect(terminals(events)).toMatchObject([{ type: "run.completed" }]);
    expect(shownText(events)).toBe("Hello ");
  });

  it("reads no saved reply for a run the server recorded as failed", async () => {
    const readSavedReplyText = vi.fn(async () => "Hello world");
    const events = await followCutRun(
      [HELLO],
      { readSavedReplyText },
      { status: "errored", terminalReason: "error:provider_auth_failed" },
    );

    expect(readSavedReplyText).not.toHaveBeenCalled();
    expect(terminals(events)).toMatchObject([
      { type: "run.failed", error: { code: "provider_auth_failed" } },
    ]);
  });
});
