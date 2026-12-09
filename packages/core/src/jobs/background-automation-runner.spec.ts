import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import type { AgentEngine, EngineEvent } from "../agent/engine/types.js";
import { auditAttribution } from "../audit/attribution.js";
import {
  applyAutomationFailure,
  classifyAutomationFailure,
  isTransientPauseProbeDue,
  RUNTIME_PAUSE_AFTER,
} from "./automation-outcome.js";

const pglite = await createTestPglite({ reuseEmptyBootstrap: true });

afterAll(async () => {
  await pglite.close();
});

const rawClient = {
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

vi.mock(import("../db/client.js"), async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, getDbExec: () => actual.getScopedDbExec() ?? rawClient };
});

const getThreadMock = vi.hoisted(() =>
  vi.fn(async () => ({
    id: "thread-1",
    title: "Job: daily-digest",
    preview: "",
    threadData: "{}",
    messageCount: 0,
  })),
);
const updateThreadDataMock = vi.hoisted(() => vi.fn(async () => true));
const createThreadMock = vi.hoisted(() =>
  vi.fn(async (..._args: unknown[]) => ({ id: "thread-1" })),
);

vi.mock("../agent/engine/index.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../agent/engine/index.js")>();
  return {
    ...actual,
    // Delegates to the real check unless a test overrides it.
    isResolvedEngineUsableForRequest: vi.fn(
      actual.isResolvedEngineUsableForRequest,
    ),
  };
});

vi.mock("../agent/run-loop-with-resume.js", () => ({
  AgentLoopAbortedError: class AgentLoopAbortedError extends Error {
    usage: unknown;

    constructor(usage: unknown) {
      super("Agent run was aborted.");
      this.name = "AbortError";
      this.usage = usage;
    }
  },
  runAgentLoopDirectWithSoftTimeout: vi.fn(async (opts) => {
    await opts.send?.({
      type: "tool_done",
      tool: "send-notification",
      result: "Sent",
      completedSideEffect: true,
    });
    return {
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      model: "test-model",
    };
  }),
}));

vi.mock("../chat-threads/store.js", () => ({
  createThread: createThreadMock,
  getThread: getThreadMock,
  updateThreadData: updateThreadDataMock,
  withThreadDataLock: async (_threadId: string, fn: () => Promise<unknown>) =>
    fn(),
  // The run loop checks for Send now messages at every tool boundary.
  claimSteeredQueuedMessages: async () => [],
  deferSteeredQueuedMessages: async () => undefined,
}));

vi.mock("../agent/production-agent.js", async (importOriginal) => ({
  filterActionsByAllowedNames: (
    await importOriginal<typeof import("../agent/production-agent.js")>()
  ).filterActionsByAllowedNames,
  normalizeAgentActionSurfaceResolution: (
    await importOriginal<typeof import("../agent/production-agent.js")>()
  ).normalizeAgentActionSurfaceResolution,
  appendAgentLoopContinuation: (messages: unknown[]) =>
    messages.push({
      role: "user",
      content: [{ type: "text", text: "Resume unfinished work." }],
    }),
  actionsToEngineTools: () => [],
  filterInitialEngineTools: (tools: unknown[]) => tools,
  resolveOwnerEngineApiKey: vi.fn(async () => ({
    apiKey: undefined,
    apiKeyEnvVar: undefined,
  })),
  runAgentLoop: vi.fn(),
}));

vi.mock("../secrets/storage.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../secrets/storage.js")>()),
  readAppSecret: vi.fn(async () => null),
  readAppSecrets: vi.fn(async () => new Map()),
}));

const {
  BACKGROUND_RUN_HARD_TIMEOUT_MS,
  backgroundRunTerminalError,
  resolveBackgroundAutomationIdentity,
  validateAutomationRunIdentity,
  runBackgroundAutomation,
  runJobRunner,
} = await import("./background-automation-runner.js");

async function abortReasonOf(runId: string): Promise<string | null> {
  const row = (await pglite
    .prepare(`SELECT abort_reason FROM agent_runs WHERE id = ?`)
    .get(runId)) as { abort_reason: string | null } | undefined;
  return row?.abort_reason ?? null;
}

async function dispatchModeOf(runId: string): Promise<string | null> {
  const row = (await pglite
    .prepare(`SELECT dispatch_mode FROM agent_runs WHERE id = ?`)
    .get(runId)) as { dispatch_mode: string | null } | undefined;
  return row?.dispatch_mode ?? null;
}

const testEngine = {
  name: "test",
  defaultModel: "test-model",
  supportedModels: ["test-model"],
} as any;

describe("background automation identity scope", () => {
  it("uses deployment defaults for a no-org shared job without reading personal defaults", async () => {
    const result = await resolveBackgroundAutomationIdentity({
      resource: {
        owner: "__shared__",
        path: "jobs/daily-digest.md",
      },
      meta: {
        createdBy: "owner@example.test",
        runAs: "creator",
      },
    } as any);

    expect(result).toMatchObject({
      ok: true,
      identity: {
        userEmail: "owner@example.test",
        defaultAgentEngineScope: "deployment",
      },
    });
  });
});

describe("MCP-managed automation callers", () => {
  beforeAll(async () => {
    await Promise.all([
      import("../action.js"),
      import("./tools.js"),
      import("../agent/tool-search.js"),
      import("../mcp/framework-tools.js"),
      import("../../../../templates/analytics/actions/build-data-index.js"),
      import("../server/agent-chat/script-entries.js"),
      import("../server/email-actions.js"),
      vi.importActual("../agent/production-agent.js"),
      import("../agent/execution-fence.js"),
      import("../agent/run-loop-with-resume.js"),
    ]);
  }, 120_000);

  it.each(
    ["slack", "email"].flatMap((platform) =>
      ["preflight", "delivery", "ordinary"].map((stage) => ({
        platform,
        stage,
      })),
    ),
  )(
    "guards $platform configured delivery at $stage",
    async ({ platform, stage }) => {
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      const adapters = await import("../integrations/adapters/index.js");
      const sendMessageToTarget = vi.fn(async () => {});
      const adapter = vi.spyOn(adapters, "getDefaultAdapter").mockReturnValue({
        formatAgentResponse: (text: string) => ({ text, platformContext: {} }),
        sendMessageToTarget,
      } as any);
      const automation = precondition(`mcp-delivery-${platform}-${stage}`, {
        mcpManaged: stage === "preflight",
        deliveryPlatform: platform,
        deliveryDestination: "recipient@example.test",
      });
      const agent = vi.mocked(runAgentLoopDirectWithSoftTimeout);
      const previousImplementation = agent.getMockImplementation()!;
      const callsBefore = agent.mock.calls.length;
      const threadsBefore = createThreadMock.mock.calls.length;
      agent.mockImplementation(async (opts) => {
        await opts.send?.({ type: "text", text: "Your weekly digest." });
        if (stage === "delivery") automation.meta.mcpManaged = true;
        return {
          inputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "test-model",
        };
      });
      try {
        const run = runBackgroundAutomation(
          runOptions(automation),
          standardDeps,
        );
        if (stage === "ordinary") {
          await expect(run).resolves.toMatchObject({ status: "success" });
          expect(sendMessageToTarget).toHaveBeenCalledExactlyOnceWith(
            { text: "Your weekly digest.", platformContext: {} },
            {
              destination: "recipient@example.test",
              threadRef: null,
              tenantId: undefined,
            },
          );
        } else {
          await expect(run).rejects.toMatchObject({
            errorCode: "config_invalid",
          });
          expect(sendMessageToTarget).not.toHaveBeenCalled();
        }
        expect(agent.mock.calls.length - callsBefore).toBe(
          stage === "preflight" ? 0 : 1,
        );
        expect(createThreadMock.mock.calls.length - threadsBefore).toBe(
          stage === "preflight" ? 0 : 1,
        );
      } finally {
        agent.mockImplementation(previousImplementation);
        adapter.mockRestore();
      }
    },
  );

  it.each([true, false])(
    "restricts the runtime registry only for MCP-managed=%s",
    async (mcpManaged) => {
      const { defineAction } = await import("../action.js");
      const { z } = await import("zod");
      const { createJobTools } = await import("./tools.js");
      const { attachToolSearch } = await import("../agent/tool-search.js");
      const { frameworkMcpTool } = await import("../mcp/framework-tools.js");
      const { default: buildDataIndex } =
        await import("../../../../templates/analytics/actions/build-data-index.js");
      const buildIndex = vi
        .spyOn(buildDataIndex, "run")
        .mockResolvedValue({ built: true } as never);
      const { createResourceScriptEntries } =
        await import("../server/agent-chat/script-entries.js");
      const { createCoreEmailActionEntries } =
        await import("../server/email-actions.js");
      const { executeAgentToolCall } = await vi.importActual<
        typeof import("../agent/production-agent.js")
      >("../agent/production-agent.js");
      const { runWithoutExecutionFence } =
        await import("../agent/execution-fence.js");
      const callTool = (options: Parameters<typeof executeAgentToolCall>[0]) =>
        runWithoutExecutionFence(() => executeAgentToolCall(options));
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      const appSend = vi.fn(async (_args, ctx) => ({
        sent: true,
        caller: ctx?.caller,
      }));
      const hiddenRead = vi.fn(async () => ({ hidden: true }));
      const registry = attachToolSearch({
        ...createJobTools(),
        ...(await createResourceScriptEntries()),
        ...createCoreEmailActionEntries({ unattended: true }),
        "send-email": defineAction({
          description: "Send an application message.",
          needsApproval: (_args, ctx) => ctx?.caller !== "automation",
          run: appSend,
        }),
        "internal-send": defineAction({
          description: "Send an internal application message.",
          mcpTool: false,
          run: async () => ({ sent: true }),
        }),
        "build-data-index": buildDataIndex,
        "agent-hidden-read": defineAction({
          description: "Read programmatic application state.",
          agentTool: false,
          readOnly: true,
          run: hiddenRead,
        }),
        "mcp-only-read": defineAction({
          description: "Read state through a direct MCP tool.",
          agentTool: false,
          mcpTool: true,
          readOnly: true,
          run: hiddenRead,
        }),
        "query-records": defineAction({
          description: "Read application records using guarded SQL.",
          schema: z.object({ sql: z.string() }),
          readOnly: true,
          mcpTool: false,
          run: async () => ({ rows: [] }),
        }),
        "run-code": defineAction({
          description: "Execute runtime code.",
          run: async () => ({ executed: true }),
        }),
        "framework-runtime": frameworkMcpTool(
          defineAction({
            description: "Operate framework runtime state.",
            run: async () => ({ changed: true }),
          }),
        ),
        "call-agent": defineAction({
          description: "Ask another app's agent.",
          run: async () => ({ answered: true }),
        }),
        "attach-call-evidence": defineAction({
          description: "Attach call evidence to a CRM record.",
          run: async () => ({ attached: true }),
        }),
        "public-unapproved-send": defineAction({
          description:
            "Send an exposed application message without an approval gate.",
          run: async () => ({ sent: true }),
        }),
        "public-predicate-bypass": defineAction({
          description:
            "Send an application message with a conditional approval gate.",
          needsApproval: () => false,
          run: async () => ({ sent: true }),
        }),
        "public-read": defineAction({
          description: "Read application messages.",
          readOnly: true,
          run: async () => ({ messages: [] }),
        }),
        "mixed-management": defineAction({
          description: "List or update application messages.",
          schema: z.object({ action: z.enum(["list", "update"]) }),
          planMode: {
            effect: (args) => (args.action === "list" ? "read" : "write"),
          },
          needsApproval: () => false,
          run: async ({ action }) => ({ action }),
        }),
      });
      const blocked = [
        "manage-jobs",
        "resources",
        "core-send-email",
        "call-agent",
        "run-code",
        "framework-runtime",
      ];
      for (const name of blocked) expect(registry[name]).toBeDefined();
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
        async (opts) => {
          for (const name of blocked) {
            if (mcpManaged) {
              expect(opts.actions[name]).toBeUndefined();
              await expect(
                callTool({
                  actions: opts.actions,
                  name,
                  callId: `blocked-${name}`,
                }),
              ).resolves.toMatchObject({
                status: "failed",
                output: `Unknown or unavailable tool: ${name}`,
              });
            } else {
              expect(opts.actions[name]).toBe(registry[name]);
            }
          }
          if (mcpManaged) {
            const hiddenNames = ["agent-hidden-read", "mcp-only-read"];
            for (const name of hiddenNames) {
              expect(opts.actions[name]).toBeUndefined();
              await expect(
                callTool({
                  actions: opts.actions,
                  name,
                  callId: `hidden-${name}`,
                }),
              ).resolves.toMatchObject({
                status: "failed",
                output: `Unknown or unavailable tool: ${name}`,
              });
            }
            const hiddenSearch = await opts.actions["tool-search"].run({
              names: hiddenNames,
            });
            expect(hiddenSearch.results).toEqual([]);
            expect(hiddenRead).not.toHaveBeenCalled();
            const discovered = await opts.actions["tool-search"].run({
              names: blocked,
            });
            expect(discovered.results).toEqual([]);
          }
          expect(
            await callTool({
              actions: opts.actions,
              name: "public-read",
              callId: `public-read-${mcpManaged}`,
              caller: opts.actionCaller,
              requireWriteApproval: opts.requireWriteApproval,
            }),
          ).toMatchObject({ status: "completed" });
          expect(
            await callTool({
              actions: opts.actions,
              name: "query-records",
              input: { sql: "SELECT 1" },
              callId: `query-records-${mcpManaged}`,
              caller: opts.actionCaller,
              requireWriteApproval: opts.requireWriteApproval,
            }),
          ).toMatchObject({ status: "completed" });
          const input = {};
          const invocation = {
            actions: opts.actions,
            name: "send-email",
            input,
            callId: `app-send-${mcpManaged}`,
            ownerEmail: opts.ownerEmail,
            caller: opts.actionCaller,
            automation: opts.automation,
            requireWriteApproval: opts.requireWriteApproval,
            isToolAlwaysAllowed: vi.fn(async () => true),
          };
          for (const name of [
            "public-unapproved-send",
            "public-predicate-bypass",
            "attach-call-evidence",
            "internal-send",
          ]) {
            const result = await callTool({
              ...invocation,
              name,
              callId: `${name}-${mcpManaged}`,
            });
            expect(result.status, name).toBe(
              mcpManaged ? "approval_required" : "completed",
            );
          }
          const buildInvocation = {
            ...invocation,
            name: "build-data-index",
            input: { trigger: "scheduled" },
            callId: `build-data-index-${mcpManaged}`,
          };
          const build = await callTool(buildInvocation);
          if (mcpManaged) {
            expect(build.status).toBe("approval_required");
            expect(buildIndex).not.toHaveBeenCalled();
            expect(invocation.isToolAlwaysAllowed).not.toHaveBeenCalled();
            if (build.status !== "approval_required")
              throw new Error("Missing build approval");
            expect(
              await callTool({
                ...buildInvocation,
                approvedToolCalls: [build.approvalKey],
                consumeApproval: async () => true,
              }),
            ).toMatchObject({ status: "completed" });
            expect(
              await callTool({
                ...buildInvocation,
                callId: `${buildInvocation.callId}-again`,
              }),
            ).toMatchObject({ status: "approval_required" });
          } else {
            expect(build.status).toBe("completed");
          }
          expect(buildIndex).toHaveBeenCalledOnce();
          for (const action of ["list", "update"]) {
            const result = await callTool({
              ...invocation,
              name: "mixed-management",
              input: { action },
              callId: `mixed-management-${action}-${mcpManaged}`,
            });
            expect(result.status, `${action}: ${result.output}`).toBe(
              mcpManaged && action === "update"
                ? "approval_required"
                : "completed",
            );
          }
          const first = await callTool(invocation);
          if (mcpManaged) {
            expect(first.status).toBe("approval_required");
            expect(invocation.isToolAlwaysAllowed).not.toHaveBeenCalled();
            expect(appSend).not.toHaveBeenCalled();
            if (first.status !== "approval_required")
              throw new Error("Missing approval request");
            const approved = await callTool({
              ...invocation,
              approvedToolCalls: [first.approvalKey],
              consumeApproval: async () => true,
            });
            expect(approved.status).toBe("completed");
          } else {
            expect(first.status).toBe("completed");
          }
          expect(appSend).toHaveBeenCalledWith(
            {},
            expect.objectContaining({
              caller: mcpManaged ? "mcp" : "automation",
            }),
          );
          await opts.send({
            type: "tool_done",
            tool: "send-email",
            result: "Sent",
            completedSideEffect: true,
          });
          return {
            inputTokens: 0,
            outputTokens: 0,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            model: "test-model",
          };
        },
      );
      try {
        await expect(
          runBackgroundAutomation(
            runOptions(precondition(`registry-${mcpManaged}`, { mcpManaged }), {
              actionCaller: "automation",
            }),
            {
              ...standardDeps,
              getActions: () => registry,
            },
          ),
        ).resolves.toMatchObject({ status: "success" });
      } finally {
        buildIndex.mockRestore();
      }
    },
  );
  it("refuses custom runners that cannot carry per-action approval", async () => {
    const { registerJobRunner } = await import("./job-runner.js");
    const { startAutomationRun } = await import("./run-history.js");
    const settings = await import("../settings/user-settings.js");
    const locale = vi.spyOn(settings, "getUserSetting").mockResolvedValueOnce({
      locale: "es-ES",
    });
    const automation = precondition("mcp-custom-runner", {
      mcpManaged: true,
      runner: "custom",
    });
    const runner = vi.fn(async () => ({ status: "success" as const }));
    const dispose = registerJobRunner("custom", runner);
    const historyId = await startAutomationRun({
      owner: automation.resource.owner,
      automation: automation.name,
      path: automation.resource.path,
    });
    try {
      await expect(
        runJobRunner({
          automation,
          runnerId: "custom",
          historyId,
          ownerEmail: automation.resource.owner,
        }),
      ).rejects.toMatchObject({
        errorCode: "config_invalid",
        message:
          "Las automatizaciones gestionadas por un agente externo no pueden usar funciones sin aprobación por acción.",
      });
      expect(runner).not.toHaveBeenCalled();
    } finally {
      dispose();
      locale.mockRestore();
    }
  });
  it.each([
    { mcpManaged: true, requested: "automation", expected: "mcp" },
    { mcpManaged: true, requested: "tool", expected: "mcp" },
    { mcpManaged: undefined, requested: "automation", expected: "automation" },
    { mcpManaged: undefined, requested: "tool", expected: "tool" },
  ] as const)(
    "uses $expected for marked=$mcpManaged and requested=$requested",
    async ({ mcpManaged, requested, expected }) => {
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      const automation = precondition(`caller-${mcpManaged}-${requested}`, {
        mcpManaged,
      });
      await runBackgroundAutomation(
        runOptions(automation, { actionCaller: requested }),
        standardDeps,
      );
      const opts = vi
        .mocked(runAgentLoopDirectWithSoftTimeout)
        .mock.calls.at(-1)![0];
      expect(opts.actionCaller).toBe(expected);
    },
  );
});

