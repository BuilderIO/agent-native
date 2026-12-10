import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { tagEngineCredentialOrg } from "../agent/engine/credential-owner.js";
import { resolveBackgroundRunHardTimeoutMs } from "../agent/run-manager.js";
import type { RunChunkControl } from "../agent/run-manager.js";
import type { CurrentTurnRunEvent } from "../agent/run-store.js";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "../server/request-context.js";
import {
  buildTriggerContent,
  parseTriggerFrontmatter,
} from "../triggers/dispatcher.js";
import { AutomationRecoveryProjectionDeferredError } from "./automation-recovery.js";
import { registerJobRunner, type JobRunnerContext } from "./job-runner.js";
import {
  classifyJobResource,
  nextRecurringJobWakeAt,
  parseJobResource,
  processRecurringJobs,
  runJobNow,
} from "./scheduler.js";

function createRunChunkControl(signal: AbortSignal): RunChunkControl {
  return {
    turnSignal: signal,
    chunkSignal: signal,
    chunkBoundaryReason: () => null,
    beginChunk: () => signal,
    flushEvents: async () => {},
  };
}

function mockBackgroundExecutionJournal() {
  beginAgentExecutionStepMock.mockResolvedValue({
    status: "execute",
    wasDispatched: false,
  });
  markAgentExecutionStepDispatchedMock.mockResolvedValue();
  completeAgentExecutionStepMock.mockResolvedValue();
}

async function withMockExecutionFence<T>(
  fence: {
    threadId: string;
    turnId: string;
    runId: string;
    generation: string;
  },
  work: () => Promise<T>,
): Promise<T> {
  currentExecutionFenceMock.mockReturnValue(fence);
  try {
    return await work();
  } finally {
    currentExecutionFenceMock.mockReset();
  }
}

const beginAgentExecutionStepMock = vi.hoisted(() => vi.fn());
const markAgentExecutionStepDispatchedMock = vi.hoisted(() => vi.fn());
const completeAgentExecutionStepMock = vi.hoisted(() => vi.fn());
const currentExecutionFenceMock = vi.hoisted(() => vi.fn());
const getCurrentTurnRunEventsForThreadMock = vi.hoisted(() => vi.fn());

vi.mock("../agent/execution-fence.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../agent/execution-fence.js")>()),
  currentExecutionFence: currentExecutionFenceMock,
}));

vi.mock("../agent/run-store.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../agent/run-store.js")>()),
  beginAgentExecutionStep: beginAgentExecutionStepMock,
  markAgentExecutionStepDispatched: markAgentExecutionStepDispatchedMock,
  completeAgentExecutionStep: completeAgentExecutionStepMock,
  getCurrentTurnRunEventsForThread: getCurrentTurnRunEventsForThreadMock,
}));

const resourceListAllOwnersMock = vi.hoisted(() => vi.fn());
const resourcePutMock = vi.hoisted(() => vi.fn());
const resourcePutIfCurrentMock = vi.hoisted(() => vi.fn());
const resourceGetByPathMock = vi.hoisted(() => vi.fn());
const createThreadMock = vi.hoisted(() => vi.fn());
const getThreadMock = vi.hoisted(() =>
  vi.fn(async () => ({
    id: "thread-1",
    title: "Job: nightly",
    preview: "",
    threadData: "{}",
    messageCount: 0,
  })),
);
const updateThreadDataMock = vi.hoisted(() => vi.fn(async () => true));
const runAgentLoopMock = vi.hoisted(() => vi.fn());
const recordUsageMock = vi.hoisted(() => vi.fn());
const dbExecuteMock = vi.hoisted(() => vi.fn());
const getDbExecMock = vi.hoisted(() => vi.fn());
const startRunMock = vi.hoisted(() => vi.fn());
const sendMessageToTargetMock = vi.hoisted(() => vi.fn());
const runAgentLoopWrapperMock = vi.hoisted(() => vi.fn());
const dispatchRemoteAutomationMock = vi.hoisted(() => vi.fn());
const finishRemoteAutomationHistoryMock = vi.hoisted(() => vi.fn());
const getRemoteAutomationStatusMock = vi.hoisted(() => vi.fn());

vi.mock("../agent/run-loop-with-resume.js", () => ({
  runAgentLoopDirectWithSoftTimeout: runAgentLoopWrapperMock,
}));

vi.mock("../resources/store.js", () => ({
  ensureTable: vi.fn(async () => {}),
  SHARED_OWNER: "__shared__",
  resourcePutIfCurrentInTransaction: async (input: unknown) => {
    const resource = await resourcePutIfCurrentMock(input);
    return resource ? { resource, notify: vi.fn() } : null;
  },
  organizationResourceOwner: (orgId: string) =>
    `__organization__:${encodeURIComponent(orgId)}`,
  organizationIdFromResourceOwner: (owner: string) =>
    owner.startsWith("__organization__:")
      ? owner.slice("__organization__:".length)
      : null,
  resourceListAllOwners: resourceListAllOwnersMock,
  resourcePut: resourcePutMock,
  resourcePutIfCurrent: resourcePutIfCurrentMock,
  resourceGetByPath: resourceGetByPathMock,
  resourceGet: vi.fn(),
}));

vi.mock("../resources/emitter.js", () => ({
  getResourcesEmitter: () => ({ on: vi.fn() }),
}));

vi.mock("../chat-threads/store.js", () => ({
  createThread: createThreadMock,
  getThread: getThreadMock,
  updateThreadData: updateThreadDataMock,
  withThreadDataLock: async (_threadId: string, fn: () => Promise<unknown>) =>
    fn(),
}));

const actionsToEngineToolsMock = vi.hoisted(() => vi.fn(() => []));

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
  actionsToEngineTools: actionsToEngineToolsMock,
  getOwnerActiveApiKey: vi.fn(async () => "test-api-key"),
  resolveOwnerEngineApiKey: vi.fn(async () => ({
    apiKey: undefined,
    apiKeyEnvVar: undefined,
  })),
  runAgentLoop: runAgentLoopMock,
  filterInitialEngineTools: fakeFilterInitialEngineTools,
}));

vi.mock("../agent/run-manager.js", () => ({
  resolveRunSoftTimeoutMs: vi.fn(() => 0),
  resolveBackgroundAutomationSoftTimeoutMs: vi.fn(() => 0),
  resolveBackgroundRunHardTimeoutMs: vi.fn(() => 10 * 60_000),
  startRun: startRunMock,
}));

vi.mock("../usage/store.js", () => ({
  recordUsage: recordUsageMock,
}));

vi.mock("./remote-execution.js", () => ({
  dispatchRemoteAutomation: dispatchRemoteAutomationMock,
  finishRemoteAutomationHistory: finishRemoteAutomationHistoryMock,
  getRemoteAutomationStatus: getRemoteAutomationStatusMock,
}));

const recordAutomationSchedulerHealthMock = vi.hoisted(() =>
  vi.fn(async () => undefined),
);

vi.mock("./scheduler-health.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./scheduler-health.js")>();
  return {
    ...actual,
    recordAutomationSchedulerHealth: recordAutomationSchedulerHealthMock,
  };
});

vi.mock("../integrations/adapters/index.js", () => ({
  getDefaultAdapter: () => ({
    formatAgentResponse: (text: string) => ({ text, platformContext: {} }),
    sendMessageToTarget: sendMessageToTargetMock,
  }),
}));

vi.mock("../server/onboarding-html.js", () => ({
  getOnboardingHtml: vi.fn(),
  getResetPasswordHtml: vi.fn(),
}));

vi.mock(import("../db/client.js"), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getDbExec: () => actual.getScopedDbExec() ?? getDbExecMock(),
  };
});

const testEngine = {
  name: "test",
  defaultModel: "test-model",
  supportedModels: ["test-model"],
} as any;

/** The built-in user table holds accounts, just not this owner. */
function mockOwnerMissing() {
  dbExecuteMock.mockImplementation(async (query: { sql?: string }) => ({
    rows: query.sql?.includes('FROM "user" LIMIT 1') ? [{ "1": 1 }] : [],
    rowsAffected: 1,
  }));
}

