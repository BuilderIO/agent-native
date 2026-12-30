import { AsyncResource } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";

import { PGlite } from "@electric-sql/pglite";
import { createApp, mockEvent } from "h3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useMigratedPglite } from "../db/migrated-pglite.harness.js";

const sweepHarness = vi.hoisted(() => ({
  initPromises: [] as Promise<void>[],
  settingsEmitter: null as EventEmitter | null,
  closeHooks: [] as Array<() => void | Promise<void>>,
  staleReapResult: {
    reaped: 0,
    failed: 0,
    stuck: 0,
    deferred: 0,
    truncated: false,
  },
  staleReapError: null as Error | null,
  runAccess: true,
  stripMountPrefix: false,
}));

const inboxHarness = vi.hoisted(() => ({
  admissions: [] as Array<Record<string, unknown>>,
  admissionOwnerContexts: [] as Array<Record<string, unknown> | undefined>,
  admissionAttempts: [] as string[],
  admit: null as
    | ((body: Record<string, any>) => Promise<
        | string
        | {
            status: number;
            response: Record<string, unknown>;
          }
      >)
    | null,
  admissionThrow: null as { messageId: string; error: unknown } | null,
  admissionFailure: null as {
    messageId: string;
    status: number;
    response: Record<string, unknown>;
  } | null,
  afterAdmissionFailure: null as (() => Promise<void>) | null,
  afterInboxClaim: null as (() => Promise<void>) | null,
  failReceiptRead: null as {
    threadId: string;
    messageId: string;
    call: number;
  } | null,
  activeRun: null as Record<string, unknown> | null,
  clearActiveRunAfterLookup: false,
  completeRun: null as ((run: any, threadId?: string) => Promise<void>) | null,
  afterInterruptRunRecorded: null as (() => Promise<void>) | null,
  safeAbort: null as
    | ((runId: string, reason: string) => Promise<boolean>)
    | null,
  durableAbort: null as
    | ((runId: string, reason: string) => Promise<boolean>)
    | null,
  turnAbort: null as ((runId: string, reason: string) => Promise<void>) | null,
  receiptReads: [] as Array<[string, string]>,
  queueMutations: [] as Array<{ threadId: string; type: string }>,
  claimBusyCount: 0,
  claimBusyResponse: false,
  failActiveRunCheckThreadId: null as string | null,
  useProductionHandler: false,
  productionEngine: null as
    | import("../agent/engine/types.js").AgentEngine
    | null,
  afterRunSlotClaim: null as ((runId: string) => Promise<void>) | null,
  afterTerminalWrite: null as ((runId: string) => Promise<void>) | null,
  useRealActiveRunLookup: false,
}));

vi.mock("./framework-request-handler.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./framework-request-handler.js")>();
  return {
    ...actual,
    awaitBootstrap: () => Promise.resolve(),
    getH3App: (nitroApp: any) => ({
      use(path: string, handler: any) {
        if (!path.endsWith("/runs")) {
          nitroApp.h3App.all(path, handler);
          return;
        }
        nitroApp.h3App.all(`${path}/**`, (event: any) => {
          // Like the real shim on a host with no Node request (Netlify): the
          // handler sees only the path below its mount. These requests come
          // through `h3App.fetch`, so `event.node` is unset and h3's
          // `event.path` getter reads `event.url`: the handler reads the
          // stripped path.
          if (sweepHarness.stripMountPrefix) {
            event.url.pathname = event.url.pathname.slice(path.length) || "/";
          }
          return handler(event);
        });
      },
    }),
    markDefaultPluginProvided: vi.fn(),
    trackPluginInit: (_nitroApp: any, promise: Promise<void>) => {
      sweepHarness.initPromises.push(promise);
    },
  };
});

vi.mock("../settings/store.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../settings/store.js")>();
  return {
    ...actual,
    deleteSetting: vi.fn(async () => false),
    getSetting: vi.fn(async () => null),
    getSettingsEmitter: () => sweepHarness.settingsEmitter,
    putSetting: vi.fn(async () => {}),
  };
});

vi.mock("./agent-chat-ai-setup.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./agent-chat-ai-setup.js")>();
  return {
    ...actual,
    requireAgentChatAiSetup: vi.fn(async () => undefined),
  };
});

vi.mock("../agent/run-store.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../agent/run-store.js")>();
  return {
    ...actual,
    getRunById: vi.fn(async () => null),
    tryClaimRunSlot: async (
      ...args: Parameters<typeof actual.tryClaimRunSlot>
    ) => {
      const result = await actual.tryClaimRunSlot(...args);
      if (result.claimed && inboxHarness.afterRunSlotClaim) {
        const barrier = inboxHarness.afterRunSlotClaim;
        inboxHarness.afterRunSlotClaim = null;
        await barrier(args[1]);
      }
      return result;
    },
    updateRunStatusIfRunning: async (
      ...args: Parameters<typeof actual.updateRunStatusIfRunning>
    ) => {
      const updated = await actual.updateRunStatusIfRunning(...args);
      if (updated) await inboxHarness.afterTerminalWrite?.(args[0]);
      return updated;
    },
    updateRunTerminalStateIfRunning: async (
      ...args: Parameters<typeof actual.updateRunTerminalStateIfRunning>
    ) => {
      const updated = await actual.updateRunTerminalStateIfRunning(...args);
      if (updated) await inboxHarness.afterTerminalWrite?.(args[0]);
      return updated;
    },
    retryRunThreadProjection: vi.fn(async () => ({ state: "projected" })),
    listUnclaimedBackgroundRunRows: vi.fn(async () => []),
    cleanupOldRuns: vi.fn(async () => {}),
    reapAllStaleRuns: vi.fn(async () => {
      if (sweepHarness.staleReapError) throw sweepHarness.staleReapError;
      return sweepHarness.staleReapResult;
    }),
  };
});

vi.mock("../chat-threads/store.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../chat-threads/store.js")>();
  return {
    ...actual,
    getQueuedSubmissionReceiptStatus: async (
      threadId: string,
      messageId: string,
    ) => {
      inboxHarness.receiptReads.push([threadId, messageId]);
      return actual.getQueuedSubmissionReceiptStatus(threadId, messageId);
    },
    getQueuedSubmissionReceipt: async (threadId: string, messageId: string) => {
      inboxHarness.receiptReads.push([threadId, messageId]);
      const readCount = inboxHarness.receiptReads.filter(
        ([readThreadId, readMessageId]) =>
          readThreadId === threadId && readMessageId === messageId,
      ).length;
      if (
        inboxHarness.failReceiptRead?.threadId === threadId &&
        inboxHarness.failReceiptRead.messageId === messageId &&
        inboxHarness.failReceiptRead.call === readCount
      ) {
        inboxHarness.failReceiptRead = null;
        throw new Error("Test receipt read failure");
      }
      return actual.getQueuedSubmissionReceipt(threadId, messageId);
    },
    mutateThreadQueuedMessages: async (
      ...args: Parameters<typeof actual.mutateThreadQueuedMessages>
    ) => {
      inboxHarness.queueMutations.push({
        threadId: args[0],
        type: args[1].type,
      });
      if (args[1].type === "claim" && inboxHarness.claimBusyResponse) {
        return { claimBusy: true, queuedMessages: [] };
      }
      const result = await actual.mutateThreadQueuedMessages(...args);
      if (result?.claimBusy) inboxHarness.claimBusyCount += 1;
      if (result?.claimedMessage) {
        const afterInboxClaim = inboxHarness.afterInboxClaim;
        inboxHarness.afterInboxClaim = null;
        await afterInboxClaim?.();
      }
      return result;
    },
    recordQueuedSubmissionInterruptRun: async (
      input: Parameters<typeof actual.recordQueuedSubmissionInterruptRun>[0],
    ) => {
      const recorded = await actual.recordQueuedSubmissionInterruptRun(input);
      await inboxHarness.afterInterruptRunRecorded?.();
      return recorded;
    },
  };
});

vi.mock("../agent/run-ownership.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../agent/run-ownership.js")>();
  return {
    ...actual,
    callerHasRunAccess: () => sweepHarness.runAccess,
    callerHasThreadAccess: () => true,
  };
});

vi.mock("./agent-run-context.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./agent-run-context.js")>();
  return {
    ...actual,
    resolveAgentRunOwnerContext: async () => ({
      owner: "user@example.com",
      anonymous: false,
    }),
    resolveAgentRunOrgId: async () => undefined,
  };
});

vi.mock("../agent/production-agent.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../agent/production-agent.js")>();
  return {
    ...actual,
    createProductionAgentHandler: (handlerOptions: Record<string, any>) => {
      if (inboxHarness.useProductionHandler) {
        return actual.createProductionAgentHandler({
          ...handlerOptions,
          engine: inboxHarness.productionEngine ?? undefined,
        } as never);
      }
      if (typeof handlerOptions.onRunComplete === "function") {
        inboxHarness.completeRun = handlerOptions.onRunComplete;
      }
      return async (event: any) => {
        const body = event.context?.__agentChatBackgroundBody;
        if (body) {
          const messageId = String(body.queuedMessageId ?? "");
          inboxHarness.admissionOwnerContexts.push(
            event.context?.__agentNativeOwnerContext as
              | Record<string, unknown>
              | undefined,
          );
          inboxHarness.admissionAttempts.push(messageId);
          const admissionThrow = inboxHarness.admissionThrow;
          if (admissionThrow?.messageId === messageId) {
            throw admissionThrow.error;
          }
          const admissionFailure = inboxHarness.admissionFailure;
          if (admissionFailure?.messageId === messageId) {
            const afterAdmissionFailure = inboxHarness.afterAdmissionFailure;
            inboxHarness.afterAdmissionFailure = null;
            await afterAdmissionFailure?.();
            inboxHarness.admissionFailure = null;
            event.res.status = admissionFailure.status;
            return admissionFailure.response;
          }
          const runId = await inboxHarness.admit?.(body);
          if (!runId) throw new Error("Test admission callback was not set");
          if (typeof runId !== "string") {
            event.res.status = runId.status;
            return runId.response;
          }
          inboxHarness.admissions.push({ ...body });
          event.res.headers.set("X-Run-Id", runId);
        }
        return {};
      };
    },
    getActiveRunForThreadAsync: vi.fn(async (threadId: string) => {
      if (inboxHarness.useRealActiveRunLookup) {
        return actual.getActiveRunForThreadAsync(threadId);
      }
      if (inboxHarness.failActiveRunCheckThreadId === threadId) {
        inboxHarness.failActiveRunCheckThreadId = null;
        throw new Error("active run status unavailable after claiming head");
      }
      const activeRun =
        inboxHarness.activeRun?.threadId === threadId
          ? inboxHarness.activeRun
          : null;
      if (inboxHarness.clearActiveRunAfterLookup) {
        inboxHarness.clearActiveRunAfterLookup = false;
        inboxHarness.activeRun = null;
      }
      return activeRun;
    }),
    abortRunAndTurnDurably: vi.fn(
      async (
        runId: string,
        reason: string,
        options?: { safeBoundary?: boolean },
      ) => {
        if (inboxHarness.durableAbort) {
          return inboxHarness.durableAbort(runId, reason);
        }
        if (options?.safeBoundary) {
          const aborted =
            (await inboxHarness.safeAbort?.(runId, reason)) ?? true;
          if (aborted) await inboxHarness.turnAbort?.(runId, reason);
          return aborted;
        }
        return actual.abortRunAndTurnDurably(runId, reason, options);
      },
    ),
    abortRunAtSafeBoundaryDurably: vi.fn(
      async (runId: string, reason: string) => {
        const aborted = await inboxHarness.safeAbort?.(runId, reason);
        if (aborted) inboxHarness.activeRun = null;
        return aborted ?? true;
      },
    ),
    abortTurnDurably: vi.fn(async (runId: string, reason: string) => {
      await inboxHarness.turnAbort?.(runId, reason);
    }),
  };
});

vi.mock("./agent-teams.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./agent-teams.js")>();
  return {
    ...actual,
    reconcileStaleAgentTeamRuns: vi.fn(async () => ({
      scanned: 0,
      reconciled: 0,
      failed: 0,
      truncated: false,
    })),
  };
});

vi.mock("../jobs/sweep-hooks.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../jobs/sweep-hooks.js")>();
  return {
    ...actual,
    runRecurringSweepHandlers: vi.fn(async () => ({
      registered: 0,
      failed: [],
    })),
  };
});

vi.mock("../agent/chat-health-alert.js", () => ({
  checkChatHealthAndAlert: vi.fn(async () => ({ checked: 0, alerted: 0 })),
}));

vi.mock("../jobs/run-history.js", () => ({
  processPendingAutomationFailureAlerts: vi.fn(async () => ({
    scanned: 0,
    processed: 0,
    failed: 0,
  })),
}));

vi.mock("./unclaimed-background-runs.js", () => ({
  sweepUnclaimedBackgroundRuns: vi.fn(async () => ({
    scanned: 0,
    reclaimed: 0,
    failed: 0,
  })),
}));

vi.mock("../mcp-client/index.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../mcp-client/index.js")>();
  return {
    ...actual,
    buildMergedConfig: vi.fn(async () => null),
    startMcpConfigRefresh: () => () => {},
  };
});

vi.mock("../jobs/scheduler.js", () => ({
  processRecurringJobs: vi.fn(async () => {}),
}));

vi.mock("../triggers/dispatcher.js", () => ({
  initTriggerDispatcher: vi.fn(async () => {}),
}));

vi.mock("../chat-threads/migrations.js", () => ({
  runChatThreadDataMigrations: vi.fn(async () => {}),
}));

vi.mock("./social-og-image.js", () => ({
  createAgentNativeOgImageHandler: () => () => new Response(),
}));

vi.mock("./hosted-harness-policy.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./hosted-harness-policy.js")>();
  return { ...actual, loadHostedHarnessConfig: async () => undefined };
});

vi.mock("./action-discovery.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./action-discovery.js")>();
  return { ...actual, mergeCoreSharingActions: async () => {} };
});

vi.mock("./agent-chat/script-entries.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./agent-chat/script-entries.js")>();
  return {
    ...actual,
    createAgentEngineScriptEntries: async () => ({}),
    createAgentLoopSettingsScriptEntries: async () => ({}),
  };
});

vi.mock("../a2a/server.js", () => ({ mountA2A: vi.fn() }));

vi.mock("./agent-chat/run-code-tools.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./agent-chat/run-code-tools.js")>();
  return { ...actual, loadRunCodeToolEntries: async () => ({}) };
});

vi.mock("../scripts/dev/index.js", () => ({
  createDevScriptRegistry: async () => ({}),
}));

import {
  AgentRunJournalUnreadableError,
  getRunById,
  insertRun,
  insertRunEvent,
  isTurnAborted,
  markTurnAborted,
  retryRunThreadProjection,
  setRunModel,
  tryClaimRunSlot,
  updateRunStatus,
  updateRunStatusIfRunning,
} from "../agent/run-store.js";
import { claimSetupResume } from "../agent/setup-resume-claim.js";
import {
  consumeAgentToolApproval,
  createAgentToolApproval,
  hasPendingCurrentTurnApproval,
  resolveAgentToolApprovalTurnId,
} from "../agent/tool-approval-store.js";
import {
  createThread,
  getThread,
  getQueuedSubmissionReceipt,
  grantThreadUserShare,
  listQueuedSubmissionReceipts,
  markQueuedSubmissionSubmitted,
  mutateThreadQueuedMessages,
  retryQueuedSubmissionReceipt,
} from "../chat-threads/store.js";
import { closeDbExec, getDbExec } from "../db/client.js";
import { RECURRING_JOBS_SWEEP_PATH } from "../jobs/scheduler-dispatch.js";
import { processRecurringJobs } from "../jobs/scheduler.js";
import { runRecurringSweepHandlers } from "../jobs/sweep-hooks.js";
import { createAgentChatPlugin } from "./agent-chat-plugin.js";
import type { AgentChatPluginOptions } from "./agent-chat/plugin-options.js";
import { runWithRequestContext } from "./request-context.js";
import { sweepUnclaimedBackgroundRuns } from "./unclaimed-background-runs.js";