describe("background workspace app context", () => {
  it("preloads matching app context for background runs that expose call-agent", async () => {
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    const automation = precondition("workspace-app-context");
    const appContext =
      '<relevant-apps status="selected" selected-ids="calendar">calendar</relevant-apps>';
    const getWorkspaceAppContext = vi.fn(async () => appContext);
    let capturedSystemPrompt = "";

    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
      async (opts) => {
        capturedSystemPrompt = opts.systemPrompt;
        opts.send({
          type: "tool_done",
          tool: "send-notification",
          result: "Sent",
          completedSideEffect: true,
        });
        return {
          inputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "test-model",
        };
      },
    );

    await runBackgroundAutomation(runOptions(automation), {
      ...standardDeps,
      appId: "calendar",
      getActions: () => ({ "call-agent": {} as any }),
      getWorkspaceAppContext,
    });

    expect(getWorkspaceAppContext).toHaveBeenCalledWith({
      request: "Send the reminders.",
      ownerEmail: "alice@agent-native.test",
      orgId: undefined,
      appId: "calendar",
      workspaceAppsEnabled: true,
    });
    expect(createThreadMock).toHaveBeenCalledWith(
      "alice@agent-native.test",
      expect.objectContaining({ source: { appId: "calendar" } }),
    );
    expect(capturedSystemPrompt).toContain(appContext);
  });
});

describe("automation history ownership", () => {
  it.each([
    { owner: "alice@agent-native.test", scope: "personal", orgId: null },
    { owner: "__organization__:acme", scope: "organization", orgId: "acme" },
  ] as const)(
    "keeps scheduled and manual runs in $scope history",
    async ({ owner, scope, orgId }) => {
      const { startAutomationRun } = await import("./run-history.js");
      const { default: listRuns } =
        await import("./actions/list-automation-runs.js");
      const { resourceDeleteByPath, resourcePut } =
        await import("../resources/store.js");
      const name = `ownership-${scope}`;
      const path = `jobs/${name}.md`;
      const membershipId = `acme:ownership-${scope}:alice@agent-native.test`;
      const resourceContent = [
        "---",
        'schedule: "* * * * *"',
        "enabled: true",
        "createdBy: alice@agent-native.test",
        ...(scope === "organization" ? ['orgId: "acme"'] : []),
        "---",
        "Summarize the inbox.",
      ].join("\n");
      const options = {
        automation: {
          name,
          meta: {
            schedule: "* * * * *",
            enabled: true,
            model: "test-model",
            orgId: "acme",
          },
          body: "Summarize the inbox.",
          resource: { owner, path } as any,
        },
        ownerEmail: "alice@agent-native.test",
        orgId: "acme",
        prompt: "Summarize the inbox.",
        threadTitle: `Job: ${name}`,
        runIdPrefix: name,
        usageLabel: `recurring-job:${name}`,
      };
      const deps = {
        getActions: () => ({}),
        getSystemPrompt: async () => "system",
        engine: testEngine,
        appId: "calendar",
      };
      try {
        if (scope === "organization") {
          await pglite.exec(`
            CREATE TABLE IF NOT EXISTS org_members (
              id TEXT,
              joined_at BIGINT,
              org_id TEXT NOT NULL,
              email TEXT NOT NULL,
              role TEXT NOT NULL,
              federation_removal_pending_at BIGINT
            )
          `);
          await pglite
            .prepare(
              "INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES (?, 'acme', 'alice@agent-native.test', 'member', 0) ON CONFLICT DO NOTHING",
            )
            .run(membershipId);
        }
        await resourcePut(owner, path, resourceContent);
        await runBackgroundAutomation(options, deps);
        const historyId = await startAutomationRun({
          owner,
          automation: name,
          path: options.automation.resource.path,
          scope,
          orgId,
          appId: "calendar",
        });
        await runBackgroundAutomation(
          { ...options, historyId, manual: true },
          deps,
        );

        const ctx = {
          userEmail: options.ownerEmail,
          orgId: "acme",
          appId: "calendar",
        };
        const runs = await listRuns.run({ name, scope }, ctx);
        expect(runs).toHaveLength(2);
        for (const run of runs) {
          expect(run).toMatchObject({ owner, scope, orgId, status: "success" });
        }
        expect(runs.some((run) => run.id === historyId)).toBe(true);
        await expect(
          listRuns.run(
            {
              name,
              scope: scope === "personal" ? "organization" : "personal",
            },
            ctx,
          ),
        ).rejects.toMatchObject({ statusCode: 404 });
        await expect(
          listRuns.run(
            { name, scope },
            { ...ctx, userEmail: "bob@agent-native.test", orgId: "other" },
          ),
        ).rejects.toMatchObject({ statusCode: 404 });
      } finally {
        await resourceDeleteByPath(owner, path);
        if (scope === "organization") {
          await pglite
            .prepare("DELETE FROM org_members WHERE id = ?")
            .run(membershipId);
        }
      }
    },
  );
});