describe("processRecurringJobs", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    vi.clearAllMocks();
    mockBackgroundExecutionJournal();
    getCurrentTurnRunEventsForThreadMock.mockImplementation(
      async (threadId: string, turnId?: string) =>
        startRunMock.mock.results.flatMap((result, index) => {
          if (result.type !== "return") return [];
          const run = result.value as {
            runId: string;
            threadId: string;
            turnId?: string;
            events?: Array<{
              seq: number;
              event: CurrentTurnRunEvent["event"];
            }>;
          };
          const options = startRunMock.mock.calls[index]?.[4] as
            | { turnId?: string }
            | undefined;
          const runTurnId = run.turnId ?? options?.turnId ?? run.runId;
          if (
            run.threadId !== threadId ||
            (turnId !== undefined && runTurnId !== turnId)
          ) {
            return [];
          }
          return (run.events ?? []).map(({ seq, event }) => ({
            runId: run.runId,
            seq,
            event,
          }));
        }),
    );
    dbExecuteMock.mockResolvedValue({ rows: [{ "1": 1 }], rowsAffected: 1 });
    getDbExecMock.mockReturnValue({
      execute: dbExecuteMock,
      transaction: async (
        fn: (tx: { execute: typeof dbExecuteMock }) => Promise<unknown>,
      ) => fn({ execute: dbExecuteMock }),
    });
    resourceListAllOwnersMock.mockResolvedValue([
      {
        id: "resource-1",
        owner: "alice+jobs@agent-native.test",
        path: "jobs/daily-report.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: alice+jobs@agent-native.test
---

Summarize the inbox.`,
      },
    ]);
    resourcePutMock.mockResolvedValue(undefined);
    resourcePutIfCurrentMock.mockImplementation(
      async (input: { owner: string; path: string; content: string }) => {
        await resourcePutMock(input.owner, input.path, input.content);
        return { id: input.owner + input.path };
      },
    );
    resourceGetByPathMock.mockImplementation(
      async (owner: string, path: string) => {
        const latestListCall = resourceListAllOwnersMock.mock.results.at(-1);
        const listedResources = latestListCall?.value
          ? await latestListCall.value
          : [];
        const listed = listedResources.find(
          (resource: { owner: string; path: string }) =>
            resource.owner === owner && resource.path === path,
        );
        const written = resourcePutMock.mock.calls
          .filter((call) => call[0] === owner && call[1] === path)
          .at(-1);
        return written
          ? {
              id: listed?.id ?? "resource-1",
              owner,
              path,
              content: written[2],
            }
          : (listed ?? null);
      },
    );
    createThreadMock.mockResolvedValue({ id: "thread-1" });
    runAgentLoopMock.mockResolvedValue({
      inputTokens: 100,
      outputTokens: 25,
      cacheReadTokens: 10,
      cacheWriteTokens: 5,
      model: "test-model",
    });
    runAgentLoopWrapperMock.mockImplementation((opts: unknown) =>
      runAgentLoopMock(opts),
    );
    startRunMock.mockImplementation(
      (
        runId: string,
        threadId: string,
        runFn: (
          send: (event: unknown) => void,
          signal: AbortSignal,
          control: RunChunkControl,
        ) => Promise<void>,
        onComplete?: (run: { status: string }) => void | Promise<void>,
        options?: { turnId?: string },
      ) => {
        const abort = new AbortController();
        const activeRun = {
          runId,
          threadId,
          turnId: options?.turnId ?? runId,
          status: "running",
          abort,
          finalized: Promise.resolve(),
          events: [
            {
              seq: 0,
              event: {
                type: "tool_done",
                tool: "send-notification",
                result: "Sent",
                completedSideEffect: true,
              },
            },
          ],
        };
        activeRun.finalized = Promise.resolve().then(async () => {
          try {
            await runFn(
              vi.fn(),
              abort.signal,
              createRunChunkControl(abort.signal),
            );
            activeRun.status = "completed";
          } catch {
            activeRun.status = "errored";
          }
          await onComplete?.(activeRun);
        });
        return activeRun;
      },
    );
    recordUsageMock.mockResolvedValue(undefined);
    dispatchRemoteAutomationMock.mockResolvedValue({
      command: { id: "remote-command-1" },
    });
    finishRemoteAutomationHistoryMock.mockResolvedValue(undefined);
    getRemoteAutomationStatusMock.mockResolvedValue({ state: "not-remote" });
  });

  it("queues a host-targeted run without invoking the local agent loop", async () => {
    const resource = {
      id: "resource-remote",
      owner: "alice+jobs@agent-native.test",
      path: "jobs/nightly.md",
      content: `---
schedule: "0 * * * *"
enabled: true
createdBy: alice+jobs@agent-native.test
executionHostId: remote-device-laptop
executionEngine: claude-cli

---

Inspect the workspace.`,
    };
    resourceGetByPathMock.mockResolvedValueOnce(resource);

    const result = await runJobNow(resource.owner, "nightly", {
      getActions: vi.fn(async () => ({})),
      getSystemPrompt: vi.fn(async () => ""),
      apiKey: "test-api-key",
    });

    expect(result).toEqual({ status: "success", runId: "remote-command-1" });
    expect(dispatchRemoteAutomationMock).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerEmail: resource.owner,
        meta: expect.objectContaining({
          executionHostId: "remote-device-laptop",
          executionEngine: "claude-cli",
        }),
        advanceSchedule: false,
      }),
    );
    expect(runAgentLoopMock).not.toHaveBeenCalled();
  });

  it.each([
    { state: "completed", enabled: true, lastStatus: "success" },
    { state: "failed", enabled: false, lastStatus: "error" },
  ] as const)(
    "reconciles a paused job's remote 'Run now' ($state) instead of leaving it running",
    async ({ state, enabled, lastStatus }) => {
      getRemoteAutomationStatusMock.mockResolvedValue({ state });
      resourceListAllOwnersMock.mockResolvedValue([
        {
          id: "resource-paused-remote",
          owner: "alice+jobs@agent-native.test",
          path: "jobs/paused-remote.md",
          content: `---
schedule: "0 * * * *"
enabled: false
createdBy: alice+jobs@agent-native.test
executionHostId: remote-device-laptop
remoteCommandId: remote-command-1
remoteAdvanceSchedule: false
lastStatus: running
lastRun: "${new Date().toISOString()}"
lastErrorCode: "missing_tools"
consecutiveFailures: 3
pausedReason: "missing_tools"
---

Inspect the workspace.`,
        },
      ]);

      await processRecurringJobs({
        getActions: () => ({}),
        getSystemPrompt: async () => "system",
        engine: testEngine,
      });

      expect(getRemoteAutomationStatusMock).toHaveBeenCalledOnce();
      const content: string = resourcePutMock.mock.calls.at(-1)![2];
      const { meta } = parseJobResource(content);
      expect(meta.lastStatus).toBe(lastStatus);
      expect(meta.enabled).toBe(enabled);
      // A manual run never moves the streak, whichever way it ends.
      expect(meta.consecutiveFailures).toBe(enabled ? undefined : 3);
    },
  );

  it("disables an automation whose end date has passed instead of running it", async () => {
    resourceListAllOwnersMock.mockResolvedValue([
      {
        id: "resource-expired",
        owner: "alice+jobs@agent-native.test",
        path: "jobs/expired-digest.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
expiresAt: "2026-01-01T00:00:00.000Z"
createdBy: alice+jobs@agent-native.test
---

Summarize the inbox.`,
      },
    ]);

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
    });

    expect(startRunMock).not.toHaveBeenCalled();
    const content: string = resourcePutMock.mock.calls.at(-1)![2];
    const { meta } = parseJobResource(content);
    expect(meta.enabled).toBe(false);
    expect(meta.nextRun).toBeUndefined();
  });

  it("does not manually overlap an active automation", async () => {
    const resource = {
      id: "resource-running",
      owner: "alice+jobs@agent-native.test",
      path: "jobs/daily-report.md",
      updatedAt: "2026-08-04T00:00:00.000Z",
      content: `---
schedule: "* * * * *"
enabled: true
createdBy: alice+jobs@agent-native.test
lastRun: "${new Date().toISOString()}"
lastStatus: running
---

Summarize the inbox.`,
    };
    resourceGetByPathMock.mockResolvedValueOnce(resource);

    const result = await runJobNow(resource.owner, "daily-report", {
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(result).toEqual({
      status: "skipped",
      error: "The automation is already running.",
    });
    expect(resourcePutIfCurrentMock).not.toHaveBeenCalled();
    expect(runAgentLoopMock).not.toHaveBeenCalled();
  });

  it("executes a manual automation through run-now", async () => {
    const manualResource = {
      id: "manual-run-now",
      owner: "alice+jobs@agent-native.test",
      path: "jobs/on-demand-report.md",
      content: `---
schedule: ""
enabled: true
triggerType: manual
mode: agentic
createdBy: alice+jobs@agent-native.test
---

Build the report.`,
    };
    resourceListAllOwnersMock.mockResolvedValue([manualResource]);
    resourceGetByPathMock.mockResolvedValueOnce(manualResource);

    const result = await runJobNow(manualResource.owner, "on-demand-report", {
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(result).toMatchObject({ status: "success" });
    expect(createThreadMock).toHaveBeenCalledWith(
      manualResource.owner,
      expect.objectContaining({
        title: expect.stringContaining("Automation:"),
      }),
    );
    expect(runAgentLoopMock).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: [
          expect.objectContaining({
            content: [
              expect.objectContaining({
                text: expect.stringContaining("[Manual Automation Run:"),
              }),
            ],
          }),
        ],
      }),
    );
  });

  it("never acquires a manual automation even with stale schedule metadata", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "manual-automation",
        owner: "alice+jobs@agent-native.test",
        path: "jobs/on-demand-report.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
triggerType: manual
mode: agentic
createdBy: alice+jobs@agent-native.test
---

Build the report.`,
      },
    ]);

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(resourcePutIfCurrentMock).not.toHaveBeenCalled();
    expect(createThreadMock).not.toHaveBeenCalled();
    expect(runAgentLoopMock).not.toHaveBeenCalled();
  });

  it("clears a stale pause without clearing an active run marker", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-stale-pause",
        owner: "alice+jobs@agent-native.test",
        path: "jobs/stale-pause.md",
        content: `---
schedule: "* * * * *"
enabled: true
createdBy: alice+jobs@agent-native.test
lastStatus: running
lastRun: "${new Date().toISOString()}"
lastErrorCode: "missing_credentials"
consecutiveFailures: 3
pausedReason: "missing_credentials"
pausedAt: "2026-10-01T00:00:00.000Z"
---

Summarize the inbox.`,
      },
    ]);

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(resourcePutIfCurrentMock).toHaveBeenCalledOnce();
    expect(createThreadMock).not.toHaveBeenCalled();
    expect(runAgentLoopMock).not.toHaveBeenCalled();
    expect(runAgentLoopMock).not.toHaveBeenCalled();
    const content: string = resourcePutMock.mock.calls.at(-1)![2];
    const { meta } = parseJobResource(content);
    expect(meta.enabled).toBe(true);
    expect(meta.pausedReason).toBeUndefined();
    expect(meta.pausedAt).toBeUndefined();
    expect(meta.lastStatus).toBe("running");
    expect(meta.lastErrorCode).toBe("missing_credentials");
    expect(meta.consecutiveFailures).toBe(3);
  });

  it("seeds a scheduled automation without dropping its automation metadata", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-scheduled-automation",
        owner: "alice+jobs@agent-native.test",
        path: "jobs/calendar-digest.md",
        content: buildTriggerContent(
          {
            schedule: "0 9 * * 1-5",
            enabled: true,
            triggerType: "schedule",
            condition: 'only when the calendar says "busy"',
            mode: "agentic",
            domain: "calendar",
            delegatedPolicyId: "calendar-safe:v1",
            createdBy: "alice+jobs@agent-native.test",
            orgId: "org-1",
            appId: "calendar",
            runAs: "creator",
            originScopeId: "scope-1",
            deliveryPlatform: "slack",
            deliveryDestination: "C012345",
            deliveryThreadRef: "1785343277.030909",
            deliveryTenantId: "T012345",
            model: "test-model",
            mcpTools: ["mcp__calendar__list_events"],
          },
          "Send the calendar digest.",
        ),
      },
    ]);

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
      appId: "calendar",
    });

    expect(resourcePutMock).toHaveBeenCalledOnce();
    const persistedContent: string = resourcePutMock.mock.calls[0][2];
    expect(classifyJobResource(persistedContent)).toEqual({
      kind: "automation",
      hasExplicitTriggerType: true,
      triggerType: "schedule",
    });
    const { meta, body } = parseTriggerFrontmatter(persistedContent);
    expect(meta).toMatchObject({
      schedule: "0 9 * * 1-5",
      enabled: true,
      triggerType: "schedule",
      condition: 'only when the calendar says "busy"',
      mode: "agentic",
      domain: "calendar",
      delegatedPolicyId: "calendar-safe:v1",
      createdBy: "alice+jobs@agent-native.test",
      orgId: "org-1",
      runAs: "creator",
      originScopeId: "scope-1",
      deliveryPlatform: "slack",
      deliveryDestination: "C012345",
      deliveryThreadRef: "1785343277.030909",
      deliveryTenantId: "T012345",
      model: "test-model",
      mcpTools: ["mcp__calendar__list_events"],
    });
    expect(meta.nextRun).toBeTruthy();
    expect(body).toBe("Send the calendar digest.");
    expect(createThreadMock).not.toHaveBeenCalled();
  });

  it("does not execute an automation owned by another app", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-calendar-automation",
        owner: "__organization__:org-1",
        path: "jobs/calendar-digest.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
triggerType: schedule
appId: calendar
createdBy: alice+jobs@agent-native.test
orgId: org-1
runAs: creator
---

Send the calendar digest.`,
      },
    ]);

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
      appId: "factory",
    });

    expect(runAgentLoopMock).not.toHaveBeenCalled();
    expect(resourcePutMock).not.toHaveBeenCalled();
  });

  it("does not claim an organization job whose app owner is missing", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-unscoped-organization-job",
        owner: "__organization__:org-1",
        path: "jobs/factory-slack-feedback.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: alice+jobs@agent-native.test
orgId: org-1
runAs: creator
---

Process the feedback.`,
      },
    ]);

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
      appId: "mail",
    });

    expect(runAgentLoopMock).not.toHaveBeenCalled();
    expect(resourcePutMock).not.toHaveBeenCalled();
  });

  it("claims a recovered factory-folder org job that lost appId", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-recovered-factory-job",
        owner: "__organization__:org-1",
        path: "jobs/factories/demo-factory/factory-slack-feedback.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: alice+jobs@agent-native.test
orgId: org-1
runAs: creator
---

Process the feedback.`,
      },
    ]);

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
      appId: "factory",
    });

    expect(resourcePutMock).toHaveBeenCalled();
    expect(resourcePutMock.mock.calls[0]?.[1]).toBe(
      "jobs/factories/demo-factory/factory-slack-feedback.md",
    );
  });

  describe("jobs under an additional app id", () => {
    const jobAt = (path: string, appId: string) => ({
      id: `resource-${appId}`,
      owner: "__organization__:org-1",
      path,
      content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
triggerType: schedule
domain: factory
appId: ${appId}
createdBy: alice+jobs@agent-native.test
orgId: org-1
runAs: creator
---

Process the feedback.`,
    });
    const workflowPath =
      "jobs/factories/demo-factory/workflow-digest-1a2b3c4d.md";
    const agentPath = "jobs/factories/demo-factory/factory-pr-governance.md";
    const deps = {
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
      appId: "factory",
    };

    it("runs a job under a listed app id beside the scheduler's own", async () => {
      resourceListAllOwnersMock.mockResolvedValueOnce([
        jobAt(workflowPath, "factory-workflows"),
        jobAt(agentPath, "factory"),
      ]);

      await processRecurringJobs({
        ...deps,
        additionalJobAppIds: ["factory-workflows"],
      });

      expect(
        new Set(resourcePutMock.mock.calls.map((call) => call[1])),
      ).toEqual(new Set([workflowPath, agentPath]));
    });

    it("leaves a job under an unlisted app id alone", async () => {
      resourceListAllOwnersMock.mockResolvedValueOnce([
        jobAt(workflowPath, "factory-workflows"),
        jobAt(agentPath, "factory"),
      ]);

      await processRecurringJobs(deps);

      expect(resourcePutMock.mock.calls.map((call) => call[1])).toEqual([
        agentPath,
      ]);
    });
  });

  it("records scheduler health under the owner org for a recovered Factory job without orgId", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-recovered-factory-job-no-org",
        owner: "__organization__:org-1",
        path: "jobs/factories/demo-factory/factory-slack-feedback.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: alice+jobs@agent-native.test
runAs: creator
---

Process the feedback.`,
      },
    ]);

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
      appId: "factory",
    });

    expect(resourcePutMock).toHaveBeenCalled();
    expect(recordAutomationSchedulerHealthMock).toHaveBeenCalledWith(
      expect.objectContaining({
        appId: "factory",
        orgId: "org-1",
      }),
    );
  });

  it("does not claim a personal job on a Factory-looking path", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-personal-factory-path",
        owner: "alice+jobs@agent-native.test",
        path: "jobs/factories/demo-factory/factory-slack-feedback.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: alice+jobs@agent-native.test
orgId: org-1
runAs: creator
---

Process the feedback.`,
      },
    ]);

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
      appId: "factory",
    });

    expect(runAgentLoopMock).not.toHaveBeenCalled();
    expect(resourcePutMock).not.toHaveBeenCalled();
  });

  it("does not claim a Factory-path job whose orgId does not match its owner", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-mismatched-org",
        owner: "__organization__:org-1",
        path: "jobs/factories/demo-factory/factory-slack-feedback.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: alice+jobs@agent-native.test
orgId: org-2
runAs: creator
---

Process the feedback.`,
      },
    ]);

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
      appId: "factory",
    });

    expect(runAgentLoopMock).not.toHaveBeenCalled();
    expect(resourcePutMock).not.toHaveBeenCalled();
  });

  it("creates run history threads owned by the job user", async () => {
    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(createThreadMock).toHaveBeenCalledWith(
      "alice+jobs@agent-native.test",
      expect.objectContaining({
        title: expect.stringContaining("Job: daily-report"),
      }),
    );
    expect(runAgentLoopWrapperMock).toHaveBeenCalledWith(
      expect.objectContaining({
        actionCaller: "automation",
        automation: {
          triggerId: "resource-1",
          triggerName: "daily-report",
        },
      }),
      expect.any(Number),
      expect.any(Object),
      expect.objectContaining({
        flushEvents: expect.any(Function),
        beginChunk: expect.any(Function),
      }),
      expect.any(Function),
    );
  });

  it("runs an automation another instance created right after a tick that found none", async () => {
    const deps = {
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    };
    resourceListAllOwnersMock.mockResolvedValueOnce([]);
    await processRecurringJobs(deps);
    expect(createThreadMock).not.toHaveBeenCalled();

    // The new job (the default due one) was written elsewhere, so this
    // process saw no resource event for it.
    await processRecurringJobs(deps);

    expect(resourceListAllOwnersMock).toHaveBeenCalledTimes(2);
    expect(createThreadMock).toHaveBeenCalledWith(
      "alice+jobs@agent-native.test",
      expect.objectContaining({
        title: expect.stringContaining("Job: daily-report"),
      }),
    );
  });

  it("runs multiple due automations from one scan without serial starvation", async () => {
    let releaseFirst: () => void = () => {};
    const firstRunGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let runCount = 0;
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-first",
        owner: "__shared__",
        path: "jobs/first.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: __shared__
---

Run the first job.`,
      },
      {
        id: "resource-second",
        owner: "__shared__",
        path: "jobs/second.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: __shared__
---

Run the second job.`,
      },
    ]);
    runAgentLoopWrapperMock.mockImplementation(async (opts) => {
      runCount += 1;
      opts.send({
        type: "tool_done",
        tool: "send-notification",
        result: "Sent",
        completedSideEffect: true,
      });
      if (runCount === 1) await firstRunGate;
      return {
        inputTokens: 100,
        outputTokens: 25,
        cacheReadTokens: 10,
        cacheWriteTokens: 5,
        model: "test-model",
      };
    });

    const scan = processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });
    let bothRunsStarted = false;
    try {
      await vi.waitFor(() => expect(runCount).toBe(2), { timeout: 1000 });
      bothRunsStarted = true;
    } finally {
      releaseFirst();
    }

    await scan;
    expect(bothRunsStarted).toBe(true);
    expect(runCount).toBe(2);
  });

  it("allows a later scheduler scan to run while an earlier job is active", async () => {
    let releaseFirst: () => void = () => {};
    const firstRunGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let resolveFirstStarted: () => void = () => {};
    const firstRunStarted = new Promise<void>((resolve) => {
      resolveFirstStarted = resolve;
    });
    let runCount = 0;
    resourceListAllOwnersMock
      .mockResolvedValueOnce([
        {
          id: "resource-first-scan",
          owner: "__shared__",
          path: "jobs/first-scan.md",
          content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: __shared__
---

Run the first scan job.`,
        },
      ])
      .mockResolvedValueOnce([
        {
          id: "resource-second-scan",
          owner: "__shared__",
          path: "jobs/second-scan.md",
          content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: __shared__
---

Run the second scan job.`,
        },
      ]);
    runAgentLoopWrapperMock.mockImplementation(async () => {
      runCount += 1;
      if (runCount === 1) {
        resolveFirstStarted();
        await firstRunGate;
      }
      return {
        inputTokens: 100,
        outputTokens: 25,
        cacheReadTokens: 10,
        cacheWriteTokens: 5,
        model: "test-model",
      };
    });

    const firstScan = processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });
    await firstRunStarted;

    const secondScan = processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });
    let laterRunStarted = false;
    try {
      await vi.waitFor(() => expect(runCount).toBe(2), { timeout: 1000 });
      laterRunStarted = true;
    } finally {
      releaseFirst();
    }

    await Promise.all([firstScan, secondScan]);
    expect(laterRunStarted).toBe(true);
    expect(runCount).toBe(2);
  });

  it("caps the number of scheduled automations active in one process", async () => {
    const resources = Array.from({ length: 9 }, (_, index) => ({
      id: `resource-cap-${index}`,
      owner: "__shared__",
      path: `jobs/cap-${index}.md`,
      content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: __shared__
---

Run capped job ${index}.`,
    }));
    resourceListAllOwnersMock.mockResolvedValueOnce(resources);
    let releaseJobs: () => void = () => {};
    const allJobsGate = new Promise<void>((resolve) => {
      releaseJobs = resolve;
    });
    let runCount = 0;
    runAgentLoopWrapperMock.mockImplementation(async () => {
      runCount += 1;
      await allJobsGate;
      return {
        inputTokens: 100,
        outputTokens: 25,
        cacheReadTokens: 10,
        cacheWriteTokens: 5,
        model: "test-model",
      };
    });

    const scan = processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });
    let capacityObserved = false;
    try {
      await vi.waitFor(() => expect(runCount).toBe(8), { timeout: 1000 });
      capacityObserved = true;
    } finally {
      releaseJobs();
    }

    await scan;
    expect(capacityObserved).toBe(true);
    expect(runCount).toBe(8);
  });

  it("does not let blocked jobs starve a later valid job", async () => {
    const resources = Array.from({ length: 9 }, (_, index) => {
      const owner =
        index < 8
          ? `blocked-${index}@agent-native.test`
          : "valid@agent-native.test";
      return {
        id: `resource-blocked-${index}`,
        owner,
        path: `jobs/blocked-${index}.md`,
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: ${owner}
---

Run job ${index}.`,
      };
    });
    resourceListAllOwnersMock.mockResolvedValueOnce(resources);
    dbExecuteMock.mockImplementation(
      async (query: { sql?: string; args?: unknown[] }) => {
        const email = query.args?.[0];
        if (
          query.sql?.includes('FROM "user"') &&
          typeof email === "string" &&
          email.startsWith("blocked-")
        ) {
          return { rows: [], rowsAffected: 0 };
        }
        return { rows: [{ "1": 1 }], rowsAffected: 1 };
      },
    );
    let runCount = 0;
    runAgentLoopWrapperMock.mockImplementation(async () => {
      runCount += 1;
      return {
        inputTokens: 100,
        outputTokens: 25,
        cacheReadTokens: 10,
        cacheWriteTokens: 5,
        model: "test-model",
      };
    });

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(runCount).toBe(1);
    // An owner who no longer exists is permanent: the job is disabled once,
    // with the typed reason, instead of being re-checked every cooldown.
    const disabled = resourcePutMock.mock.calls.filter((call) =>
      String(call[2]).includes('pausedReason: "owner_missing"'),
    );
    expect(disabled).toHaveLength(8);
    for (const call of disabled) {
      expect(String(call[2])).toContain("enabled: false");
      expect(String(call[2])).toContain("lastStatus: paused");
    }
    expect(
      resourcePutMock.mock.calls.some(
        (call) =>
          call[0] === "valid@agent-native.test" &&
          call[1] === "jobs/blocked-8.md",
      ),
    ).toBe(true);
  });

  it("keeps rotating past identity failures after their cooldown expires", async () => {
    const resources = Array.from({ length: 34 }, (_, index) => {
      const owner =
        index < 33
          ? `blocked-${index}@agent-native.test`
          : "valid@agent-native.test";
      return {
        id: `resource-rotate-${index}`,
        owner,
        path: `jobs/rotate-${index}.md`,
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: ${owner}
---

Run job ${index}.`,
      };
    });
    const contentByKey = new Map(
      resources.map((resource) => [
        `${resource.owner}:${resource.path}`,
        resource.content,
      ]),
    );
    resourceListAllOwnersMock.mockImplementation(async () =>
      resources.map((resource) => ({
        ...resource,
        content:
          contentByKey.get(`${resource.owner}:${resource.path}`) ??
          resource.content,
      })),
    );
    resourcePutMock.mockImplementation(
      async (owner: string, path: string, content: string) => {
        contentByKey.set(`${owner}:${path}`, content);
      },
    );
    // The owner lookup itself fails (not "the owner is gone"), so these jobs
    // stay enabled and are retried after the cooldown.
    dbExecuteMock.mockImplementation(
      async (query: { sql?: string; args?: unknown[] }) => {
        const email = query.args?.[0];
        if (
          query.sql?.includes('FROM "user"') &&
          typeof email === "string" &&
          email.startsWith("blocked-")
        ) {
          throw Object.assign(new Error("connection terminated"), {
            code: "08006",
          });
        }
        return { rows: [{ "1": 1 }], rowsAffected: 1 };
      },
    );
    let runCount = 0;
    runAgentLoopWrapperMock.mockImplementation(async () => {
      runCount += 1;
      return {
        inputTokens: 100,
        outputTokens: 25,
        cacheReadTokens: 10,
        cacheWriteTokens: 5,
        model: "test-model",
      };
    });

    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const start = Date.parse("2026-09-24T00:00:00.000Z");
      for (const [minute, expectedRuns] of [
        [0, 0],
        [1, 1],
        [5, 1],
        [6, 2],
      ]) {
        vi.setSystemTime(start + minute * 60_000);
        await processRecurringJobs({
          getActions: () => ({}),
          getSystemPrompt: async () => "system",
          engine: testEngine,
          model: "test-model",
        });
        expect(runCount, `completed runs after minute ${minute}`).toBe(
          expectedRuns,
        );
      }
    } finally {
      vi.useRealTimers();
    }

    expect(
      resourcePutMock.mock.calls.filter((call) =>
        String(call[2]).includes("lastStatus: error"),
      ),
    ).toHaveLength(66);
  });

  it("passes persisted MCP capabilities to the background action suppliers", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-mcp",
        owner: "alice+jobs@agent-native.test",
        path: "jobs/hourly-meeting-todos.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: alice+jobs@agent-native.test
mcpTools: ["mcp__meeting-notes__list_meetings"]
---

Import action items.`,
      },
    ]);
    const getActions = vi.fn(() => ({
      "mcp__meeting-notes__list_meetings": {
        tool: {
          description: "List meetings",
          parameters: { type: "object", properties: {} },
        },
        run: async () => "ok",
      },
    }));
    const getInitialToolNames = vi.fn(() => ["manage-jobs"]);

    await processRecurringJobs({
      getActions,
      getInitialToolNames,
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(getActions).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "hourly-meeting-todos",
        meta: expect.objectContaining({
          mcpTools: ["mcp__meeting-notes__list_meetings"],
        }),
      }),
    );
    expect(getInitialToolNames).toHaveBeenCalledWith(
      expect.objectContaining({
        meta: expect.objectContaining({
          mcpTools: ["mcp__meeting-notes__list_meetings"],
        }),
      }),
    );
  });

  it("defers framework-added tools behind tool-search on the first job request when an initial tool list is supplied", async () => {
    actionsToEngineToolsMock.mockImplementation(
      (actionsMap: Record<string, { tool: { description: string } }>) =>
        Object.keys(actionsMap).map((name) => ({
          name,
          description: actionsMap[name].tool.description,
          inputSchema: { type: "object", properties: {} },
        })),
    );
    const noopTool = (description: string) => ({
      tool: { description, parameters: { type: "object", properties: {} } },
      run: async () => "ok",
    });

    await processRecurringJobs({
      getActions: () => ({
        "template-job-action": noopTool("A job-relevant app action"),
        "list-integration-memory": noopTool("Framework addition"),
      }),
      getInitialToolNames: () => ["template-job-action"],
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(runAgentLoopMock).toHaveBeenCalledOnce();
    const call = runAgentLoopMock.mock.calls[0]?.[0];
    const firstRequestToolNames = call.tools
      .map((tool: { name: string }) => tool.name)
      .sort();
    const availableToolNames = call.availableTools
      .map((tool: { name: string }) => tool.name)
      .sort();

    expect(firstRequestToolNames).toEqual([
      "automation-no-op",
      "template-job-action",
      "tool-search",
    ]);
    expect(firstRequestToolNames).not.toContain("list-integration-memory");
    expect(availableToolNames).toEqual([
      "automation-no-op",
      "list-integration-memory",
      "template-job-action",
      "tool-search",
    ]);
  });

  it("keeps manage-jobs and manage-progress visible on the first request alongside the app's own actions (real plugin wiring shape)", async () => {
    actionsToEngineToolsMock.mockImplementation(
      (actionsMap: Record<string, { tool: { description: string } }>) =>
        Object.keys(actionsMap).map((name) => ({
          name,
          description: actionsMap[name].tool.description,
          inputSchema: { type: "object", properties: {} },
        })),
    );
    const noopTool = (description: string) => ({
      tool: { description, parameters: { type: "object", properties: {} } },
      run: async () => "ok",
    });

    await processRecurringJobs({
      getActions: () => ({
        "template-job-action": noopTool("A job-relevant app action"),
        "manage-jobs": noopTool("Create/list/update recurring jobs"),
        "manage-progress": noopTool("Track multi-step progress"),
        "manage-automations": noopTool("Framework addition — not taught"),
        "manage-notifications": noopTool("Framework addition — not taught"),
      }),
      getInitialToolNames: () => [
        "template-job-action",
        "manage-jobs",
        "manage-progress",
      ],
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(runAgentLoopMock).toHaveBeenCalledOnce();
    const call = runAgentLoopMock.mock.calls[0]?.[0];
    const firstRequestToolNames: string[] = call.tools
      .map((tool: { name: string }) => tool.name)
      .sort();

    expect(firstRequestToolNames).toEqual([
      "automation-no-op",
      "manage-jobs",
      "manage-progress",
      "template-job-action",
      "tool-search",
    ]);
    expect(firstRequestToolNames).not.toContain("manage-automations");
    expect(firstRequestToolNames).not.toContain("manage-notifications");
  });

  it("keeps every action visible on the first job request when no initial tool list is supplied (unchanged default)", async () => {
    actionsToEngineToolsMock.mockImplementation(
      (actionsMap: Record<string, { tool: { description: string } }>) =>
        Object.keys(actionsMap).map((name) => ({
          name,
          description: actionsMap[name].tool.description,
          inputSchema: { type: "object", properties: {} },
        })),
    );
    const noopTool = (description: string) => ({
      tool: { description, parameters: { type: "object", properties: {} } },
      run: async () => "ok",
    });

    await processRecurringJobs({
      getActions: () => ({
        "template-job-action": noopTool("A job-relevant app action"),
        "other-framework-action": noopTool("Some other action"),
      }),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(runAgentLoopMock).toHaveBeenCalledOnce();
    const call = runAgentLoopMock.mock.calls[0]?.[0];
    const firstRequestToolNames = call.tools
      .map((tool: { name: string }) => tool.name)
      .sort();
    expect(firstRequestToolNames).toEqual([
      "automation-no-op",
      "other-framework-action",
      "template-job-action",
    ]);
  });

  it("loads prompt resources for the effective run owner", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-1",
        owner: "__shared__",
        path: "jobs/shared-daily-report.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: alice+jobs@agent-native.test
runAs: creator
---

Summarize the inbox.`,
      },
    ]);
    const getSystemPrompt = vi.fn(async () => "system");

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt,
      engine: testEngine,
      model: "test-model",
    });

    expect(getSystemPrompt).toHaveBeenCalledWith(
      "alice+jobs@agent-native.test",
    );
  });

  it("does not publish job ownership through process.env", async () => {
    process.env.AGENT_USER_EMAIL = "stale@example.com";
    process.env.AGENT_ORG_ID = "stale-org";

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(process.env.AGENT_USER_EMAIL).toBe("stale@example.com");
    expect(process.env.AGENT_ORG_ID).toBe("stale-org");
  });

  it("records recurring job usage with job label and run ref", async () => {
    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
      appId: "mail",
    });

    expect(recordUsageMock).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerEmail: "alice+jobs@agent-native.test",
        inputTokens: 100,
        outputTokens: 25,
        cacheReadTokens: 10,
        cacheWriteTokens: 5,
        model: "test-model",
        label: "recurring-job:daily-report",
        app: "mail",
        refId: expect.stringMatching(/^job-daily-report-\d+-[a-z0-9]+$/),
      }),
    );
    expect(recordUsageMock.mock.calls[0]?.[0]).not.toHaveProperty("orgId");
  });

  it("charges a personal job's usage to the organization whose key paid", async () => {
    dbExecuteMock.mockImplementation(async (query: { sql?: string }) =>
      query.sql?.includes("FROM org_members")
        ? { rows: [{ org_id: "org-a" }], rowsAffected: 0 }
        : { rows: [{ "1": 1 }], rowsAffected: 1 },
    );
    const orgKeyEngine = { ...testEngine };
    tagEngineCredentialOrg(orgKeyEngine, "org-a");

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: orgKeyEngine,
      model: "test-model",
      appId: "mail",
    });

    expect(recordUsageMock).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerEmail: "alice+jobs@agent-native.test",
        orgId: "org-a",
        label: "recurring-job:daily-report",
      }),
    );
  });

  it("delivers a channel-bound routine through its managed adapter target", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-channel",
        owner: "alice+jobs@agent-native.test",
        path: "jobs/channel-digest.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: alice+jobs@agent-native.test
originScopeId: scope-1
deliveryPlatform: slack
deliveryDestination: C123
deliveryThreadRef: 123.456
deliveryTenantId: T123
---

Post the digest.`,
      },
    ]);
    startRunMock.mockImplementationOnce(
      (
        runId: string,
        threadId: string,
        runFn: (
          send: (event: unknown) => void,
          signal: AbortSignal,
          control: RunChunkControl,
        ) => Promise<void>,
        onComplete?: (run: any) => void | Promise<void>,
        options?: { turnId?: string },
      ) => {
        const abort = new AbortController();
        const turnId = options?.turnId ?? runId;
        const activeRun = {
          runId,
          threadId,
          turnId,
          status: "running",
          abort,
          finalized: Promise.resolve(),
        };
        activeRun.finalized = withMockExecutionFence(
          {
            threadId,
            turnId,
            runId,
            generation: "1",
          },
          async () => {
            await runFn(
              vi.fn(),
              abort.signal,
              createRunChunkControl(abort.signal),
            );
            activeRun.status = "completed";
            const events = [
              {
                seq: 0,
                event: {
                  type: "tool_done",
                  tool: "send-notification",
                  result: "Sent",
                  completedSideEffect: true,
                },
              },
              { seq: 1, event: { type: "text", text: "Digest ready" } },
            ];
            Object.assign(activeRun, { events });
            await onComplete?.({
              ...activeRun,
              events,
            });
          },
        );
        return activeRun;
      },
    );

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(startRunMock).toHaveBeenCalledOnce();
    expect(beginAgentExecutionStepMock).toHaveBeenCalledOnce();
    expect(sendMessageToTargetMock).toHaveBeenCalledWith(
      expect.objectContaining({ text: "Digest ready" }),
      {
        destination: "C123",
        threadRef: "123.456",
        tenantId: "T123",
      },
    );
  });

  it("marks the job run as background dispatch so the stale reaper uses the background window", async () => {
    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(startRunMock).toHaveBeenCalledOnce();
    expect(startRunMock.mock.calls[0][4]).toMatchObject({
      dispatchMode: "background",
    });
  });

  it("runs the job through the resume wrapper instead of calling runAgentLoop raw", async () => {
    runAgentLoopWrapperMock.mockImplementation(async () => ({
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      model: "test-model",
    }));

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(runAgentLoopWrapperMock).toHaveBeenCalledOnce();
    expect(runAgentLoopMock).not.toHaveBeenCalled();
  });

  it("records a run_timeout continuation boundary as an error and suppresses delivery", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-cutoff",
        owner: "alice+jobs@agent-native.test",
        path: "jobs/channel-digest.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: alice+jobs@agent-native.test
originScopeId: scope-1
deliveryPlatform: slack
deliveryDestination: C123
deliveryThreadRef: 123.456
deliveryTenantId: T123
---

Post the digest.`,
      },
    ]);
    startRunMock.mockImplementationOnce(
      (
        runId: string,
        threadId: string,
        runFn: (
          send: (event: unknown) => void,
          signal: AbortSignal,
          control: RunChunkControl,
        ) => Promise<void>,
        onComplete?: (run: any) => void | Promise<void>,
      ) => {
        const abort = new AbortController();
        const activeRun = {
          runId,
          threadId,
          turnId: runId,
          status: "running",
          abort,
          finalized: Promise.resolve(),
        };
        activeRun.finalized = Promise.resolve().then(async () => {
          await runFn(
            vi.fn(),
            abort.signal,
            createRunChunkControl(abort.signal),
          );
          activeRun.status = "completed";
          const events = [
            { seq: 0, event: { type: "text", text: "Half a digest" } },
            {
              seq: 1,
              event: { type: "auto_continue", reason: "run_timeout" },
            },
          ];
          Object.assign(activeRun, { events });
          await onComplete?.({
            ...activeRun,
            events,
          });
        });
        return activeRun;
      },
    );

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(sendMessageToTargetMock).not.toHaveBeenCalled();
    const putContent: string = resourcePutMock.mock.calls.at(-1)![2];
    expect(putContent).toContain("lastStatus: error");
    expect(putContent).toContain("run_timeout");
  });

  it("still records a job that resumed past a continuation boundary as a success", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-resumed",
        owner: "alice+jobs@agent-native.test",
        path: "jobs/channel-digest.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: alice+jobs@agent-native.test
originScopeId: scope-1
deliveryPlatform: slack
deliveryDestination: C123
deliveryThreadRef: 123.456
deliveryTenantId: T123
---

Post the digest.`,
      },
    ]);
    startRunMock.mockImplementationOnce(
      (
        runId: string,
        threadId: string,
        runFn: (
          send: (event: unknown) => void,
          signal: AbortSignal,
          control: RunChunkControl,
        ) => Promise<void>,
        onComplete?: (run: any) => void | Promise<void>,
        options?: { turnId?: string },
      ) => {
        const abort = new AbortController();
        const turnId = options?.turnId ?? runId;
        const activeRun = {
          runId,
          threadId,
          turnId,
          status: "running",
          abort,
          finalized: Promise.resolve(),
        };
        activeRun.finalized = withMockExecutionFence(
          {
            threadId,
            turnId,
            runId,
            generation: "1",
          },
          async () => {
            await runFn(
              vi.fn(),
              abort.signal,
              createRunChunkControl(abort.signal),
            );
            activeRun.status = "completed";
            const events = [
              {
                seq: 0,
                event: {
                  type: "auto_continue",
                  reason: "network_interrupted",
                },
              },
              {
                seq: 1,
                event: {
                  type: "tool_done",
                  tool: "send-notification",
                  result: "Sent",
                  completedSideEffect: true,
                },
              },
              { seq: 2, event: { type: "text", text: "Digest ready" } },
              { seq: 3, event: { type: "done" } },
            ];
            Object.assign(activeRun, { events });
            await onComplete?.({
              ...activeRun,
              events,
            });
          },
        );
        return activeRun;
      },
    );

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(sendMessageToTargetMock).toHaveBeenCalledOnce();
    const putContent: string = resourcePutMock.mock.calls.at(-1)![2];
    expect(putContent).toContain("lastStatus: success");
  });

  it("does not recreate a job deleted while it was running", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-doomed",
        owner: "alice+jobs@agent-native.test",
        path: "jobs/channel-digest.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: alice+jobs@agent-native.test
---

Post the digest.`,
      },
    ]);
    resourceGetByPathMock.mockResolvedValue(null);

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    const writesAfterStart = resourcePutMock.mock.calls.filter((call) =>
      String(call[2]).includes("lastStatus: success"),
    );
    expect(writesAfterStart).toHaveLength(0);
  });

  it("keeps a schedule edited mid-run instead of restoring the pre-run copy", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-edited",
        owner: "alice+jobs@agent-native.test",
        path: "jobs/channel-digest.md",
        content: `---
schedule: "0 8 * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: alice+jobs@agent-native.test
---

Post the digest.`,
      },
    ]);
    resourceGetByPathMock.mockImplementation(async () => {
      const running = parseJobResource(resourcePutMock.mock.calls[0]![2]).meta;
      return {
        id: "resource-edited",
        owner: "alice+jobs@agent-native.test",
        path: "jobs/channel-digest.md",
        content: `---
schedule: "0 21 * * *"
timezone: Asia/Tokyo
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: alice+jobs@agent-native.test
lastRun: ${running.lastRun}
lastHistoryId: ${running.lastHistoryId}
lastStatus: running
---

Post the revised digest.`,
      };
    });

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    const putContent: string = resourcePutMock.mock.calls.at(-1)![2];
    expect(putContent).toContain('schedule: "0 21 * * *"');
    expect(putContent).toContain("timezone: Asia/Tokyo");
    expect(putContent).toContain("Post the revised digest.");
    expect(putContent).toContain("lastStatus: success");
    expect(putContent).toContain('nextRun: "');
    expect(putContent).toMatch(/nextRun: "[\d-]+T12:00:00\.000Z"/);
  });

  it("resets a job stuck in lastStatus:running after 10+ minutes without executing it", async () => {
    const stuckLastRun = new Date(Date.now() - 11 * 60 * 1000).toISOString();

    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-stuck",
        owner: "alice+jobs@agent-native.test",
        path: "jobs/stuck-job.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: alice+jobs@agent-native.test
lastStatus: running
lastRun: ${stuckLastRun}
---

Do some work.`,
      },
    ]);

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(createThreadMock).not.toHaveBeenCalled();
    expect(runAgentLoopMock).not.toHaveBeenCalled();

    expect(resourcePutMock).toHaveBeenCalledOnce();
    const putCall = resourcePutMock.mock.calls[0][1];
    expect(putCall).toBe("jobs/stuck-job.md");
    const putContent: string = resourcePutMock.mock.calls[0][2];
    expect(putContent).toContain("lastStatus: error");
    expect(putContent).toContain("timed out or been recycled");
  });

  it("does not reset a job that has been running for less than 10 minutes", async () => {
    const recentLastRun = new Date(Date.now() - 2 * 60 * 1000).toISOString();

    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-running",
        owner: "alice+jobs@agent-native.test",
        path: "jobs/running-job.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: alice+jobs@agent-native.test
lastStatus: running
lastRun: ${recentLastRun}
---

Do some work.`,
      },
    ]);

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(createThreadMock).not.toHaveBeenCalled();
    expect(resourcePutMock).not.toHaveBeenCalled();
  });

  it("does not record a lastRun for a tick that never ran the job", async () => {
    mockOwnerMissing();
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-blocked",
        owner: "ghost@agent-native.test",
        path: "jobs/blocked-job.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: ghost@agent-native.test
---

Do some work.`,
      },
    ]);

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(runAgentLoopMock).not.toHaveBeenCalled();
    expect(createThreadMock).not.toHaveBeenCalled();
    expect(resourcePutMock).toHaveBeenCalledOnce();
    const content: string = resourcePutMock.mock.calls[0][2];
    expect(content).toContain("lastStatus: paused");
    expect(content).toContain("enabled: false");
    expect(content).toContain('pausedReason: "owner_missing"');
    expect(content).toContain('lastErrorCode: "owner_missing"');
    expect(content).toContain("no longer exists");
    expect(content).toContain("lastCheck:");
    expect(content).not.toContain("lastRun:");
  });

  it("stops rewriting a blocked job once its recent failure state is recorded", async () => {
    mockOwnerMissing();
    const blocked = {
      id: "resource-blocked",
      owner: "ghost@agent-native.test",
      path: "jobs/blocked-job.md",
      content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: ghost@agent-native.test
lastStatus: error
lastErrorCode: owner_missing
lastError: "user \\"ghost@agent-native.test\\" no longer exists"
lastCheck: "${new Date(Date.now() - 60_000).toISOString()}"
---

Do some work.`,
    };
    resourceListAllOwnersMock.mockResolvedValueOnce([blocked]);

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    });

    expect(runAgentLoopMock).not.toHaveBeenCalled();
    expect(resourcePutMock).not.toHaveBeenCalled();
  });

  it.each([
    { age: "recent", offset: -60_000, writes: 0 },
    { age: "expired", offset: -5 * 60_000, writes: 1 },
    { age: "missing", offset: undefined, writes: 1 },
  ])(
    "persists a repeated identity failure with a $age lastCheck only when needed",
    async ({ offset, writes }) => {
      mockOwnerMissing();
      const blocked = {
        id: "resource-blocked",
        owner: "ghost@agent-native.test",
        path: "jobs/blocked-job.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
createdBy: ghost@agent-native.test
lastStatus: error
lastErrorCode: owner_missing
lastError: "user \\"ghost@agent-native.test\\" no longer exists"
${offset === undefined ? "" : `lastCheck: "${new Date(Date.now() + offset).toISOString()}"`}
---

Do some work.`,
      };
      resourceGetByPathMock.mockResolvedValueOnce(blocked);

      const result = await runJobNow(blocked.owner, "blocked-job", {
        getActions: () => ({}),
        getSystemPrompt: async () => "system",
        engine: testEngine,
        model: "test-model",
      });

      expect(runAgentLoopMock).not.toHaveBeenCalled();
      expect(result.status).toBe("error");
      expect(resourcePutMock).toHaveBeenCalledTimes(writes);
      if (writes > 0) {
        const content: string = resourcePutMock.mock.calls[0][2];
        expect(content).toContain("lastCheck:");
        expect(content).not.toContain("lastRun:");
        expect(content).toContain('nextRun: "1970-01-01T00:00:00.000Z"');
      }
    },
  );

  it("patches claim and completion status without dropping application-owned frontmatter", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        id: "resource-factory-job",
        owner: "alice+jobs@agent-native.test",
        path: "jobs/factories/demo-factory/factory-slack-feedback.md",
        content: `---
schedule: "* * * * *"
nextRun: "1970-01-01T00:00:00.000Z"
enabled: true
triggerType: schedule
domain: factory
appId: factory
orgId: org-1
factoryId: demo-factory
displayName: Slack feedback
maxIterations: 32
createdBy: alice+jobs@agent-native.test
---

Observe Slack.`,
      },
    ]);

    await processRecurringJobs({
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
      appId: "factory",
    });

    expect(resourcePutMock.mock.calls.length).toBeGreaterThanOrEqual(2);
    for (const call of resourcePutMock.mock.calls) {
      const putContent: string = call[2];
      expect(putContent).toContain("triggerType: schedule");
      expect(putContent).toContain("domain: factory");
      expect(putContent).toContain("appId: factory");
      expect(putContent).toContain("factoryId: demo-factory");
      expect(putContent).toContain("displayName: Slack feedback");
      expect(putContent).toContain("maxIterations: 32");
      expect(putContent).toContain("Observe Slack.");
    }
    expect(resourcePutMock.mock.calls.at(-1)![2]).toContain(
      "lastStatus: success",
    );
  });

  describe("job runner", () => {
    const OWNER = "alice+jobs@agent-native.test";
    const deps = {
      getActions: () => ({}),
      getSystemPrompt: async () => "system",
      engine: testEngine,
      model: "test-model",
    };
    const DUE = "2026-10-12T08:00:00.000Z";
    const runnerJob = (
      extra = "",
      name = "wf",
      runner: string | null = "workflow",
    ) => ({
      id: `resource-${name}`,
      owner: OWNER,
      path: `jobs/${name}.md`,
      content: `---
schedule: "*/5 * * * *"
nextRun: "${DUE}"
enabled: true
${runner ? `runner: ${runner}\n` : ""}createdBy: ${OWNER}
${extra}---

Runs the saved workflow.`,
    });
    // Reads see the content the scheduler last wrote, under the job's own id.
    const serveJob = (resource: ReturnType<typeof runnerJob>) => {
      resourceListAllOwnersMock.mockResolvedValue([resource]);
      resourceGetByPathMock.mockImplementation(
        async (owner: string, path: string) => {
          const written = resourcePutMock.mock.calls
            .filter((call) => call[0] === owner && call[1] === path)
            .at(-1);
          return written ? { ...resource, content: written[2] } : resource;
        },
      );
    };
    const finalContent = (path: string): string =>
      resourcePutMock.mock.calls.filter((call) => call[1] === path).at(-1)![2];
    const historyFinishes = () =>
      dbExecuteMock.mock.calls
        .filter((call) =>
          String(call[0]?.sql ?? "").includes(
            "SET status = ?, finished_at = ?",
          ),
        )
        .map((call) => ({
          status: call[0].args[0],
          error: call[0].args[2],
          code: call[0].args[3],
        }));
    let disposers: Array<() => void> = [];

    beforeEach(() => {
      disposers.splice(0).forEach((dispose) => dispose());
    });
    afterEach(() => {
      vi.mocked(resolveBackgroundRunHardTimeoutMs).mockReturnValue(10 * 60_000);
    });

    it("runs the registered runner instead of the agent loop and settles history, outcome and schedule", async () => {
      let seen: JobRunnerContext | undefined;
      let identity: { email?: string; orgId?: string } = {};
      disposers.push(
        registerJobRunner("workflow", async (ctx) => {
          seen = ctx;
          identity = { email: getRequestUserEmail(), orgId: getRequestOrgId() };
          return { status: "success" };
        }),
      );
      serveJob(runnerJob());

      await processRecurringJobs(deps);

      expect(runAgentLoopMock).not.toHaveBeenCalled();
      expect(createThreadMock).not.toHaveBeenCalled();
      expect(seen).toMatchObject({
        name: "wf",
        path: "jobs/wf.md",
        ownerEmail: OWNER,
        manual: false,
        scheduledFor: DUE,
        actionAutomation: { triggerId: "resource-wf", triggerName: "wf" },
      });
      expect(seen!.historyId).toBe(seen!.meta.lastHistoryId);
      expect(seen!.hardDeadlineAt - seen!.deadlineAt).toBe(20_000);
      expect(seen!.signal.aborted).toBe(false);
      expect(identity).toEqual({ email: OWNER, orgId: undefined });
      expect(historyFinishes()).toEqual([
        { status: "success", error: null, code: null },
      ]);
      const content = finalContent("jobs/wf.md");
      const { meta } = parseJobResource(content);
      expect(meta.lastStatus).toBe("success");
      expect(meta.runner).toBe("workflow");
      expect(new Date(meta.nextRun!).getTime()).toBeGreaterThan(Date.now());
    });

    it("keeps a thrown error's errorCode on the history row and the job, and starts the streak", async () => {
      disposers.push(
        registerJobRunner("workflow", async () => {
          throw Object.assign(new Error("Slack token missing"), {
            errorCode: "workflow_connection_missing",
          });
        }),
      );
      serveJob(runnerJob());

      await processRecurringJobs(deps);

      expect(historyFinishes()).toEqual([
        {
          status: "error",
          error: expect.stringContaining("Slack token missing"),
          code: "workflow_connection_missing",
        },
      ]);
      const { meta } = parseJobResource(finalContent("jobs/wf.md"));
      expect(meta).toMatchObject({
        lastStatus: "error",
        lastErrorCode: "workflow_connection_missing",
        consecutiveFailures: 1,
        enabled: true,
      });
    });

    it("keeps the history retryable while predecessor projection is deferred", async () => {
      const deferred = new AutomationRecoveryProjectionDeferredError(
        "predecessor-run",
      );
      disposers.push(
        registerJobRunner("workflow", async () => {
          throw deferred;
        }),
      );
      serveJob(runnerJob());

      await expect(runJobNow(OWNER, "wf", deps)).rejects.toBe(deferred);

      expect(historyFinishes()).toHaveLength(0);
    });

    it("pauses the job on the fifth consecutive failure and says so on the history row", async () => {
      disposers.push(
        registerJobRunner("workflow", async () => {
          throw Object.assign(new Error("boom"), {
            errorCode: "workflow_failed",
          });
        }),
      );
      serveJob(
        runnerJob("lastErrorCode: workflow_failed\nconsecutiveFailures: 4\n"),
      );

      await processRecurringJobs(deps);

      const { meta } = parseJobResource(finalContent("jobs/wf.md"));
      expect(meta).toMatchObject({
        enabled: false,
        lastStatus: "paused",
        pausedReason: "workflow_failed",
      });
      expect(historyFinishes()[0]!.error).toMatch(
        /^Paused after 5 consecutive/,
      );
    });

    it("fails an unregistered runner id loudly instead of running the stub body as a prompt", async () => {
      serveJob(runnerJob("", "ghost", "ghost"));

      await processRecurringJobs(deps);

      expect(runAgentLoopMock).not.toHaveBeenCalled();
      expect(createThreadMock).not.toHaveBeenCalled();
      expect(historyFinishes()[0]).toMatchObject({
        status: "error",
        code: "job_runner_unavailable",
      });
      expect(
        parseJobResource(finalContent("jobs/ghost.md")).meta,
      ).toMatchObject({
        lastStatus: "error",
        lastErrorCode: "job_runner_unavailable",
      });
    });

    it("refuses a runner job that also names an execution host, without dispatching or running", async () => {
      const runner = vi.fn(async () => ({ status: "success" as const }));
      disposers.push(registerJobRunner("workflow", runner));
      serveJob(runnerJob("executionHostId: remote-device-laptop\n"));

      await processRecurringJobs(deps);

      expect(dispatchRemoteAutomationMock).not.toHaveBeenCalled();
      expect(runner).not.toHaveBeenCalled();
      expect(runAgentLoopMock).not.toHaveBeenCalled();
      expect(historyFinishes()[0]).toMatchObject({
        status: "error",
        code: "config_invalid",
      });
    });

    it("records a tick with nothing due as skipped with its reason and still advances the schedule", async () => {
      disposers.push(
        registerJobRunner("workflow", async () => ({
          status: "skipped",
          reason: "nothing due",
        })),
      );
      serveJob(runnerJob());

      await processRecurringJobs(deps);

      expect(historyFinishes()).toEqual([
        { status: "skipped", error: "nothing due", code: null },
      ]);
      const { meta } = parseJobResource(finalContent("jobs/wf.md"));
      expect(meta).toMatchObject({
        lastStatus: "skipped",
        lastError: "nothing due",
      });
      expect(new Date(meta.nextRun!).getTime()).toBeGreaterThan(Date.now());
    });

    it("hands a manual run to the runner with manual=true and no scheduledFor, and never moves the schedule or the streak", async () => {
      let seen: JobRunnerContext | undefined;
      disposers.push(
        registerJobRunner("workflow", async (ctx) => {
          seen = ctx;
          throw Object.assign(new Error("manual boom"), {
            errorCode: "workflow_failed",
          });
        }),
      );
      serveJob(runnerJob());

      const result = await runJobNow(OWNER, "wf", deps);

      expect(result.status).toBe("error");
      expect(seen).toMatchObject({ manual: true, scheduledFor: null });
      const { meta } = parseJobResource(finalContent("jobs/wf.md"));
      expect(meta.lastStatus).toBe("error");
      expect(meta.lastErrorCode).toBe("workflow_failed");
      expect(meta.consecutiveFailures).toBeUndefined();
      expect(meta.nextRun).toBe(DUE);
    });

    it("aborts the runner's signal at the hard deadline and records a timeout", async () => {
      vi.mocked(resolveBackgroundRunHardTimeoutMs).mockReturnValue(60);
      let aborted = false;
      disposers.push(
        registerJobRunner(
          "workflow",
          (ctx) =>
            new Promise(() => {
              ctx.signal.addEventListener("abort", () => {
                aborted = true;
              });
            }),
        ),
      );
      serveJob(runnerJob());

      await processRecurringJobs(deps);

      expect(aborted).toBe(true);
      expect(historyFinishes()).toHaveLength(1);
      expect(historyFinishes()[0]).toMatchObject({
        status: "error",
        code: "background_automation_hard_timeout",
      });
    });

    it("leaves a job without a runner on the agent loop", async () => {
      const runner = vi.fn(async () => ({ status: "success" as const }));
      disposers.push(registerJobRunner("workflow", runner));
      serveJob(runnerJob("", "plain", null));

      await processRecurringJobs(deps);

      expect(runner).not.toHaveBeenCalled();
      expect(runAgentLoopMock).toHaveBeenCalledTimes(1);
      expect(createThreadMock).toHaveBeenCalledTimes(1);
    });

    it("does not reconcile a running runner job against a remote host", async () => {
      const runner = vi.fn(async () => ({ status: "success" as const }));
      disposers.push(registerJobRunner("workflow", runner));
      serveJob(
        runnerJob(
          `executionHostId: remote-device-laptop\nlastStatus: running\nlastRun: "${new Date().toISOString()}"\nlastHistoryId: history-1\n`,
        ),
      );

      await processRecurringJobs(deps);

      expect(getRemoteAutomationStatusMock).not.toHaveBeenCalled();
      expect(finishRemoteAutomationHistoryMock).not.toHaveBeenCalled();
    });
  });
});

