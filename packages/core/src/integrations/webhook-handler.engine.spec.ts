import type { H3Event } from "h3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { appendA2AArtifactLinks } from "../a2a/artifact-response.js";
import type { AgentEngine, EngineEvent } from "../agent/engine/types.js";
import type { PendingTask } from "./pending-tasks-store.js";
import type { PlatformAdapter } from "./types.js";
import {
  processIntegrationTask,
  recordIntegrationResponseDelivery,
} from "./webhook-handler.js";

const getThreadMappingMock = vi.hoisted(() => vi.fn());
const saveThreadMappingMock = vi.hoisted(() => vi.fn());
const createThreadMock = vi.hoisted(() => vi.fn());
const getThreadMock = vi.hoisted(() => vi.fn());
const updateThreadDataMock = vi.hoisted(() => vi.fn());
const grantThreadUserShareMock = vi.hoisted(() => vi.fn());
const setThreadSourceIfMissingMock = vi.hoisted(() => vi.fn());
const isInBackgroundFunctionRuntimeMock = vi.hoisted(() => vi.fn(() => false));
const resolveOrgScopeForEmailMock = vi.hoisted(() => vi.fn());
const getOrgA2ASecretMock = vi.hoisted(() => vi.fn());
const resolveOwnerEngineApiKeyMock = vi.hoisted(() => vi.fn());
const getJevContextCredentialsMock = vi.hoisted(() => vi.fn());
const runAgentLoopMock = vi.hoisted(() => vi.fn());
const actionsToEngineToolsMock = vi.hoisted(() => vi.fn());
const filterInitialEngineToolsMock = vi.hoisted(() => vi.fn());
const resolveEngineMock = vi.hoisted(() => vi.fn());
const getConfiguredEngineNameForRequestMock = vi.hoisted(() => vi.fn());
const getStoredModelForEngineMock = vi.hoisted(() => vi.fn());
const isLocalDatabaseMock = vi.hoisted(() => vi.fn());
const readDeployCredentialEnvMock = vi.hoisted(() => vi.fn());
const canUseDeployCredentialFallbackForRequestMock = vi.hoisted(() => vi.fn());
const listIntegrationUsageBudgetsMock = vi.hoisted(() => vi.fn());
const reserveIntegrationUsageBudgetMock = vi.hoisted(() => vi.fn());
const releaseIntegrationUsageBudgetMock = vi.hoisted(() => vi.fn());
const settleIntegrationUsageBudgetMock = vi.hoisted(() => vi.fn());
const recordUsageMock = vi.hoisted(() => vi.fn());
const insertAuditEventMock = vi.hoisted(() =>
  vi.fn<typeof import("../audit/store.js").insertAuditEvent>(),
);
const setIntegrationAwaitingInputMock = vi.hoisted(() => vi.fn());
const clearIntegrationAwaitingInputMock = vi.hoisted(() => vi.fn());
const startRunMock = vi.hoisted(() => vi.fn());
const flushRunEventsMock = vi.hoisted(() => vi.fn(async () => {}));
const captureRunControlMock = vi.hoisted(() => vi.fn());
const captureDirectRunnerControlMock = vi.hoisted(() => vi.fn());
const stageTaskDeliveryPayloadMock = vi.hoisted(() => vi.fn());
const listPendingTasksForThreadMock = vi.hoisted(() =>
  vi.fn(async (): Promise<PendingTask[]> => []),
);
const absorbPendingTasksIntoTaskMock = vi.hoisted(() =>
  vi.fn(
    async (
      _task: PendingTask,
      pendingTaskIds: readonly string[],
      payloadFor: (absorbedTaskIds: readonly string[]) => string,
    ) => {
      payloadFor(pendingTaskIds);
      return [...pendingTaskIds];
    },
  ),
);
const getPendingTaskMock = vi.hoisted(() =>
  vi.fn(async (): Promise<PendingTask | null> => null),
);
const createIntegrationCampaignMock = vi.hoisted(() => vi.fn());
const getIntegrationCampaignForTaskMock = vi.hoisted(() => vi.fn());
const appendUnsavedAttemptContextMock = vi.hoisted(() => vi.fn());
const claimIntegrationCampaignMock = vi.hoisted(() => vi.fn());
const claimIntegrationCampaignDeliveryForTaskMock = vi.hoisted(() => vi.fn());
const scheduleNextIntegrationCampaignMock = vi.hoisted(() => vi.fn());
const releaseIntegrationCampaignMock = vi.hoisted(() => vi.fn());
const completeIntegrationCampaignTaskMock = vi.hoisted(() => vi.fn());
const heartbeatIntegrationCampaignMock = vi.hoisted(() => vi.fn());
const waitForA2AIntegrationCampaignMock = vi.hoisted(() => vi.fn());
const failIntegrationCampaignMock = vi.hoisted(() => vi.fn());
const getA2AContinuationTaskOutcomeMock = vi.hoisted(() => vi.fn());
const reconcileTerminalA2AParentIfDisabledMock = vi.hoisted(() =>
  vi.fn(async () => false),
);
const dispatchPendingIntegrationTaskMock = vi.hoisted(() => vi.fn());
const appendDurableContinuationContextMock = vi.hoisted(() => vi.fn());
const preloadJevContextWithStatusMock = vi.hoisted(() => vi.fn());
const originalNodeEnv = process.env.NODE_ENV;

vi.mock("./thread-mapping-store.js", () => ({
  getThreadMapping: getThreadMappingMock,
  saveThreadMapping: saveThreadMappingMock,
}));

vi.mock("./pending-tasks-store.js", async () => {
  const actual = await vi.importActual<
    typeof import("./pending-tasks-store.js")
  >("./pending-tasks-store.js");
  return {
    ...actual,
    stageTaskDeliveryPayload: stageTaskDeliveryPayloadMock,
    listPendingTasksForThread: listPendingTasksForThreadMock,
    absorbPendingTasksIntoTask: absorbPendingTasksIntoTaskMock,
    getPendingTask: getPendingTaskMock,
  };
});

vi.mock("../chat-threads/store.js", () => ({
  createThread: createThreadMock,
  getThread: getThreadMock,
  updateThreadData: updateThreadDataMock,
  grantThreadUserShare: grantThreadUserShareMock,
  setThreadSourceIfMissing: setThreadSourceIfMissingMock,
}));

vi.mock("../agent/durable-background.js", () => ({
  isInBackgroundFunctionRuntime: isInBackgroundFunctionRuntimeMock,
}));

vi.mock("../agent/run-loop-with-resume.js", () => ({
  appendDurableContinuationContext: appendDurableContinuationContextMock,
  appendUnsavedAttemptContext: appendUnsavedAttemptContextMock,
  runAgentLoopDirectWithSoftTimeout: (
    opts: unknown,
    _softTimeoutMs: unknown,
    _timeoutOptions: unknown,
    control: unknown,
  ) => {
    captureDirectRunnerControlMock(control);
    return runAgentLoopMock(opts);
  },
}));

vi.mock("../server/agent-chat/prompt-resources.js", () => ({
  preloadJevContextWithStatus: preloadJevContextWithStatusMock,
}));

vi.mock("./integration-campaigns-store.js", () => ({
  createIntegrationCampaign: createIntegrationCampaignMock,
  claimIntegrationCampaign: claimIntegrationCampaignMock,
  claimIntegrationCampaignDeliveryForTask:
    claimIntegrationCampaignDeliveryForTaskMock,
  scheduleNextIntegrationCampaign: scheduleNextIntegrationCampaignMock,
  releaseIntegrationCampaign: releaseIntegrationCampaignMock,
  completeIntegrationCampaignTask: completeIntegrationCampaignTaskMock,
  heartbeatIntegrationCampaign: heartbeatIntegrationCampaignMock,
  waitForA2AIntegrationCampaign: waitForA2AIntegrationCampaignMock,
  failIntegrationCampaign: failIntegrationCampaignMock,
  getIntegrationCampaignForTask: getIntegrationCampaignForTaskMock,
  retriesLostAttempt: (campaign: { errorMessage?: string | null }) =>
    campaign.errorMessage === "lost-attempt",
}));

vi.mock("./a2a-continuations-store.js", () => ({
  getA2AContinuationTaskOutcome: getA2AContinuationTaskOutcomeMock,
}));

vi.mock("./a2a-continuation-processor.js", () => ({
  reconcileTerminalA2AParentIfDisabled:
    reconcileTerminalA2AParentIfDisabledMock,
}));

vi.mock("./integration-durable-dispatch.js", () => ({
  dispatchPendingIntegrationTask: dispatchPendingIntegrationTaskMock,
  integrationDispatchScopeValue: vi.fn(() => null),
}));

vi.mock("../org/context.js", () => ({
  getOrgA2ASecret: getOrgA2ASecretMock,
  resolveOrgScopeForEmail: resolveOrgScopeForEmailMock,
}));

function fakeFilterInitialEngineTools(
  tools: Array<{ name: string }>,
  initialToolNames?: string[],
): Array<{ name: string }> {
  if (!initialToolNames) return tools;
  const defaultNames = new Set([
    "resources",
    "docs-search",
    "get-framework-context",
    "read-attachment",
  ]);
  const names = new Set(initialToolNames);
  names.add("tool-search");
  for (const tool of tools) {
    if (defaultNames.has(tool.name)) names.add(tool.name);
  }
  return tools.filter((tool) => names.has(tool.name));
}

vi.mock("../agent/production-agent.js", () => ({
  getJevContextCredentials: getJevContextCredentialsMock,
  resolveOwnerEngineApiKey: resolveOwnerEngineApiKeyMock,
  actionsToEngineTools: actionsToEngineToolsMock,
  runAgentLoop: runAgentLoopMock,
  filterInitialEngineTools: filterInitialEngineToolsMock,
}));

vi.mock("../agent/engine/index.js", () => ({
  registerBuiltinEngines: vi.fn(),
  getConfiguredEngineNameForRequest: getConfiguredEngineNameForRequestMock,
  getStoredModelForEngine: getStoredModelForEngineMock,
  normalizeModelForEngine: (
    engine: { defaultModel?: string },
    model: string | null | undefined,
  ) => model ?? engine.defaultModel,
  resolveEngine: resolveEngineMock,
}));

vi.mock("../db/client.js", async () => {
  const actual =
    await vi.importActual<typeof import("../db/client.js")>("../db/client.js");
  return {
    ...actual,
    isLocalDatabase: isLocalDatabaseMock,
  };
});

vi.mock("../server/credential-provider.js", () => ({
  canUseDeployCredentialFallbackForRequest:
    canUseDeployCredentialFallbackForRequestMock,
  readDeployCredentialEnv: readDeployCredentialEnvMock,
}));

vi.mock("./usage-budget-store.js", () => ({
  integrationScopeSubjectKey: (scope: {
    platform: string;
    tenantId: string;
    conversationId: string;
  }) => JSON.stringify([scope.platform, scope.tenantId, scope.conversationId]),
  listIntegrationUsageBudgets: listIntegrationUsageBudgetsMock,
  reserveIntegrationUsageBudget: reserveIntegrationUsageBudgetMock,
  releaseIntegrationUsageBudget: releaseIntegrationUsageBudgetMock,
  settleIntegrationUsageBudget: settleIntegrationUsageBudgetMock,
}));

vi.mock("./awaiting-input-store.js", () => ({
  setIntegrationAwaitingInput: setIntegrationAwaitingInputMock,
  clearIntegrationAwaitingInput: clearIntegrationAwaitingInputMock,
}));

vi.mock("../usage/store.js", () => ({
  calculateCost: vi.fn(() => 25),
  recordUsage: recordUsageMock,
}));

vi.mock("../audit/store.js", () => ({
  insertAuditEvent: insertAuditEventMock,
}));

vi.mock("../agent/run-manager.js", async () => ({
  ...(await vi.importActual<typeof import("../agent/run-manager.js")>(
    "../agent/run-manager.js",
  )),
  startRun: startRunMock.mockImplementation(
    (runId, threadId, runFn, onComplete) => {
      const events: any[] = [];
      const controller = new AbortController();
      const control = {
        turnSignal: controller.signal,
        chunkSignal: controller.signal,
        chunkBoundaryReason: () => null,
        beginChunk: () => controller.signal,
        flushEvents: flushRunEventsMock,
      };
      captureRunControlMock.mockReturnValue(control);
      captureRunControlMock(control);
      const send = (event: any) => {
        events.push({
          id: `event-${events.length + 1}`,
          runId,
          event,
          createdAt: Date.now(),
        });
      };
      Promise.resolve(runFn(send, controller.signal, control))
        .then(() =>
          onComplete?.({
            runId,
            threadId,
            events,
            status: "completed",
            subscribers: new Set(),
            abort: new AbortController(),
            startedAt: Date.now(),
          }),
        )
        .catch((error) => {
          send({
            type: "error",
            error: error instanceof Error ? error.message : String(error),
            ...(typeof error?.errorCode === "string"
              ? { errorCode: error.errorCode }
              : {}),
          });
          return onComplete?.({
            runId,
            threadId,
            events,
            status: "errored",
            subscribers: new Set(),
            abort: new AbortController(),
            startedAt: Date.now(),
          });
        });
      return {
        runId,
        threadId,
        events,
        status: "running",
        subscribers: new Set(),
        abort: new AbortController(),
        startedAt: Date.now(),
      };
    },
  ),
}));

function createAdapter(
  sendResponse = vi.fn(async () => ({ status: "delivered" as const })),
  formatAgentResponse: PlatformAdapter["formatAgentResponse"] = (text) => ({
    text,
    platformContext: {},
  }),
): PlatformAdapter {
  return {
    platform: "fake",
    label: "Fake",
    getRequiredEnvKeys: () => [],
    handleVerification: async () => ({ handled: false }),
    verifyWebhook: async () => true,
    parseIncomingMessage: async () => null,
    sendResponse,
    formatAgentResponse,
    getStatus: async () => ({
      platform: "fake",
      label: "Fake",
      enabled: true,
      configured: true,
    }),
  };
}

function pendingTask(
  overrides: Partial<PendingTask> & { payload?: PendingTask["payload"] } = {},
): PendingTask {
  const id = overrides.id ?? "task-qa";
  return {
    id,
    platform: "fake",
    externalEventKey: `fake:${id}:1001`,
    externalThreadId: "thread-qa",
    payload:
      overrides.payload ??
      JSON.stringify({
        incoming: {
          platform: "fake",
          externalThreadId: "thread-qa",
          text: "hello from slack",
          senderName: "QA User",
          platformContext: { channel: "C123" },
          timestamp: 1001,
        },
      }),
    ownerEmail: "dispatch+qa@integration.local",
    orgId: "org-qa",
    status: "processing",
    attempts: 1,
    errorMessage: null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    completedAt: null,
    ...overrides,
  };
}