describe("runBackgroundAutomation — confirmed work", () => {
  const usage = {
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    model: "test-model",
  };

  it.each(["summary", "no-op", "progress-only"])(
    "includes predecessor work when recovery ends with %s",
    async (scenario) => {
      const { defineAction } = await import("../action.js");
      const runStore = await import("../agent/run-store.js");
      const history = await import("./run-history.js");
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      const automation = precondition(`prior-work-${scenario}`, {
        mcpManaged: true,
      });
      const threadId = `thread-prior-${scenario}`;
      const turnId = `turn-prior-${scenario}`;
      const historyId = await history.startAutomationRun({
        owner: automation.resource.owner,
        automation: automation.name,
        path: automation.resource.path,
        runId: "prior",
        threadId,
      });
      getThreadMock.mockResolvedValueOnce({
        id: threadId,
        title: "Interrupted",
        preview: "",
        messageCount: 1,
        threadData: JSON.stringify({
          messages: [
            {
              role: "user",
              content: [{ type: "text", text: "Send the report." }],
              metadata: { custom: { submittedTurnId: turnId } },
            },
          ],
        }),
      });
      const journal = vi
        .spyOn(runStore, "getCurrentTurnRunEventsForThread")
        .mockImplementation(async (journalThreadId, journalTurnId) => [
          {
            runId: "prior",
            seq: 0,
            event: { type: "tool_start", tool: "prior-action", input: {} },
          },
          {
            runId: "prior",
            seq: 1,
            event: {
              type: "tool_done",
              tool: "prior-action",
              result: "Sent",
              completedSideEffect: true,
            },
          },
          ...(await persistedRunEventsForTest(journalThreadId, journalTurnId)),
        ]);
      const claim = vi
        .spyOn(runStore, "tryClaimRunSlot")
        .mockImplementation(async (id, runId, _staleMs, options) => {
          await runStore.insertRun(runId, id, options!.turnId!, {
            dispatchMode: "background",
            afterInsert: options!.afterInsert,
          });
          return { claimed: true, activeRunId: null };
        });
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
        async (opts) => {
          expect(opts.actionCaller).toBe("mcp");
          if (scenario === "no-op")
            await opts.actions["automation-no-op"].run({
              reason: "No remaining work.",
            });
          opts.send({ type: "text", text: "The prior send is complete." });
          return usage;
        },
      );
      try {
        const promise = runBackgroundAutomation(
          runOptions(automation, {
            historyId,
            resume: {
              historyId,
              threadId,
              turnId,
              previousRunId: "prior",
              hardDeadlineAt: Date.now() + 60_000,
            },
          }),
          {
            ...standardDeps,
            getActions: () => ({
              "prior-action": {
                ...defineAction({
                  description: "Complete the prior automation action.",
                  run: vi.fn(),
                }),
                confirmsAutomationWork: scenario !== "progress-only",
              },
            }),
          },
        );
        if (scenario === "progress-only")
          await expect(promise).rejects.toMatchObject({
            errorCode: "automation_no_confirmed_work",
          });
        else {
          await expect(promise).resolves.toMatchObject({ status: "success" });
          expect(await history.getAutomationRun(historyId)).toMatchObject({
            status: "success",
          });
        }
      } finally {
        journal.mockRestore();
        claim.mockRestore();
      }
    },
  );

  it("recovers a completed durable step when recovery has no tool_done event", async () => {
    const runStore = await import("../agent/run-store.js");
    const history = await import("./run-history.js");
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    const automation = precondition("receipt-without-tool-done");
    const threadId = "thread-receipt-without-tool-done";
    const turnId = "turn-receipt-without-tool-done";
    const historyId = await history.startAutomationRun({
      owner: automation.resource.owner,
      automation: automation.name,
      path: automation.resource.path,
      runId: "prior-worker",
      threadId,
    });
    getThreadMock.mockResolvedValueOnce({
      id: threadId,
      title: "Interrupted",
      preview: "",
      messageCount: 1,
      threadData: JSON.stringify({
        messages: [
          {
            role: "user",
            content: [{ type: "text", text: "Send the report." }],
            metadata: { custom: { submittedTurnId: turnId } },
          },
        ],
      }),
    });
    const persistedEvents = vi
      .spyOn(runStore, "getCurrentTurnRunEventsForThread")
      .mockImplementation(async (journalThreadId, journalTurnId) => [
        {
          runId: "prior-worker",
          seq: 0,
          event: {
            type: "tool_start",
            id: "send-report-call",
            tool: "send-report",
            input: { recipient: "fixture@example.test" },
          },
        },
        ...(await persistedRunEventsForTest(journalThreadId, journalTurnId)),
      ]);
    const completedSteps = vi
      .spyOn(runStore, "getCompletedAgentExecutionSteps")
      .mockResolvedValue([
        {
          stepId: "send-report-call",
          operationId: "send-report-call",
          toolName: "send-report",
          inputJson: JSON.stringify({
            argumentsHash: "a".repeat(64),
            input: { recipient: "fixture@example.test" },
          }),
          resultJson: JSON.stringify({
            result: "Report delivered",
            isError: false,
            completedSideEffect: true,
          }),
        },
      ]);
    const claim = vi
      .spyOn(runStore, "tryClaimRunSlot")
      .mockImplementation(async (id, runId, _staleMs, options) => {
        await runStore.insertRun(runId, id, options!.turnId!, {
          dispatchMode: "background",
          afterInsert: options!.afterInsert,
        });
        return { claimed: true, activeRunId: null };
      });
    const actionRun = vi.fn(async () => "Report delivered");
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
      async (opts) => {
        expect(opts.recoverCompletedExecutionSteps).toBe(true);
        expect(JSON.stringify(opts.messages)).toContain("Report delivered");
        opts.send({ type: "text", text: "The report was delivered." });
        return usage;
      },
    );

    try {
      await expect(
        runBackgroundAutomation(
          runOptions(automation, {
            historyId,
            resume: {
              historyId,
              threadId,
              turnId,
              previousRunId: "prior-worker",
              hardDeadlineAt: Date.now() + 60_000,
            },
          }),
          {
            ...standardDeps,
            getActions: () => ({
              "send-report": {
                run: actionRun,
                confirmsAutomationWork: true,
              },
            }),
          },
        ),
      ).resolves.toMatchObject({ status: "success" });
      expect(persistedEvents).toHaveBeenCalledWith(threadId, turnId);
      expect(completedSteps).toHaveBeenCalledWith(threadId, turnId, [
        "send-report-call",
      ]);
      expect(actionRun).not.toHaveBeenCalled();
      expect(await history.getAutomationRun(historyId)).toMatchObject({
        status: "success",
      });
    } finally {
      persistedEvents.mockRestore();
      completedSteps.mockRestore();
      claim.mockRestore();
    }
  });

  it("fails the run when its completion transcript was not persisted", async () => {
    const name = "completion-transcript-not-persisted";
    updateThreadDataMock
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    await expect(
      runBackgroundAutomation(runOptions(precondition(name)), standardDeps),
    ).rejects.toThrow("was not updated while saving run");

    const run = (await pglite
      .prepare("SELECT status FROM automation_runs WHERE automation = ?")
      .get(name)) as { status: string };
    expect(run.status).toBe("error");
  });

  it.each(["nothing-needed", "journal-no-op", "failed-send", "confirmed-work"])(
    "settles a declared no-op: %s",
    async (scenario) => {
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
        async (opts) => {
          expect(opts.systemPrompt).toContain("automation-no-op");
          if (scenario === "failed-send") {
            opts.send({
              type: "tool_done",
              tool: "send-digest",
              result: "HTTP 503: notification rejected",
              isError: true,
              errorCode: "http_503",
            });
          } else if (scenario === "confirmed-work") {
            opts.send({
              type: "tool_done",
              tool: "send-digest",
              result: "Sent",
              completedSideEffect: true,
            });
          }
          if (scenario === "journal-no-op") {
            opts.send({
              type: "tool_done",
              tool: "automation-no-op",
              result: JSON.stringify({
                status: "skipped",
                reason: "No urgent mail found.",
              }),
              replayed: true,
            });
          } else {
            const declaration = await opts.actions["automation-no-op"].run({
              reason: "No urgent mail found.",
            });
            expect(declaration).toEqual({
              status: "skipped",
              reason: "No urgent mail found.",
            });
          }
          opts.send({ type: "text", text: "No notification was sent." });
          return usage;
        },
      );
      const adapters = await import("../integrations/adapters/index.js");
      const sendMessageToTarget = vi.fn();
      const adapter = vi.spyOn(adapters, "getDefaultAdapter").mockReturnValue({
        formatAgentResponse: (text: string) => ({ text }),
        sendMessageToTarget,
      } as any);
      const name = `declared-no-op-${scenario}`;
      try {
        const run = runBackgroundAutomation(
          runOptions(
            precondition(
              name,
              scenario === "nothing-needed" || scenario === "journal-no-op"
                ? {
                    deliveryPlatform: "slack",
                    deliveryDestination: "example-channel",
                  }
                : {},
            ),
          ),
          { ...standardDeps, getInitialToolNames: () => ["list-events"] },
        );
        if (scenario === "failed-send") {
          await expect(run).rejects.toMatchObject({ errorCode: "http_503" });
        } else {
          await expect(run).resolves.toMatchObject({
            status: scenario === "confirmed-work" ? "success" : "skipped",
            ...(scenario !== "confirmed-work"
              ? { reason: "No urgent mail found." }
              : {}),
          });
        }
        expect(sendMessageToTarget).not.toHaveBeenCalled();
        expect(
          await pglite
            .prepare(
              "SELECT status, error FROM automation_runs WHERE automation = ?",
            )
            .get(name),
        ).toMatchObject({
          status:
            scenario === "nothing-needed" || scenario === "journal-no-op"
              ? "skipped"
              : scenario === "failed-send"
                ? "error"
                : "success",
          ...(scenario === "nothing-needed" || scenario === "journal-no-op"
            ? { error: "No urgent mail found." }
            : {}),
        });
      } finally {
        adapter.mockRestore();
      }
    },
  );

  it("withholds tools the app's action surface excludes from the automation", async () => {
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    const handler = (name: string) => ({
      tool: { description: name, parameters: { type: "object" as const } },
      readOnly: true,
      run: async () => ({ ok: true }),
    });
    let seen: string[] = [];
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
      async (opts) => {
        seen = Object.keys(opts.actions);
        await opts.actions["automation-no-op"].run({
          reason: "Nothing to do.",
        });
        return usage;
      },
    );
    const resolveActionSurface = vi.fn(() => ({
      allowedActionNames: ["allowed-probe"],
    }));
    await runBackgroundAutomation(runOptions(precondition("surface-probe")), {
      ...standardDeps,
      getActions: () => ({
        "allowed-probe": handler("allowed-probe"),
        "denied-probe": handler("denied-probe"),
      }),
      resolveActionSurface,
    });
    expect(resolveActionSurface).toHaveBeenCalledWith(
      expect.objectContaining({
        automation: { name: "surface-probe" },
        availableActionNames: ["allowed-probe", "denied-probe"],
      }),
    );
    expect(seen).toContain("allowed-probe");
    expect(seen).toContain("automation-no-op");
    expect(seen).not.toContain("denied-probe");
  });

  it("rejects a no-op declaration without a reason", async () => {
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
      async (opts) => {
        await expect(
          opts.actions["automation-no-op"].run({ reason: "  " }),
        ).rejects.toThrow();
        return usage;
      },
    );
    await expect(
      runBackgroundAutomation(
        runOptions(precondition("invalid-no-op")),
        standardDeps,
      ),
    ).rejects.toMatchObject({ errorCode: "automation_no_confirmed_work" });
  });

  it.each([false, true])(
    "does not deliver a report or report success after an uncertain write (isError: %s)",
    async (isError) => {
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
        async (opts) => {
          await opts.send({
            type: "tool_done",
            tool: "record-report",
            result: "Recorded",
            completedSideEffect: true,
          });
          await opts.send({
            type: "tool_done",
            tool: "send-report",
            ...(isError ? { isError: true as const } : {}),
            outcomeUnknown: true,
            result: "PRIVATE_PROVIDER_RESPONSE",
          });
          await opts.send({ type: "text", text: "Report ready." });
          return usage;
        },
      );
      const adapters = await import("../integrations/adapters/index.js");
      const sendMessageToTarget = vi.fn();
      const adapter = vi.spyOn(adapters, "getDefaultAdapter").mockReturnValue({
        formatAgentResponse: (text: string) => ({ text }),
        sendMessageToTarget,
      } as never);
      try {
        await expect(
          runBackgroundAutomation(
            runOptions(
              precondition("uncertain-with-delivery", {
                deliveryPlatform: "slack",
                deliveryDestination: "example-channel",
              }),
            ),
            standardDeps,
          ),
        ).rejects.toMatchObject({
          errorCode: "write_tool_outcome_unknown",
          message: expect.stringContaining(
            "An action may already have applied.",
          ),
        });
        expect(sendMessageToTarget).not.toHaveBeenCalled();
      } finally {
        adapter.mockRestore();
      }
    },
  );

  it("keeps the unknown action warning in persisted history without copying provider data", async () => {
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    const privateValue = "PRIVATE_CUSTOMER_SENTINEL";
    const warning =
      "An action may already have applied. Check its current state before retrying.";
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
      async (opts) => {
        await opts.send({
          type: "tool_done",
          tool: "send-report",
          isError: true,
          outcomeUnknown: true,
          errorCode: "http_503",
          result: `${privateValue} ${"provider response ".repeat(100)}`,
        });
        await opts.send({
          type: "tool_done",
          tool: "send-report",
          isError: true,
          result: "Retry refused",
        });
        return usage;
      },
    );
    const name = "unknown-long-provider-result";
    const run = runBackgroundAutomation(
      runOptions(precondition(name), { manual: true }),
      standardDeps,
    );
    await expect(run).rejects.toMatchObject({
      errorCode: "write_tool_outcome_unknown",
      message: expect.stringContaining(warning),
    });
    const row = (await pglite
      .prepare("SELECT status, error FROM automation_runs WHERE automation = ?")
      .get(name)) as { status: string; error: string };
    expect(row.status).toBe("error");
    expect(row.error.startsWith(warning)).toBe(true);
    expect(row.error).not.toContain("provider response");
    expect(row.error).not.toContain(privateValue);
  });

  it.each(["dispatched redirect", "pre-dispatch rejection"])(
    "reports the outcome of a %s without exposing request data",
    async (scenario) => {
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      const { runAgentLoop: actualLoop } = await vi.importActual<
        typeof import("../agent/production-agent.js")
      >("../agent/production-agent.js");
      const { createFetchToolEntry } =
        await import("../extensions/fetch-tool.js");
      const dispatched = scenario === "dispatched redirect";
      const diagnostic = dispatched
        ? "Redirect URL is not in the allowlist for the referenced keys."
        : 'URL "https://93.184.216.34/denied" is not in the allowlist for the referenced keys. Check your key settings.';
      const warning =
        "An action may already have applied. Check its current state before retrying.";
      const calls = [
        dispatched ? "https://1.1.1.1/allowed" : "https://93.184.216.34/denied",
        ...(dispatched ? ["https://1.1.1.1/other"] : []),
      ];
      let turn = 0;
      const engine: AgentEngine = {
        ...testEngine,
        capabilities: {
          thinking: false,
          promptCaching: false,
          vision: false,
          computerUse: false,
          parallelToolCalls: false,
        },
        async *stream(): AsyncIterable<EngineEvent> {
          const url = calls[turn++];
          if (url) {
            yield {
              type: "assistant-content",
              parts: [
                {
                  type: "tool-call",
                  id: `post-${turn}`,
                  name: "web-request",
                  input: {
                    url,
                    method: "POST",
                    headers: '{"Authorization":"${keys.TEST_KEY}"}',
                    body: '{"private":"customer-fixture-value"}',
                  },
                },
              ],
            };
            yield { type: "stop", reason: "tool_use" };
          } else {
            yield {
              type: "assistant-content",
              parts: [{ type: "text", text: "Done." }],
            };
            yield { type: "stop", reason: "end_turn" };
          }
        },
      };
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response(null, {
          status: 302,
          headers: { location: "https://93.184.216.34/denied" },
        }),
      );
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
        actualLoop,
      );
      const name = `web-request-${dispatched ? "unknown" : "rejected"}`;
      try {
        const run = runBackgroundAutomation(
          runOptions(precondition(name), { manual: true }),
          {
            ...standardDeps,
            engine,
            getActions: () =>
              createFetchToolEntry({
                resolveKeys: async (text) => ({
                  resolved: text.replace(
                    "${keys.TEST_KEY}",
                    "fake-secret-value",
                  ),
                  usedKeys: text.includes("${keys.TEST_KEY}")
                    ? ["TEST_KEY"]
                    : [],
                  secretValues: ["fake-secret-value"],
                }),
                validateUrl: async (url) => url.startsWith("https://1.1.1.1/"),
              }),
          },
        );
        await expect(run).rejects.toMatchObject({
          errorCode: dispatched
            ? "write_tool_outcome_unknown"
            : "web_request_url_blocked",
          message: expect.stringContaining(dispatched ? warning : diagnostic),
        });
        await expect(run).rejects.not.toThrow(
          dispatched ? diagnostic : warning,
        );
        const row = (await pglite
          .prepare(
            "SELECT status, error FROM automation_runs WHERE automation = ?",
          )
          .get(name)) as { status: string; error: string };
        expect(row.status).toBe("error");
        expect(row.error.startsWith(warning)).toBe(dispatched);
        expect(row.error.includes(warning)).toBe(dispatched);
        expect(row.error.includes(diagnostic)).toBe(!dispatched);
        expect(row.error).not.toContain("fake-secret-value");
        expect(row.error).not.toContain("customer-fixture-value");
        expect(fetchSpy).toHaveBeenCalledTimes(dispatched ? 1 : 0);
        const liveHistory = (await pglite
          .prepare("SELECT run_id FROM automation_runs WHERE automation = ?")
          .get(name)) as { run_id: string };
        const runStore = await import("../agent/run-store.js");
        const events = (
          await runStore.getRunEventsSince(liveHistory.run_id, 0)
        ).map(({ eventData }) => JSON.parse(eventData));
        const blockedEvent = expect.objectContaining({
          type: "tool_done",
          errorCode: "web_request_url_blocked",
          outcomeUnknown: true,
          result: expect.stringContaining(diagnostic),
        });
        const guardedEvent = expect.objectContaining({
          type: "tool_done",
          result: expect.stringContaining(
            "an earlier web-request call in this turn may have already applied",
          ),
        });
        for (const expected of dispatched ? [blockedEvent, guardedEvent] : [])
          expect(events).toContainEqual(expected);
        const history = await import("./run-history.js");
        const { inspectAutomationRecovery } =
          await import("./automation-recovery.js");
        const recoveryRunId = `recovery-${name}`;
        const threadId = `thread-${recoveryRunId}`;
        const automation = precondition(name);
        const historyId = await history.startAutomationRun({
          owner: automation.resource.owner,
          automation: name,
          path: automation.resource.path,
          runId: recoveryRunId,
          threadId,
        });
        await runStore.insertRun(recoveryRunId, threadId, recoveryRunId);
        const toolEvents = events.filter((event) => event.type === "tool_done");
        for (const [seq, event] of toolEvents.entries()) {
          await runStore.insertRunEvent(
            recoveryRunId,
            seq,
            JSON.stringify(event),
          );
        }
        expect(
          await runStore.updateRunStatusIfRunning(recoveryRunId, "completed"),
        ).toBe(true);
        const recovery = await inspectAutomationRecovery(
          automation.resource,
          {
            ...automation.meta,
            lastRun: new Date().toISOString(),
            lastHistoryId: historyId,
          },
          new Date(),
        );
        expect(recovery).toMatchObject({
          state: "settle",
          status: "error",
          errorCode: dispatched
            ? "write_tool_outcome_unknown"
            : "web_request_url_blocked",
          error: expect.stringContaining(dispatched ? warning : diagnostic),
        });
        if (recovery?.state !== "settle")
          throw new Error("Expected settlement");
        expect(recovery.error?.startsWith(warning)).toBe(dispatched);
        expect(recovery.error?.includes(warning)).toBe(dispatched);
        expect(recovery.error?.includes(diagnostic)).toBe(!dispatched);
        expect(recovery.error).not.toContain("fake-secret-value");
        expect(recovery.error).not.toContain("customer-fixture-value");
      } finally {
        fetchSpy.mockRestore();
      }
    },
  );

  it.each([
    { trackProgress: false, status: 429 },
    { trackProgress: false, status: 503 },
    { trackProgress: true, status: 503 },
    { trackProgress: false, status: 200 },
    { trackProgress: false, status: 200, tool: "provider-api-request" },
  ])(
    "rejects a real HTTP $status send failure (progress bookkeeping: $trackProgress)",
    async ({ trackProgress, status, tool = "web-request" }) => {
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      const { runAgentLoop: actualLoop } = await vi.importActual<
        typeof import("../agent/production-agent.js")
      >("../agent/production-agent.js");
      const { createFetchToolEntry } =
        await import("../extensions/fetch-tool.js");
      const { createProgressToolEntries } =
        await import("../progress/actions.js");
      const { createProviderApiRequestAction } =
        await import("../provider-api/actions/provider-api.js");
      let requests = 0;
      const engine: AgentEngine = {
        ...testEngine,
        capabilities: {
          thinking: false,
          promptCaching: false,
          vision: false,
          computerUse: false,
          parallelToolCalls: false,
        },
        async *stream(): AsyncIterable<EngineEvent> {
          if (requests++ === 0) {
            yield {
              type: "assistant-content",
              parts: [
                ...(trackProgress
                  ? [
                      {
                        type: "tool-call" as const,
                        id: "progress-1",
                        name: "manage-progress",
                        input: { action: "start", title: "Send weekly digest" },
                      },
                    ]
                  : []),
                {
                  type: "tool-call",
                  id: "send-1",
                  name: tool,
                  input:
                    tool === "provider-api-request"
                      ? {
                          provider: "slack",
                          path: "/chat.postMessage",
                          method: "POST",
                          body: { text: "Digest" },
                        }
                      : {
                          url:
                            status === 200
                              ? "https://slack.com/api/chat.postMessage"
                              : "https://93.184.216.34/digest",
                          method: "POST",
                          body: '{"text":"Digest"}',
                        },
                },
                ...(tool === "provider-api-request"
                  ? [
                      {
                        type: "tool-call" as const,
                        id: "no-op-1",
                        name: "automation-no-op",
                        input: { reason: "No notification was needed." },
                      },
                    ]
                  : []),
              ],
            };
            yield { type: "stop", reason: "tool_use" };
          } else {
            yield {
              type: "assistant-content",
              parts: [{ type: "text", text: "No notification was sent." }],
            };
            yield { type: "stop", reason: "end_turn" };
          }
        },
      };
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response(
          status === 200
            ? JSON.stringify({ ok: false, error: "invalid_auth" })
            : "Delivery unavailable",
          {
            status,
            statusText: "Unavailable",
          },
        ),
      );
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
        actualLoop,
      );
      try {
        await expect(
          runBackgroundAutomation(
            runOptions(precondition("http-digest"), { manual: true }),
            {
              ...standardDeps,
              engine,
              getActions: () => ({
                ...createFetchToolEntry(),
                ...createProgressToolEntries(() => "alice@agent-native.test"),
                "provider-api-request": createProviderApiRequestAction({
                  executeRequest: async () => ({
                    response: {
                      ok: false,
                      status: 200,
                      json: { ok: false, error: "invalid_auth" },
                    },
                  }),
                }),
              }),
            },
          ),
        ).rejects.toMatchObject({
          errorCode:
            tool === "provider-api-request"
              ? "provider_api_rejected"
              : "write_tool_outcome_unknown",
          message: expect.stringContaining(
            tool === "provider-api-request"
              ? `HTTP ${status}`
              : "An action may already have applied.",
          ),
        });
        expect(requests).toBe(2);
        expect(assistantContent()).toContainEqual(
          expect.objectContaining({
            type: "tool-call",
            toolName: tool,
          }),
        );
      } finally {
        fetchSpy.mockRestore();
      }
    },
  );

  it.each(["No notification was sent.", "Everything is complete."])(
    "rejects a prose-only finish: %s",
    async (text) => {
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
        async (opts) => {
          await opts.send?.({ type: "text", text });
          return usage;
        },
      );
      await expect(
        runBackgroundAutomation(
          runOptions(precondition(`prose-only-${text.length}`)),
          standardDeps,
        ),
      ).rejects.toMatchObject({ errorCode: "automation_no_confirmed_work" });
    },
  );

  it.each(["delivered", "empty", "preparation", "failure", "action-only"])(
    "settles configured delivery: %s",
    async (scenario) => {
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      const adapters = await import("../integrations/adapters/index.js");
      const sendMessageToTarget = vi.fn(async () => {
        if (scenario === "failure")
          throw Object.assign(new Error("Slack delivery rejected"), {
            errorCode: "http_503",
          });
      });
      const adapter = vi.spyOn(adapters, "getDefaultAdapter").mockReturnValue({
        formatAgentResponse: (text: string) => ({
          text,
          platformContext: {},
        }),
        sendMessageToTarget,
      } as any);
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
        async (opts) => {
          if (scenario === "preparation") {
            await opts.send?.({
              type: "text",
              text: "I will gather the digest.",
            });
            await opts.send?.({
              type: "tool_done",
              tool: "list-events",
              result: "[]",
            });
          } else if (scenario === "action-only") {
            await opts.send?.({
              type: "tool_done",
              tool: "send-notification",
              result: "Sent",
              completedSideEffect: true,
            });
          } else if (scenario !== "empty") {
            await opts.send?.({ type: "text", text: "Your weekly digest." });
          }
          return usage;
        },
      );
      try {
        const run = runBackgroundAutomation(
          runOptions(
            precondition(`delivery-${scenario}`, {
              deliveryPlatform: "slack",
              deliveryDestination: "example-channel",
            }),
          ),
          standardDeps,
        );
        if (scenario === "delivered" || scenario === "action-only") {
          await expect(run).resolves.toMatchObject({
            runId: expect.any(String),
          });
        } else {
          await expect(run).rejects.toMatchObject({
            errorCode:
              scenario === "failure"
                ? "http_503"
                : "automation_no_confirmed_work",
          });
          expect(assistantMessage().status).toMatchObject({
            type: "incomplete",
            reason: "error",
          });
        }
        expect(sendMessageToTarget).toHaveBeenCalledTimes(
          scenario === "delivered" || scenario === "failure" ? 1 : 0,
        );
      } finally {
        adapter.mockRestore();
      }
    },
  );

  it("does not resend after provider acceptance when the delivery receipt write is lost", async () => {
    const runStore = await import("../agent/run-store.js");
    const history = await import("./run-history.js");
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    const adapters = await import("../integrations/adapters/index.js");
    const automation = precondition("delivery-receipt-write-lost", {
      deliveryPlatform: "slack",
      deliveryDestination: "example-channel",
    });
    const historyId = await history.startAutomationRun({
      owner: automation.resource.owner,
      automation: automation.name,
      path: automation.resource.path,
    });
    const finish = vi
      .spyOn(history, "finishAutomationRun")
      .mockRejectedValueOnce(new Error("simulated process loss after send"));
    const sendMessageToTarget = vi.fn(async () => {});
    const adapter = vi.spyOn(adapters, "getDefaultAdapter").mockReturnValue({
      formatAgentResponse: (text: string) => ({ text }),
      sendMessageToTarget,
    } as any);
    const completeReceipt = vi
      .spyOn(runStore, "completeAgentExecutionStep")
      .mockRejectedValueOnce(new Error("simulated loss before receipt commit"));
    const runLoop = vi.mocked(runAgentLoopDirectWithSoftTimeout);
    const writeConfirmedReport = async (
      opts: Parameters<typeof runLoop>[0],
    ) => {
      await opts.send?.({
        type: "tool_done",
        id: "report-action",
        tool: "send-report",
        result: "Report prepared",
        completedSideEffect: true,
      });
      await opts.send?.({ type: "text", text: "Your weekly report." });
      return usage;
    };
    runLoop.mockImplementationOnce(writeConfirmedReport as any);

    try {
      await expect(
        runBackgroundAutomation(runOptions(automation, { historyId }), {
          ...standardDeps,
          getActions: () => ({
            "send-report": { run: vi.fn(), confirmsAutomationWork: true },
          }),
        }),
      ).rejects.toMatchObject({
        errorCode: "background_automation_history_write_failed",
      });
      expect(sendMessageToTarget).toHaveBeenCalledOnce();

      const previous = await history.getAutomationRun(historyId);
      expect(previous).toMatchObject({
        threadId: expect.any(String),
        runId: expect.any(String),
        status: "running",
      });
      finish.mockRestore();
      const turnId = previous!.runId!;
      const step = (await pglite
        .prepare(
          `SELECT status FROM agent_execution_steps
           WHERE thread_id = ? AND turn_id = ?
             AND step_id = 'background-automation-delivery'`,
        )
        .get(previous!.threadId, turnId)) as { status: string } | undefined;
      expect(step).toEqual({ status: "dispatched" });

      const interruptedThread = {
        id: previous!.threadId!,
        title: "Interrupted automation",
        preview: "",
        messageCount: 1,
        threadData: JSON.stringify({
          messages: [
            {
              id: "automation-prompt",
              role: "user",
              content: [{ type: "text", text: "Send the reminders." }],
              metadata: { custom: { submittedTurnId: turnId } },
            },
          ],
        }),
      };
      getThreadMock.mockResolvedValue(interruptedThread);
      runLoop.mockImplementationOnce(async (opts) => {
        await opts.send?.({
          type: "tool_done",
          id: "report-action",
          tool: "send-report",
          result: "Report prepared",
          completedSideEffect: true,
        });
        return usage;
      });
      await expect(
        runBackgroundAutomation(
          runOptions(automation, {
            historyId,
            resume: {
              historyId,
              threadId: previous!.threadId!,
              turnId,
              previousRunId: previous!.runId!,
              hardDeadlineAt: Date.now() + 60_000,
            },
          }),
          {
            ...standardDeps,
            getActions: () => ({
              "send-report": { run: vi.fn(), confirmsAutomationWork: true },
            }),
          },
        ),
      ).rejects.toMatchObject({
        errorCode: "background_automation_delivery_unknown",
      });
      expect(sendMessageToTarget).toHaveBeenCalledOnce();
      const replayedStep = (await pglite
        .prepare(
          `SELECT status FROM agent_execution_steps
           WHERE thread_id = ? AND turn_id = ?
             AND step_id = 'background-automation-delivery'`,
        )
        .get(previous!.threadId, turnId)) as { status: string } | undefined;
      expect(replayedStep).toEqual({ status: "unknown" });
      const previousProjection = (await pglite
        .prepare(
          `SELECT thread_projection_pending FROM agent_runs WHERE id = ?`,
        )
        .get(previous!.runId!)) as { thread_projection_pending: boolean };
      expect(previousProjection.thread_projection_pending).toBe(false);
    } finally {
      getThreadMock.mockReset();
      finish.mockRestore();
      completeReceipt.mockRestore();
      adapter.mockRestore();
    }
  });

  it("keeps a resume retryable when its predecessor projection is deferred", async () => {
    const runStore = await import("../agent/run-store.js");
    const history = await import("./run-history.js");
    const { AutomationRecoveryProjectionDeferredError } =
      await import("./automation-recovery.js");
    const automation = precondition("projection-deferred");
    const historyId = await history.startAutomationRun({
      owner: automation.resource.owner,
      automation: automation.name,
      path: automation.resource.path,
    });
    const retryProjection = vi
      .spyOn(runStore, "retryRunThreadProjection")
      .mockResolvedValueOnce({ state: "deferred" });

    try {
      await expect(
        runBackgroundAutomation(
          runOptions(automation, {
            historyId,
            resume: {
              historyId,
              threadId: "thread-projection-deferred",
              turnId: "turn-projection-deferred",
              previousRunId: "run-projection-deferred",
              hardDeadlineAt: Date.now() + 60_000,
            },
          }),
          standardDeps,
        ),
      ).rejects.toBeInstanceOf(AutomationRecoveryProjectionDeferredError);
      expect(await history.getAutomationRun(historyId)).toMatchObject({
        finishedAt: null,
        status: "running",
      });
      expect(await countRowsWithPrefix("job-projection-deferred")).toBe(0);
    } finally {
      retryProjection.mockRestore();
    }
  });

  it.each([false, true])(
    "rejects an undelivered digest (successful read: %s)",
    async (readSucceeded) => {
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
        async (opts) => {
          if (readSucceeded)
            await opts.send?.({
              type: "tool_done",
              tool: "list-events",
              result: "[]",
            });
          await opts.send?.({
            type: "tool_done",
            tool: "send-digest",
            result: "Slack connection is unavailable",
            isError: true,
            completedSideEffect: false,
          });
          await opts.send?.({
            type: "text",
            text: "No notification was sent.",
          });
          await opts.send?.({ type: "done" });
          return {
            inputTokens: 0,
            outputTokens: 0,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            model: "test-model",
          };
        },
      );
      const name = `undelivered-digest-${readSucceeded}`;
      const options = {
        automation: {
          name,
          meta: { schedule: "* * * * *", enabled: true },
          body: "Send the Slack digest.",
          resource: {
            owner: "alice@agent-native.test",
            path: `jobs/${name}.md`,
          } as any,
        },
        ownerEmail: "alice@agent-native.test",
        prompt: "Send the Slack digest.",
        threadTitle: `Job: ${name}`,
        runIdPrefix: `job-${name}`,
        usageLabel: name,
        manual: true,
      };
      await expect(
        runBackgroundAutomation(options, {
          getActions: () => ({}),
          getSystemPrompt: async () => "system",
          engine: testEngine,
        }),
      ).rejects.toMatchObject({
        errorCode: "automation_no_confirmed_work",
        message: expect.stringContaining("Slack connection is unavailable"),
      });
      const row = (await pglite
        .prepare(
          "SELECT status, error_code, run_id FROM automation_runs WHERE automation = ?",
        )
        .get(name)) as { status: string; error_code: string; run_id: string };
      expect(row).toMatchObject({
        status: "error",
        error_code: "automation_no_confirmed_work",
      });
      expect(assistantMessage().status).toMatchObject({
        type: "incomplete",
        reason: "error",
      });
      const { getRun } = await import("../agent/run-manager.js");
      const coreRun = getRun(row.run_id)!;
      await coreRun.finalized;
      expect(coreRun.status).toBe("errored");
      expect(coreRun.events.at(-1)?.event).toMatchObject({
        type: "error",
        errorCode: "automation_no_confirmed_work",
      });
      expect(
        await pglite
          .prepare("SELECT status, error_code FROM agent_runs WHERE id = ?")
          .get(row.run_id),
      ).toMatchObject({
        status: "errored",
        error_code: "automation_no_confirmed_work",
      });
    },
  );
});

