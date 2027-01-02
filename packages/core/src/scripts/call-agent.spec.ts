import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { A2ATaskTerminalError } from "../a2a/client.js";
import { RemoteAgentCredentialRejectedError } from "../a2a/remote-agent-auth.js";
import type { ActionRunContext } from "../action.js";
import {
  registerTrackingProvider,
  unregisterTrackingProvider,
} from "../tracking/registry.js";
import type { TrackingEvent } from "../tracking/types.js";

const callAgentMock = vi.hoisted(() => vi.fn());
const managedHandlerMock = vi.hoisted(() => vi.fn());
const invokeActionMock = vi.hoisted(() => vi.fn());
const findAgentMock = vi.hoisted(() =>
  vi.fn(async () => ({
    name: "Slides",
    url: "https://slides.agent-native.test",
  })),
);
const resolveRemoteAgentTokenMock = vi.hoisted(() => vi.fn());
const insertA2AContinuationMock = vi.hoisted(() => vi.fn());
const getA2AContinuationsMock = vi.hoisted(() => vi.fn());
const dispatchA2AContinuationMock = vi.hoisted(() => vi.fn());
const bumpRunProgressMock = vi.hoisted(() => vi.fn(async () => {}));
const insertRunEventsMock = vi.hoisted(() =>
  vi.fn(
    async (
      _runId: string,
      _events: unknown[],
      _options?: { bumpProgress?: boolean },
    ) => {},
  ),
);
const integrationRequestContextMock = vi.hoisted(() => vi.fn());
const getOrgDomainMock = vi.hoisted(() => vi.fn(async () => "builder.io"));
const getOrgA2ASecretMock = vi.hoisted(() => vi.fn(async () => "org-secret"));
const originalA2ASecret = process.env.A2A_SECRET;

const slackIntegrationContext = {
  taskId: "integration-task-1",
  attempts: 1,
  incoming: {
    platform: "slack",
    externalThreadId: "C123:123.456",
    text: "make a deck",
    sourceUrl: "https://example-workspace.slack.com/archives/C123/p123456",
    platformContext: {},
    timestamp: 123,
  },
  placeholderRef: "placeholder-1",
  progressRef: { kind: "slack-stream", streamTs: "1719000000.000001" },
};

vi.mock("../server/agent-discovery.js", () => ({
  findAgent: findAgentMock,
  discoverAgents: vi.fn(async () => []),
}));

vi.mock("../a2a/remote-agent-auth.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../a2a/remote-agent-auth.js")>()),
  resolveRemoteAgentToken: resolveRemoteAgentTokenMock,
}));

vi.mock("../a2a/anthropic-managed-agents.js", () => ({
  ANTHROPIC_MANAGED_AGENTS_METADATA_KEY:
    "agent-native/anthropic-managed-agents",
  createAnthropicManagedAgentsHandler: managedHandlerMock,
}));

vi.mock("../a2a/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../a2a/client.js")>()),
  MAX_A2A_CALLER_RESPONSE_CHARS: 32_768,
  A2ATaskTimeoutError: class A2ATaskTimeoutError extends Error {
    taskId: string;
    constructor(taskId: string) {
      super(`A2A task ${taskId} did not complete within 18000ms`);
      this.name = "A2ATaskTimeoutError";
      this.taskId = taskId;
    }
  },
  callAction: invokeActionMock,
  callAgent: callAgentMock,
  getGlobalA2ASecret: () => process.env.A2A_SECRET?.trim() || undefined,
  shouldPreferGlobalA2ASecret: (orgSecret?: string) =>
    !!process.env.A2A_SECRET?.trim() || !orgSecret,
  signA2AToken: vi.fn(async () => "signed-token"),
}));

vi.mock("../org/context.js", () => ({
  getOrgDomain: getOrgDomainMock,
  getOrgA2ASecret: getOrgA2ASecretMock,
}));

vi.mock("../server/request-context.js", () => ({
  getRequestUserEmail: () => "alice+qa@agent-native.example.com",
  getRequestOrgId: () => "org-qa",
  getRequestRunContext: () => ({ model: "claude-opus-4-8" }),
  getRequestContext: () => ({ userEmail: "alice+qa@agent-native.example.com" }),
  isIntegrationCallerRequest: () => true,
  getIntegrationRequestContext: integrationRequestContextMock,
}));

vi.mock("../integrations/a2a-continuations-store.js", () => ({
  insertA2AContinuation: insertA2AContinuationMock,
  getA2AContinuationsForIntegrationTaskAgent: getA2AContinuationsMock,
}));

vi.mock("../integrations/a2a-continuation-processor.js", () => ({
  dispatchA2AContinuation: dispatchA2AContinuationMock,
}));

vi.mock("../agent/run-store.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../agent/run-store.js")>()),
  insertRun: vi.fn(() => Promise.resolve()),
  insertRunEvent: vi.fn(() => Promise.resolve()),
  insertRunEvents: insertRunEventsMock,
  updateRunStatus: vi.fn(() => Promise.resolve()),
  updateRunStatusIfRunning: vi.fn(() => Promise.resolve(true)),
  getRunStatus: vi.fn(() => Promise.resolve("running")),
  tryClaimRunSlot: vi.fn(() =>
    Promise.resolve({ claimed: true, activeRunId: null }),
  ),
  markRunAborted: vi.fn(() => Promise.resolve()),
  isRunAborted: vi.fn(() => Promise.resolve(false)),
  getRunAbortState: vi.fn(() =>
    Promise.resolve({ aborted: false, status: "running" }),
  ),
  getRunEventsSince: vi.fn(() => Promise.resolve([])),
  getRunById: vi.fn(() => Promise.resolve(null)),
  getRunByThread: vi.fn(() => Promise.resolve(null)),
  cleanupOldRuns: vi.fn(() => Promise.resolve()),
  updateRunHeartbeat: vi.fn(() => Promise.resolve()),
  bumpRunProgress: bumpRunProgressMock,
  setRunInFlightMarker: vi.fn(() => Promise.resolve()),
  reapIfStale: vi.fn(() => Promise.resolve(null)),
  reapUnclaimedBackgroundRun: vi.fn(() => Promise.resolve(false)),
  UNCLAIMED_BACKGROUND_RUN_REDISPATCH_BOUND_MS: 5 * 60_000,
  shouldRedispatchUnclaimedBackgroundRun: (
    row: { startedAt: number },
    now: number = Date.now(),
  ) => now - row.startedAt < 5 * 60_000,
  reconcileTerminalRunFromEvents: vi.fn(() => Promise.resolve(false)),
  ensureTerminalRunEvent: vi.fn(() => Promise.resolve()),
  getLastTerminalRunEvent: vi.fn(() => Promise.resolve(null)),
  resolveErroredRunTerminalEvent: vi.fn(() => ({
    event: {
      type: "error",
      error: "The agent stopped before it could finish.",
      errorCode: "stale_run",
      recoverable: true,
    },
    shouldPersist: true,
  })),
  setRunError: vi.fn(() => Promise.resolve()),
  setRunTerminalReason: vi.fn(() => Promise.resolve()),
  STALE_RUN_ERROR_EVENT: {
    type: "error",
    error: "The agent stopped before it could finish.",
    errorCode: "stale_run",
    recoverable: true,
  },
}));

// Cleared after each test too, not only before: a marker the last test sets
// would otherwise outlive this file, and the next spec in the same worker
// would run as a Lambda invocation that refuses local PGlite.
function clearHostedRuntimeEnv() {
  delete process.env.A2A_SECRET;
  delete process.env.NETLIFY;
  delete process.env.NETLIFY_LOCAL;
  delete process.env.SITE_ID; // guard:allow-env-credential -- tests isolate Netlify's public runtime host marker.
  delete process.env.AWS_LAMBDA_FUNCTION_NAME;
  delete process.env.VERCEL;
  delete process.env.AGENT_NATIVE_INTEGRATION_A2A_TIMEOUT_MS;
}