// `null` mounts the plugin with no options at all, the way an app that sets none does.
async function createSweepHandler(options: AgentChatPluginOptions | null = {}) {
  const h3App = createApp();
  createAgentChatPlugin(
    options
      ? {
          actions: () => ({}),
          a2aAgentDelegation: false,
          frameworkTools: "minimal",
          leanPrompt: true,
          mcp: { enabled: false },
          ...options,
        }
      : undefined,
  )({
    h3App,
    hooks: {
      hook(name, callback) {
        if (name === "close") sweepHarness.closeHooks.push(callback);
      },
    },
  });
  const initPromise = sweepHarness.initPromises.at(-1);
  if (!initPromise) throw new Error("Sweep initialization was not registered");
  await initPromise;
  return () =>
    h3App.fetch(
      new Request(`http://example.test${RECURRING_JOBS_SWEEP_PATH}`, {
        method: "GET",
        headers: { authorization: "Bearer sweep-test-secret" },
      }),
    );
}

const QUEUED_TEST_APP_ID = "queued-submission-fixture";

async function mountAgentChatRoutes(options: AgentChatPluginOptions = {}) {
  const h3App = createApp();
  createAgentChatPlugin({
    appId: QUEUED_TEST_APP_ID,
    actions: () => ({}),
    a2aAgentDelegation: false,
    frameworkTools: "minimal",
    leanPrompt: true,
    mcp: { enabled: false },
    ...options,
  })({
    h3App,
    hooks: {
      hook(name, callback) {
        if (name === "close") sweepHarness.closeHooks.push(callback);
      },
    },
  });
  const initPromise = sweepHarness.initPromises.at(-1);
  if (!initPromise)
    throw new Error("Agent chat initialization was not registered");
  await initPromise;
  return h3App;
}

const migratedSchema = useMigratedPglite();