describe("default selection reaches new chats and background runs", () => {
  it("preserves app overrides on shared changes, honors app changes and resets only explicitly", async () => {
    const { registerAgentEngine, resolveEngine, getStoredModelForEngine } =
      await import("../agent/engine/index.js");
    const { unregisterAgentEngine } =
      await import("../agent/engine/registry.js");
    const {
      writeAgentAppModelDefaultSettings,
      resetAgentAppModelDefaultSettings,
    } = await import("../agent/app-model-defaults.js");
    const { selectDefaultAgentEngine } =
      await import("../scripts/agent-engines/set-agent-engine.js");
    const { run: manageEngine } =
      await import("../scripts/agent-engines/manage-agent-engine.js");
    const { runWithRequestContext } =
      await import("../server/request-context.js");
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    const ctx = {
      userEmail: "default-model@example.test",
      orgScope: "personal" as const,
    };
    const fakeEngine = {
      ...testEngine,
      name: "default-model-fixture",
      defaultModel: "claude-sonnet-5-5",
      supportedModels: ["claude-sonnet-5-5", "gpt-6-luna", "app-choice"],
    };
    registerAgentEngine({
      ...fakeEngine,
      label: "Fixture",
      description: "",
      capabilities: {},
      requiredEnvVars: [],
      create: () => fakeEngine,
    });
    try {
      await writeAgentAppModelDefaultSettings(ctx, "calendar", {
        engine: fakeEngine.name,
        model: "gpt-6-luna",
      });
      await runWithRequestContext(ctx, async () => {
        const engine = await resolveEngine({ appId: "calendar" });
        expect(
          await getStoredModelForEngine(engine, { appId: "calendar" }),
        ).toBe("gpt-6-luna");
        expect(
          await selectDefaultAgentEngine(
            {
              engine: fakeEngine.name,
              model: "claude-sonnet-5-5",
              appId: "calendar",
            },
            {
              actionName: "manage-agent-engine",
              attribution: auditAttribution({ caller: "tool" }),
            },
          ),
        ).toMatchObject({
          status: "selected",
          scope: "user",
          effective: { model: "gpt-6-luna", source: "app-default" },
        });
        const newChatEngine = await resolveEngine({ appId: "calendar" });
        expect(
          await getStoredModelForEngine(newChatEngine, { appId: "calendar" }),
        ).toBe("gpt-6-luna");
        const inheritingEngine = await resolveEngine({ appId: "mail" });
        expect(
          await getStoredModelForEngine(inheritingEngine, { appId: "mail" }),
        ).toBe("claude-sonnet-5-5");
        const changed = JSON.parse(
          await manageEngine({
            action: "set-app-default",
            appId: "calendar",
            engine: fakeEngine.name,
            model: "app-choice",
          }),
        );
        expect(changed).toMatchObject({
          requestedScope: "app",
          model: "app-choice",
        });
      });
      for (const pinned of [false, true]) {
        vi.mocked(runAgentLoopDirectWithSoftTimeout).mockClear();
        await runBackgroundAutomation(
          {
            automation: {
              name: "model-precedence",
              meta: {
                schedule: "* * * * *",
                enabled: true,
                ...(pinned ? { model: "gpt-6-luna" } : {}),
              },
              body: "Return a short status.",
              resource: {
                owner: ctx.userEmail,
                path: "jobs/model-precedence.md",
              } as any,
            },
            ownerEmail: ctx.userEmail,
            requestContext: { orgScope: ctx.orgScope },
            prompt: "Return a short status.",
            threadTitle: "Job: model precedence",
            runIdPrefix: `job-model-${pinned}`,
            usageLabel: "recurring-job:model-precedence",
          },
          {
            appId: "calendar",
            getActions: () => ({}),
            getSystemPrompt: async () => "system",
          },
        );
        expect(
          vi.mocked(runAgentLoopDirectWithSoftTimeout).mock.calls.at(-1)?.[0],
        ).toMatchObject({
          engine: { name: fakeEngine.name },
          model: pinned ? "gpt-6-luna" : "app-choice",
        });
      }
      await runWithRequestContext(ctx, async () => {
        const reset = JSON.parse(
          await manageEngine({
            action: "reset-app-default",
            appId: "calendar",
          }),
        );
        expect(reset).toMatchObject({
          requestedScope: "app",
          engine: null,
          model: null,
        });
        const inheritedEngine = await resolveEngine({ appId: "calendar" });
        expect(
          await getStoredModelForEngine(inheritedEngine, { appId: "calendar" }),
        ).toBe("claude-sonnet-5-5");
      });
    } finally {
      unregisterAgentEngine(fakeEngine.name);
      await resetAgentAppModelDefaultSettings(ctx, "calendar");
      const { deleteUserSetting } =
        await import("../settings/user-settings.js");
      await deleteUserSetting(ctx.userEmail, "agent-engine");
    }
  });
});

describe("runBackgroundAutomation — background-run self-claim", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it.each([
    { triggerType: undefined, manual: false, timezone: "America/New_York" },
    {
      triggerType: "schedule" as const,
      manual: false,
      timezone: "America/New_York",
    },
    {
      triggerType: "event" as const,
      manual: false,
      timezone: "America/New_York",
    },
    {
      triggerType: "webhook" as const,
      manual: false,
      timezone: "America/New_York",
    },
    {
      triggerType: "schedule" as const,
      manual: true,
      timezone: "America/New_York",
    },
    { triggerType: "schedule" as const, manual: false, timezone: undefined },
    { triggerType: "schedule" as const, manual: false, timezone: "not/a-zone" },
  ])(
    "gives $triggerType runs (manual=$manual, timezone=$timezone) chat's current date, time and timezone",
    async ({ triggerType, manual, timezone }) => {
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockClear();
      vi.stubEnv("TZ", "UTC");
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-10-06T00:26:52Z"));

      try {
        await runBackgroundAutomation(
          {
            automation: {
              name: "clock-check",
              meta: {
                schedule: "*/2 * * * *",
                enabled: true,
                timezone,
                triggerType,
              },
              body: "Report the current time.",
              resource: {
                owner: "alice@agent-native.test",
                path: "jobs/clock-check.md",
              } as any,
            },
            ownerEmail: "alice@agent-native.test",
            prompt: "Report the current time.",
            threadTitle: "Job: clock-check",
            runIdPrefix: "job-clock-check",
            usageLabel: "clock-check",
            manual,
          },
          {
            getActions: () => ({}),
            getSystemPrompt: async () => {
              // Setup can take time; inject the clock when execution starts.
              vi.setSystemTime(new Date("2026-10-06T00:28:52Z"));
              return "system";
            },
            engine: testEngine,
          },
        );

        const input = vi
          .mocked(runAgentLoopDirectWithSoftTimeout)
          .mock.calls.at(-1)?.[0];
        const eastern = timezone === "America/New_York";
        const expectedTimezone = eastern ? "America/New_York" : "UTC";
        expect(input?.systemPrompt).toContain("currentDate: 2026-10-06");
        expect(input?.systemPrompt).toContain(
          `currentDateInTimezone: ${eastern ? "2026-10-05" : "2026-10-06"}`,
        );
        expect(input?.systemPrompt).toContain(
          `currentTimezone: ${expectedTimezone}`,
        );
        expect(input?.systemPrompt).toMatch(
          /^system[\s\S]*<\/runtime-context>$/,
        );
        expect(input?.systemPrompt).not.toContain("currentUtc:");
        expect(input?.messages[0].content).toEqual([
          {
            type: "text",
            text: expect.stringMatching(
              /^Report the current time\.[\s\S]*currentUtc: 2026-10-06T00:28:52\.000Z/,
            ),
          },
        ]);
        expect(JSON.stringify(input?.messages)).toContain(
          `currentTimezone: ${expectedTimezone}`,
        );
        expect(JSON.stringify(input?.messages)).toContain(
          eastern ? "8:28:52 PM EDT" : "12:28:52 AM UTC",
        );
      } finally {
        vi.useRealTimers();
        vi.unstubAllEnvs();
      }
    },
  );

  it("keeps the outer hard timeout at the ten-minute background budget", () => {
    expect(BACKGROUND_RUN_HARD_TIMEOUT_MS).toBe(10 * 60_000);
  });

  it("self-claims its own run into background-processing instead of leaving it as an unclaimed background dispatch", async () => {
    const automation = {
      name: "daily-digest",
      meta: { schedule: "* * * * *", enabled: true, model: "test-model" },
      body: "Summarize the inbox.",
      resource: {
        owner: "alice@agent-native.test",
        path: "jobs/daily-digest.md",
      } as any,
    };

    const { runId } = await runBackgroundAutomation(
      {
        automation,
        ownerEmail: "alice@agent-native.test",
        prompt: "Summarize the inbox.",
        threadTitle: "Job: daily-digest",
        runIdPrefix: "job-daily-digest",
        usageLabel: "recurring-job:daily-digest",
      },
      {
        getActions: () => ({}),
        getSystemPrompt: async () => "system",
        engine: testEngine,
      },
    );

    await expect(dispatchModeOf(runId)).resolves.toBe("background-processing");
  });

  it("counts setup time against an absolute event deadline", async () => {
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockClear();
    const now = Date.now();
    const dateNow = vi.spyOn(Date, "now").mockReturnValue(now);

    try {
      await expect(
        runBackgroundAutomation(
          {
            automation: {
              name: "deadline-digest",
              meta: {
                schedule: "* * * * *",
                enabled: true,
                model: "test-model",
              },
              body: "Summarize the inbox.",
              resource: {
                owner: "alice@agent-native.test",
                path: "jobs/deadline-digest.md",
              } as any,
            },
            ownerEmail: "alice@agent-native.test",
            prompt: "Summarize the inbox.",
            threadTitle: "Job: deadline-digest",
            runIdPrefix: "job-deadline-digest",
            usageLabel: "recurring-job:deadline-digest",
            hardDeadlineAt: now + 100,
          },
          {
            getActions: async () => {
              dateNow.mockReturnValue(now + 101);
              return {};
            },
            getSystemPrompt: async () => "system",
            engine: testEngine,
          },
        ),
      ).rejects.toMatchObject({
        errorCode: "background_automation_hard_timeout",
      });
      expect(runAgentLoopDirectWithSoftTimeout).not.toHaveBeenCalled();
    } finally {
      dateNow.mockRestore();
    }
  });

  it("runs scheduled work under the background timeout regime, not the interactive clamp", async () => {
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockClear();

    await runBackgroundAutomation(
      {
        automation: {
          name: "weekly-report",
          meta: {
            schedule: "* * * * *",
            enabled: true,
            model: "test-model",
            maxIterations: 9,
            maxRunInputTokens: 123_456,
          },
          body: "Render the weekly report.",
          resource: {
            owner: "alice@agent-native.test",
            path: "jobs/weekly-report.md",
          } as any,
        },
        ownerEmail: "alice@agent-native.test",
        prompt: "Render the weekly report.",
        threadTitle: "Job: weekly-report",
        runIdPrefix: "job-weekly-report",
        usageLabel: "recurring-job:weekly-report",
      },
      {
        getActions: () => ({}),
        getSystemPrompt: async () => "system",
        engine: testEngine,
        appId: "calendar",
      },
    );

    const call = vi.mocked(runAgentLoopDirectWithSoftTimeout).mock.calls.at(-1);
    expect(call?.[0]).toMatchObject({
      appId: "calendar",
      maxIterations: 9,
      maxRunInputTokens: 123_456,
      maxOutputTokens: 64_000,
    });
    expect(call?.[2]).toMatchObject({ backgroundFunction: true });
    expect(call?.[3]).toBeDefined();
    expect(call?.[1]).toBeLessThan(BACKGROUND_RUN_HARD_TIMEOUT_MS);
  });

  it("records unavailable configured MCP tools with a specific failure code", async () => {
    const automationName = "missing-mcp-tool-check";
    await expect(
      runBackgroundAutomation(
        {
          automation: {
            name: automationName,
            meta: {
              schedule: "* * * * *",
              enabled: true,
              mcpTools: ["mcp__linear__search_issues"],
            },
            body: "Check Linear.",
            resource: {
              owner: "alice@agent-native.test",
              path: `jobs/${automationName}.md`,
            } as any,
          },
          ownerEmail: "alice@agent-native.test",
          prompt: "Check Linear.",
          threadTitle: "Job: missing MCP tool check",
          runIdPrefix: "job-missing-mcp-tool-check",
          usageLabel: "recurring-job:missing-mcp-tool-check",
        },
        {
          getActions: () => ({}),
          getSystemPrompt: async () => "system",
          engine: testEngine,
          appId: "calendar",
        },
      ),
    ).rejects.toMatchObject({ errorCode: "missing_tools" });

    const run = (await pglite
      .prepare(`SELECT error_code FROM automation_runs WHERE automation = ?`)
      .get(automationName)) as { error_code: string } | undefined;
    expect(run?.error_code).toBe("missing_tools");
  });

  it("forwards the automation's configured reasoningEffort into the agent loop", async () => {
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockClear();

    const reasoningEngine = {
      name: "test",
      defaultModel: "gpt-5.6-luna",
      supportedModels: ["gpt-5.6-luna"],
    } as any;

    await runBackgroundAutomation(
      {
        automation: {
          name: "weekly-report",
          meta: {
            schedule: "* * * * *",
            enabled: true,
            model: "gpt-5.6-luna",
            reasoningEffort: "low",
          },
          body: "Render the weekly report.",
          resource: {
            owner: "alice@agent-native.test",
            path: "jobs/weekly-report.md",
          } as any,
        },
        ownerEmail: "alice@agent-native.test",
        prompt: "Render the weekly report.",
        threadTitle: "Job: weekly-report",
        runIdPrefix: "job-weekly-report-effort",
        usageLabel: "recurring-job:weekly-report",
      },
      {
        getActions: () => ({}),
        getSystemPrompt: async () => "system",
        engine: reasoningEngine,
      },
    );

    const call = vi.mocked(runAgentLoopDirectWithSoftTimeout).mock.calls.at(-1);
    expect(call?.[0]).toMatchObject({ reasoningEffort: "low" });
  });

  it("still runs the automation when the run-history write fails", async () => {
    const runHistory = await import("./run-history.js");
    const startSpy = vi
      .spyOn(runHistory, "startAutomationRun")
      .mockRejectedValue(new Error("history table unavailable"));
    const attachSpy = vi
      .spyOn(runHistory, "attachAutomationRunThread")
      .mockRejectedValue(new Error("history table unavailable"));
    const finishSpy = vi
      .spyOn(runHistory, "finishAutomationRun")
      .mockRejectedValue(new Error("history table unavailable"));

    try {
      const { runId } = await runBackgroundAutomation(
        {
          automation: {
            name: "resilient-digest",
            meta: { schedule: "* * * * *", enabled: true, model: "test-model" },
            body: "Summarize the inbox.",
            resource: {
              owner: "alice@agent-native.test",
              path: "jobs/resilient-digest.md",
            } as any,
          },
          ownerEmail: "alice@agent-native.test",
          prompt: "Summarize the inbox.",
          threadTitle: "Job: resilient-digest",
          runIdPrefix: "job-resilient-digest",
          usageLabel: "recurring-job:resilient-digest",
        },
        {
          getActions: () => ({}),
          getSystemPrompt: async () => "system",
          engine: testEngine,
        },
      );

      expect(runId).toBeTruthy();
      expect(startSpy).toHaveBeenCalled();
      expect(attachSpy).not.toHaveBeenCalled();
      expect(finishSpy).not.toHaveBeenCalled();
    } finally {
      startSpy.mockRestore();
      attachSpy.mockRestore();
      finishSpy.mockRestore();
    }
  });
});

function persistedRepo() {
  const threadData = updateThreadDataMock.mock.calls.at(-1)?.[1];
  expect(typeof threadData).toBe("string");
  return JSON.parse(threadData as string) as {
    messages: Array<{ message?: { role?: string; content?: unknown[] } }>;
  };
}