describe("call-agent action", () => {
  afterEach(() => {
    clearHostedRuntimeEnv();
    if (originalA2ASecret === undefined) delete process.env.A2A_SECRET;
    else process.env.A2A_SECRET = originalA2ASecret;
  });

  beforeEach(() => {
    vi.clearAllMocks();
    findAgentMock.mockResolvedValue({
      name: "Slides",
      url: "https://slides.agent-native.test",
    });
    resolveRemoteAgentTokenMock.mockResolvedValue(undefined);
    getOrgDomainMock.mockReset().mockResolvedValue("builder.io");
    getOrgA2ASecretMock.mockReset().mockResolvedValue("org-secret");
    managedHandlerMock.mockReset();
    clearHostedRuntimeEnv();
    integrationRequestContextMock.mockReturnValue(slackIntegrationContext);
    insertA2AContinuationMock.mockResolvedValue({ id: "cont-1" });
    getA2AContinuationsMock.mockResolvedValue([]);
    dispatchA2AContinuationMock.mockResolvedValue(undefined);
  });

  it("defaults cross-app work to the receiving specialist agent", async () => {
    const { tool } = await import("./call-agent.js");

    expect(tool.parameters.properties.agent.description).toContain(
      "URLs are not supported",
    );
    expect(tool.description).toContain("Use message by default");
    expect(tool.description).toContain(
      "ONLY use it when the user's requested outcome depends on data or a capability only that app can provide",
    );
    expect(tool.description).toContain("availability alone is not a reason");
    expect(tool.description).toContain(
      "The receiver owns provider, schema, query, join, and SQL decisions",
    );
    expect(tool.description).toContain(
      "use the current app's image-generation action or provider when it has one",
    );
    expect(tool.description).toContain(
      'Call Assets (agent="assets") only when the user explicitly requests its brand library',
    );
    expect(tool.description).toContain(
      "Assets being available, convenient, or able to enrich imagery is not enough to delegate",
    );
    expect(tool.description).toContain(
      "never expose or call a direct action to work around",
    );
    expect(tool.description).toContain(
      "Never put a create, update, delete, send, save, publish, or any other side effect in action",
    );
  });

  it("routes a managed-agent manifest through its A2A handler adapter", async () => {
    const handler = vi.fn(async () => ({
      message: {
        role: "agent" as const,
        parts: [{ type: "text" as const, text: "managed answer" }],
      },
    }));
    managedHandlerMock.mockReturnValueOnce(handler);
    findAgentMock.mockResolvedValueOnce({
      id: "anthropic-research",
      name: "Anthropic Research",
      url: "https://api.anthropic.com",
      kind: {
        provider: "anthropic-managed-agents",
        agentId: "agt_fixture",
        environmentId: "env_fixture",
        credentialRef: "ANTHROPIC_API_KEY",
      },
    });
    const { run } = await import("./call-agent.js");
    const send = vi.fn();
    const actionContext: ActionRunContext = {
      caller: "tool",
      send,
      threadId: "thread-managed",
      turnId: "turn-managed",
    };

    const result = await run(
      { agent: "anthropic-research", message: "Summarize this repository." },
      actionContext,
      "dispatch",
    );

    expect(result).toBe("managed answer");
    expect(callAgentMock).not.toHaveBeenCalled();
    expect(managedHandlerMock).toHaveBeenCalledWith(
      expect.objectContaining({
        agentId: "agt_fixture",
        environmentId: "env_fixture",
        credentialRef: "ANTHROPIC_API_KEY",
        apiBaseUrl: "https://api.anthropic.com",
      }),
    );
    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({
        role: "user",
        parts: [{ type: "text", text: "Summarize this repository." }],
      }),
      expect.objectContaining({
        taskId: "turn-managed",
        contextId: "thread-managed",
      }),
    );
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent_call",
        agent: "Anthropic Research",
        status: "done",
      }),
    );
  });

  it("passes a managed continuation token without exposing the session ID", async () => {
    const handler = vi.fn(async () => ({
      message: {
        role: "agent" as const,
        parts: [{ type: "text" as const, text: "Approval required" }],
        metadata: {
          "agent-native/anthropic-managed-agents": {
            continuationToken: "opaque-fixture-token",
            pendingToolUseIds: ["tool_fixture"],
          },
        },
      },
      taskState: "input-required" as const,
    }));
    managedHandlerMock.mockReturnValueOnce(handler);
    findAgentMock.mockResolvedValueOnce({
      id: "anthropic-research",
      name: "Anthropic Research",
      url: "https://api.anthropic.com",
      kind: {
        provider: "anthropic-managed-agents",
        agentId: "agt_fixture",
        environmentId: "env_fixture",
        credentialRef: "ANTHROPIC_API_KEY",
      },
    });

    const { run } = await import("./call-agent.js");
    const result = await run({
      agent: "anthropic-research",
      message: "Inspect the working tree.",
    });

    expect(result).toContain('taskId="opaque-fixture-token"');
    expect(result).not.toContain("ses_fixture");
    expect(result).not.toContain("in session");
  });

  it("does not forward caller-supplied downstream approvals", async () => {
    callAgentMock.mockResolvedValueOnce("sent");
    const { run, tool } = await import("./call-agent.js");
    const approvedActions = [
      { tool: "send-email", input: { to: "alice@example.org" } },
    ];

    await run({
      agent: "mail",
      message: "send it",
      approvedActions,
    });

    expect(callAgentMock).toHaveBeenCalledWith(
      "https://slides.agent-native.test",
      expect.stringContaining("send it"),
      expect.any(Object),
    );
    expect(tool.parameters.properties).not.toHaveProperty("approvedActions");
    expect(callAgentMock.mock.calls[0]?.[1]).toContain(
      "Return a concise caller-ready synthesis rather than raw tool output or full transcripts",
    );
    expect(callAgentMock.mock.calls[0]?.[1]).toContain("<a2a-caller-hint>");
    expect(callAgentMock.mock.calls[0]?.[1]).toContain("</a2a-caller-hint>");
    expect(callAgentMock.mock.calls[0]?.[2]).not.toHaveProperty(
      "approvedActions",
    );
    expect(callAgentMock.mock.calls[0]?.[2]).not.toHaveProperty("cardUrl");
    expect(callAgentMock.mock.calls[0]?.[2]).toMatchObject({ orgId: "org-qa" });
  });

  it("labels an ordinary peer's rejected A2A credentials clearly", async () => {
    callAgentMock.mockRejectedValueOnce(
      new RemoteAgentCredentialRejectedError({ status: 401 }),
    );
    const { run } = await import("./call-agent.js");

    await expect(
      run({ agent: "slides", message: "make a deck" }),
    ).rejects.toMatchObject({
      errorCode: "a2a_auth_rejected",
      message: expect.stringContaining("HTTP 401"),
    });
  });

  it("says a refused shared integration account can't reach it, without reconnect advice", async () => {
    integrationRequestContextMock.mockReturnValue({
      ...slackIntegrationContext,
      principalType: "service",
    });
    callAgentMock.mockRejectedValueOnce(
      new RemoteAgentCredentialRejectedError({ status: 403 }),
    );
    const { run } = await import("./call-agent.js");

    const failure = await run({
      agent: "slides",
      message: "summarize this page",
    }).catch((error: unknown) => error);

    expect(failure).toMatchObject({
      errorCode: "a2a_auth_rejected",
      message: expect.stringContaining("HTTP 403"),
    });
    const message = failure instanceof Error ? failure.message : "";
    expect(message).toContain("shared integration account");
    expect(message).toContain("can't reach this in Slides from here");
    expect(message).toContain("Don't ask them to reconnect anything.");
    expect(message).not.toContain("A2A authentication configuration");
  });

  it("keeps the peer auth diagnosis when the caller acts as the person", async () => {
    integrationRequestContextMock.mockReturnValue({
      ...slackIntegrationContext,
      principalType: "user",
    });
    callAgentMock.mockRejectedValueOnce(
      new RemoteAgentCredentialRejectedError({ status: 403 }),
    );
    const { run } = await import("./call-agent.js");

    const failure = await run({
      agent: "slides",
      message: "summarize this page",
    }).catch((error: unknown) => error);

    expect(failure).toMatchObject({ errorCode: "a2a_auth_rejected" });
    const message = failure instanceof Error ? failure.message : "";
    expect(message).toContain("A2A authentication configuration");
    expect(message).not.toContain("shared integration account");
  });

  it("explains a missing workspace domain when it causes peer auth rejection", async () => {
    getOrgDomainMock.mockResolvedValueOnce(null);
    callAgentMock.mockRejectedValueOnce(
      new RemoteAgentCredentialRejectedError({ status: 401 }),
    );
    const { run } = await import("./call-agent.js");

    await expect(
      run({ agent: "slides", message: "make a deck" }),
    ).rejects.toMatchObject({
      errorCode: "a2a_caller_org_domain_missing",
      message: expect.stringContaining("workspace has no domain configured"),
    });
  });

  it("treats a domainless workspace's rejection as ordinary auth when A2A_SECRET is set", async () => {
    // The caller sends the user's personal identity here, so a missing domain
    // is not the cause of a 401.
    process.env.A2A_SECRET = "fixture-global-secret";
    getOrgDomainMock.mockResolvedValueOnce(null);
    callAgentMock.mockRejectedValueOnce(
      new RemoteAgentCredentialRejectedError({ status: 401 }),
    );
    const { run } = await import("./call-agent.js");

    await expect(
      run({ agent: "slides", message: "make a deck" }),
    ).rejects.toMatchObject({
      errorCode: "a2a_auth_rejected",
      message: expect.stringContaining("HTTP 401"),
    });
    expect(callAgentMock.mock.calls[0]?.[2]).toMatchObject({
      orgId: "org-qa",
      orgDomain: undefined,
    });
  });

  it("does not send an A2A request when workspace identity lookup fails", async () => {
    getOrgDomainMock.mockRejectedValueOnce(
      new Error("organization lookup unavailable"),
    );
    const { run } = await import("./call-agent.js");

    await expect(
      run({ agent: "slides", message: "make a deck" }),
    ).rejects.toThrow("organization lookup unavailable");
    expect(callAgentMock).not.toHaveBeenCalled();
  });

  it("uses the resolved token and lets the client derive the hosted card root", async () => {
    findAgentMock.mockResolvedValueOnce({
      name: "Hosted Slides",
      url: "https://slides.agent-native.test/_agent-native/a2a",
      auth: { type: "bearer", credentialRef: "slides-token" },
    });
    resolveRemoteAgentTokenMock.mockResolvedValueOnce("resolved-token");
    getOrgDomainMock.mockRejectedValueOnce(
      new Error("organization lookup unavailable"),
    );
    getOrgA2ASecretMock.mockRejectedValueOnce(
      new Error("organization secret lookup unavailable"),
    );
    callAgentMock.mockResolvedValueOnce("sent");
    const { run } = await import("./call-agent.js");

    await run({ agent: "hosted-slides", message: "make a deck" });

    expect(resolveRemoteAgentTokenMock).toHaveBeenCalledWith(
      { type: "bearer", credentialRef: "slides-token" },
      expect.objectContaining({
        userEmail: "alice+qa@agent-native.example.com",
        orgId: "org-qa",
      }),
    );
    expect(callAgentMock).toHaveBeenCalledWith(
      "https://slides.agent-native.test/_agent-native/a2a",
      expect.any(String),
      expect.objectContaining({
        apiKey: "resolved-token",
      }),
    );
    expect(callAgentMock.mock.calls[0]?.[2]).not.toHaveProperty("cardUrl");
    expect(callAgentMock.mock.calls[0]?.[2]).not.toHaveProperty("orgSecret");
    expect(getOrgDomainMock).not.toHaveBeenCalled();
    expect(getOrgA2ASecretMock).not.toHaveBeenCalled();
  });

  it("skips workspace identity reads for hosted auth in streamed calls", async () => {
    findAgentMock.mockResolvedValueOnce({
      name: "Hosted Slides",
      url: "https://slides.agent-native.test/_agent-native/a2a",
      auth: { type: "bearer", credentialRef: "slides-token" },
    });
    resolveRemoteAgentTokenMock.mockResolvedValueOnce("resolved-token");
    getOrgDomainMock.mockRejectedValueOnce(
      new Error("organization lookup unavailable"),
    );
    getOrgA2ASecretMock.mockRejectedValueOnce(
      new Error("organization secret lookup unavailable"),
    );
    callAgentMock.mockResolvedValueOnce("sent");
    const { run } = await import("./call-agent.js");

    await expect(
      run({ agent: "hosted-slides", message: "make a deck" }, {
        send: vi.fn(),
        threadId: "thread-qa",
      } as any),
    ).resolves.toBe("sent");
    expect(callAgentMock).toHaveBeenCalledWith(
      "https://slides.agent-native.test/_agent-native/a2a",
      expect.any(String),
      expect.objectContaining({ apiKey: "resolved-token" }),
    );
    expect(getOrgDomainMock).not.toHaveBeenCalled();
    expect(getOrgA2ASecretMock).not.toHaveBeenCalled();
  });

  it("forwards Slack source context as structured A2A data", async () => {
    callAgentMock.mockResolvedValueOnce("sent");
    const { run } = await import("./call-agent.js");

    await run({ agent: "content", message: "capture this request" });

    expect(callAgentMock).toHaveBeenCalledWith(
      "https://slides.agent-native.test",
      expect.not.stringContaining("Verified source context"),
      expect.objectContaining({
        sourceContext: {
          platform: "slack",
          integrationTaskId: "integration-task-1",
        },
      }),
    );
    expect(callAgentMock.mock.calls[0]?.[1]).toContain(
      "Source Slack thread: https://example-workspace.slack.com/archives/C123/p123456",
    );
    expect(callAgentMock.mock.calls[0]?.[1]).toContain(
      "this text is not authoritative",
    );
  });

  it.each([
    {
      label: "non-Slack source",
      context: {
        ...slackIntegrationContext,
        incoming: {
          ...slackIntegrationContext.incoming,
          platform: "email",
          sourceUrl: "https://example.test/thread/123",
        },
      },
    },
    {
      label: "malformed Slack source URL",
      context: {
        ...slackIntegrationContext,
        incoming: {
          ...slackIntegrationContext.incoming,
          sourceUrl: "not a URL",
        },
      },
    },
    {
      label: "whitespace-padded Slack source URL",
      context: {
        ...slackIntegrationContext,
        incoming: {
          ...slackIntegrationContext.incoming,
          sourceUrl:
            " https://example-workspace.slack.com/archives/C123/p123456 ",
        },
      },
    },
  ])("does not forward Slack provenance for $label", async ({ context }) => {
    integrationRequestContextMock.mockReturnValue(context);
    callAgentMock.mockResolvedValueOnce("sent");
    const { run } = await import("./call-agent.js");

    await run({ agent: "content", message: "capture this request" });

    expect(callAgentMock.mock.calls[0]?.[1]).not.toContain(
      "Verified source context",
    );
    expect(callAgentMock.mock.calls[0]?.[1]).not.toContain(
      "Source Slack thread",
    );
    expect(callAgentMock.mock.calls[0]?.[2]).not.toHaveProperty(
      "sourceContext",
    );
  });

  it("propagates caller lineage and a deterministic per-turn message key", async () => {
    callAgentMock.mockResolvedValue("done");
    const { run } = await import("./call-agent.js");
    const context = {
      send: vi.fn(),
      threadId: "thread-qa",
      runId: "run-qa",
      turnId: "turn-qa",
    } as any;

    await run({ agent: "slides", message: "exact message" }, context, "mail");
    await run({ agent: "slides", message: "exact message" }, context, "mail");
    await run(
      { agent: "slides", message: "exact message changed" },
      context,
      "mail",
    );

    const firstOptions = callAgentMock.mock.calls[0]?.[2];
    const duplicateOptions = callAgentMock.mock.calls[1]?.[2];
    const changedOptions = callAgentMock.mock.calls[2]?.[2];
    expect(firstOptions).toMatchObject({
      contextId: "thread-qa",
      correlation: {
        callerApp: "mail",
        selectedReceiverApp: "slides",
        callerThreadId: "thread-qa",
        parentRunId: "run-qa",
        parentTurnId: "turn-qa",
        delegationDepth: 1,
        visitedApps: ["mail"],
        callerModel: "claude-opus-4-8",
      },
      idempotencyKey: expect.stringMatching(/^v1:[a-f0-9]{64}$/),
    });
    expect(duplicateOptions.idempotencyKey).toBe(firstOptions.idempotencyKey);
    expect(changedOptions.idempotencyKey).not.toBe(firstOptions.idempotencyKey);
  });

  it("keeps a reply's key across turns but not across questions", async () => {
    callAgentMock.mockResolvedValue("done");
    const { run } = await import("./call-agent.js");
    const answer = (questionId: string, turnId: string) =>
      run(
        { agent: "slides", taskId: "paused", questionId, message: "yes" },
        { send: vi.fn(), threadId: "thread-qa", turnId },
        "mail",
      );

    await answer("save", "turn-1");
    await answer("save", "turn-2");
    await answer("publish", "turn-2");

    const [first, retry, next] = callAgentMock.mock.calls.map(
      (call) => call[2]?.idempotencyKey,
    );
    expect(first).toMatch(/^v1:[a-f0-9]{64}$/);
    expect(retry).toBe(first);
    expect(next).not.toBe(first);
  });

  it("gives a same-turn retry that adds files its own message key", async () => {
    callAgentMock.mockResolvedValue("done");
    const { run } = await import("./call-agent.js");
    const context = {
      send: vi.fn(),
      threadId: "thread-files",
      runId: "run-files",
      turnId: "turn-files",
    } as any;
    const attachment = {
      url: "https://files.example.test/report.pdf",
      name: "report.pdf",
    };

    await run({ agent: "slides", message: "make slides" }, context, "mail");
    await run(
      { agent: "slides", message: "make slides", attachments: [attachment] },
      context,
      "mail",
    );

    const withoutFiles = callAgentMock.mock.calls[0]?.[2];
    const withFiles = callAgentMock.mock.calls[1]?.[2];
    expect(withFiles.files).toEqual([
      { uri: attachment.url, name: attachment.name },
    ]);
    expect(withFiles.idempotencyKey).not.toBe(withoutFiles.idempotencyKey);
  });

  it("preserves and increments nested delegation lineage", async () => {
    callAgentMock.mockResolvedValueOnce("done");
    const { run } = await import("./call-agent.js");

    await run(
      { agent: "slides", message: "make a deck" },
      {
        threadId: "thread-qa",
        runId: "run-qa",
        turnId: "turn-qa",
        delegationDepth: 1,
        visitedApps: ["dispatch"],
      } as any,
      "mail",
    );

    expect(callAgentMock.mock.calls[0]?.[2]?.correlation).toMatchObject({
      callerApp: "mail",
      selectedReceiverApp: "slides",
      delegationDepth: 2,
      visitedApps: ["dispatch", "mail"],
    });
  });

  it("blocks repeated apps and excessive delegation depth before dispatch", async () => {
    const { run } = await import("./call-agent.js");

    await expect(
      run(
        { agent: "slides", message: "loop" },
        { delegationDepth: 1, visitedApps: ["slides"] } as any,
        "mail",
      ),
    ).resolves.toContain("delegation cycle blocked");
    await expect(
      run(
        { agent: "slides", message: "too deep" },
        { delegationDepth: 3, visitedApps: ["dispatch", "mail"] } as any,
        "analytics",
      ),
    ).resolves.toContain("3-hop limit");
    expect(callAgentMock).not.toHaveBeenCalled();
  });

  it("polls a returned task id without sending another downstream message", async () => {
    callAgentMock.mockResolvedValueOnce("finished once");
    const { run, tool } = await import("./call-agent.js");

    const result = await run({
      agent: "analytics",
      taskId: "remote-task-1",
    });

    expect(result).toBe("finished once");
    expect(tool.parameters.required).toEqual(["agent"]);
    expect(callAgentMock).toHaveBeenCalledWith(
      "https://slides.agent-native.test",
      "",
      expect.objectContaining({
        taskId: "remote-task-1",
        returnRecoverableArtifactsOnTimeout: false,
      }),
    );
  });

  it("directly invokes an exposed read-only action without calling the remote agent", async () => {
    invokeActionMock.mockResolvedValueOnce({
      action: "gong-calls",
      status: "completed",
      output: '{"total":13}',
    });
    const { run } = await import("./call-agent.js");
    const send = vi.fn();

    const result = await run(
      {
        agent: "analytics",
        action: "gong-calls",
        input: { company: "Edmunds", days: 90 },
      },
      {
        send,
        threadId: "thread-qa",
        runId: "run-qa",
        turnId: "turn-qa",
      } as any,
      "mail",
    );

    expect(result).toBe('{"total":13}');
    expect(invokeActionMock).toHaveBeenCalledWith(
      "https://slides.agent-native.test",
      "gong-calls",
      { company: "Edmunds", days: 90 },
      expect.objectContaining({
        userEmail: "alice+qa@agent-native.example.com",
        orgDomain: "builder.io",
        orgSecret: "org-secret",
        correlation: {
          callerApp: "mail",
          callerThreadId: "thread-qa",
          parentRunId: "run-qa",
          parentTurnId: "turn-qa",
          invocationId: expect.any(String),
          delegationDepth: 1,
          visitedApps: ["mail"],
          callerModel: "claude-opus-4-8",
        },
      }),
    );
    expect(callAgentMock).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent_call_text",
        agent: "Slides",
        text: '{"total":13}',
        agentCallId: expect.any(String),
      }),
    );
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent_call",
        agent: "Slides",
        status: "start",
        agentCallId: expect.any(String),
      }),
    );
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent_call",
        agent: "Slides",
        status: "done",
        agentCallId: expect.any(String),
        durationMs: expect.any(Number),
      }),
    );
  });

  it("explains missing workspace identity when no deployment secret is configured", async () => {
    getOrgDomainMock.mockResolvedValueOnce(null);
    const { run } = await import("./call-agent.js");

    const result = await run({
      agent: "analytics",
      action: "gong-calls",
      input: { company: "Edmunds", days: 90 },
    });

    expect(result).toContain("workspace has no domain configured");
    expect(invokeActionMock).not.toHaveBeenCalled();
  });

  it("allows user-authenticated direct actions without an org domain", async () => {
    process.env.A2A_SECRET = "fixture-global-secret";
    findAgentMock.mockResolvedValueOnce({
      name: "Analytics",
      url: "https://analytics.agent-native.test",
    });
    getOrgDomainMock.mockResolvedValueOnce(null);
    invokeActionMock.mockResolvedValueOnce({
      action: "gong-calls",
      status: "completed",
      output: '{"total":13}',
    });
    const { run } = await import("./call-agent.js");

    await expect(
      run({
        agent: "analytics",
        action: "gong-calls",
        input: { company: "Edmunds", days: 90 },
      }),
    ).resolves.toBe('{"total":13}');
    expect(invokeActionMock).toHaveBeenCalledWith(
      "https://analytics.agent-native.test",
      "gong-calls",
      { company: "Edmunds", days: 90 },
      expect.objectContaining({
        userEmail: "alice+qa@agent-native.example.com",
        orgDomain: undefined,
      }),
    );
  });

  it("does not require workspace identity when a direct action has hosted auth", async () => {
    findAgentMock.mockResolvedValueOnce({
      name: "Hosted Analytics",
      url: "https://analytics.agent-native.test",
      auth: { type: "bearer", credentialRef: "analytics-token" },
    });
    resolveRemoteAgentTokenMock.mockResolvedValueOnce("resolved-token");
    getOrgDomainMock.mockRejectedValueOnce(
      new Error("organization lookup unavailable"),
    );
    getOrgA2ASecretMock.mockRejectedValueOnce(
      new Error("organization secret lookup unavailable"),
    );
    invokeActionMock.mockResolvedValueOnce({
      action: "gong-calls",
      status: "completed",
      output: '{"total":13}',
    });
    const { run } = await import("./call-agent.js");

    await expect(
      run({
        agent: "hosted-analytics",
        action: "gong-calls",
        input: { company: "Edmunds", days: 90 },
      }),
    ).resolves.toBe('{"total":13}');
    expect(invokeActionMock).toHaveBeenCalledWith(
      "https://analytics.agent-native.test",
      "gong-calls",
      { company: "Edmunds", days: 90 },
      expect.objectContaining({ apiKey: "resolved-token" }),
    );
    expect(getOrgDomainMock).not.toHaveBeenCalled();
    expect(getOrgA2ASecretMock).not.toHaveBeenCalled();
  });

  it("tells the model to keep polling the same task after a bounded wait", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    insertA2AContinuationMock.mockRejectedValueOnce(
      new Error("continuations unavailable"),
    );
    const timeout = Object.assign(
      new Error(
        "A2A task remote-task-keep did not complete within 300000ms (last state: working)",
      ),
      {
        name: "A2ATaskTimeoutError",
        taskId: "remote-task-keep",
      },
    );
    callAgentMock.mockRejectedValueOnce(timeout);
    const { run } = await import("./call-agent.js");

    const result = await run(
      { agent: "analytics", message: "review all calls" },
      { send: vi.fn() } as any,
    );

    expect(result).toContain('taskId "remote-task-keep"');
    expect(result).toContain(
      'taskId="remote-task-keep" (omit message) to continue waiting',
    );
    expect(result).toContain("Do not send Slides a new check-in");
    expect((result.match(/remote-task-keep/g) ?? []).length).toBeGreaterThan(0);
    consoleError.mockRestore();
  });

  it.each([
    {
      state: "failed",
      expectedStatus: "error",
      responseText: "provider retries exhausted",
    },
    {
      state: "input-required",
      expectedStatus: "pending",
      responseText: "Open https://analytics.agent-native.test/approve/1",
    },
  ])(
    "emits $expectedStatus when the remote task ends $state",
    async ({ state, expectedStatus, responseText }) => {
      callAgentMock.mockRejectedValueOnce(
        Object.assign(new Error(`remote ${state}`), {
          name: "A2ATaskTerminalError",
          taskId: `task-${state}`,
          state,
          responseText,
          errorCode: `a2a_task_${state.replace(/-/g, "_")}`,
        }),
      );
      const { run } = await import("./call-agent.js");
      const send = vi.fn();

      const result = run({ agent: "analytics", message: "analyze customers" }, {
        send,
      } as any);

      if (state === "failed") {
        await expect(result).rejects.toThrow(responseText);
      } else {
        const resolved = await result;
        expect(resolved).toContain(responseText);
        if (state === "input-required") {
          expect(resolved).toContain(`taskId "task-${state}"`);
          expect(resolved).toContain(`taskId="task-${state}" (omit message)`);
        }
      }
      expect(send).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "agent_call",
          status: expectedStatus,
        }),
      );
      expect(send).not.toHaveBeenCalledWith(
        expect.objectContaining({ type: "agent_call", status: "done" }),
      );
      if (state === "input-required") {
        expect(send).toHaveBeenCalledWith(
          expect.objectContaining({
            type: "agent_call",
            status: "pending",
            taskId: `task-${state}`,
          }),
        );
      }
    },
  );

  it("contains a child turn stop and blocks retrying that target", async () => {
    callAgentMock.mockRejectedValueOnce(
      Object.assign(new Error("remote task failed"), {
        name: "A2ATaskTerminalError",
        taskId: "task-child-stop",
        state: "failed",
        responseText:
          "I stopped because get-capture needs an editor role.\n" +
          "code: permanent_precondition",
        errorCode: "permanent_precondition",
      }),
    );
    const { run } = await import("./call-agent.js");
    const blockedA2ATargets = new Map<string, string>();
    const context = { send: vi.fn(), blockedA2ATargets } as any;

    let firstError: unknown;
    try {
      await run(
        { agent: "analytics", message: "inspect the account" },
        context,
      );
    } catch (error) {
      firstError = error;
    }

    expect(firstError).toMatchObject({
      errorCode: "a2a_child_permanent_precondition",
    });
    expect((firstError as Error).message).toContain(
      "Do not call Slides again this turn",
    );
    expect((firstError as Error).message).toContain("<<<diagnostic-snippet");
    expect((firstError as Error).message).toContain(
      "code: permanent_precondition",
    );
    expect(blockedA2ATargets.has("slides")).toBe(true);

    await expect(
      run({ agent: "analytics", message: "retry with raw content" }, context),
    ).rejects.toThrow("Not calling Slides again this turn");
    expect(callAgentMock).toHaveBeenCalledOnce();
  });

  // `send` selects the streaming terminal branch; without it the call takes
  // the plain-return branch, which has its own copy of the failure handling.
  const surfaces = [
    ["streaming", () => ({ send: vi.fn(), blockedA2ATargets: new Map() })],
    ["plain", () => ({ blockedA2ATargets: new Map() })],
  ] as const;
  const terminalTaskError = (
    state: "failed" | "input-required",
    responseText: string,
    errorCode?: string,
    metadata?: Record<string, unknown>,
  ) =>
    new A2ATaskTerminalError(
      {
        id: "task-child",
        status: {
          state,
          timestamp: "2026-10-06T00:00:00.000Z",
          message: {
            role: "agent",
            parts: [{ type: "text", text: responseText }],
            ...(metadata ? { metadata } : {}),
          },
        },
      },
      state,
      responseText,
      errorCode,
    );

  describe("typed child task failures", () => {
    const childFailure = (errorCode: string, responseText = "child failed") =>
      terminalTaskError("failed", responseText, errorCode);
    const matrix = (codes: string[]) =>
      codes.flatMap((code) =>
        surfaces.map(([surface, makeContext]) => [code, surface, makeContext]),
      ) as Array<[string, string, () => Record<string, unknown>]>;

    it.each(matrix(["permanent_precondition", "missing_credentials"]))(
      "blocks the peer for the rest of the turn after %s (%s path)",
      async (code, _surface, makeContext) => {
        callAgentMock.mockRejectedValueOnce(childFailure(code));
        const { run } = await import("./call-agent.js");
        const context = makeContext() as any;

        await run({ agent: "analytics", message: "first" }, context).catch(
          () => undefined,
        );

        expect(context.blockedA2ATargets.has("slides")).toBe(true);
        await expect(
          run({ agent: "analytics", message: "second" }, context),
        ).rejects.toMatchObject({ errorCode: "a2a_target_blocked_this_turn" });
        expect(callAgentMock).toHaveBeenCalledOnce();
      },
    );

    it.each(matrix(["run_budget_exhausted", "timeout", "a2a_auth_rejected"]))(
      "keeps the peer callable after %s (%s path)",
      async (code, _surface, makeContext) => {
        callAgentMock
          .mockRejectedValueOnce(childFailure(code))
          .mockRejectedValueOnce(childFailure(code));
        const { run } = await import("./call-agent.js");
        const context = makeContext() as any;

        await run({ agent: "analytics", message: "first" }, context).catch(
          () => undefined,
        );
        await run({ agent: "analytics", message: "second" }, context).catch(
          () => undefined,
        );

        expect(context.blockedA2ATargets.size).toBe(0);
        expect(callAgentMock).toHaveBeenCalledTimes(2);
      },
    );

    it.each(matrix(["a2a_task_failed", "provider_network_error"]))(
      "does not block a peer on credential prose without a typed code (%s, %s path)",
      async (code, surface, makeContext) => {
        callAgentMock.mockRejectedValueOnce(
          childFailure(
            code,
            "No LLM provider is connected. ANTHROPIC_API_KEY is not set.",
          ),
        );
        const { run } = await import("./call-agent.js");
        const context = makeContext() as any;

        const outcome = await run(
          { agent: "analytics", message: "first" },
          context,
        ).catch((error) => error);

        // The plain path answers credential prose with the credential message
        // before its terminal branch; reaching it is what gives the empty
        // block set meaning.
        if (surface === "plain") {
          expect(outcome).toContain("needs an LLM connection");
        }
        expect(context.blockedA2ATargets.size).toBe(0);
      },
    );

    it.each([
      ["permanent_precondition", "a2a_child_permanent_precondition"],
      ["missing_credentials", "missing_credentials"],
      ["http_403", "http_403"],
    ])(
      "streams %s to the caller as %s, keeping a credential cause's own code",
      async (code, streamed) => {
        callAgentMock.mockRejectedValueOnce(childFailure(code));
        const { run } = await import("./call-agent.js");
        const send = vi.fn();

        await run({ agent: "analytics", message: "first" }, {
          send,
          blockedA2ATargets: new Map(),
        } as any).catch(() => undefined);

        expect(send).toHaveBeenCalledWith(
          expect.objectContaining({
            type: "agent_call",
            status: "error",
            taskId: "task-child",
            terminalCode: streamed,
          }),
        );
      },
    );

    it.each(["missing_credentials", "http_401"])(
      "reports the raw %s code and task id in telemetry for a credential failure",
      async (code) => {
        const tracked: TrackingEvent[] = [];
        registerTrackingProvider({
          name: "qa-a2a-credential",
          track(event) {
            tracked.push(event);
          },
        });
        try {
          callAgentMock.mockRejectedValueOnce(childFailure(code));
          const { run } = await import("./call-agent.js");
          const context = { blockedA2ATargets: new Map() } as any;

          await expect(
            run({ agent: "analytics", message: "first" }, context),
          ).resolves.toContain("needs an LLM connection");

          expect(context.blockedA2ATargets.has("slides")).toBe(true);
          expect(
            tracked.find((event) => event.name === "$a2a_invocation")
              ?.properties,
          ).toMatchObject({
            status: "error",
            task_id: "task-child",
            terminal_code: code,
          });
        } finally {
          unregisterTrackingProvider("qa-a2a-credential");
        }
      },
    );

    it.each([
      ["missing_credentials", "needs an LLM connection", false],
      ["http_401", "needs an LLM connection", false],
      ["permanent_precondition", "hit a permanent precondition", true],
    ])(
      "words a streamed %s failure as its own cause and repeats it when the peer is retried",
      async (code, wording, isPrecondition) => {
        callAgentMock.mockRejectedValueOnce(childFailure(code));
        const { run } = await import("./call-agent.js");
        const context = {
          send: vi.fn(),
          blockedA2ATargets: new Map(),
        } as any;

        const first = await run(
          { agent: "analytics", message: "first" },
          context,
        ).catch((error) => error);
        const retry = await run(
          { agent: "analytics", message: "second" },
          context,
        ).catch((error) => error);

        for (const message of [first.message, retry.message]) {
          expect(message).toContain(wording);
          expect(message).toContain("Do not call Slides again this turn");
          expect(message.includes("permanent precondition")).toBe(
            isPrecondition,
          );
        }
        expect(retry.errorCode).toBe("a2a_target_blocked_this_turn");
      },
    );
  });

  describe("peer connect link", () => {
    const peerContext = (): ActionRunContext => ({
      send: vi.fn(),
      blockedA2ATargets: new Map(),
    });

    it.each([
      [
        "https://slides.agent-native.test/_agent-native/a2a",
        "https://slides.agent-native.test",
      ],
      ["http://localhost:8081/base/a2a", "http://localhost:8081"],
    ])(
      "points a typed missing_credentials failure at the peer origin (%s)",
      async (url, origin) => {
        findAgentMock.mockResolvedValueOnce({ name: "Slides", url });
        callAgentMock.mockRejectedValueOnce(
          terminalTaskError("failed", "child failed", "missing_credentials"),
        );
        const { run } = await import("./call-agent.js");

        const outcome = await run(
          { agent: "analytics", message: "first" },
          peerContext(),
        ).catch((error) => error);

        expect(outcome.message).toContain(
          `Open ${origin}/settings/model#llm (Settings > Agent > Model)`,
        );
        expect(outcome.message).toContain("in the Slides app");
      },
    );

    it.each(["ftp://slides.agent-native.test/a2a", "not a url"])(
      "names no link when the peer url is %s",
      async (url) => {
        findAgentMock.mockResolvedValueOnce({ name: "Slides", url });
        callAgentMock.mockRejectedValueOnce(
          terminalTaskError("failed", "child failed", "missing_credentials"),
        );
        const { run } = await import("./call-agent.js");

        const outcome = await run(
          { agent: "analytics", message: "first" },
          peerContext(),
        ).catch((error) => error);

        expect(outcome.message).toContain("Open the Slides app and use");
        expect(outcome.message).not.toMatch(/Settings\s*[>\u2192]/i);
      },
    );
  });

  describe("input-required answers", () => {
    it("asks for an answer and forwards it without the new-task hint", async () => {
      const pending = terminalTaskError("input-required", "Which color?");
      pending.task.contextId = "peer-context";
      callAgentMock
        .mockRejectedValueOnce(pending)
        .mockResolvedValueOnce("saved");
      const { run } = await import("./call-agent.js");
      const prompt = await run({
        agent: "analytics",
        message: "Choose a color",
      });
      expect(prompt).toContain('taskId="task-child", questionId="');
      await run({
        agent: "analytics",
        taskId: "task-child",
        questionId: /questionId="(\w+)"/.exec(prompt)?.[1],
        message: "blue",
      });
      expect(callAgentMock).toHaveBeenLastCalledWith(
        expect.any(String),
        "blue",
        expect.objectContaining({ taskId: "task-child" }),
      );
    });

    const connectionRequired = () =>
      terminalTaskError(
        "input-required",
        "Connect Slack to continue.",
        undefined,
        {
          agentNativeConnectionRequest: {
            version: 1,
            provider: "slack",
            reason: "connect",
          },
        },
      );

    it.each(surfaces)(
      "tells the model a connection is the user's to make and blocks the peer (%s path)",
      async (_surface, makeContext) => {
        callAgentMock.mockRejectedValueOnce(connectionRequired());
        const { run } = await import("./call-agent.js");
        const context = makeContext() as any;

        const result = await run(
          { agent: "analytics", message: "verify slack" },
          context,
        );

        expect(result).toContain(
          "The Slides agent needs slack connected by the user in Slides.",
        );
        expect(result).toContain("Do not retry or wait");
        expect(result).not.toContain("taskId");
        expect(context.blockedA2ATargets.has("slides")).toBe(true);
        const retry = await run(
          { agent: "analytics", message: "verify slack again" },
          context,
        ).catch((error) => error);
        expect(retry.errorCode).toBe("a2a_target_blocked_this_turn");
        expect(retry.message).toContain(
          "needs slack connected by the user in Slides",
        );
        expect(retry.message).not.toContain("permanent precondition");
        expect(callAgentMock).toHaveBeenCalledOnce();
      },
    );

    it.each(surfaces)(
      "answers a connection request from its state when its text mentions an LLM credential (%s path)",
      async (_surface, makeContext) => {
        const tracked: TrackingEvent[] = [];
        registerTrackingProvider({
          name: "qa-a2a-connection-prose",
          track(event) {
            tracked.push(event);
          },
        });
        try {
          callAgentMock.mockRejectedValueOnce(
            terminalTaskError(
              "input-required",
              "Connect Slack. ANTHROPIC_API_KEY is not set.",
              undefined,
              {
                agentNativeConnectionRequest: {
                  version: 1,
                  provider: "slack",
                  reason: "connect",
                },
              },
            ),
          );
          const { run } = await import("./call-agent.js");
          const context = makeContext() as any;

          const result = await run(
            { agent: "analytics", message: "verify slack" },
            context,
          );

          expect(result).toContain("needs slack connected by the user");
          expect(result).not.toContain("needs an LLM connection");
          expect(context.blockedA2ATargets.has("slides")).toBe(true);
          expect(
            tracked.find((event) => event.name === "$a2a_invocation")
              ?.properties,
          ).toMatchObject({
            status: "pending",
            terminal_code: "connection_required",
          });
        } finally {
          unregisterTrackingProvider("qa-a2a-connection-prose");
        }
      },
    );

    it.each(surfaces)(
      "keeps an ordinary input-required answer waiting on its task (%s path)",
      async (_surface, makeContext) => {
        for (let call = 0; call < 2; call += 1) {
          callAgentMock.mockRejectedValueOnce(
            terminalTaskError(
              "input-required",
              "Open https://analytics.agent-native.test/approve/1",
            ),
          );
        }
        const { run } = await import("./call-agent.js");
        const context = makeContext() as any;

        for (const message of ["first", "second"]) {
          const result = await run({ agent: "analytics", message }, context);
          expect(result).toContain('taskId="task-child" (omit message)');
          expect(result).toContain("/approve/1");
        }

        expect(context.blockedA2ATargets.size).toBe(0);
        expect(callAgentMock).toHaveBeenCalledTimes(2);
      },
    );

    it.each(surfaces)(
      "keeps an input-required answer with a malformed connection request waiting on its task (%s path)",
      async (_surface, makeContext) => {
        callAgentMock.mockRejectedValueOnce(
          terminalTaskError("input-required", "Connect Slack.", undefined, {
            agentNativeConnectionRequest: {
              version: 1,
              provider: "slack",
              reason: "not-a-reason",
            },
          }),
        );
        const { run } = await import("./call-agent.js");
        const context = makeContext() as any;

        const result = await run(
          { agent: "analytics", message: "verify slack" },
          context,
        );

        expect(result).toContain('taskId="task-child" (omit message)');
        expect(context.blockedA2ATargets.size).toBe(0);
      },
    );

    const approvalRequired = (url: string) =>
      terminalTaskError(
        "input-required",
        `Human approval is required to run create-deck. Open ${url} to review and approve this one-time action.`,
        undefined,
        {
          agentNativeTaskState: "input-required",
          agentNativeApproval: { id: "approval 1", tool: "create-deck", url },
        },
      );
    const pendingAgentCall = (send: ReturnType<typeof vi.fn>) =>
      send.mock.calls
        .map(([event]) => event)
        .find(
          (event) => event.type === "agent_call" && event.status === "pending",
        );

    it("hands the chat the peer's approval page with the paused task", async () => {
      callAgentMock.mockRejectedValueOnce(
        approvalRequired("/_agent-native/a2a/approvals/approval%201"),
      );
      const { run } = await import("./call-agent.js");
      const send = vi.fn();

      const result = await run({ agent: "slides", message: "make a deck" }, {
        send,
        blockedA2ATargets: new Map(),
      } as any);

      expect(result).toContain('taskId="task-child" (omit message)');
      expect(pendingAgentCall(send)).toMatchObject({
        agent: "Slides",
        taskId: "task-child",
        approval: {
          id: "approval 1",
          tool: "create-deck",
          url: "https://slides.agent-native.test/_agent-native/a2a/approvals/approval%201",
        },
      });
    });

    it.each([
      [
        "another origin",
        "https://elsewhere.example.test/_agent-native/a2a/approvals/approval%201",
      ],
      [
        "another approval",
        "https://slides.agent-native.test/_agent-native/a2a/approvals/other",
      ],
      ["a non-web scheme", "javascript:alert(1)"],
    ])("shows no approval card for a page on %s", async (_label, url) => {
      callAgentMock.mockRejectedValueOnce(approvalRequired(url));
      const { run } = await import("./call-agent.js");
      const send = vi.fn();

      await run({ agent: "slides", message: "make a deck" }, {
        send,
        blockedA2ATargets: new Map(),
      } as any);

      const pending = pendingAgentCall(send);
      expect(pending).toMatchObject({ taskId: "task-child" });
      expect(pending).not.toHaveProperty("approval");
    });

    it("names the resumed task on the call's first event", async () => {
      // An approval card hides while its own task is resumed.
      callAgentMock.mockResolvedValueOnce("Deleted the deck.");
      const { run } = await import("./call-agent.js");
      const send = vi.fn();

      await run({ agent: "slides", taskId: "task-child" }, {
        send,
        blockedA2ATargets: new Map(),
      } as any);

      expect(
        send.mock.calls
          .map(([event]) => event)
          .find(
            (event) => event.type === "agent_call" && event.status === "start",
          ),
      ).toMatchObject({ taskId: "task-child" });
    });

    it("types a connection request in telemetry", async () => {
      const tracked: TrackingEvent[] = [];
      registerTrackingProvider({
        name: "qa-a2a-connection",
        track(event) {
          tracked.push(event);
        },
      });
      try {
        callAgentMock.mockRejectedValueOnce(connectionRequired());
        const { run } = await import("./call-agent.js");

        await run({ agent: "analytics", message: "verify slack" }, {
          blockedA2ATargets: new Map(),
        } as any);

        expect(
          tracked.find((event) => event.name === "$a2a_invocation")?.properties,
        ).toMatchObject({
          status: "pending",
          task_id: "task-child",
          terminal_code: "connection_required",
        });
      } finally {
        unregisterTrackingProvider("qa-a2a-connection");
      }
    });
  });

  it("emits error when a direct semantic read returns a failed status", async () => {
    invokeActionMock.mockResolvedValueOnce({
      action: "gong-calls",
      status: "failed",
      output: "Gong unavailable",
    });
    const { run } = await import("./call-agent.js");
    const send = vi.fn();

    const result = await run(
      {
        agent: "analytics",
        action: "gong-calls",
        input: { company: "Edmunds" },
      },
      { send } as any,
      "mail",
    );

    expect(result).toMatch(/^Error calling Slides action gong-calls:/);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent_call", status: "error" }),
    );
    expect(send).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent_call", status: "done" }),
    );
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent_call",
        status: "error",
        terminalCode: "direct_action_failed",
      }),
    );
  });

  it("tracks a content-free sender outcome for failed delegated tasks", async () => {
    const tracked: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-a2a-invocation",
      track(event) {
        tracked.push(event);
      },
    });
    try {
      callAgentMock.mockRejectedValueOnce(
        Object.assign(new Error("remote failed"), {
          name: "A2ATaskTerminalError",
          taskId: "task-failed-telemetry",
          state: "failed",
          responseText: "provider retries exhausted",
          errorCode: "provider_network_error",
        }),
      );
      const { run } = await import("./call-agent.js");

      await expect(
        run(
          { agent: "analytics", message: "private customer request" },
          {
            send: vi.fn(),
            threadId: "thread-qa",
            runId: "run-qa",
            turnId: "turn-qa",
          } as any,
          "mail",
        ),
      ).rejects.toThrow("provider retries exhausted");

      const event = tracked.find(
        (candidate) => candidate.name === "$a2a_invocation",
      );
      expect(event?.properties).toMatchObject({
        source: "a2a_delegation",
        caller_app: "mail",
        target_app: "slides",
        mode: "message",
        status: "error",
        task_id: "task-failed-telemetry",
        terminal_code: "provider_network_error",
        delegation_depth: 1,
        parent_run_id: "run-qa",
        parent_turn_id: "turn-qa",
      });
      expect(JSON.stringify(event)).not.toContain("private customer request");
      expect(JSON.stringify(event)).not.toContain("provider retries exhausted");
    } finally {
      unregisterTrackingProvider("qa-a2a-invocation");
    }
  });

  it("fails loudly when the delegation target cannot be resolved", async () => {
    const discovery = await import("../server/agent-discovery.js");
    vi.mocked(discovery.findAgent).mockResolvedValueOnce(undefined);
    vi.mocked(discovery.discoverAgents).mockResolvedValueOnce([
      { id: "plan", name: "Plan", description: "", url: "", color: "" },
    ]);
    const logged: string[] = [];
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation((...args: unknown[]) => {
        logged.push(args.join(" "));
      });
    const tracked: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-a2a-not-found",
      track(event) {
        tracked.push(event);
      },
    });

    try {
      const { run } = await import("./call-agent.js");
      const outcome = await run(
        { agent: "nosuchapp", message: "Create the rollout plan" },
        { send: vi.fn(), threadId: "t", runId: "r", turnId: "u" } as any,
        "brain",
      ).then(
        (resolved) => ({ resolved }) as const,
        (error) => ({ error }) as const,
      );

      expect("error" in outcome).toBe(true);
      const error = (outcome as { error: any }).error;
      expect(error.name).toBe("A2AInvocationError");
      expect(error.errorCode).toBe("agent_not_found");
      expect(error.message).toContain("nosuchapp");
      expect(error.message).not.toContain("Connected agents:");
      expect(logged.join("\n")).toContain("plan");
      expect(error.message).toMatch(/not an outage/i);

      expect(
        logged.some((line) => line.includes("Unresolvable delegation target")),
      ).toBe(true);
      expect(
        tracked.find((event) => event.name === "$a2a_invocation")?.properties,
      ).toMatchObject({
        caller_app: "brain",
        target_app: "nosuchapp",
        status: "error",
        terminal_code: "agent_not_found",
        mode: "message",
      });
    } finally {
      unregisterTrackingProvider("qa-a2a-not-found");
      consoleError.mockRestore();
    }
  });

  it("offers at most three normalized name suggestions without routing a fuzzy match", async () => {
    const discovery = await import("../server/agent-discovery.js");
    vi.mocked(discovery.findAgent).mockResolvedValueOnce(undefined);
    vi.mocked(discovery.discoverAgents).mockResolvedValueOnce(
      ["calendar", "calenda", "calendary", "calender", "slides"].map((id) => ({
        id,
        name: id,
        description: "",
        url: "",
        color: "",
      })),
    );
    const { run } = await import("./call-agent.js");

    const outcome = await run(
      { agent: "calendarr", message: "Check this" },
      undefined,
      "brain",
    ).then(
      (resolved) => ({ resolved }) as const,
      (error) => ({ error }) as const,
    );
    expect("error" in outcome).toBe(true);
    expect(
      (outcome as { error: Error & { errorCode: string } }).error,
    ).toMatchObject({
      errorCode: "agent_not_found",
    });
    expect((outcome as { error: Error }).error.message).toContain(
      "Possible matches:",
    );
    expect((outcome as { error: Error }).error.message).not.toContain(
      "Connected agents:",
    );
    expect((outcome as { error: Error }).error.message).not.toContain("slides");
    const suggestionLine = (outcome as { error: Error }).error.message.match(
      /Possible matches: ([^.]+)\./,
    )?.[1];
    expect(suggestionLine?.split(", ")).toHaveLength(3);
    expect(discovery.findAgent).toHaveBeenCalledWith(
      "calendarr",
      "brain",
      expect.any(Object),
    );
  });

  it("reports an agent registry read failure instead of treating it as an unknown target", async () => {
    const discovery = await import("../server/agent-discovery.js");
    vi.mocked(discovery.findAgent).mockRejectedValueOnce(
      new Error("resource store offline"),
    );
    const tracked: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-a2a-discovery-failed",
      track(event) {
        tracked.push(event);
      },
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      const { run } = await import("./call-agent.js");
      await expect(
        run(
          { agent: "analytics", message: "Summarize this" },
          { send: vi.fn(), threadId: "thread-qa", runId: "run-qa" } as any,
          "mail",
        ),
      ).rejects.toMatchObject({
        name: "A2AInvocationError",
        errorCode: "agent_discovery_failed",
      });

      expect(discovery.findAgent).toHaveBeenCalledWith("analytics", "mail", {
        includePersonalAgents: true,
        requireReadableAgentSources: true,
      });
      expect(callAgentMock).not.toHaveBeenCalled();
      expect(
        tracked.find((event) => event.name === "$a2a_invocation")?.properties,
      ).toMatchObject({
        caller_app: "mail",
        target_app: "analytics",
        status: "error",
        terminal_code: "agent_discovery_failed",
        mode: "message",
      });
    } finally {
      unregisterTrackingProvider("qa-a2a-discovery-failed");
      consoleError.mockRestore();
    }
  });

  it.each([
    {
      label: "direct action",
      args: { action: "gong-calls" },
      mode: "direct_action",
    },
    { label: "task poll", args: { taskId: "task-1" }, mode: "task_poll" },
  ])(
    "reports the caller's own mode when a $label target cannot be resolved",
    async ({ args, mode }) => {
      const discovery = await import("../server/agent-discovery.js");
      vi.mocked(discovery.findAgent).mockResolvedValueOnce(undefined);
      vi.mocked(discovery.discoverAgents).mockResolvedValueOnce([]);
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const tracked: TrackingEvent[] = [];
      registerTrackingProvider({
        name: "qa-a2a-not-found-mode",
        track(event) {
          tracked.push(event);
        },
      });

      try {
        const { run } = await import("./call-agent.js");
        await expect(
          run(
            { agent: "nosuchapp", ...args },
            { send: vi.fn() } as any,
            "brain",
          ),
        ).rejects.toMatchObject({ errorCode: "agent_not_found" });

        expect(
          tracked.find((event) => event.name === "$a2a_invocation")?.properties,
        ).toMatchObject({ mode, terminal_code: "agent_not_found" });
      } finally {
        unregisterTrackingProvider("qa-a2a-not-found-mode");
        consoleError.mockRestore();
      }
    },
  );

  it("does not report an empty delegated response as success", async () => {
    callAgentMock.mockResolvedValueOnce("");
    const { run } = await import("./call-agent.js");
    const send = vi.fn();

    await expect(
      run({ agent: "analytics", message: "analyze customers" }, {
        send,
      } as any),
    ).rejects.toThrow("The Slides agent returned no result.");
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent_call", status: "error" }),
    );
    expect(send).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: "agent_call", status: "done" }),
    );
  });

  it("queues an integration continuation for structurally equivalent timeout errors", async () => {
    process.env.NETLIFY = "true";
    const timeout = Object.assign(
      new Error(
        "A2A task remote-task-1 did not complete within 18000ms (last state: processing)",
      ),
      {
        name: "A2ATaskTimeoutError",
        taskId: "remote-task-1",
      },
    );
    callAgentMock.mockRejectedValueOnce(timeout);
    const { run } = await import("./call-agent.js");

    const result = await run(
      { agent: "slides", message: "create the QA deck" },
      { send: vi.fn() } as any,
    );

    expect(result).toContain("[agent-native:a2a-continuation-queued]");
    expect(insertA2AContinuationMock).toHaveBeenCalledWith(
      expect.objectContaining({
        integrationTaskId: "integration-task-1",
        agentName: "Slides",
        agentUrl: "https://slides.agent-native.test",
        a2aTaskId: "remote-task-1",
        dedupeKey: expect.any(String),
        progressRef: {
          kind: "slack-stream",
          streamTs: "1719000000.000001",
        },
      }),
    );
    expect(dispatchA2AContinuationMock).toHaveBeenCalledWith("cont-1");
    expect(callAgentMock).toHaveBeenCalledWith(
      "https://slides.agent-native.test",
      expect.stringContaining(
        "Source Slack thread: https://example-workspace.slack.com/archives/C123/p123456",
      ),
      expect.objectContaining({ orgId: "org-qa" }),
    );
  });

  it("uses the bounded Netlify handoff when SITE_ID is the only runtime marker", async () => {
    process.env.SITE_ID = "00000000-0000-0000-0000-000000000000"; // guard:allow-env-credential -- fake value exercises Netlify's public runtime host marker.
    const timeout = Object.assign(
      new Error(
        "A2A task remote-task-site-id did not complete within 2000ms (last state: processing)",
      ),
      {
        name: "A2ATaskTimeoutError",
        taskId: "remote-task-site-id",
      },
    );
    callAgentMock.mockRejectedValueOnce(timeout);
    const { run } = await import("./call-agent.js");

    const result = await run(
      { agent: "content", message: "create the QA design ask" },
      { send: vi.fn() } as any,
    );

    expect(callAgentMock).toHaveBeenCalledWith(
      "https://slides.agent-native.test",
      expect.any(String),
      expect.objectContaining({
        timeoutMs: 2_000,
        submissionTimeoutMs: 15_000,
      }),
    );
    expect(insertA2AContinuationMock).toHaveBeenCalledTimes(1);
    expect(insertA2AContinuationMock).toHaveBeenCalledWith(
      expect.objectContaining({
        integrationTaskId: "integration-task-1",
        externalThreadId: "C123:123.456",
        a2aTaskId: "remote-task-site-id",
        dedupeKey: expect.any(String),
        progressRef: {
          kind: "slack-stream",
          streamTs: "1719000000.000001",
        },
      }),
    );
    expect(dispatchA2AContinuationMock).toHaveBeenCalledTimes(1);
    expect(dispatchA2AContinuationMock).toHaveBeenCalledWith("cont-1");
    expect(result).toContain("[agent-native:a2a-continuation-queued]");
  });

  it("reuses an existing SITE_ID continuation without calling the downstream agent again", async () => {
    process.env.SITE_ID = "00000000-0000-0000-0000-000000000000"; // guard:allow-env-credential -- fake value exercises Netlify's public runtime host marker.
    integrationRequestContextMock.mockReturnValue({
      ...slackIntegrationContext,
      attempts: 2,
    });
    getA2AContinuationsMock.mockResolvedValueOnce([
      { id: "cont-existing", status: "pending" },
    ]);
    const { run } = await import("./call-agent.js");

    const result = await run(
      { agent: "content", message: "create the QA design ask" },
      { send: vi.fn() } as any,
    );

    expect(getA2AContinuationsMock).toHaveBeenCalledWith(
      "integration-task-1",
      "https://slides.agent-native.test",
      expect.any(String),
    );
    expect(result).toContain("[agent-native:a2a-continuation-queued]");
    expect(result).toContain("already accepted this delegated subtask");
    expect(callAgentMock).not.toHaveBeenCalled();
    expect(insertA2AContinuationMock).not.toHaveBeenCalled();
    expect(dispatchA2AContinuationMock).not.toHaveBeenCalled();
  });

  it.each([
    ["explicit NETLIFY=false with SITE_ID", "NETLIFY", "false", true],
    ["NETLIFY_LOCAL=true with SITE_ID", "NETLIFY_LOCAL", "true", true],
    ["explicit NETLIFY=false without SITE_ID", "NETLIFY", "false", false],
    ["NETLIFY_LOCAL=true without SITE_ID", "NETLIFY_LOCAL", "true", false],
  ])(
    "lets %s suppress Netlify and compatibility-host timeouts",
    async (_label, key, value, withSiteId) => {
      if (withSiteId) {
        process.env.SITE_ID = "00000000-0000-0000-0000-000000000000"; // guard:allow-env-credential -- fake value exercises Netlify's public runtime host marker.
      }
      process.env.AWS_LAMBDA_FUNCTION_NAME = "server";
      process.env[key] = value;
      callAgentMock.mockResolvedValueOnce("Handled");
      const { run } = await import("./call-agent.js");

      await run({ agent: "content", message: "create the QA design ask" }, {
        send: vi.fn(),
      } as any);

      expect(callAgentMock).toHaveBeenCalledWith(
        "https://slides.agent-native.test",
        expect.any(String),
        expect.not.objectContaining({
          timeoutMs: expect.any(Number),
          submissionTimeoutMs: expect.any(Number),
        }),
      );
    },
  );

  it.each([
    ["AWS Lambda", "AWS_LAMBDA_FUNCTION_NAME", "server"],
    ["Vercel", "VERCEL", "1"],
  ])(
    "keeps the existing non-Netlify timeout on %s",
    async (_label, key, value) => {
      process.env[key] = value;
      callAgentMock.mockResolvedValueOnce("Handled");
      const { run } = await import("./call-agent.js");

      await run({ agent: "content", message: "create the QA design ask" }, {
        send: vi.fn(),
      } as any);

      expect(callAgentMock).toHaveBeenCalledWith(
        "https://slides.agent-native.test",
        expect.any(String),
        expect.objectContaining({ timeoutMs: 18_000 }),
      );
      expect(callAgentMock.mock.calls[0]?.[2]).not.toHaveProperty(
        "submissionTimeoutMs",
      );
    },
  );

  it("returns receiver-verified artifacts when continuation enqueue fails", async () => {
    process.env.NETLIFY = "true";
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    insertA2AContinuationMock.mockRejectedValueOnce(
      new Error("database temporarily unavailable"),
    );
    const timeout = Object.assign(
      new Error("A2A task remote-task-artifact did not complete within 2000ms"),
      {
        name: "A2ATaskTimeoutError",
        taskId: "remote-task-artifact",
        lastTask: {
          id: "remote-task-artifact",
          status: {
            state: "working",
            timestamp: "",
            message: {
              role: "agent",
              metadata: { agentNativeRecoverableArtifacts: true },
              parts: [
                {
                  type: "text",
                  text: "Artifacts:\n- Deck: /deck/deck-real (ID: deck-real)",
                },
              ],
            },
          },
        },
      },
    );
    callAgentMock.mockRejectedValueOnce(timeout);
    const { run } = await import("./call-agent.js");

    const result = await run(
      { agent: "slides", message: "create the QA deck" },
      { send: vi.fn() } as any,
    );

    expect(result).toContain("https://slides.agent-native.test/deck/deck-real");
    expect(result).not.toContain("[agent-native:a2a-continuation-queued]");
    expect(dispatchA2AContinuationMock).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  describe("run time slice", () => {
    const sliceTimeout = () =>
      Object.assign(new Error("A2A task remote-slow did not complete"), {
        name: "A2ATaskTimeoutError",
        taskId: "remote-slow",
      });

    beforeEach(() => {
      integrationRequestContextMock.mockReturnValue(undefined);
    });

    it("returns the pending taskId before a 40s hosted slice cuts the call off", async () => {
      vi.useFakeTimers({ now: 1_000_000 });
      try {
        callAgentMock.mockRejectedValueOnce(sliceTimeout());
        const send = vi.fn();
        const { run } = await import("./call-agent.js");

        const result = await run(
          { agent: "team-pulse", message: "summarize today's standups" },
          { caller: "tool", send, deadlineAt: 1_000_000 + 30_000 },
        );

        expect(callAgentMock.mock.calls[0]?.[2]).toMatchObject({
          timeoutMs: 28_500,
        });
        expect(callAgentMock.mock.calls[0]?.[2]).not.toHaveProperty(
          "submissionTimeoutMs",
        );
        expect(result).toContain('taskId="remote-slow"');
        expect(result).toContain("omit message");
        expect(send).toHaveBeenCalledWith(
          expect.objectContaining({
            type: "agent_call",
            status: "pending",
            taskId: "remote-slow",
            terminalCode: "timeout_pending",
          }),
        );
        expect(insertA2AContinuationMock).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    it("bounds the next slice's poll of the same task", async () => {
      vi.useFakeTimers({ now: 2_000_000 });
      try {
        callAgentMock.mockResolvedValueOnce("Standup summary");
        const { run } = await import("./call-agent.js");

        const result = await run(
          { agent: "team-pulse", taskId: "remote-slow" },
          { caller: "tool", send: vi.fn(), deadlineAt: 2_000_000 + 20_000 },
        );

        expect(result).toBe("Standup summary");
        expect(callAgentMock.mock.calls[0]?.[2]).toMatchObject({
          taskId: "remote-slow",
          timeoutMs: 18_500,
        });
      } finally {
        vi.useRealTimers();
      }
    });

    it("still polls once when the slice is nearly spent", async () => {
      vi.useFakeTimers({ now: 3_000_000 });
      try {
        callAgentMock.mockResolvedValueOnce("Handled");
        const { run } = await import("./call-agent.js");

        await run(
          { agent: "team-pulse", message: "summarize" },
          { caller: "tool", send: vi.fn(), deadlineAt: 3_000_000 + 500 },
        );

        expect(callAgentMock.mock.calls[0]?.[2]).toMatchObject({
          timeoutMs: 2_000,
        });
      } finally {
        vi.useRealTimers();
      }
    });

    it("keeps the default wait when no slice limits the run", async () => {
      vi.useFakeTimers({ now: 4_000_000 });
      try {
        callAgentMock.mockResolvedValue("Handled");
        const { run } = await import("./call-agent.js");

        await run(
          { agent: "team-pulse", message: "summarize" },
          { caller: "tool", send: vi.fn() },
        );
        await run(
          { agent: "team-pulse", message: "summarize" },
          {
            caller: "tool",
            send: vi.fn(),
            deadlineAt: 4_000_000 + 12 * 60_000,
          },
        );

        for (const call of callAgentMock.mock.calls) {
          expect(call[2]).not.toHaveProperty("timeoutMs");
        }
      } finally {
        vi.useRealTimers();
      }
    });

    it("bounds the non-streaming path by the slice", async () => {
      vi.useFakeTimers({ now: 5_000_000 });
      try {
        callAgentMock.mockRejectedValueOnce(sliceTimeout());
        const { run } = await import("./call-agent.js");

        const result = await run(
          { agent: "team-pulse", message: "summarize" },
          { caller: "tool", deadlineAt: 5_000_000 + 30_000 },
        );

        expect(callAgentMock.mock.calls[0]?.[2]).toMatchObject({
          timeoutMs: 28_500,
        });
        expect(result).toContain('taskId="remote-slow"');
      } finally {
        vi.useRealTimers();
      }
    });

    it("takes the shorter of the integration wait and the slice", async () => {
      process.env.AWS_LAMBDA_FUNCTION_NAME = "server";
      vi.useFakeTimers({ now: 6_000_000 });
      try {
        callAgentMock.mockResolvedValueOnce("Handled");
        const { run } = await import("./call-agent.js");

        await run(
          { agent: "team-pulse", message: "summarize" },
          { caller: "tool", send: vi.fn(), deadlineAt: 6_000_000 + 10_000 },
        );

        expect(callAgentMock.mock.calls[0]?.[2]).toMatchObject({
          timeoutMs: 8_500,
        });
      } finally {
        vi.useRealTimers();
      }
    });

    it("fits the Netlify submission window and wait inside the slice", async () => {
      process.env.NETLIFY = "true";
      vi.useFakeTimers({ now: 7_000_000 });
      try {
        callAgentMock.mockResolvedValueOnce("Handled");
        const { run } = await import("./call-agent.js");

        await run(
          { agent: "team-pulse", message: "summarize" },
          { caller: "tool", send: vi.fn(), deadlineAt: 7_000_000 + 10_000 },
        );

        expect(callAgentMock.mock.calls[0]?.[2]).toMatchObject({
          submissionTimeoutMs: 8_500,
          timeoutMs: 1,
        });
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe("poll-driven progress", () => {
    const makeTask = (
      state: string,
      detailText?: string,
      parts: unknown[] = [],
    ): any => ({
      id: "task-1",
      status: {
        state,
        timestamp: "",
        ...(detailText || parts.length
          ? {
              message: {
                role: "agent",
                parts: [
                  ...parts,
                  ...(detailText ? [{ type: "text", text: detailText }] : []),
                ],
              },
            }
          : {}),
      },
    });

    it("emits no progress events when the call resolves immediately (onUpdate never fires)", async () => {
      callAgentMock.mockResolvedValueOnce("All done");
      const { run } = await import("./call-agent.js");
      const send = vi.fn();

      const result = await run({ agent: "slides", message: "quick question" }, {
        send,
      } as any);

      expect(result).toBe("All done");
      const events = send.mock.calls.map(([event]) => event);
      expect(
        events.filter((e: any) => e.type === "agent_call_progress"),
      ).toHaveLength(0);
      expect(events).toContainEqual(
        expect.objectContaining({ type: "agent_call", status: "start" }),
      );
      expect(events).toContainEqual(
        expect.objectContaining({ type: "agent_call", status: "done" }),
      );
    });

    it("throttles progress to ~one per 30s over a long poll that round-trips every 2s", async () => {
      vi.useFakeTimers();
      try {
        let onUpdate: ((task: any) => void) | undefined;
        let resolveCall: ((value: string) => void) | undefined;
        callAgentMock.mockImplementation((_url, _msg, opts) => {
          onUpdate = opts.onUpdate;
          return new Promise<string>((res) => {
            resolveCall = res;
          });
        });

        const { run } = await import("./call-agent.js");
        const send = vi.fn();
        const p = run({ agent: "slides", message: "long task" }, {
          send,
        } as any);

        while (!onUpdate) await vi.advanceTimersByTimeAsync(1);

        for (let i = 0; i < 40; i++) {
          await vi.advanceTimersByTimeAsync(2_000);
          onUpdate!(makeTask("working", "Generating slides…"));
        }
        resolveCall!("final answer");
        await p;

        const progress = send.mock.calls
          .map(([e]) => e)
          .filter((e: any) => e.type === "agent_call_progress");
        expect(progress.length).toBeGreaterThanOrEqual(2);
        expect(progress.length).toBeLessThanOrEqual(3);
        expect(progress.length).toBeLessThan(10);
        expect(progress[0]).toMatchObject({
          type: "agent_call_progress",
          agent: "Slides",
          state: "working",
          detail: "Generating slides…",
        });
      } finally {
        vi.useRealTimers();
      }
    });

    it("treats a claimed processing task as active remote progress", async () => {
      vi.useFakeTimers();
      try {
        let onUpdate: ((task: any) => void) | undefined;
        let resolveCall: ((value: string) => void) | undefined;
        callAgentMock.mockImplementation((_url, _msg, opts) => {
          onUpdate = opts.onUpdate;
          return new Promise<string>((resolve) => {
            resolveCall = resolve;
          });
        });

        const { run } = await import("./call-agent.js");
        const send = vi.fn();
        const pending = run({ agent: "slides", message: "long claimed task" }, {
          send,
        } as any);
        while (!onUpdate) await vi.advanceTimersByTimeAsync(1);

        await vi.advanceTimersByTimeAsync(30_000);
        onUpdate!(makeTask("processing", "Rendering the deck…"));
        resolveCall!("final answer");
        await pending;

        expect(send).toHaveBeenCalledWith(
          expect.objectContaining({
            type: "agent_call_progress",
            agent: "Slides",
            state: "processing",
            elapsedSeconds: 30,
            detail: "Rendering the deck…",
            agentCallId: expect.any(String),
          }),
        );
      } finally {
        vi.useRealTimers();
      }
    });

    it("emits agent_call_progress events the REAL run-manager progress predicate (not a copy) counts as progress", async () => {
      vi.useFakeTimers();
      try {
        let onUpdate: ((task: any) => void) | undefined;
        let resolveCall: ((value: string) => void) | undefined;
        callAgentMock.mockImplementation((_url, _msg, opts) => {
          onUpdate = opts.onUpdate;
          return new Promise<string>((res) => {
            resolveCall = res;
          });
        });

        const { run: callAgentAction } = await import("./call-agent.js");
        const { startRun } = await import("../agent/run-manager.js");

        const managedRun = startRun(
          "run-progress-1",
          "thread-progress-1",
          async (send) => {
            await callAgentAction(
              { agent: "slides", message: "build the deck" },
              { send } as any,
            );
          },
          undefined,
          { softTimeoutMs: 0 },
        );
        managedRun.subscribers.add(() => {});

        const progressWritten = () =>
          bumpRunProgressMock.mock.calls.length > 0 ||
          insertRunEventsMock.mock.calls.some(
            ([, , options]) => options?.bumpProgress === true,
          );
        const clearProgressWrites = () => {
          bumpRunProgressMock.mockClear();
          insertRunEventsMock.mockClear();
        };

        while (!onUpdate) await vi.advanceTimersByTimeAsync(1);
        clearProgressWrites();

        await vi.advanceTimersByTimeAsync(30_000);
        onUpdate!({ id: "remote-task", status: { state: "working" } });
        await vi.advanceTimersByTimeAsync(1);
        expect(progressWritten()).toBe(true);
        clearProgressWrites();

        await vi.advanceTimersByTimeAsync(30_000);
        onUpdate!({ id: "remote-task", status: { state: "working" } });
        await vi.advanceTimersByTimeAsync(2_000);
        expect(progressWritten()).toBe(true);

        resolveCall!("final");
        await vi.advanceTimersByTimeAsync(2_000);
      } finally {
        vi.useRealTimers();
      }
    });

    it("emits NOTHING when the remote hangs so the stuck-detector can still fire (onUpdate never called)", async () => {
      callAgentMock.mockImplementation(async (_url, _msg, opts) => {
        expect(typeof opts.onUpdate).toBe("function");
        return "The Slides agent is taking longer than expected and didn't reply in time.";
      });
      const { run } = await import("./call-agent.js");
      const send = vi.fn();

      await run({ agent: "slides", message: "x" }, { send } as any);

      const events = send.mock.calls.map(([e]) => e);
      expect(
        events.filter((e: any) => e.type === "agent_call_progress"),
      ).toHaveLength(0);
      expect(events).toContainEqual(
        expect.objectContaining({ type: "agent_call", status: "start" }),
      );
    });

    it("emits each newer remote activity snapshot once", async () => {
      let onUpdate: ((task: any) => void) | undefined;
      let resolveCall: ((value: string) => void) | undefined;
      callAgentMock.mockImplementation((_url, _msg, opts) => {
        onUpdate = opts.onUpdate;
        return new Promise<string>((resolve) => {
          resolveCall = resolve;
        });
      });

      const { run } = await import("./call-agent.js");
      const send = vi.fn();
      const pending = run({ agent: "slides", message: "build the deck" }, {
        send,
      } as any);
      while (!onUpdate) await Promise.resolve();

      const activityPart = (sequence: number) => ({
        type: "data",
        data: {
          kind: "agent-native/agent-activity",
          version: 1,
          sequence,
          startedAt: 1_000,
          updatedAt: 1_000 + sequence,
          durationMs: sequence,
          activePhase: "tool",
          reasoning: [],
          toolCalls: [{ id: "search-1", name: "search", status: "running" }],
        },
      });

      onUpdate!(makeTask("working", undefined, [activityPart(1)]));
      onUpdate!(makeTask("working", undefined, [activityPart(1)]));
      onUpdate!(makeTask("working", undefined, [activityPart(2)]));
      resolveCall!("finished");
      await pending;

      const activityEvents = send.mock.calls
        .map(([event]) => event)
        .filter((event: any) => event.type === "agent_call_activity");
      expect(
        activityEvents.map((event: any) => event.snapshot.sequence),
      ).toEqual([1, 2]);
    });

    it("emits NOTHING when the remote poll throws (getTask rejects)", async () => {
      callAgentMock.mockRejectedValueOnce(new Error("fetch failed"));
      const { run } = await import("./call-agent.js");
      const send = vi.fn();

      await expect(
        run({ agent: "slides", message: "x" }, { send } as any),
      ).rejects.toThrow("fetch failed");

      const events = send.mock.calls.map(([e]) => e);
      expect(
        events.filter((e: any) => e.type === "agent_call_progress"),
      ).toHaveLength(0);
    });

    it("does not emit progress for a terminal-state poll even with the throttle window open", async () => {
      vi.useFakeTimers();
      try {
        let onUpdate: ((task: any) => void) | undefined;
        let resolveCall: ((value: string) => void) | undefined;
        callAgentMock.mockImplementation((_url, _msg, opts) => {
          onUpdate = opts.onUpdate;
          return new Promise<string>((res) => {
            resolveCall = res;
          });
        });

        const { run } = await import("./call-agent.js");
        const send = vi.fn();
        const p = run({ agent: "slides", message: "x" }, { send } as any);
        while (!onUpdate) await vi.advanceTimersByTimeAsync(1);

        await vi.advanceTimersByTimeAsync(40_000);
        onUpdate!(makeTask("completed"));
        resolveCall!("done");
        await p;

        const progress = send.mock.calls
          .map(([e]) => e)
          .filter((e: any) => e.type === "agent_call_progress");
        expect(progress).toHaveLength(0);
      } finally {
        vi.useRealTimers();
      }
    });

    it("allows a terminal poll update without message parts to complete", async () => {
      callAgentMock.mockImplementation(async (_url, _message, opts) => {
        opts.onUpdate({
          id: "task-1",
          status: {
            state: "completed",
            timestamp: "",
            message: { role: "agent" },
          },
        });
        return "terminal answer";
      });

      const { run } = await import("./call-agent.js");
      const send = vi.fn();

      const result = await run({ agent: "slides", message: "x" }, {
        send,
      } as any);

      expect(result).toBe("terminal answer");
      expect(send).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "agent_call",
          agent: "Slides",
          status: "done",
        }),
      );
    });

    it("allows a working poll update with non-array message parts", async () => {
      vi.useFakeTimers();
      try {
        let onUpdate: ((task: any) => void) | undefined;
        let resolveCall: ((value: string) => void) | undefined;
        callAgentMock.mockImplementation((_url, _message, opts) => {
          onUpdate = opts.onUpdate;
          return new Promise<string>((resolve) => {
            resolveCall = resolve;
          });
        });

        const { run } = await import("./call-agent.js");
        const send = vi.fn();
        const pending = run({ agent: "slides", message: "x" }, {
          send,
        } as any);
        while (!onUpdate) await vi.advanceTimersByTimeAsync(1);
        await vi.advanceTimersByTimeAsync(40_000);

        expect(() =>
          onUpdate!({
            id: "task-1",
            status: {
              state: "working",
              timestamp: "",
              message: { role: "agent", parts: {} },
            },
          }),
        ).not.toThrow();
        resolveCall!("terminal answer");
        await pending;

        expect(
          send.mock.calls
            .map(([event]) => event)
            .find((event: any) => event.type === "agent_call_progress"),
        ).toEqual(
          expect.objectContaining({
            type: "agent_call_progress",
            state: "working",
          }),
        );
      } finally {
        vi.useRealTimers();
      }
    });

    it("threads onUpdate through and leaves the integration-caller timeout cap unchanged", async () => {
      process.env.NETLIFY = "true";
      callAgentMock.mockResolvedValueOnce("Handled");
      const { run } = await import("./call-agent.js");

      await run({ agent: "slides", message: "quick integration question" }, {
        send: vi.fn(),
      } as any);

      expect(callAgentMock).toHaveBeenCalledWith(
        "https://slides.agent-native.test",
        expect.any(String),
        expect.objectContaining({
          timeoutMs: 2_000,
          onUpdate: expect.any(Function),
          returnRecoverableArtifactsOnTimeout: false,
        }),
      );
    });
  });
});