describe("queued submission inbox recurring sweep", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("AGENT_MODE", "production");
    vi.stubEnv("AUTH_DISABLED", undefined);
    vi.stubEnv("DATABASE_URL", "pglite:memory://");
    // The plugin opens its own connection. Keep the real client and its per-test close.
    const create = PGlite.create.bind(PGlite);
    vi.spyOn(PGlite, "create").mockImplementation((dir, options) =>
      dir === "memory://" && !options?.loadDataDir
        ? create(dir, { ...options, loadDataDir: migratedSchema() })
        : create(dir, options),
    );
    vi.stubEnv("CRON_SECRET", "sweep-test-secret");
    sweepHarness.initPromises.length = 0;
    sweepHarness.settingsEmitter = new EventEmitter();
    sweepHarness.closeHooks.length = 0;
    sweepHarness.staleReapResult = {
      reaped: 0,
      failed: 0,
      stuck: 0,
      deferred: 0,
      truncated: false,
    };
    sweepHarness.staleReapError = null;
    sweepHarness.runAccess = true;
    sweepHarness.stripMountPrefix = false;
    inboxHarness.admissions.length = 0;
    inboxHarness.admissionOwnerContexts.length = 0;
    inboxHarness.admissionAttempts.length = 0;
    inboxHarness.admit = null;
    inboxHarness.admissionThrow = null;
    inboxHarness.admissionFailure = null;
    inboxHarness.afterAdmissionFailure = null;
    inboxHarness.afterInboxClaim = null;
    inboxHarness.failReceiptRead = null;
    inboxHarness.activeRun = null;
    inboxHarness.clearActiveRunAfterLookup = false;
    inboxHarness.completeRun = null;
    inboxHarness.afterInterruptRunRecorded = null;
    inboxHarness.safeAbort = null;
    inboxHarness.durableAbort = null;
    inboxHarness.turnAbort = null;
    inboxHarness.receiptReads.length = 0;
    inboxHarness.queueMutations.length = 0;
    inboxHarness.claimBusyCount = 0;
    inboxHarness.claimBusyResponse = false;
    inboxHarness.failActiveRunCheckThreadId = null;
    inboxHarness.useProductionHandler = false;
    inboxHarness.productionEngine = null;
    inboxHarness.afterRunSlotClaim = null;
    inboxHarness.afterTerminalWrite = null;
    inboxHarness.useRealActiveRunLookup = false;
    vi.mocked(getRunById).mockReset();
    vi.mocked(getRunById).mockResolvedValue(null);
    vi.mocked(retryRunThreadProjection).mockReset();
    vi.mocked(retryRunThreadProjection).mockResolvedValue({
      state: "projected",
    });
  });

  afterEach(async () => {
    await Promise.all(sweepHarness.closeHooks.map((close) => close()));
    sweepHarness.closeHooks.length = 0;
    await closeDbExec();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it.each([
    {
      label: "throws",
      result: {
        reaped: 0,
        failed: 0,
        stuck: 0,
        deferred: 0,
        truncated: false,
      },
      error: new Error("stale reaper unavailable"),
      expected: null,
    },
    {
      label: "reports failed rows",
      result: {
        reaped: 0,
        failed: 1,
        stuck: 0,
        deferred: 0,
        truncated: false,
      },
      error: null,
      expected: {
        reaped: 0,
        failed: 1,
        stuck: 0,
        deferred: 0,
        truncated: false,
      },
    },
    {
      label: "reaches its batch cap",
      result: {
        reaped: 200,
        failed: 0,
        stuck: 0,
        deferred: 0,
        truncated: true,
      },
      error: null,
      expected: {
        reaped: 200,
        failed: 0,
        stuck: 0,
        deferred: 0,
        truncated: true,
      },
    },
  ])(
    "reports an incomplete stale-run sweep when it $label",
    async ({ result, error, expected }) => {
      sweepHarness.staleReapResult = result;
      sweepHarness.staleReapError = error;
      const sweep = await createSweepHandler();
      const response = await sweep();

      expect(response.status).toBe(500);
      await expect(response.json()).resolves.toMatchObject({
        ok: false,
        staleRunsReaped: expected,
      });
    },
  );

  it("names the unclaimed background run step when its sweep fails", async () => {
    vi.mocked(sweepUnclaimedBackgroundRuns).mockRejectedValueOnce(
      new Error("unclaimed run sweep unavailable"),
    );
    const sweep = await createSweepHandler();
    const response = await sweep();

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      incompleteSteps: ["unclaimedBackgroundRuns"],
      jobsSkippedReason: "unclaimed-background-sweep-failed",
    });
  });

  it("marks failed unclaimed background run recovery as incomplete", async () => {
    vi.mocked(sweepUnclaimedBackgroundRuns).mockResolvedValueOnce({
      scanned: 1,
      attempted: 1,
      redispatched: 0,
      reaped: 0,
      failed: 1,
      truncated: false,
    });
    const sweep = await createSweepHandler();
    const response = await sweep();

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      incompleteSteps: ["unclaimedBackgroundRuns"],
    });
  });

  it("names the scheduler step when recurring job processing throws", async () => {
    vi.stubEnv("AGENT_NATIVE_ENABLE_LOCAL_RECURRING_JOBS", "true");
    vi.mocked(processRecurringJobs).mockRejectedValueOnce(
      new Error("recurring job processing unavailable"),
    );
    const sweep = await createSweepHandler();
    const response = await sweep();

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      error: "Recurring-job sweep failed",
      incompleteSteps: ["processRecurringJobs"],
    });
  });

  it("names the failed app sweep handlers when the job scheduler ran but the sweep was incomplete", async () => {
    vi.stubEnv("AGENT_NATIVE_ENABLE_LOCAL_RECURRING_JOBS", "true");
    vi.mocked(runRecurringSweepHandlers).mockResolvedValueOnce({
      registered: 1,
      failed: ["mail-background-jobs"],
      failureDetails: [
        { handlerId: "mail-background-jobs", steps: ["processJobs"] },
      ],
    });
    const sweep = await createSweepHandler();
    const response = await sweep();

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      incompleteSteps: ["appSweepHandlers"],
      appSweepHandlers: {
        failed: ["mail-background-jobs"],
        failureDetails: [
          { handlerId: "mail-background-jobs", steps: ["processJobs"] },
        ],
      },
    });
  });

  it("hands the job scheduler the extra app ids the app lists", async () => {
    vi.stubEnv("AGENT_NATIVE_ENABLE_LOCAL_RECURRING_JOBS", "true");
    vi.mocked(processRecurringJobs).mockClear();
    const sweep = await createSweepHandler({
      appId: "factory",
      additionalJobAppIds: ["factory-workflows"],
    });
    const response = await sweep();

    expect(response.status).toBe(200);
    expect(processRecurringJobs).toHaveBeenCalledWith(
      expect.objectContaining({
        appId: "factory",
        additionalJobAppIds: ["factory-workflows"],
      }),
    );
  });

  it("starts the job scheduler for an app that sets no plugin options", async () => {
    vi.stubEnv("AGENT_NATIVE_ENABLE_LOCAL_RECURRING_JOBS", "true");
    vi.mocked(processRecurringJobs).mockClear();
    const sweep = await createSweepHandler(null);
    const response = await sweep();

    expect(response.status).toBe(200);
    expect(processRecurringJobs).toHaveBeenCalledWith(
      expect.objectContaining({ additionalJobAppIds: undefined }),
    );
  });

  it("reads queued receipt status only after resolving thread access", async () => {
    const threadId = `thread-${randomUUID()}`;
    const messageId = `queued-${randomUUID()}`;
    await createThread("user@example.com", {
      id: threadId,
      source: { appId: QUEUED_TEST_APP_ID },
    });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: { id: messageId, threadId, text: "Queued work" },
      },
      { actor: { email: "user@example.com", anonymous: false } },
    );

    const h3App = createApp();
    createAgentChatPlugin({
      appId: QUEUED_TEST_APP_ID,
      actions: () => ({}),
      a2aAgentDelegation: false,
      frameworkTools: "minimal",
      leanPrompt: true,
      mcp: { enabled: false },
    })({
      h3App,
      hooks: { hook: vi.fn() },
    });
    await sweepHarness.initPromises.at(-1);

    const receiptPath = (id: string) =>
      `http://example.test/_agent-native/agent-chat/threads/${encodeURIComponent(id)}/queue/${encodeURIComponent(messageId)}/receipt`;
    const response = await h3App.fetch(new Request(receiptPath(threadId)));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ state: "queued" });
    expect(inboxHarness.receiptReads).toEqual([[threadId, messageId]]);

    const inaccessibleThreadId = `thread-${randomUUID()}`;
    await createThread("another-user@example.com", {
      id: inaccessibleThreadId,
      source: { appId: QUEUED_TEST_APP_ID },
    });
    const inaccessibleResponse = await h3App.fetch(
      new Request(receiptPath(inaccessibleThreadId)),
    );
    expect(inaccessibleResponse.status).toBe(404);
    expect(inboxHarness.receiptReads).toEqual([[threadId, messageId]]);
  }, 20_000);

  it("persists approval denial before draining queued submissions", async () => {
    const threadId = `thread-${randomUUID()}`;
    await createThread("user@example.com", {
      id: threadId,
      source: { appId: QUEUED_TEST_APP_ID },
    });
    const approvalId = await createAgentToolApproval({
      ownerEmail: "user@example.com",
      threadId,
      turnId: `turn-${randomUUID()}`,
      toolName: "publish-release",
      callId: `call-${randomUUID()}`,
      approvalKey: `publish-release:${randomUUID()}`,
    });
    const h3App = await mountAgentChatRoutes();

    const response = await h3App.fetch(
      new Request(
        `http://example.test/_agent-native/agent-chat/threads/${encodeURIComponent(threadId)}/approval-resolution`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ approvalId, decision: "deny" }),
        },
      ),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
    const stored = await getDbExec().execute({
      sql: `SELECT status FROM agent_tool_approvals WHERE id = ?`,
      args: [approvalId],
    });
    expect(stored.rows).toEqual([{ status: "denied" }]);
  }, 20_000);

  it("does not clear a shared editor's card when the approval belongs to another owner", async () => {
    const threadId = `thread-${randomUUID()}`;
    const approvalOwner = "approval-owner@example.com";
    await createThread(approvalOwner, {
      id: threadId,
      source: { appId: QUEUED_TEST_APP_ID },
    });
    await grantThreadUserShare(
      threadId,
      "user@example.com",
      "editor",
      approvalOwner,
    );
    const approvalId = await createAgentToolApproval({
      ownerEmail: approvalOwner,
      threadId,
      turnId: `turn-${randomUUID()}`,
      toolName: "publish-release",
      callId: `call-${randomUUID()}`,
      approvalKey: `publish-release:${randomUUID()}`,
    });
    const h3App = await mountAgentChatRoutes();

    const response = await h3App.fetch(
      new Request(
        `http://example.test/_agent-native/agent-chat/threads/${encodeURIComponent(threadId)}/approval-resolution`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ approvalId, decision: "deny" }),
        },
      ),
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      code: "approval_denial_not_applied",
      retryable: false,
    });
    const stored = await getDbExec().execute({
      sql: `SELECT status FROM agent_tool_approvals WHERE id = ?`,
      args: [approvalId],
    });
    expect(stored.rows).toEqual([{ status: "pending" }]);
  }, 20_000);

  it("cancels a promoted queue item using its submitted run receipt", async () => {
    const threadId = `thread-${randomUUID()}`;
    const messageId = `queued-${randomUUID()}`;
    const submittedRunId = `submitted-${randomUUID()}`;
    const incumbentRunId = `incumbent-${randomUUID()}`;
    const actor = { email: "user@example.com", anonymous: false };
    await createThread(actor.email, {
      id: threadId,
      source: { appId: QUEUED_TEST_APP_ID },
    });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: { id: messageId, threadId, text: "Stop this message" },
      },
      { actor },
    );
    const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
    if (!receipt) throw new Error("Queued receipt was not persisted");
    const db = getDbExec();
    if (!db.transaction) throw new Error("Test database has no transaction");
    await db.transaction((tx) =>
      markQueuedSubmissionSubmitted(tx, {
        threadId,
        messageId,
        runId: submittedRunId,
        actor,
        message: receipt.message,
      }),
    );
    inboxHarness.activeRun = {
      runId: incumbentRunId,
      threadId,
      turnId: "incumbent-turn",
      status: "running",
    };
    inboxHarness.durableAbort = vi.fn(async () => {
      throw new Error("durable stop persistence failed");
    });

    const h3App = createApp();
    createAgentChatPlugin({
      appId: QUEUED_TEST_APP_ID,
      actions: () => ({}),
      a2aAgentDelegation: false,
      frameworkTools: "minimal",
      leanPrompt: true,
      mcp: { enabled: false },
    })({
      h3App,
      hooks: {
        hook(name, callback) {
          if (name === "close") sweepHarness.closeHooks.push(callback);
        },
      },
    });
    await sweepHarness.initPromises.at(-1);

    const cancel = () =>
      h3App.fetch(
        new Request(
          `http://example.test/_agent-native/agent-chat/threads/${encodeURIComponent(threadId)}/queued`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              mutation: { type: "cancel", messageId },
            }),
          },
        ),
      );

    const failedStop = await cancel();
    expect(failedStop.status).toBe(500);
    expect(inboxHarness.durableAbort).toHaveBeenCalledWith(
      submittedRunId,
      "user",
    );
    await expect(
      getQueuedSubmissionReceipt(threadId, messageId),
    ).resolves.toMatchObject({ state: "submitted", submittedRunId });

    inboxHarness.durableAbort = vi.fn(async () => true);
    const retriedStop = await cancel();
    expect(retriedStop.status).toBe(200);
    expect(inboxHarness.durableAbort).toHaveBeenCalledWith(
      submittedRunId,
      "user",
    );
    expect(inboxHarness.durableAbort).not.toHaveBeenCalledWith(
      incumbentRunId,
      "user",
    );
    await expect(retriedStop.json()).resolves.not.toHaveProperty(
      "submittedRunId",
    );
  }, 20_000);

  it("keeps a queued receipt while a live promotion claim owns it", async () => {
    const threadId = `thread-${randomUUID()}`;
    const messageId = `queued-${randomUUID()}`;
    const actor = { email: "user@example.com", anonymous: false };
    await createThread(actor.email, { id: threadId });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: { id: messageId, threadId, text: "Cancel before dispatch" },
      },
      { actor },
    );
    const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
    if (!receipt) throw new Error("Queued receipt disappeared before claim");
    await mutateThreadQueuedMessages(threadId, {
      type: "claimFromInbox",
      receipt,
      claimId: "live-promoter",
    });

    const busyCancellation = await mutateThreadQueuedMessages(threadId, {
      type: "cancel",
      messageId,
    });
    expect(busyCancellation?.promotionBusy).toBe(true);
    expect(busyCancellation?.receiptUpdated).toBeUndefined();
    expect(busyCancellation?.queuedMessages).toMatchObject([
      { id: messageId, promotionClaim: { id: "live-promoter" } },
    ]);
    await expect(
      getQueuedSubmissionReceipt(threadId, messageId),
    ).resolves.toMatchObject({ state: "queued" });

    await mutateThreadQueuedMessages(threadId, {
      type: "release",
      messageId,
      claimId: "live-promoter",
    });
    const cancelled = await mutateThreadQueuedMessages(threadId, {
      type: "cancel",
      messageId,
    });
    expect(cancelled?.receiptUpdated).toBe(true);
    expect(cancelled?.queuedMessages).toEqual([]);
    await expect(
      getQueuedSubmissionReceipt(threadId, messageId),
    ).resolves.toMatchObject({ state: "removed" });

    const db = getDbExec();
    if (!db.transaction) throw new Error("Test database has no transaction");
    await expect(
      db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId,
          messageId,
          runId: "cancelled-before-submit",
          actor,
          message: { id: messageId, threadId, text: "Cancel before dispatch" },
        }),
      ),
    ).rejects.toThrow("queued_message_id_terminal");
  }, 20_000);

  it("reports a queue promotion claim collision as queue-item busy", async () => {
    const threadId = `thread-${randomUUID()}`;
    const messageId = `queued-${randomUUID()}`;
    const actor = { email: "user@example.com", anonymous: false };
    await createThread(actor.email, {
      id: threadId,
      source: { appId: QUEUED_TEST_APP_ID },
    });
    inboxHarness.claimBusyResponse = true;
    const h3App = await mountAgentChatRoutes();

    const response = await h3App.fetch(
      new Request(
        `http://example.test/_agent-native/agent-chat/threads/${encodeURIComponent(threadId)}/queued`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            mutation: {
              type: "claim",
              messageId,
              claimId: "competing-promoter",
            },
          }),
        },
      ),
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      code: "queue_item_busy",
      retryable: true,
    });
  }, 20_000);

  it("keeps a delayed receipt as a per-thread drain barrier", async () => {
    const threadId = `thread-${randomUUID()}`;
    const otherThreadId = `thread-${randomUUID()}`;
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    const now = Date.now();
    await createThread(actor.email, { id: threadId });
    await createThread(actor.email, { id: otherThreadId });
    for (const [receiptThreadId, message] of [
      [threadId, { id: "delayed-head", text: "Retry first" }],
      [threadId, { id: "later-receipt", text: "Do not overtake" }],
      [otherThreadId, { id: "other-thread", text: "Independent thread" }],
    ] as const) {
      await mutateThreadQueuedMessages(
        receiptThreadId,
        {
          type: "append",
          message: { ...message, threadId: receiptThreadId },
        },
        { actor },
      );
    }
    const retryAfter = now + 60_000;
    expect(
      await retryQueuedSubmissionReceipt(threadId, "delayed-head", retryAfter),
    ).toBe(true);

    await expect(
      listQueuedSubmissionReceipts({ now: retryAfter - 1 }),
    ).resolves.toMatchObject([{ messageId: "other-thread" }]);
    await expect(
      listQueuedSubmissionReceipts({ now: retryAfter }),
    ).resolves.toMatchObject([
      { messageId: "delayed-head" },
      { messageId: "later-receipt" },
      { messageId: "other-thread" },
    ]);
  }, 20_000);

  it("does not promote a later receipt from a thread deferred during the sweep", async () => {
    const threadId = `thread-${randomUUID()}`;
    const otherThreadId = `thread-${randomUUID()}`;
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    await createThread(actor.email, { id: threadId });
    await createThread(actor.email, { id: otherThreadId });
    for (const [receiptThreadId, message] of [
      [threadId, { id: "interrupt-head", interruptActiveRun: true }],
      [threadId, { id: "later-same-thread" }],
      [otherThreadId, { id: "independent-thread" }],
    ] as const) {
      await mutateThreadQueuedMessages(
        receiptThreadId,
        {
          type: "append",
          message: {
            ...message,
            threadId: receiptThreadId,
            text: message.id,
          },
        },
        { actor },
      );
    }
    inboxHarness.activeRun = {
      runId: "active-run-with-dispatched-tool",
      threadId,
      turnId: "active-turn",
      status: "running",
      inFlight: true,
      hasInFlightWork: true,
    };
    inboxHarness.safeAbort = vi.fn(async () => false);
    inboxHarness.admit = async (body) => {
      const receipt = await getQueuedSubmissionReceipt(
        String(body.threadId),
        String(body.agentKitMessageId),
      );
      if (!receipt) throw new Error("Queued receipt disappeared before admit");
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId: receipt.threadId,
          messageId: receipt.messageId,
          runId: `run-${receipt.messageId}`,
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
      return `run-${receipt.messageId}`;
    };

    const h3App = createApp();
    createAgentChatPlugin({
      actions: () => ({}),
      a2aAgentDelegation: false,
      frameworkTools: "minimal",
      leanPrompt: true,
      mcp: { enabled: false },
    })({
      h3App,
      hooks: {
        hook(name, callback) {
          if (name === "close") sweepHarness.closeHooks.push(callback);
        },
      },
    });
    await sweepHarness.initPromises.at(-1);

    const response = await h3App.fetch(
      new Request(`http://example.test${RECURRING_JOBS_SWEEP_PATH}`, {
        method: "GET",
        headers: { authorization: "Bearer sweep-test-secret" },
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      queuedSubmissionDrain: {
        scanned: 3,
        claimed: 2,
        submitted: 1,
        deferred: 2,
        failed: 0,
      },
    });
    expect(
      inboxHarness.admissions.map((body) => body.agentKitMessageId),
    ).toEqual(["independent-thread"]);
    await expect(
      getQueuedSubmissionReceipt(threadId, "interrupt-head"),
    ).resolves.toMatchObject({ state: "queued" });
    await expect(
      getQueuedSubmissionReceipt(threadId, "later-same-thread"),
    ).resolves.toMatchObject({ state: "queued" });
    await expect(
      getQueuedSubmissionReceipt(otherThreadId, "independent-thread"),
    ).resolves.toMatchObject({ state: "submitted" });
  }, 20_000);

  it("blocks a permanent 5xx admission and advances the same-thread queue", async () => {
    const threadId = `thread-${randomUUID()}`;
    const permanentHeadId = "permanent-admission-head";
    const nextMessageId = "next-after-permanent-admission";
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    await createThread(actor.email, { id: threadId });
    for (const messageId of [permanentHeadId, nextMessageId]) {
      await mutateThreadQueuedMessages(
        threadId,
        {
          type: "append",
          message: { id: messageId, threadId, text: messageId },
        },
        { actor },
      );
    }
    inboxHarness.admissionFailure = {
      messageId: permanentHeadId,
      status: 503,
      response: { code: "invalid_submission", retryable: false },
    };
    inboxHarness.admit = async (body) => {
      const receipt = await getQueuedSubmissionReceipt(
        String(body.threadId),
        String(body.agentKitMessageId),
      );
      if (!receipt) throw new Error("Queued receipt disappeared before admit");
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId: receipt.threadId,
          messageId: receipt.messageId,
          runId: `run-${receipt.messageId}`,
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
      return `run-${receipt.messageId}`;
    };

    const h3App = createApp();
    createAgentChatPlugin({
      actions: () => ({}),
      a2aAgentDelegation: false,
      frameworkTools: "minimal",
      leanPrompt: true,
      mcp: { enabled: false },
    })({
      h3App,
      hooks: {
        hook(name, callback) {
          if (name === "close") sweepHarness.closeHooks.push(callback);
        },
      },
    });
    await sweepHarness.initPromises.at(-1);

    const response = await h3App.fetch(
      new Request(`http://example.test${RECURRING_JOBS_SWEEP_PATH}`, {
        method: "GET",
        headers: { authorization: "Bearer sweep-test-secret" },
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      queuedSubmissionDrain: {
        scanned: 2,
        blocked: 1,
        submitted: 1,
        deferred: 0,
        failed: 0,
      },
    });
    expect(inboxHarness.admissions.map((body) => body.queuedMessageId)).toEqual(
      [nextMessageId],
    );
    await expect(
      getQueuedSubmissionReceipt(threadId, permanentHeadId),
    ).resolves.toMatchObject({ state: "blocked" });
    await expect(
      getQueuedSubmissionReceipt(threadId, nextMessageId),
    ).resolves.toMatchObject({
      state: "submitted",
      submittedRunId: `run-${nextMessageId}`,
    });
  }, 20_000);

  it.each([
    { path: "admission response", inFlight: false },
    { path: "active tool", inFlight: true },
  ])(
    "keeps a run-slot-busy receipt claimable after the $path finishes",
    async ({ inFlight }) => {
      const threadId = `thread-${randomUUID()}`;
      const headMessageId = "run-slot-busy-head";
      const actor = { email: "inbox-owner@example.com", anonymous: false };
      await createThread(actor.email, { id: threadId });
      await mutateThreadQueuedMessages(
        threadId,
        {
          type: "append",
          message: { id: headMessageId, threadId, text: headMessageId },
        },
        { actor },
      );
      if (inFlight) {
        // A site sweep can observe the run inside a tool, just before it ends.
        inboxHarness.activeRun = {
          runId: "run-ending-with-tool-in-flight",
          threadId,
          turnId: "turn-ending-with-tool-in-flight",
          status: "running",
          inFlight: true,
        };
      } else {
        inboxHarness.admissionFailure = {
          messageId: headMessageId,
          status: 409,
          response: {
            error: "Run already in progress for this thread",
            code: "run_slot_busy",
            retryable: true,
            activeRunId: null,
          },
        };
      }
      inboxHarness.admit = async (body) => {
        const receipt = await getQueuedSubmissionReceipt(
          String(body.threadId),
          String(body.agentKitMessageId),
        );
        if (!receipt)
          throw new Error("Queued receipt disappeared before admit");
        const db = getDbExec();
        if (!db.transaction)
          throw new Error("Test database has no transaction");
        await db.transaction((tx) =>
          markQueuedSubmissionSubmitted(tx, {
            threadId: receipt.threadId,
            messageId: receipt.messageId,
            runId: `run-${receipt.messageId}`,
            actor: receipt.actor,
            message: receipt.message,
          }),
        );
        return `run-${receipt.messageId}`;
      };
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const runSweep = await createSweepHandler();

      try {
        inboxHarness.queueMutations.length = 0;
        await runSweep();
        expect(inboxHarness.admissionAttempts).toEqual(
          inFlight ? [] : [headMessageId],
        );
        if (inFlight) expect(inboxHarness.queueMutations).toEqual([]);
        await expect(
          getQueuedSubmissionReceipt(threadId, headMessageId),
        ).resolves.toMatchObject({
          retryCount: 0,
          state: "queued",
        });

        if (inFlight) {
          // Exercise the plugin's real run-completion callback, which schedules
          // a thread-scoped inbox drain without waiting for the recurring sweep.
          inboxHarness.activeRun = null;
          const completeRun = inboxHarness.completeRun;
          if (!completeRun)
            throw new Error("Run completion callback not captured");
          await completeRun(
            {
              events: [],
              runId: "run-ending-with-tool-in-flight",
              startedAt: Date.now() - 1_000,
              status: "completed",
              threadId,
              turnId: "turn-ending-with-tool-in-flight",
            },
            threadId,
          );
          await vi.waitFor(() => {
            expect(
              inboxHarness.admissions.map((body) => body.agentKitMessageId),
            ).toEqual([headMessageId]);
          });
        } else {
          inboxHarness.admissionFailure = null;
          await runSweep();
        }

        expect(
          inboxHarness.admissions.map((body) => body.agentKitMessageId),
        ).toEqual([headMessageId]);
        await expect(
          getQueuedSubmissionReceipt(threadId, headMessageId),
        ).resolves.toMatchObject({ state: "submitted" });
      } finally {
        consoleError.mockRestore();
      }
    },
  );

  it("retries a completion drain after the broad sweep releases a busy receipt", async () => {
    const threadId = `thread-${randomUUID()}`;
    const messageId = `queued-${randomUUID()}`;
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    await createThread(actor.email, { id: threadId });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: { id: messageId, threadId, text: messageId },
      },
      { actor },
    );
    inboxHarness.admissionFailure = {
      messageId,
      status: 409,
      response: {
        error: "Run already in progress for this thread",
        code: "run_slot_busy",
        retryable: true,
      },
    };
    inboxHarness.admit = async (body) => {
      const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
      if (!receipt) throw new Error("Queued receipt disappeared before admit");
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId,
          messageId,
          runId: `run-${messageId}`,
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
      return `run-${String(body.queuedMessageId)}`;
    };
    const runSweep = await createSweepHandler();
    inboxHarness.afterAdmissionFailure = async () => {
      const completeRun = inboxHarness.completeRun;
      if (!completeRun) throw new Error("Run completion callback not captured");
      await completeRun(
        {
          events: [],
          runId: "run-completed-before-sweep-release",
          startedAt: Date.now() - 1_000,
          status: "completed",
          threadId,
          turnId: "turn-completed-before-sweep-release",
        },
        threadId,
      );
      await vi.waitFor(() => expect(inboxHarness.claimBusyCount).toBe(1));
    };
    const response = await runSweep();

    expect(response.status).toBe(200);
    await vi.waitFor(async () => {
      await expect(
        getQueuedSubmissionReceipt(threadId, messageId),
      ).resolves.toMatchObject({ state: "submitted" });
    });
    expect(inboxHarness.admissionAttempts).toEqual([messageId, messageId]);
    expect(inboxHarness.admissions).toHaveLength(1);
  }, 20_000);

  it("retries thread-scoped completion drains after consecutive claim collisions", async () => {
    const threadId = `thread-${randomUUID()}`;
    const messageId = `queued-${randomUUID()}`;
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    await createThread(actor.email, { id: threadId });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: { id: messageId, threadId, text: messageId },
      },
      { actor },
    );
    inboxHarness.admissionFailure = {
      messageId,
      status: 409,
      response: {
        error: "Run already in progress for this thread",
        code: "run_slot_busy",
        retryable: true,
      },
    };
    inboxHarness.admit = async (body) => {
      const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
      if (!receipt) throw new Error("Queued receipt disappeared before admit");
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId,
          messageId,
          runId: `run-${messageId}`,
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
      return `run-${String(body.queuedMessageId)}`;
    };
    inboxHarness.afterAdmissionFailure = async () => {
      const completeRun = inboxHarness.completeRun;
      if (!completeRun) throw new Error("Run completion callback not captured");
      await completeRun(
        {
          events: [],
          runId: "run-completed-while-claim-held",
          startedAt: Date.now() - 1_000,
          status: "completed",
          threadId,
          turnId: "turn-completed-while-claim-held",
        },
        threadId,
      );
      await vi.waitFor(() => expect(inboxHarness.claimBusyCount).toBe(1));
    };
    inboxHarness.afterInboxClaim = async () => {
      inboxHarness.afterInboxClaim = async () => {
        const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
        if (!receipt)
          throw new Error("Queued receipt disappeared before collision");
        const completionCollision = await mutateThreadQueuedMessages(threadId, {
          type: "claimFromInbox",
          receipt,
          claimId: "completion-drain-during-thread-follow-up",
        });
        expect(completionCollision?.claimBusy).toBe(true);
        inboxHarness.activeRun = {
          inFlight: true,
          runId: "run-started-during-thread-follow-up",
          threadId,
          turnId: "turn-started-during-thread-follow-up",
        };
        inboxHarness.clearActiveRunAfterLookup = true;
      };
    };
    await createSweepHandler();
    const onRunComplete = inboxHarness.completeRun;
    if (!onRunComplete) throw new Error("Run completion callback not captured");

    await onRunComplete(
      {
        events: [],
        runId: "run-starting-thread-scoped-drain",
        startedAt: Date.now() - 1_000,
        status: "completed",
        threadId,
        turnId: "turn-starting-thread-scoped-drain",
      },
      threadId,
    );

    await vi.waitFor(
      async () => {
        await expect(
          getQueuedSubmissionReceipt(threadId, messageId),
        ).resolves.toMatchObject({ state: "submitted" });
      },
      { timeout: 10_000 },
    );
    expect(inboxHarness.admissionAttempts).toEqual([messageId, messageId]);
    expect(inboxHarness.admissions).toHaveLength(1);
    expect(inboxHarness.claimBusyCount).toBe(2);
  }, 20_000);

  it("surfaces an active-run lookup failure when another drain holds the receipt claim", async () => {
    const threadId = `thread-${randomUUID()}`;
    const messageId = `queued-${randomUUID()}`;
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    await createThread(actor.email, { id: threadId });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: { id: messageId, threadId, text: messageId },
      },
      { actor },
    );
    const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
    if (!receipt) throw new Error("Queued receipt disappeared before claim");
    await mutateThreadQueuedMessages(threadId, {
      type: "claimFromInbox",
      receipt,
      claimId: "other-drain",
    });

    inboxHarness.failActiveRunCheckThreadId = threadId;
    const runSweep = await createSweepHandler();

    try {
      inboxHarness.queueMutations.length = 0;
      const response = await runSweep();

      expect(response.status).toBe(500);
      await expect(response.json()).resolves.toMatchObject({
        queuedSubmissionDrain: {
          claimed: 0,
          failed: 1,
          scanned: 1,
        },
      });
      expect(inboxHarness.queueMutations).toEqual([
        { threadId, type: "claimFromInbox" },
      ]);
      expect(inboxHarness.admissionAttempts).toEqual([]);
      await expect(
        getQueuedSubmissionReceipt(threadId, messageId),
      ).resolves.toMatchObject({ state: "queued" });
    } finally {
      await mutateThreadQueuedMessages(threadId, {
        type: "release",
        messageId,
        claimId: "other-drain",
      });
      consoleError.mockRestore();
    }
  }, 20_000);

  it("surfaces an active-run lookup failure even if another drain submits the receipt", async () => {
    const threadId = `thread-${randomUUID()}`;
    const messageId = `queued-${randomUUID()}`;
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    await createThread(actor.email, { id: threadId });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: { id: messageId, threadId, text: messageId },
      },
      { actor },
    );
    inboxHarness.failActiveRunCheckThreadId = threadId;
    inboxHarness.afterInboxClaim = async () => {
      const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
      if (!receipt) throw new Error("Queued receipt disappeared before submit");
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId,
          messageId,
          runId: "run-from-concurrent-drain",
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
    };
    const runSweep = await createSweepHandler();

    try {
      const response = await runSweep();

      expect(response.status).toBe(500);
      await expect(response.json()).resolves.toMatchObject({
        queuedSubmissionDrain: {
          claimed: 1,
          failed: 1,
          scanned: 1,
          submitted: 1,
        },
      });
      expect(inboxHarness.admissionAttempts).toEqual([]);
      await expect(
        getQueuedSubmissionReceipt(threadId, messageId),
      ).resolves.toMatchObject({ state: "submitted" });
    } finally {
      consoleError.mockRestore();
    }
  }, 20_000);

  it.each(["before draining", "during admission"])(
    "keeps a follow-up queued when approval pauses %s",
    async (timing) => {
      const threadId = `thread-${randomUUID()}`;
      const actor = { email: "inbox-owner@example.com", anonymous: false };
      const pausedRunId = `paused-${randomUUID()}`;
      const turnId = `turn-${randomUUID()}`;
      const messageId = "follow-up-after-approval";
      await createThread(actor.email, { id: threadId });
      await insertRun(pausedRunId, threadId, turnId);
      const approval = {
        ownerEmail: actor.email,
        threadId,
        turnId,
        toolName: "release",
        callId: "release-call",
        approvalKey: "release-approval",
      };
      const pauseForApproval = async () => {
        await createAgentToolApproval(approval);
        await insertRunEvent(
          pausedRunId,
          0,
          JSON.stringify({
            type: "approval_required",
            tool: "release",
            input: {},
            approvalKey: "release-approval",
          }),
        );
        await insertRunEvent(pausedRunId, 1, JSON.stringify({ type: "done" }));
        await updateRunStatus(pausedRunId, "completed");
      };
      if (timing === "before draining") await pauseForApproval();
      await mutateThreadQueuedMessages(
        threadId,
        {
          type: "append",
          message: { id: messageId, threadId, text: "Run after the release" },
        },
        { actor },
      );

      let pauseDuringAdmission = timing === "during admission";
      inboxHarness.admit = async () => {
        if (pauseDuringAdmission) {
          pauseDuringAdmission = false;
          await pauseForApproval();
        }
        const runId = `run-${messageId}`;
        const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
        if (!receipt)
          throw new Error("Queued receipt disappeared before admit");
        const slot = await tryClaimRunSlot(threadId, runId, undefined, {
          turnId: `queued-${messageId}`,
          hasPendingApproval: (tx) =>
            hasPendingCurrentTurnApproval(threadId, tx),
          afterInsert: (tx) =>
            markQueuedSubmissionSubmitted(tx, {
              threadId,
              messageId,
              runId,
              actor,
              message: receipt.message,
            }),
        });
        if (!slot.claimed)
          return {
            status: 409,
            response: {
              code: "run_slot_busy",
              activeRunId: slot.activeRunId,
              retryable: true,
            },
          };
        return runId;
      };
      const runSweep = await createSweepHandler();
      await runSweep();

      expect(inboxHarness.admissions).toEqual([]);
      await expect(
        getQueuedSubmissionReceipt(threadId, messageId),
      ).resolves.toMatchObject({
        state: "queued",
        retryCount: 0,
      });
      const continuationId = `approved-${randomUUID()}`;
      await expect(
        tryClaimRunSlot(threadId, continuationId, undefined, { turnId }),
      ).resolves.toMatchObject({
        claimed: true,
      });
      await expect(consumeAgentToolApproval(approval)).resolves.toBe(true);
      await insertRunEvent(continuationId, 0, JSON.stringify({ type: "done" }));
      await updateRunStatus(continuationId, "completed");
      await runSweep();

      expect(
        inboxHarness.admissions.map((body) => body.agentKitMessageId),
      ).toEqual([messageId]);
      await expect(
        getQueuedSubmissionReceipt(threadId, messageId),
      ).resolves.toMatchObject({
        state: "submitted",
        submittedRunId: `run-${messageId}`,
      });
    },
  );

  it.each([
    { olderOrder: 0, legacy: "none", olderApproval: false },
    { olderOrder: 2, legacy: "none", olderApproval: false },
    { olderOrder: 0, legacy: "older", olderApproval: false },
    { olderOrder: 2, legacy: "both", olderApproval: false },
    { olderOrder: 2, legacy: "both", olderApproval: true },
  ])(
    "protects the newest admitted approval when start times tie ($olderOrder, $legacy, $olderApproval)",
    async ({ olderOrder, legacy, olderApproval }) => {
      const threadId = `thread-${randomUUID()}`;
      const actor = { email: "inbox-owner@example.com", anonymous: false };
      vi.spyOn(Date, "now").mockReturnValue(Date.now());
      await createThread(actor.email, { id: threadId });
      await insertRun("older-run", threadId, "older-turn", {
        continuationOrder: olderOrder,
      });
      if (olderApproval) {
        await createAgentToolApproval({
          ownerEmail: actor.email,
          threadId,
          turnId: "older-turn",
          toolName: "release",
          callId: "older-call",
          approvalKey: "older-approval",
        });
      }
      await updateRunStatus("older-run", "completed");
      await insertRun("paused-run", threadId, "paused-turn");
      await createAgentToolApproval({
        ownerEmail: actor.email,
        threadId,
        turnId: "paused-turn",
        toolName: "release",
        callId: "release-call",
        approvalKey: "release-approval",
      });
      await updateRunStatus("paused-run", "completed");
      if (legacy !== "none") {
        await getDbExec().execute({
          sql: `UPDATE agent_runs SET admission_order = NULL
                WHERE thread_id = ? AND (? OR id = 'older-run')`,
          args: [threadId, legacy === "both"],
        });
      }

      await expect(
        tryClaimRunSlot(threadId, "ordinary-follow-up", undefined, {
          hasPendingApproval: (tx) =>
            hasPendingCurrentTurnApproval(threadId, tx),
        }),
      ).resolves.toMatchObject({ claimed: false, approvalPending: true });
      await expect(
        tryClaimRunSlot(threadId, "interrupting-follow-up", undefined, {
          interruptApprovalPause: true,
        }),
      ).resolves.toMatchObject({ claimed: true });
      await expect(isTurnAborted(threadId, "paused-turn")).resolves.toBe(true);
      await expect(isTurnAborted(threadId, "older-turn")).resolves.toBe(
        olderApproval,
      );
    },
  );

  it.each(["expired", "aborted", "interrupted", "superseded"] as const)(
    "allows queued follow-ups to claim their run slot when approval state is %s",
    async (state) => {
      const threadId = `thread-${randomUUID()}`;
      const turnId = `turn-${randomUUID()}`;
      let approvedTurnId: string | null = null;
      const runId = `paused-${randomUUID()}`;
      const messageId = "follow-up";
      const actor = { email: "inbox-owner@example.com", anonymous: false };
      await createThread(actor.email, { id: threadId });
      if (state === "superseded")
        vi.spyOn(Date, "now").mockReturnValue(Date.now());
      await insertRun(runId, threadId, turnId, {
        ...(state === "superseded" ? { continuationOrder: 2 } : {}),
      });
      await createAgentToolApproval({
        ownerEmail: actor.email,
        threadId,
        turnId,
        toolName: "release",
        callId: "release-call",
        approvalKey: "release-approval",
        ...(state === "expired" ? { expiresAt: Date.now() - 1 } : {}),
      });
      if (state === "aborted") await markTurnAborted(threadId, turnId);
      else await updateRunStatus(runId, "completed");
      if (state === "superseded") {
        await insertRun("later-run", threadId, "later-turn");
        await updateRunStatus("later-run", "completed");
      }
      if (state === "interrupted") {
        approvedTurnId = await resolveAgentToolApprovalTurnId({
          ownerEmail: actor.email,
          threadId,
          requestedTurnId: turnId,
          approvalKeys: ["release-approval"],
        });
        expect(approvedTurnId).toBe(turnId);
        await expect(
          tryClaimRunSlot(threadId, "failed-interruption", undefined, {
            turnId: "failed-interruption-turn",
            interruptApprovalPause: true,
            afterInsert: async () => {
              throw new Error("receipt submission failed");
            },
          }),
        ).rejects.toThrow("receipt submission failed");
        await expect(isTurnAborted(threadId, turnId)).resolves.toBe(false);
      }
      await mutateThreadQueuedMessages(
        threadId,
        {
          type: "append",
          message: {
            id: messageId,
            threadId,
            text: "Queued work",
            ...(state === "interrupted" ? { interruptActiveRun: true } : {}),
          },
        },
        { actor },
      );
      inboxHarness.admit = async () => {
        const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
        if (!receipt)
          throw new Error("Queued receipt disappeared before admit");
        const slot = await tryClaimRunSlot(threadId, "queued-run", undefined, {
          turnId: "queued-turn",
          ...(state === "interrupted" ? { interruptApprovalPause: true } : {}),
          ...(state !== "interrupted"
            ? {
                hasPendingApproval: (tx) =>
                  hasPendingCurrentTurnApproval(threadId, tx),
              }
            : {}),
          afterInsert: (tx) =>
            markQueuedSubmissionSubmitted(tx, {
              threadId,
              messageId,
              runId: "queued-run",
              actor,
              message: receipt.message,
            }),
        });
        expect(slot.claimed).toBe(true);
        return "queued-run";
      };

      const runSweep = await createSweepHandler();
      const response = await runSweep();
      expect(response.status).toBe(200);
      expect(inboxHarness.admissionAttempts).toEqual([messageId]);
      await expect(
        getQueuedSubmissionReceipt(threadId, messageId),
      ).resolves.toMatchObject({
        state: "submitted",
        submittedRunId: "queued-run",
      });
      if (state === "interrupted") {
        await updateRunStatus("queued-run", "completed");
        if (!approvedTurnId)
          throw new Error(
            "Approval did not resolve its turn before interruption",
          );
        await expect(
          tryClaimRunSlot(threadId, "late-approval", undefined, {
            turnId: approvedTurnId,
          }),
        ).resolves.toMatchObject({
          claimed: false,
          turnAborted: true,
        });
      }
    },
  );

  it.each([
    "turn",
    "run",
    "safe-run",
    "run-flush-error",
    "run-stop-failure",
  ] as const)(
    "keeps queued admission consistent with the durable Stop outcome (%s)",
    async (target) => {
      const threadId = `thread-${randomUUID()}`;
      const turnId = `turn-${randomUUID()}`;
      const runId = `paused-${randomUUID()}`;
      const messageId = "follow-up";
      const actor = { email: "user@example.com", anonymous: false };
      await createThread(actor.email, { id: threadId });
      await insertRun(runId, threadId, turnId);
      await createAgentToolApproval({
        ownerEmail: actor.email,
        threadId,
        turnId,
        toolName: "release",
        callId: "release-call",
        approvalKey: "release-approval",
      });
      await updateRunStatus(runId, "completed");
      await mutateThreadQueuedMessages(
        threadId,
        {
          type: "append",
          message: { id: messageId, threadId, text: "Queued work" },
        },
        { actor },
      );
      const actual = await vi.importActual<
        typeof import("../agent/run-store.js")
      >("../agent/run-store.js");
      vi.mocked(getRunById).mockImplementation(actual.getRunById);
      if (target === "safe-run") {
        inboxHarness.safeAbort = async () => false;
        inboxHarness.turnAbort = async () => {
          await markTurnAborted(threadId, turnId);
        };
      }
      if (target === "run-flush-error" || target === "run-stop-failure") {
        inboxHarness.durableAbort = async () => {
          if (target === "run-flush-error")
            await markTurnAborted(threadId, turnId);
          throw new Error("stop persistence or event flush failed");
        };
      }
      inboxHarness.admit = async () => {
        const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
        if (!receipt)
          throw new Error("Queued receipt disappeared before admit");
        const slot = await tryClaimRunSlot(threadId, "queued-run", undefined, {
          turnId: "queued-turn",
          hasPendingApproval: (tx) =>
            hasPendingCurrentTurnApproval(threadId, tx),
          afterInsert: (tx) =>
            markQueuedSubmissionSubmitted(tx, {
              threadId,
              messageId,
              runId: "queued-run",
              actor,
              message: receipt.message,
            }),
        });
        if (!slot.claimed)
          return {
            status: 409,
            response: { code: "run_slot_busy", retryable: true },
          };
        return "queued-run";
      };
      const app = await mountAgentChatRoutes();
      const drains: Promise<unknown>[] = [];
      const response = await runWithRequestContext(
        {
          userEmail: actor.email,
          run: { waitUntil: (promise) => drains.push(promise) },
        },
        () =>
          app.fetch(
            new Request(
              `http://example.test/_agent-native/agent-chat/runs/${target === "turn" ? `turn/${turnId}` : runId}/abort`,
              {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                  threadId,
                  reason: "user",
                  safeBoundary: target === "safe-run",
                }),
              },
            ),
          ),
      );
      expect(response.status).toBe(
        target === "run-flush-error" || target === "run-stop-failure"
          ? 500
          : 200,
      );
      expect(drains).toHaveLength(1);
      await Promise.all(drains);
      if (target === "run-stop-failure") {
        expect(inboxHarness.admissionAttempts).toEqual([messageId]);
        await expect(
          getQueuedSubmissionReceipt(threadId, messageId),
        ).resolves.toMatchObject({ state: "queued", retryCount: 0 });
        return;
      }
      expect(inboxHarness.admissionAttempts).toEqual([messageId]);
      await expect(
        getQueuedSubmissionReceipt(threadId, messageId),
      ).resolves.toMatchObject({
        state: "submitted",
        submittedRunId: "queued-run",
      });
    },
  );

  it.each([false, true])(
    "admits a fresh send only after the approval pause is stopped (%s)",
    async (stopped) => {
      const threadId = `thread-${randomUUID()}`;
      const turnId = `turn-${randomUUID()}`;
      const runId = `paused-${randomUUID()}`;
      const freshTurn = `fresh-${randomUUID()}`;
      const messageId = `message-${randomUUID()}`;
      const ownerEmail = "user@example.com";
      await createThread(ownerEmail, { id: threadId });
      await insertRun(runId, threadId, turnId);
      await createAgentToolApproval({
        ownerEmail,
        threadId,
        turnId,
        toolName: "release",
        callId: "release-call",
        approvalKey: "release-approval",
      });
      await updateRunStatus(runId, "completed");
      if (stopped) await markTurnAborted(threadId, turnId);
      const { createProductionAgentHandler } = await vi.importActual<
        typeof import("../agent/production-agent.js")
      >("../agent/production-agent.js");
      const stream = vi.fn(async function* () {
        yield {
          type: "assistant-content" as const,
          parts: [{ type: "text" as const, text: "Done." }],
        };
        yield { type: "stop" as const, reason: "end_turn" as const };
      });
      const handler = createProductionAgentHandler({
        systemPrompt: "Test",
        actions: {},
        assertAiSetupReady: async () => {},
        durableBackgroundRuns: false,
        engine: {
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
          stream,
        },
      });
      const event = mockEvent(
        new Request("http://example.test/_agent-native/agent-chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            message: "New work",
            threadId,
            turnId: freshTurn,
            agentKitMessageId: messageId,
            submissionPayload: { id: messageId, threadId, text: "New work" },
          }),
        }),
      );
      const result = await runWithRequestContext(
        { userEmail: ownerEmail, run: {} },
        () => handler(event),
      );
      if (!stopped) {
        expect(event.res.status).toBe(202);
        await expect(
          getQueuedSubmissionReceipt(threadId, messageId),
        ).resolves.toMatchObject({ state: "queued" });
        expect(stream).not.toHaveBeenCalled();
        return;
      }
      expect(event.res.status).not.toBe(202);
      expect(result).toBeInstanceOf(ReadableStream);
      await new Response(result as ReadableStream).text();
      await expect(
        getQueuedSubmissionReceipt(threadId, messageId),
      ).resolves.toBeNull();
      const fresh = await getDbExec().execute({
        sql: `SELECT id, status FROM agent_runs WHERE thread_id = ? AND turn_id = ?`,
        args: [threadId, freshTurn],
      });
      expect(fresh.rows.map(({ status }) => ({ status }))).toEqual([
        { status: "completed" },
      ]);
      const { getRun } = await import("../agent/run-manager.js");
      await getRun(String(fresh.rows[0].id))?.finalized;
    },
  );

  it.each([
    {
      scenario: "conflicting payload",
      secondText: "Conflicting submission",
      cancel: false,
      code: "queued_message_id_conflict",
      error: "This message ID was already used for a different submission",
      state: "queued",
    },
    {
      scenario: "cancelled matching payload",
      secondText: "First submission",
      cancel: true,
      code: "queued_message_id_terminal",
      error: "This message ID is no longer available for submission",
      state: "removed",
    },
  ])(
    "rejects a late $scenario after the run slot is claimed",
    async ({ secondText, cancel, code, error, state }) => {
      inboxHarness.useProductionHandler = true;
      const threadId = `thread-${randomUUID()}`;
      const turnId = `turn-${randomUUID()}`;
      const messageId = `message-${randomUUID()}`;
      const ownerEmail = "user@example.com";
      const refusedRunId = `refused-${randomUUID()}`;
      await createThread(ownerEmail, {
        id: threadId,
        source: { appId: QUEUED_TEST_APP_ID },
      });
      let release!: () => void;
      let reportClaim!: (runId: string) => void;
      const claimed = new Promise<string>((resolve) => (reportClaim = resolve));
      const barrier = new Promise<void>((resolve) => (release = resolve));
      inboxHarness.afterRunSlotClaim = async (runId) => {
        reportClaim(runId);
        await barrier;
      };
      inboxHarness.productionEngine = {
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
        stream: async function* () {
          yield { type: "stop" as const, reason: "end_turn" as const };
        },
      };
      const app = await mountAgentChatRoutes({ durableBackgroundRuns: false });
      const post = (text: string, submittedTurnId: string, resume = false) =>
        runWithRequestContext({ userEmail: ownerEmail, run: {} }, () =>
          app.fetch(
            new Request("http://example.test/_agent-native/agent-chat", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                message: text,
                threadId,
                turnId: submittedTurnId,
                agentKitMessageId: messageId,
                submissionPayload: { id: messageId, threadId, text },
                ...(resume
                  ? {
                      metadata: {
                        custom: {
                          agentNativeResumeAfterSetup: true,
                          agentNativeRecoveryOfRunId: refusedRunId,
                        },
                      },
                    }
                  : {}),
              }),
            }),
          ),
        );
      const first = post("First submission", turnId, true);
      const runId = await Promise.race([
        claimed,
        first.then(async (response) => {
          throw new Error(
            `First POST returned ${response.status}: ${await response.clone().text()}`,
          );
        }),
      ]);
      let second: Response;
      let queuedThread: Awaited<ReturnType<typeof getThread>>;
      let queuedReceipt: Awaited<ReturnType<typeof getQueuedSubmissionReceipt>>;
      let terminalSnapshot: { status: number; body: unknown } | undefined;
      let cancelReceiptUpdated: boolean | undefined;
      const readActiveRun = () =>
        runWithRequestContext({ userEmail: ownerEmail, run: {} }, () =>
          app.fetch(
            new Request(
              `http://example.test/_agent-native/agent-chat/runs/active?threadId=${encodeURIComponent(threadId)}`,
            ),
          ),
        );
      try {
        expect(
          await claimSetupResume({
            ownerEmail,
            threadId,
            refusedRunId,
            turnId: "another-turn",
          }),
        ).toBeNull();
        second = await post(secondText, `turn-${randomUUID()}`);
        if (cancel) {
          const result = await mutateThreadQueuedMessages(threadId, {
            type: "cancel",
            messageId,
          });
          cancelReceiptUpdated = result?.receiptUpdated;
        }
        queuedThread = await getThread(threadId);
        queuedReceipt = await getQueuedSubmissionReceipt(threadId, messageId);
        inboxHarness.useRealActiveRunLookup = true;
        inboxHarness.afterTerminalWrite = async (writtenRunId) => {
          if (writtenRunId !== runId) return;
          const response = await readActiveRun();
          terminalSnapshot = {
            status: response.status,
            body: await response.json(),
          };
        };
      } finally {
        release();
      }
      const firstResponse = await first;
      expect(cancelReceiptUpdated).toBe(cancel ? true : undefined);
      expect.soft(firstResponse.status).toBe(409);
      expect.soft(await firstResponse.json()).toEqual({
        error,
        code,
        retryable: false,
      });
      expect(second.status).toBe(202);
      expect(queuedReceipt).toMatchObject({
        state,
        actor: { email: ownerEmail, anonymous: false },
        message: { text: secondText },
      });
      await expect(
        getQueuedSubmissionReceipt(threadId, messageId),
      ).resolves.toEqual(queuedReceipt);
      const rows = await getDbExec().execute({
        sql: `SELECT status, terminal_reason, error_code FROM agent_runs WHERE id = ?`,
        args: [runId],
      });
      expect(rows.rows).toHaveLength(1);
      expect.soft(rows.rows[0]).toMatchObject({
        status: "errored",
        terminal_reason: `error:${code}`,
        error_code: code,
      });
      expect.soft(terminalSnapshot).toMatchObject({
        status: 200,
        body: {
          runId,
          status: "errored",
          terminalReason: `error:${code}`,
          retryable: false,
        },
      });
      const activeResponse = await readActiveRun();
      expect(activeResponse.status).toBe(200);
      await expect(activeResponse.json()).resolves.toMatchObject({
        runId,
        status: "errored",
        terminalReason: `error:${code}`,
        retryable: false,
      });
      expect((await getThread(threadId))?.threadData).toEqual(
        queuedThread?.threadData,
      );
      const retryClaim = await claimSetupResume({
        ownerEmail,
        threadId,
        refusedRunId,
        turnId: "another-turn",
      });
      expect(retryClaim).not.toBeNull();
      await retryClaim?.release();
    },
  );

  it("keeps the winning setup-resume claim when a same-turn submission loses the slot", async () => {
    inboxHarness.useProductionHandler = true;
    const threadId = randomUUID();
    const turnId = randomUUID();
    const messageId = randomUUID();
    const refusedRunId = randomUUID();
    const ownerEmail = "user@example.com";
    await createThread(ownerEmail, {
      id: threadId,
      source: { appId: QUEUED_TEST_APP_ID },
    });
    const claimed = Promise.withResolvers<string>();
    const prepare = Promise.withResolvers<void>();
    inboxHarness.afterRunSlotClaim = async (runId) => {
      claimed.resolve(runId);
      await prepare.promise;
    };
    inboxHarness.productionEngine = {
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
      stream: async function* () {
        yield { type: "stop" as const, reason: "end_turn" as const };
      },
    };
    const app = await mountAgentChatRoutes({ durableBackgroundRuns: false });
    const post = () =>
      runWithRequestContext({ userEmail: ownerEmail, run: {} }, () =>
        app.fetch(
          new Request("http://example.test/_agent-native/agent-chat", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              message: "Resume",
              threadId,
              turnId,
              agentKitMessageId: messageId,
              submissionPayload: { id: messageId, threadId, text: "Resume" },
              metadata: {
                custom: {
                  agentNativeResumeAfterSetup: true,
                  agentNativeRecoveryOfRunId: refusedRunId,
                },
              },
            }),
          }),
        ),
      );
    const winner = post();
    const runId = await Promise.race([
      claimed.promise,
      winner.then(async (response) => {
        throw new Error(
          `First POST returned ${response.status}: ${await response.clone().text()}`,
        );
      }),
    ]);
    try {
      await (await post()).text();
      const competingClaim = await claimSetupResume({
        ownerEmail,
        threadId,
        refusedRunId,
        turnId: randomUUID(),
      });
      expect.soft(competingClaim).toBeNull();
      await competingClaim?.release();
    } finally {
      prepare.resolve();
    }
    const accepted = await winner;
    expect(accepted.status).toBe(200);
    expect(accepted.headers.get("X-Run-Id")).toBe(runId);
    await accepted.text();
  });

  it("reports an unrelated preparation failure as retryable through the active-run route", async () => {
    inboxHarness.useProductionHandler = true;
    const threadId = `thread-${randomUUID()}`;
    const turnId = `turn-${randomUUID()}`;
    const messageId = `message-${randomUUID()}`;
    const ownerEmail = "user@example.com";
    await createThread(ownerEmail, {
      id: threadId,
      source: { appId: QUEUED_TEST_APP_ID },
    });
    let release!: () => void;
    let reportClaim!: (runId: string) => void;
    const claimed = new Promise<string>((resolve) => (reportClaim = resolve));
    const barrier = new Promise<void>((resolve) => (release = resolve));
    inboxHarness.afterRunSlotClaim = async (runId) => {
      reportClaim(runId);
      await barrier;
    };
    inboxHarness.productionEngine = {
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
      stream: async function* () {
        yield { type: "stop" as const, reason: "end_turn" as const };
      },
    };
    const app = await mountAgentChatRoutes({ durableBackgroundRuns: false });
    const first = runWithRequestContext(
      { userEmail: ownerEmail, run: {} },
      () =>
        app.fetch(
          new Request("http://example.test/_agent-native/agent-chat", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              message: "First submission",
              threadId,
              turnId,
              agentKitMessageId: messageId,
              submissionPayload: {
                id: messageId,
                threadId,
                text: "First submission",
              },
            }),
          }),
        ),
    );
    const runId = await Promise.race([
      claimed,
      first.then(async (response) => {
        throw new Error(
          `First POST returned ${response.status}: ${await response.clone().text()}`,
        );
      }),
    ]);
    try {
      await getDbExec().execute({
        sql: `UPDATE chat_threads SET thread_data = ? WHERE id = ?`,
        args: ["[]", threadId],
      });
    } finally {
      release();
    }
    const response = await first;
    expect(response.status).toBe(500);
    const rows = await getDbExec().execute({
      sql: `SELECT status, terminal_reason, error_code, error_detail FROM agent_runs WHERE id = ?`,
      args: [runId],
    });
    expect(rows.rows).toEqual([
      {
        status: "errored",
        terminal_reason: "run_preparation_failed",
        error_code: "run_preparation_failed",
        error_detail: "Agent chat thread data is not valid JSON.",
      },
    ]);
    inboxHarness.useRealActiveRunLookup = true;
    const activeResponse = await runWithRequestContext(
      { userEmail: ownerEmail, run: {} },
      () =>
        app.fetch(
          new Request(
            `http://example.test/_agent-native/agent-chat/runs/active?threadId=${encodeURIComponent(threadId)}`,
          ),
        ),
    );
    expect(activeResponse.status).toBe(200);
    await expect(activeResponse.json()).resolves.toMatchObject({
      runId,
      status: "errored",
      terminalReason: "run_preparation_failed",
      retryable: true,
    });
  });

  it("blocks a non-retryable thrown admission and advances the same-thread queue", async () => {
    const threadId = `thread-${randomUUID()}`;
    const headMessageId = "non-retryable-admission-head";
    const nextMessageId = "next-after-non-retryable-admission";
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    await createThread(actor.email, { id: threadId });
    for (const messageId of [headMessageId, nextMessageId]) {
      await mutateThreadQueuedMessages(
        threadId,
        {
          type: "append",
          message: { id: messageId, threadId, text: messageId },
        },
        { actor },
      );
    }
    inboxHarness.admissionThrow = {
      messageId: headMessageId,
      error: Object.assign(new Error("invalid admission"), {
        retryable: false,
      }),
    };
    inboxHarness.admit = async (body) => {
      const receipt = await getQueuedSubmissionReceipt(
        String(body.threadId),
        String(body.agentKitMessageId),
      );
      if (!receipt) throw new Error("Queued receipt disappeared before admit");
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId: receipt.threadId,
          messageId: receipt.messageId,
          runId: `run-${receipt.messageId}`,
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
      return `run-${receipt.messageId}`;
    };

    try {
      const sweep = await createSweepHandler();
      const response = await sweep();

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({
        queuedSubmissionDrain: {
          scanned: 2,
          blocked: 1,
          submitted: 1,
          deferred: 0,
          failed: 0,
        },
      });
      expect(inboxHarness.admissionAttempts).toEqual([
        headMessageId,
        nextMessageId,
      ]);
      expect(
        inboxHarness.admissions.map((body) => body.queuedMessageId),
      ).toEqual([nextMessageId]);
      await expect(
        getQueuedSubmissionReceipt(threadId, headMessageId),
      ).resolves.toMatchObject({ state: "blocked", retryCount: 0 });
      await expect(
        getQueuedSubmissionReceipt(threadId, nextMessageId),
      ).resolves.toMatchObject({ state: "submitted" });
    } finally {
      consoleError.mockRestore();
    }
  }, 20_000);

  it("caps retries for a retryable thrown admission and advances the same-thread queue", async () => {
    const threadId = `thread-${randomUUID()}`;
    const headMessageId = "retryable-admission-head";
    const nextMessageId = "next-after-retryable-admission";
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    await createThread(actor.email, { id: threadId });
    for (const messageId of [headMessageId, nextMessageId]) {
      await mutateThreadQueuedMessages(
        threadId,
        {
          type: "append",
          message: { id: messageId, threadId, text: messageId },
        },
        { actor },
      );
    }
    inboxHarness.admissionThrow = {
      messageId: headMessageId,
      error: Object.assign(new Error("temporary admission failure"), {
        retryable: true,
      }),
    };
    inboxHarness.admit = async (body) => {
      const receipt = await getQueuedSubmissionReceipt(
        String(body.threadId),
        String(body.agentKitMessageId),
      );
      if (!receipt) throw new Error("Queued receipt disappeared before admit");
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId: receipt.threadId,
          messageId: receipt.messageId,
          runId: `run-${receipt.messageId}`,
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
      return `run-${receipt.messageId}`;
    };

    let now = Date.now();
    const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
    try {
      const sweep = await createSweepHandler();
      let headReceipt = await getQueuedSubmissionReceipt(
        threadId,
        headMessageId,
      );
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const response = await sweep();
        expect(response.status).toBe(200);
        headReceipt = await getQueuedSubmissionReceipt(threadId, headMessageId);
        if (headReceipt?.state === "blocked") break;
        now += 10_001;
      }

      expect(headReceipt).toMatchObject({ state: "blocked", retryCount: 5 });
      expect(
        inboxHarness.admissionAttempts.filter((id) => id === headMessageId),
      ).toHaveLength(6);
      expect(
        inboxHarness.admissions.map((body) => body.queuedMessageId),
      ).toEqual([nextMessageId]);
      await expect(
        getQueuedSubmissionReceipt(threadId, nextMessageId),
      ).resolves.toMatchObject({ state: "submitted" });
    } finally {
      clock.mockRestore();
      consoleError.mockRestore();
    }
  }, 20_000);

  it("counts and blocks retries after the promotion claim expires during admission", async () => {
    const threadId = `thread-${randomUUID()}`;
    const headMessageId = "expired-promotion-retry-head";
    const nextMessageId = "next-after-expired-promotion-retries";
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    await createThread(actor.email, { id: threadId });
    for (const messageId of [headMessageId, nextMessageId]) {
      await mutateThreadQueuedMessages(
        threadId,
        {
          type: "append",
          message: { id: messageId, threadId, text: messageId },
        },
        { actor },
      );
    }
    let now = Date.now();
    const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
    inboxHarness.admit = async (body) => {
      const messageId = String(body.agentKitMessageId);
      if (messageId === headMessageId) {
        now += 60_001;
        throw new Error("admission failed after promotion claim expired");
      }
      const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
      if (!receipt) throw new Error("Queued receipt disappeared before admit");
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId,
          messageId,
          runId: `run-${messageId}`,
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
      return `run-${messageId}`;
    };

    try {
      const sweep = await createSweepHandler();
      let headReceipt = await getQueuedSubmissionReceipt(
        threadId,
        headMessageId,
      );
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const response = await sweep();
        expect(response.status).toBe(200);
        headReceipt = await getQueuedSubmissionReceipt(threadId, headMessageId);
        if (headReceipt?.state === "blocked") break;
        now += 10_001;
      }

      expect(headReceipt).toMatchObject({ state: "blocked", retryCount: 5 });
      expect((await sweep()).status).toBe(200);
      expect(
        inboxHarness.admissionAttempts.filter(
          (messageId) => messageId === headMessageId,
        ),
      ).toHaveLength(6);
      expect(
        inboxHarness.admissions.map((body) => body.queuedMessageId),
      ).toEqual([nextMessageId]);
      await expect(
        getQueuedSubmissionReceipt(threadId, nextMessageId),
      ).resolves.toMatchObject({ state: "submitted" });
    } finally {
      clock.mockRestore();
      consoleError.mockRestore();
    }
  }, 20_000);

  it("admits a completion-drain receipt that waited out a busy thread without a sweep", async () => {
    const threadId = `thread-${randomUUID()}`;
    const headMessageId = "busy-completion-head";
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    await createThread(actor.email, { id: threadId });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: { id: headMessageId, threadId, text: headMessageId },
      },
      { actor },
    );
    inboxHarness.admit = async (body) => {
      const receipt = await getQueuedSubmissionReceipt(
        String(body.threadId),
        String(body.agentKitMessageId),
      );
      if (!receipt) throw new Error("Queued receipt disappeared before admit");
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId: receipt.threadId,
          messageId: receipt.messageId,
          runId: `run-${receipt.messageId}`,
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
      return `run-${receipt.messageId}`;
    };
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      await createSweepHandler();
      inboxHarness.activeRun = {
        runId: "run-busy-at-completion",
        threadId,
        turnId: "turn-busy-at-completion",
        status: "running",
        inFlight: true,
      };
      const completeRun = inboxHarness.completeRun;
      if (!completeRun) throw new Error("Run completion callback not captured");
      await completeRun(
        {
          events: [],
          runId: "run-busy-at-completion",
          startedAt: Date.now() - 1_000,
          status: "completed",
          threadId,
          turnId: "turn-busy-at-completion",
        },
        threadId,
      );
      // The thread stays busy longer than the drain's stable-idle window.
      await new Promise((resolve) => setTimeout(resolve, 3_000));
      expect(inboxHarness.admissions).toEqual([]);
      inboxHarness.activeRun = null;

      await vi.waitFor(
        () => {
          expect(
            inboxHarness.admissions.map((body) => body.agentKitMessageId),
          ).toEqual([headMessageId]);
        },
        { timeout: 5_000 },
      );
    } finally {
      inboxHarness.activeRun = null;
      consoleError.mockRestore();
    }
  }, 20_000);

  it("logs and leaves a receipt queued once its thread stays busy past the retry limit", async () => {
    const threadId = `thread-${randomUUID()}`;
    const headMessageId = "busy-forever-head";
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    await createThread(actor.email, { id: threadId });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: { id: headMessageId, threadId, text: headMessageId },
      },
      { actor },
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const start = Date.now();
    let offset = 0;
    const clock = vi
      .spyOn(Date, "now")
      .mockImplementation(() => start + offset);
    try {
      await createSweepHandler();
      inboxHarness.activeRun = {
        runId: "run-busy-forever",
        threadId,
        turnId: "turn-busy-forever",
        status: "running",
        inFlight: true,
      };
      const completeRun = inboxHarness.completeRun;
      if (!completeRun) throw new Error("Run completion callback not captured");
      await completeRun(
        {
          events: [],
          runId: "run-busy-forever",
          startedAt: Date.now() - 1_000,
          status: "completed",
          threadId,
          turnId: "turn-busy-forever",
        },
        threadId,
      );
      // Let the first busy check defer the receipt, then pass the retry limit
      // (10 minutes, matching QUEUED_SUBMISSION_BUSY_RETRY_LIMIT_MS).
      await new Promise((resolve) => setTimeout(resolve, 2_500));
      offset = 10 * 60_000 + 1;

      await vi.waitFor(
        () => {
          expect(consoleError).toHaveBeenCalledWith(
            expect.stringContaining("stayed behind a busy thread"),
          );
        },
        { timeout: 8_000 },
      );
      expect(inboxHarness.admissions).toEqual([]);
      await expect(
        getQueuedSubmissionReceipt(threadId, headMessageId),
      ).resolves.toMatchObject({ state: "queued" });
    } finally {
      inboxHarness.activeRun = null;
      clock.mockRestore();
      consoleError.mockRestore();
    }
  }, 20_000);

  it("renews a promotion claim while queued admission is pending", async () => {
    const threadId = "queued-promotion-renewal-thread";
    const messageId = "queued-promotion-renewal-message";
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    // raw-sql-ok: createThread binds this fixture id through the shared store.
    await createThread(actor.email, { id: threadId });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: { id: messageId, threadId, text: messageId },
      },
      { actor },
    );

    let signalAdmissionStarted!: () => void;
    const admissionStarted = new Promise<void>((resolve) => {
      signalAdmissionStarted = resolve;
    });
    let finishAdmission!: () => void;
    const admissionPaused = new Promise<void>((resolve) => {
      finishAdmission = resolve;
    });
    inboxHarness.admit = async (body) => {
      signalAdmissionStarted();
      await admissionPaused;
      const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
      if (!receipt) throw new Error("Queued receipt disappeared before admit");
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId,
          messageId,
          runId: `run-${String(body.queuedMessageId)}`,
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
      return `run-${messageId}`;
    };

    const sweep = await createSweepHandler();
    let sweepPromise: ReturnType<typeof sweep> | undefined;
    const scheduleInterval = globalThis.setInterval;
    const cancelInterval = globalThis.clearInterval;
    const renewalTimer = {} as ReturnType<typeof setInterval>;
    const renewalCallbacks: Array<() => void> = [];
    let renewalTimerCleared = false;
    const setIntervalSpy = vi
      .spyOn(globalThis, "setInterval")
      .mockImplementation((handler, delay, ...args) => {
        if (delay === 20_000) {
          renewalCallbacks.push(
            AsyncResource.bind(handler as () => void, "queued-claim-renewal"),
          );
          return renewalTimer;
        }
        return scheduleInterval(handler, delay, ...args);
      });
    const clearIntervalSpy = vi
      .spyOn(globalThis, "clearInterval")
      .mockImplementation((timer) => {
        if (timer === renewalTimer) {
          renewalTimerCleared = true;
          return;
        }
        cancelInterval(timer);
      });
    const claimStartedAt = Date.now();
    let now = claimStartedAt;
    const clock = vi.spyOn(Date, "now").mockImplementation(() => now);
    const readClaimExpiry = async () => {
      const thread = await getThread(threadId);
      const threadData = JSON.parse(thread?.threadData ?? "{}") as {
        queuedMessages?: Array<{ promotionClaim?: { expiresAt?: number } }>;
      };
      return threadData.queuedMessages?.[0]?.promotionClaim?.expiresAt;
    };
    const waitForClaimExpiry = async (expected: number) => {
      let actual: number | undefined;
      for (let attempt = 0; attempt < 40; attempt += 1) {
        actual = await readClaimExpiry();
        if (actual === expected) return;
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      throw new Error(
        `Promotion claim was not renewed to ${expected}; got ${actual}`,
      );
    };
    try {
      sweepPromise = sweep();
      await admissionStarted;
      expect(renewalCallbacks).toHaveLength(1);
      const renewClaim = renewalCallbacks[0];
      if (!renewClaim)
        throw new Error("Claim renewal timer was not registered");
      now += 20_000;
      renewClaim();
      await waitForClaimExpiry(claimStartedAt + 80_000);
      now += 20_000;
      renewClaim();
      await waitForClaimExpiry(claimStartedAt + 100_000);
      now = claimStartedAt + 60_000;
      renewClaim();
      expect(renewalTimerCleared).toBe(true);
      expect(await readClaimExpiry()).toBe(claimStartedAt + 100_000);

      now = claimStartedAt + 100_001;
      const expiredReceipt = await getQueuedSubmissionReceipt(
        threadId,
        messageId,
      );
      if (!expiredReceipt)
        throw new Error("Queued receipt disappeared before claim recovery");
      const replacementClaim = await mutateThreadQueuedMessages(threadId, {
        type: "claimFromInbox",
        receipt: expiredReceipt,
        claimId: "recovery-sweeper",
      });
      expect(replacementClaim?.claimedMessage?.promotionClaim).toMatchObject({
        id: "recovery-sweeper",
        expiresAt: claimStartedAt + 160_001,
      });
      await mutateThreadQueuedMessages(threadId, {
        type: "release",
        messageId,
        claimId: "recovery-sweeper",
      });

      finishAdmission();
      expect((await sweepPromise).status).toBe(200);
      expect(renewalTimerCleared).toBe(true);
      await expect(
        getQueuedSubmissionReceipt(threadId, messageId),
      ).resolves.toMatchObject({
        state: "submitted",
        submittedRunId: `run-${messageId}`,
      });
    } finally {
      finishAdmission();
      await sweepPromise?.catch(() => undefined);
      clock.mockRestore();
      setIntervalSpy.mockRestore();
      clearIntervalSpy.mockRestore();
    }
  }, 20_000);

  it.each([
    ["after admission throws", true, 2, "queued"],
    ["after admission returns", false, 3, "submitted"],
  ] as const)(
    "defers a thread when receipt verification fails %s",
    async (_caseName, throwAdmission, failedRead, headState) => {
      const threadId = `thread-${randomUUID()}`;
      const otherThreadId = `thread-${randomUUID()}`;
      const headMessageId = "receipt-verification-head";
      const laterMessageId = "later-after-receipt-verification";
      const independentMessageId = "independent-after-receipt-verification";
      const actor = { email: "inbox-owner@example.com", anonymous: false };
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      await createThread(actor.email, { id: threadId });
      await createThread(actor.email, { id: otherThreadId });
      for (const [receiptThreadId, messageId] of [
        [threadId, headMessageId],
        [threadId, laterMessageId],
        [otherThreadId, independentMessageId],
      ] as const) {
        await mutateThreadQueuedMessages(
          receiptThreadId,
          {
            type: "append",
            message: {
              id: messageId,
              threadId: receiptThreadId,
              text: messageId,
            },
          },
          { actor },
        );
      }
      if (throwAdmission) {
        inboxHarness.admissionThrow = {
          messageId: headMessageId,
          error: new Error("admission failed"),
        };
      }
      inboxHarness.failReceiptRead = {
        threadId,
        messageId: headMessageId,
        call: failedRead,
      };
      inboxHarness.admit = async (body) => {
        const receipt = await getQueuedSubmissionReceipt(
          String(body.threadId),
          String(body.agentKitMessageId),
        );
        if (!receipt)
          throw new Error("Queued receipt disappeared before admit");
        const db = getDbExec();
        if (!db.transaction)
          throw new Error("Test database has no transaction");
        await db.transaction((tx) =>
          markQueuedSubmissionSubmitted(tx, {
            threadId: receipt.threadId,
            messageId: receipt.messageId,
            runId: `run-${receipt.messageId}`,
            actor: receipt.actor,
            message: receipt.message,
          }),
        );
        return `run-${receipt.messageId}`;
      };

      try {
        const sweep = await createSweepHandler();
        const response = await sweep();

        expect(response.status).toBe(500);
        await expect(response.json()).resolves.toMatchObject({
          queuedSubmissionDrain: {
            scanned: 3,
            claimed: 2,
            submitted: 1,
            deferred: 2,
            failed: 1,
          },
        });
        expect(inboxHarness.admissionAttempts).toEqual([
          headMessageId,
          independentMessageId,
        ]);
        expect(
          inboxHarness.admissions.some(
            (body) => body.queuedMessageId === laterMessageId,
          ),
        ).toBe(false);
        const headReceipt = await getQueuedSubmissionReceipt(
          threadId,
          headMessageId,
        );
        expect(headReceipt).toMatchObject({
          state: headState,
          retryCount: throwAdmission ? 1 : 0,
        });
        if (throwAdmission) {
          expect(headReceipt?.retryAfter).toEqual(expect.any(Number));
        }
        await expect(
          getQueuedSubmissionReceipt(threadId, laterMessageId),
        ).resolves.toMatchObject({ state: "queued" });
        await expect(
          getQueuedSubmissionReceipt(otherThreadId, independentMessageId),
        ).resolves.toMatchObject({ state: "submitted" });
      } finally {
        consoleError.mockRestore();
      }
    },
    20_000,
  );

  it("retries and defers a thread when the claimed receipt read fails", async () => {
    const threadId = `thread-${randomUUID()}`;
    const otherThreadId = `thread-${randomUUID()}`;
    const headMessageId = "claimed-receipt-read-head";
    const laterMessageId = "later-after-claimed-receipt-read";
    const independentMessageId = "independent-after-claimed-receipt-read";
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    await createThread(actor.email, { id: threadId });
    await createThread(actor.email, { id: otherThreadId });
    for (const [receiptThreadId, messageId] of [
      [threadId, headMessageId],
      [threadId, laterMessageId],
      [otherThreadId, independentMessageId],
    ] as const) {
      await mutateThreadQueuedMessages(
        receiptThreadId,
        {
          type: "append",
          message: {
            id: messageId,
            threadId: receiptThreadId,
            text: messageId,
          },
        },
        { actor },
      );
    }
    inboxHarness.failReceiptRead = {
      threadId,
      messageId: headMessageId,
      call: 1,
    };
    inboxHarness.admit = async (body) => {
      const receiptThreadId = String(body.threadId);
      const messageId = String(body.agentKitMessageId);
      const receipt = await getQueuedSubmissionReceipt(
        receiptThreadId,
        messageId,
      );
      if (!receipt) throw new Error("Queued receipt disappeared before admit");
      const runId = `run-${messageId}`;
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId: receiptThreadId,
          messageId,
          runId,
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
      return runId;
    };

    try {
      const sweep = await createSweepHandler();
      const response = await sweep();

      expect(response.status).toBe(500);
      await expect(response.json()).resolves.toMatchObject({
        queuedSubmissionDrain: {
          scanned: 3,
          claimed: 2,
          submitted: 1,
          deferred: 2,
          failed: 1,
        },
      });
      expect(inboxHarness.admissionAttempts).toEqual([independentMessageId]);
      const headReceipt = await getQueuedSubmissionReceipt(
        threadId,
        headMessageId,
      );
      expect(headReceipt).toMatchObject({
        state: "queued",
        retryCount: 1,
        retryAfter: expect.any(Number),
      });
      expect(headReceipt?.retryAfter).toBeGreaterThan(Date.now());
      await expect(
        getQueuedSubmissionReceipt(threadId, laterMessageId),
      ).resolves.toMatchObject({ state: "queued" });
      await expect(
        getQueuedSubmissionReceipt(otherThreadId, independentMessageId),
      ).resolves.toMatchObject({ state: "submitted" });
    } finally {
      consoleError.mockRestore();
    }
  }, 20_000);

  it("does not spend admission retries when active-run lookup fails", async () => {
    const threadId = `thread-${randomUUID()}`;
    const otherThreadId = `thread-${randomUUID()}`;
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    await createThread(actor.email, { id: threadId });
    await createThread(actor.email, { id: otherThreadId });
    for (const [receiptThreadId, message] of [
      [threadId, { id: "retry-head" }],
      [threadId, { id: "later-same-thread" }],
      [otherThreadId, { id: "independent-thread" }],
    ] as const) {
      await mutateThreadQueuedMessages(
        receiptThreadId,
        {
          type: "append",
          message: {
            ...message,
            threadId: receiptThreadId,
            text: message.id,
          },
        },
        { actor },
      );
    }
    inboxHarness.failActiveRunCheckThreadId = threadId;
    inboxHarness.admit = async (body) => {
      const receiptThreadId = String(body.threadId);
      const messageId = String(body.agentKitMessageId);
      const receipt = await getQueuedSubmissionReceipt(
        receiptThreadId,
        messageId,
      );
      if (!receipt) throw new Error("Queued receipt disappeared before admit");
      const runId = `run-${messageId}`;
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId: receiptThreadId,
          messageId,
          runId,
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
      return runId;
    };

    const h3App = createApp();
    createAgentChatPlugin({
      actions: () => ({}),
      a2aAgentDelegation: false,
      frameworkTools: "minimal",
      leanPrompt: true,
      mcp: { enabled: false },
    })({
      h3App,
      hooks: {
        hook(name, callback) {
          if (name === "close") sweepHarness.closeHooks.push(callback);
        },
      },
    });
    await sweepHarness.initPromises.at(-1);

    try {
      const response = await h3App.fetch(
        new Request(`http://example.test${RECURRING_JOBS_SWEEP_PATH}`, {
          method: "GET",
          headers: { authorization: "Bearer sweep-test-secret" },
        }),
      );

      expect(response.status).toBe(500);
      await expect(response.json()).resolves.toMatchObject({
        queuedSubmissionDrain: {
          scanned: 3,
          claimed: 2,
          submitted: 1,
          deferred: 2,
          failed: 1,
        },
      });
      expect(
        inboxHarness.admissions.map((body) => body.agentKitMessageId),
      ).toEqual(["independent-thread"]);
      await expect(
        getQueuedSubmissionReceipt(threadId, "retry-head"),
      ).resolves.toMatchObject({ state: "queued", retryCount: 0 });
      await expect(
        getQueuedSubmissionReceipt(threadId, "later-same-thread"),
      ).resolves.toMatchObject({ state: "queued" });
      await expect(
        getQueuedSubmissionReceipt(otherThreadId, "independent-thread"),
      ).resolves.toMatchObject({ state: "submitted" });

      let headReceipt = await getQueuedSubmissionReceipt(
        threadId,
        "retry-head",
      );
      for (let attempt = 0; attempt < 5; attempt += 1) {
        inboxHarness.failActiveRunCheckThreadId = threadId;
        const retryResponse = await h3App.fetch(
          new Request(`http://example.test${RECURRING_JOBS_SWEEP_PATH}`, {
            method: "GET",
            headers: { authorization: "Bearer sweep-test-secret" },
          }),
        );
        expect(retryResponse.status).toBe(500);
        headReceipt = await getQueuedSubmissionReceipt(threadId, "retry-head");
        expect(headReceipt).toMatchObject({ state: "queued", retryCount: 0 });
      }

      expect(headReceipt).toMatchObject({ state: "queued", retryCount: 0 });
      expect(
        inboxHarness.admissions.map((body) => body.agentKitMessageId),
      ).toEqual(["independent-thread"]);
      await expect(
        getQueuedSubmissionReceipt(threadId, "later-same-thread"),
      ).resolves.toMatchObject({ state: "queued" });

      const recoveredResponse = await h3App.fetch(
        new Request(`http://example.test${RECURRING_JOBS_SWEEP_PATH}`, {
          method: "GET",
          headers: { authorization: "Bearer sweep-test-secret" },
        }),
      );
      expect(recoveredResponse.status).toBe(200);
      await expect(
        getQueuedSubmissionReceipt(threadId, "retry-head"),
      ).resolves.toMatchObject({ state: "submitted" });
      await expect(
        getQueuedSubmissionReceipt(threadId, "later-same-thread"),
      ).resolves.toMatchObject({ state: "submitted" });
      expect(
        inboxHarness.admissions.map((body) => body.agentKitMessageId),
      ).toEqual(["independent-thread", "retry-head", "later-same-thread"]);
    } finally {
      consoleError.mockRestore();
    }
  }, 20_000);

  it("does not spend admission retries when the post-claim active-run lookup fails", async () => {
    const threadId = `thread-${randomUUID()}`;
    const messageId = `queued-${randomUUID()}`;
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    await createThread(actor.email, { id: threadId });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: { id: messageId, threadId, text: messageId },
      },
      { actor },
    );
    inboxHarness.afterInboxClaim = async () => {
      inboxHarness.failActiveRunCheckThreadId = threadId;
    };
    inboxHarness.admit = async () => {
      const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
      if (!receipt) throw new Error("Queued receipt disappeared before admit");
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId,
          messageId,
          runId: `run-${messageId}`,
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
      return `run-${messageId}`;
    };
    const runSweep = await createSweepHandler();

    try {
      const firstResponse = await runSweep();
      expect(firstResponse.status).toBe(500);
      await expect(firstResponse.json()).resolves.toMatchObject({
        queuedSubmissionDrain: {
          claimed: 1,
          deferred: 1,
          failed: 1,
          scanned: 1,
        },
      });
      await expect(
        getQueuedSubmissionReceipt(threadId, messageId),
      ).resolves.toMatchObject({ state: "queued", retryCount: 0 });
      expect(inboxHarness.admissionAttempts).toEqual([]);

      const recoveredResponse = await runSweep();
      expect(recoveredResponse.status).toBe(200);
      await expect(
        getQueuedSubmissionReceipt(threadId, messageId),
      ).resolves.toMatchObject({ state: "submitted" });
      expect(inboxHarness.admissionAttempts).toEqual([messageId]);
      expect(inboxHarness.admissions).toHaveLength(1);
    } finally {
      consoleError.mockRestore();
    }
  }, 20_000);

  it("admits a queued receipt once through the authenticated sweep", async () => {
    const threadId = `thread-${randomUUID()}`;
    const messageId = `queued-${randomUUID()}`;
    const storedPayload = {
      attachments: [
        {
          type: "file",
          name: "report.pdf",
          mediaType: "application/pdf",
          url: "https://files.example.test/report.pdf",
        },
      ],
      requestAttachments: [
        {
          type: "image",
          name: "chart.png",
          contentType: "image/png",
          url: "https://files.example.test/chart.png",
        },
      ],
      references: [
        {
          type: "skill",
          path: "skills/research.md",
          name: "Research skill",
          source: "workspace",
          refId: "skill-research",
        },
      ],
      metadata: { engine: "openai", source: "queued-inbox" },
      options: {
        model: "gpt-4.1",
        reasoningEffort: "high",
        mode: "plan",
        metadata: { engine: "anthropic" },
      },
    };
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    await createThread(actor.email, { id: threadId });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: {
          id: messageId,
          threadId,
          text: "Continue the report",
          ...storedPayload,
        },
      },
      { actor },
    );
    expect(await getQueuedSubmissionReceipt(threadId, messageId)).toMatchObject(
      { state: "queued" },
    );
    inboxHarness.admit = async (body) => {
      expect(body).toMatchObject({
        threadId,
        agentKitMessageId: messageId,
        queuedMessageId: messageId,
        message: "Continue the report",
        ...storedPayload,
      });
      expect(body.queuedMessageClaimId).toEqual(expect.any(String));
      const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
      if (!receipt) throw new Error("Queued receipt disappeared before admit");
      const runId = `run-${messageId}`;
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId,
          messageId,
          runId,
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
      return runId;
    };

    const h3App = createApp();
    createAgentChatPlugin({
      actions: () => ({}),
      a2aAgentDelegation: false,
      frameworkTools: "minimal",
      leanPrompt: true,
      mcp: { enabled: false },
    })({
      h3App,
      hooks: {
        hook(name, callback) {
          if (name === "close") sweepHarness.closeHooks.push(callback);
        },
      },
    });
    const initPromise = sweepHarness.initPromises.at(-1);
    expect(initPromise).toBeDefined();
    await initPromise;

    const sweep = () =>
      h3App.fetch(
        new Request(`http://example.test${RECURRING_JOBS_SWEEP_PATH}`, {
          method: "GET",
          headers: { authorization: "Bearer sweep-test-secret" },
        }),
      );

    const firstResponse = await sweep();
    expect(firstResponse.status).toBe(200);
    const firstResult = await firstResponse.json();

    expect(firstResult).toMatchObject({
      queuedSubmissionDrain: {
        scanned: 1,
        claimed: 1,
        submitted: 1,
        failed: 0,
      },
    });
    expect(inboxHarness.admissions).toHaveLength(1);
    expect(inboxHarness.admissions[0]).toMatchObject({
      threadId,
      agentKitMessageId: messageId,
      queuedMessageId: messageId,
      message: "Continue the report",
      ...storedPayload,
    });
    expect(inboxHarness.admissionOwnerContexts[0]).toMatchObject({
      owner: actor.email,
      anonymous: false,
    });
    expect(await getQueuedSubmissionReceipt(threadId, messageId)).toMatchObject(
      {
        state: "submitted",
        submittedRunId: `run-${messageId}`,
      },
    );

    const duplicateResponse = await sweep();
    expect(duplicateResponse.status).toBe(200);
    await expect(duplicateResponse.json()).resolves.toMatchObject({
      queuedSubmissionDrain: {
        scanned: 0,
        claimed: 0,
        submitted: 0,
        failed: 0,
      },
    });
    expect(inboxHarness.admissions).toHaveLength(1);
  }, 20_000);

  it("defers an interrupt request while the active run still owns dispatched work", async () => {
    const threadId = `thread-${randomUUID()}`;
    const messageId = `queued-${randomUUID()}`;
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    await createThread(actor.email, { id: threadId });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: {
          id: messageId,
          threadId,
          text: "Steer after the current action",
          interruptActiveRun: true,
        },
      },
      { actor },
    );
    inboxHarness.activeRun = {
      runId: "active-run-with-dispatched-tool",
      threadId,
      turnId: "active-turn",
      status: "running",
      inFlight: true,
      hasInFlightWork: true,
    };
    inboxHarness.safeAbort = vi.fn(async () => false);
    inboxHarness.admit = async () => {
      throw new Error("A dispatched tool must finish before promotion");
    };

    const h3App = createApp();
    createAgentChatPlugin({
      actions: () => ({}),
      a2aAgentDelegation: false,
      frameworkTools: "minimal",
      leanPrompt: true,
      mcp: { enabled: false },
    })({
      h3App,
      hooks: {
        hook(name, callback) {
          if (name === "close") sweepHarness.closeHooks.push(callback);
        },
      },
    });
    await sweepHarness.initPromises.at(-1);

    const response = await h3App.fetch(
      new Request(`http://example.test${RECURRING_JOBS_SWEEP_PATH}`, {
        method: "GET",
        headers: { authorization: "Bearer sweep-test-secret" },
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      queuedSubmissionDrain: {
        scanned: 1,
        claimed: 1,
        submitted: 0,
        deferred: 1,
        failed: 0,
      },
    });
    expect(inboxHarness.safeAbort).toHaveBeenCalledOnce();
    expect(inboxHarness.admissions).toHaveLength(0);
    expect(await getQueuedSubmissionReceipt(threadId, messageId)).toMatchObject(
      { state: "queued" },
    );
    const storedThread = await getDbExec().execute({
      sql: "SELECT thread_data FROM chat_threads WHERE id = ?",
      args: [threadId],
    });
    const threadData = JSON.parse(
      (storedThread.rows[0] as { thread_data: string }).thread_data,
    );
    expect(threadData.queuedMessages[0]).not.toHaveProperty("promotionClaim");
  }, 20_000);

  it("runs an ordinary queued follow-up after completion as a fresh turn", async () => {
    const threadId = `thread-${randomUUID()}`;
    const messageId = `queued-${randomUUID()}`;
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    await createThread(actor.email, { id: threadId });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: { id: messageId, threadId, text: "Continue after this turn" },
      },
      { actor },
    );
    inboxHarness.activeRun = {
      runId: "active-run-with-dispatched-tool",
      threadId,
      turnId: "active-turn",
      status: "running",
      inFlight: true,
      hasInFlightWork: true,
    };
    inboxHarness.safeAbort = vi.fn(async () => true);
    inboxHarness.admit = async (body) => {
      const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
      if (!receipt) throw new Error("Queued receipt disappeared before admit");
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId,
          messageId,
          runId: `run-${messageId}`,
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
      expect(body.turnId).toBe(`queued-${messageId}`);
      return `run-${messageId}`;
    };

    const sweep = await createSweepHandler();
    const response = await sweep();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      queuedSubmissionDrain: {
        scanned: 1,
        claimed: 0,
        submitted: 0,
        deferred: 1,
        failed: 0,
      },
    });
    expect(inboxHarness.safeAbort).not.toHaveBeenCalled();
    expect(inboxHarness.admissions).toHaveLength(0);
    await expect(
      getQueuedSubmissionReceipt(threadId, messageId),
    ).resolves.toMatchObject({ state: "queued" });

    inboxHarness.activeRun = null;
    const completeRun = inboxHarness.completeRun;
    if (!completeRun) throw new Error("Run completion callback not captured");
    await completeRun(
      {
        events: [],
        runId: "active-run-with-dispatched-tool",
        startedAt: Date.now() - 1_000,
        status: "completed",
        threadId,
        turnId: "active-turn",
      },
      threadId,
    );

    await vi.waitFor(() => expect(inboxHarness.admissions).toHaveLength(1));
    expect(inboxHarness.admissions[0]).toMatchObject({
      threadId,
      queuedMessageId: messageId,
      turnId: `queued-${messageId}`,
      message: "Continue after this turn",
    });
    expect(inboxHarness.admissions[0]).not.toHaveProperty("interruptActiveRun");
    expect(inboxHarness.safeAbort).not.toHaveBeenCalled();
    await expect(
      getQueuedSubmissionReceipt(threadId, messageId),
    ).resolves.toMatchObject({
      state: "submitted",
      submittedRunId: `run-${messageId}`,
    });
  }, 20_000);

  it("does not abort a queued run after its expired promotion claim is removed", async () => {
    const threadId = `thread-${randomUUID()}`;
    const messageId = `queued-${randomUUID()}`;
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    const now = vi.spyOn(Date, "now").mockReturnValue(10_000);
    await createThread(actor.email, { id: threadId });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: {
          id: messageId,
          threadId,
          text: "Steer after the current action",
          interruptActiveRun: true,
        },
      },
      { actor },
    );
    inboxHarness.activeRun = {
      runId: "active-run-with-expired-promotion-claim",
      threadId,
      turnId: "active-turn",
      status: "running",
      inFlight: true,
      hasInFlightWork: true,
    };
    const safeAbort = vi.fn(async () => true);
    inboxHarness.safeAbort = safeAbort;
    inboxHarness.admit = async () => {
      throw new Error("The removed interruption must not be admitted");
    };
    inboxHarness.afterInterruptRunRecorded = async () => {
      now.mockReturnValue(70_001);
      const removed = await mutateThreadQueuedMessages(threadId, {
        type: "remove",
        messageId,
      });
      expect(removed?.promotionBusy).toBeUndefined();
    };

    const h3App = createApp();
    createAgentChatPlugin({
      actions: () => ({}),
      a2aAgentDelegation: false,
      frameworkTools: "minimal",
      leanPrompt: true,
      mcp: { enabled: false },
    })({
      h3App,
      hooks: {
        hook(name, callback) {
          if (name === "close") sweepHarness.closeHooks.push(callback);
        },
      },
    });
    await sweepHarness.initPromises.at(-1);

    try {
      const response = await h3App.fetch(
        new Request(`http://example.test${RECURRING_JOBS_SWEEP_PATH}`, {
          method: "GET",
          headers: { authorization: "Bearer sweep-test-secret" },
        }),
      );
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({
        queuedSubmissionDrain: {
          scanned: 1,
          claimed: 1,
          submitted: 0,
          deferred: 1,
          failed: 0,
        },
      });
      expect(safeAbort).not.toHaveBeenCalled();
      expect(inboxHarness.admissions).toHaveLength(0);
      await expect(
        getQueuedSubmissionReceipt(threadId, messageId),
      ).resolves.toMatchObject({ state: "removed" });
    } finally {
      now.mockRestore();
    }
  }, 20_000);

  it("replays a turn abort after the active run was stopped but marker persistence failed", async () => {
    const threadId = `thread-${randomUUID()}`;
    const messageId = `queued-${randomUUID()}`;
    const activeRunId = `active-${randomUUID()}`;
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    const now = vi.spyOn(Date, "now").mockReturnValue(100_000);
    vi.mocked(getRunById).mockResolvedValue({
      id: activeRunId,
      threadId,
      status: "aborted",
      startedAt: 1,
      errorCode: null,
      errorDetail: null,
      terminalReason: null,
    });
    await createThread(actor.email, { id: threadId });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: {
          id: messageId,
          threadId,
          text: "Steer after the current action",
          interruptActiveRun: true,
        },
      },
      { actor },
    );
    inboxHarness.activeRun = {
      runId: activeRunId,
      threadId,
      turnId: "active-turn",
      status: "running",
      inFlight: true,
      hasInFlightWork: true,
    };
    const safeAbort = vi.fn(async () => true);
    inboxHarness.safeAbort = safeAbort;
    const turnAbort = vi.fn(async (runId: string, reason: string) => {
      expect(runId).toBe(activeRunId);
      expect(reason).toBe("user");
      if (turnAbort.mock.calls.length === 1) {
        throw new Error("turn marker store unavailable");
      }
      if (turnAbort.mock.calls.length === 2) {
        inboxHarness.activeRun = {
          runId: activeRunId,
          threadId,
          turnId: "active-turn",
          status: "aborted",
          inFlight: true,
          hasInFlightWork: true,
        };
      }
    });
    inboxHarness.turnAbort = turnAbort;
    inboxHarness.admit = async () => {
      const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
      if (!receipt) throw new Error("Queued receipt disappeared before admit");
      const runId = `run-${messageId}`;
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId,
          messageId,
          runId,
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
      return runId;
    };

    const h3App = createApp();
    createAgentChatPlugin({
      actions: () => ({}),
      a2aAgentDelegation: false,
      frameworkTools: "minimal",
      leanPrompt: true,
      mcp: { enabled: false },
    })({
      h3App,
      hooks: {
        hook(name, callback) {
          if (name === "close") sweepHarness.closeHooks.push(callback);
        },
      },
    });
    await sweepHarness.initPromises.at(-1);

    const sweep = () =>
      h3App.fetch(
        new Request(`http://example.test${RECURRING_JOBS_SWEEP_PATH}`, {
          method: "GET",
          headers: { authorization: "Bearer sweep-test-secret" },
        }),
      );

    const failedResponse = await sweep();
    expect(failedResponse.status).toBe(500);
    await expect(failedResponse.json()).resolves.toMatchObject({
      queuedSubmissionDrain: {
        scanned: 1,
        claimed: 1,
        submitted: 0,
        failed: 1,
      },
    });
    expect(await getQueuedSubmissionReceipt(threadId, messageId)).toMatchObject(
      { state: "queued", interruptRunId: activeRunId },
    );
    expect(inboxHarness.admissions).toHaveLength(0);

    now.mockReturnValue(111_000);
    const idleResponse = await sweep();
    expect(idleResponse.status).toBe(200);
    await expect(idleResponse.json()).resolves.toMatchObject({
      queuedSubmissionDrain: {
        scanned: 1,
        claimed: 1,
        submitted: 0,
        failed: 0,
        deferred: 1,
      },
    });
    expect(await getQueuedSubmissionReceipt(threadId, messageId)).toMatchObject(
      { state: "queued", interruptRunId: activeRunId },
    );
    expect(inboxHarness.admissions).toHaveLength(0);

    now.mockReturnValue(122_000);
    const retryResponse = await sweep();
    expect(retryResponse.status).toBe(200);
    await expect(retryResponse.json()).resolves.toMatchObject({
      queuedSubmissionDrain: {
        scanned: 1,
        claimed: 1,
        submitted: 1,
        failed: 0,
      },
    });
    expect(safeAbort).toHaveBeenCalledTimes(3);
    expect(turnAbort).toHaveBeenCalledTimes(3);
    expect(inboxHarness.admissions).toHaveLength(1);
    expect(await getQueuedSubmissionReceipt(threadId, messageId)).toMatchObject(
      { state: "submitted", submittedRunId: `run-${messageId}` },
    );
    expect(
      await getQueuedSubmissionReceipt(threadId, messageId),
    ).not.toHaveProperty("interruptRunId");
    now.mockRestore();
  }, 20_000);

  it("retries a turn marker and stops a truncated continuation after restart", async () => {
    const threadId = `thread-${randomUUID()}`;
    const messageId = `queued-${randomUUID()}`;
    const activeRunId = `active-${randomUUID()}`;
    const actor = { email: "inbox-owner@example.com", anonymous: false };
    const now = vi.spyOn(Date, "now").mockReturnValue(200_000);
    vi.mocked(getRunById).mockResolvedValue({
      id: activeRunId,
      threadId,
      status: "truncated",
      startedAt: 1,
      errorCode: null,
      errorDetail: null,
      terminalReason: "auto_continue",
    });
    await createThread(actor.email, { id: threadId });
    await mutateThreadQueuedMessages(
      threadId,
      {
        type: "append",
        message: {
          id: messageId,
          threadId,
          text: "Steer after the current action",
          interruptActiveRun: true,
        },
      },
      { actor },
    );
    inboxHarness.activeRun = {
      runId: activeRunId,
      threadId,
      turnId: "active-turn",
      status: "running",
      inFlight: true,
      hasInFlightWork: true,
    };
    const safeAbort = vi.fn(async () => safeAbort.mock.calls.length === 1);
    inboxHarness.safeAbort = safeAbort;
    const successorRunId = `successor-${randomUUID()}`;
    const turnAbort = vi.fn(async (runId: string, reason: string) => {
      expect(runId).toBe(activeRunId);
      expect(reason).toBe("user");
      if (turnAbort.mock.calls.length === 1) {
        // A fresh isolate has no in-memory run to consult on the retry.
        inboxHarness.activeRun = null;
        throw new Error("turn marker store unavailable");
      }
      expect(inboxHarness.activeRun?.runId).toBe(successorRunId);
      inboxHarness.activeRun = null;
    });
    inboxHarness.turnAbort = turnAbort;
    inboxHarness.admit = async () => {
      const receipt = await getQueuedSubmissionReceipt(threadId, messageId);
      if (!receipt) throw new Error("Queued receipt disappeared before admit");
      const runId = `run-${messageId}`;
      const db = getDbExec();
      if (!db.transaction) throw new Error("Test database has no transaction");
      await db.transaction((tx) =>
        markQueuedSubmissionSubmitted(tx, {
          threadId,
          messageId,
          runId,
          actor: receipt.actor,
          message: receipt.message,
        }),
      );
      return runId;
    };

    const h3App = createApp();
    createAgentChatPlugin({
      actions: () => ({}),
      a2aAgentDelegation: false,
      frameworkTools: "minimal",
      leanPrompt: true,
      mcp: { enabled: false },
    })({
      h3App,
      hooks: {
        hook(name, callback) {
          if (name === "close") sweepHarness.closeHooks.push(callback);
        },
      },
    });
    await sweepHarness.initPromises.at(-1);

    const sweep = () =>
      h3App.fetch(
        new Request(`http://example.test${RECURRING_JOBS_SWEEP_PATH}`, {
          method: "GET",
          headers: { authorization: "Bearer sweep-test-secret" },
        }),
      );

    const failedResponse = await sweep();
    expect(failedResponse.status).toBe(500);
    expect(await getQueuedSubmissionReceipt(threadId, messageId)).toMatchObject(
      { state: "queued", interruptRunId: activeRunId },
    );
    expect(inboxHarness.activeRun).toBeNull();

    inboxHarness.activeRun = {
      runId: successorRunId,
      threadId,
      turnId: "active-turn",
      status: "running",
      inFlight: true,
      hasInFlightWork: true,
    };
    now.mockReturnValue(211_000);
    const retryResponse = await sweep();
    expect(retryResponse.status).toBe(200);
    await expect(retryResponse.json()).resolves.toMatchObject({
      queuedSubmissionDrain: {
        scanned: 1,
        claimed: 1,
        submitted: 1,
        failed: 0,
      },
    });
    expect(safeAbort).toHaveBeenCalledTimes(2);
    expect(turnAbort).toHaveBeenCalledTimes(2);
    expect(getRunById).toHaveBeenCalledWith(activeRunId);
    expect(inboxHarness.admissions).toHaveLength(1);
    expect(await getQueuedSubmissionReceipt(threadId, messageId)).toMatchObject(
      { state: "submitted", submittedRunId: `run-${messageId}` },
    );
    now.mockRestore();
  }, 20_000);

  it("retries turn-marker persistence after a safe-boundary run abort committed", async () => {
    const runId = `run-${randomUUID()}`;
    vi.mocked(getRunById).mockResolvedValue({
      id: runId,
      threadId: `thread-${randomUUID()}`,
      status: "aborted",
      startedAt: 1,
      errorCode: null,
      errorDetail: null,
      terminalReason: "aborted:user",
    });
    inboxHarness.safeAbort = vi
      .fn<() => Promise<boolean>>()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    inboxHarness.turnAbort = vi
      .fn<(targetRunId: string, reason: string) => Promise<void>>()
      .mockRejectedValueOnce(new Error("turn marker store unavailable"));

    const h3App = createApp();
    createAgentChatPlugin({
      actions: () => ({}),
      a2aAgentDelegation: false,
      frameworkTools: "minimal",
      leanPrompt: true,
      mcp: { enabled: false },
    })({
      h3App,
      hooks: {
        hook(name, callback) {
          if (name === "close") sweepHarness.closeHooks.push(callback);
        },
      },
    });
    await sweepHarness.initPromises.at(-1);

    const abort = () =>
      h3App.fetch(
        new Request(
          `http://example.test/_agent-native/agent-chat/runs/${runId}/abort`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ safeBoundary: true, reason: "user" }),
          },
        ),
      );

    const first = await abort();
    expect(first.status).toBe(500);
    const retry = await abort();
    expect(retry.status).toBe(200);
    await expect(retry.json()).resolves.toEqual({ ok: true, aborted: false });
    expect(inboxHarness.turnAbort).toHaveBeenCalledTimes(2);
    expect(inboxHarness.turnAbort).toHaveBeenLastCalledWith(runId, "user");
  }, 20_000);
  describe("run thread projection recovery route", () => {
    const runId = "run-projection-quarantine";

    const retry = (app: ReturnType<typeof createApp>) =>
      app.fetch(
        new Request(
          `http://example.test/_agent-native/agent-chat/runs/${runId}/retry-projection`,
          { method: "POST" },
        ),
      );

    it("requires editor access without revealing an inaccessible run", async () => {
      const h3App = await mountAgentChatRoutes();
      sweepHarness.runAccess = false;

      const response = await retry(h3App);

      expect(response.status).toBe(404);
      expect(getRunById).not.toHaveBeenCalled();
      expect(retryRunThreadProjection).not.toHaveBeenCalled();
    }, 20_000);

    it("lets an editor retry a quarantined projection", async () => {
      const h3App = await mountAgentChatRoutes();
      vi.mocked(getRunById).mockResolvedValue({
        id: runId,
        threadId: "thread-projection-quarantine",
        status: "completed",
        startedAt: 1,
        errorCode: null,
        errorDetail: null,
        terminalReason: null,
        threadProjectionErrorCode: "tool_call_journal_unreadable",
      });

      const response = await retry(h3App);

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({
        ok: true,
        state: "projected",
      });
      expect(retryRunThreadProjection).toHaveBeenCalledWith(runId);
    }, 20_000);

    it("lets an editor retry a deferred projection", async () => {
      const h3App = await mountAgentChatRoutes();
      vi.mocked(retryRunThreadProjection).mockResolvedValue({
        state: "deferred",
      });
      vi.mocked(getRunById).mockResolvedValue({
        id: runId,
        threadId: "thread-projection-quarantine",
        status: "completed",
        startedAt: 1,
        errorCode: null,
        errorDetail: null,
        terminalReason: null,
        threadProjectionErrorCode: null,
      });

      const response = await retry(h3App);

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({
        ok: true,
        state: "deferred",
      });
      expect(retryRunThreadProjection).toHaveBeenCalledWith(runId);
    }, 20_000);

    it("keeps unreadable source data quarantined after an explicit retry", async () => {
      const h3App = await mountAgentChatRoutes();
      vi.mocked(getRunById).mockResolvedValue({
        id: runId,
        threadId: "thread-projection-quarantine",
        status: "completed",
        startedAt: 1,
        errorCode: null,
        errorDetail: null,
        terminalReason: null,
        threadProjectionErrorCode: "tool_call_journal_unreadable",
      });
      vi.mocked(retryRunThreadProjection).mockRejectedValue(
        new AgentRunJournalUnreadableError(
          "thread-projection-quarantine",
          undefined,
          0,
          "invalid_thread_data",
        ),
      );

      const response = await retry(h3App);

      expect(response.status).toBe(422);
      await expect(response.json()).resolves.toMatchObject({
        ok: false,
        threadProjectionErrorCode: "tool_call_journal_unreadable",
      });
    }, 20_000);
  });

  describe("run state routes", () => {
    const threadId = "thread-run-state";
    const turnId = "turn-run-state";
    const runId = "run-run-state";

    const get = (app: ReturnType<typeof createApp>, route: string) =>
      app.fetch(
        new Request(
          `http://example.test/_agent-native/agent-chat/runs/${route}`,
        ),
      );

    beforeEach(async () => {
      await insertRun(runId, threadId, turnId, { dispatchMode: "foreground" });
      await updateRunStatusIfRunning(runId, "truncated", {
        terminalReason: "run_timeout",
      });
    });

    it.each([
      { host: "Node", stripMountPrefix: false },
      { host: "a host that strips the mount prefix", stripMountPrefix: true },
    ])(
      "reports a time-limit stop as truncated on $host",
      async ({ stripMountPrefix }) => {
        sweepHarness.stripMountPrefix = stripMountPrefix;
        const h3App = await mountAgentChatRoutes();

        const response = await get(
          h3App,
          `latest?threadId=${threadId}&turnId=${turnId}`,
        );

        expect(response.status).toBe(200);
        await expect(response.json()).resolves.toMatchObject({
          runId,
          turnId,
          status: "truncated",
          terminalReason: "run_timeout",
        });
      },
      20_000,
    );

    it("reports the stored model and omits it for runs without one", async () => {
      const app = await mountAgentChatRoutes();
      const route = `latest?threadId=${threadId}&runId=`;
      const legacy = await get(app, route + runId);
      expect(legacy.status).toBe(200);
      expect(await legacy.json()).not.toHaveProperty("model");

      const modeledRunId = "run-with-model";
      await insertRun(modeledRunId, threadId);
      await setRunModel(modeledRunId, "test-provider/test-model");
      await updateRunStatus(modeledRunId, "completed");
      const completed = await get(app, route + modeledRunId);
      expect(completed.status).toBe(200);
      await expect(completed.json()).resolves.toMatchObject({
        runId: modeledRunId,
        status: "completed",
        model: "test-provider/test-model",
      });
    });

    it("does not answer for a run outside the thread", async () => {
      sweepHarness.stripMountPrefix = true;
      const h3App = await mountAgentChatRoutes();

      const response = await get(
        h3App,
        `latest?threadId=${threadId}&runId=run-elsewhere`,
      );

      expect(response.status).toBe(404);
    }, 20_000);

    it("refuses a runs path it does not serve", async () => {
      sweepHarness.stripMountPrefix = true;
      inboxHarness.activeRun = { runId, threadId, turnId, status: "completed" };
      const h3App = await mountAgentChatRoutes();

      const response = await get(h3App, `unknown?threadId=${threadId}`);

      expect(response.status).toBe(405);
    }, 20_000);

    it("serves the active run on a host that strips the mount prefix", async () => {
      sweepHarness.stripMountPrefix = true;
      inboxHarness.activeRun = {
        runId,
        threadId,
        turnId,
        status: "completed",
        inFlight: false,
      };
      const h3App = await mountAgentChatRoutes();

      const response = await get(h3App, `active?threadId=${threadId}`);

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({
        active: false,
        runId,
        status: "completed",
      });
    }, 20_000);
  });
});