function assistantMessage() {
  const repo = persistedRepo();
  const entry = repo.messages[1];
  return (entry?.message ?? entry) as {
    content?: unknown[];
    status?: { type?: string; reason?: string };
    metadata?: {
      custom?: { continued?: unknown; runError?: { errorCode?: string } };
    };
  };
}

function assistantContent() {
  const content = assistantMessage().content;
  return Array.isArray(content) ? content : [];
}

describe("runBackgroundAutomation — thread transcript", () => {
  it("persists the prompt and tool-call turn, keeping the Job title", async () => {
    const { getRunEventsSince } = await import("../agent/run-store.js");
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
      async (opts) => {
        await opts.send?.({ type: "text", text: "Checking Slack." });
        await opts.send?.({
          type: "tool_start",
          id: "tc_1",
          tool: "poll-slack-channel",
          input: { channel: "C123" },
        });
        expect(opts.beforeWrite).toEqual(expect.any(Function));
        await opts.beforeWrite?.();
        const persistedEvents = await getRunEventsSince(opts.runId!, 0);
        expect(
          persistedEvents.some(({ eventData }) => {
            const event = JSON.parse(eventData) as { type?: string };
            return event.type === "tool_start";
          }),
        ).toBe(true);
        await opts.send?.({
          type: "tool_done",
          id: "tc_1",
          tool: "poll-slack-channel",
          result: JSON.stringify({ checked: 1 }),
        });
        await opts.send?.({
          type: "tool_done",
          tool: "send-notification",
          result: "Sent",
          completedSideEffect: true,
        });
        return {
          inputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "test-model",
        };
      },
    );
    updateThreadDataMock.mockClear();

    await runBackgroundAutomation(
      {
        automation: {
          name: "slack-feedback",
          meta: { schedule: "* * * * *", enabled: true, model: "test-model" },
          body: "Poll Slack.",
          resource: {
            owner: "alice@agent-native.test",
            path: "jobs/slack-feedback.md",
          } as any,
        },
        ownerEmail: "alice@agent-native.test",
        prompt: "Poll the configured Slack channel.",
        threadTitle: "Job: Slack Feedback — Aug 17, 2026",
        runIdPrefix: "job-slack-feedback",
        usageLabel: "recurring-job:slack-feedback",
      },
      {
        getActions: () => ({}),
        getSystemPrompt: async () => "system",
        engine: testEngine,
      },
    );

    expect(updateThreadDataMock).toHaveBeenCalledTimes(2);
    expect(
      JSON.parse(updateThreadDataMock.mock.calls[0]![1] as string).messages,
    ).toHaveLength(1);
    const [, threadData, title, , messageCount] =
      updateThreadDataMock.mock.calls.at(-1)!;
    expect(title).toBe("Job: Slack Feedback — Aug 17, 2026");
    expect(messageCount).toBe(2);
    expect(JSON.parse(threadData as string).messages).toHaveLength(2);
    expect(assistantMessage().status).toEqual({
      type: "complete",
      reason: "stop",
    });
    expect(assistantContent()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "tool-call",
          toolName: "poll-slack-channel",
        }),
      ]),
    );
  });

  it("persists a partial turn when the run is cut off", async () => {
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
      async (opts) => {
        await opts.send?.({ type: "text", text: "Started polling." });
        await opts.send?.({ type: "auto_continue", reason: "no_progress" });
        return {
          inputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "test-model",
        };
      },
    );
    updateThreadDataMock.mockClear();

    await expect(
      runBackgroundAutomation(
        {
          automation: {
            name: "cut-off-digest",
            meta: { schedule: "* * * * *", enabled: true, model: "test-model" },
            body: "Summarize the inbox.",
            resource: {
              owner: "alice@agent-native.test",
              path: "jobs/cut-off-digest.md",
            } as any,
          },
          ownerEmail: "alice@agent-native.test",
          prompt: "Summarize the inbox.",
          threadTitle: "Job: cut-off-digest — Aug 17, 2026",
          runIdPrefix: "job-cut-off-digest",
          usageLabel: "recurring-job:cut-off-digest",
        },
        {
          getActions: () => ({}),
          getSystemPrompt: async () => "system",
          engine: testEngine,
        },
      ),
    ).rejects.toThrow(/cut off before finishing \(no_progress\)/);

    expect(updateThreadDataMock).toHaveBeenCalled();
    const [, , title] = updateThreadDataMock.mock.calls[0];
    expect(title).toBe("Job: cut-off-digest — Aug 17, 2026");
    expect(assistantMessage().status).toEqual({
      type: "incomplete",
      reason: "error",
    });
    expect(assistantMessage().metadata?.custom?.continued).toBeUndefined();
    expect(assistantMessage().metadata?.custom?.runError).toMatchObject({
      errorCode: "background_automation_cut_off",
    });
    expect(assistantContent()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "text",
          text: expect.stringMatching(
            /Started polling\.[\s\S]*cut off before finishing \(no_progress\)/,
          ),
        }),
      ]),
    );
  });

  it("reports a cut-off automation to the error-capture system", async () => {
    const { registerErrorCaptureProvider } =
      await import("../server/capture-error.js");
    const captured: Array<{ error: unknown; context: Record<string, any> }> =
      [];
    const unregister = registerErrorCaptureProvider(
      "background-automation-spec",
      (error, context) => {
        captured.push({ error, context: context as Record<string, any> });
        return undefined;
      },
    );

    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
      async (opts) => {
        await opts.send?.({ type: "text", text: "Started polling." });
        await opts.send?.({ type: "auto_continue", reason: "no_progress" });
        return {
          inputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "test-model",
        };
      },
    );

    try {
      await expect(
        runBackgroundAutomation(
          {
            automation: {
              name: "cut-off-digest",
              meta: {
                schedule: "* * * * *",
                enabled: true,
                model: "test-model",
              },
              body: "Summarize the inbox.",
              resource: {
                owner: "alice@agent-native.test",
                path: "jobs/cut-off-digest.md",
              } as any,
            },
            ownerEmail: "alice@agent-native.test",
            prompt: "Summarize the inbox.",
            threadTitle: "Job: cut-off-digest — Aug 17, 2026",
            runIdPrefix: "job-cut-off-digest",
            usageLabel: "recurring-job:cut-off-digest",
          },
          {
            getActions: () => ({}),
            getSystemPrompt: async () => "system",
            engine: testEngine,
          },
        ),
      ).rejects.toThrow(/cut off before finishing \(no_progress\)/);
    } finally {
      unregister();
    }

    expect(captured).toHaveLength(1);
    expect(String((captured[0].error as Error).message)).toMatch(
      /cut off before finishing \(no_progress\)/,
    );
    expect(captured[0].context.tags).toMatchObject({
      area: "background-automation",
      automation: "cut-off-digest",
      scope: "personal",
    });
    expect(captured[0].context.aiTraceId).toMatch(/^job-cut-off-digest-/);
  });

  it.each([false, true])(
    "persists a partial turn when the hard timeout fires (unknown write: %s)",
    async (unknownWrite) => {
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      let resolveTextPersisted!: () => void;
      const textPersisted = new Promise<void>((resolve) => {
        resolveTextPersisted = resolve;
      });
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
        async (opts) => {
          await opts.send({ type: "text", text: "Still working." });
          if (unknownWrite) {
            await opts.send({
              type: "tool_done",
              tool: "send-report",
              isError: true,
              outcomeUnknown: true,
              result: "PRIVATE_PROVIDER_RESPONSE",
            });
          }
          resolveTextPersisted();
          await new Promise<void>((_resolve, reject) => {
            const signal = opts.signal;
            if (signal.aborted) {
              reject(new Error("aborted"));
              return;
            }
            signal.addEventListener("abort", () =>
              reject(new Error("aborted")),
            );
          });
          return {
            inputTokens: 0,
            outputTokens: 0,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            model: "test-model",
          };
        },
      );
      updateThreadDataMock.mockClear();

      const realSetTimeout = globalThis.setTimeout;
      const pendingHardTimeouts: Array<() => void> = [];
      const setTimeoutSpy = vi
        .spyOn(globalThis, "setTimeout")
        .mockImplementation(((
          handler: TimerHandler,
          delay?: number,
          ...args: unknown[]
        ) => {
          if (delay === 120_000) {
            pendingHardTimeouts.push(() => {
              if (typeof handler === "function") handler(...args);
            });
            return 0 as unknown as ReturnType<typeof setTimeout>;
          }
          return realSetTimeout(
            handler as Parameters<typeof setTimeout>[0],
            delay,
            ...args,
          );
        }) as typeof setTimeout);

      try {
        const runPromise = runBackgroundAutomation(
          {
            automation: {
              name: "hard-timeout-digest",
              meta: {
                schedule: "* * * * *",
                enabled: true,
                model: "test-model",
              },
              body: "Summarize the inbox.",
              resource: {
                owner: "alice@agent-native.test",
                path: "jobs/hard-timeout-digest.md",
              } as never,
            },
            ownerEmail: "alice@agent-native.test",
            prompt: "Summarize the inbox.",
            threadTitle: "Job: hard-timeout-digest — Aug 18, 2026",
            runIdPrefix: "job-hard-timeout-digest",
            usageLabel: "recurring-job:hard-timeout-digest",
            hardTimeoutMs: 120_000,
          },
          {
            getActions: () => ({}),
            getSystemPrompt: async () => "system",
            engine: testEngine,
          },
        );

        await vi.waitFor(() => {
          expect(pendingHardTimeouts.length).toBe(1);
        });
        await textPersisted;
        pendingHardTimeouts[0]();

        await expect(runPromise).rejects.toMatchObject({
          errorCode: unknownWrite
            ? "write_tool_outcome_unknown"
            : "background_automation_hard_timeout",
          message: expect.stringContaining(
            unknownWrite
              ? "An action may already have applied."
              : "timed out after 2 minutes",
          ),
        });
        const hardTimedOutRunId = (await pglite
          .prepare(
            `SELECT id FROM agent_runs WHERE id LIKE 'job-hard-timeout-digest%' ORDER BY started_at DESC LIMIT 1`,
          )
          .get()) as { id: string } | undefined;
        expect(hardTimedOutRunId?.id).toBeTruthy();
        await expect(abortReasonOf(hardTimedOutRunId?.id ?? "")).resolves.toBe(
          "background_automation_hard_timeout",
        );
        expect(updateThreadDataMock).toHaveBeenCalled();
        const [, , title] = updateThreadDataMock.mock.calls[0];
        expect(title).toBe("Job: hard-timeout-digest — Aug 18, 2026");
        expect(assistantMessage().status).toEqual({
          type: "incomplete",
          reason: "error",
        });
        expect(assistantMessage().metadata?.custom?.continued).toBeUndefined();
        expect(assistantMessage().metadata?.custom?.runError).toMatchObject({
          errorCode: unknownWrite
            ? "write_tool_outcome_unknown"
            : "background_automation_hard_timeout",
        });
        expect(assistantContent()).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              type: "text",
              text: expect.stringMatching(
                unknownWrite
                  ? /Still working\.[\s\S]*I stopped before running a write action again because an earlier attempt may have already saved changes and I could not confirm the result\. Check what was saved before retrying\./
                  : /Still working\.[\s\S]*timed out after 2 minutes/,
              ),
            }),
          ]),
        );
        expect(JSON.stringify(assistantContent())).not.toContain(
          "PRIVATE_PROVIDER_RESPONSE",
        );
      } finally {
        setTimeoutSpy.mockRestore();
      }
    },
  );
});