describe("integration webhook handler engine resolution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    flushRunEventsMock.mockReset();
    flushRunEventsMock.mockResolvedValue(undefined);
    insertAuditEventMock.mockResolvedValue(undefined);
    preloadJevContextWithStatusMock.mockResolvedValue({
      context: "",
      relevantAppsContext:
        '<relevant-apps><app id="qr">QR profile</app></relevant-apps>',
      status: "ok",
    });
    getIntegrationCampaignForTaskMock.mockResolvedValue(null);
    createIntegrationCampaignMock.mockResolvedValue({
      id: "campaign-qa",
      integrationTaskId: "task-qa",
      threadId: "thread-qa",
      turnId: "integration-turn-task-qa",
      status: "pending",
      chunkCount: 0,
    });
    claimIntegrationCampaignMock.mockResolvedValue({
      kind: "claimed",
      campaign: {
        id: "campaign-qa",
        integrationTaskId: "task-qa",
        threadId: "thread-qa",
        turnId: "integration-turn-task-qa",
        status: "processing",
        chunkCount: 1,
        progressRef: null,
      },
    });
    scheduleNextIntegrationCampaignMock.mockResolvedValue(true);
    releaseIntegrationCampaignMock.mockResolvedValue(true);
    completeIntegrationCampaignTaskMock.mockResolvedValue(true);
    heartbeatIntegrationCampaignMock.mockResolvedValue(true);
    waitForA2AIntegrationCampaignMock.mockResolvedValue(true);
    failIntegrationCampaignMock.mockResolvedValue(true);
    getA2AContinuationTaskOutcomeMock.mockResolvedValue("terminal-delivered");
    dispatchPendingIntegrationTaskMock.mockResolvedValue(
      "background-acknowledged",
    );
    appendDurableContinuationContextMock.mockResolvedValue(undefined);
    getThreadMappingMock.mockResolvedValue(null);
    saveThreadMappingMock.mockResolvedValue(undefined);
    createThreadMock.mockResolvedValue({ id: "thread-qa" });
    getThreadMock.mockResolvedValue({ threadData: "{}" });
    updateThreadDataMock.mockResolvedValue(undefined);
    grantThreadUserShareMock.mockResolvedValue(undefined);
    setThreadSourceIfMissingMock.mockResolvedValue(false);
    isInBackgroundFunctionRuntimeMock.mockReturnValue(false);
    resolveOrgScopeForEmailMock.mockResolvedValue({
      status: "organization",
      orgId: "org-qa",
    });
    getOrgA2ASecretMock.mockResolvedValue(null);
    resolveOwnerEngineApiKeyMock.mockResolvedValue({
      apiKey: undefined,
      apiKeyEnvVar: undefined,
    });
    getJevContextCredentialsMock.mockResolvedValue({
      apiKey: undefined,
      personalApiKey: undefined,
      builderAuth: null,
    });
    isLocalDatabaseMock.mockReturnValue(true);
    readDeployCredentialEnvMock.mockReturnValue(undefined);
    canUseDeployCredentialFallbackForRequestMock.mockReturnValue(true);
    actionsToEngineToolsMock.mockReturnValue([]);
    filterInitialEngineToolsMock.mockImplementation(
      fakeFilterInitialEngineTools,
    );
    listIntegrationUsageBudgetsMock.mockResolvedValue([]);
    reserveIntegrationUsageBudgetMock.mockResolvedValue({
      allowed: true,
      status: "reserved",
    });
    releaseIntegrationUsageBudgetMock.mockResolvedValue({
      status: "released",
    });
    settleIntegrationUsageBudgetMock.mockResolvedValue({
      status: "settled",
    });
    recordUsageMock.mockResolvedValue(undefined);
    setIntegrationAwaitingInputMock.mockResolvedValue(undefined);
    clearIntegrationAwaitingInputMock.mockResolvedValue(undefined);
    getStoredModelForEngineMock.mockResolvedValue(undefined);
    getConfiguredEngineNameForRequestMock.mockResolvedValue(undefined);
    resolveEngineMock.mockResolvedValue({
      name: "builder",
      defaultModel: "builder-default-model",
      stream: vi.fn(),
    });
    runAgentLoopMock.mockImplementation(async ({ engine, model, send }) => {
      send({
        type: "text",
        text: `resolved ${engine.name} ${model}`,
      });
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }
  });

  it(
    "releases reserved budgets when thread setup fails",
    { timeout: 15_000 },
    async () => {
      listIntegrationUsageBudgetsMock.mockResolvedValue([
        {
          id: "budget-org",
          subjectType: "org",
          subjectId: "org-qa",
        },
      ]);
      createThreadMock.mockRejectedValueOnce(new Error("thread setup failed"));

      await expect(
        processIntegrationTask(pendingTask(), {
          adapter: createAdapter(),
          systemPrompt: "system",
          actions: {},
          apiKey: "test-key",
          ownerEmail: "dispatch+qa@integration.local",
          orgId: "org-qa",
          principalType: "service",
        }),
      ).rejects.toThrow("thread setup failed");

      expect(insertAuditEventMock).toHaveBeenCalledOnce();
      expect(reserveIntegrationUsageBudgetMock).toHaveBeenCalledOnce();
      expect(releaseIntegrationUsageBudgetMock).toHaveBeenCalledWith(
        expect.objectContaining({ budgetId: "budget-org" }),
        expect.objectContaining({ orgId: "org-qa" }),
      );
      expect(settleIntegrationUsageBudgetMock).not.toHaveBeenCalled();
    },
  );

  it(
    "settles the full actual cost above the reservation estimate",
    { timeout: 15_000 },
    async () => {
      vi.stubEnv("INTEGRATION_RUN_RESERVATION_MICROS", "100");
      listIntegrationUsageBudgetsMock.mockResolvedValue([
        {
          id: "budget-org",
          subjectType: "org",
          subjectId: "org-qa",
        },
      ]);
      runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
        send({ type: "text", text: "done" });
        return {
          inputTokens: 1,
          outputTokens: 1,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "test-model",
        };
      });

      await processIntegrationTask(pendingTask(), {
        adapter: createAdapter(),
        systemPrompt: "system",
        actions: {},
        apiKey: "test-key",
        ownerEmail: "dispatch+qa@integration.local",
        orgId: "org-qa",
        principalType: "service",
      });

      expect(startRunMock).toHaveBeenLastCalledWith(
        expect.any(String),
        expect.any(String),
        expect.any(Function),
        expect.any(Function),
        expect.objectContaining({
          useHostedSoftTimeoutDefault: true,
          backgroundFunction: false,
        }),
      );
      expect(settleIntegrationUsageBudgetMock).toHaveBeenCalledWith(
        expect.objectContaining({
          budgetId: "budget-org",
          actualCostMicros: 2_500,
        }),
        expect.anything(),
      );
    },
  );

  for (const { principalType, sharedAccount } of [
    { principalType: "service" as const, sharedAccount: true },
    { principalType: "user" as const, sharedAccount: false },
  ]) {
    it(`tells a ${principalType} run what it can reach`, async () => {
      runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
        send({ type: "text", text: "done" });
        return {
          inputTokens: 1,
          outputTokens: 1,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "test-model",
        };
      });

      await processIntegrationTask(pendingTask(), {
        adapter: createAdapter(),
        systemPrompt: "system",
        actions: {},
        apiKey: "test-key",
        ownerEmail: "dispatch+qa@integration.local",
        orgId: "org-qa",
        principalType,
      });

      const systemPrompt = String(
        runAgentLoopMock.mock.calls[0]?.[0]?.systemPrompt,
      );
      expect(systemPrompt).toContain("## What you can reach");
      expect(systemPrompt).toContain("name the repositories you searched");
      expect(systemPrompt.includes("shared integration account")).toBe(
        sharedAccount,
      );
    });
  }

  it(
    "records and settles usage carried by an incomplete agent run error",
    { timeout: 15_000 },
    async () => {
      const { IncompleteAgentRunError } =
        await import("../agent/run-errors.js");
      listIntegrationUsageBudgetsMock.mockResolvedValue([
        {
          id: "budget-org",
          subjectType: "org",
          subjectId: "org-qa",
        },
      ]);
      const usage = {
        inputTokens: 1,
        outputTokens: 1,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        model: "test-model",
      };
      runAgentLoopMock.mockRejectedValueOnce(
        new IncompleteAgentRunError(
          {
            code: "run_budget_exhausted",
            message: "The agent run ended before the response was complete.",
          },
          usage,
        ),
      );

      await processIntegrationTask(pendingTask(), {
        adapter: createAdapter(),
        systemPrompt: "system",
        actions: {},
        apiKey: "test-key",
        ownerEmail: "dispatch+qa@integration.local",
        orgId: "org-qa",
        principalType: "service",
      });

      expect(recordUsageMock).toHaveBeenCalledWith(
        expect.objectContaining({
          inputTokens: 1,
          outputTokens: 1,
          model: "test-model",
        }),
      );
      expect(settleIntegrationUsageBudgetMock).toHaveBeenCalledWith(
        expect.objectContaining({
          budgetId: "budget-org",
          actualCostMicros: 2_500,
        }),
        expect.anything(),
      );
      expect(releaseIntegrationUsageBudgetMock).not.toHaveBeenCalled();
    },
  );

  it(
    "flushes events before writes and shares run control with the recoverable driver",
    { timeout: 15_000 },
    async () => {
      const order: string[] = [];
      flushRunEventsMock.mockImplementationOnce(async () => {
        order.push("flush");
      });
      runAgentLoopMock.mockImplementationOnce(async (opts) => {
        await opts.beforeWrite();
        order.push("write");
        opts.send({ type: "text", text: "done" });
      });

      await processIntegrationTask(pendingTask(), {
        adapter: createAdapter(),
        systemPrompt: "system",
        actions: {},
        apiKey: "test-key",
        ownerEmail: "dispatch+qa@integration.local",
        orgId: "org-qa",
        principalType: "service",
      });

      const control = captureRunControlMock.mock.results.at(-1)?.value;
      expect(control).toBeDefined();
      expect(runAgentLoopMock.mock.calls[0]?.[0].beforeWrite).toBe(
        control.flushEvents,
      );
      expect(captureDirectRunnerControlMock.mock.calls[0]?.[0]).toBe(control);
      expect(startRunMock).toHaveBeenLastCalledWith(
        expect.any(String),
        expect.any(String),
        expect.any(Function),
        expect.any(Function),
        expect.objectContaining({
          executionLease: true,
          recoverChunkBoundaries: true,
        }),
      );
      expect(order).toEqual(["flush", "write"]);
      expect(flushRunEventsMock).toHaveBeenCalledOnce();
    },
  );

  it(
    "takes the background-function soft-timeout ceiling when durable dispatch routed the task there",
    { timeout: 15_000 },
    async () => {
      isInBackgroundFunctionRuntimeMock.mockReturnValue(true);

      await processIntegrationTask(pendingTask(), {
        adapter: createAdapter(),
        systemPrompt: "system",
        actions: {},
        apiKey: "test-key",
        ownerEmail: "dispatch+qa@integration.local",
        orgId: "org-qa",
        principalType: "service",
      });

      expect(startRunMock).toHaveBeenLastCalledWith(
        expect.any(String),
        expect.any(String),
        expect.any(Function),
        expect.any(Function),
        expect.objectContaining({
          useHostedSoftTimeoutDefault: true,
          backgroundFunction: true,
        }),
      );
    },
  );

  it(
    "reports a run cut off at a continuation boundary as out of time, not as an empty answer",
    { timeout: 15_000 },
    async () => {
      const sendResponse = vi.fn(async () => ({
        status: "delivered" as const,
      }));
      runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
        send({ type: "tool_start", tool: "gong-calls" });
        send({ type: "auto_continue", reason: "run_timeout" });
      });

      await processIntegrationTask(pendingTask(), {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        apiKey: "test-key",
        ownerEmail: "dispatch+qa@integration.local",
        orgId: "org-qa",
        principalType: "service",
      });

      const text = sendResponse.mock.calls.at(-1)?.[0]?.text ?? "";
      expect(text).toContain("ran out of time");
      expect(text).not.toContain("finished without a visible answer");
    },
  );

  it(
    "does not report a run that resumed past a boundary and finished as out of time",
    { timeout: 15_000 },
    async () => {
      const sendResponse = vi.fn(async () => ({
        status: "delivered" as const,
      }));
      runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
        send({ type: "auto_continue", reason: "network_interrupted" });
        send({ type: "done" });
      });

      await processIntegrationTask(pendingTask(), {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        apiKey: "test-key",
        ownerEmail: "dispatch+qa@integration.local",
        orgId: "org-qa",
        principalType: "service",
      });

      const text = sendResponse.mock.calls.at(-1)?.[0]?.text ?? "";
      expect(text).not.toContain("ran out of time");
    },
  );

  it(
    "grants the verified sender access to a thread owned by the integration service principal",
    { timeout: 15_000 },
    async () => {
      await processIntegrationTask(
        pendingTask({
          payload: JSON.stringify({
            incoming: {
              platform: "fake",
              externalThreadId: "thread-qa",
              text: "hello from slack",
              senderName: "QA User",
              senderEmail: "QA.User@example.com",
              senderVerified: true,
              platformContext: { channel: "C123" },
              timestamp: 1001,
            },
          }),
        }),
        {
          adapter: createAdapter(),
          systemPrompt: "system",
          actions: {},
          apiKey: "test-key",
          ownerEmail: "integration@fake",
          orgId: "org-qa",
          principalType: "service",
        },
      );

      expect(grantThreadUserShareMock).toHaveBeenCalledWith(
        "thread-qa",
        "QA.User@example.com",
        "editor",
        "integration@fake",
      );
    },
  );

  it(
    "does not grant a redundant share when the sender already owns the thread",
    { timeout: 15_000 },
    async () => {
      await processIntegrationTask(
        pendingTask({
          payload: JSON.stringify({
            incoming: {
              platform: "fake",
              externalThreadId: "thread-qa",
              text: "hello from slack",
              senderEmail: "dispatch+qa@integration.local",
              senderVerified: true,
              platformContext: { channel: "C123" },
              timestamp: 1001,
            },
          }),
        }),
        {
          adapter: createAdapter(),
          systemPrompt: "system",
          actions: {},
          apiKey: "test-key",
          ownerEmail: "dispatch+qa@integration.local",
          orgId: "org-qa",
          principalType: "user",
        },
      );

      expect(grantThreadUserShareMock).not.toHaveBeenCalled();
    },
  );

  it(
    "uses the shared engine resolver instead of forcing Anthropic",
    { timeout: 15000 },
    async () => {
      const sendResponse = vi.fn(async () => ({
        status: "delivered" as const,
      }));
      const task: PendingTask = {
        id: "task-qa",
        platform: "fake",
        externalEventKey: "fake:thread-1:1001",
        externalThreadId: "thread-1",
        payload: JSON.stringify({
          incoming: {
            platform: "fake",
            externalThreadId: "thread-1",
            text: "hello from slack",
            senderName: "QA User",
            sourceUrl:
              "https://example-workspace.slack.com/archives/C123/p1001",
            routingHint: {
              targetAgent: "content",
              instruction: "Delegate structured intake to Content.",
            },
            platformContext: { channel: "C123" },
            timestamp: 1001,
          },
        }),
        ownerEmail: "dispatch+qa@integration.local",
        orgId: "org-qa",
        status: "processing",
        attempts: 1,
        errorMessage: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        completedAt: null,
      };
      getJevContextCredentialsMock.mockResolvedValueOnce({
        apiKey: "owner-jev-key",
        personalApiKey: undefined,
        directApiKey: "owner-jev-key",
        builderAuth: null,
      });

      await processIntegrationTask(task, {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {
          "call-agent": {
            tool: {
              name: "call-agent",
              description: "delegate",
              inputSchema: {},
            },
            run: vi.fn(),
          },
        },
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: task.ownerEmail,
      });

      expect(resolveOwnerEngineApiKeyMock).toHaveBeenCalledWith({
        engineOption: undefined,
        ownerEmail: task.ownerEmail,
        anthropicFallback: "",
      });
      expect(resolveEngineMock).toHaveBeenCalledWith({
        engineOption: undefined,
        apiKey: undefined,
        apiKeyEnvVar: undefined,
        model: "claude-sonnet-4-6",
      });
      expect(runAgentLoopMock).toHaveBeenCalledWith(
        expect.objectContaining({
          engine: expect.objectContaining({ name: "builder" }),
          model: "claude-sonnet-4-6",
          maxOutputTokens: 64_000,
          reasoningEffort: undefined,
          systemPrompt: expect.stringContaining("QR profile"),
        }),
      );
      expect(preloadJevContextWithStatusMock).toHaveBeenCalledWith(
        expect.objectContaining({
          appDiscoveryOnly: true,
          appRequest: expect.stringContaining("hello from slack"),
          owner: task.ownerEmail,
          orgId: "org-qa",
          workspaceAppsEnabled: true,
          apiKey: "owner-jev-key",
          personalApiKey: undefined,
          directApiKey: "owner-jev-key",
          builderAuth: null,
        }),
      );
      const engineUserText =
        runAgentLoopMock.mock.calls[0]?.[0]?.messages?.[0]?.content?.[0]?.text;
      expect(engineUserText).toContain(
        "Source thread: https://example-workspace.slack.com/archives/C123/p1001",
      );
      expect(engineUserText).toContain("Required target agent: content");
      expect(engineUserText).toContain(
        "Routing instruction: Delegate structured intake to Content.",
      );
      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          text: "resolved builder claude-sonnet-4-6",
        }),
        expect.objectContaining({ externalThreadId: "thread-1" }),
        expect.objectContaining({ placeholderRef: undefined }),
      );
    },
  );

  it(
    "re-resolves a rejected service-principal credential before any agent output",
    { timeout: 15_000 },
    async () => {
      const sendResponse = vi.fn(async () => ({
        status: "delivered" as const,
      }));
      const rejected = Object.assign(new Error("Unauthorized"), {
        errorCode: "http_401",
      });
      getConfiguredEngineNameForRequestMock.mockResolvedValue("ai-sdk:openai");
      resolveOwnerEngineApiKeyMock
        .mockResolvedValueOnce({
          apiKey: "rejected-test-key",
          apiKeyEnvVar: "OPENAI_API_KEY",
        })
        .mockResolvedValueOnce({
          apiKey: "fallback-test-key",
          apiKeyEnvVar: "BUILDER_PRIVATE_KEY",
        });
      resolveEngineMock
        .mockResolvedValueOnce({
          name: "ai-sdk:openai",
          defaultModel: "gpt-5.6-sol",
          stream: vi.fn(),
        })
        .mockResolvedValueOnce({
          name: "builder",
          defaultModel: "gpt-5.6-sol",
          stream: vi.fn(),
        });
      runAgentLoopMock
        .mockImplementationOnce(async ({ send }) => {
          send({ type: "model_stream", status: "start" });
          throw rejected;
        })
        .mockImplementationOnce(async ({ send }) => {
          send({ type: "text", text: "fallback completed" });
        });

      await processIntegrationTask(pendingTask(), {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        apiKey: "",
        ownerEmail: "integration@fake",
        orgId: "org-qa",
        principalType: "service",
        appId: "dispatch",
      });

      expect(runAgentLoopMock).toHaveBeenCalledTimes(2);
      expect(resolveEngineMock.mock.calls[0]?.[0]).toMatchObject({
        engineOption: "ai-sdk:openai",
        apiKey: "rejected-test-key",
      });
      expect(resolveEngineMock.mock.calls[1]?.[0]).toMatchObject({
        engineOption: "builder",
        apiKey: "fallback-test-key",
      });
      expect(getConfiguredEngineNameForRequestMock).toHaveBeenCalledOnce();
      expect(sendResponse).toHaveBeenCalledOnce();
      expect(sendResponse.mock.calls[0]?.[0].text).toBe("fallback completed");
      expect(sendResponse.mock.calls[0]?.[2]).toMatchObject({
        idempotencyKey: "integration-response:task-qa",
      });
      expect(stageTaskDeliveryPayloadMock).toHaveBeenCalled();
    },
  );

  it(
    "does not replace a user-principal provider after credential rejection",
    { timeout: 15_000 },
    async () => {
      const sendResponse = vi.fn(async () => ({
        status: "delivered" as const,
      }));
      const rejected = Object.assign(new Error("Unauthorized"), {
        errorCode: "http_401",
      });
      getConfiguredEngineNameForRequestMock.mockResolvedValue("ai-sdk:openai");
      resolveOwnerEngineApiKeyMock.mockResolvedValue({
        apiKey: "user-selected-test-key",
        apiKeyEnvVar: "OPENAI_API_KEY",
      });
      resolveEngineMock.mockResolvedValue({
        name: "ai-sdk:openai",
        defaultModel: "gpt-5.6-sol",
        stream: vi.fn(),
      });
      runAgentLoopMock.mockRejectedValueOnce(rejected);

      await processIntegrationTask(pendingTask(), {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        apiKey: "",
        ownerEmail: "person@fake",
        orgId: "org-qa",
        principalType: "user",
        appId: "dispatch",
      });

      expect(runAgentLoopMock).toHaveBeenCalledOnce();
      expect(resolveOwnerEngineApiKeyMock).toHaveBeenCalledOnce();
      expect(resolveEngineMock).toHaveBeenCalledOnce();
      expect(sendResponse).toHaveBeenCalledOnce();
      expect(sendResponse.mock.calls[0]?.[0].text).toContain(
        "Settings > Agent > AI providers",
      );
    },
  );

  it(
    "updates the native progress target after an ambiguous terminal failure",
    { timeout: 15_000 },
    async () => {
      const sendResponse = vi.fn(async () => ({
        status: "delivered" as const,
        messageRefs: ["stream-qa"],
      }));
      const complete = vi.fn(async () => {
        throw new Error("chat.stopStream transport failed");
      });
      const fail = vi.fn(async () => undefined);
      const adapter = {
        ...createAdapter(sendResponse),
        startRunProgress: async () => ({
          ref: { kind: "slack-stream", streamTs: "stream-qa" },
          responseTargetRef: "stream-qa",
          onEvent: vi.fn(async () => undefined),
          complete,
          fail,
        }),
      };
      runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
        send({ type: "text", text: "completed once" });
      });

      await processIntegrationTask(pendingTask(), {
        adapter,
        systemPrompt: "system",
        actions: {},
        engine: "builder",
        apiKey: "",
        ownerEmail: "integration@fake",
        orgId: "org-qa",
        principalType: "service",
        appId: "dispatch",
      });

      expect(complete).toHaveBeenCalledOnce();
      expect(complete).toHaveBeenCalledWith(
        expect.objectContaining({ text: "completed once" }),
        { idempotencyKey: "integration-response:task-qa" },
      );
      expect(fail).toHaveBeenCalledWith(
        "I couldn't update the live response, but I posted the final result in this thread.",
      );
      expect(sendResponse).toHaveBeenCalledOnce();
      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({ text: "completed once" }),
        expect.any(Object),
        expect.objectContaining({
          placeholderRef: "stream-qa",
          strictTargetRef: true,
          idempotencyKey: "integration-response:task-qa",
        }),
      );
      expect(stageTaskDeliveryPayloadMock).toHaveBeenCalledWith(
        "task-qa",
        expect.stringContaining('"strictTargetRef":true'),
      );
    },
  );

  it(
    "delivers one terminal response when no distinct credential fallback exists",
    { timeout: 15_000 },
    async () => {
      const sendResponse = vi.fn(async () => ({
        status: "delivered" as const,
      }));
      const rejected = Object.assign(new Error("Unauthorized"), {
        errorCode: "http_401",
      });
      getConfiguredEngineNameForRequestMock.mockResolvedValue("ai-sdk:openai");
      resolveOwnerEngineApiKeyMock.mockResolvedValue({
        apiKey: "same-rejected-test-key",
        apiKeyEnvVar: "OPENAI_API_KEY",
      });
      resolveEngineMock.mockResolvedValue({
        name: "ai-sdk:openai",
        defaultModel: "gpt-5.6-sol",
        stream: vi.fn(),
      });
      runAgentLoopMock.mockRejectedValueOnce(rejected);

      await processIntegrationTask(pendingTask(), {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        engine: "builder",
        apiKey: "",
        ownerEmail: "integration@fake",
        orgId: "org-qa",
        principalType: "service",
        appId: "dispatch",
      });

      expect(runAgentLoopMock).toHaveBeenCalledOnce();
      expect(sendResponse).toHaveBeenCalledOnce();
      expect(sendResponse.mock.calls[0]?.[2]).toMatchObject({
        idempotencyKey: "integration-response:task-qa",
      });
      expect(sendResponse.mock.calls[0]?.[0].text).toContain(
        "Settings > Agent > AI providers",
      );
      expect(sendResponse.mock.calls[0]?.[0].text).not.toContain(
        "same-rejected-test-key",
      );
      expect(stageTaskDeliveryPayloadMock).toHaveBeenCalled();
    },
  );

  it(
    "replays what participants saw with stable artifact identity on a follow-up",
    { timeout: 15_000 },
    async () => {
      vi.stubEnv("APP_URL", "https://content.agent.test");
      const sendResponse = vi.fn(async () => ({
        status: "delivered" as const,
        messageRefs: ["provider-message-123"],
      }));
      const adapter = {
        ...createAdapter(sendResponse),
        formatAgentResponse: (text: string) => ({
          text: `[fake-rendered] ${text}`,
          platformContext: {},
        }),
      } satisfies PlatformAdapter;

      runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
        send({
          type: "tool_start",
          id: "form-call",
          tool: "submit-content-database-form",
          input: { databaseId: "design-asks" },
        });
        send({
          type: "tool_done",
          id: "form-call",
          tool: "submit-content-database-form",
          result: JSON.stringify({
            createdDocumentId: "request_123",
            createdDocumentTitle: "Is this thing on",
            urlPath: "/page/request_123",
            verification: { found: true },
            privateNoise: "do not replay this raw payload",
          }),
        });
        send({ type: "text", text: "Filed the design ask." });
      });

      await processIntegrationTask(pendingTask(), {
        adapter,
        systemPrompt: "system",
        actions: {},
        apiKey: "test-key",
        ownerEmail: "dispatch+qa@integration.local",
        orgId: "org-qa",
        principalType: "service",
      });

      const persistedData = updateThreadDataMock.mock.calls.at(-1)?.[1];
      expect(typeof persistedData).toBe("string");
      const persisted = JSON.parse(persistedData as string);
      const assistant = persisted.messages.at(-1);
      expect(assistant.metadata.integrationDelivery).toMatchObject({
        platform: "fake",
        status: "delivered",
        text: expect.stringContaining("[fake-rendered] Filed the design ask."),
        messageRefs: ["provider-message-123"],
      });
      expect(assistant.metadata.integrationDelivery.text).toContain(
        "https://content.agent.test/page/request_123",
      );
      expect(assistant.metadata.integrationArtifacts).toEqual([
        {
          resourceType: "document",
          id: "request_123",
          sourceAction: "submit-content-database-form",
          titleAtAction: "Is this thing on",
          url: "/page/request_123",
        },
      ]);
      expect(JSON.stringify(assistant.metadata)).not.toContain("privateNoise");

      getThreadMappingMock.mockResolvedValue({
        platform: "fake",
        externalThreadId: "thread-qa",
        internalThreadId: "thread-qa",
        platformContext: { channel: "C123" },
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      getThreadMock.mockResolvedValue({
        id: "thread-qa",
        threadData: persistedData,
      });
      let followUpMessages: any[] = [];
      runAgentLoopMock.mockImplementationOnce(async ({ messages, send }) => {
        followUpMessages = messages;
        send({ type: "text", text: "Updated the existing ask." });
      });

      await processIntegrationTask(
        pendingTask({
          id: "task-follow-up",
          externalEventKey: "fake:task-follow-up:1002",
          payload: JSON.stringify({
            incoming: {
              platform: "fake",
              externalThreadId: "thread-qa",
              text: "I meant assign it to Apoorva.",
              senderName: "QA User",
              senderEmail: "qa@example.test",
              platformContext: { channel: "C123" },
              timestamp: 1002,
            },
          }),
        }),
        {
          adapter,
          systemPrompt: "system",
          actions: {},
          apiKey: "test-key",
          ownerEmail: "dispatch+qa@integration.local",
          orgId: "org-qa",
          principalType: "service",
        },
      );

      const priorAssistantText = followUpMessages
        .find((message) => message.role === "assistant")
        ?.content?.find((part: any) => part.type === "text")?.text;
      expect(priorAssistantText).toContain("[fake-rendered]");
      expect(priorAssistantText).toContain("request_123");
      expect(priorAssistantText).toContain("IDs remain stable");
      expect(priorAssistantText).not.toContain(
        "do not replay this raw payload",
      );
    },
  );

  it("retains organization-signed artifact identity in delivery and thread checkpoints", async () => {
    const orgSecret = "org-only-a2a-secret-for-webhook-artifacts";
    vi.stubEnv("A2A_SECRET", "");
    getOrgA2ASecretMock.mockResolvedValue(orgSecret);
    const downstream = appendA2AArtifactLinks(
      "Filed the design ask.",
      [
        {
          tool: "submit-content-database-form",
          result: JSON.stringify({
            createdDocumentId: "request_org_123",
            urlPath: "/page/request_org_123",
            verification: { found: true },
          }),
        },
      ],
      {
        includePersistedArtifactMarker: true,
        persistedArtifactSecret: orgSecret,
      },
    );
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({ type: "tool_start", id: "delegate", tool: "call-agent" });
      send({
        type: "tool_done",
        id: "delegate",
        tool: "call-agent",
        result: downstream,
      });
      send({ type: "text", text: "The Content agent filed the ask." });
    });

    await processIntegrationTask(pendingTask(), {
      adapter: createAdapter(
        vi.fn(async () => ({ status: "delivered" as const })),
      ),
      systemPrompt: "system",
      actions: {},
      apiKey: "test-key",
      ownerEmail: "dispatch+qa@integration.local",
      orgId: "org-qa",
      principalType: "service",
    });

    const staged = JSON.parse(stageTaskDeliveryPayloadMock.mock.calls[0][1]);
    expect(staged.artifacts).toEqual([
      expect.objectContaining({
        id: "request_org_123",
        sourceAction: "call-agent",
      }),
    ]);
    const persisted = JSON.parse(updateThreadDataMock.mock.calls.at(-1)?.[1]);
    expect(persisted.messages.at(-1).metadata.integrationArtifacts).toEqual([
      expect.objectContaining({
        id: "request_org_123",
        sourceAction: "call-agent",
      }),
    ]);
  });

  it(
    "preserves a successful mutation and returns a delivery-only checkpoint when receipt proof is missing",
    { timeout: 15_000 },
    async () => {
      runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
        send({
          type: "tool_done",
          tool: "submit-content-database-form",
          result: JSON.stringify({
            createdDocumentId: "hidden_request",
            createdDocumentTitle: "Hidden request",
            urlPath: "/page/hidden_request",
            verification: { found: true },
          }),
        });
        send({ type: "text", text: "Created, but delivery failed." });
      });
      const sendResponse = vi.fn(async () => undefined);

      const result = await processIntegrationTask(pendingTask(), {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        apiKey: "test-key",
        ownerEmail: "dispatch+qa@integration.local",
        orgId: "org-qa",
        principalType: "service",
      });

      expect(result).toMatchObject({
        status: "delivery-pending",
        payload: {
          kind: "response-delivery",
          incoming: { externalThreadId: "thread-qa" },
          message: { text: expect.stringContaining("delivery failed") },
          internalThreadId: "thread-qa",
          assistantMessageId: expect.any(String),
        },
      });
      expect(stageTaskDeliveryPayloadMock).toHaveBeenCalledWith(
        "task-qa",
        expect.stringContaining('"kind":"response-delivery"'),
      );
      expect(
        stageTaskDeliveryPayloadMock.mock.invocationCallOrder[0],
      ).toBeLessThan(sendResponse.mock.invocationCallOrder[0]);
      expect(updateThreadDataMock).toHaveBeenCalledOnce();
      const persisted = JSON.parse(updateThreadDataMock.mock.calls[0][1]);
      const assistant = persisted.messages.at(-1);
      expect(assistant.metadata.integrationDeliveryAttempted).toBe(true);
      expect(assistant.metadata.integrationDelivery).toBeUndefined();
      expect(assistant.metadata.integrationArtifacts).toEqual([
        expect.objectContaining({
          id: "hidden_request",
          url: "/page/hidden_request",
        }),
      ]);
    },
  );

  it(
    "retries history only when receipt checkpointing fails after provider delivery",
    { timeout: 15_000 },
    async () => {
      runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
        send({ type: "text", text: "Updated /page/request_123" });
      });
      const sendResponse = vi.fn(async () => ({
        status: "delivered" as const,
        messageRefs: ["provider-reply-1"],
      }));
      stageTaskDeliveryPayloadMock
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error("checkpoint database unavailable"));

      const result = await processIntegrationTask(pendingTask(), {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        apiKey: "test-key",
        ownerEmail: "dispatch+qa@integration.local",
        orgId: "org-qa",
        principalType: "service",
      });

      expect(result).toMatchObject({
        status: "delivery-pending",
        payload: {
          kind: "response-delivery",
          userMessageId: expect.any(String),
          assistantMessageId: expect.any(String),
          deliveryReceipt: {
            status: "delivered",
            messageRefs: ["provider-reply-1"],
          },
        },
        errorMessage: "checkpoint database unavailable",
      });
      expect(sendResponse).toHaveBeenCalledOnce();
      expect(updateThreadDataMock).not.toHaveBeenCalled();
    },
  );

  it(
    "retains stable history identity when a confirmed delivery history write fails",
    { timeout: 15_000 },
    async () => {
      runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
        send({ type: "text", text: "Updated /page/request_123" });
      });
      const sendResponse = vi.fn(async () => ({
        status: "delivered" as const,
        messageRefs: ["provider-reply-history"],
      }));
      updateThreadDataMock.mockRejectedValueOnce(
        new Error("history database response lost"),
      );

      const result = await processIntegrationTask(pendingTask(), {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        apiKey: "test-key",
        ownerEmail: "dispatch+qa@integration.local",
        orgId: "org-qa",
        principalType: "service",
      });

      expect(result).toMatchObject({
        status: "delivery-pending",
        payload: {
          deliveryReceipt: {
            status: "delivered",
            messageRefs: ["provider-reply-history"],
          },
          userMessageId: expect.stringContaining("integration-fake:thread-qa"),
          assistantMessageId: expect.stringContaining(
            "integration-fake:thread-qa",
          ),
        },
        errorMessage: "Integration response history checkpoint failed",
      });
      expect(sendResponse).toHaveBeenCalledOnce();
    },
  );

  it("retains a confirmed budget-limit receipt when checkpointing fails", async () => {
    listIntegrationUsageBudgetsMock.mockResolvedValue([
      { id: "budget-org", subjectType: "org", subjectId: "org-qa" },
    ]);
    reserveIntegrationUsageBudgetMock.mockResolvedValueOnce({
      allowed: false,
      status: "exhausted",
    });
    const sendResponse = vi.fn(async () => ({
      status: "delivered" as const,
      messageRefs: ["budget-limit-reply"],
    }));
    stageTaskDeliveryPayloadMock
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("budget receipt checkpoint failed"));

    const result = await processIntegrationTask(pendingTask(), {
      adapter: createAdapter(sendResponse),
      systemPrompt: "system",
      actions: {},
      apiKey: "test-key",
      ownerEmail: "dispatch+qa@integration.local",
      orgId: "org-qa",
      principalType: "service",
    });

    expect(result).toMatchObject({
      status: "delivery-pending",
      payload: {
        deliveryReceipt: {
          status: "delivered",
          messageRefs: ["budget-limit-reply"],
        },
      },
      errorMessage: "budget receipt checkpoint failed",
    });
    expect(sendResponse).toHaveBeenCalledOnce();
    expect(runAgentLoopMock).not.toHaveBeenCalled();
  });

  it("records a confirmed delivery retry as participant-visible context", async () => {
    getThreadMock.mockResolvedValueOnce({
      title: "Slack thread",
      preview: "",
      threadData: JSON.stringify({
        messages: [
          {
            id: "assistant-checkpoint",
            role: "assistant",
            content: [{ type: "text", text: "Updated /page/request_123" }],
            metadata: { integrationDeliveryAttempted: true },
          },
        ],
      }),
    });

    await recordIntegrationResponseDelivery(
      {
        kind: "response-delivery",
        incoming: {
          platform: "slack",
          externalThreadId: "slack-thread",
          text: "Update it",
          platformContext: {},
          timestamp: 1001,
        },
        message: {
          text: "Updated /page/request_123",
          platformContext: {},
        },
        internalThreadId: "thread-qa",
        assistantMessageId: "assistant-checkpoint",
        deliveredAt: "2026-07-17T15:00:00.000Z",
      },
      { status: "delivered", messageRefs: ["slack-reply-1"] },
    );

    const persisted = JSON.parse(updateThreadDataMock.mock.calls.at(-1)?.[1]);
    expect(persisted.messages[0].metadata.integrationDelivery).toEqual({
      platform: "slack",
      status: "delivered",
      text: "Updated /page/request_123",
      deliveredAt: "2026-07-17T15:00:00.000Z",
      messageRefs: ["slack-reply-1"],
    });
  });

  it("records the user turn of a delivered retry from its saved history text", async () => {
    const { recordIntegrationResponseDelivery } =
      await import("./webhook-handler.js");
    const payload = {
      kind: "response-delivery" as const,
      incoming: {
        platform: "slack",
        externalThreadId: "slack-thread",
        text: "can you summarize the report?",
        files: [{ id: "F-history", name: "q3-report.pdf" }],
        platformContext: {},
        timestamp: 1001,
      },
      message: { text: "Here is the summary", platformContext: {} },
      internalThreadId: "thread-qa",
      deliveredAt: "2026-07-17T15:00:00.000Z",
    };
    const userTurn = () =>
      JSON.parse(updateThreadDataMock.mock.calls.at(-1)?.[1]).messages.find(
        (message: { role: string }) => message.role === "user",
      ).content[0].text;

    getThreadMock.mockResolvedValueOnce({
      title: "Slack thread",
      preview: "",
      threadData: JSON.stringify({ messages: [] }),
    });
    await recordIntegrationResponseDelivery(
      {
        ...payload,
        userHistoryText: "can you summarize the report?\n[file] own.png",
      },
      { status: "delivered", messageRefs: ["slack-reply-1"] },
    );
    expect(userTurn()).toBe("can you summarize the report?\n[file] own.png");

    getThreadMock.mockResolvedValueOnce({
      title: "Slack thread",
      preview: "",
      threadData: JSON.stringify({ messages: [] }),
    });
    await recordIntegrationResponseDelivery(payload, {
      status: "delivered",
      messageRefs: ["slack-reply-1"],
    });
    expect(userTurn()).toBe("can you summarize the report?");
  });

  it("reconstructs delivered conversation context after a pre-send crash", async () => {
    getThreadMock.mockResolvedValueOnce({
      title: "Slack thread",
      preview: "",
      threadData: "{}",
    });

    await recordIntegrationResponseDelivery(
      {
        kind: "response-delivery",
        incoming: {
          platform: "slack",
          externalThreadId: "slack-thread",
          text: "Update the same Design Ask",
          platformContext: {},
          timestamp: 1001,
        },
        message: {
          text: "Updated /page/request_123",
          platformContext: {},
        },
        internalThreadId: "thread-qa",
        artifacts: [
          {
            resourceType: "document",
            id: "request_123",
            sourceAction: "set-document-property",
            url: "/page/request_123",
          },
        ],
      },
      { status: "delivered", messageRefs: ["slack-reply-2"] },
    );

    const persisted = JSON.parse(updateThreadDataMock.mock.calls.at(-1)?.[1]);
    expect(persisted.messages.map((message: any) => message.role)).toEqual([
      "user",
      "assistant",
    ]);
    expect(persisted.messages[1].metadata.integrationArtifacts[0].id).toBe(
      "request_123",
    );
    expect(persisted.messages[1].metadata.integrationDelivery.status).toBe(
      "delivered",
    );
  });

  it("reuses deterministic reconstructed history IDs across delivery retries", async () => {
    const payload = {
      kind: "response-delivery" as const,
      incoming: {
        platform: "slack",
        externalThreadId: "slack-thread",
        text: "Update the same Design Ask",
        platformContext: { messageTs: "1001.0001" },
        timestamp: 1001,
      },
      message: {
        text: "Updated /page/request_123",
        platformContext: {},
      },
      internalThreadId: "thread-qa",
    };
    const receipt = {
      status: "delivered" as const,
      messageRefs: ["slack-reply-stable"],
    };
    getThreadMock.mockResolvedValueOnce({
      title: "Slack thread",
      preview: "",
      threadData: "{}",
    });

    await recordIntegrationResponseDelivery(payload, receipt);
    const firstPersisted = JSON.parse(
      updateThreadDataMock.mock.calls.at(-1)?.[1],
    );
    getThreadMock.mockResolvedValueOnce({
      title: "Slack thread",
      preview: "",
      threadData: JSON.stringify(firstPersisted),
    });

    await recordIntegrationResponseDelivery(payload, receipt);
    const secondPersisted = JSON.parse(
      updateThreadDataMock.mock.calls.at(-1)?.[1],
    );

    expect(secondPersisted.messages).toHaveLength(2);
    expect(secondPersisted.messages.map((message: any) => message.id)).toEqual(
      firstPersisted.messages.map((message: any) => message.id),
    );
  });

  it("reconstructs the exact staged history IDs when the original write did not commit", async () => {
    getThreadMock.mockResolvedValueOnce({
      title: "Slack thread",
      preview: "",
      threadData: "{}",
    });

    await recordIntegrationResponseDelivery(
      {
        kind: "response-delivery",
        incoming: {
          platform: "slack",
          externalThreadId: "slack-thread",
          text: "Update the same Design Ask",
          platformContext: { messageTs: "1001.0001" },
          timestamp: 1001,
        },
        message: {
          text: "Updated /page/request_123",
          platformContext: {},
        },
        internalThreadId: "thread-qa",
        userMessageId: "staged-user-id",
        assistantMessageId: "staged-assistant-id",
      },
      {
        status: "delivered",
        messageRefs: ["slack-reply-staged"],
      },
    );

    const persisted = JSON.parse(updateThreadDataMock.mock.calls.at(-1)?.[1]);
    expect(persisted.messages.map((message: any) => message.id)).toEqual([
      "staged-user-id",
      "staged-assistant-id",
    ]);
  });

  it(
    "uses the explicit engine provider when resolving owner API keys",
    { timeout: 15000 },
    async () => {
      const sendResponse = vi.fn(async () => ({
        status: "delivered" as const,
      }));
      resolveOwnerEngineApiKeyMock.mockResolvedValue({
        apiKey: "openai-user-key",
        apiKeyEnvVar: "OPENAI_API_KEY",
      });
      const task: PendingTask = {
        id: "task-openai",
        platform: "fake",
        externalEventKey: "fake:thread-2:1002",
        externalThreadId: "thread-2",
        payload: JSON.stringify({
          incoming: {
            platform: "fake",
            externalThreadId: "thread-2",
            text: "hello from slack",
            senderName: "QA User",
            platformContext: { channel: "C123" },
            timestamp: 1002,
          },
        }),
        ownerEmail: "dispatch+qa@integration.local",
        orgId: "org-qa",
        status: "processing",
        attempts: 1,
        errorMessage: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        completedAt: null,
      };

      await processIntegrationTask(task, {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        model: "gpt-5.2",
        apiKey: "deploy-anthropic-key",
        engine: "ai-sdk:openai",
        ownerEmail: task.ownerEmail,
      });

      expect(resolveOwnerEngineApiKeyMock).toHaveBeenCalledWith({
        engineOption: "ai-sdk:openai",
        ownerEmail: task.ownerEmail,
        anthropicFallback: "deploy-anthropic-key",
      });
      expect(resolveEngineMock).toHaveBeenCalledWith({
        engineOption: "ai-sdk:openai",
        apiKey: "openai-user-key",
        apiKeyEnvVar: "OPENAI_API_KEY",
        model: "gpt-5.2",
      });
    },
  );

  it(
    "preserves confirmed personal scope through the integration engine resolver",
    { timeout: 15_000 },
    async () => {
      const sendResponse = vi.fn(async () => ({
        status: "delivered" as const,
      }));
      resolveOrgScopeForEmailMock.mockResolvedValue({
        status: "organization",
        orgId: "org-after-enqueue",
      });
      getConfiguredEngineNameForRequestMock.mockImplementationOnce(async () => {
        const { getRequestContext } =
          await import("../server/request-context.js");
        expect(getRequestContext()).toMatchObject({
          userEmail: "personal+qa@example.com",
          orgScope: "personal",
        });
        return "anthropic";
      });

      const task = pendingTask({
        ownerEmail: "personal+qa@example.com",
        orgId: null,
        payload: JSON.stringify({
          incoming: {
            platform: "fake",
            externalThreadId: "thread-personal",
            text: "hello",
            platformContext: {},
            timestamp: 1001,
          },
          principalType: "user",
        }),
      });

      await processIntegrationTask(task, {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        apiKey: "",
        ownerEmail: task.ownerEmail,
      });

      expect(resolveOwnerEngineApiKeyMock).toHaveBeenCalledWith({
        engineOption: "anthropic",
        ownerEmail: task.ownerEmail,
        anthropicFallback: "",
      });
      expect(resolveOrgScopeForEmailMock).not.toHaveBeenCalled();
      const stagedPayload = JSON.parse(
        stageTaskDeliveryPayloadMock.mock.calls.at(-1)![1],
      );
      expect(stagedPayload).toMatchObject({ orgScope: "personal" });
    },
  );

  it(
    "prefers the org's configured engine over the integration plugin default",
    { timeout: 15000 },
    async () => {
      const { getRequestOrgId, getRequestUserEmail } =
        await import("../server/request-context.js");
      const sendResponse = vi.fn(async () => ({
        status: "delivered" as const,
      }));
      getConfiguredEngineNameForRequestMock.mockImplementationOnce(async () => {
        expect(getRequestUserEmail()).toBe("dispatch+qa@integration.local");
        expect(getRequestOrgId()).toBe("org-qa");
        return "anthropic";
      });
      resolveOwnerEngineApiKeyMock.mockResolvedValue({
        apiKey: "anthropic-org-key",
        apiKeyEnvVar: "ANTHROPIC_API_KEY",
      });
      getStoredModelForEngineMock.mockResolvedValueOnce("claude-sonnet-4-6");
      resolveEngineMock.mockResolvedValueOnce({
        name: "anthropic",
        defaultModel: "claude-sonnet-4-6",
        stream: vi.fn(),
      });

      const task = pendingTask({
        id: "task-org-engine",
        ownerEmail: "dispatch+qa@integration.local",
        orgId: "org-qa",
      });

      await processIntegrationTask(task, {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        model: "builder-default-model",
        apiKey: "",
        engine: "builder",
        appId: "dispatch",
        ownerEmail: task.ownerEmail,
      });

      expect(getConfiguredEngineNameForRequestMock).toHaveBeenCalledWith({
        appId: "dispatch",
      });
      expect(resolveOwnerEngineApiKeyMock).toHaveBeenCalledWith({
        engineOption: "anthropic",
        ownerEmail: task.ownerEmail,
        anthropicFallback: "",
      });
      expect(resolveEngineMock).toHaveBeenCalledWith({
        engineOption: "anthropic",
        apiKey: "anthropic-org-key",
        apiKeyEnvVar: "ANTHROPIC_API_KEY",
        model: "builder-default-model",
        appId: "dispatch",
      });
      expect(runAgentLoopMock).toHaveBeenCalledWith(
        expect.objectContaining({
          engine: expect.objectContaining({ name: "anthropic" }),
          model: "claude-sonnet-4-6",
        }),
      );
    },
  );

  it("sanitizes missing LLM credential text before sending platform replies", async () => {
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({ type: "text", text: "ANTHROPIC_API_KEY is not set" });
    });
    const task: PendingTask = {
      id: "task-missing-llm",
      platform: "fake",
      externalEventKey: "fake:thread-missing-llm:1007",
      externalThreadId: "thread-missing-llm",
      payload: JSON.stringify({
        incoming: {
          platform: "fake",
          externalThreadId: "thread-missing-llm",
          text: "hello from slack",
          senderName: "QA User",
          platformContext: { channel: "C123" },
          timestamp: 1007,
        },
      }),
      ownerEmail: "dispatch+qa@integration.local",
      orgId: "org-qa",
      status: "processing",
      attempts: 1,
      errorMessage: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      completedAt: null,
    };

    await processIntegrationTask(task, {
      adapter: createAdapter(sendResponse),
      systemPrompt: "system",
      actions: {},
      model: "claude-sonnet-4-6",
      apiKey: "",
      ownerEmail: task.ownerEmail,
    });

    const sentText = vi.mocked(sendResponse).mock.calls[0]?.[0].text ?? "";
    expect(sentText).toContain("Settings > Agent > AI providers");
    expect(sentText).not.toContain("ANTHROPIC_API_KEY");
  });

  it("prefers stored model settings over the integration plugin default", async () => {
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    getStoredModelForEngineMock.mockResolvedValue("stored-builder-model");
    const task: PendingTask = {
      id: "task-model",
      platform: "fake",
      externalEventKey: "fake:thread-3:1003",
      externalThreadId: "thread-3",
      payload: JSON.stringify({
        incoming: {
          platform: "fake",
          externalThreadId: "thread-3",
          text: "hello from slack",
          senderName: "QA User",
          platformContext: { channel: "C123" },
          timestamp: 1003,
        },
      }),
      ownerEmail: "dispatch+qa@integration.local",
      orgId: "org-qa",
      status: "processing",
      attempts: 1,
      errorMessage: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      completedAt: null,
    };

    await processIntegrationTask(task, {
      adapter: createAdapter(sendResponse),
      systemPrompt: "system",
      actions: {},
      model: "claude-sonnet-4-6",
      apiKey: "",
      ownerEmail: task.ownerEmail,
    });

    expect(runAgentLoopMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "stored-builder-model",
      }),
    );
  });

  it("exposes integration task context while running tools", async () => {
    const { getIntegrationRequestContext } =
      await import("../server/request-context.js");
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    let captured: ReturnType<typeof getIntegrationRequestContext>;
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      captured = getIntegrationRequestContext();
      send({ type: "text", text: "ok" });
    });
    const task: PendingTask = {
      id: "task-context",
      platform: "fake",
      externalEventKey: "fake:thread-4:1004",
      externalThreadId: "thread-4",
      payload: JSON.stringify({
        placeholderRef: "placeholder-qa",
        principalType: "service",
        incoming: {
          platform: "fake",
          externalThreadId: "thread-4",
          text: "hello from slack",
          senderName: "QA User",
          platformContext: { channel: "C123" },
          timestamp: 1004,
        },
      }),
      ownerEmail: "dispatch+qa@integration.local",
      orgId: "org-qa",
      status: "processing",
      attempts: 2,
      errorMessage: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      completedAt: null,
    };

    await processIntegrationTask(task, {
      adapter: createAdapter(sendResponse),
      systemPrompt: "system",
      actions: {},
      model: "claude-sonnet-4-6",
      apiKey: "",
      ownerEmail: task.ownerEmail,
    });

    expect(captured).toEqual(
      expect.objectContaining({
        taskId: "task-context",
        attempts: 2,
        placeholderRef: "placeholder-qa",
        principalType: "service",
        incoming: expect.objectContaining({
          platform: "fake",
          externalThreadId: "thread-4",
        }),
      }),
    );
  });

  it("aliases legacy external thread mappings to the canonical id", async () => {
    const task = pendingTask({
      id: "task-legacy-thread",
      platform: "telegram",
      externalThreadId: "chat:555:thread:99",
      payload: JSON.stringify({
        incoming: {
          platform: "telegram",
          externalThreadId: "chat:555:thread:99",
          text: "continue this conversation",
          senderId: "777",
          threadRef: "99",
          platformContext: { chatId: 555, messageThreadId: 99 },
          timestamp: 1008,
        },
      }),
    });
    getThreadMappingMock.mockResolvedValueOnce(null).mockResolvedValueOnce({
      platform: "telegram",
      externalThreadId: "555",
      internalThreadId: "thread-existing",
      platformContext: { chatId: 555 },
      createdAt: 1,
      updatedAt: 2,
    });
    const adapter = {
      ...createAdapter(),
      platform: "telegram",
      getLegacyExternalThreadIds: () => ["555"],
    };

    await processIntegrationTask(task, {
      adapter,
      systemPrompt: "system",
      actions: {},
      model: "claude-sonnet-4-6",
      apiKey: "",
      ownerEmail: task.ownerEmail,
    });

    expect(getThreadMappingMock).toHaveBeenNthCalledWith(
      1,
      "telegram",
      "chat:555:thread:99",
    );
    expect(getThreadMappingMock).toHaveBeenNthCalledWith(2, "telegram", "555");
    expect(saveThreadMappingMock).toHaveBeenCalledWith(
      "telegram",
      "chat:555:thread:99",
      "thread-existing",
      expect.objectContaining({ chatId: 555, messageThreadId: 99 }),
    );
    expect(createThreadMock).not.toHaveBeenCalled();
  });

  it("reruns the agent loop when a previously queued continuation task is retried", async () => {
    const { A2A_CONTINUATION_QUEUED_MARKER } =
      await import("./a2a-continuation-marker.js");
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    const task = pendingTask({ id: "task-retry-existing-continuation" });
    runAgentLoopMock
      .mockImplementationOnce(async ({ send }) => {
        send({
          type: "tool_start",
          tool: "call-agent",
          input: { agent: "starter", message: "finish the setup" },
        });
        send({
          type: "tool_done",
          tool: "call-agent",
          result: `${A2A_CONTINUATION_QUEUED_MARKER}\nThe Starter agent is still working.`,
        });
      })
      .mockImplementationOnce(async ({ send }) => {
        send({
          type: "text",
          text: "Recovered final answer after the retry.",
        });
      });

    await processIntegrationTask(task, {
      adapter: createAdapter(sendResponse),
      systemPrompt: "system",
      actions: {},
      model: "claude-sonnet-4-6",
      apiKey: "",
      ownerEmail: "dispatch+qa@integration.local",
    });
    await processIntegrationTask(task, {
      adapter: createAdapter(sendResponse),
      systemPrompt: "system",
      actions: {},
      model: "claude-sonnet-4-6",
      apiKey: "",
      ownerEmail: "dispatch+qa@integration.local",
    });

    expect(runAgentLoopMock).toHaveBeenCalledTimes(2);
    expect(sendResponse).toHaveBeenCalledTimes(1);
    expect(sendResponse.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        text: "Recovered final answer after the retry.",
      }),
    );
  });

  it("suppresses stale A2A continuation deferral replies", async () => {
    const { A2A_CONTINUATION_QUEUED_MARKER } =
      await import("./a2a-continuation-marker.js");
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "tool_start",
        tool: "call-agent",
        input: { agent: "analytics", message: "count pageviews" },
      });
      send({
        type: "tool_done",
        tool: "call-agent",
        result: `${A2A_CONTINUATION_QUEUED_MARKER}\nThe Analytics agent is still working.`,
      });
      send({
        type: "text",
        text: "Here is the relay from the Analytics agent. It is still processing and will post the result back to this thread when complete.",
      });
    });

    const result = await processIntegrationTask(
      pendingTask({ id: "task-continuation" }),
      {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      },
      { enabled: true },
    );

    expect(result).toEqual({ status: "campaign-pending" });
    expect(sendResponse).not.toHaveBeenCalled();
    expect(updateThreadDataMock).toHaveBeenCalled();
    expect(waitForA2AIntegrationCampaignMock).toHaveBeenCalledWith(
      "campaign-qa",
      expect.objectContaining({ nextRunAt: expect.any(Number) }),
    );
    expect(completeIntegrationCampaignTaskMock).not.toHaveBeenCalled();
  });

  it("checkpoints a durable no-progress boundary without posting a cutoff reply", async () => {
    claimIntegrationCampaignMock.mockResolvedValueOnce({
      kind: "claimed",
      campaign: {
        id: "campaign-qa",
        integrationTaskId: "task-campaign",
        threadId: "thread-qa",
        turnId: "integration-turn-task-campaign",
        status: "processing",
        chunkCount: 1,
        progressRef: null,
      },
    });
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    const onEvent = vi.fn(async () => undefined);
    const complete = vi.fn(async () => undefined);
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({ type: "text", text: "Partial research" });
      send({ type: "auto_continue", reason: "no_progress" });
    });

    const result = await processIntegrationTask(
      pendingTask({ id: "task-campaign" }),
      {
        adapter: {
          ...createAdapter(sendResponse),
          startRunProgress: async () => ({
            ref: { kind: "slack-stream", streamTs: "1719000000.000099" },
            onEvent,
            complete,
          }),
        },
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      },
      { enabled: true },
    );

    expect(result).toEqual({ status: "campaign-pending" });
    expect(sendResponse).not.toHaveBeenCalled();
    expect(complete).not.toHaveBeenCalled();
    expect(scheduleNextIntegrationCampaignMock).toHaveBeenCalledWith(
      "campaign-qa",
      expect.objectContaining({
        checkpoint: expect.stringContaining('"reason":"no_progress"'),
        progressRef: JSON.stringify({
          kind: "slack-stream",
          streamTs: "1719000000.000099",
        }),
      }),
    );
    expect(dispatchPendingIntegrationTaskMock).toHaveBeenCalledWith(
      expect.objectContaining({ campaignContinuation: true }),
    );
    expect(completeIntegrationCampaignTaskMock).not.toHaveBeenCalled();
    expect(startRunMock).toHaveBeenLastCalledWith(
      expect.any(String),
      "thread-qa",
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({
        noProgressTimeoutMs: 45_000,
        turnId: "integration-turn-task-campaign",
      }),
    );
    const checkpoint = JSON.parse(
      updateThreadDataMock.mock.calls.at(-1)?.[1] as string,
    );
    expect(checkpoint.messages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: expect.stringContaining("integration-fake:thread-qa:"),
          role: "assistant",
          metadata: expect.not.objectContaining({
            integrationDeliveryAttempted: true,
          }),
        }),
      ]),
    );
  });

  it("keeps campaign ownership when the successor checkpoint fails", async () => {
    scheduleNextIntegrationCampaignMock.mockRejectedValueOnce(
      new Error("checkpoint unavailable"),
    );
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({ type: "auto_continue", reason: "run_timeout" });
    });
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));

    const result = await processIntegrationTask(
      pendingTask({ id: "task-schedule-failure" }),
      {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      },
      { enabled: true },
    );

    expect(result).toEqual({ status: "campaign-active" });
    expect(sendResponse).not.toHaveBeenCalled();
    expect(completeIntegrationCampaignTaskMock).not.toHaveBeenCalled();
  });

  it("keeps campaign ownership when the downstream A2A wait transition fails", async () => {
    const { A2A_CONTINUATION_QUEUED_MARKER } =
      await import("./a2a-continuation-marker.js");
    waitForA2AIntegrationCampaignMock.mockRejectedValueOnce(
      new Error("wait checkpoint unavailable"),
    );
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "tool_done",
        tool: "call-agent",
        result: `${A2A_CONTINUATION_QUEUED_MARKER}\nStill working`,
      });
    });
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));

    const result = await processIntegrationTask(
      pendingTask({ id: "task-a2a-wait-failure" }),
      {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      },
      { enabled: true },
    );

    expect(result).toEqual({ status: "campaign-active" });
    expect(sendResponse).not.toHaveBeenCalled();
    expect(completeIntegrationCampaignTaskMock).not.toHaveBeenCalled();
  });

  it("resumes the same campaign turn and closes one native progress surface", async () => {
    getThreadMock.mockResolvedValueOnce({
      threadData: JSON.stringify({
        messages: [
          {
            id: "integration-fake:thread-qa:1001-user",
            role: "user",
            content: [{ type: "text", text: "hello from slack" }],
          },
        ],
      }),
    });
    claimIntegrationCampaignMock.mockResolvedValueOnce({
      kind: "claimed",
      campaign: {
        id: "campaign-qa",
        integrationTaskId: "task-campaign",
        threadId: "thread-qa",
        turnId: "integration-turn-task-campaign",
        status: "processing",
        chunkCount: 2,
        progressRef: JSON.stringify({
          kind: "slack-stream",
          streamTs: "1719000000.000099",
        }),
        checkpoint: JSON.stringify({ reason: "no_progress" }),
      },
    });
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    const onEvent = vi.fn(async () => undefined);
    const complete = vi.fn(async () => ({ status: "delivered" as const }));
    const resumeRunProgress = vi.fn(async () => ({ onEvent, complete }));
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({ type: "text", text: "Final answer after continuation" });
    });

    const result = await processIntegrationTask(
      pendingTask({ id: "task-campaign" }),
      {
        adapter: {
          ...createAdapter(sendResponse),
          resumeRunProgress,
        },
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      },
      { enabled: true, continuationInvocation: true },
    );

    expect(result).toEqual({ status: "completed" });
    expect(appendDurableContinuationContextMock).toHaveBeenCalledWith(
      expect.any(Array),
      "no_progress",
      "thread-qa",
    );
    expect(resumeRunProgress).toHaveBeenCalledWith(expect.any(Object), {
      kind: "slack-stream",
      streamTs: "1719000000.000099",
    });
    expect(complete).toHaveBeenCalledOnce();
    expect(sendResponse).not.toHaveBeenCalled();
    expect(scheduleNextIntegrationCampaignMock).not.toHaveBeenCalled();
    expect(completeIntegrationCampaignTaskMock).toHaveBeenCalledWith(
      "campaign-qa",
      expect.any(Object),
    );
    expect(startRunMock).toHaveBeenLastCalledWith(
      expect.any(String),
      "thread-qa",
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({ turnId: "integration-turn-task-campaign" }),
    );
  });

  it("sends the request again when a reclaimed chunk finds no saved history for it", async () => {
    getThreadMock.mockResolvedValueOnce({ threadData: "{}" });
    claimIntegrationCampaignMock.mockResolvedValueOnce({
      kind: "claimed",
      campaign: {
        id: "campaign-reclaimed",
        integrationTaskId: "task-reclaimed",
        threadId: "thread-qa",
        turnId: "integration-turn-task-reclaimed",
        status: "processing",
        chunkCount: 2,
        progressRef: null,
        checkpoint: null,
      },
    });
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    let modelMessages: Array<{ role: string; content: unknown }> = [];
    runAgentLoopMock.mockImplementationOnce(async ({ messages, send }) => {
      modelMessages = structuredClone(messages);
      send({ type: "text", text: "Answer to the request" });
    });

    const result = await processIntegrationTask(
      pendingTask({ id: "task-reclaimed" }),
      {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      },
      { enabled: true, continuationInvocation: true },
    );

    expect(result).toEqual({ status: "completed" });
    expect(appendDurableContinuationContextMock).not.toHaveBeenCalled();
    expect(modelMessages.at(-1)?.role).toBe("user");
    expect(JSON.stringify(modelMessages.at(-1)?.content)).toContain(
      "hello from slack",
    );
    expect(appendUnsavedAttemptContextMock).toHaveBeenCalledWith(
      expect.any(Array),
      "run_timeout",
      "thread-qa",
      "integration-turn-task-reclaimed",
    );
  });

  describe("when an earlier attempt ended without reporting back", () => {
    const retryNotice = "My last try didn’t finish, so I’m trying again.";
    const campaign = {
      id: "campaign-lost",
      integrationTaskId: "task-lost",
      threadId: "thread-qa",
      turnId: "integration-turn-task-lost",
      status: "processing",
      chunkCount: 2,
      progressRef: null,
      checkpoint: null,
    };

    function processLostTask(
      adapter: Partial<PlatformAdapter>,
      overrides: Partial<PendingTask> = {},
    ) {
      return processIntegrationTask(
        pendingTask({ id: "task-lost", ...overrides }),
        {
          adapter: { ...createAdapter(), ...adapter },
          systemPrompt: "system",
          actions: {},
          model: "claude-sonnet-4-6",
          apiKey: "",
          ownerEmail: "dispatch+qa@integration.local",
        },
        { enabled: true, continuationInvocation: true },
      );
    }

    it("says it is trying again, then starts a fresh progress message", async () => {
      getIntegrationCampaignForTaskMock.mockResolvedValueOnce(campaign);
      claimIntegrationCampaignMock.mockResolvedValueOnce({
        kind: "claimed",
        campaign: { ...campaign, errorMessage: "lost-attempt" },
      });
      runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
        send({ type: "text", text: "Answer on the second try" });
      });
      const onEvent = vi.fn(async () => undefined);
      const complete = vi.fn(async () => ({ status: "delivered" as const }));
      const startRunProgress = vi.fn(async () => ({ onEvent, complete }));
      const sendSystemNotice = vi.fn(async () => undefined);

      const result = await processLostTask({
        startRunProgress,
        sendSystemNotice,
      });

      expect(result).toEqual({ status: "completed" });
      expect(sendSystemNotice).toHaveBeenCalledExactlyOnceWith(
        expect.any(Object),
        retryNotice,
      );
      expect(sendSystemNotice).toHaveBeenCalledBefore(getThreadMappingMock);
      expect(startRunProgress).toHaveBeenCalledOnce();
      expect(complete).toHaveBeenCalledOnce();
    });

    it("still answers when the note cannot be posted", async () => {
      getIntegrationCampaignForTaskMock.mockResolvedValueOnce(campaign);
      claimIntegrationCampaignMock.mockResolvedValueOnce({
        kind: "claimed",
        campaign: { ...campaign, errorMessage: "lost-attempt" },
      });

      await expect(
        processLostTask({
          sendSystemNotice: vi.fn(async () => {
            throw new Error("Slack is down");
          }),
        }),
      ).resolves.toEqual({ status: "completed" });
      expect(startRunMock).toHaveBeenCalledOnce();
    });

    it("says it stopped trying after a second one, without running again", async () => {
      getIntegrationCampaignForTaskMock.mockResolvedValueOnce(campaign);
      claimIntegrationCampaignMock.mockResolvedValueOnce({
        kind: "stalled",
        campaign,
      });
      claimIntegrationCampaignDeliveryForTaskMock.mockResolvedValueOnce(
        campaign,
      );
      getA2AContinuationTaskOutcomeMock.mockResolvedValueOnce("missing");
      const sendResponse = vi.fn(async () => ({
        status: "delivered" as const,
      }));

      const result = await processLostTask({ sendResponse });

      expect(result).toEqual({ status: "campaign-failed" });
      expect(sendResponse).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          text: expect.stringContaining("I couldn’t finish this request"),
        }),
        expect.any(Object),
        {
          idempotencyKey: "integration-response:task-lost",
          placeholderRef: undefined,
        },
      );
      expect(failIntegrationCampaignMock).toHaveBeenCalledWith(
        "campaign-lost",
        expect.objectContaining({
          errorMessage: "Integration campaign stalled twice in a row",
        }),
      );
      expect(startRunMock).not.toHaveBeenCalled();
      expect(getThreadMappingMock).not.toHaveBeenCalled();
    });

    it("keeps a stalled approval's own history text in the delivery it stages", async () => {
      getIntegrationCampaignForTaskMock.mockResolvedValueOnce(campaign);
      claimIntegrationCampaignMock.mockResolvedValueOnce({
        kind: "stalled",
        campaign,
      });
      claimIntegrationCampaignDeliveryForTaskMock.mockResolvedValueOnce(
        campaign,
      );
      getA2AContinuationTaskOutcomeMock.mockResolvedValueOnce("missing");
      const approvalText =
        "The requester approved the pending action. Continue the task.";

      await processLostTask(
        {},
        {
          payload: JSON.stringify({
            incoming: {
              platform: "slack",
              externalThreadId: "slack-thread",
              text: approvalText,
              files: [{ id: "F-pinned", name: "pinned-plan.pdf" }],
              approvedToolCalls: ["approval-key"],
              platformContext: { eventId: "control:control-1" },
              timestamp: 1001,
            },
            userHistoryText: approvalText,
          }),
        },
      );

      const staged = JSON.parse(
        stageTaskDeliveryPayloadMock.mock.calls[0]?.[1],
      );
      expect(staged.userHistoryText).toBe(approvalText);
    });

    it.each([
      { a2aOutcome: "active", status: "campaign-pending", finishes: 0 },
      { a2aOutcome: "terminal-delivered", status: "completed", finishes: 1 },
    ])(
      "does not report a failure when another agent's work is $a2aOutcome",
      async ({ a2aOutcome, status, finishes }) => {
        getIntegrationCampaignForTaskMock.mockResolvedValueOnce(campaign);
        claimIntegrationCampaignMock.mockResolvedValueOnce({
          kind: "stalled",
          campaign,
        });
        claimIntegrationCampaignDeliveryForTaskMock.mockResolvedValueOnce(
          campaign,
        );
        getA2AContinuationTaskOutcomeMock.mockResolvedValueOnce(a2aOutcome);
        const sendResponse = vi.fn();

        const result = await processLostTask({ sendResponse });

        expect(result).toEqual({ status });
        expect(waitForA2AIntegrationCampaignMock).toHaveBeenCalledTimes(
          1 - finishes,
        );
        expect(completeIntegrationCampaignTaskMock).toHaveBeenCalledTimes(
          finishes,
        );
        expect(sendResponse).not.toHaveBeenCalled();
        expect(failIntegrationCampaignMock).not.toHaveBeenCalled();
        expect(startRunMock).not.toHaveBeenCalled();
      },
    );

    it("owns the attempt before setup and hands it back when setup fails", async () => {
      getIntegrationCampaignForTaskMock.mockResolvedValueOnce(campaign);
      claimIntegrationCampaignMock.mockResolvedValueOnce({
        kind: "claimed",
        campaign,
      });
      getThreadMappingMock.mockRejectedValueOnce(new Error("setup failed"));

      await expect(processLostTask({})).rejects.toThrow("setup failed");

      expect(claimIntegrationCampaignMock).toHaveBeenCalledBefore(
        getThreadMappingMock,
      );
      const lease = claimIntegrationCampaignMock.mock.calls[0]?.[1];
      expect(releaseIntegrationCampaignMock).toHaveBeenCalledExactlyOnceWith(
        "campaign-lost",
        {
          runId: lease?.runId,
          leaseToken: lease?.leaseToken,
          nextRunAt: expect.any(Number),
        },
      );
      expect(createIntegrationCampaignMock).not.toHaveBeenCalled();
    });

    it.each([
      { attempts: 1, existing: null, notices: 0 },
      { attempts: 2, existing: null, notices: 1 },
      { attempts: 2, existing: campaign, notices: 0 },
    ])(
      "posts $notices notes on try $attempts when the earlier one stopped during setup",
      async ({ attempts, existing, notices }) => {
        getIntegrationCampaignForTaskMock.mockResolvedValueOnce(existing);
        const sendSystemNotice = vi.fn(async () => undefined);

        await processLostTask({ sendSystemNotice }, { attempts });

        expect(sendSystemNotice).toHaveBeenCalledTimes(notices);
      },
    );
  });

  it("uses the short no-progress budget only for durable campaigns", async () => {
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));

    await processIntegrationTask(pendingTask({ id: "task-standard" }), {
      adapter: createAdapter(sendResponse),
      systemPrompt: "system",
      actions: {},
      model: "claude-sonnet-4-6",
      apiKey: "",
      ownerEmail: "dispatch+qa@integration.local",
    });

    await processIntegrationTask(
      pendingTask({ id: "task-durable" }),
      {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      },
      { enabled: true },
    );

    expect(startRunMock).toHaveBeenCalledTimes(2);
    expect(startRunMock.mock.calls[0]?.[4]).not.toHaveProperty(
      "noProgressTimeoutMs",
    );
    expect(startRunMock.mock.calls[1]?.[4]).toEqual(
      expect.objectContaining({
        noProgressTimeoutMs: 45_000,
        turnId: "integration-turn-task-qa",
      }),
    );
  });

  it("does not finish a waiting campaign merely because no active A2A continuation remains", async () => {
    createIntegrationCampaignMock.mockResolvedValueOnce({
      id: "campaign-qa",
      status: "waiting",
      progressRef: null,
      checkpoint: JSON.stringify({ waitingForA2A: true }),
    });
    claimIntegrationCampaignMock.mockResolvedValueOnce({
      kind: "claimed",
      campaign: {
        id: "campaign-qa",
        turnId: "integration-turn-task-a2a",
        status: "processing",
        chunkCount: 1,
        progressRef: null,
        checkpoint: JSON.stringify({ waitingForA2A: true }),
      },
    });
    getA2AContinuationTaskOutcomeMock.mockResolvedValueOnce(
      "terminal-without-delivery",
    );

    const result = await processIntegrationTask(
      pendingTask({ id: "task-a2a" }),
      {
        adapter: createAdapter(),
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      },
      { enabled: true, continuationInvocation: true },
    );

    expect(result).toEqual({ status: "campaign-pending" });
    expect(getA2AContinuationTaskOutcomeMock).toHaveBeenCalledWith("task-a2a");
    expect(completeIntegrationCampaignTaskMock).not.toHaveBeenCalled();
    expect(startRunMock).not.toHaveBeenCalled();
  });

  it("terminalizes an exhausted stale campaign without rerunning its tools", async () => {
    createIntegrationCampaignMock.mockResolvedValueOnce({
      id: "campaign-exhausted",
      status: "processing",
      progressRef: null,
    });
    const currentProgressRef = {
      kind: "slack-stream",
      streamTs: "1719000000.000999",
    };
    claimIntegrationCampaignMock.mockResolvedValueOnce({
      kind: "chunk-limit",
      campaign: {
        id: "campaign-exhausted",
        chunkCount: 4,
        progressRef: JSON.stringify(currentProgressRef),
      },
    });
    claimIntegrationCampaignDeliveryForTaskMock.mockResolvedValueOnce({
      id: "campaign-exhausted",
      chunkCount: 4,
      progressRef: JSON.stringify(currentProgressRef),
    });
    const complete = vi.fn(async () => ({ status: "delivered" as const }));
    const resumeRunProgress = vi.fn(async () => ({
      onEvent: vi.fn(),
      complete,
    }));

    const result = await processIntegrationTask(
      pendingTask({ id: "task-exhausted" }),
      {
        adapter: { ...createAdapter(), resumeRunProgress },
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      },
      { enabled: true, continuationInvocation: true },
    );

    expect(result).toEqual({ status: "campaign-failed" });
    expect(failIntegrationCampaignMock).toHaveBeenCalledWith(
      "campaign-exhausted",
      expect.objectContaining({
        runId: expect.stringContaining("integration-delivery-"),
        leaseToken: expect.any(String),
      }),
    );
    expect(resumeRunProgress).toHaveBeenCalledWith(
      expect.any(Object),
      currentProgressRef,
    );
    expect(complete).toHaveBeenCalledOnce();
    expect(
      stageTaskDeliveryPayloadMock.mock.invocationCallOrder[0],
    ).toBeLessThan(failIntegrationCampaignMock.mock.invocationCallOrder[0]!);
    expect(startRunMock).not.toHaveBeenCalled();
  });

  it("preserves an exhausted campaign failure across a worker crash", async () => {
    createIntegrationCampaignMock.mockResolvedValueOnce({
      id: "campaign-exhausted",
      status: "failed",
    });

    const result = await processIntegrationTask(
      pendingTask({ id: "task-exhausted-recovery" }),
      {
        adapter: createAdapter(),
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      },
      { enabled: true, continuationInvocation: true },
    );

    expect(result).toEqual({ status: "campaign-failed" });
    expect(startRunMock).not.toHaveBeenCalled();
  });

  it("keeps a resumable native progress stream open for a queued A2A continuation", async () => {
    const { A2A_CONTINUATION_QUEUED_MARKER } =
      await import("./a2a-continuation-marker.js");
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    const onEvent = vi.fn(async () => undefined);
    const complete = vi.fn(async () => undefined);
    const adapter = {
      ...createAdapter(sendResponse),
      startRunProgress: async () => ({
        ref: { kind: "slack-stream", streamTs: "1719000000.000001" },
        onEvent,
        complete,
      }),
    };
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({ type: "agent_call", agent: "Design", status: "start" });
      send({
        type: "tool_done",
        tool: "call-agent",
        result: `${A2A_CONTINUATION_QUEUED_MARKER}\nThe Design agent is still working.`,
      });
    });

    await processIntegrationTask(
      pendingTask({ id: "task-stream-continuation" }),
      {
        adapter,
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      },
    );

    expect(complete).not.toHaveBeenCalled();
    expect(onEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent_call_progress",
        agent: "Design",
        state: "working",
      }),
    );
    expect(sendResponse).not.toHaveBeenCalled();
  });

  it("suppresses an unverified artifact rejection while a queued continuation owns the final reply", async () => {
    const { A2A_CONTINUATION_QUEUED_MARKER } =
      await import("./a2a-continuation-marker.js");
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    const onEvent = vi.fn(async () => undefined);
    const complete = vi.fn(async () => undefined);
    const adapter = {
      ...createAdapter(sendResponse),
      startRunProgress: async () => ({
        ref: { kind: "slack-stream", streamTs: "1719000000.000004" },
        onEvent,
        complete,
      }),
    };
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({ type: "agent_call", agent: "Content", status: "start" });
      send({
        type: "tool_done",
        tool: "call-agent",
        result: `${A2A_CONTINUATION_QUEUED_MARKER}\nThe Content agent is still working.`,
      });
      send({
        type: "text",
        text: "Created it: https://content.agent-native.com/page/provisional",
      });
    });

    await processIntegrationTask(
      pendingTask({ id: "task-continuation-unverified-artifact" }),
      {
        adapter,
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      },
    );

    expect(sendResponse).not.toHaveBeenCalled();
    expect(complete).not.toHaveBeenCalled();
    expect(onEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "agent_call_progress",
        agent: "Content",
        state: "working",
      }),
    );
  });

  it("preserves a verified parent mutation while a queued continuation owns an unverified artifact", async () => {
    const { A2A_CONTINUATION_QUEUED_MARKER } =
      await import("./a2a-continuation-marker.js");
    const previousAppUrl = process.env.APP_URL;
    process.env.APP_URL = "https://content.agent.test";
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    const complete = vi.fn(async () => undefined);
    const adapter = {
      ...createAdapter(sendResponse),
      startRunProgress: async () => ({
        ref: { kind: "slack-stream", streamTs: "1719000000.000005" },
        onEvent: vi.fn(async () => undefined),
        complete,
      }),
    };
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "tool_done",
        tool: "set-document-property",
        completedSideEffect: true,
        result: JSON.stringify({
          documentId: "request_456",
          properties: [{ propertyId: "priority", value: "P1 High" }],
        }),
      });
      send({
        type: "tool_done",
        tool: "call-agent",
        result: `${A2A_CONTINUATION_QUEUED_MARKER}\nThe Content agent is still working.`,
      });
      send({
        type: "text",
        text: "The priority was updated. Created the delegated document: https://content.agent-native.com/page/provisional",
      });
    });

    try {
      await processIntegrationTask(
        pendingTask({ id: "task-continuation-parent-mutation" }),
        {
          adapter,
          systemPrompt: "system",
          actions: {},
          model: "claude-sonnet-4-6",
          apiKey: "",
          ownerEmail: "dispatch+qa@integration.local",
        },
      );
    } finally {
      if (previousAppUrl === undefined) delete process.env.APP_URL;
      else process.env.APP_URL = previousAppUrl;
    }

    expect(complete).not.toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledOnce();
    const deliveredText = sendResponse.mock.calls[0][0].text;
    expect(deliveredText).toContain("A verified change was saved");
    expect(deliveredText).toContain(
      "https://content.agent.test/page/request_456",
    );
    expect(deliveredText).toContain("ID: request_456");
    expect(deliveredText).not.toContain("provisional");
  });

  it("does not falsely fail a queued resumable stream when parent bookkeeping throws", async () => {
    const { A2A_CONTINUATION_QUEUED_MARKER } =
      await import("./a2a-continuation-marker.js");
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    const fail = vi.fn(async () => undefined);
    const adapter = {
      ...createAdapter(sendResponse),
      startRunProgress: async () => ({
        ref: { kind: "slack-stream", streamTs: "1719000000.000001" },
        onEvent: vi.fn(async () => undefined),
        complete: vi.fn(async () => undefined),
        fail,
      }),
    };
    updateThreadDataMock.mockRejectedValueOnce(
      new Error("database unavailable"),
    );
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "tool_done",
        tool: "call-agent",
        result: `${A2A_CONTINUATION_QUEUED_MARKER}\nThe Design agent is still working.`,
      });
    });

    await processIntegrationTask(
      pendingTask({ id: "task-stream-continuation-bookkeeping" }),
      {
        adapter,
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      },
    );

    expect(fail).not.toHaveBeenCalled();
    expect(sendResponse).not.toHaveBeenCalled();
  });

  it("projects a successful Slack ask-question call into a reply window", async () => {
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    const slackIncoming = {
      platform: "slack",
      externalThreadId: "A123:T123:C123:111.222",
      text: "Create a launch design task",
      senderId: "U123",
      tenantId: "T123",
      platformContext: {
        apiAppId: "A123",
        teamId: "T123",
        channelId: "C123",
        threadTs: "111.222",
      },
      timestamp: 1,
    };
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "tool_start",
        tool: "ask-question",
        input: {
          header: "Audience",
          question: "Who is the launch page for?",
          options: JSON.stringify([
            {
              label: "Existing customers",
              description: "Focus on adoption and expansion",
              recommended: true,
            },
            {
              label: "New prospects",
              description: "Focus on discovery and conversion",
            },
          ]),
          allowFreeText: "true",
        },
      });
      send({
        type: "tool_done",
        tool: "ask-question",
        result:
          "Asked the user a clarifying question and rendered it in the chat. Stop here and wait for their answer — do not proceed or assume an answer.",
      });
    });
    const task = pendingTask({
      platform: "slack",
      externalThreadId: slackIncoming.externalThreadId,
      payload: JSON.stringify({ incoming: slackIncoming }),
    });

    await processIntegrationTask(task, {
      adapter: createAdapter(sendResponse),
      systemPrompt: "system",
      actions: {},
      model: "claude-sonnet-4-6",
      apiKey: "",
      ownerEmail: task.ownerEmail,
    });

    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        text: expect.stringContaining("Who is the launch page for?"),
      }),
      expect.objectContaining({
        externalThreadId: slackIncoming.externalThreadId,
      }),
      expect.objectContaining({ placeholderRef: undefined }),
    );
    expect(sendResponse.mock.calls[0]?.[0].text).toContain(
      "1. Existing customers — Focus on adoption and expansion",
    );
    expect(setIntegrationAwaitingInputMock).toHaveBeenCalledWith({
      platform: "slack",
      externalThreadId: slackIncoming.externalThreadId,
      requesterId: "U123",
    });
    expect(clearIntegrationAwaitingInputMock).not.toHaveBeenCalled();
  });

  it("lists every question of a multi-question Slack ask", async () => {
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    const slackIncoming = {
      platform: "slack",
      externalThreadId: "A123:T123:C123:111.333",
      text: "Plan the launch",
      senderId: "U123",
      tenantId: "T123",
      platformContext: {
        apiAppId: "A123",
        teamId: "T123",
        channelId: "C123",
        threadTs: "111.333",
      },
      timestamp: 1,
    };
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "tool_start",
        tool: "ask-question",
        input: {
          questions: JSON.stringify([
            {
              header: "Audience",
              question: "Who is the launch page for?",
              options: [
                { label: "Existing customers" },
                { label: "Prospects" },
              ],
            },
            {
              question: "When does it ship?",
              options: JSON.stringify([{ label: "This week" }]),
              allowFreeText: false,
            },
          ]),
        },
      });
      send({
        type: "tool_done",
        tool: "ask-question",
        result:
          "Asked the user a clarifying question and rendered it in the chat. This turn is over — their answer arrives as a new message.",
      });
    });
    const task = pendingTask({
      platform: "slack",
      externalThreadId: slackIncoming.externalThreadId,
      payload: JSON.stringify({ incoming: slackIncoming }),
    });

    await processIntegrationTask(task, {
      adapter: createAdapter(sendResponse),
      systemPrompt: "system",
      actions: {},
      model: "test-model",
      apiKey: "",
      ownerEmail: task.ownerEmail,
    });

    const text = String(sendResponse.mock.calls[0]?.[0].text);
    expect(text).toContain("*Audience*\nWho is the launch page for?");
    expect(text).toContain("1. Existing customers");
    expect(text).toContain("When does it ship?\n\n1. This week");
    expect(text).toContain(
      "Reply in this thread with your choices or a short answer.",
    );
  });

  it("clears a Slack reply window after a terminal response", async () => {
    const slackIncoming = {
      platform: "slack",
      externalThreadId: "A123:T123:C123:111.222",
      text: "Use existing customers",
      senderId: "U123",
      tenantId: "T123",
      platformContext: {
        apiAppId: "A123",
        teamId: "T123",
        channelId: "C123",
        threadTs: "111.222",
      },
      timestamp: 1,
    };
    const task = pendingTask({
      platform: "slack",
      externalThreadId: slackIncoming.externalThreadId,
      payload: JSON.stringify({ incoming: slackIncoming }),
    });

    await processIntegrationTask(task, {
      adapter: createAdapter(),
      systemPrompt: "system",
      actions: {},
      model: "claude-sonnet-4-6",
      apiKey: "",
      ownerEmail: task.ownerEmail,
    });

    expect(clearIntegrationAwaitingInputMock).toHaveBeenCalledWith(
      "slack",
      slackIncoming.externalThreadId,
    );
  });

  it("suppresses alternate A2A continuation deferral wording", async () => {
    const { A2A_CONTINUATION_QUEUED_MARKER } =
      await import("./a2a-continuation-marker.js");
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    const deferrals = [
      "",
      A2A_CONTINUATION_QUEUED_MARKER,
      "The Analytics answer will show up here shortly.",
      "I will relay from the Analytics agent when the result is ready.",
      "The Slides agent is working on your *Launch Readiness Snapshot* deck (title, risks, next steps). The result will be posted here in this thread as soon as it's ready - hang tight!",
      "The Design agent is working on your *Launch Readiness Status Card* - it'll post the artifact URL directly here in this thread as soon as it's ready. Hang tight! :art:",
      "The Design Ask request has been sent to Content, which will create the record and post the verified link + Content ID directly to this thread. No further action needed from me here.",
    ];

    for (const [index, text] of deferrals.entries()) {
      runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
        send({
          type: "tool_start",
          tool: "call-agent",
          input: { agent: "analytics", message: "count pageviews" },
        });
        send({
          type: "tool_done",
          tool: "call-agent",
          result: `${A2A_CONTINUATION_QUEUED_MARKER}\nThe Analytics agent is still working.`,
        });
        if (text) {
          send({
            type: "text",
            text,
          });
        }
      });

      await processIntegrationTask(
        pendingTask({ id: `task-continuation-wording-${index}` }),
        {
          adapter: createAdapter(sendResponse),
          systemPrompt: "system",
          actions: {},
          model: "claude-sonnet-4-6",
          apiKey: "",
          ownerEmail: "dispatch+qa@integration.local",
        },
      );
    }

    expect(sendResponse).not.toHaveBeenCalled();
  });

  it("sends real parent text without closing a queued continuation's native progress stream", async () => {
    const { A2A_CONTINUATION_QUEUED_MARKER } =
      await import("./a2a-continuation-marker.js");
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    const onEvent = vi.fn(async () => undefined);
    const complete = vi.fn(async () => undefined);
    const adapter = {
      ...createAdapter(sendResponse),
      startRunProgress: async () => ({
        ref: { kind: "slack-stream", streamTs: "1719000000.000002" },
        onEvent,
        complete,
      }),
    };
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "tool_start",
        tool: "call-agent",
        input: { agent: "analytics", message: "count pageviews" },
      });
      send({
        type: "tool_done",
        tool: "call-agent",
        result: `${A2A_CONTINUATION_QUEUED_MARKER}\nThe Analytics agent is still working.`,
      });
      send({
        type: "text",
        text: "371 pageview events were recorded in the requested window.",
      });
    });

    await processIntegrationTask(pendingTask({ id: "task-final" }), {
      adapter,
      systemPrompt: "system",
      actions: {},
      model: "claude-sonnet-4-6",
      apiKey: "",
      ownerEmail: "dispatch+qa@integration.local",
    });

    expect(complete).not.toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "371 pageview events were recorded in the requested window.",
      }),
      expect.any(Object),
      expect.objectContaining({ placeholderRef: undefined }),
    );
    expect(
      onEvent.mock.calls.some(
        ([event]) => event.type === "agent_call_progress",
      ),
    ).toBe(false);
  });

  it("preserves a queued parent reply receipt when checkpointing fails", async () => {
    const { A2A_CONTINUATION_QUEUED_MARKER } =
      await import("./a2a-continuation-marker.js");
    const sendResponse = vi.fn(async () => ({
      status: "delivered" as const,
      messageRefs: ["queued-parent-reply"],
    }));
    const fail = vi.fn(async () => undefined);
    const adapter = {
      ...createAdapter(sendResponse),
      startRunProgress: async () => ({
        ref: { kind: "slack-stream", streamTs: "1719000000.000003" },
        onEvent: vi.fn(async () => undefined),
        complete: vi.fn(async () => undefined),
        fail,
      }),
    };
    stageTaskDeliveryPayloadMock
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("checkpoint database unavailable"));
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "tool_done",
        tool: "call-agent",
        result: `${A2A_CONTINUATION_QUEUED_MARKER}\nThe Analytics agent is still working.`,
      });
      send({ type: "text", text: "371 pageview events were recorded." });
    });

    const result = await processIntegrationTask(
      pendingTask({ id: "task-queued-parent-checkpoint-failure" }),
      {
        adapter,
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      },
      { enabled: true },
    );

    expect(result).toMatchObject({
      status: "delivery-pending",
      payload: {
        awaitingA2ACompletion: true,
        deliveryReceipt: {
          status: "delivered",
          messageRefs: ["queued-parent-reply"],
        },
      },
      campaignLease: {
        campaignId: "campaign-qa",
        runId: expect.any(String),
        leaseToken: expect.any(String),
        campaignStatus: "waiting-a2a",
      },
    });
    expect(sendResponse).toHaveBeenCalledOnce();
    expect(fail).not.toHaveBeenCalled();
  });

  it("sends substantive partial answers without closing a queued continuation stream", async () => {
    const { A2A_CONTINUATION_QUEUED_MARKER } =
      await import("./a2a-continuation-marker.js");
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    const complete = vi.fn(async () => undefined);
    const adapter = {
      ...createAdapter(sendResponse),
      startRunProgress: async () => ({
        ref: { kind: "slack-stream", streamTs: "1719000000.000003" },
        onEvent: vi.fn(async () => undefined),
        complete,
      }),
    };
    const partialAnswer =
      "Analytics completed: 259,850 page views and 9,337 unique visitors from BigQuery. " +
      "Content page was created successfully with document id abc123. " +
      "Slides will post its result separately.";
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "tool_start",
        tool: "call-agent",
        input: { agent: "slides", message: "create deck" },
      });
      send({
        type: "tool_done",
        tool: "call-agent",
        result: `${A2A_CONTINUATION_QUEUED_MARKER}\nThe Slides agent accepted this delegated subtask and will post its own final result.`,
      });
      send({
        type: "text",
        text: partialAnswer,
      });
    });

    await processIntegrationTask(pendingTask({ id: "task-partial-final" }), {
      adapter,
      systemPrompt: "system",
      actions: {},
      model: "claude-sonnet-4-6",
      apiKey: "",
      ownerEmail: "dispatch+qa@integration.local",
    });

    expect(complete).not.toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({ text: partialAnswer }),
      expect.any(Object),
      expect.objectContaining({ placeholderRef: undefined }),
    );
  });

  it("sends verified recoverable A2A artifact tool results when no final text is emitted", async () => {
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "tool_start",
        tool: "call-agent",
        input: { agent: "slides", message: "make a launch deck" },
      });
      send({
        type: "tool_done",
        tool: "call-agent",
        result:
          "The agent is still working on the full response, but these verified artifacts already exist:\n\n" +
          "Artifacts:\n" +
          "- Deck: https://slides.agent.test/deck/deck-real (ID: deck-real)",
      });
    });

    await processIntegrationTask(pendingTask({ id: "task-recoverable-a2a" }), {
      adapter: createAdapter(sendResponse),
      systemPrompt: "system",
      actions: {},
      model: "claude-sonnet-4-6",
      apiKey: "",
      ownerEmail: "dispatch+qa@integration.local",
    });

    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        text: expect.stringContaining(
          "https://slides.agent.test/deck/deck-real",
        ),
      }),
      expect.any(Object),
      expect.objectContaining({ placeholderRef: undefined }),
    );
  });

  it("guards recoverable A2A artifact fallbacks before sending Slack-style replies", async () => {
    const previousAppUrl = process.env.APP_URL;
    process.env.APP_URL = "https://dispatch.agent-native.com";
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "tool_start",
        tool: "call-agent",
        input: { agent: "design", message: "make a launch card" },
      });
      send({
        type: "tool_done",
        tool: "call-agent",
        result:
          "The agent is still working on the full response, but these verified artifacts already exist:\n\n" +
          "Artifacts:\n" +
          "- Design: https://design.agent-native.com/design/design-empty (ID: design-empty, 0 files)",
      });
    });

    try {
      await processIntegrationTask(
        pendingTask({ id: "task-recoverable-a2a-empty-design" }),
        {
          adapter: createAdapter(sendResponse),
          systemPrompt: "system",
          actions: {},
          model: "claude-sonnet-4-6",
          apiKey: "",
          ownerEmail: "dispatch+qa@integration.local",
        },
      );
    } finally {
      if (previousAppUrl === undefined) {
        delete process.env.APP_URL;
      } else {
        process.env.APP_URL = previousAppUrl;
      }
    }

    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        text: expect.stringContaining("could not verify the design URL"),
      }),
      expect.any(Object),
      expect.objectContaining({ placeholderRef: undefined }),
    );
    expect(sendResponse.mock.calls[0][0].text).not.toContain("design-empty");
  });

  it("surfaces a useful fallback when no final text is emitted", async () => {
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "tool_start",
        tool: "call-agent",
        input: { agent: "slides", message: "make a launch deck" },
      });
      send({
        type: "tool_done",
        tool: "call-agent",
        result: "Maybe try https://slides.agent.test/deck/deck-guessed",
      });
    });

    await processIntegrationTask(pendingTask({ id: "task-unmarked-a2a" }), {
      adapter: createAdapter(sendResponse),
      systemPrompt: "system",
      actions: {},
      model: "claude-sonnet-4-6",
      apiKey: "",
      ownerEmail: "dispatch+qa@integration.local",
    });

    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        text: expect.stringContaining(
          "The model finished without a visible answer",
        ),
      }),
      expect.any(Object),
      expect.objectContaining({ placeholderRef: undefined }),
    );
    expect(sendResponse.mock.calls[0][0].text).not.toContain("deck-guessed");
  });

  for (const { principalType, remedy } of [
    {
      principalType: "service" as const,
      remedy: "A workspace admin can reconnect it in Dispatch",
    },
    {
      principalType: "user" as const,
      remedy: "Open the thread in Dispatch to reconnect it",
    },
  ]) {
    it(`says what isn't connected when a ${principalType} run stops for a connection`, async () => {
      const sendResponse = vi.fn(async () => ({
        status: "delivered" as const,
      }));
      runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
        send({ type: "text", text: "Let me look that up on GitHub." });
        send({
          type: "tool_start",
          tool: "provider-api-request",
          input: { provider: "github", path: "/search/code" },
        });
        send({
          type: "tool_done",
          tool: "provider-api-request",
          isError: true,
          result:
            "GitHub token requires an available workspace connection. Ask a workspace admin to connect it.",
        });
        send({
          type: "connection_required",
          requestId: "connection-request-1",
          provider: "github",
          reason: "reauthorize",
          detail:
            "GitHub token requires an available workspace connection. Ask a workspace admin to connect it.",
          source: {
            id: "github",
            kind: "workspace_connection",
            label: "GitHub",
          },
        });
      });

      await processIntegrationTask(
        pendingTask({ id: `task-connection-${principalType}` }),
        {
          adapter: createAdapter(sendResponse),
          systemPrompt: "system",
          actions: {},
          model: "claude-sonnet-4-6",
          apiKey: "",
          ownerEmail: "dispatch+qa@integration.local",
          principalType,
        },
      );

      expect(sendResponse).toHaveBeenCalledTimes(1);
      const deliveredText = sendResponse.mock.calls[0][0].text;
      expect(deliveredText).toContain(
        "GitHub connection needs to be reconnected",
      );
      expect(deliveredText).toContain(remedy);
      expect(deliveredText).not.toContain("finished without a visible answer");
      expect(deliveredText).not.toContain("Let me look that up");
      expect(deliveredText).not.toContain("token requires");
    });
  }

  it("keeps a verified write's receipt above a connection stop", async () => {
    const previousAppUrl = process.env.APP_URL;
    process.env.APP_URL = "https://content.agent.test";
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "tool_start",
        tool: "set-document-property",
        input: {
          documentId: "request_789",
          propertyId: "status",
          value: "Done",
        },
      });
      send({
        type: "tool_done",
        tool: "set-document-property",
        completedSideEffect: true,
        result: JSON.stringify({
          documentId: "request_789",
          properties: [{ propertyId: "status", value: "Done" }],
        }),
      });
      send({
        type: "connection_required",
        requestId: "connection-request-2",
        provider: "gong",
        reason: "connect",
        source: { id: "gong", kind: "workspace_connection", label: "Gong" },
      });
    });

    try {
      await processIntegrationTask(
        pendingTask({ id: "task-connection-after-write" }),
        {
          adapter: createAdapter(sendResponse),
          systemPrompt: "system",
          actions: {},
          model: "claude-sonnet-4-6",
          apiKey: "",
          ownerEmail: "dispatch+qa@integration.local",
          principalType: "service",
        },
      );
    } finally {
      if (previousAppUrl === undefined) delete process.env.APP_URL;
      else process.env.APP_URL = previousAppUrl;
    }

    const deliveredText = sendResponse.mock.calls[0][0].text;
    expect(deliveredText).toContain("A verified change was saved");
    expect(deliveredText).toContain("ID: request_789");
    expect(deliveredText).toContain(
      "it needs Gong, which isn't connected for the shared workspace account I use here.",
    );
    expect(deliveredText.indexOf("request_789")).toBeLessThan(
      deliveredText.indexOf("it needs Gong"),
    );
  });

  it("does not append an artifact link from a failed or incomplete write", async () => {
    const previousAppUrl = process.env.APP_URL;
    process.env.APP_URL = "https://content.agent.test";
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "tool_done",
        tool: "update-document",
        isError: true,
        completedSideEffect: false,
        result: JSON.stringify({
          id: "request_failed",
          urlPath: "/page/request_failed",
        }),
      });
    });

    try {
      await processIntegrationTask(pendingTask({ id: "task-failed-write" }), {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      });
    } finally {
      if (previousAppUrl === undefined) delete process.env.APP_URL;
      else process.env.APP_URL = previousAppUrl;
    }

    const deliveredText = sendResponse.mock.calls[0][0].text;
    expect(deliveredText).toContain(
      "The model finished without a visible answer",
    );
    expect(deliveredText).not.toContain("request_failed");
  });

  it("surfaces a verified mutation receipt when a sparse correction finishes without final text", async () => {
    const previousAppUrl = process.env.APP_URL;
    process.env.APP_URL = "https://content.agent.test";
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "tool_start",
        tool: "set-document-property",
        input: {
          documentId: "request_456",
          propertyId: "priority",
          value: "P1 High",
        },
      });
      send({
        type: "tool_done",
        tool: "set-document-property",
        completedSideEffect: true,
        result: JSON.stringify({
          documentId: "request_456",
          properties: [{ propertyId: "priority", value: "P1 High" }],
        }),
      });
    });

    try {
      await processIntegrationTask(pendingTask({ id: "task-written-empty" }), {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      });
    } finally {
      if (previousAppUrl === undefined) delete process.env.APP_URL;
      else process.env.APP_URL = previousAppUrl;
    }

    const deliveredText = sendResponse.mock.calls[0][0].text;
    expect(deliveredText).toContain("A verified change was saved");
    expect(deliveredText).toContain(
      "https://content.agent.test/page/request_456",
    );
    expect(deliveredText).toContain("ID: request_456");
    expect(deliveredText).not.toContain(
      "The model finished without a visible answer",
    );
    expect(deliveredText).not.toContain("P1 High");
  });

  it("links Slack-style replies directly to the Dispatch chat thread", async () => {
    const previousAppUrl = process.env.APP_URL;
    const previousAppBasePath = process.env.APP_BASE_PATH;
    process.env.APP_URL = "https://agent-workspace.builder.io";
    process.env.APP_BASE_PATH = "/dispatch";
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    const formatAgentResponse = vi.fn(
      (text: string, opts?: { threadDeepLinkUrl?: string }) => ({
        text,
        platformContext: opts ?? {},
      }),
    );
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({ type: "text", text: "I found the issue." });
    });

    try {
      await processIntegrationTask(pendingTask({ id: "task-direct-thread" }), {
        adapter: createAdapter(sendResponse, formatAgentResponse),
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      });
    } finally {
      if (previousAppUrl === undefined) {
        delete process.env.APP_URL;
      } else {
        process.env.APP_URL = previousAppUrl;
      }
      if (previousAppBasePath === undefined) {
        delete process.env.APP_BASE_PATH;
      } else {
        process.env.APP_BASE_PATH = previousAppBasePath;
      }
    }

    expect(formatAgentResponse).toHaveBeenCalledWith("I found the issue.", {
      threadDeepLinkUrl:
        "https://agent-workspace.builder.io/dispatch/chat/thread-qa",
    });
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({ text: "I found the issue." }),
      expect.any(Object),
      expect.objectContaining({ placeholderRef: undefined }),
    );
  });

  it("uses the canonical URL when APP_URL is absent for Slack thread links", async () => {
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("BETTER_AUTH_URL", "https://agent-workspace.builder.io");
    vi.stubEnv("URL", "https://builder-agent-native-workspace.netlify.app");
    vi.stubEnv("APP_BASE_PATH", "/dispatch");
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    const formatAgentResponse = vi.fn(
      (text: string, opts?: { threadDeepLinkUrl?: string }) => ({
        text,
        platformContext: opts ?? {},
      }),
    );
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({ type: "text", text: "I found the issue." });
    });

    await processIntegrationTask(pendingTask({ id: "task-canonical-thread" }), {
      adapter: createAdapter(sendResponse, formatAgentResponse),
      systemPrompt: "system",
      actions: {},
      model: "claude-sonnet-4-6",
      apiKey: "",
      ownerEmail: "dispatch+qa@integration.local",
    });

    expect(formatAgentResponse).toHaveBeenCalledWith("I found the issue.", {
      threadDeepLinkUrl:
        "https://agent-workspace.builder.io/dispatch/chat/thread-qa",
    });
  });

  it("omits Slack thread links when only the local URL fallback is available", async () => {
    for (const key of [
      "APP_URL",
      "WORKSPACE_OAUTH_ORIGIN",
      "VITE_WORKSPACE_OAUTH_ORIGIN",
      "BETTER_AUTH_URL",
      "VITE_BETTER_AUTH_URL",
      "WORKSPACE_GATEWAY_URL",
      "VITE_WORKSPACE_GATEWAY_URL",
    ]) {
      vi.stubEnv(key, "");
    }
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    const formatAgentResponse = vi.fn(
      (text: string, opts?: { threadDeepLinkUrl?: string }) => ({
        text,
        platformContext: opts ?? {},
      }),
    );
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({ type: "text", text: "I found the issue." });
    });

    await processIntegrationTask(pendingTask({ id: "task-local-thread" }), {
      adapter: createAdapter(sendResponse, formatAgentResponse),
      systemPrompt: "system",
      actions: {},
      model: "claude-sonnet-4-6",
      apiKey: "",
      ownerEmail: "dispatch+qa@integration.local",
    });

    expect(formatAgentResponse).toHaveBeenCalledWith("I found the issue.", {
      threadDeepLinkUrl: undefined,
    });
  });

  it("does not send hallucinated local design URLs to Slack-style integrations", async () => {
    const previousAppUrl = process.env.APP_URL;
    process.env.APP_URL = "https://design.agent.test";
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "text",
        text: "Done: https://design.agent.test/design/DSyLeIdyBc9p_drm40Tfp",
      });
    });

    try {
      await processIntegrationTask(pendingTask({ id: "task-false-design" }), {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      });
    } finally {
      if (previousAppUrl === undefined) {
        delete process.env.APP_URL;
      } else {
        process.env.APP_URL = previousAppUrl;
      }
    }

    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        text: expect.stringContaining("could not verify the design URL"),
      }),
      expect.any(Object),
      expect.objectContaining({ placeholderRef: undefined }),
    );
    expect(sendResponse.mock.calls[0][0].text).not.toContain(
      "DSyLeIdyBc9p_drm40Tfp",
    );
  });

  it("does not relay unverified production Design URLs from Dispatch Slack replies", async () => {
    const previousAppUrl = process.env.APP_URL;
    process.env.APP_URL = "https://dispatch.agent-native.com";
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "text",
        text: "The Design agent returned https://design.agent-native.com/design/us1sfMEZNWUQZHDldxoFA",
      });
    });

    try {
      await processIntegrationTask(
        pendingTask({ id: "task-cross-app-false-design" }),
        {
          adapter: createAdapter(sendResponse),
          systemPrompt: "system",
          actions: {},
          model: "claude-sonnet-4-6",
          apiKey: "",
          ownerEmail: "dispatch+qa@integration.local",
        },
      );
    } finally {
      if (previousAppUrl === undefined) {
        delete process.env.APP_URL;
      } else {
        process.env.APP_URL = previousAppUrl;
      }
    }

    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        text: expect.stringContaining("could not verify the design URL"),
      }),
      expect.any(Object),
      expect.objectContaining({ placeholderRef: undefined }),
    );
    expect(sendResponse.mock.calls[0][0].text).toContain("saved app data");
    expect(sendResponse.mock.calls[0][0].text).not.toContain(
      "us1sfMEZNWUQZHDldxoFA",
    );
    expect(sendResponse.mock.calls[0][0].text).not.toContain(
      "https://design.agent-native.com/design/",
    );
  });

  it("adds real design URLs to Slack-style integration replies after generate-design succeeds", async () => {
    const previousAppUrl = process.env.APP_URL;
    process.env.APP_URL = "https://design.agent.test";
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({
        type: "tool_done",
        tool: "create-design",
        result: JSON.stringify({ id: "design_123", title: "Prototype" }),
      });
      send({
        type: "tool_done",
        tool: "generate-design",
        result: JSON.stringify({
          designId: "design_123",
          savedFiles: [{ id: "file_1", filename: "index.html" }],
          fileCount: 1,
        }),
      });
      send({ type: "text", text: "The prototype is ready." });
    });

    try {
      await processIntegrationTask(pendingTask({ id: "task-real-design" }), {
        adapter: createAdapter(sendResponse),
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      });
    } finally {
      if (previousAppUrl === undefined) {
        delete process.env.APP_URL;
      } else {
        process.env.APP_URL = previousAppUrl;
      }
    }

    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        text: expect.stringContaining(
          "https://design.agent.test/design/design_123",
        ),
      }),
      expect.any(Object),
      expect.objectContaining({ placeholderRef: undefined }),
    );
  });

  it("discovers and invokes a deferred app action during a messaging turn", async () => {
    const actual = await vi.importActual<
      typeof import("../agent/production-agent.js")
    >("../agent/production-agent.js");
    actionsToEngineToolsMock.mockImplementation(actual.actionsToEngineTools);
    filterInitialEngineToolsMock.mockImplementation(
      actual.filterInitialEngineTools,
    );
    runAgentLoopMock.mockImplementationOnce(actual.runAgentLoop);
    const deferredRun = vi.fn(async () => "deferred result");
    const seenTools: string[][] = [];
    const engine: AgentEngine = {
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
      async *stream(opts): AsyncIterable<EngineEvent> {
        seenTools.push(opts.tools.map((tool) => tool.name));
        if (seenTools.length <= 2) {
          yield {
            type: "assistant-content",
            parts: [
              {
                type: "tool-call",
                id: `call-${seenTools.length}`,
                name:
                  seenTools.length === 1 ? "tool-search" : "deferred-action",
                input: seenTools.length === 1 ? { query: "deferred" } : {},
              },
            ],
          };
          yield { type: "stop", reason: "tool_use" };
          return;
        }
        yield {
          type: "assistant-content",
          parts: [{ type: "text", text: "The deferred action completed." }],
        };
        yield { type: "stop", reason: "end_turn" };
      },
    };
    resolveEngineMock.mockResolvedValueOnce(engine);
    const sendResponse = vi.fn(async () => ({ status: "delivered" as const }));
    const action = {
      tool: {
        description: "App action",
        parameters: { type: "object" as const, properties: {} },
      },
      run: async () => "ok",
    };
    await processIntegrationTask(pendingTask({ id: "task-deferred-action" }), {
      adapter: createAdapter(sendResponse),
      systemPrompt: "system",
      engine,
      actions: {
        starter: action,
        "deferred-action": {
          ...action,
          tool: { ...action.tool, description: "Deferred app action" },
          run: deferredRun,
        },
        "call-agent": action,
      },
      initialToolNames: ["starter"],
      apiKey: "",
      ownerEmail: "dispatch+qa@integration.local",
      orgId: "org-qa",
      principalType: "service",
    });

    await runAgentLoopMock.mock.results[0].value;
    expect(seenTools).toHaveLength(3);
    expect(seenTools[0]).toEqual(
      expect.arrayContaining(["starter", "tool-search", "call-agent"]),
    );
    expect(seenTools[0]).not.toContain("deferred-action");
    expect(seenTools[1]).toContain("deferred-action");
    expect(deferredRun).toHaveBeenCalledOnce();
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({ text: "The deferred action completed." }),
      expect.any(Object),
      expect.any(Object),
    );
  });

  it("defers framework-added tools behind tool-search on the first engine request while keeping template actions and initial defaults", async () => {
    actionsToEngineToolsMock.mockImplementation(
      (actionsMap: Record<string, { tool: { description: string } }>) =>
        Object.keys(actionsMap).map((name) => ({
          name,
          description: actionsMap[name].tool.description,
          inputSchema: { type: "object", properties: {} },
        })),
    );

    runAgentLoopMock.mockImplementationOnce(async ({ send }) => {
      send({ type: "text", text: "ok" });
    });

    const noopTool = (description: string) => ({
      tool: {
        description,
        parameters: { type: "object" as const, properties: {} },
      },
      run: async () => "ok",
    });

    await processIntegrationTask(pendingTask({ id: "task-tool-filter" }), {
      adapter: createAdapter(),
      systemPrompt: "system",
      actions: {
        "template-action": noopTool("A template/app action"),
        "call-agent": noopTool("Delegate to another A2A agent"),
        "list-integration-memory": noopTool("List integration memory"),
      },
      initialToolNames: ["template-action"],
      apiKey: "test-key",
      ownerEmail: "dispatch+qa@integration.local",
      orgId: "org-qa",
      principalType: "service",
    });

    expect(runAgentLoopMock).toHaveBeenCalledOnce();
    const call = runAgentLoopMock.mock.calls[0]?.[0];
    const firstRequestToolNames: string[] = call.tools
      .map((tool: { name: string }) => tool.name)
      .sort();
    const availableToolNames: string[] = call.availableTools
      .map((tool: { name: string }) => tool.name)
      .sort();

    expect(firstRequestToolNames).not.toContain("call-agent");
    expect(firstRequestToolNames).not.toContain("list-integration-memory");
    expect(firstRequestToolNames).toEqual(["template-action", "tool-search"]);
    expect(availableToolNames).toEqual([
      "call-agent",
      "list-integration-memory",
      "template-action",
      "tool-search",
    ]);
    expect(Object.keys(call.actions).sort()).toEqual([
      "call-agent",
      "list-integration-memory",
      "template-action",
      "tool-search",
    ]);
  });
  it("gives the agent a Telegram photo or document as a file reference line, not the file contents", async () => {
    const { processIntegrationTask } = await import("./webhook-handler.js");
    const { telegramAdapter } = await import("./adapters/telegram.js");
    const telegramUpdate = (message: Record<string, unknown>) => ({
      context: {
        __rawBody: {
          update_id: 1,
          message: {
            message_id: 7,
            date: 1_700_000_000,
            chat: { id: 4242, type: "private" },
            from: { id: 99, first_name: "QA" },
            ...message,
          },
        },
      },
    });

    const photo = await telegramAdapter().parseIncomingMessage(
      telegramUpdate({
        caption: "my pay stub",
        photo: [
          { file_id: "example-thumbnail", width: 90, height: 60 },
          { file_id: "example-photo", width: 1280, height: 853 },
        ],
      }) as unknown as H3Event,
    );
    const document = await telegramAdapter().parseIncomingMessage(
      telegramUpdate({
        document: {
          file_id: "example-document",
          file_name: "example.pdf",
          mime_type: "application/pdf",
        },
      }) as unknown as H3Event,
    );

    for (const incoming of [photo, document]) {
      await processIntegrationTask(
        pendingTask({ payload: JSON.stringify({ incoming }) }),
        {
          adapter: createAdapter(),
          systemPrompt: "system",
          actions: {},
          model: "claude-sonnet-4-6",
          apiKey: "",
          ownerEmail: "dispatch+qa@integration.local",
        },
      );
    }

    expect(runAgentLoopMock).toHaveBeenCalledTimes(2);
    const userContent = (call: number) =>
      runAgentLoopMock.mock.calls[call]?.[0]?.messages?.at(-1)?.content;

    const photoContent = userContent(0);
    expect(photoContent).toHaveLength(1);
    expect(photoContent[0].type).toBe("text");
    expect(photoContent[0].text).toContain("[file] example-photo (image/jpeg)");
    expect(photoContent[0].text).toContain("my pay stub");
    expect(photoContent[0].text).not.toContain("example-thumbnail");

    const documentContent = userContent(1);
    expect(documentContent).toHaveLength(1);
    expect(documentContent[0].type).toBe("text");
    expect(documentContent[0].text).toContain(
      "[file] example.pdf (application/pdf)",
    );
  });
  it("answers a Telegram album with one agent turn that has every photo and the caption", async () => {
    const { processIntegrationTask } = await import("./webhook-handler.js");
    const { telegramAdapter } = await import("./adapters/telegram.js");
    const albumPhoto = async (messageId: number, caption?: string) =>
      telegramAdapter().parseIncomingMessage({
        context: {
          __rawBody: {
            update_id: messageId,
            message: {
              message_id: messageId,
              date: 1_700_000_000,
              chat: { id: 4242, type: "private" },
              from: { id: 99, first_name: "QA" },
              media_group_id: "13579",
              ...(caption ? { caption } : {}),
              photo: [
                { file_id: `photo-${messageId}`, width: 1280, height: 853 },
              ],
            },
          },
        },
      } as unknown as H3Event);
    const first = await albumPhoto(10);
    const queued = [
      pendingTask({
        id: "album-2",
        status: "pending",
        payload: JSON.stringify({
          incoming: await albumPhoto(11, "receipts for March"),
        }),
      }),
      pendingTask({
        id: "album-3",
        status: "pending",
        payload: JSON.stringify({ incoming: await albumPhoto(12) }),
      }),
    ];
    listPendingTasksForThreadMock.mockImplementation(async () => queued);
    const adapter = {
      ...createAdapter(),
      mergeMessageGroup: telegramAdapter().mergeMessageGroup,
    };

    try {
      await processIntegrationTask(
        pendingTask({
          id: "album-1",
          payload: JSON.stringify({ incoming: first }),
        }),
        {
          adapter,
          systemPrompt: "system",
          actions: {},
          model: "claude-sonnet-4-6",
          apiKey: "",
          ownerEmail: "dispatch+qa@integration.local",
        },
      );
    } finally {
      listPendingTasksForThreadMock.mockImplementation(async () => []);
    }

    const [foldedInto, folded, payloadFor] =
      absorbPendingTasksIntoTaskMock.mock.calls[0];
    expect(foldedInto.id).toBe("album-1");
    expect(folded).toEqual(["album-2", "album-3"]);
    expect(runAgentLoopMock).toHaveBeenCalledTimes(1);
    const text =
      runAgentLoopMock.mock.calls[0]?.[0]?.messages?.at(-1)?.content?.[0]?.text;
    expect(text).toContain("receipts for March");
    expect(text).toContain("[file] photo-10 (image/jpeg)");
    expect(text).toContain("[file] photo-11 (image/jpeg)");
    expect(text).toContain("[file] photo-12 (image/jpeg)");

    const savedPayload = JSON.parse(payloadFor(["album-2", "album-3"]));
    expect(savedPayload.incoming.files).toHaveLength(3);

    const persisted = JSON.parse(updateThreadDataMock.mock.calls.at(-1)?.[1]);
    const userTurn = persisted.messages.find(
      (message: { role: string }) => message.role === "user",
    );
    expect(userTurn.content[0].text).toBe(
      [
        "receipts for March",
        "[file] photo-10 (image/jpeg)",
        "[file] photo-11 (image/jpeg)",
        "[file] photo-12 (image/jpeg)",
      ].join("\n"),
    );
  });
  it("answers the first photo alone when its album cannot be folded", async () => {
    const { processIntegrationTask } = await import("./webhook-handler.js");
    const { telegramAdapter } = await import("./adapters/telegram.js");
    const albumPhoto = async (messageId: number, caption?: string) =>
      telegramAdapter().parseIncomingMessage({
        context: {
          __rawBody: {
            update_id: messageId,
            message: {
              message_id: messageId,
              date: 1_700_000_000,
              chat: { id: 4242, type: "private" },
              from: { id: 99, first_name: "QA" },
              media_group_id: "13579",
              ...(caption ? { caption } : {}),
              photo: [
                { file_id: `photo-${messageId}`, width: 1280, height: 853 },
              ],
            },
          },
        },
      } as unknown as H3Event);
    const queued = [
      pendingTask({
        id: "album-2",
        status: "pending",
        payload: JSON.stringify({
          incoming: await albumPhoto(11, "receipts for March"),
        }),
      }),
    ];
    listPendingTasksForThreadMock.mockImplementation(async () => queued);
    const leader = pendingTask({
      id: "album-1",
      payload: JSON.stringify({ incoming: await albumPhoto(10) }),
    });
    getPendingTaskMock.mockResolvedValueOnce(leader);
    absorbPendingTasksIntoTaskMock.mockRejectedValueOnce(
      new Error("database unavailable"),
    );
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const adapter = {
      ...createAdapter(),
      mergeMessageGroup: telegramAdapter().mergeMessageGroup,
    };

    try {
      await processIntegrationTask(leader, {
        adapter,
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      });
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining("its other updates keep their own turns"),
        expect.objectContaining({ message: "database unavailable" }),
      );
    } finally {
      listPendingTasksForThreadMock.mockImplementation(async () => []);
      errorSpy.mockRestore();
    }

    expect(runAgentLoopMock).toHaveBeenCalledTimes(1);
    const text =
      runAgentLoopMock.mock.calls[0]?.[0]?.messages?.at(-1)?.content?.[0]?.text;
    expect(text).toContain("[file] photo-10 (image/jpeg)");
    expect(text).not.toContain("photo-11");
    expect(text).not.toContain("receipts for March");
  });
  it("retries the album task instead of answering when it cannot tell whether the fold was saved", async () => {
    const { processIntegrationTask } = await import("./webhook-handler.js");
    const { MessageGroupStateUnknownError } =
      await import("./message-group.js");
    const { telegramAdapter } = await import("./adapters/telegram.js");
    const albumPhoto = async (messageId: number) =>
      telegramAdapter().parseIncomingMessage({
        context: {
          __rawBody: {
            update_id: messageId,
            message: {
              message_id: messageId,
              date: 1_700_000_000,
              chat: { id: 4242, type: "private" },
              from: { id: 99, first_name: "QA" },
              media_group_id: "13579",
              photo: [
                { file_id: `photo-${messageId}`, width: 1280, height: 853 },
              ],
            },
          },
        },
      } as unknown as H3Event);
    const queued = [
      pendingTask({
        id: "album-2",
        status: "pending",
        payload: JSON.stringify({ incoming: await albumPhoto(11) }),
      }),
    ];
    listPendingTasksForThreadMock.mockImplementation(async () => queued);
    absorbPendingTasksIntoTaskMock.mockRejectedValueOnce(
      new Error("connection lost after COMMIT"),
    );
    getPendingTaskMock.mockRejectedValueOnce(new Error("connection lost"));
    const adapter = {
      ...createAdapter(),
      mergeMessageGroup: telegramAdapter().mergeMessageGroup,
    };

    try {
      await expect(
        processIntegrationTask(
          pendingTask({
            id: "album-1",
            payload: JSON.stringify({ incoming: await albumPhoto(10) }),
          }),
          {
            adapter,
            systemPrompt: "system",
            actions: {},
            model: "claude-sonnet-4-6",
            apiKey: "",
            ownerEmail: "dispatch+qa@integration.local",
          },
        ),
      ).rejects.toBeInstanceOf(MessageGroupStateUnknownError);
    } finally {
      listPendingTasksForThreadMock.mockImplementation(async () => []);
    }

    expect(runAgentLoopMock).not.toHaveBeenCalled();
  });
  it("stops a stale worker when the album task has become a delivery", async () => {
    const { processIntegrationTask } = await import("./webhook-handler.js");
    const { telegramAdapter } = await import("./adapters/telegram.js");
    const incoming = {
      platform: "telegram",
      messageGroupId: "13579",
      text: "receipts",
      platformContext: { messageId: 10 },
    };
    const leader = pendingTask({ payload: JSON.stringify({ incoming }) });
    listPendingTasksForThreadMock.mockResolvedValue([
      pendingTask({
        id: "album-2",
        status: "pending",
        payload: JSON.stringify({
          incoming: { ...incoming, platformContext: { messageId: 11 } },
        }),
      }),
    ]);
    absorbPendingTasksIntoTaskMock.mockRejectedValueOnce(new Error("lost"));
    getPendingTaskMock.mockResolvedValueOnce({
      ...leader,
      payload: JSON.stringify({ kind: "response-delivery", incoming }),
    });
    try {
      const result = await processIntegrationTask(leader, {
        adapter: {
          ...createAdapter(),
          mergeMessageGroup: telegramAdapter().mergeMessageGroup,
        },
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: leader.ownerEmail,
      });
      expect(result.status).toBe("superseded");
      expect(runAgentLoopMock).not.toHaveBeenCalled();
    } finally {
      listPendingTasksForThreadMock.mockResolvedValue([]);
    }
  });

  it("saves a photo sent without a caption to history as its file line, not an empty message", async () => {
    const { processIntegrationTask } = await import("./webhook-handler.js");
    const { telegramAdapter } = await import("./adapters/telegram.js");
    const incoming = await telegramAdapter().parseIncomingMessage({
      context: {
        __rawBody: {
          update_id: 1,
          message: {
            message_id: 7,
            date: 1_700_000_000,
            chat: { id: 4242, type: "private" },
            from: { id: 99, first_name: "QA" },
            photo: [{ file_id: "example-photo", width: 1280, height: 853 }],
          },
        },
      },
    } as unknown as H3Event);

    await processIntegrationTask(
      pendingTask({ payload: JSON.stringify({ incoming }) }),
      {
        adapter: createAdapter(),
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      },
    );

    const persisted = JSON.parse(updateThreadDataMock.mock.calls.at(-1)?.[1]);
    const userTurn = persisted.messages.find(
      (message: { role: string }) => message.role === "user",
    );
    expect(userTurn.content[0].text).toBe("[file] example-photo (image/jpeg)");
  });
  it("saves a previously queued approval without its request's context files", async () => {
    const { processIntegrationTask } = await import("./webhook-handler.js");
    const approvalText =
      "The requester approved the pending action. Continue the task.";
    const incoming = {
      platform: "slack",
      externalThreadId: "slack-thread",
      text: approvalText,
      files: [{ id: "F-pinned", name: "pinned-plan.pdf" }],
      approvedToolCalls: ["approval-key"],
      platformContext: { eventId: "control:control-1" },
      timestamp: 1001,
    };

    await processIntegrationTask(
      pendingTask({
        payload: JSON.stringify({ incoming }),
      }),
      {
        adapter: createAdapter(),
        systemPrompt: "system",
        actions: {},
        model: "claude-sonnet-4-6",
        apiKey: "",
        ownerEmail: "dispatch+qa@integration.local",
      },
    );

    const persisted = JSON.parse(updateThreadDataMock.mock.calls.at(-1)?.[1]);
    const userTurn = persisted.messages.find(
      (message: { role: string }) => message.role === "user",
    );
    expect(userTurn.content[0].text).toBe(approvalText);
  });
  it("saves a new Slack thread's first turn to history with the message's own files only, not files the hydration found in the channel", async () => {
    const { processIntegrationTask } = await import("./webhook-handler.js");
    const { slackAdapter } = await import("./adapters/slack.js");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const { pathname } = new URL(url);
        if (pathname.endsWith("/conversations.history")) {
          return new Response(
            JSON.stringify({
              ok: true,
              messages: [
                {
                  user: "U777",
                  text: "here is last quarter's report",
                  ts: "100.000",
                  files: [
                    {
                      id: "F-history",
                      name: "q3-report.pdf",
                      mimetype: "application/pdf",
                    },
                  ],
                },
              ],
            }),
          );
        }
        if (pathname.endsWith("/pins.list")) {
          return new Response(
            JSON.stringify({
              ok: true,
              items: [
                {
                  message: {
                    user: "U888",
                    text: "pinned roadmap",
                    ts: "90.000",
                    files: [
                      {
                        id: "F-pinned",
                        name: "roadmap.png",
                        mimetype: "image/png",
                      },
                    ],
                  },
                },
              ],
            }),
          );
        }
        if (pathname.endsWith("/conversations.info")) {
          return new Response(
            JSON.stringify({ ok: true, channel: { name: "launch-room" } }),
          );
        }
        return new Response(JSON.stringify({ ok: false }));
      }),
    );
    const slack = slackAdapter({ resolveBotToken: async () => "bot-token" });
    const adapter = {
      ...createAdapter(),
      hydrateIncomingMessage: slack.hydrateIncomingMessage,
    };
    const incoming = {
      platform: "fake",
      externalThreadId: "T123:C123:111.222",
      text: "can you summarize the report?",
      senderId: "U123",
      timestamp: 1_700_000_000_000,
      platformContext: { channelId: "C123", threadTs: "111.222" },
    };

    try {
      await processIntegrationTask(
        pendingTask({ payload: JSON.stringify({ incoming }) }),
        {
          adapter,
          systemPrompt: "system",
          actions: {},
          model: "claude-sonnet-4-6",
          apiKey: "",
          ownerEmail: "dispatch+qa@integration.local",
        },
      );
    } finally {
      vi.unstubAllGlobals();
    }

    const agentText =
      runAgentLoopMock.mock.calls[0]?.[0]?.messages?.at(-1)?.content?.[0]?.text;
    expect(agentText).toContain("[file] q3-report.pdf (application/pdf)");
    expect(agentText).toContain("[file] roadmap.png (image/png)");

    const persisted = JSON.parse(updateThreadDataMock.mock.calls.at(-1)?.[1]);
    const userTurn = persisted.messages.find(
      (message: { role: string }) => message.role === "user",
    );
    expect(userTurn.content[0].text).toBe("can you summarize the report?");

    const stagedPayload = JSON.parse(
      stageTaskDeliveryPayloadMock.mock.calls.at(-1)?.[1],
    );
    expect(stagedPayload.incoming.files).toHaveLength(2);
    expect(stagedPayload.userHistoryText).toBe("can you summarize the report?");
  });
});
