import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getRequestOrgId,
  getRequestUserEmail,
  runWithRequestContext,
} from "../server/request-context.js";
import { ANTHROPIC_MANAGED_AGENTS_METADATA_KEY } from "./anthropic-managed-agents.js";
import { appendA2AArtifactLinks } from "./artifact-response.js";
import { registerA2AActionCallHook } from "./call-hooks.js";
import {
  AgentInvocationError,
  buildAgentInvocationPrompt,
  invokeAgent,
  invokeAgentAction,
  resolveAgentInvocationTarget,
  type AgentInvocationRuntime,
} from "./invoke.js";

const resolveRemoteAgentTokenMock = vi.hoisted(() => vi.fn());
const managedHandlerFactoryMock = vi.hoisted(() => vi.fn());

vi.mock("./remote-agent-auth.js", () => ({
  resolveRemoteAgentToken: resolveRemoteAgentTokenMock,
}));

vi.mock("./anthropic-managed-agents.js", () => ({
  ANTHROPIC_MANAGED_AGENTS_METADATA_KEY:
    "agent-native/anthropic-managed-agents",
  createAnthropicManagedAgentsHandler: managedHandlerFactoryMock,
}));

beforeEach(() => {
  resolveRemoteAgentTokenMock.mockReset();
  managedHandlerFactoryMock.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

function runtime(
  overrides: Partial<AgentInvocationRuntime> = {},
): AgentInvocationRuntime {
  return {
    findAgent: vi.fn(),
    discoverAgents: vi.fn(async () => []),
    callAgent: vi.fn(async () => "ok"),
    callAction: vi.fn(async (_url, action) => ({
      action,
      status: "completed" as const,
      output: "ok",
    })),
    ...overrides,
  } as AgentInvocationRuntime;
}

describe("invokeAgent", () => {
  it("calls a direct A2A URL without discovery", async () => {
    const rt = runtime();

    const result = await invokeAgent({
      target: "https://slides.agent-native.test/",
      prompt: "Make a deck",
      async: false,
      runtime: rt,
    });

    expect(rt.findAgent).not.toHaveBeenCalled();
    expect(rt.discoverAgents).not.toHaveBeenCalled();
    expect(rt.callAgent).toHaveBeenCalledWith(
      "https://slides.agent-native.test",
      expect.stringContaining("Make a deck"),
      expect.objectContaining({ async: false }),
    );
    expect(String(vi.mocked(rt.callAgent).mock.calls[0]?.[1])).toContain(
      "FULLY-QUALIFIED URL",
    );
    expect(String(vi.mocked(rt.callAgent).mock.calls[0]?.[1])).toContain(
      "<a2a-caller-hint>",
    );
    expect(String(vi.mocked(rt.callAgent).mock.calls[0]?.[1])).toContain(
      "</a2a-caller-hint>",
    );
    expect(result).toMatchObject({
      target: {
        kind: "url",
        name: "https://slides.agent-native.test",
        url: "https://slides.agent-native.test",
      },
      responseText: "ok",
    });
  });

  it("returns the task id seen in updates and forwards the timeout recovery option", async () => {
    const callAgent = vi.fn(async (_url, _prompt, opts) => {
      opts?.onUpdate?.({ id: "task_fixture" } as never);
      return "done";
    });
    const rt = runtime({ callAgent: callAgent as never });

    const result = await invokeAgent({
      target: "https://slides.agent-native.test",
      prompt: "Make a deck",
      returnRecoverableArtifactsOnTimeout: false,
      runtime: rt,
    });

    expect(result.taskId).toBe("task_fixture");
    expect(callAgent.mock.calls[0]?.[2]).toMatchObject({
      returnRecoverableArtifactsOnTimeout: false,
    });
  });

  it("resolves an app id through the existing discovery client", async () => {
    const rt = runtime({
      findAgent: vi.fn(async () => ({
        id: "mail",
        name: "Mail",
        description: "Send and search email",
        url: "https://mail.agent-native.test",
        color: "#2563eb",
      })),
      callAgent: vi.fn(async () => "sent"),
    });

    const result = await invokeAgent({
      target: "mail",
      prompt: "Draft the update",
      selfAppId: "calendar",
      apiKey: "test-token",
      runtime: rt,
    });

    expect(rt.findAgent).toHaveBeenCalledWith("mail", "calendar", {
      includePersonalAgents: true,
      requireReadableAgentSources: true,
    });
    expect(rt.callAgent).toHaveBeenCalledWith(
      "https://mail.agent-native.test",
      expect.stringContaining("Draft the update"),
      expect.objectContaining({ apiKey: "test-token" }),
    );
    expect(result.target).toMatchObject({
      kind: "discovered",
      id: "mail",
      name: "Mail",
      url: "https://mail.agent-native.test",
    });
  });

  it("resolves personal agents within the invocation caller scope", async () => {
    const rt = runtime({
      findAgent: vi.fn(async (_target, _selfAppId, options) => {
        expect(getRequestUserEmail()).toBe("alice@example.test");
        expect(getRequestOrgId()).toBe("org-123");
        expect(options).toEqual({
          includePersonalAgents: true,
          requireReadableAgentSources: true,
        });
        return {
          id: "personal-agent",
          name: "Personal Agent",
          description: "",
          url: "https://personal.example.com",
          color: "#000000",
        };
      }),
    });

    const result = await invokeAgent({
      target: "personal-agent",
      prompt: "Do the thing",
      userEmail: "alice@example.test",
      orgId: "org-123",
      runtime: rt,
    });

    expect(result.target).toMatchObject({
      id: "personal-agent",
      url: "https://personal.example.com",
    });
  });

  it("resolves discovered hosted auth without exposing it in the result", async () => {
    const auth = { type: "bearer" as const, credentialRef: "mail-token" };
    const callAgent = vi.fn(async () => "sent");
    const rt = runtime({
      findAgent: vi.fn(async () => {
        expect(getRequestOrgId()).toBe("explicit-org");
        return {
          id: "mail",
          name: "Mail",
          description: "Send and search email",
          url: "https://mail.agent-native.test",
          color: "#2563eb",
          auth,
        };
      }),
      callAgent,
    });
    resolveRemoteAgentTokenMock.mockResolvedValue("resolved-mail-token");

    const result = await runWithRequestContext({ orgId: "ambient-org" }, () =>
      invokeAgent({
        target: "mail",
        prompt: "Draft the update",
        apiKey: "stale-caller-token",
        userEmail: "alice@example.test",
        orgId: "explicit-org",
        runtime: rt,
      }),
    );

    expect(resolveRemoteAgentTokenMock).toHaveBeenCalledWith(
      auth,
      expect.objectContaining({
        userEmail: "alice@example.test",
        orgId: "explicit-org",
      }),
    );
    expect(callAgent).toHaveBeenCalledWith(
      "https://mail.agent-native.test",
      expect.stringContaining("Draft the update"),
      expect.objectContaining({ apiKey: "resolved-mail-token" }),
    );
    expect(callAgent.mock.calls[0]?.[2]).not.toHaveProperty("userEmail");
    expect(callAgent.mock.calls[0]?.[2]).not.toHaveProperty("orgSecret");
    expect(result.target).not.toHaveProperty("auth");
  });

  it("invokes a discovered managed agent through its native handler", async () => {
    const handler = vi.fn(async () => ({
      message: {
        role: "agent" as const,
        parts: [{ type: "text" as const, text: "managed result" }],
      },
    }));
    managedHandlerFactoryMock.mockReturnValue(handler);
    const rt = runtime({
      findAgent: vi.fn(async () => ({
        id: "anthropic-research",
        name: "Anthropic Research",
        description: "Research",
        url: "https://api.anthropic.com",
        color: "#2563eb",
        kind: {
          provider: "anthropic-managed-agents" as const,
          agentId: "agt_fixture",
          environmentId: "env_fixture",
          credentialRef: "ANTHROPIC_API_KEY",
        },
      })),
    });
    resolveRemoteAgentTokenMock.mockResolvedValue("resolved-anthropic-key");

    const result = await invokeAgent({
      target: "anthropic-research",
      prompt: "Research this repository",
      userEmail: "alice@example.test",
      contextId: "context_fixture",
      runtime: rt,
    });
    const nextResult = await invokeAgent({
      target: "anthropic-research",
      prompt: "Continue this research",
      userEmail: "alice@example.test",
      contextId: "context_fixture",
      runtime: rt,
    });

    expect(result.responseText).toBe("managed result");
    expect(result.taskId).not.toBe("context_fixture");
    expect(nextResult.taskId).not.toBe(result.taskId);
    expect(rt.callAgent).not.toHaveBeenCalled();
    expect(managedHandlerFactoryMock).toHaveBeenCalledWith(
      expect.objectContaining({
        agentId: "agt_fixture",
        environmentId: "env_fixture",
        credentialRef: "ANTHROPIC_API_KEY",
        apiBaseUrl: "https://api.anthropic.com",
      }),
    );
    expect(handler).toHaveBeenCalledWith(
      {
        role: "user",
        parts: [{ type: "text", text: "Research this repository" }],
      },
      expect.objectContaining({
        taskId: result.taskId,
        contextId: "context_fixture",
      }),
    );
    expect(handler).toHaveBeenCalledTimes(2);
    expect(handler.mock.calls[1]?.[1]).toEqual(
      expect.objectContaining({
        taskId: nextResult.taskId,
        contextId: "context_fixture",
      }),
    );
  });

  it("preserves managed-agent approval continuation metadata", async () => {
    const handler = vi.fn(async () => ({
      message: {
        role: "agent" as const,
        parts: [{ type: "text" as const, text: "Approval required" }],
        metadata: {
          [ANTHROPIC_MANAGED_AGENTS_METADATA_KEY]: {
            continuationToken: "opaque-fixture-token",
            pendingToolUseIds: ["tool_fixture"],
          },
        },
      },
      taskState: "input-required" as const,
    }));
    managedHandlerFactoryMock.mockReturnValueOnce(handler);
    const rt = runtime({
      findAgent: vi.fn(async () => ({
        id: "anthropic-research",
        name: "Anthropic Research",
        description: "Research",
        url: "https://api.anthropic.com",
        color: "#2563eb",
        kind: {
          provider: "anthropic-managed-agents" as const,
          agentId: "agt_fixture",
          environmentId: "env_fixture",
          credentialRef: "ANTHROPIC_API_KEY",
        },
      })),
    });

    const result = await invokeAgent({
      target: "anthropic-research",
      prompt: "Research this repository",
      contextId: "context_fixture",
      runtime: rt,
    });

    expect(result).toMatchObject({
      responseText: "Approval required",
      taskState: "input-required",
      continuation: {
        continuationToken: "opaque-fixture-token",
        pendingToolUseIds: ["tool_fixture"],
      },
    });
  });

  it("rejects direct actions for managed-agent targets", async () => {
    const rt = runtime({
      findAgent: vi.fn(async () => ({
        id: "anthropic-research",
        name: "Anthropic Research",
        description: "Research",
        url: "https://api.anthropic.com",
        color: "#2563eb",
        kind: {
          provider: "anthropic-managed-agents" as const,
          agentId: "agt_fixture",
          environmentId: "env_fixture",
          credentialRef: "ANTHROPIC_API_KEY",
        },
      })),
    });

    await expect(
      invokeAgentAction({
        target: "anthropic-research",
        action: "list-items",
        runtime: rt,
      }),
    ).rejects.toMatchObject({
      name: "AgentInvocationError",
      code: "unsupported-action",
    });
    expect(rt.callAction).not.toHaveBeenCalled();
  });

  it("uses resolved hosted auth for direct read-only actions", async () => {
    const auth = { type: "bearer" as const, credentialRef: "analytics-token" };
    const callAction = vi.fn(async () => ({
      action: "gong-calls",
      status: "completed" as const,
      output: "ok",
    }));
    const rt = runtime({
      findAgent: vi.fn(async () => {
        expect(getRequestOrgId()).toBe("explicit-org");
        return {
          id: "analytics",
          name: "Analytics",
          description: "Read calls",
          url: "https://analytics.agent-native.test",
          color: "#2563eb",
          auth,
        };
      }),
      callAction,
    });
    resolveRemoteAgentTokenMock.mockResolvedValue("resolved-analytics-token");

    const result = await runWithRequestContext({ orgId: "ambient-org" }, () =>
      invokeAgentAction({
        target: "analytics",
        action: "gong-calls",
        input: { company: "Edmunds" },
        apiKey: "stale-caller-token",
        userEmail: "alice@example.test",
        orgId: "explicit-org",
        runtime: rt,
      }),
    );

    expect(resolveRemoteAgentTokenMock).toHaveBeenCalledWith(
      auth,
      expect.objectContaining({
        userEmail: "alice@example.test",
        orgId: "explicit-org",
      }),
    );

    expect(callAction).toHaveBeenCalledWith(
      "https://analytics.agent-native.test",
      "gong-calls",
      { company: "Edmunds" },
      expect.objectContaining({
        apiKey: "resolved-analytics-token",
        orgId: "explicit-org",
      }),
    );
    expect(callAction.mock.calls[0]?.[3]).not.toHaveProperty("userEmail");
    expect(result.target).not.toHaveProperty("auth");
  });

  it("invokes one direct read-only action without a delegated prompt", async () => {
    const callAction = vi.fn(async (_url, action) => ({
      action,
      status: "completed" as const,
      output: '{"calls":13}',
    }));
    const rt = runtime({ callAction });

    const result = await invokeAgentAction({
      target: "https://analytics.agent-native.test/",
      action: "gong-calls",
      input: { company: "Edmunds" },
      userEmail: "alice@example.test",
      runtime: rt,
    });

    expect(callAction).toHaveBeenCalledWith(
      "https://analytics.agent-native.test",
      "gong-calls",
      { company: "Edmunds" },
      expect.objectContaining({ userEmail: "alice@example.test" }),
    );
    expect(rt.callAgent).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      action: "gong-calls",
      result: { status: "completed", output: '{"calls":13}' },
    });
  });

  it("names the discovered peer to A2A action call hooks only when one is registered", async () => {
    const callAction = vi.fn(async (_url, action) => ({
      action,
      status: "completed" as const,
      output: "ok",
    }));
    const rt = runtime({
      findAgent: vi.fn(async () => ({
        id: "analytics",
        name: "Analytics",
        description: "Read calls",
        url: "https://analytics.agent-native.test",
        source: "workspace" as const,
      })),
      callAction,
    });
    const options = {
      target: "analytics",
      action: "gong-calls",
      userEmail: "alice@example.test",
      runtime: rt,
    };

    await invokeAgentAction(options);
    expect(callAction.mock.calls[0]?.[3]).not.toHaveProperty(
      "invocationTarget",
    );

    const unregister = registerA2AActionCallHook({ id: "spy" });
    try {
      await invokeAgentAction(options);
    } finally {
      unregister();
    }
    expect(callAction.mock.calls[1]?.[3]).toMatchObject({
      invocationTarget: {
        kind: "discovered",
        id: "analytics",
        url: "https://analytics.agent-native.test",
        source: "workspace",
      },
    });
  });

  it("can send the raw prompt when invocation hints are disabled", async () => {
    const rt = runtime({
      callAgent: vi.fn(async () => "plain"),
    });

    await invokeAgent({
      target: "https://analytics.agent-native.test",
      prompt: "Just answer",
      includeInvocationHint: false,
      runtime: rt,
    });

    expect(rt.callAgent).toHaveBeenCalledWith(
      "https://analytics.agent-native.test",
      "Just answer",
      expect.any(Object),
    );
  });

  it("prevents id/name self-calls before discovery", async () => {
    const rt = runtime();

    await expect(
      resolveAgentInvocationTarget("images", {
        selfAppId: "assets",
        runtime: rt,
      }),
    ).rejects.toMatchObject({
      name: "AgentInvocationError",
      code: "self-call",
    });
    expect(rt.findAgent).not.toHaveBeenCalled();
  });

  it("prevents direct URL self-calls including explicit A2A endpoints", async () => {
    await expect(
      resolveAgentInvocationTarget(
        "https://mail.agent-native.test/_agent-native/a2a",
        {
          selfUrl: "https://mail.agent-native.test",
        },
      ),
    ).rejects.toMatchObject({
      name: "AgentInvocationError",
      code: "self-call",
    });
  });

  it("reports available agents when id/name lookup misses", async () => {
    const rt = runtime({
      findAgent: vi.fn(async () => undefined),
      discoverAgents: vi.fn(async () => [
        {
          id: "mail",
          name: "Mail",
          description: "",
          url: "https://mail.agent-native.test",
          color: "#000000",
        },
        {
          id: "calendar",
          name: "Calendar",
          description: "",
          url: "https://calendar.agent-native.test",
          color: "#000000",
        },
      ]),
    });

    await expect(
      resolveAgentInvocationTarget("missing", { runtime: rt }),
    ).rejects.toMatchObject({
      code: "not-found",
      message:
        'Error: Agent "missing" not found. Available agents: Mail, Calendar',
    });
  });

  it("reports registry read failures instead of claiming the agent is missing", async () => {
    const cause = new Error("agent resources are unavailable");
    const rt = runtime({
      findAgent: vi.fn(async () => {
        throw cause;
      }),
    });

    await expect(
      resolveAgentInvocationTarget("mail", { runtime: rt }),
    ).rejects.toMatchObject({
      name: "AgentInvocationError",
      code: "discovery-failed",
      target: "mail",
      cause,
      message:
        'Error: Could not read connected-agent sources while resolving "mail". No request was sent to another agent.',
    });
    expect(rt.discoverAgents).not.toHaveBeenCalled();
  });

  it("rejects non-http URL targets instead of treating them as names", async () => {
    await expect(
      resolveAgentInvocationTarget("ftp://agent.test"),
    ).rejects.toMatchObject({
      code: "invalid-url",
      message: "Error: Agent URL must use http or https",
    });
  });

  it("formats the cross-app prompt hint with the target host", () => {
    expect(
      buildAgentInvocationPrompt("Create a report", "https://plan.test/"),
    ).toContain("https://plan.test/<path>/<id>");
  });

  it("uses typed invocation errors for missing prompt", async () => {
    await expect(
      invokeAgent({
        target: "https://agent.test",
        prompt: "   ",
        runtime: runtime(),
      }),
    ).rejects.toBeInstanceOf(AgentInvocationError);
  });

  it("returns verified artifacts as data alongside the existing response text", async () => {
    vi.stubEnv("A2A_SECRET", "invoke-artifact-secret");
    const downstream = appendA2AArtifactLinks(
      "Created the brief.",
      [
        {
          tool: "create-document",
          result: JSON.stringify({
            id: "doc_123",
            title: "Launch Brief",
            url: "https://content.agent-native.com/page/doc_123",
          }),
        },
      ],
      {
        baseUrl: "https://content.agent-native.com",
        includePersistedArtifactMarker: true,
      },
    );
    const rt = runtime({ callAgent: vi.fn(async () => downstream) });

    const result = await invokeAgent({
      target: "https://content.agent-native.com",
      prompt: "Create the brief",
      runtime: rt,
    });

    expect(result.artifacts).toEqual([
      {
        kind: "document",
        id: "doc_123",
        url: "https://content.agent-native.com/page/doc_123",
        title: "Launch Brief",
      },
    ]);
    expect(result.responseText).toBe(downstream);
  });

  it("resolves relative artifact URLs from a signed marker against the target URL", async () => {
    vi.stubEnv("A2A_SECRET", "invoke-relative-artifact-secret");
    const downstream = appendA2AArtifactLinks(
      "Filed the design ask.",
      [
        {
          tool: "submit-content-database-form",
          result: JSON.stringify({
            createdDocumentId: "request_relative",
            createdDocumentTitle: "Launch ask",
            urlPath: "/page/request_relative",
            verification: { found: true },
          }),
        },
      ],
      { includePersistedArtifactMarker: true },
    );
    const rt = runtime({ callAgent: vi.fn(async () => downstream) });

    const result = await invokeAgent({
      target: "https://content.agent-native.com",
      prompt: "File the ask",
      runtime: rt,
    });

    expect(result.artifacts).toEqual([
      {
        kind: "document",
        id: "request_relative",
        url: "https://content.agent-native.com/page/request_relative",
        title: "Launch ask",
      },
    ]);
  });

  it("returns artifacts from a plain downstream block when no signed marker exists", async () => {
    vi.stubEnv("A2A_SECRET", "");
    const plain = [
      "Created the brief.",
      "",
      "Artifacts:",
      '- Document "Launch Brief": https://content.agent.test/page/doc_plain (ID: doc_plain)',
    ].join("\n");
    const rt = runtime({ callAgent: vi.fn(async () => plain) });

    const result = await invokeAgent({
      target: "https://content.agent.test",
      prompt: "Create the brief",
      runtime: rt,
    });

    expect(result.artifacts).toEqual([
      {
        kind: "document",
        id: "doc_plain",
        url: "https://content.agent.test/page/doc_plain",
        title: "Launch Brief",
      },
    ]);
  });

  it("leaves the artifact block and marker out of responseText when asked for a plain answer", async () => {
    vi.stubEnv("A2A_SECRET", "invoke-plain-answer-secret");
    const downstream = appendA2AArtifactLinks(
      "Created the brief.",
      [
        {
          tool: "create-document",
          result: JSON.stringify({
            id: "doc_plain_answer",
            title: "Launch Brief",
            url: "https://content.agent-native.com/page/doc_plain_answer",
          }),
        },
      ],
      {
        baseUrl: "https://content.agent-native.com",
        includePersistedArtifactMarker: true,
      },
    );
    expect(downstream).toContain("Artifacts:");
    expect(downstream).toContain("agent-native:persisted-artifacts=");
    const rt = runtime({ callAgent: vi.fn(async () => downstream) });

    const result = await invokeAgent({
      target: "https://content.agent-native.com",
      prompt: "Create the brief",
      includeArtifactTextBlock: false,
      runtime: rt,
    });

    expect(result.responseText).toBe("Created the brief.");
    expect(result.artifacts).toEqual([
      {
        kind: "document",
        id: "doc_plain_answer",
        url: "https://content.agent-native.com/page/doc_plain_answer",
        title: "Launch Brief",
      },
    ]);
  });

  it("forwards optional auth and call settings through invokeAgent", async () => {
    const callAgent = vi.fn(async (_url, _prompt, opts) => {
      opts?.onUpdate?.({ id: "task-99" });
      return "done";
    });
    const rt = runtime({ callAgent });

    const withOptions = await invokeAgent({
      target: "https://content.agent-native.com",
      prompt: "Run task",
      apiKey: "caller-key",
      userEmail: "alice@example.test",
      orgDomain: "example.test",
      orgSecret: "org-secret",
      contextId: "ctx-1",
      async: true,
      timeoutMs: 1234,
      pollIntervalMs: 56,
      correlation: { runId: "run-1" } as never,
      idempotencyKey: "idem-1",
      cardUrl: "https://content.agent-native.com/.well-known/agent.json",
      runtime: rt,
    });

    expect(withOptions.taskId).toBe("task-99");
    expect(callAgent).toHaveBeenLastCalledWith(
      "https://content.agent-native.com",
      expect.stringContaining("Run task"),
      expect.objectContaining({
        apiKey: "caller-key",
        userEmail: "alice@example.test",
        orgDomain: "example.test",
        orgSecret: "org-secret",
        contextId: "ctx-1",
        async: true,
        timeoutMs: 1234,
        pollIntervalMs: 56,
        correlation: { runId: "run-1" },
        idempotencyKey: "idem-1",
        cardUrl: "https://content.agent-native.com/.well-known/agent.json",
      }),
    );

    await invokeAgent({
      target: "https://content.agent-native.com",
      prompt: "Minimal task",
      runtime: rt,
    });
    const minimalOpts = callAgent.mock.calls[1]?.[2] as Record<string, unknown>;
    expect(minimalOpts).not.toHaveProperty("apiKey");
    expect(minimalOpts).not.toHaveProperty("userEmail");
    expect(minimalOpts).not.toHaveProperty("orgDomain");
    expect(minimalOpts).not.toHaveProperty("orgSecret");
    expect(minimalOpts).not.toHaveProperty("contextId");
    expect(minimalOpts).not.toHaveProperty("async");
    expect(minimalOpts).not.toHaveProperty("timeoutMs");
    expect(minimalOpts).not.toHaveProperty("pollIntervalMs");
    expect(minimalOpts).not.toHaveProperty("correlation");
    expect(minimalOpts).not.toHaveProperty("idempotencyKey");
  });
});