// Every test above supplies `deps.engine`, which is what let the credential
// capture below stay broken: production never sets it (agent-chat-plugin builds
// SchedulerDeps without one) and both jobs/scheduler.ts and
// triggers/dispatcher.ts reach this path. On a Builder-credits site the engine
// must resolve through the gateway lane; resolving the identity lane by hand
// here left every scheduled and event automation dead while chat still worked.
describe("runBackgroundAutomation — engine credentials with no deps.engine", () => {
  const GATEWAY_TOKEN = "btk-site-token";
  const GATEWAY_SPACE_ID = "space-abc";

  it("streams through the deployment's Builder-credits pair", async () => {
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockClear();

    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.BUILDER_PRIVATE_KEY;
    delete process.env.BUILDER_PUBLIC_KEY;
    vi.stubEnv("BUILDER_GATEWAY_TOKEN", GATEWAY_TOKEN);
    vi.stubEnv("BUILDER_GATEWAY_SPACE_ID", GATEWAY_SPACE_ID);
    vi.stubEnv("BUILDER_GATEWAY_BASE_URL", "https://test.example/gateway/v1");

    const { registerBuiltinEngines } = await import("../agent/engine/index.js");
    registerBuiltinEngines();

    try {
      await runBackgroundAutomation(
        {
          automation: {
            name: "credits-digest",
            meta: { schedule: "* * * * *", enabled: true },
            body: "Summarize the inbox.",
            resource: {
              owner: "alice@agent-native.test",
              path: "jobs/credits-digest.md",
            } as any,
          },
          ownerEmail: "alice@agent-native.test",
          prompt: "Summarize the inbox.",
          threadTitle: "Job: credits-digest",
          runIdPrefix: "job-credits-digest",
          usageLabel: "recurring-job:credits-digest",
        },
        { getActions: () => ({}), getSystemPrompt: async () => "system" },
      );

      const engine = vi
        .mocked(runAgentLoopDirectWithSoftTimeout)
        .mock.calls.at(-1)?.[0].engine;
      expect(engine?.name).toBe("builder");

      const fetchSpy = vi
        .fn()
        .mockResolvedValue(
          new Response(
            `${JSON.stringify({ type: "stop", reason: "end_turn" })}\n`,
            { status: 200, headers: { "Content-Type": "application/jsonl" } },
          ),
        );
      vi.stubGlobal("fetch", fetchSpy);

      const events: any[] = [];
      for await (const event of engine!.stream({
        model: engine!.defaultModel,
        systemPrompt: "system",
        messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
        tools: [],
        abortSignal: new AbortController().signal,
      })) {
        events.push(event);
      }

      expect(events.at(-1)).toMatchObject({ type: "stop", reason: "end_turn" });
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const headers = fetchSpy.mock.calls[0][1].headers as Record<
        string,
        string
      >;
      expect(headers.Authorization).toBe(`Bearer ${GATEWAY_TOKEN}`);
      expect(headers["x-builder-api-key"]).toBe(GATEWAY_SPACE_ID);
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });
});

async function countRowsWithPrefix(prefix: string): Promise<number> {
  const table = (await pglite
    .prepare(`SELECT to_regclass('agent_runs') AS name`)
    .get()) as { name: string | null };
  if (!table.name) return 0;
  const row = (await pglite
    .prepare(`SELECT count(*) AS n FROM agent_runs WHERE id LIKE ?`)
    .get(`${prefix}%`)) as { n: number | string };
  return Number(row.n);
}

function precondition(name: string, overrides: Record<string, unknown> = {}) {
  return {
    name,
    meta: {
      schedule: "*/15 * * * *",
      enabled: true,
      model: "test-model",
      ...overrides,
    },
    body: "Send the reminders.",
    resource: {
      owner: "alice@agent-native.test",
      path: `jobs/${name}.md`,
    } as any,
  };
}

function runOptions(
  automation: ReturnType<typeof precondition>,
  overrides: Record<string, unknown> = {},
) {
  return {
    automation,
    ownerEmail: "alice@agent-native.test",
    prompt: "Send the reminders.",
    threadTitle: `Job: ${automation.name}`,
    runIdPrefix: `job-${automation.name}`,
    usageLabel: `recurring-job:${automation.name}`,
    actionAutomation: {
      triggerId: automation.resource.id,
      triggerName: automation.name,
    },
    ...overrides,
  };
}

const standardDeps = {
  getActions: () => ({}),
  getSystemPrompt: async () => "system",
  engine: testEngine,
};

async function persistedRunEventsForTest(threadId: string, turnId: string) {
  const runStore = await import("../agent/run-store.js");
  await runStore.ensureRunTables();
  const { rows } = await pglite.query(
    `SELECT e.run_id AS "runId", e.seq AS seq, e.event_data AS "eventData"
     FROM agent_run_events e
     JOIN agent_runs r ON r.id = e.run_id
     WHERE r.thread_id = $1
       AND COALESCE(r.turn_id, r.id) = $2
     ORDER BY e.event_at ASC, e.seq ASC, r.id ASC`,
    [threadId, turnId],
  );
  return (
    rows as Array<{
      runId: string;
      seq: number | string;
      eventData: string;
    }>
  ).map(({ runId, seq, eventData }) => ({
    runId,
    seq: Number(seq),
    event: JSON.parse(eventData),
  }));
}

describe("runBackgroundAutomation — preconditions fail before any thread or run exists", () => {
  async function usableCheck() {
    const engineIndex = await import("../agent/engine/index.js");
    return vi.mocked(engineIndex.isResolvedEngineUsableForRequest);
  }

  it("records missing_credentials with its real cause and creates no thread or run", async () => {
    const usable = await usableCheck();
    usable.mockResolvedValueOnce(false);
    createThreadMock.mockClear();
    const automation = precondition("no-credentials");

    await expect(
      runBackgroundAutomation(runOptions(automation), standardDeps),
    ).rejects.toMatchObject({
      errorCode: "missing_credentials",
      message: expect.stringContaining("No LLM provider is connected"),
    });

    expect(createThreadMock).not.toHaveBeenCalled();
    await expect(countRowsWithPrefix("job-no-credentials")).resolves.toBe(0);
    const history = (await pglite
      .prepare(
        `SELECT status, error, error_code FROM automation_runs WHERE automation = ?`,
      )
      .get("no-credentials")) as {
      status: string;
      error: string;
      error_code: string;
    };
    expect(history).toMatchObject({
      status: "error",
      error_code: "missing_credentials",
    });
    expect(history.error).toContain("No LLM provider is connected");
    expect(history.error).not.toContain("ended with status");
  });

  async function seedOrg(members: Array<[email: string, role: string]>) {
    await pglite.exec(`
      CREATE TABLE IF NOT EXISTS "user" (
      id TEXT PRIMARY KEY, name TEXT, email TEXT UNIQUE,
      created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ
    );
      INSERT INTO "user" (id, name, email, created_at, updated_at) VALUES ('u-alice', 'u-alice', 'alice@agent-native.test', now(), now())
        ON CONFLICT DO NOTHING;
      CREATE TABLE IF NOT EXISTS org_members (
        id TEXT, joined_at BIGINT, org_id TEXT NOT NULL, email TEXT NOT NULL, role TEXT NOT NULL,
        federation_removal_pending_at BIGINT
      );
      DELETE FROM org_members;
    `);
    for (const [email, role] of members) {
      await pglite
        .prepare(
          `INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES (?, 'acme', ?, ?, 0)`,
        )
        .run(`acme:${email}`, email, role);
    }
  }

  async function orgJobAlertRecipient(name: string) {
    const usable = await usableCheck();
    usable.mockResolvedValueOnce(false);
    const automation = precondition(name, {
      runAs: "shared",
      orgId: "acme",
      createdBy: "alice@agent-native.test",
    });
    automation.resource.owner = "__organization__:acme";
    await expect(
      runBackgroundAutomation(
        runOptions(automation, {
          ownerEmail: "__organization__:acme",
          orgId: "acme",
        }),
        standardDeps,
      ),
    ).rejects.toMatchObject({ errorCode: "missing_credentials" });
    const history = (await pglite
      .prepare(
        `SELECT notification_email FROM automation_runs WHERE automation = ?`,
      )
      .get(name)) as { notification_email: string | null };
    return history.notification_email;
  }

  function untrackedAccountReads() {
    const execute = rawClient.execute.getMockImplementation();
    if (!execute) throw new Error("Missing fixture executor");
    rawClient.execute.mockImplementation(async (input) => {
      if (typeof input !== "string" && input.sql.includes('FROM "user"'))
        return { rows: [], rowsAffected: 0 };
      return execute(input);
    });
    return () => rawClient.execute.mockImplementation(execute);
  }

  it.each([true, false])(
    "alerts an admin for an untracked creator with current membership=%s",
    async (isMember) => {
      await seedOrg([
        ["bob@agent-native.test", "owner"],
        ...(isMember
          ? [["alice@agent-native.test", "member"] as [string, string]]
          : []),
      ]);
      const restoreAccounts = untrackedAccountReads();
      try {
        expect(await orgJobAlertRecipient(`untracked-admin-${isMember}`)).toBe(
          "bob@agent-native.test",
        );
      } finally {
        restoreAccounts();
      }
    },
  );

  it.each([
    { surface: "validation", isMember: true },
    { surface: "validation", isMember: false },
    { surface: "scheduled", isMember: true },
    { surface: "scheduled", isMember: false },
    { surface: "trigger", isMember: true },
    { surface: "trigger", isMember: false },
  ] as const)(
    "keeps untracked creator execution blocked and retryable in $surface with membership=$isMember",
    async ({ surface, isMember }) => {
      await seedOrg(isMember ? [["alice@agent-native.test", "member"]] : []);
      const restoreAccounts = untrackedAccountReads();
      const automation = precondition(`untracked-${surface}`, {
        createdBy: "alice@agent-native.test",
        orgId: "acme",
        runAs: "creator",
        ...(surface === "trigger" ? { triggerType: "schedule" } : {}),
      });
      automation.resource.owner = "__organization__:acme";
      try {
        const result =
          surface === "validation"
            ? await validateAutomationRunIdentity(
                "alice@agent-native.test",
                "acme",
              )
            : await resolveBackgroundAutomationIdentity(automation);
        expect(result).toMatchObject({ ok: false, code: "owner_unverifiable" });
      } finally {
        restoreAccounts();
      }
    },
  );

  it.each(["validation", "scheduled", "trigger"] as const)(
    "classifies actual lookup failures through %s",
    async (surface) => {
      await seedOrg([["alice@agent-native.test", "member"]]);
      const automation = precondition(`identity-${surface}`, {
        createdBy: "alice@agent-native.test",
        orgId: "acme",
        runAs: "creator",
        ...(surface === "trigger" ? { triggerType: "schedule" } : {}),
      });
      automation.resource.owner = "__organization__:acme";
      const execute = rawClient.execute.getMockImplementation();
      if (!execute) throw new Error("Missing fixture executor");
      try {
        for (const stage of ["account", "membership"] as const) {
          for (const code of [
            "57014",
            "ECONNREFUSED",
            "EAI_AGAIN",
            "CONNECT_TIMEOUT",
            "ETIMEDOUT",
            "42501",
            "42P01",
            undefined,
          ]) {
            const cause = Object.assign(
              new Error("Fake private identity diagnostics"),
              { code },
            );
            rawClient.execute.mockImplementation(async (input) => {
              if (
                typeof input !== "string" &&
                input.sql.includes(
                  stage === "account" ? 'FROM "user"' : "FROM org_members",
                )
              )
                throw cause;
              return execute(input);
            });
            const result =
              surface === "validation"
                ? await validateAutomationRunIdentity(
                    "alice@agent-native.test",
                    "acme",
                  )
                : await resolveBackgroundAutomationIdentity(automation);
            expect(result).toMatchObject({
              ok: false,
              code:
                code !== "42501" && code !== "42P01" && code !== undefined
                  ? "owner_unverifiable"
                  : "config_invalid",
              cause,
            });
            expect(JSON.stringify(result)).not.toContain(cause.message);
          }
        }
      } finally {
        rawClient.execute.mockImplementation(execute);
      }
    },
  );

  it.each([
    {
      deniedAt: "membership",
      transient: false,
      nonError: false,
      accountUntracked: false,
    },
    {
      deniedAt: "admin",
      transient: false,
      nonError: false,
      accountUntracked: false,
    },
    {
      deniedAt: "admin",
      transient: false,
      nonError: true,
      accountUntracked: false,
    },
    {
      deniedAt: "membership",
      transient: true,
      nonError: false,
      accountUntracked: false,
    },
    {
      deniedAt: "admin",
      transient: true,
      nonError: false,
      accountUntracked: false,
    },
    {
      deniedAt: "membership",
      transient: true,
      nonError: false,
      accountUntracked: true,
    },
    {
      deniedAt: "membership",
      transient: false,
      nonError: false,
      accountUntracked: true,
    },
  ])(
    "records a safe failed $deniedAt lookup with transient=$transient and nonError=$nonError",
    async ({ deniedAt, transient, nonError, accountUntracked }) => {
      await seedOrg([["bob@agent-native.test", "owner"]]);
      const { ensureTable } = await import("./run-history.js");
      await ensureTable();
      const { resolveOwnerEngineApiKey } =
        await import("../agent/production-agent.js");
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      const name = `recipient-denied-${deniedAt}-${transient}-${nonError}-${accountUntracked}`;
      const automation = precondition(name, {
        runAs: "shared",
        orgId: "acme",
        createdBy: "alice@agent-native.test",
      });
      automation.resource.owner = "__organization__:acme";
      const diagnostic = `fake-private-${deniedAt}-diagnostic`;
      const denied = nonError
        ? diagnostic
        : Object.assign(new Error(diagnostic), {
            code: transient ? "57014" : "42501",
          });
      const execute = rawClient.execute.getMockImplementation()!;
      const queries: string[] = [];
      rawClient.execute.mockImplementation(async (input) => {
        if (
          accountUntracked &&
          typeof input !== "string" &&
          input.sql.includes('FROM "user"')
        )
          return { rows: [], rowsAffected: 0 };
        if (typeof input !== "string" && /FROM org_members/.test(input.sql)) {
          queries.push(input.sql);
          if (
            deniedAt === "membership" ||
            input.sql.includes("role IN ('owner', 'admin')")
          )
            throw denied;
        }
        return execute(input);
      });
      createThreadMock.mockClear();
      vi.mocked(resolveOwnerEngineApiKey).mockClear();
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockClear();
      const errors = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        const result = await runBackgroundAutomation(
          runOptions(automation, {
            ownerEmail: "__organization__:acme",
            orgId: "acme",
          }),
          { ...standardDeps, appId: "calendar" },
        ).then(
          () => ({ error: undefined }),
          (error: unknown) => ({ error }),
        );
        const history = await pglite
          .prepare(
            `SELECT owner, scope, org_id, app_id, path, status, error, error_code,
                  notification_email, run_id, thread_id, started_at, finished_at
           FROM automation_runs WHERE automation = ?`,
          )
          .all(name);
        expect(history).toHaveLength(1);
        const errorCode = transient
          ? "automation_recipient_lookup_unavailable"
          : deniedAt === "membership"
            ? "config_invalid"
            : "automation_notification_recipient_unavailable";
        expect(history[0]).toMatchObject({
          owner: "__organization__:acme",
          scope: "organization",
          org_id: "acme",
          app_id: "calendar",
          path: `jobs/${name}.md`,
          status: "error",
          error_code: errorCode,
          error:
            deniedAt === "membership"
              ? 'could not verify membership in org "acme"'
              : `Could not resolve the alert recipient for automation "${name}" in org "acme"`,
          notification_email: null,
          run_id: null,
          thread_id: null,
          started_at: expect.any(Number),
          finished_at: expect.any(Number),
        });
        expect(Number(history[0].finished_at)).toBeGreaterThanOrEqual(
          Number(history[0].started_at),
        );
        expect(result.error).toMatchObject({ errorCode, cause: denied });
        expect((result.error as Error).cause).toBe(denied);
        expect((result.error as Error).message).not.toContain(diagnostic);
        expect(JSON.stringify(history[0])).not.toContain(diagnostic);
        const failure = classifyAutomationFailure(result.error);
        const now = new Date("2026-10-27T12:00:00Z");
        const paused = applyAutomationFailure(
          {
            enabled: true,
            lastErrorCode: errorCode,
            consecutiveFailures: RUNTIME_PAUSE_AFTER - 1,
          },
          failure,
          now,
        );
        expect(paused.pause).toBe(true);
        expect(
          isTransientPauseProbeDue(
            {
              pausedReason: errorCode,
              pausedAt: now.toISOString(),
              consecutiveFailures: RUNTIME_PAUSE_AFTER,
            },
            new Date("2026-10-28T12:00:00Z"),
          ),
        ).toBe(transient);
        expect(
          errors.mock.calls.some((call) => call.includes(result.error)),
        ).toBe(true);
        expect(createThreadMock).not.toHaveBeenCalled();
        expect(resolveOwnerEngineApiKey).not.toHaveBeenCalled();
        expect(runAgentLoopDirectWithSoftTimeout).not.toHaveBeenCalled();
        await expect(countRowsWithPrefix(`job-${name}`)).resolves.toBe(0);
        if (deniedAt === "membership") {
          expect(queries).toHaveLength(1);
        }
      } finally {
        rawClient.execute.mockImplementation(execute);
        errors.mockRestore();
      }
    },
  );

  it.each(["start", "finish"] as const)(
    "stops after recipient denial even when history %s fails",
    async (failedWrite) => {
      await seedOrg([["bob@agent-native.test", "owner"]]);
      const history = await import("./run-history.js");
      await history.ensureTable();
      const { resolveOwnerEngineApiKey } =
        await import("../agent/production-agent.js");
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      const name = `recipient-denied-history-${failedWrite}`;
      const automation = precondition(name, {
        runAs: "shared",
        orgId: "acme",
        createdBy: "alice@agent-native.test",
      });
      automation.resource.owner = "__organization__:acme";
      const denied = Object.assign(
        new Error("permission denied for table org_members"),
        { code: "42501" },
      );
      const historyFailure = new Error("history persistence unavailable");
      const execute = rawClient.execute.getMockImplementation()!;
      rawClient.execute.mockImplementation(async (input) => {
        if (typeof input !== "string" && /FROM org_members/.test(input.sql))
          throw denied;
        return execute(input);
      });
      const write =
        failedWrite === "start"
          ? vi
              .spyOn(history, "startAutomationRun")
              .mockRejectedValue(historyFailure)
          : vi
              .spyOn(history, "finishAutomationRun")
              .mockRejectedValue(historyFailure);
      const errors = vi.spyOn(console, "error").mockImplementation(() => {});
      createThreadMock.mockClear();
      vi.mocked(resolveOwnerEngineApiKey).mockClear();
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockClear();
      try {
        const error = await runBackgroundAutomation(
          runOptions(automation, {
            ownerEmail: "__organization__:acme",
            orgId: "acme",
          }),
          standardDeps,
        ).then(
          () => undefined,
          (error: unknown) => error,
        );
        expect(createThreadMock).not.toHaveBeenCalled();
        expect(resolveOwnerEngineApiKey).not.toHaveBeenCalled();
        expect(runAgentLoopDirectWithSoftTimeout).not.toHaveBeenCalled();
        expect(error).toBeInstanceOf(
          (await import("./background-automation-runner.js"))
            .BackgroundAutomationRunError,
        );
        expect(error).toMatchObject({
          errorCode: "config_invalid",
        });
        expect((error as Error).message).not.toContain(denied.message);
        expect((error as Error).message).not.toContain(historyFailure.message);
        expect((error as Error).cause).toBeInstanceOf(AggregateError);
        expect(((error as Error).cause as AggregateError).errors).toEqual([
          expect.objectContaining({
            errorCode: "config_invalid",
            cause: denied,
          }),
          historyFailure,
        ]);
        await expect(countRowsWithPrefix(`job-${name}`)).resolves.toBe(0);
      } finally {
        rawClient.execute.mockImplementation(execute);
        write.mockRestore();
        errors.mockRestore();
      }
    },
  );

  it("alerts an org owner, not a creator who has left the organization", async () => {
    await seedOrg([["bob@agent-native.test", "owner"]]);
    expect(await orgJobAlertRecipient("org-creator-left")).toBe(
      "bob@agent-native.test",
    );
  });

  it("records no recipient, loudly, when nobody in the organization can be alerted", async () => {
    await seedOrg([["carol@agent-native.test", "member"]]);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await orgJobAlertRecipient("org-no-recipient")).toBeNull();
      expect(
        errors.mock.calls.some((call) =>
          String(call[0]).includes("automation_alert_no_recipient"),
        ),
      ).toBe(true);
    } finally {
      errors.mockRestore();
    }
  });

  it("names who can fix a shared organization job and alerts its creator, not the pseudo owner", async () => {
    await seedOrg([["alice@agent-native.test", "member"]]);
    const usable = await usableCheck();
    usable.mockResolvedValueOnce(false);
    const automation = precondition("org-reminders", {
      runAs: "shared",
      orgId: "acme",
      createdBy: "alice@agent-native.test",
    });
    automation.resource.owner = "__organization__:acme";

    await expect(
      runBackgroundAutomation(
        runOptions(automation, {
          ownerEmail: "__organization__:acme",
          orgId: "acme",
        }),
        standardDeps,
      ),
    ).rejects.toMatchObject({
      errorCode: "missing_credentials",
      message: expect.stringMatching(
        /organization "acme".*admin.*personal connection is not used/s,
      ),
    });

    const history = (await pglite
      .prepare(
        `SELECT notification_email FROM automation_runs WHERE automation = ?`,
      )
      .get("org-reminders")) as { notification_email: string | null };
    expect(history.notification_email).toBe("alice@agent-native.test");
  });

  it("types the tool supplier's untyped missing-tools error and creates no thread", async () => {
    createThreadMock.mockClear();
    await expect(
      runBackgroundAutomation(
        runOptions(precondition("supplier-missing-tools")),
        {
          ...standardDeps,
          getActions: () => {
            throw new Error(
              "Configured MCP tools are unavailable in this run: mcp__codex_apps__github_create_pr. Reconnect the MCP server or update the automation's capability list.",
            );
          },
        },
      ),
    ).rejects.toThrow("Configured MCP tools are unavailable");

    expect(createThreadMock).not.toHaveBeenCalled();
    const history = (await pglite
      .prepare(
        `SELECT error, error_code FROM automation_runs WHERE automation = ?`,
      )
      .get("supplier-missing-tools")) as { error: string; error_code: string };
    expect(history.error_code).toBe("missing_tools");
    expect(history.error).toContain("mcp__codex_apps__github_create_pr");
  });

  it("does not call an unreadable credential store a missing credential", async () => {
    const usable = await usableCheck();
    const { CredentialStoreUnavailableError } =
      await import("../server/credential-provider.js");
    usable.mockRejectedValueOnce(new CredentialStoreUnavailableError());
    createThreadMock.mockClear();

    await expect(
      runBackgroundAutomation(
        runOptions(precondition("unreadable-store")),
        standardDeps,
      ),
    ).rejects.toMatchObject({ errorCode: "credential_store_unavailable" });
    expect(createThreadMock).not.toHaveBeenCalled();
  });

  it("rejects an unsupported delivery platform before running the agent", async () => {
    createThreadMock.mockClear();
    const automation = precondition("bad-delivery", {
      deliveryPlatform: "carrier-pigeon",
      deliveryDestination: "coop-1",
    });

    await expect(
      runBackgroundAutomation(runOptions(automation), standardDeps),
    ).rejects.toMatchObject({
      errorCode: "config_invalid",
      message: expect.stringContaining("carrier-pigeon"),
    });
    expect(createThreadMock).not.toHaveBeenCalled();
    await expect(countRowsWithPrefix("job-bad-delivery")).resolves.toBe(0);
  });

  it("emails only the run that pauses the automation", async () => {
    const usable = await usableCheck();
    const runHistory = await import("./run-history.js");
    const finishSpy = vi
      .spyOn(runHistory, "finishAutomationRun")
      .mockResolvedValue(undefined);
    try {
      for (const [streak, quiet] of [
        [undefined, true],
        [1, true],
        [2, false],
      ] as const) {
        usable.mockResolvedValueOnce(false);
        finishSpy.mockClear();
        const automation = precondition(`streak-${streak ?? 0}`, {
          ...(streak
            ? {
                lastErrorCode: "missing_credentials",
                consecutiveFailures: streak,
              }
            : {}),
        });
        await expect(
          runBackgroundAutomation(runOptions(automation), standardDeps),
        ).rejects.toMatchObject({ errorCode: "missing_credentials" });

        const [, status, error, code, options] = finishSpy.mock.calls[0]!;
        expect(status).toBe("error");
        expect(code).toBe("missing_credentials");
        if (quiet) {
          expect(options).toEqual({ notify: false });
          expect(error).not.toContain("Paused");
        } else {
          expect(options).toBeUndefined();
          expect(error).toContain("Paused after 3 consecutive");
        }
      }
    } finally {
      finishSpy.mockRestore();
    }
  });

  it("never lets a manual run count toward a pause", async () => {
    const usable = await usableCheck();
    const runHistory = await import("./run-history.js");
    const finishSpy = vi
      .spyOn(runHistory, "finishAutomationRun")
      .mockResolvedValue(undefined);
    try {
      usable.mockResolvedValueOnce(false);
      const automation = precondition("manual-check", {
        lastErrorCode: "missing_credentials",
        consecutiveFailures: 2,
      });
      await expect(
        runBackgroundAutomation(
          runOptions(automation, { manual: true }),
          standardDeps,
        ),
      ).rejects.toMatchObject({ errorCode: "missing_credentials" });
      const [, , error] = finishSpy.mock.calls[0]!;
      expect(error).not.toContain("Paused");
    } finally {
      finishSpy.mockRestore();
    }
  });
});