describe("nextRecurringJobWakeAt", () => {
  const now = Date.parse("2026-11-20T12:00:00.000Z");
  const job = (path: string, frontmatter: string) => ({
    id: `resource-${path}`,
    owner: "alice+jobs@agent-native.test",
    path,
    content: `---
${frontmatter.trim()}
appId: calendar
---

Send the digest.`,
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("answers the earliest enabled scheduled run of this app", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      job(
        "jobs/hourly.md",
        `schedule: "0 * * * *"
nextRun: "2026-11-20T13:00:00.000Z"
enabled: true
triggerType: schedule`,
      ),
      job(
        "jobs/morning.md",
        `schedule: "0 9 * * *"
nextRun: "2026-11-21T09:00:00.000Z"
enabled: true`,
      ),
      job(
        "jobs/disabled.md",
        `schedule: "* * * * *"
nextRun: "2026-11-20T12:01:00.000Z"
enabled: false`,
      ),
      job(
        "jobs/on-event.md",
        `schedule: "* * * * *"
nextRun: "2026-11-20T12:01:00.000Z"
enabled: true
triggerType: event`,
      ),
      {
        ...job(
          "jobs/other-app.md",
          `schedule: "* * * * *"
nextRun: "2026-11-20T12:01:00.000Z"
enabled: true`,
        ),
        content: `---
schedule: "* * * * *"
nextRun: "2026-11-20T12:01:00.000Z"
enabled: true
appId: mail
---

Other app.`,
      },
    ]);

    await expect(
      nextRecurringJobWakeAt({ appId: "calendar" }, now),
    ).resolves.toBe(Date.parse("2026-11-20T13:00:00.000Z"));
  });

  it("answers null when no automation is scheduled", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      job(
        "jobs/disabled.md",
        `schedule: "* * * * *"
nextRun: "2026-11-20T12:01:00.000Z"
enabled: false`,
      ),
    ]);

    await expect(
      nextRecurringJobWakeAt({ appId: "calendar" }, now),
    ).resolves.toBeNull();
  });

  it.each([
    [
      "a run is in flight",
      `schedule: "0 9 * * *"
nextRun: "2026-11-21T09:00:00.000Z"
enabled: true
lastStatus: running`,
    ],
    [
      "a run is due",
      `schedule: "0 9 * * *"
nextRun: "2026-11-20T11:59:00.000Z"
enabled: true`,
    ],
    [
      "a new automation has no next run yet",
      `schedule: "0 9 * * *"
enabled: true`,
    ],
    [
      "a next run does not parse",
      `schedule: "0 9 * * *"
nextRun: "not a date"
enabled: true`,
    ],
    [
      "an automation's end date has passed",
      `schedule: "0 9 * * *"
nextRun: "2026-11-21T09:00:00.000Z"
expiresAt: "2026-11-20T11:00:00.000Z"
enabled: true`,
    ],
  ])("answers now when %s", async (_case, frontmatter) => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      job("jobs/morning.md", frontmatter),
    ]);

    await expect(
      nextRecurringJobWakeAt({ appId: "calendar" }, now),
    ).resolves.toBe(now);
  });

  it("wakes for a transient pause's probe, not a missing-credential recheck", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      job(
        "jobs/rate-limited.md",
        `schedule: "0 9 * * *"
nextRun: "2026-11-21T09:00:00.000Z"
enabled: false
pausedReason: "http_429"
pausedAt: "2026-11-20T11:00:00.000Z"
consecutiveFailures: 5`,
      ),
      job(
        "jobs/no-key.md",
        `schedule: "0 9 * * *"
nextRun: "2026-11-21T09:00:00.000Z"
enabled: false
pausedReason: "missing_credentials"
lastCheck: "2026-11-20T11:50:00.000Z"`,
      ),
      job(
        "jobs/owner-gone.md",
        `schedule: "0 9 * * *"
nextRun: "2026-11-21T09:00:00.000Z"
enabled: false
pausedReason: "owner_missing"`,
      ),
    ]);

    await expect(
      nextRecurringJobWakeAt({ appId: "calendar" }, now),
    ).resolves.toBe(Date.parse("2026-11-20T15:00:00.000Z"));
  });

  it("answers now for a transient pause whose probe is due", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      job(
        "jobs/rate-limited.md",
        `schedule: "0 9 * * *"
nextRun: "2026-11-21T09:00:00.000Z"
enabled: false
pausedReason: "http_429"
pausedAt: "2026-11-20T07:00:00.000Z"
consecutiveFailures: 5`,
      ),
    ]);

    await expect(
      nextRecurringJobWakeAt({ appId: "calendar" }, now),
    ).resolves.toBe(now);
  });

  it("wakes at an end date that comes before the next run", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      job(
        "jobs/morning.md",
        `schedule: "0 9 * * *"
nextRun: "2026-11-21T09:00:00.000Z"
expiresAt: "2026-11-20T18:00:00.000Z"
enabled: true`,
      ),
    ]);

    await expect(
      nextRecurringJobWakeAt({ appId: "calendar" }, now),
    ).resolves.toBe(Date.parse("2026-11-20T18:00:00.000Z"));
  });

  it("wakes immediately to pause scheduled jobs with missing instructions", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      {
        ...job("jobs/empty.md", ""),
        content: `---
schedule: "0 9 * * *"
nextRun: "2026-11-20T11:00:00.000Z"
enabled: true
appId: calendar
---
`,
      },
      {
        ...job("jobs/empty-unparsable.md", ""),
        content: `---
schedule: "0 9 * * *"
nextRun: "not a date"
enabled: true
appId: calendar
---
`,
      },
    ]);

    await expect(
      nextRecurringJobWakeAt({ appId: "calendar" }, now),
    ).resolves.toBe(now);
  });

  it("waits until the identity failure retry is due", async () => {
    resourceListAllOwnersMock.mockResolvedValueOnce([
      job(
        "jobs/owner-gone.md",
        `schedule: "0 9 * * *"
nextRun: "2026-11-20T11:00:00.000Z"
enabled: true
lastStatus: error
lastErrorCode: owner_missing
lastError: The automation's owner no longer exists.
lastCheck: "2026-11-20T11:58:00.000Z"`,
      ),
    ]);

    await expect(
      nextRecurringJobWakeAt({ appId: "calendar" }, now),
    ).resolves.toBe(Date.parse("2026-11-20T12:03:00.000Z"));
  });
});