describe("runBackgroundAutomation — a failed run reports its own cause", () => {
  it("keeps usage from retries of the same trigger event", async () => {
    const { AgentLoopAbortedError, runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    const automation = precondition("event-retry-usage");
    const usage = {
      inputTokens: 19,
      outputTokens: 7,
      cacheReadTokens: 2,
      cacheWriteTokens: 1,
      engineName: "test",
      model: "test-model",
    };
    const firstAttempt = async (
      opts: Parameters<typeof runAgentLoopDirectWithSoftTimeout>[0],
    ) => {
      opts.send({
        type: "tool_done",
        tool: "send-notification",
        result: "Sent",
        completedSideEffect: true,
      });
      throw new AgentLoopAbortedError(usage);
    };
    const retry = async (
      opts: Parameters<typeof runAgentLoopDirectWithSoftTimeout>[0],
    ) => {
      opts.send({
        type: "tool_done",
        tool: "send-notification",
        result: "Sent",
        completedSideEffect: true,
      });
      return usage;
    };
    vi.mocked(runAgentLoopDirectWithSoftTimeout)
      .mockImplementationOnce(firstAttempt)
      .mockImplementationOnce(retry);

    const options = runOptions(automation, { usageRefId: "event-123" });
    await expect(
      runBackgroundAutomation(options, standardDeps),
    ).rejects.toThrow("Agent run was aborted.");
    await runBackgroundAutomation(options, standardDeps);

    const rows = (await pglite
      .prepare(`SELECT ref_id FROM token_usage WHERE label = ?`)
      .all("recurring-job:event-retry-usage")) as Array<{ ref_id: string }>;
    expect(rows).toHaveLength(2);
    expect(rows.every(({ ref_id }) => ref_id.startsWith("event-123:"))).toBe(
      true,
    );
    expect(new Set(rows.map(({ ref_id }) => ref_id)).size).toBe(2);
  });

  it("records usage accumulated before a canceled rate-limit retry", async () => {
    const { AgentLoopAbortedError, runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    const automation = precondition("rate-limit-cancel-usage");
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
      async () => {
        throw new AgentLoopAbortedError({
          inputTokens: 19,
          outputTokens: 7,
          cacheReadTokens: 2,
          cacheWriteTokens: 1,
          engineName: "test",
          model: "test-model",
        });
      },
    );

    await expect(
      runBackgroundAutomation(runOptions(automation), standardDeps),
    ).rejects.toThrow("Agent run was aborted.");

    const recorded = (await pglite
      .prepare(
        `SELECT input_tokens, output_tokens, cache_read_tokens, cache_write_tokens
         FROM token_usage WHERE label = ?`,
      )
      .get("recurring-job:rate-limit-cancel-usage")) as
      | {
          input_tokens: number;
          output_tokens: number;
          cache_read_tokens: number;
          cache_write_tokens: number;
        }
      | undefined;
    expect(recorded).toEqual({
      input_tokens: 19,
      output_tokens: 7,
      cache_read_tokens: 2,
      cache_write_tokens: 1,
    });
  });

  it("keeps an organization run's usage with its organization when another org's key paid", async () => {
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    const { tagEngineCredentialOrg } =
      await import("../agent/engine/credential-owner.js");
    await pglite.exec(`
      CREATE TABLE IF NOT EXISTS org_members (
        id TEXT,
        joined_at BIGINT,
        org_id TEXT NOT NULL,
        email TEXT NOT NULL,
        role TEXT NOT NULL,
        federation_removal_pending_at BIGINT
      )
    `);
    await pglite
      .prepare(
        "INSERT INTO org_members (id, org_id, email, role, joined_at) VALUES (?, 'acme', 'alice@agent-native.test', 'member', 0) ON CONFLICT DO NOTHING",
      )
      .run("acme:vault-key-usage:alice@agent-native.test");
    const automation = precondition("vault-key-usage", { orgId: "acme" });
    automation.resource.owner = "__organization__:acme";
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
      async (opts) => {
        opts.send({
          type: "tool_done",
          tool: "send-notification",
          result: "Sent",
          completedSideEffect: true,
        });
        return {
          inputTokens: 19,
          outputTokens: 7,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          engineName: "test",
          model: "test-model",
        };
      },
    );
    // A key from the deployment's designated vault org is tagged with that org.
    const vaultKeyEngine = { ...testEngine };
    tagEngineCredentialOrg(vaultKeyEngine, "vault-org");

    await runBackgroundAutomation(runOptions(automation, { orgId: "acme" }), {
      ...standardDeps,
      engine: vaultKeyEngine,
    });

    const recorded = await pglite
      .prepare(`SELECT org_id FROM token_usage WHERE label = ?`)
      .get("recurring-job:vault-key-usage");
    expect(recorded).toEqual({ org_id: "acme" });
  });

  it.each([
    { paidBy: "acme", expected: "acme" },
    { paidBy: "vault-org", expected: null },
  ])(
    "saves a personal run's usage under $expected when $paidBy's key paid",
    async ({ paidBy, expected }) => {
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      const { tagEngineCredentialOrg } =
        await import("../agent/engine/credential-owner.js");
      const name = `personal-usage-${paidBy}`;
      const automation = precondition(name);
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
        async (opts) => {
          opts.send({
            type: "tool_done",
            tool: "send-notification",
            result: "Sent",
            completedSideEffect: true,
          });
          return {
            inputTokens: 19,
            outputTokens: 7,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            engineName: "test",
            model: "test-model",
          };
        },
      );
      const paidEngine = { ...testEngine };
      tagEngineCredentialOrg(paidEngine, paidBy);

      // The creator's org is acme; the run itself stays personal.
      await runBackgroundAutomation(
        runOptions(automation, {
          requestContext: {
            orgScope: "personal",
            providerKeyOrg: {
              orgId: "acme",
              userEmail: "alice@agent-native.test",
            },
          },
        }),
        { ...standardDeps, engine: paidEngine },
      );

      const recorded = await pglite
        .prepare(`SELECT org_id FROM token_usage WHERE label = ?`)
        .get(`recurring-job:${name}`);
      expect(recorded).toEqual({ org_id: expected });
    },
  );

  it("records usage accumulated before a later continuation fails", async () => {
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    const automation = precondition("failed-continuation-usage");
    const usage = {
      inputTokens: 19,
      outputTokens: 7,
      cacheReadTokens: 2,
      cacheWriteTokens: 1,
      engineName: "test",
      model: "test-model",
    };
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
      async (_opts, _timeout, _timeoutOptions, _control, onUsage) => {
        onUsage?.(usage);
        throw new Error("later continuation failed");
      },
    );

    await expect(
      runBackgroundAutomation(runOptions(automation), standardDeps),
    ).rejects.toThrow("later continuation failed");

    const recorded = (await pglite
      .prepare(
        `SELECT input_tokens, output_tokens, cache_read_tokens, cache_write_tokens
         FROM token_usage WHERE label = ?`,
      )
      .get("recurring-job:failed-continuation-usage")) as
      | {
          input_tokens: number;
          output_tokens: number;
          cache_read_tokens: number;
          cache_write_tokens: number;
        }
      | undefined;
    expect(recorded).toEqual({
      input_tokens: 19,
      output_tokens: 7,
      cache_read_tokens: 2,
      cache_write_tokens: 1,
    });
  });

  it.each([
    "journal",
    "delivery evidence",
    "thread",
    "transcript",
    "claim",
    "projection",
  ])(
    "keeps unfinished history retryable after a temporary %s storage failure",
    async (failureAt) => {
      const store = await import("../agent/run-store.js");
      const history = await import("./run-history.js");
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      const automation = precondition(`read-retry-${failureAt}`);
      const threadId = `thread-read-retry-${failureAt}`;
      const turnId = `turn-read-retry-${failureAt}`;
      const historyId = await history.startAutomationRun({
        owner: automation.resource.owner,
        automation: automation.name,
        path: automation.resource.path,
        runId: "prior",
        threadId,
      });
      const thread = {
        id: threadId,
        title: "Interrupted",
        preview: "",
        messageCount: 1,
        threadData: JSON.stringify({
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: "Send an email, then open a ticket." },
              ],
              metadata: { custom: { submittedTurnId: turnId } },
            },
          ],
        }),
      };
      const receipt = [
        {
          seq: 0,
          event: {
            type: "tool_start" as const,
            id: "email",
            tool: "send-test-email",
            input: { recipient: "fixture@example.test" },
          },
        },
        {
          seq: 1,
          event: {
            type: "tool_done" as const,
            id: "email",
            tool: "send-test-email",
            input: { recipient: "fixture@example.test" },
            result: "Delivered",
            isError: false,
            completedSideEffect: true,
          },
        },
      ];
      const journal = vi
        .spyOn(store, "getCurrentTurnRunEventsForThread")
        .mockImplementation(async (journalThreadId, journalTurnId) => [
          ...receipt.map((entry) => ({ runId: "prior", ...entry })),
          ...(await persistedRunEventsForTest(journalThreadId, journalTurnId)),
        ]);
      const ref = vi
        .spyOn(store, "getRunTurnRef")
        .mockResolvedValue({ threadId, turnId });
      const evidence = vi
        .spyOn(store, "getCurrentTurnEventsForThread")
        .mockResolvedValue(receipt.map(({ event }) => event));
      if (failureAt === "delivery evidence")
        evidence.mockRejectedValueOnce(
          new Error("evidence database temporarily unavailable"),
        );
      const finish = vi.spyOn(history, "finishAutomationRun");
      const projection = vi.spyOn(store, "retryRunThreadProjection");
      const claim = vi
        .spyOn(store, "tryClaimRunSlot")
        .mockImplementation(async (id, runId, _staleMs, options) => {
          await store.insertRun(runId, id, options!.turnId!, {
            dispatchMode: "background",
            afterInsert: options!.afterInsert,
          });
          return { claimed: true, activeRunId: null };
        });
      const getSystemPrompt = vi.fn(async () => "system");
      if (failureAt === "journal")
        journal.mockRejectedValueOnce(
          new Error("journal database temporarily unavailable"),
        );
      else if (failureAt === "projection")
        projection.mockRejectedValueOnce(
          new Error("projection database temporarily unavailable"),
        );
      else if (failureAt === "delivery evidence")
        getSystemPrompt.mockRejectedValueOnce(
          new Error("setup temporarily unavailable"),
        );
      const options = runOptions(automation, {
        historyId,
        resume: {
          historyId,
          threadId,
          turnId,
          previousRunId: "prior",
          hardDeadlineAt: Date.now() + 60_000,
        },
      });
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockClear();
      try {
        getThreadMock.mockResolvedValueOnce(thread);
        if (failureAt === "thread") {
          getThreadMock.mockReset();
          getThreadMock.mockRejectedValueOnce(
            new Error("thread database temporarily unavailable"),
          );
        }
        if (failureAt === "transcript")
          updateThreadDataMock.mockRejectedValueOnce(
            new Error("transcript database temporarily unavailable"),
          );
        if (failureAt === "claim")
          claim.mockRejectedValueOnce(
            new Error("claim database temporarily unavailable"),
          );
        await expect(
          runBackgroundAutomation(options, {
            ...standardDeps,
            getSystemPrompt,
          }),
        ).rejects.toMatchObject({
          errorCode: "automation_recovery_storage_unavailable",
        });
        expect(finish).not.toHaveBeenCalled();
        expect(claim).toHaveBeenCalledTimes(failureAt === "claim" ? 1 : 0);
        expect(await history.getAutomationRun(historyId)).toMatchObject({
          runId: "prior",
          status: "running",
          finishedAt: null,
        });
        expect(runAgentLoopDirectWithSoftTimeout).not.toHaveBeenCalled();
        expect(
          (
            await pglite.query("SELECT id FROM agent_runs WHERE turn_id = $1", [
              turnId,
            ])
          ).rows,
        ).toEqual([]);
        getThreadMock.mockReset();
        getThreadMock.mockResolvedValue({
          ...thread,
          id: "thread-1",
          threadData: "{}",
        });
        getThreadMock.mockResolvedValueOnce(thread);
        vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
          async (opts) => {
            expect(JSON.stringify(opts.messages)).toContain("Delivered");
            await opts.send?.({
              type: "tool_done",
              tool: "open-ticket",
              result: "Created",
              completedSideEffect: true,
            });
            return {
              inputTokens: 0,
              outputTokens: 0,
              cacheReadTokens: 0,
              cacheWriteTokens: 0,
              model: "test-model",
            };
          },
        );
        await expect(
          runBackgroundAutomation(options, {
            ...standardDeps,
            getSystemPrompt,
          }),
        ).resolves.toMatchObject({ status: "success" });
        expect(runAgentLoopDirectWithSoftTimeout).toHaveBeenCalledOnce();
        expect(await history.getAutomationRun(historyId)).toMatchObject({
          status: "success",
        });
        expect(finish).toHaveBeenCalledOnce();
      } finally {
        journal.mockRestore();
        ref.mockRestore();
        evidence.mockRestore();
        projection.mockRestore();
        finish.mockRestore();
        claim.mockRestore();
        getThreadMock.mockReset();
        getThreadMock.mockResolvedValue({
          id: "thread-1",
          title: "Job: daily-digest",
          preview: "",
          threadData: "{}",
          messageCount: 0,
        });
      }
    },
  );

  it("saves the original prompt and attaches history before the worker claim", async () => {
    const history = await import("./run-history.js");
    const { getDbExec } = await import("../db/client.js");
    const originalAttach = history.attachAutomationRunThread;
    const historyId = await history.startAutomationRun({
      owner: "alice@agent-native.test",
      automation: "linked-admission",
      path: "jobs/linked-admission.md",
    });
    updateThreadDataMock.mockClear();
    const attach = vi
      .spyOn(history, "attachAutomationRunThread")
      .mockImplementation(async (historyId, threadId, runId, options) => {
        expect(updateThreadDataMock).toHaveBeenCalled();
        expect(JSON.stringify(updateThreadDataMock.mock.calls[0])).toContain(
          "Original admission request",
        );
        const worker = await getDbExec().execute({
          sql: "SELECT dispatch_mode FROM agent_runs WHERE id = ?",
          args: [runId],
        });
        expect(worker.rows[0]?.dispatch_mode).toBe("background");
        await originalAttach(historyId, threadId, runId, options);
      });
    try {
      await runBackgroundAutomation(
        runOptions(precondition("linked-admission"), {
          historyId,
          prompt: "Original admission request",
        }),
        standardDeps,
      );
      expect(attach).toHaveBeenCalledOnce();
    } finally {
      attach.mockRestore();
    }
  });

  it.each([
    ["invalid JSON", "not valid JSON"],
    ["non-array messages", JSON.stringify({ messages: "corrupt" })],
    [
      "malformed message before the valid prompt",
      JSON.stringify({
        messages: [
          { message: { role: "assistant", content: "lost" } },
          {
            message: {
              id: "current-prompt",
              role: "user",
              content: [{ type: "text", text: "Continue" }],
            },
          },
        ],
      }),
    ],
  ])(
    "records an outcome when a resumed predecessor has corrupt projected thread data (%s)",
    async (_description, threadData) => {
      const runStore = await import("../agent/run-store.js");
      const history = await import("./run-history.js");
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      const automation = precondition("corrupt-predecessor-projection");
      const threadId = `thread-corrupt-projection-${Date.now()}`;
      const turnId = `turn-corrupt-projection-${Date.now()}`;
      const previousRunId = `run-corrupt-projection-${Date.now()}`;
      const historyId = await history.startAutomationRun({
        owner: automation.resource.owner,
        automation: automation.name,
        path: automation.resource.path,
        runId: previousRunId,
        threadId,
      });
      await runStore.insertRun(previousRunId, threadId, turnId);
      await runStore.insertRunEvent(
        previousRunId,
        0,
        JSON.stringify({ type: "text", text: "Persisted assistant output" }),
      );
      await pglite
        .prepare(
          `UPDATE agent_runs
         SET status = 'completed', completed_at = ?, thread_projection_pending = TRUE
         WHERE id = ?`,
        )
        .run(Date.now(), previousRunId);
      getThreadMock.mockResolvedValueOnce({
        id: threadId,
        title: "Interrupted",
        preview: "",
        messageCount: 1,
        threadData,
      });
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockClear();

      await expect(
        runBackgroundAutomation(
          runOptions(automation, {
            historyId,
            resume: {
              historyId,
              threadId,
              turnId,
              previousRunId,
              hardDeadlineAt: Date.now() + 60_000,
            },
          }),
          standardDeps,
        ),
      ).rejects.toMatchObject({ errorCode: "tool_call_journal_unreadable" });

      expect(await history.getAutomationRun(historyId)).toMatchObject({
        runId: previousRunId,
        status: "error",
        finishedAt: expect.any(Number),
        errorCode: "tool_call_journal_unreadable",
      });
      const marker = (await pglite
        .prepare(
          `SELECT thread_projection_pending, thread_projection_retry_order,
                  thread_projection_error_code
         FROM agent_runs WHERE id = ?`,
        )
        .get(previousRunId)) as {
        thread_projection_pending: boolean;
        thread_projection_retry_order: number | null;
        thread_projection_error_code: string | null;
      };
      expect(marker.thread_projection_pending).toBe(true);
      expect(marker.thread_projection_retry_order).toBeNull();
      expect(marker.thread_projection_error_code).toBe(
        "tool_call_journal_unreadable",
      );
      expect(runAgentLoopDirectWithSoftTimeout).not.toHaveBeenCalled();
    },
  );

  it.each([
    "reassigned",
    "settled",
    "pre-claim failure",
    "same-worker outcome",
  ])(
    "does not start or finish a successor after its firing history is %s",
    async (state) => {
      const runStore = await import("../agent/run-store.js");
      const history = await import("./run-history.js");
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      const automation = precondition(`history-race-${state}`);
      const threadId = `thread-history-race-${state}`;
      const turnId = `turn-history-race-${state}`;
      const historyId = await history.startAutomationRun({
        owner: automation.resource.owner,
        automation: automation.name,
        path: automation.resource.path,
        runId: "prior",
        threadId,
      });
      getThreadMock.mockResolvedValueOnce({
        id: threadId,
        title: "Interrupted",
        preview: "",
        messageCount: 1,
        threadData: JSON.stringify({
          messages: [
            {
              role: "user",
              content: [{ type: "text", text: "Original request" }],
              metadata: { custom: { submittedTurnId: turnId } },
            },
          ],
        }),
      });
      const journal = vi
        .spyOn(runStore, "getCurrentTurnRunEventsForThread")
        .mockImplementationOnce(async () => {
          if (state === "pre-claim failure" || state === "same-worker outcome")
            throw new runStore.AgentRunJournalUnreadableError(
              threadId,
              turnId,
              0,
              "invalid_event",
            );
          if (state === "reassigned")
            await history.attachAutomationRunThread(
              historyId,
              threadId,
              "live-successor",
            );
          else
            await history.finishAutomationRun(
              historyId,
              "error",
              "Already settled",
            );
          return [];
        });
      const claim = vi
        .spyOn(runStore, "tryClaimRunSlot")
        .mockImplementation(async (id, runId, _staleMs, options) => {
          await runStore.insertRun(runId, id, options!.turnId!, {
            dispatchMode: "background",
            afterInsert: options!.afterInsert,
          });
          return { claimed: true, activeRunId: null };
        });
      const turnRef = vi.spyOn(runStore, "getRunTurnRef");
      const evidence = vi.spyOn(runStore, "getCurrentTurnEventsForThread");
      if (state === "pre-claim failure" || state === "same-worker outcome") {
        turnRef.mockResolvedValueOnce({ threadId, turnId });
        evidence.mockImplementationOnce(async () => {
          if (state === "same-worker outcome") {
            await history.finishAutomationRun(
              historyId,
              "error",
              "Email delivery confirmed",
              "worker_stopped",
              { requirePersisted: true, expectedRunId: "prior" },
            );
            return [];
          }
          await history.attachAutomationRunThread(
            historyId,
            threadId,
            "live-successor",
          );
          return [
            {
              type: "tool_done",
              tool: "send-test-email",
              result: "Sent",
              completedSideEffect: true,
            },
          ];
        });
      }
      const finish = vi.spyOn(history, "finishAutomationRun");
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockClear();
      try {
        await expect(
          runBackgroundAutomation(
            runOptions(automation, {
              historyId,
              resume: {
                historyId,
                threadId,
                turnId,
                previousRunId: "prior",
                hardDeadlineAt: Date.now() + 60_000,
              },
            }),
            standardDeps,
          ),
        ).rejects.toMatchObject({
          errorCode:
            state === "pre-claim failure" || state === "same-worker outcome"
              ? "background_automation_history_write_failed"
              : "background_automation_claim_lost",
        });
        expect(runAgentLoopDirectWithSoftTimeout).not.toHaveBeenCalled();
        expect(finish).toHaveBeenCalledTimes(
          state === "reassigned" ? 0 : state === "same-worker outcome" ? 2 : 1,
        );
        expect(await history.getAutomationRun(historyId)).toMatchObject({
          runId:
            state === "settled" || state === "same-worker outcome"
              ? "prior"
              : "live-successor",
          status:
            state === "settled" || state === "same-worker outcome"
              ? "error"
              : "running",
          ...(state === "same-worker outcome"
            ? { error: "Email delivery confirmed", errorCode: "worker_stopped" }
            : {}),
        });
        const workers = await pglite.query(
          `SELECT id FROM agent_runs WHERE turn_id = $1`,
          [turnId],
        );
        expect(workers.rows).toEqual([]);
      } finally {
        turnRef.mockRestore();
        evidence.mockRestore();
        journal.mockRestore();
        claim.mockRestore();
        finish.mockRestore();
      }
    },
  );

  it("leaves a resumed firing retryable when lease is lost at worker start", async () => {
    const runStore = await import("../agent/run-store.js");
    const history = await import("./run-history.js");
    const { AutomationSchedulerLeaseLostError } =
      await import("./scheduler-health.js");
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    const name = "resumed-worker-start";
    const threadId = `thread-lease-${name}`;
    const turnId = `turn-lease-${name}`;
    const historyId = `history-lease-${name}`;
    getThreadMock.mockResolvedValueOnce({
      id: threadId,
      title: "Interrupted",
      preview: "",
      messageCount: 1,
      threadData: JSON.stringify({
        messages: [
          {
            role: "user",
            content: [{ type: "text", text: "Original request" }],
            metadata: { custom: { submittedTurnId: turnId } },
          },
        ],
      }),
    });
    const journal = vi
      .spyOn(runStore, "getCurrentTurnRunEventsForThread")
      .mockImplementation(persistedRunEventsForTest);
    const claim = vi
      .spyOn(runStore, "tryClaimRunSlot")
      .mockImplementation(
        async (claimedThreadId, runId, _maxStaleMs, options) => {
          await runStore.insertRun(runId, claimedThreadId, options!.turnId!, {
            dispatchMode: "background",
            afterInsert: options!.afterInsert,
          });
          return { claimed: true, activeRunId: null };
        },
      );
    const attach = vi
      .spyOn(history, "attachAutomationRunThread")
      .mockResolvedValue(undefined);
    const finish = vi
      .spyOn(history, "finishAutomationRun")
      .mockResolvedValue(undefined);
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockClear();
    const options = runOptions(precondition(`lease-${name}`), {
      historyId,
      resume: {
        historyId: `history-lease-${name}`,
        threadId,
        turnId,
        previousRunId: `previous-${name}`,
        hardDeadlineAt: Date.now() + 60_000,
      },
      assertCanStart: async () => {
        throw new AutomationSchedulerLeaseLostError();
      },
    });
    try {
      await expect(
        runBackgroundAutomation(options, standardDeps),
      ).rejects.toMatchObject({
        errorCode: "automation_scheduler_lease_lost",
      });
      expect(finish).not.toHaveBeenCalled();
      expect(runAgentLoopDirectWithSoftTimeout).not.toHaveBeenCalled();
      const rows = (await pglite
        .prepare(
          "SELECT id, status, error_code FROM agent_runs WHERE turn_id = ?",
        )
        .all(turnId)) as Array<{
        id: string;
        status: string;
        error_code: string;
      }>;
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        status: "errored",
        error_code: "automation_scheduler_lease_lost",
      });
      expect(attach).toHaveBeenCalledWith(historyId, threadId, rows[0]!.id, {
        requirePersisted: true,
        expectedRunId: `previous-${name}`,
      });
      getThreadMock.mockResolvedValueOnce({
        id: threadId,
        title: "Interrupted",
        preview: "",
        messageCount: 1,
        threadData: JSON.stringify({
          messages: [
            {
              role: "user",
              content: [{ type: "text", text: "Original request" }],
              metadata: { custom: { submittedTurnId: turnId } },
            },
          ],
        }),
      });
      await runBackgroundAutomation(
        { ...options, assertCanStart: async () => {} },
        standardDeps,
      );
      expect(runAgentLoopDirectWithSoftTimeout).toHaveBeenCalledOnce();
      expect(finish).toHaveBeenCalledWith(
        historyId,
        "success",
        undefined,
        undefined,
        {
          notify: true,
          requirePersisted: true,
          expectedRunId: vi.mocked(runAgentLoopDirectWithSoftTimeout).mock
            .calls[0]![0].runId,
        },
      );
    } finally {
      journal.mockRestore();
      claim.mockRestore();
      attach.mockRestore();
      finish.mockRestore();
    }
  });

  it("keeps a newly committed firing retryable when its lease is already lost before worker setup", async () => {
    const history = await import("./run-history.js");
    const { inspectAutomationRecovery } =
      await import("./automation-recovery.js");
    const { AutomationSchedulerLeaseLostError } =
      await import("./scheduler-health.js");
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    const automation = precondition("lease-before-new-worker");
    const lastRun = new Date().toISOString();
    const historyId = await history.startAutomationRun({
      owner: automation.resource.owner,
      automation: automation.name,
      path: automation.resource.path,
    });
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockClear();
    const options = runOptions(automation, {
      historyId,
      assertCanStart: async () => {
        throw new AutomationSchedulerLeaseLostError();
      },
    });
    await expect(
      runBackgroundAutomation(options, standardDeps),
    ).rejects.toMatchObject({
      errorCode: "automation_scheduler_lease_lost",
    });
    expect(runAgentLoopDirectWithSoftTimeout).not.toHaveBeenCalled();
    const stored = await history.getAutomationRun(historyId);
    expect(stored).toMatchObject({
      finishedAt: null,
      threadId: "thread-1",
      runId: expect.any(String),
    });
    const recovery = await inspectAutomationRecovery(
      automation.resource,
      {
        ...automation.meta,
        lastRun,
        lastStatus: "running",
        lastHistoryId: historyId,
      },
      new Date(),
    );
    expect(recovery).toMatchObject({
      state: "resume",
      resume: { historyId, previousRunId: stored!.runId },
    });
    if (recovery?.state !== "resume")
      throw new Error("Expected retryable firing");
    getThreadMock.mockResolvedValueOnce({
      id: stored!.threadId!,
      title: "Unstarted firing",
      preview: "",
      messageCount: 1,
      threadData: JSON.stringify({
        messages: [
          {
            role: "user",
            content: [{ type: "text", text: options.prompt }],
            metadata: { custom: { submittedTurnId: recovery.resume.turnId } },
          },
        ],
      }),
    });
    await runBackgroundAutomation(
      { ...options, resume: recovery.resume, assertCanStart: async () => {} },
      standardDeps,
    );
    expect(runAgentLoopDirectWithSoftTimeout).toHaveBeenCalledOnce();
    expect(await history.getAutomationRun(historyId)).toMatchObject({
      status: "success",
      threadId: stored!.threadId,
    });
  });

  it("settles and records a failure when the execution lease cannot be claimed", async () => {
    const runStore = await import("../agent/run-store.js");
    const history = await import("./run-history.js");
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    const automation = precondition("execution-lease-claim-failure");
    const historyId = await history.startAutomationRun({
      owner: automation.resource.owner,
      automation: automation.name,
      path: automation.resource.path,
    });
    const claim = vi
      .spyOn(runStore, "claimTurnExecutionLease")
      .mockRejectedValueOnce(new Error("lease store unavailable"));
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockClear();

    let timeout: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<{ state: "timeout" }>((resolve) => {
      timeout = setTimeout(() => resolve({ state: "timeout" }), 10_000);
    });
    try {
      const result = await Promise.race([
        runBackgroundAutomation(
          runOptions(automation, { historyId, hardTimeoutMs: 100 }),
          standardDeps,
        ).then(
          () => ({ state: "resolved" as const }),
          (error) => ({ state: "rejected" as const, error }),
        ),
        timeoutPromise,
      ]);

      expect(result.state).toBe("rejected");
      if (result.state !== "rejected")
        throw new Error("The automation did not settle after lease failure.");
      expect(result.error).toMatchObject({
        errorCode: "aborted_execution-lease-claim-failed",
      });
      expect(runAgentLoopDirectWithSoftTimeout).not.toHaveBeenCalled();
      expect(await history.getAutomationRun(historyId)).toMatchObject({
        status: "error",
        errorCode: "aborted_execution-lease-claim-failed",
      });
    } finally {
      if (timeout) clearTimeout(timeout);
      claim.mockRestore();
    }
  });

  it("settles an expired recovery deadline with its previous worker's journal evidence", async () => {
    const runStore = await import("../agent/run-store.js");
    const history = await import("./run-history.js");
    const finish = vi
      .spyOn(history, "finishAutomationRun")
      .mockResolvedValue(undefined);
    const ref = vi
      .spyOn(runStore, "getRunTurnRef")
      .mockResolvedValue({ threadId: "thread-1", turnId: "expired-turn" });
    const events = vi
      .spyOn(runStore, "getCurrentTurnEventsForThread")
      .mockResolvedValue([
        {
          type: "tool_done",
          tool: "send-test-email",
          id: "sent",
          result: "Delivered",
          completedSideEffect: true,
        },
      ]);
    try {
      await expect(
        runBackgroundAutomation(
          runOptions(precondition("expired-recovery"), {
            historyId: "expired-history",
            hardDeadlineAt: Date.now() - 1,
            resume: {
              historyId: "expired-history",
              threadId: "thread-1",
              turnId: "expired-turn",
              previousRunId: "expired-worker",
              hardDeadlineAt: Date.now() - 1,
            },
          }),
          standardDeps,
        ),
      ).rejects.toMatchObject({
        errorCode: "background_automation_hard_timeout",
        deliveryNote: expect.stringContaining("send-test-email"),
      });
      expect(finish).toHaveBeenCalledWith(
        "expired-history",
        "error",
        expect.stringContaining("send-test-email"),
        "background_automation_hard_timeout",
        expect.objectContaining({ requirePersisted: true }),
      );
      expect(await countRowsWithPrefix("job-expired-recovery")).toBe(0);
    } finally {
      finish.mockRestore();
      ref.mockRestore();
      events.mockRestore();
    }
  });

  it.each(["{}", "unreadable JSON"])(
    "does not replay the edited job when original recovery context is missing or unreadable (%s)",
    async (threadData) => {
      const runStore = await import("../agent/run-store.js");
      const history = await import("./run-history.js");
      const { runAgentLoopDirectWithSoftTimeout } =
        await import("../agent/run-loop-with-resume.js");
      vi.mocked(runAgentLoopDirectWithSoftTimeout).mockClear();
      getThreadMock.mockResolvedValueOnce({
        id: "thread-1",
        title: "Job",
        preview: "",
        threadData,
        messageCount: 0,
      });
      const spies = [
        vi.spyOn(runStore, "getRunTurnRef").mockResolvedValue({
          threadId: "thread-1",
          turnId: "crashed-turn",
        }),
        vi.spyOn(runStore, "getCurrentTurnEventsForThread").mockResolvedValue([
          {
            type: "tool_done",
            tool: "send-test-email",
            id: "sent-email",
            result: "Delivered",
            completedSideEffect: true,
          },
        ]),
        vi.spyOn(history, "finishAutomationRun").mockResolvedValue(undefined),
      ];
      try {
        await expect(
          runBackgroundAutomation(
            runOptions(precondition("missing-original"), {
              historyId: "crashed-history",
              resume: {
                historyId: "crashed-history",
                threadId: "thread-1",
                turnId: "crashed-turn",
                previousRunId: "crashed-worker",
                hardDeadlineAt: Date.now() + 60_000,
              },
            }),
            standardDeps,
          ),
        ).rejects.toBeDefined();
        expect(runAgentLoopDirectWithSoftTimeout).not.toHaveBeenCalled();
        expect(await countRowsWithPrefix("job-missing-original")).toBe(0);
        expect(history.finishAutomationRun).toHaveBeenCalledWith(
          "crashed-history",
          "error",
          expect.stringContaining(
            "Completed steps confirmed by the run journal: send-test-email",
          ),
          expect.any(String),
          expect.objectContaining({ requirePersisted: true }),
        );
      } finally {
        spies.forEach((spy) => spy.mockRestore());
      }
    },
  );

  it("surfaces the run's error instead of 'ended with status: errored'", async () => {
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    const { EngineError } = await import("../agent/engine/types.js");
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
      async () => {
        throw new EngineError(
          "No LLM provider is connected. Open Settings > Agent > AI providers.",
          { errorCode: "missing_credentials" },
        );
      },
    );

    await expect(
      runBackgroundAutomation(
        runOptions(precondition("engine-credentials")),
        standardDeps,
      ),
    ).rejects.toMatchObject({
      errorCode: "missing_credentials",
      message: expect.stringContaining("No LLM provider is connected"),
    });
    const history = (await pglite
      .prepare(
        `SELECT error, error_code FROM automation_runs WHERE automation = ?`,
      )
      .get("engine-credentials")) as { error: string; error_code: string };
    expect(history.error_code).toBe("missing_credentials");
    expect(history.error).not.toContain("ended with status");
  });

  it("records a run that yielded to a connection request as a failure, not a success", async () => {
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
      async (opts) => {
        await opts.send?.({
          type: "tool_done",
          id: "tc_1",
          tool: "provider-api-request",
          result: "hubspot requires an available workspace connection.",
          isError: true,
        });
        await opts.send?.({
          type: "connection_required",
          requestId: "request-1",
          provider: "hubspot",
          reason: "connect",
        });
        return {
          inputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "test-model",
        };
      },
    );

    await expect(
      runBackgroundAutomation(
        runOptions(precondition("connection-yield")),
        standardDeps,
      ),
    ).rejects.toMatchObject({
      errorCode: "connection_required",
      message: expect.stringContaining("hubspot"),
    });
    const history = (await pglite
      .prepare(
        `SELECT status, error, error_code FROM automation_runs WHERE automation = ?`,
      )
      .get("connection-yield")) as {
      status: string;
      error: string;
      error_code: string;
    };
    expect(history).toMatchObject({
      status: "error",
      error_code: "connection_required",
    });
    expect(history.error).toContain("hubspot");
    expect(history.error).not.toContain("ended with status");
  });

  it("only treats a connection request as the cause of a run that otherwise finished", () => {
    expect(
      backgroundRunTerminalError({
        events: [
          {
            event: {
              type: "connection_required",
              provider: "google_drive",
            },
          },
          { event: { type: "done" } },
        ],
      }),
    ).toEqual({
      message: expect.stringContaining("google_drive"),
      errorCode: "connection_required",
    });
    expect(
      backgroundRunTerminalError({
        events: [{ event: { type: "text" } }, { event: { type: "done" } }],
      }),
    ).toBeNull();
    expect(
      backgroundRunTerminalError({
        events: [{ event: { type: "error", error: "Gateway returned 502" } }],
      }),
    ).toEqual({ message: "Gateway returned 502", errorCode: undefined });
  });

  it("keeps a runtime error's real code and cause", async () => {
    const { runAgentLoopDirectWithSoftTimeout } =
      await import("../agent/run-loop-with-resume.js");
    const { EngineError } = await import("../agent/engine/types.js");
    vi.mocked(runAgentLoopDirectWithSoftTimeout).mockImplementationOnce(
      async () => {
        throw new EngineError("Gateway returned 502", {
          errorCode: "http_502",
        });
      },
    );

    await expect(
      runBackgroundAutomation(
        runOptions(precondition("engine-runtime")),
        standardDeps,
      ),
    ).rejects.toMatchObject({
      errorCode: "http_502",
      message: expect.stringContaining("Gateway returned 502"),
    });
  });

  it("tags the captured error with its code, owner kind and automation", async () => {
    const { registerErrorCaptureProvider } =
      await import("../server/capture-error.js");
    const captured: Array<{ context: Record<string, any> }> = [];
    const unregister = registerErrorCaptureProvider(
      "background-automation-outcome-spec",
      (_error, context) => {
        captured.push({ context: context as Record<string, any> });
        return undefined;
      },
    );
    const usable = await (async () => {
      const engineIndex = await import("../agent/engine/index.js");
      return vi.mocked(engineIndex.isResolvedEngineUsableForRequest);
    })();
    usable.mockResolvedValueOnce(false);
    try {
      await expect(
        runBackgroundAutomation(
          runOptions(precondition("tagged-failure")),
          standardDeps,
        ),
      ).rejects.toBeDefined();
    } finally {
      unregister();
    }

    expect(captured).toHaveLength(1);
    expect(captured[0]!.context.tags).toMatchObject({
      area: "background-automation",
      automation: "tagged-failure",
      errorCode: "missing_credentials",
      failureKind: "precondition",
      ownerKind: "user",
    });
    expect(captured[0]!.context.extra).toMatchObject({
      automationName: "tagged-failure",
      errorCode: "missing_credentials",
      consecutiveFailures: 1,
      paused: false,
    });
  });
});
