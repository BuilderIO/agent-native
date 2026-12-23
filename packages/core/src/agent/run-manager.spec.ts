import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  BACKGROUND_SOFT_TIMEOUT_CEILING_MS,
  BACKGROUND_AUTOMATION_SOFT_TIMEOUT_HEADROOM_MS,
  RUN_NO_PROGRESS_HARD_TIMEOUT_MS,
} from "../app-config/run-lifecycle-invariants.js";
import { isDurableProgressEvent } from "../client/sse-event-processor.js";
import { runWithRequestDbPoolScope } from "../db/request-pool-context.js";
import { ServicePrincipalRefusedError } from "../org/service-principal-guard.js";
import {
  LLM_MISSING_CREDENTIALS_ERROR_CODE,
  LLM_MISSING_CREDENTIALS_MESSAGE,
} from "./engine/credential-errors.js";
import { EngineError } from "./engine/types.js";
import {
  currentExecutionFence,
  StaleExecutionFenceError,
  withExecutionFence,
} from "./execution-fence.js";
import {
  currentLeaseRenewalDiagnostics,
  type LeaseRenewalDiagnostics,
} from "./lease-renewal-diagnostics.js";
import {
  AgentRunEventNotPersistedError,
  CHECKPOINT_TERMINAL_EVENT_SEQ,
} from "./run-store.js";
import type { AgentChatEvent } from "./types.js";

const RUN_RECORD_MISSING_ERROR_CODE = "run_record_missing";
const UNKNOWN_RUN_STATUS_ERROR_CODE = "unknown_run_status";
const RUN_TERMINAL_LOOKUP_FAILED_ERROR_CODE = "run_terminal_lookup_failed";

function expectTerminalReasonWrite(runId: string, terminalReason: string) {
  expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
    runId,
    expect.any(String),
    expect.objectContaining({ terminalReason }),
  );
}

const runStoreTestState = vi.hoisted(() => ({ runRecordMissingGraceMs: 0 }));

const mockInsertRunEvent = vi.hoisted(() =>
  vi.fn((..._args: unknown[]) => Promise.resolve()),
);

vi.mock("./run-store.js", () => ({
  AgentRunEventNotPersistedError: class AgentRunEventNotPersistedError extends Error {
    readonly terminalRun: boolean;

    constructor(
      runId: string,
      seq: number | null,
      terminalRun = false,
      cause?: unknown,
    ) {
      const detail = cause instanceof Error ? `: ${cause.message}` : "";
      super(
        seq === null
          ? `Terminal run event was not persisted: ${runId}${detail}`
          : `Run event was not persisted: ${runId} sequence ${seq}${detail}`,
      );
      this.name = "AgentRunEventNotPersistedError";
      this.terminalRun = terminalRun;
      if (cause !== undefined) {
        Object.defineProperty(this, "cause", {
          value: cause,
          configurable: true,
        });
      }
    }
  },
  TurnExecutionLeaseBusyError: class extends Error {
    readonly code = "turn_execution_lease_busy";

    constructor(threadId: string, turnId: string) {
      super(`Another worker still owns turn ${turnId} in thread ${threadId}`);
    }
  },
  RUN_RECORD_MISSING_ERROR_EVENT: {
    type: "error",
    error:
      "The agent run record is no longer available, so this turn could not be confirmed as finished. Retry if the result is missing.",
    errorCode: "run_record_missing",
    recoverable: true,
  },
  UNKNOWN_RUN_STATUS_ERROR_EVENT: {
    type: "error",
    error:
      "The agent run ended in a state this app does not recognize, so the result could not be confirmed. Retry if the result is missing.",
    errorCode: "unknown_run_status",
    recoverable: true,
  },
  RUN_TERMINAL_LOOKUP_FAILED_ERROR_EVENT: {
    type: "error",
    error:
      "The agent run's final state could not be read, so this turn could not be confirmed as finished. Retry if the result is missing.",
    errorCode: "run_terminal_lookup_failed",
    recoverable: true,
  },
  get RUN_RECORD_MISSING_GRACE_MS() {
    return runStoreTestState.runRecordMissingGraceMs;
  },
  insertRun: vi.fn(() => Promise.resolve()),
  claimTurnExecutionLease: vi.fn(
    async (threadId: string, turnId: string, runId: string) => ({
      threadId,
      turnId,
      runId,
      generation: "1",
    }),
  ),
  renewTurnExecutionLease: vi.fn(() => Promise.resolve()),
  releaseTurnExecutionLease: vi.fn(() => Promise.resolve(true)),
  isExecutionLeaseRevokedByAbort: vi.fn(() => Promise.resolve(false)),
  insertRunEvent: mockInsertRunEvent,
  // Row-by-row so per-event order, failure, and retry assertions still apply.
  insertRunEvents: vi.fn(
    async (
      runId: string,
      events: Array<{ seq: number; eventData: string }>,
    ) => {
      for (const { seq, eventData } of events) {
        await mockInsertRunEvent(runId, seq, eventData);
      }
    },
  ),
  persistedRunEventData: (eventData: string) => {
    const event = JSON.parse(eventData) as Record<string, unknown>;
    if (event.omitFromPersistedHistory !== true) return eventData;
    return JSON.stringify({
      type: event.type,
      omitFromPersistedHistory: true,
      ...(event.type === "text" ? { text: "" } : {}),
      ...(event.type === "error" ? { error: "Private content omitted" } : {}),
      ...(event.type === "auto_continue" ? { reason: event.reason } : {}),
      ...(event.type === "tool_start" ? { tool: event.tool, input: {} } : {}),
      ...(event.type === "tool_done"
        ? {
            tool: event.tool,
            input: {},
            result: "[Private content omitted]",
            ...(event.isError === true ? { isError: true } : {}),
          }
        : {}),
    });
  },
  updateRunStatus: vi.fn(() => Promise.resolve()),
  updateRunStatusIfRunning: vi.fn(() => Promise.resolve(true)),
  getRunStatus: vi.fn(() => Promise.resolve("running")),
  tryClaimRunSlot: vi.fn(() =>
    Promise.resolve({ claimed: true, activeRunId: null }),
  ),
  abortRunAfterExecutionLeaseClaimFailure: vi.fn(() => Promise.resolve(true)),
  markRunAborted: vi.fn(() => Promise.resolve(true)),
  markRunAbortedAtSafeBoundary: vi.fn(() => Promise.resolve(false)),
  markRunThreadProjectionPending: vi.fn(() => Promise.resolve()),
  markTurnAborted: vi.fn(() => Promise.resolve()),
  getRunTurnRef: vi.fn(() => Promise.resolve(null)),
  isRunAborted: vi.fn(() => Promise.resolve(false)),
  getRunAbortState: vi.fn(() =>
    Promise.resolve({ aborted: false, status: "running" }),
  ),
  getRunEventsSince: vi.fn(() => Promise.resolve([])),
  getCurrentTurnEventsForThread: vi.fn(() => Promise.resolve([])),
  getCurrentTurnRunEventsForThread: vi.fn(() => Promise.resolve([])),
  getRunById: vi.fn(() => Promise.resolve(null)),
  isContinuationTerminalReason: (reason: unknown) =>
    reason === "auto_continue" ||
    reason === "run_timeout" ||
    reason === "loop_limit" ||
    reason === "max_tokens" ||
    reason === "stream_ended" ||
    reason === "gateway_timeout" ||
    reason === "network_interrupted" ||
    reason === "no_progress",
  getRunByThread: vi.fn(() => Promise.resolve(null)),
  listRunsForThread: vi.fn(() => Promise.resolve([])),
  cleanupOldRuns: vi.fn(() => Promise.resolve()),
  updateRunHeartbeat: vi.fn(() => Promise.resolve()),
  bumpRunProgress: vi.fn(() => Promise.resolve()),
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
  CHECKPOINT_TERMINAL_EVENT_SEQ: 1_000_000_000,
  resolveErroredRunTerminalEvent: vi.fn((run) => {
    const code = typeof run?.errorCode === "string" ? run.errorCode.trim() : "";
    const detail =
      typeof run?.errorDetail === "string" ? run.errorDetail.trim() : "";
    if (detail || (code && code !== "unknown")) {
      return {
        event: {
          type: "error",
          error: detail || "The agent run failed.",
          ...(code && code !== "unknown" ? { errorCode: code } : {}),
        },
        shouldPersist: true,
      };
    }
    return {
      event: {
        type: "error",
        error:
          "The agent stopped before it could finish. It may have hit a server timeout or the worker may have been interrupted.",
        errorCode: "stale_run",
        recoverable: true,
        details:
          "The run heartbeat stopped while the run was still marked running. Partial output and tool calls were preserved when available.",
      },
      shouldPersist: true,
    };
  }),
  setRunError: vi.fn(() => Promise.resolve()),
  setRunTerminalReason: vi.fn(() => Promise.resolve()),
  setRunTerminalReasonIfStatus: vi.fn(() => Promise.resolve(false)),
  persistRunCheckpointEvent: vi.fn(() => Promise.resolve()),
  recordRunDiagnostic: vi.fn(() => Promise.resolve()),
  RUN_DIAG_STAGE: { runBoundaryReached: "run_boundary_reached" },
  terminalEventForAbortReason: (reason: string | undefined) => {
    const normalized = (reason ?? "").trim() || "user";
    if (
      [
        "auto_continue",
        "run_timeout",
        "loop_limit",
        "max_tokens",
        "no_progress",
        "stream_ended",
        "gateway_timeout",
        "network_interrupted",
      ].includes(normalized)
    ) {
      return { type: "auto_continue", reason: normalized };
    }
    if (
      normalized === "user" ||
      normalized === "displaced" ||
      normalized.startsWith("user_")
    ) {
      return { type: "done" };
    }
    return {
      type: "error",
      error: "The agent run was stopped before it finished.",
      errorCode: `aborted_${normalized}`,
      recoverable: normalized === "background_worker_died",
    };
  },
  STALE_RUN_ERROR_EVENT: {
    type: "error",
    error:
      "The agent stopped before it could finish. It may have hit a server timeout or the worker may have been interrupted.",
    errorCode: "stale_run",
    recoverable: true,
    details:
      "The run heartbeat stopped while the run was still marked running. Partial output and tool calls were preserved when available.",
  },
}));

vi.mock("../tracking/registry.js", () => ({
  track: vi.fn(),
}));
vi.mock("../observability/metrics.js", async (importActual) => ({
  ...(await importActual<typeof import("../observability/metrics.js")>()),
  recordAgentRun: vi.fn(),
}));
vi.mock("../observability/tracking-identity.js", () => ({
  trackingIdentityProperties: vi.fn(() => ({ app: "test-app" })),
}));

import { recordAgentRun } from "../observability/metrics.js";
import {
  registerErrorCaptureProvider,
  type CaptureErrorContext,
} from "../server/capture-error.js";
import { captureException } from "../tracking/error-capture.js";
import { track } from "../tracking/registry.js";
import { EXECUTION_LEASE_LOST_ABORT_REASON } from "./abort-reasons.js";
import { isInBackgroundFunctionRuntime } from "./durable-background.js";
import {
  AGENT_RUN_NO_OUTPUT_ERROR_CODE,
  IncompleteAgentRunError,
  RUN_BUDGET_EXHAUSTED_ERROR_CODE,
} from "./run-errors.js";
import {
  abortRun,
  abortRunDurably,
  abortRunAndTurnDurably,
  abortRunAtSafeBoundaryDurably,
  abortTurnDurably,
  abortTurnByRefDurably,
  endsAfterToolResultWithoutAssistantFinal,
  engineRequestShapeTags,
  DEFAULT_BACKGROUND_NO_PROGRESS_TIMEOUT_MS,
  DEFAULT_COMPLETED_RUN_RETENTION_MS,
  DEFAULT_ERRORED_RUN_RETENTION_MS,
  DEFAULT_HOSTED_RUN_SOFT_TIMEOUT_MS,
  HOSTED_SOFT_TIMEOUT_CEILING_MS,
  LONG_RUNNING_HOST_RUN_SOFT_TIMEOUT_MS,
  resolveRunNoProgressTimeoutMs,
  resolveRunToolTimeoutCeilingMs,
  getActiveRunForThreadAsync,
  getRun,
  IN_MEMORY_TERMINAL_SETTLE_MS,
  resolveCompletedRunRetentionMs,
  resolveErroredRunRetentionMs,
  resolveRunSoftTimeoutMs,
  replayCompletedTurn,
  nextSqlSubscriptionEmptyPolls,
  resolveSqlSubscriptionPollMs,
  resolveSqlSubscriptionRetryMs,
  startRun,
  subscribeToRun,
  SQL_SUBSCRIPTION_ACTIVE_POLL_MS,
  SQL_SUBSCRIPTION_IDLE_DECAY_AFTER_POLLS,
  SQL_SUBSCRIPTION_IDLE_MAX_POLL_MS,
  SQL_SUBSCRIPTION_IDLE_POLL_MS,
  SQL_SUBSCRIPTION_MAX_CONSECUTIVE_FAILURES,
  SQL_SUBSCRIPTION_RETRY_BASE_MS,
  TERMINAL_RUN_RECONNECT_WINDOW_MS,
  type ActiveRun,
} from "./run-manager.js";
import {
  claimTurnExecutionLease,
  isExecutionLeaseRevokedByAbort,
  releaseTurnExecutionLease,
  renewTurnExecutionLease,
  TurnExecutionLeaseBusyError,
} from "./run-store.js";
import {
  getRunAbortState,
  getRunStatus,
  getRunTurnRef,
  insertRun,
  insertRunEvent,
  insertRunEvents,
  getRunById,
  getRunByThread,
  listRunsForThread,
  getRunEventsSince,
  getCurrentTurnRunEventsForThread,
  markRunAborted,
  abortRunAfterExecutionLeaseClaimFailure,
  markRunAbortedAtSafeBoundary,
  markTurnAborted,
  updateRunStatus,
  updateRunStatusIfRunning,
  ensureTerminalRunEvent,
  getLastTerminalRunEvent,
  cleanupOldRuns,
  bumpRunProgress,
  setRunError,
  setRunTerminalReason,
  setRunTerminalReasonIfStatus,
  recordRunDiagnostic,
  reapIfStale,
  reapUnclaimedBackgroundRun,
  reconcileTerminalRunFromEvents,
  persistRunCheckpointEvent,
  setRunInFlightMarker,
} from "./run-store.js";

function durableProgressWrites(): string[] {
  const separate = vi.mocked(bumpRunProgress).mock;
  const carried = vi.mocked(insertRunEvents).mock;
  return [
    ...separate.calls.map(([runId], index) => ({
      runId,
      order: separate.invocationCallOrder[index] ?? 0,
    })),
    ...carried.calls.flatMap(([runId, , options], index) =>
      options?.bumpProgress
        ? [{ runId, order: carried.invocationCallOrder[index] ?? 0 }]
        : [],
    ),
  ]
    .sort((a, b) => a.order - b.order)
    .map(({ runId }) => runId);
}

const originalTimeoutEnv = process.env.AGENT_RUN_SOFT_TIMEOUT_MS;
const originalRetentionEnv = process.env.AGENT_RUN_RETENTION_MS;
const originalErroredRetentionEnv = process.env.AGENT_ERRORED_RUN_RETENTION_MS;
const originalNetlify = process.env.NETLIFY;
const originalNetlifyLocal = process.env.NETLIFY_LOCAL;
const originalSiteId = process.env.SITE_ID; // guard:allow-env-credential -- Netlify's read-only public site identifier is a runtime host marker, not a user credential.
const originalCfPages = process.env.CF_PAGES;
const originalVercel = process.env.VERCEL;
const originalVercelEnv = process.env.VERCEL_ENV;
const originalRender = process.env.RENDER;
const originalFlyAppName = process.env.FLY_APP_NAME;
const originalKService = process.env.K_SERVICE;
const originalAwsLambdaFunctionName = process.env.AWS_LAMBDA_FUNCTION_NAME;

function clearHostedEnvForTest() {
  delete process.env.AGENT_RUN_SOFT_TIMEOUT_MS;
  delete process.env.AGENT_RUN_RETENTION_MS;
  delete process.env.AGENT_ERRORED_RUN_RETENTION_MS;
  delete process.env.NETLIFY;
  delete process.env.NETLIFY_LOCAL;
  delete process.env.SITE_ID; // guard:allow-env-credential -- tests isolate Netlify's public runtime host marker.
  delete process.env.CF_PAGES;
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  delete process.env.RENDER;
  delete process.env.FLY_APP_NAME;
  delete process.env.K_SERVICE;
  delete process.env.AWS_LAMBDA_FUNCTION_NAME;
}

function restoreHostedEnvAfterTest() {
  if (originalTimeoutEnv === undefined)
    delete process.env.AGENT_RUN_SOFT_TIMEOUT_MS;
  else process.env.AGENT_RUN_SOFT_TIMEOUT_MS = originalTimeoutEnv;
  if (originalRetentionEnv === undefined)
    delete process.env.AGENT_RUN_RETENTION_MS;
  else process.env.AGENT_RUN_RETENTION_MS = originalRetentionEnv;
  if (originalErroredRetentionEnv === undefined)
    delete process.env.AGENT_ERRORED_RUN_RETENTION_MS;
  else process.env.AGENT_ERRORED_RUN_RETENTION_MS = originalErroredRetentionEnv;
  if (originalNetlify === undefined) delete process.env.NETLIFY;
  else process.env.NETLIFY = originalNetlify;
  if (originalNetlifyLocal === undefined) delete process.env.NETLIFY_LOCAL;
  else process.env.NETLIFY_LOCAL = originalNetlifyLocal;
  if (originalSiteId === undefined)
    delete process.env.SITE_ID; // guard:allow-env-credential -- tests restore Netlify's public runtime host marker.
  else process.env.SITE_ID = originalSiteId; // guard:allow-env-credential -- tests restore Netlify's public runtime host marker.
  if (originalCfPages === undefined) delete process.env.CF_PAGES;
  else process.env.CF_PAGES = originalCfPages;
  if (originalVercel === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = originalVercel;
  if (originalVercelEnv === undefined) delete process.env.VERCEL_ENV;
  else process.env.VERCEL_ENV = originalVercelEnv;
  if (originalRender === undefined) delete process.env.RENDER;
  else process.env.RENDER = originalRender;
  if (originalFlyAppName === undefined) delete process.env.FLY_APP_NAME;
  else process.env.FLY_APP_NAME = originalFlyAppName;
  if (originalKService === undefined) delete process.env.K_SERVICE;
  else process.env.K_SERVICE = originalKService;
  if (originalAwsLambdaFunctionName === undefined)
    delete process.env.AWS_LAMBDA_FUNCTION_NAME;
  else process.env.AWS_LAMBDA_FUNCTION_NAME = originalAwsLambdaFunctionName;
}

describe("run manager soft timeout", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    runStoreTestState.runRecordMissingGraceMs = 0;
    clearHostedEnvForTest();
    vi.mocked(getRunAbortState).mockResolvedValue({
      aborted: false,
      status: "running",
    });
    vi.mocked(getRunStatus).mockResolvedValue("running");
    vi.mocked(getRunById).mockImplementation(async (runId) => ({
      id: runId,
      threadId: "test-thread",
      status: "running",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
      terminalReason: null,
    }));
    vi.mocked(listRunsForThread).mockReset();
    vi.mocked(listRunsForThread).mockResolvedValue([]);
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(claimTurnExecutionLease).mockClear();
    vi.mocked(insertRun).mockResolvedValue(undefined);
    vi.mocked(insertRunEvent).mockResolvedValue(undefined);
    vi.mocked(abortRunAfterExecutionLeaseClaimFailure).mockClear();
    vi.mocked(markRunAborted).mockClear();
    vi.mocked(markRunAborted).mockResolvedValue(true);
    vi.mocked(markTurnAborted).mockReset();
    vi.mocked(markTurnAborted).mockResolvedValue("aborted");
    vi.mocked(getRunTurnRef).mockReset();
    vi.mocked(getRunTurnRef).mockResolvedValue(null);
    vi.mocked(insertRunEvent).mockClear();
    vi.mocked(updateRunStatus).mockClear();
    vi.mocked(updateRunStatusIfRunning).mockReset();
    vi.mocked(updateRunStatusIfRunning).mockResolvedValue(true);
    vi.mocked(cleanupOldRuns).mockClear();
    vi.mocked(bumpRunProgress).mockReset();
    vi.mocked(bumpRunProgress).mockResolvedValue(true);
    vi.mocked(insertRunEvents).mockClear();
    vi.mocked(setRunError).mockClear();
    vi.mocked(setRunTerminalReason).mockClear();
    vi.mocked(setRunTerminalReasonIfStatus).mockReset();
    vi.mocked(setRunTerminalReasonIfStatus).mockResolvedValue(false);
    vi.mocked(persistRunCheckpointEvent).mockReset();
    vi.mocked(persistRunCheckpointEvent).mockResolvedValue(undefined);
    vi.mocked(reapUnclaimedBackgroundRun).mockReset();
    vi.mocked(reapUnclaimedBackgroundRun).mockResolvedValue(false);
    vi.mocked(reapIfStale).mockReset();
    vi.mocked(reapIfStale).mockResolvedValue(null as any);
    vi.mocked(reconcileTerminalRunFromEvents).mockReset();
    vi.mocked(reconcileTerminalRunFromEvents).mockResolvedValue(false);
    vi.mocked(track).mockClear();
  });

  afterEach(() => {
    restoreHostedEnvAfterTest();
    vi.useRealTimers();
  });

  it("uses the active SQL subscription cadence only inside the active polling window", () => {
    expect(resolveSqlSubscriptionPollMs(1_000, 1_001)).toBe(
      SQL_SUBSCRIPTION_ACTIVE_POLL_MS,
    );
    expect(resolveSqlSubscriptionPollMs(1_000, 1_000)).toBe(
      SQL_SUBSCRIPTION_IDLE_POLL_MS,
    );
    expect(resolveSqlSubscriptionPollMs(1_000, 999)).toBe(
      SQL_SUBSCRIPTION_IDLE_POLL_MS,
    );
  });

  it("holds the idle cadence until the decay threshold, then backs off to the cap", () => {
    for (let n = 0; n <= SQL_SUBSCRIPTION_IDLE_DECAY_AFTER_POLLS; n += 1) {
      expect(resolveSqlSubscriptionPollMs(1_000, 999, n)).toBe(
        SQL_SUBSCRIPTION_IDLE_POLL_MS,
      );
    }

    expect(
      resolveSqlSubscriptionPollMs(
        1_000,
        999,
        SQL_SUBSCRIPTION_IDLE_DECAY_AFTER_POLLS + 1,
      ),
    ).toBe(SQL_SUBSCRIPTION_IDLE_POLL_MS * 2);

    expect(resolveSqlSubscriptionPollMs(1_000, 999, 500)).toBe(
      SQL_SUBSCRIPTION_IDLE_MAX_POLL_MS,
    );
    expect(
      resolveSqlSubscriptionPollMs(1_000, 999, Number.MAX_SAFE_INTEGER),
    ).toBe(SQL_SUBSCRIPTION_IDLE_MAX_POLL_MS);
  });

  it("counts only idle polls toward the decay ladder", () => {
    expect(nextSqlSubscriptionEmptyPolls(9, true, 1_000, 0)).toBe(0);
    expect(nextSqlSubscriptionEmptyPolls(9, true, 1_000, 5_000)).toBe(0);

    expect(nextSqlSubscriptionEmptyPolls(3, false, 1_000, 5_000)).toBe(3);
    expect(nextSqlSubscriptionEmptyPolls(0, false, 1_000, 1_001)).toBe(0);

    expect(nextSqlSubscriptionEmptyPolls(3, false, 1_000, 1_000)).toBe(4);
    expect(nextSqlSubscriptionEmptyPolls(3, false, 1_000, 0)).toBe(4);
  });

  it("resumes at the idle cadence, not the cap, after a brief mid-stream pause", () => {
    let empties = 0;
    const activeUntil = 2_000;
    for (const now of [125, 250, 375, 500, 1_000, 1_500, 1_999]) {
      empties = nextSqlSubscriptionEmptyPolls(empties, false, now, activeUntil);
    }
    expect(empties).toBe(0);
    expect(resolveSqlSubscriptionPollMs(2_000, activeUntil, empties)).toBe(
      SQL_SUBSCRIPTION_IDLE_POLL_MS,
    );
  });

  it("never decays while the active polling window is open", () => {
    expect(resolveSqlSubscriptionPollMs(1_000, 1_001, 999)).toBe(
      SQL_SUBSCRIPTION_ACTIVE_POLL_MS,
    );
  });

  it("uses bounded exponential backoff for SQL subscription retries", () => {
    expect(resolveSqlSubscriptionRetryMs(1)).toBe(
      SQL_SUBSCRIPTION_RETRY_BASE_MS,
    );
    expect(resolveSqlSubscriptionRetryMs(2)).toBe(
      SQL_SUBSCRIPTION_RETRY_BASE_MS * 2,
    );
    expect(resolveSqlSubscriptionRetryMs(3)).toBe(
      SQL_SUBSCRIPTION_RETRY_BASE_MS * 4,
    );
    expect(resolveSqlSubscriptionRetryMs(100)).toBe(2_000);
  });

  it("registers the run with the explicit request waitUntil callback", () => {
    const waitUntil = vi.fn();

    startRun(
      "run-request-wait-until",
      "thread-request-wait-until",
      async () => {},
      undefined,
      { waitUntil },
    );

    expect(waitUntil).toHaveBeenCalledTimes(1);
    expect(waitUntil).toHaveBeenCalledWith(expect.any(Promise));
  });

  it("allocates abort sequence numbers after events still being persisted", async () => {
    let releasePersistence!: () => void;
    let markPersistenceStarted!: () => void;
    const persistenceStarted = new Promise<void>((resolve) => {
      markPersistenceStarted = resolve;
    });
    const persistenceGate = new Promise<void>((resolve) => {
      releasePersistence = resolve;
    });
    mockInsertRunEvent.mockImplementationOnce(async () => {
      markPersistenceStarted();
      await persistenceGate;
    });

    const run = startRun(
      "run-abort-pending-event-sequence",
      "thread-abort-pending-event-sequence",
      async (send) => {
        void send({ type: "text", text: "pending" });
      },
      undefined,
      { softTimeoutMs: 0, noProgressTimeoutMs: 0 },
    );

    await persistenceStarted;
    abortRun(run.runId, "user");
    expect(run.pendingAbortEvent).toMatchObject({ seq: 1 });
    expect(run.events).toEqual([]);

    releasePersistence();
    await run.finalized;

    expect(run.events.map(({ seq }) => seq)).toEqual([0, 1]);
    expect(new Set(run.events.map(({ seq }) => seq)).size).toBe(2);
  });

  it("persists a terminal outcome when execution lease claim fails", async () => {
    vi.mocked(claimTurnExecutionLease).mockRejectedValueOnce(
      new TurnExecutionLeaseBusyError(
        "thread-lease-claim-terminal",
        "run-lease-claim-terminal",
      ),
    );
    const run = startRun(
      "run-lease-claim-terminal",
      "thread-lease-claim-terminal",
      async () => {
        throw new Error("run body should not start");
      },
      undefined,
      {
        softTimeoutMs: 0,
        noProgressTimeoutMs: 0,
        executionLease: true,
      },
    );

    await run.finalized;

    expect(run.events).toHaveLength(1);
    expect(run.events[0]).toMatchObject({
      seq: 0,
      event: { type: "error", errorCode: "aborted_execution-lease-busy" },
    });
    expect(abortRunAfterExecutionLeaseClaimFailure).toHaveBeenCalledWith(
      run.runId,
      "execution-lease-busy",
    );
  });

  it("does not attempt fenced reconciliation after a failed claim loses the terminal write", async () => {
    vi.mocked(claimTurnExecutionLease).mockRejectedValueOnce(
      new Error("lease claim timed out"),
    );
    vi.mocked(abortRunAfterExecutionLeaseClaimFailure).mockResolvedValueOnce(
      false,
    );
    const runBody = vi.fn(async () => {});
    const run = startRun(
      "run-failed-claim-raced",
      "thread-failed-claim-raced",
      runBody,
      undefined,
      {
        executionLease: true,
        runRowAlreadyInserted: true,
        softTimeoutMs: 0,
        noProgressTimeoutMs: 0,
      },
    );

    await expect(run.finalized).resolves.toBeUndefined();
    expect(runBody).not.toHaveBeenCalled();
    expect(run.abortReason).toBe("execution-lease-claim-failed");
  });

  it("signals setup liveness handoff after the first successful lease renewal", async () => {
    const renewal = Promise.withResolvers<void>();
    vi.mocked(renewTurnExecutionLease).mockReturnValueOnce(renewal.promise);
    const run = startRun(
      "run-liveness-handoff",
      "thread-liveness-handoff",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      {
        softTimeoutMs: 0,
        noProgressTimeoutMs: 0,
        executionLease: true,
      },
    );
    let livenessReady = false;
    void run.livenessReady.then((ready) => {
      livenessReady = ready;
    });

    await vi.advanceTimersByTimeAsync(1_500);
    expect(renewTurnExecutionLease).toHaveBeenCalledWith({
      threadId: "thread-liveness-handoff",
      turnId: "run-liveness-handoff",
      runId: "run-liveness-handoff",
      generation: "1",
    });
    expect(livenessReady).toBe(false);

    renewal.resolve();
    await expect(run.livenessReady).resolves.toBe(true);
    expect(livenessReady).toBe(true);

    abortRun(run.runId, "user");
    await run.finalized;
  });

  it("records overdue and settled renewals without holding the heartbeat retry slot", async () => {
    const renewal = Promise.withResolvers<void>();
    const bodyDone = Promise.withResolvers<void>();
    let diagnostics: LeaseRenewalDiagnostics | undefined;
    vi.mocked(renewTurnExecutionLease).mockReturnValueOnce(renewal.promise);
    const run = startRun(
      "run-lease-diagnostics",
      "thread-lease-diagnostics",
      async () => {
        diagnostics = currentLeaseRenewalDiagnostics("run-lease-diagnostics");
        await bodyDone.promise;
      },
      undefined,
      { softTimeoutMs: 0, noProgressTimeoutMs: 0, executionLease: true },
    );
    await vi.advanceTimersByTimeAsync(7_500);
    const pending = diagnostics?.snapshot();
    expect(pending?.attempts).toHaveLength(2);
    expect(pending?.attempts[0]).toMatchObject({
      outcome: "pending",
      deadlineReachedAtMs: expect.any(Number),
    });
    expect(pending?.attempts[1]).toMatchObject({
      pendingAtStart: 1,
      outcome: "renewed",
    });
    renewal.reject(
      Object.assign(new Error("Synthetic renewal failure"), { code: "57014" }),
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(diagnostics?.snapshot().attempts[0]).toMatchObject({
      outcome: "error",
      failureCode: "57014",
      settledAtMs: expect.any(Number),
    });
    bodyDone.resolve();
    await run.finalized;
    expect(run.abortReason).toBeUndefined();
  });

  it("records a lost fence while preserving the existing abort behavior", async () => {
    let diagnostics: LeaseRenewalDiagnostics | undefined;
    vi.mocked(renewTurnExecutionLease).mockRejectedValueOnce(
      new StaleExecutionFenceError({
        threadId: "thread-lease-diagnostic-loss",
        turnId: "run-lease-diagnostic-loss",
        runId: "run-lease-diagnostic-loss",
        generation: "1",
      }),
    );
    const run = startRun(
      "run-lease-diagnostic-loss",
      "thread-lease-diagnostic-loss",
      async (_send, signal) => {
        diagnostics = currentLeaseRenewalDiagnostics(
          "run-lease-diagnostic-loss",
        );
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0, noProgressTimeoutMs: 0, executionLease: true },
    );
    await vi.advanceTimersByTimeAsync(1_500);
    await run.finalized;
    expect(diagnostics?.snapshot().attempts).toEqual([
      expect.objectContaining({
        outcome: "fence_lost",
        settledAtMs: expect.any(Number),
      }),
    ]);
    expect(run.abortReason).toBe("execution_lease_lost");
  });

  it("does not expose parent renewal diagnostics to an unleased nested run", async () => {
    let parentDiagnostics: LeaseRenewalDiagnostics | undefined;
    let childDiagnostics: LeaseRenewalDiagnostics | undefined;
    const parentDone = Promise.withResolvers<void>();
    const childDone = Promise.withResolvers<void>();
    const parent = startRun(
      "run-lease-parent",
      "thread-lease-parent",
      async () => {
        parentDiagnostics = currentLeaseRenewalDiagnostics("run-lease-parent");
        const child = startRun(
          "run-unleased-child",
          "thread-unleased-child",
          async () => {
            childDiagnostics =
              currentLeaseRenewalDiagnostics("run-unleased-child");
          },
          undefined,
          { softTimeoutMs: 0, noProgressTimeoutMs: 0 },
        );
        await child.finalized;
        childDone.resolve();
        await parentDone.promise;
      },
      undefined,
      { softTimeoutMs: 0, noProgressTimeoutMs: 0, executionLease: true },
    );
    await vi.advanceTimersByTimeAsync(1_500);
    await childDone.promise;
    expect(childDiagnostics).toBeUndefined();
    expect(parentDiagnostics?.snapshot().attempts).toHaveLength(1);
    parentDone.resolve();
    await parent.finalized;
  });

  it("does not start a run when an execution lease returns no fence", async () => {
    vi.mocked(claimTurnExecutionLease).mockResolvedValueOnce(
      undefined as never,
    );
    const runBody = vi.fn(async () => {});
    const run = startRun(
      "run-lease-missing-fence",
      "thread-lease-missing-fence",
      runBody,
      undefined,
      {
        softTimeoutMs: 0,
        noProgressTimeoutMs: 0,
        executionLease: true,
      },
    );
    let livenessReady = false;
    void run.livenessReady.then((ready) => {
      livenessReady = ready;
    });

    await expect(run.finalized).resolves.toBeUndefined();
    expect(run.status).toBe("aborted");
    expect(run.abortReason).toBe("execution-lease-claim-failed");

    expect(runBody).not.toHaveBeenCalled();
    await expect(run.livenessReady).resolves.toBe(false);
    expect(livenessReady).toBe(false);
  });

  it("does not start a leased run when abort wins during lease acquisition", async () => {
    const fence = {
      threadId: "thread-lease-abort-race",
      turnId: "run-lease-abort-race",
      runId: "run-lease-abort-race",
      generation: "2",
    };
    let resolveClaim!: (value: typeof fence) => void;
    const claim = new Promise<typeof fence>((resolve) => {
      resolveClaim = resolve;
    });
    vi.mocked(claimTurnExecutionLease).mockImplementationOnce(
      async () => claim,
    );
    const runBody = vi.fn(async () => {});
    const run = startRun(fence.runId, fence.threadId, runBody, undefined, {
      softTimeoutMs: 0,
      noProgressTimeoutMs: 0,
      executionLease: true,
    });

    await vi.waitFor(() =>
      expect(claimTurnExecutionLease).toHaveBeenCalledOnce(),
    );
    abortRun(run.runId, "user");
    resolveClaim(fence);
    await run.finalized;

    expect(runBody).not.toHaveBeenCalled();
    expect(run.status).toBe("aborted");
  });

  it("cleans up in-memory state when run insertion fails during lease claim", async () => {
    vi.mocked(insertRun).mockRejectedValueOnce(new Error("insert failed"));
    const run = startRun(
      "run-lease-claim-insert-failure",
      "thread-lease-claim-insert-failure",
      async () => {
        throw new Error("run body should not start");
      },
      undefined,
      {
        softTimeoutMs: 0,
        noProgressTimeoutMs: 0,
        executionLease: true,
      },
    );

    await expect(run.finalized).rejects.toThrow("insert failed");
    expect(getRun(run.runId)).toBe(run);

    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(getRun(run.runId)).toBeNull();
  });

  it("cleans up in-memory state when lease-failure abort persistence rejects", async () => {
    const persistenceError = new Error("terminal abort event append failed");
    vi.mocked(claimTurnExecutionLease).mockRejectedValueOnce(
      new TurnExecutionLeaseBusyError(
        "thread-lease-claim-abort-write-failure",
        "run-lease-claim-abort-write-failure",
      ),
    );
    vi.mocked(abortRunAfterExecutionLeaseClaimFailure).mockRejectedValueOnce(
      persistenceError,
    );
    const run = startRun(
      "run-lease-claim-abort-write-failure",
      "thread-lease-claim-abort-write-failure",
      async () => {
        throw new Error("run body should not start");
      },
      undefined,
      {
        softTimeoutMs: 0,
        noProgressTimeoutMs: 0,
        executionLease: true,
      },
    );

    await expect(run.finalized).rejects.toBe(persistenceError);
    expect(getRun(run.runId)).toBe(run);

    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(getRun(run.runId)).toBeNull();
  });

  it("replaces an in-memory retry without durably aborting the shared run row", async () => {
    let oldStarted!: () => void;
    let replacementStarted!: () => void;
    const startedOld = new Promise<void>((resolve) => {
      oldStarted = resolve;
    });
    const startedReplacement = new Promise<void>((resolve) => {
      replacementStarted = resolve;
    });

    const oldRun = startRun(
      "run-same-id-replacement",
      "thread-same-id-replacement",
      async (_send, signal) => {
        oldStarted();
        await new Promise<void>((resolve) =>
          signal.addEventListener("abort", () => resolve(), { once: true }),
        );
      },
      undefined,
      { softTimeoutMs: 0, noProgressTimeoutMs: 0, executionLease: true },
    );
    await startedOld;
    vi.mocked(markRunAborted).mockClear();

    const replacement = startRun(
      "run-same-id-replacement",
      "thread-same-id-replacement",
      async (_send, signal) => {
        replacementStarted();
        await new Promise<void>((resolve) =>
          signal.addEventListener("abort", () => resolve(), { once: true }),
        );
      },
      undefined,
      { softTimeoutMs: 0, noProgressTimeoutMs: 0, executionLease: true },
    );

    await Promise.all([startedReplacement, oldRun.finalized]);
    expect(oldRun.abort.signal.aborted).toBe(true);
    expect(markRunAborted).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(getRun("run-same-id-replacement")).toBe(replacement);
    abortRun("run-same-id-replacement");
    await replacement.finalized;
  });

  it("persists truncated status before publishing a timeout continuation", async () => {
    const events: AgentChatEvent[] = [];
    let aborted = false;
    let abortReason: unknown;

    const run = startRun(
      "run-soft-timeout",
      "thread-soft-timeout",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => {
            aborted = true;
            abortReason = signal.reason;
            resolve();
          });
        });
      },
      undefined,
      { softTimeoutMs: 10 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await vi.advanceTimersByTimeAsync(11);
    await run.finalized;

    expect(aborted).toBe(true);
    expect(abortReason).toBe("run_timeout");
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "auto_continue",
        reason: "run_timeout",
      }),
    );
    expect(run.status).toBe("completed");
    const truncatedStatusWriteIndex =
      updateRunStatusIfRunning.mock.calls.findIndex(
        ([id, status, options]) =>
          id === "run-soft-timeout" &&
          status === "truncated" &&
          options?.terminalReason === "run_timeout",
      );
    const continuationEventWriteIndex = mockInsertRunEvent.mock.calls.findIndex(
      ([id, , eventData]) =>
        id === "run-soft-timeout" &&
        (JSON.parse(String(eventData)) as AgentChatEvent).type ===
          "auto_continue",
    );
    expect(truncatedStatusWriteIndex).toBeGreaterThanOrEqual(0);
    expect(continuationEventWriteIndex).toBeGreaterThanOrEqual(0);
    expect(
      updateRunStatusIfRunning.mock.invocationCallOrder[
        truncatedStatusWriteIndex
      ],
    ).toBeLessThan(
      mockInsertRunEvent.mock.invocationCallOrder[continuationEventWriteIndex],
    );
    await vi.waitFor(() =>
      expectTerminalReasonWrite("run-soft-timeout", "run_timeout"),
    );
  });

  it("uses a carried soft-timeout deadline when a run continues elsewhere", async () => {
    const events: AgentChatEvent[] = [];
    const deadlineAt = Date.now() + 25;
    const run = startRun(
      "run-carried-soft-timeout",
      "thread-carried-soft-timeout",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", resolve, { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 1_000, softTimeoutDeadlineAt: deadlineAt },
    );
    run.subscribers.add((event) => events.push(event.event));

    await vi.advanceTimersByTimeAsync(26);
    await run.finalized;

    expect(events).toContainEqual(
      expect.objectContaining({ type: "auto_continue", reason: "run_timeout" }),
    );
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-carried-soft-timeout",
      "truncated",
      expect.objectContaining({ terminalReason: "run_timeout" }),
    );
  });

  it("continues run recovery when a timeout fires after its request scope closes", async () => {
    vi.useRealTimers();
    const events: AgentChatEvent[] = [];
    vi.mocked(recordRunDiagnostic).mockClear();
    const run = await runWithRequestDbPoolScope(true, undefined, () => {
      const startedRun = startRun(
        "run-timeout-after-request-scope",
        "thread-timeout-after-request-scope",
        async (_send, signal) => {
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve(), { once: true });
          });
        },
        undefined,
        { softTimeoutMs: 10 },
      );
      startedRun.subscribers.add((event) => events.push(event.event));
      return startedRun;
    });

    await run.finalized;

    expect(events).toContainEqual(
      expect.objectContaining({
        type: "auto_continue",
        reason: "run_timeout",
      }),
    );
    expect(recordRunDiagnostic).not.toHaveBeenCalled();
    expect(run.status).toBe("completed");
  });

  it("persists a soft-timeout chunk as `truncated`, never as `completed`", async () => {
    startRun(
      "run-truncated-status",
      "thread-truncated-status",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve());
        });
      },
      undefined,
      { softTimeoutMs: 10 },
    );

    await vi.advanceTimersByTimeAsync(11);

    await vi.waitFor(() =>
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        "run-truncated-status",
        "truncated",
        expect.objectContaining({ terminalReason: "run_timeout" }),
      ),
    );
    expect(
      updateRunStatusIfRunning.mock.calls.some(
        ([id, status]) =>
          id === "run-truncated-status" && status === "completed",
      ),
    ).toBe(false);
  });

  it("makes the chunk boundary durable when the soft timeout fires, not after the unwind", async () => {
    let unwound = false;
    let releaseCheckpoint!: () => void;
    vi.mocked(persistRunCheckpointEvent).mockImplementationOnce(
      () => new Promise<void>((resolve) => (releaseCheckpoint = resolve)),
    );
    startRun(
      "run-durable-checkpoint",
      "thread-durable-checkpoint",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => {
            unwound = true;
            resolve();
          });
        });
      },
      undefined,
      { softTimeoutMs: 10 },
    );

    await vi.advanceTimersByTimeAsync(11);

    expect(unwound).toBe(false);
    expect(persistRunCheckpointEvent).toHaveBeenCalledWith(
      "run-durable-checkpoint",
      { type: "auto_continue", reason: "run_timeout" },
      "run_timeout",
    );
    releaseCheckpoint();
    await vi.advanceTimersByTimeAsync(0);
    expect(unwound).toBe(true);
  });

  it("waits for an active checkpoint before finalizing a naturally completed driver", async () => {
    const driver = Promise.withResolvers<void>();
    const checkpoint = Promise.withResolvers<void>();
    const events: AgentChatEvent[] = [];
    vi.mocked(persistRunCheckpointEvent).mockImplementationOnce(
      () => checkpoint.promise,
    );
    const run = startRun(
      "run-checkpoint-finalization-race",
      "thread-checkpoint-finalization-race",
      async () => driver.promise,
      undefined,
      { softTimeoutMs: 10 },
    );
    run.subscribers.add((event) => events.push(event.event));
    let finalized = false;
    void run.finalized.then(() => {
      finalized = true;
    });

    await vi.advanceTimersByTimeAsync(11);
    expect(persistRunCheckpointEvent).toHaveBeenCalledOnce();
    driver.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(finalized).toBe(false);
    expect(
      updateRunStatusIfRunning.mock.calls.some(
        ([id, status]) =>
          id === "run-checkpoint-finalization-race" && status === "completed",
      ),
    ).toBe(false);

    checkpoint.resolve();
    await run.finalized;

    expect(events).toContainEqual({
      type: "auto_continue",
      reason: "run_timeout",
    });
    expect(run.status).toBe("completed");
  });

  it("preserves a persisted checkpoint over a late driver terminal during processor unwind", async () => {
    const runId = "run-checkpoint-processor-unwind-terminal";
    const events: AgentChatEvent[] = [];
    const run = startRun(
      runId,
      "thread-checkpoint-processor-unwind-terminal",
      async (send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener(
            "abort",
            () => {
              void send({ type: "done" }).then(resolve);
            },
            { once: true },
          );
        });
      },
      undefined,
      { softTimeoutMs: 10 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await vi.advanceTimersByTimeAsync(11);
    await run.finalized;

    expect(persistRunCheckpointEvent).toHaveBeenCalledOnce();
    expect(events).toContainEqual({
      type: "auto_continue",
      reason: "run_timeout",
    });
    expect(events.some((event) => event.type === "done")).toBe(false);
    expect(run.events.at(-1)?.event).toMatchObject({
      type: "auto_continue",
      reason: "run_timeout",
    });
  });

  it("does not publish a checkpoint after another instance aborts after commit", async () => {
    const runId = "run-checkpoint-cross-instance-abort";
    const threadId = "thread-checkpoint-cross-instance-abort";
    const events: AgentChatEvent[] = [];
    const onComplete = vi.fn();
    vi.mocked(getRunById).mockClear();
    vi.mocked(getRunById).mockResolvedValueOnce({
      id: runId,
      threadId,
      status: "aborted",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
      terminalReason: "aborted:user",
    });
    const run = startRun(
      runId,
      threadId,
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      onComplete,
      { softTimeoutMs: 10 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await vi.advanceTimersByTimeAsync(11);
    await run.finalized;

    expect(persistRunCheckpointEvent).toHaveBeenCalledOnce();
    expect(getRunById).toHaveBeenCalledWith(runId);
    expect(persistRunCheckpointEvent.mock.invocationCallOrder[0]).toBeLessThan(
      getRunById.mock.invocationCallOrder[0]!,
    );
    expect(events).not.toContainEqual(
      expect.objectContaining({ type: "auto_continue" }),
    );
    expect(run.status).toBe("aborted");
    expect(run.abortReason).toBe("user");
    expect(run.abort.signal.reason).toBe("user");
    expect(onComplete).toHaveBeenCalledWith(
      expect.objectContaining({ status: "aborted" }),
    );
  });

  it("does not publish a terminal checkpoint when an abort wins after status read", async () => {
    const runId = "run-checkpoint-terminal-write-abort-race";
    const threadId = "thread-checkpoint-terminal-write-abort-race";
    const events: AgentChatEvent[] = [];
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    let remoteAbortCommitted = false;

    vi.mocked(getRunById).mockImplementation(async (id) => ({
      id,
      threadId,
      status: remoteAbortCommitted ? "aborted" : "running",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
      terminalReason: remoteAbortCommitted ? "aborted:user" : null,
    }));
    vi.mocked(updateRunStatusIfRunning).mockImplementation(async () => {
      return !remoteAbortCommitted;
    });
    vi.mocked(insertRunEvent).mockImplementation(
      async (persistedRunId, seq, eventData, options) => {
        const event = JSON.parse(eventData) as AgentChatEvent;
        if (event.type !== "auto_continue") return;

        remoteAbortCommitted = true;
        expect(options).toMatchObject({ requireInserted: true });
        throw new AgentRunEventNotPersistedError(persistedRunId, seq, true);
      },
    );

    const run = startRun(
      runId,
      threadId,
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 10 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await vi.advanceTimersByTimeAsync(11);
    await expect(run.finalized).rejects.toBeInstanceOf(
      AgentRunEventNotPersistedError,
    );

    expect(persistRunCheckpointEvent).toHaveBeenCalledOnce();
    expect(events).not.toContainEqual(
      expect.objectContaining({ type: "auto_continue" }),
    );
    expect(remoteAbortCommitted).toBe(true);
    consoleError.mockRestore();
  });

  it("keeps checkpoint status unreadable separate from checkpoint persistence failure", async () => {
    const runId = "run-checkpoint-status-read-failure";
    const threadId = "thread-checkpoint-status-read-failure";
    const events: AgentChatEvent[] = [];
    const onComplete = vi.fn();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    vi.mocked(persistRunCheckpointEvent).mockResolvedValueOnce();
    vi.mocked(getRunById).mockRejectedValueOnce(
      new Error("database read unavailable"),
    );
    vi.mocked(updateRunStatusIfRunning).mockResolvedValueOnce(false);
    const run = startRun(
      runId,
      threadId,
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      onComplete,
      { softTimeoutMs: 10 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await vi.advanceTimersByTimeAsync(11);
    await run.finalized;

    expect(persistRunCheckpointEvent).toHaveBeenCalledOnce();
    expect(getRunById).toHaveBeenCalledWith(runId);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "error",
        errorCode: "run_terminal_lookup_failed",
      }),
    );
    expect(events).not.toContainEqual(
      expect.objectContaining({
        errorCode: "run_checkpoint_persistence_failed",
      }),
    );
    expect(events).not.toContainEqual(
      expect.objectContaining({ type: "auto_continue" }),
    );
    expect(onComplete).not.toHaveBeenCalled();
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      runId,
      "errored",
      expect.objectContaining({
        threadProjectionPending: true,
        terminalReason: "error:run_terminal_lookup_failed",
      }),
    );
    expect(reconcileTerminalRunFromEvents).toHaveBeenCalledWith(runId, {
      threadProjectionPending: true,
    });
    expect(run.status).toBe("errored");
    consoleError.mockRestore();
  });

  it("preserves an abort that wins while checkpoint status lookup is pending", async () => {
    const runId = "run-checkpoint-read-failure-after-abort";
    const threadId = "thread-checkpoint-read-failure-after-abort";
    const events: AgentChatEvent[] = [];
    const statusRead =
      Promise.withResolvers<Awaited<ReturnType<typeof getRunById>>>();
    vi.mocked(persistRunCheckpointEvent).mockResolvedValueOnce();
    vi.mocked(getRunById).mockImplementationOnce(() => statusRead.promise);
    const run = startRun(
      runId,
      threadId,
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", resolve, { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 10 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await vi.advanceTimersByTimeAsync(11);
    await vi.waitFor(() => expect(getRunById).toHaveBeenCalledWith(runId));
    expect(abortRun(runId, "user")).toBe(true);
    statusRead.reject(new Error("database read unavailable"));
    await run.finalized;

    expect(markRunAborted).toHaveBeenCalledWith(runId, "user");
    expect(run.status).toBe("aborted");
    expect(events).not.toContainEqual(
      expect.objectContaining({ errorCode: "run_terminal_lookup_failed" }),
    );
    expect(
      updateRunStatusIfRunning.mock.calls.some(
        ([id, status]) => id === runId && status === "errored",
      ),
    ).toBe(false);
  });

  it("lets checkpoint lookup failures replace a staged continuation terminal", async () => {
    const runId = "run-checkpoint-read-failure-terminal-priority";
    const threadId = "thread-checkpoint-read-failure-terminal-priority";
    const events: AgentChatEvent[] = [];
    vi.mocked(persistRunCheckpointEvent).mockResolvedValueOnce();
    vi.mocked(getRunById).mockRejectedValueOnce(
      new Error("database read unavailable"),
    );
    const run = startRun(
      runId,
      threadId,
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", resolve, { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 10 },
    );
    run.continuationTerminalEvent = {
      type: "auto_continue",
      reason: "stream_ended",
    };
    run.subscribers.add((event) => events.push(event.event));

    await vi.advanceTimersByTimeAsync(11);
    await run.finalized;

    expect(events).toContainEqual(
      expect.objectContaining({
        type: "error",
        errorCode: "run_terminal_lookup_failed",
      }),
    );
    expect(events).not.toContainEqual(
      expect.objectContaining({ type: "auto_continue" }),
    );
    expect(run.status).toBe("errored");
  });

  it.each(["completed", "errored", "truncated"] as const)(
    "runs completion handling after a checkpoint observes persisted %s status",
    async (persistedStatus) => {
      const runId = `run-checkpoint-observed-${persistedStatus}`;
      const threadId = `thread-checkpoint-observed-${persistedStatus}`;
      const completionStatuses: string[] = [];
      const completionRuns: ActiveRun[] = [];
      const onComplete = vi.fn((completedRun: ActiveRun) => {
        completionStatuses.push(completedRun.status);
        completionRuns.push(completedRun);
      });
      vi.mocked(persistRunCheckpointEvent).mockResolvedValueOnce();
      vi.mocked(getRunById).mockResolvedValueOnce({
        id: runId,
        threadId,
        status: persistedStatus,
        startedAt: Date.now(),
        errorCode: null,
        errorDetail: null,
        terminalReason: persistedStatus === "truncated" ? "run_timeout" : null,
      });
      vi.mocked(updateRunStatusIfRunning).mockResolvedValueOnce(false);

      const run = startRun(
        runId,
        threadId,
        async (_send, signal) => {
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", resolve, { once: true });
          });
        },
        onComplete,
        { softTimeoutMs: 10 },
      );

      await vi.advanceTimersByTimeAsync(11);
      await run.finalized;

      expect(completionStatuses).toEqual([persistedStatus]);
      expect(run.status).toBe(persistedStatus);
      if (persistedStatus === "truncated") {
        expect(completionRuns[0]?.events).toContainEqual(
          expect.objectContaining({
            event: { type: "auto_continue", reason: "run_timeout" },
          }),
        );
        expect(completionRuns[0]?.events).not.toContainEqual(
          expect.objectContaining({ event: { type: "done" } }),
        );
      }
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        runId,
        persistedStatus,
        expect.objectContaining({
          terminalReason:
            persistedStatus === "errored"
              ? "error:unknown"
              : persistedStatus === "truncated"
                ? "run_timeout"
                : "done",
        }),
      );
      expect(reconcileTerminalRunFromEvents).toHaveBeenCalledWith(runId);
      expect(run.events).not.toContainEqual(
        expect.objectContaining({
          event: expect.objectContaining({
            errorCode: "run_terminal_lookup_failed",
          }),
        }),
      );
    },
  );

  it("reports an unknown checkpoint status without treating the read as failed", async () => {
    const runId = "run-checkpoint-observed-unknown";
    const threadId = "thread-checkpoint-observed-unknown";
    const onComplete = vi.fn();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    vi.mocked(persistRunCheckpointEvent).mockResolvedValueOnce();
    vi.mocked(getRunById).mockResolvedValueOnce({
      id: runId,
      threadId,
      status: "future_status",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
      terminalReason: null,
    });
    vi.mocked(updateRunStatusIfRunning).mockResolvedValueOnce(false);

    const run = startRun(
      runId,
      threadId,
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", resolve, { once: true });
        });
      },
      onComplete,
      { softTimeoutMs: 10 },
    );

    await vi.advanceTimersByTimeAsync(11);
    await run.finalized;

    expect(getRunById).toHaveBeenCalledWith(runId);
    expect(run.events).toContainEqual(
      expect.objectContaining({
        event: expect.objectContaining({
          type: "error",
          errorCode: UNKNOWN_RUN_STATUS_ERROR_CODE,
        }),
      }),
    );
    expect(run.events).not.toContainEqual(
      expect.objectContaining({
        event: expect.objectContaining({
          errorCode: RUN_TERMINAL_LOOKUP_FAILED_ERROR_CODE,
        }),
      }),
    );
    expect(onComplete).not.toHaveBeenCalled();
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      runId,
      "errored",
      expect.objectContaining({
        threadProjectionPending: true,
        terminalReason: `error:${UNKNOWN_RUN_STATUS_ERROR_CODE}`,
      }),
    );
    expect(reconcileTerminalRunFromEvents).toHaveBeenCalledWith(runId, {
      threadProjectionPending: true,
    });
    expect(run.status).toBe("errored");
    consoleError.mockRestore();
  });

  it("preserves a driver terminal emitted while checkpoint persistence is pending", async () => {
    const driver = Promise.withResolvers<void>();
    const checkpoint = Promise.withResolvers<void>();
    const sendReady =
      Promise.withResolvers<(event: AgentChatEvent) => Promise<void>>();
    const events: AgentChatEvent[] = [];
    vi.mocked(persistRunCheckpointEvent).mockImplementationOnce(
      () => checkpoint.promise,
    );
    const run = startRun(
      "run-checkpoint-preserves-terminal",
      "thread-checkpoint-preserves-terminal",
      async (send) => {
        sendReady.resolve(send);
        await driver.promise;
      },
      undefined,
      { softTimeoutMs: 10 },
    );
    run.subscribers.add((event) => events.push(event.event));
    const send = await sendReady.promise;

    await vi.advanceTimersByTimeAsync(11);
    expect(persistRunCheckpointEvent).toHaveBeenCalledOnce();
    await send({ type: "done" });
    driver.resolve();
    checkpoint.resolve();

    await run.finalized;

    expect(events).toContainEqual({ type: "done", durationMs: 11 });
    expect(events).not.toContainEqual({
      type: "auto_continue",
      reason: "run_timeout",
    });
    expect(run.status).toBe("completed");
    expectTerminalReasonWrite("run-checkpoint-preserves-terminal", "done");
    expect(insertRunEvent).toHaveBeenCalledWith(
      "run-checkpoint-preserves-terminal",
      0,
      JSON.stringify({ type: "done", durationMs: 11 }),
      { eventAt: expect.any(Number), requireInserted: true },
    );
  });

  it("keeps a staged driver terminal when its concurrent checkpoint fails", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const driver = Promise.withResolvers<void>();
    const checkpoint = Promise.withResolvers<void>();
    const sendReady =
      Promise.withResolvers<(event: AgentChatEvent) => Promise<void>>();
    const events: AgentChatEvent[] = [];
    vi.mocked(persistRunCheckpointEvent).mockImplementationOnce(
      () => checkpoint.promise,
    );
    const run = startRun(
      "run-checkpoint-failure-preserves-terminal",
      "thread-checkpoint-failure-preserves-terminal",
      async (send) => {
        sendReady.resolve(send);
        await driver.promise;
      },
      undefined,
      { softTimeoutMs: 10 },
    );
    run.subscribers.add((event) => events.push(event.event));
    const send = await sendReady.promise;

    await vi.advanceTimersByTimeAsync(11);
    await send({ type: "done" });
    driver.resolve();
    checkpoint.reject(new Error("checkpoint database unavailable"));

    await run.finalized;

    expect(events).toContainEqual({ type: "done", durationMs: 11 });
    expect(events).not.toContainEqual(
      expect.objectContaining({
        type: "error",
        errorCode: "run_checkpoint_persistence_failed",
      }),
    );
    expect(run.status).toBe("completed");
    consoleError.mockRestore();
  });

  it.each([
    ["aborted", "aborted"],
    ["completed", "completed"],
    ["errored", "errored"],
    ["truncated", "truncated"],
    ["running", "errored"],
  ] as const)(
    "uses the persisted %s status after a terminal checkpoint rejection",
    async (persistedStatus, expectedStatus) => {
      const runId = `run-checkpoint-terminal-rejection-${persistedStatus}`;
      const threadId = `thread-checkpoint-terminal-rejection-${persistedStatus}`;
      const events: AgentChatEvent[] = [];
      const completionStatuses: string[] = [];
      const completionRuns: ActiveRun[] = [];
      const onComplete = vi.fn((completedRun: ActiveRun) => {
        completionStatuses.push(completedRun.status);
        completionRuns.push(completedRun);
      });
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      vi.mocked(persistRunCheckpointEvent).mockRejectedValueOnce(
        new AgentRunEventNotPersistedError(runId, 1_000_000_000, true),
      );
      vi.mocked(getRunById).mockResolvedValueOnce({
        id: runId,
        threadId,
        status: persistedStatus,
        startedAt: Date.now(),
        errorCode: null,
        errorDetail: null,
        terminalReason:
          persistedStatus === "aborted"
            ? "aborted:user"
            : persistedStatus === "truncated"
              ? "run_timeout"
              : null,
      });
      if (persistedStatus !== "aborted") {
        vi.mocked(updateRunStatusIfRunning).mockResolvedValueOnce(false);
      }
      const run = startRun(
        runId,
        threadId,
        async (_send, signal) => {
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve(), { once: true });
          });
        },
        onComplete,
        { softTimeoutMs: 10 },
      );
      run.subscribers.add((event) => events.push(event.event));

      await vi.advanceTimersByTimeAsync(11);
      await run.finalized;

      expect(run.status).toBe(expectedStatus);
      if (persistedStatus === "aborted") {
        expect(run.abortReason).toBe("user");
        expect(run.abort.signal.reason).toBe("user");
      }
      expect(completionStatuses).toEqual([
        persistedStatus === "running" ? "errored" : persistedStatus,
      ]);
      if (persistedStatus === "truncated") {
        expect(completionRuns[0]?.events).toContainEqual(
          expect.objectContaining({
            event: { type: "auto_continue", reason: "run_timeout" },
          }),
        );
        expect(completionRuns[0]?.events).not.toContainEqual(
          expect.objectContaining({ event: { type: "done" } }),
        );
      }
      if (persistedStatus !== "aborted") {
        expect(reconcileTerminalRunFromEvents).toHaveBeenCalledWith(runId);
      }
      if (persistedStatus === "running") {
        expect(events).toContainEqual(
          expect.objectContaining({
            type: "error",
            errorCode: "run_checkpoint_persistence_failed",
          }),
        );
      } else {
        expect(events).not.toContainEqual(
          expect.objectContaining({
            type: "error",
            errorCode: "run_checkpoint_persistence_failed",
          }),
        );
      }
      consoleError.mockRestore();
    },
  );

  it("keeps checkpoint failure terminal when the driver sends done during unwind", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const driver = Promise.withResolvers<void>();
    const checkpoint = Promise.withResolvers<void>();
    const sendReady =
      Promise.withResolvers<(event: AgentChatEvent) => Promise<void>>();
    const events: AgentChatEvent[] = [];
    vi.mocked(persistRunCheckpointEvent).mockImplementationOnce(
      () => checkpoint.promise,
    );
    const run = startRun(
      "run-checkpoint-failure-latches-terminal",
      "thread-checkpoint-failure-latches-terminal",
      async (send) => {
        sendReady.resolve(send);
        await driver.promise;
      },
      undefined,
      { softTimeoutMs: 10 },
    );
    run.subscribers.add((event) => events.push(event.event));
    const send = await sendReady.promise;
    const aborted = new Promise<void>((resolve) => {
      run.abort.signal.addEventListener("abort", () => resolve(), {
        once: true,
      });
    });

    await vi.advanceTimersByTimeAsync(11);
    checkpoint.reject(new Error("checkpoint database unavailable"));
    await aborted;
    await send({ type: "done" });
    driver.resolve();
    await run.finalized;

    expect(run.status).toBe("errored");
    expect(events.at(-1)).toMatchObject({
      type: "error",
      errorCode: "run_checkpoint_persistence_failed",
    });
    expect(events.some((event) => event.type === "done")).toBe(false);
    expect(insertRunEvent).toHaveBeenCalledWith(
      "run-checkpoint-failure-latches-terminal",
      0,
      JSON.stringify({
        type: "error",
        error: "The agent could not save its continuation checkpoint.",
        errorCode: "run_checkpoint_persistence_failed",
      }),
      { eventAt: expect.any(Number), requireInserted: true },
    );
    consoleError.mockRestore();
  });

  it.each([
    ["checkpoint and driver resolve", "resolve", "resolve"],
    ["checkpoint resolves and driver rejects", "resolve", "reject"],
    ["checkpoint rejects and driver resolves", "reject", "resolve"],
    ["checkpoint and driver reject", "reject", "reject"],
  ] as const)(
    "keeps explicit cancellation authoritative when %s",
    async (_label, checkpointOutcome, driverOutcome) => {
      const checkpoint = Promise.withResolvers<void>();
      const driver = Promise.withResolvers<void>();
      vi.mocked(persistRunCheckpointEvent).mockImplementationOnce(
        () => checkpoint.promise,
      );
      const run = startRun(
        `run-checkpoint-cancel-${checkpointOutcome}`,
        `thread-checkpoint-cancel-${checkpointOutcome}`,
        async () => driver.promise,
        undefined,
        { softTimeoutMs: 10 },
      );

      await vi.advanceTimersByTimeAsync(11);
      expect(persistRunCheckpointEvent).toHaveBeenCalledOnce();
      expect(abortRun(run.runId, "user")).toBe(true);
      if (driverOutcome === "resolve") driver.resolve();
      else driver.reject(new Error("driver stopped after cancellation"));
      await Promise.resolve();

      if (checkpointOutcome === "resolve") checkpoint.resolve();
      else checkpoint.reject(new Error("checkpoint write failed"));
      await run.finalized;

      expect(run.status).toBe("aborted");
      await vi.waitFor(() =>
        expect(markRunAborted).toHaveBeenCalledWith(run.runId, "user"),
      );
      expect(
        updateRunStatusIfRunning.mock.calls.some(
          ([id, status]) => id === run.runId && status === "completed",
        ),
      ).toBe(false);
      expect(
        updateRunStatusIfRunning.mock.calls.some(
          ([id, status]) => id === run.runId && status === "errored",
        ),
      ).toBe(false);
    },
  );

  it("fails the run instead of advertising continuation when checkpoint persistence fails", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const events: AgentChatEvent[] = [];
    vi.mocked(persistRunCheckpointEvent).mockRejectedValueOnce(
      new Error("checkpoint database unavailable"),
    );
    const run = startRun(
      "run-checkpoint-rejected",
      "thread-checkpoint-rejected",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", resolve, { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 10 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await vi.advanceTimersByTimeAsync(11);
    await run.finalized;

    expect(events).toContainEqual(
      expect.objectContaining({
        type: "error",
        errorCode: "run_checkpoint_persistence_failed",
      }),
    );
    expect(events).not.toContainEqual({
      type: "auto_continue",
      reason: "run_timeout",
    });
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-checkpoint-rejected",
      "errored",
      expect.objectContaining({
        terminalReason: "error:run_checkpoint_persistence_failed",
      }),
    );
    expect(setRunError).toHaveBeenCalledWith(
      "run-checkpoint-rejected",
      "run_checkpoint_persistence_failed",
      expect.any(String),
    );
    consoleError.mockRestore();
  });

  it("persists timeout checkpoints under the run execution fence", async () => {
    const fence = {
      threadId: "thread-timeout-fenced-checkpoint",
      turnId: "run-timeout-fenced-checkpoint",
      runId: "run-timeout-fenced-checkpoint",
      generation: "7",
    };
    let resolveClaim!: () => void;
    const claimAcquired = new Promise<void>((resolve) => {
      resolveClaim = resolve;
    });
    vi.mocked(claimTurnExecutionLease).mockImplementationOnce(async () => {
      resolveClaim();
      return fence;
    });
    let observedFence: ReturnType<typeof currentExecutionFence> = undefined;
    vi.mocked(persistRunCheckpointEvent).mockImplementationOnce(async () => {
      observedFence = currentExecutionFence();
    });
    const run = startRun(
      fence.runId,
      fence.threadId,
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", resolve, { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 10, executionLease: true },
    );

    await claimAcquired;
    await vi.advanceTimersByTimeAsync(11);

    expect(persistRunCheckpointEvent).toHaveBeenCalledWith(
      fence.runId,
      { type: "auto_continue", reason: "run_timeout" },
      "run_timeout",
    );
    expect(observedFence).toEqual(fence);
    await run.finalized;
  });

  it("persists timer-originated boundary diagnostics under the run fence", async () => {
    const fence = {
      threadId: "thread-timeout-fenced-diagnostic",
      turnId: "run-timeout-fenced-diagnostic",
      runId: "run-timeout-fenced-diagnostic",
      generation: "9",
    };
    let resolveClaim!: () => void;
    const claimAcquired = new Promise<void>((resolve) => {
      resolveClaim = resolve;
    });
    const diagnosticWritten = Promise.withResolvers<void>();
    vi.mocked(claimTurnExecutionLease).mockImplementationOnce(async () => {
      resolveClaim();
      return fence;
    });
    vi.mocked(recordRunDiagnostic).mockClear();
    let observedFence: ReturnType<typeof currentExecutionFence>;
    vi.mocked(recordRunDiagnostic).mockImplementationOnce(async () => {
      observedFence = currentExecutionFence();
      diagnosticWritten.resolve();
    });

    const run = startRun(
      fence.runId,
      fence.threadId,
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", resolve, { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 10, executionLease: true },
    );

    await claimAcquired;
    await vi.advanceTimersByTimeAsync(11);
    await diagnosticWritten.promise;

    expect(observedFence).toEqual(fence);
    await run.finalized;
  });

  it("keeps progress writes fenced when an event is published outside the worker context", async () => {
    const fence = {
      threadId: "thread-progress-fenced",
      turnId: "run-progress-fenced",
      runId: "run-progress-fenced",
      generation: "8",
    };
    const sendReady =
      Promise.withResolvers<(event: AgentChatEvent) => Promise<void>>();
    const finishRun = Promise.withResolvers<void>();
    vi.mocked(claimTurnExecutionLease).mockResolvedValueOnce(fence);
    let observedFence: ReturnType<typeof currentExecutionFence>;
    vi.mocked(bumpRunProgress).mockImplementationOnce(async () => {
      observedFence = currentExecutionFence();
      return true;
    });

    const run = startRun(
      fence.runId,
      fence.threadId,
      async (send) => {
        sendReady.resolve(send);
        await finishRun.promise;
      },
      undefined,
      { softTimeoutMs: 0, noProgressTimeoutMs: 0, executionLease: true },
    );

    const send = await sendReady.promise;
    await send({ type: "tool_start", tool: "progress-tool", input: {} });
    await vi.waitFor(() => expect(bumpRunProgress).toHaveBeenCalledOnce());
    expect(observedFence).toEqual(fence);

    finishRun.resolve();
    await run.finalized;
  });

  it("persists the terminal auto_continue with a unique seq when the run emits events after the soft timeout", async () => {
    const persisted: Array<{ seq: number; type: string }> = [];
    vi.mocked(insertRunEvent).mockImplementation(
      async (_runId, seq, eventData) => {
        persisted.push({ seq, type: JSON.parse(eventData).type });
      },
    );

    const run = startRun(
      "run-soft-timeout-late-events",
      "thread-soft-timeout-late-events",
      async (send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", async () => {
            await send({ type: "text", text: "late chunk 1" });
            await send({ type: "text", text: "late chunk 2" });
            resolve();
          });
        });
      },
      undefined,
      { softTimeoutMs: 10 },
    );
    run.subscribers.add(() => {});

    await vi.advanceTimersByTimeAsync(11);
    await vi.waitFor(() =>
      expect(persisted.some((e) => e.type === "auto_continue")).toBe(true),
    );

    const terminalPersists = persisted.filter(
      (e) => e.type === "auto_continue",
    );
    expect(terminalPersists).toHaveLength(1);
    const terminalSeq = terminalPersists[0].seq;
    const collisions = persisted.filter(
      (e) => e.seq === terminalSeq && e.type !== "auto_continue",
    );
    expect(collisions).toHaveLength(0);
    const allSeqs = persisted.map((e) => e.seq);
    expect(new Set(allSeqs).size).toBe(allSeqs.length);
    expect(persisted).toEqual([
      { seq: 0, type: "text" },
      { seq: 1, type: "text" },
      { seq: 2, type: "auto_continue" },
    ]);
    expect(run.status).toBe("completed");
  });

  it("prefers an explicit soft timeout over the environment default", () => {
    process.env.AGENT_RUN_SOFT_TIMEOUT_MS = "25000";

    expect(resolveRunSoftTimeoutMs(5000)).toBe(5000);
  });

  it("disables the default soft timeout in local runtimes", () => {
    expect(resolveRunSoftTimeoutMs()).toBe(0);
  });

  it("does not use a hosted default unless the caller opts in", () => {
    process.env.NETLIFY = "true";

    expect(resolveRunSoftTimeoutMs()).toBe(0);
  });

  it("uses a hosted default for callers that opt in", () => {
    process.env.NETLIFY = "true";

    expect(resolveRunSoftTimeoutMs(undefined, { useHostedDefault: true })).toBe(
      DEFAULT_HOSTED_RUN_SOFT_TIMEOUT_MS,
    );
  });

  it("detects truthy Netlify runtime values beyond the literal string true", () => {
    process.env.NETLIFY = "1";

    expect(resolveRunSoftTimeoutMs(undefined, { useHostedDefault: true })).toBe(
      DEFAULT_HOSTED_RUN_SOFT_TIMEOUT_MS,
    );
  });

  it("uses a hosted default inside Netlify's Lambda runtime", () => {
    process.env.AWS_LAMBDA_FUNCTION_NAME = "analytics-agent-chat";

    expect(resolveRunSoftTimeoutMs(undefined, { useHostedDefault: true })).toBe(
      DEFAULT_HOSTED_RUN_SOFT_TIMEOUT_MS,
    );
  });

  it("uses a hosted default with Netlify's runtime-only SITE_ID", () => {
    process.env.SITE_ID = "00000000-0000-0000-0000-000000000000"; // guard:allow-env-credential -- fake value exercises Netlify's public runtime host marker.

    expect(resolveRunSoftTimeoutMs(undefined, { useHostedDefault: true })).toBe(
      DEFAULT_HOSTED_RUN_SOFT_TIMEOUT_MS,
    );
  });

  it("keeps SITE_ID local under netlify dev", () => {
    process.env.SITE_ID = "00000000-0000-0000-0000-000000000000"; // guard:allow-env-credential -- fake value exercises Netlify's public runtime host marker.
    process.env.NETLIFY_LOCAL = "true";

    expect(resolveRunSoftTimeoutMs(undefined, { useHostedDefault: true })).toBe(
      0,
    );
  });

  it("lets NETLIFY=false roll back SITE_ID hosted detection", () => {
    process.env.SITE_ID = "00000000-0000-0000-0000-000000000000"; // guard:allow-env-credential -- fake value exercises Netlify's public runtime host marker.
    process.env.NETLIFY = "false";

    expect(resolveRunSoftTimeoutMs(undefined, { useHostedDefault: true })).toBe(
      0,
    );
  });

  it("treats Netlify local as a local runtime", () => {
    process.env.NETLIFY = "true";
    process.env.NETLIFY_LOCAL = "true";

    expect(resolveRunSoftTimeoutMs(undefined, { useHostedDefault: true })).toBe(
      0,
    );
  });

  it("allows the environment to disable hosted soft timeouts", () => {
    process.env.NETLIFY = "true";
    process.env.AGENT_RUN_SOFT_TIMEOUT_MS = "0";

    expect(resolveRunSoftTimeoutMs(undefined, { useHostedDefault: true })).toBe(
      0,
    );
  });

  it("clamps hosted soft timeout overrides under the gateway hard wall", () => {
    process.env.NETLIFY = "true";

    expect(resolveRunSoftTimeoutMs(240_000)).toBe(
      HOSTED_SOFT_TIMEOUT_CEILING_MS,
    );
  });

  it("clamps hosted soft timeout env values under the gateway hard wall", () => {
    process.env.NETLIFY = "true";
    process.env.AGENT_RUN_SOFT_TIMEOUT_MS = "240000";

    expect(resolveRunSoftTimeoutMs(undefined, { useHostedDefault: true })).toBe(
      HOSTED_SOFT_TIMEOUT_CEILING_MS,
    );
  });

  it.each<[string, () => void]>([
    ["Cloud Run", () => (process.env.K_SERVICE = "cloud-run-app")],
    ["Fly", () => (process.env.FLY_APP_NAME = "fly-app")],
    ["Render", () => (process.env.RENDER = "true")],
  ])(
    "does not slice foreground runs at 40s on a streaming host (%s)",
    (_host, markHost) => {
      markHost();
      expect(
        resolveRunSoftTimeoutMs(undefined, { useHostedDefault: true }),
      ).toBe(LONG_RUNNING_HOST_RUN_SOFT_TIMEOUT_MS);
      expect(resolveRunSoftTimeoutMs(13 * 60_000)).toBe(13 * 60_000);
      expect(resolveRunSoftTimeoutMs(60 * 60_000)).toBe(
        LONG_RUNNING_HOST_RUN_SOFT_TIMEOUT_MS,
      );
    },
  );

  it("keeps the 40s ceiling when a streaming-host marker is set inside Lambda", () => {
    process.env.K_SERVICE = "cloud-run-app";
    process.env.AWS_LAMBDA_FUNCTION_NAME = "analytics-agent-chat";
    try {
      expect(
        resolveRunSoftTimeoutMs(undefined, { useHostedDefault: true }),
      ).toBe(DEFAULT_HOSTED_RUN_SOFT_TIMEOUT_MS);
    } finally {
      delete process.env.K_SERVICE;
    }
  });

  it("uses the configured hosted foreground ceiling as the streaming-host limit", () => {
    process.env.K_SERVICE = "cloud-run-app";
    process.env.AGENT_HOSTED_RUN_SOFT_TIMEOUT_CEILING_MS = "240000";
    try {
      expect(resolveRunSoftTimeoutMs(200_000)).toBe(200_000);
      expect(resolveRunSoftTimeoutMs(300_000)).toBe(240_000);
      expect(
        resolveRunSoftTimeoutMs(undefined, { useHostedDefault: true }),
      ).toBe(240_000);
    } finally {
      delete process.env.AGENT_HOSTED_RUN_SOFT_TIMEOUT_CEILING_MS;
      delete process.env.K_SERVICE;
    }
  });

  it("lowers the serverless foreground default when the ceiling is configured below it", () => {
    process.env.NETLIFY = "true";
    process.env.AGENT_HOSTED_RUN_SOFT_TIMEOUT_CEILING_MS = "20000";
    try {
      expect(
        resolveRunSoftTimeoutMs(undefined, { useHostedDefault: true }),
      ).toBe(20_000);
    } finally {
      delete process.env.AGENT_HOSTED_RUN_SOFT_TIMEOUT_CEILING_MS;
    }
  });

  it("FOREGROUND hosted run still clamps to the 40s interactive ceiling (guardrail)", () => {
    process.env.NETLIFY = "true";
    expect(resolveRunSoftTimeoutMs(240_000)).toBe(
      HOSTED_SOFT_TIMEOUT_CEILING_MS,
    );
    expect(HOSTED_SOFT_TIMEOUT_CEILING_MS).toBe(40_000);
  });

  it("BACKGROUND hosted run uses the host-natural ~13min budget by default", () => {
    process.env.NETLIFY = "true";
    expect(
      resolveRunSoftTimeoutMs(undefined, { backgroundFunction: true }),
    ).toBe(BACKGROUND_SOFT_TIMEOUT_CEILING_MS);
    expect(BACKGROUND_SOFT_TIMEOUT_CEILING_MS).toBeGreaterThan(
      HOSTED_SOFT_TIMEOUT_CEILING_MS,
    );
  });

  it("BACKGROUND hosted run clamps to the 13min ceiling, NOT the 40s one", () => {
    process.env.NETLIFY = "true";
    const resolved = resolveRunSoftTimeoutMs(60 * 60_000, {
      backgroundFunction: true,
    });
    expect(resolved).toBe(BACKGROUND_SOFT_TIMEOUT_CEILING_MS);
    expect(resolved).toBeGreaterThan(HOSTED_SOFT_TIMEOUT_CEILING_MS);
  });

  it("BACKGROUND override below the ceiling is honored as-is on hosted", () => {
    process.env.NETLIFY = "true";
    expect(
      resolveRunSoftTimeoutMs(5 * 60_000, { backgroundFunction: true }),
    ).toBe(5 * 60_000);
  });

  it("BACKGROUND on a non-hosted (long-lived) runtime is effectively unbounded (0)", () => {
    expect(
      resolveRunSoftTimeoutMs(undefined, { backgroundFunction: true }),
    ).toBe(0);
  });

  function resolveForWorker(opts: {
    isBackgroundWorker: boolean;
    overrideMs?: number;
  }): number {
    const runsInBackgroundFunction =
      opts.isBackgroundWorker && isInBackgroundFunctionRuntime();
    return resolveRunSoftTimeoutMs(opts.overrideMs, {
      useHostedDefault: true,
      backgroundFunction: runsInBackgroundFunction,
    });
  }

  it("FOREGROUND POST (not a worker) uses the 40s hosted default regardless of function name", () => {
    process.env.NETLIFY = "true";
    process.env.AWS_LAMBDA_FUNCTION_NAME = "server";
    expect(resolveForWorker({ isBackgroundWorker: false })).toBe(
      DEFAULT_HOSTED_RUN_SOFT_TIMEOUT_MS,
    );
  });

  it("INLINE FALLBACK (foreground ~60s fn, not a worker) uses the 40s default", () => {
    process.env.NETLIFY = "true";
    process.env.AWS_LAMBDA_FUNCTION_NAME = "server";
    expect(
      resolveForWorker({ isBackgroundWorker: false, overrideMs: 240_000 }),
    ).toBe(HOSTED_SOFT_TIMEOUT_CEILING_MS);
  });

  it("WORKER on the regular ~60s function (name does NOT end in -background) keeps the 40s clamp (the bug)", () => {
    process.env.NETLIFY = "true";
    process.env.AWS_LAMBDA_FUNCTION_NAME = "server";
    expect(isInBackgroundFunctionRuntime()).toBe(false);
    expect(resolveForWorker({ isBackgroundWorker: true })).toBe(
      DEFAULT_HOSTED_RUN_SOFT_TIMEOUT_MS,
    );
  });

  it("WORKER inside a real -background function gets the ~13min budget", () => {
    process.env.NETLIFY = "true";
    process.env.AWS_LAMBDA_FUNCTION_NAME = "server-agent-background";
    expect(isInBackgroundFunctionRuntime()).toBe(true);
    expect(resolveForWorker({ isBackgroundWorker: true })).toBe(
      BACKGROUND_SOFT_TIMEOUT_CEILING_MS,
    );
  });

  it("keeps persisted run events for a day by default", () => {
    expect(resolveCompletedRunRetentionMs()).toBe(
      DEFAULT_COMPLETED_RUN_RETENTION_MS,
    );
  });

  it("allows run event retention to be configured by environment", () => {
    process.env.AGENT_RUN_RETENTION_MS = "60000";

    expect(resolveCompletedRunRetentionMs()).toBe(60000);
  });

  it("keeps errored run events for seven days by default", () => {
    expect(resolveErroredRunRetentionMs()).toBe(
      DEFAULT_ERRORED_RUN_RETENTION_MS,
    );
  });

  it("allows errored run event retention to be configured by environment", () => {
    process.env.AGENT_ERRORED_RUN_RETENTION_MS = "120000";

    expect(resolveErroredRunRetentionMs()).toBe(120000);
  });

  it("prunes completed and errored run events with separate retention windows", async () => {
    process.env.AGENT_RUN_RETENTION_MS = "60000";
    process.env.AGENT_ERRORED_RUN_RETENTION_MS = "120000";

    startRun(
      "run-retention-cleanup",
      "thread-retention-cleanup",
      async () => {},
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.waitFor(() => {
      expect(cleanupOldRuns).toHaveBeenCalledWith(60000, 120000);
    });
  });

  it("persists the logical turn id for continuation runs", async () => {
    startRun(
      "run-continuation-chunk",
      "thread-continuation-chunk",
      async () => {},
      undefined,
      { softTimeoutMs: 0, turnId: "turn-original" },
    );

    await vi.waitFor(() => {
      expect(insertRun).toHaveBeenCalledWith(
        "run-continuation-chunk",
        "thread-continuation-chunk",
        "turn-original",
      );
    });
  });

  it("waits for the transactional admission check before starting the driver", async () => {
    let releaseAdmission!: () => void;
    let notifyAdmission!: () => void;
    const admissionGate = new Promise<void>((resolve) => {
      releaseAdmission = resolve;
    });
    const admissionStarted = new Promise<void>((resolve) => {
      notifyAdmission = resolve;
    });
    const afterRunInsert = vi.fn(async () => {
      notifyAdmission();
      await admissionGate;
    });
    vi.mocked(insertRun).mockImplementationOnce(
      async (_runId, _threadId, _turnId, options) => {
        await options?.afterInsert?.({} as never);
      },
    );
    const runFn = vi.fn(async () => {});
    try {
      const run = startRun(
        "run-transactional-admission",
        "thread-transactional-admission",
        runFn,
        undefined,
        { softTimeoutMs: 0, executionLease: true, afterRunInsert },
      );
      await admissionStarted;
      expect(runFn).not.toHaveBeenCalled();
      releaseAdmission();
      await run.finalized;
      expect(insertRun).toHaveBeenCalledWith(
        "run-transactional-admission",
        "thread-transactional-admission",
        undefined,
        expect.objectContaining({ afterInsert: afterRunInsert }),
      );
      expect(runFn).toHaveBeenCalledOnce();
    } finally {
      releaseAdmission();
    }
  });

  it("waits for the run row before persisting and flushing a tool start", async () => {
    let releaseInsert!: () => void;
    vi.mocked(insertRun).mockReturnValueOnce(
      new Promise<void>((resolve) => {
        releaseInsert = resolve;
      }),
    );
    const write = vi.fn();
    let flush!: Promise<void>;
    const run = startRun(
      "run-delayed-start-row",
      "thread-delayed-start-row",
      async (send, _signal, control) => {
        send({
          type: "tool_start",
          tool: "send-email",
          id: "email-1",
          input: {},
        });
        flush = control.flushEvents();
        await flush;
        write();
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    await vi.waitFor(() => expect(flush).toBeDefined());
    await Promise.resolve();
    const prematureStarts = vi
      .mocked(insertRunEvent)
      .mock.calls.filter(
        ([, , data]) => JSON.parse(data).type === "tool_start",
      );
    const prematureWrites = write.mock.calls.length;
    releaseInsert();
    await run.finalized;
    expect(prematureStarts).toHaveLength(0);
    expect(prematureWrites).toBe(0);
    expect(write).toHaveBeenCalledTimes(1);
    expect(insertRunEvent).toHaveBeenCalledWith(
      "run-delayed-start-row",
      0,
      expect.any(String),
      {
        eventAt: expect.any(Number),
        toolInputSource: "execution",
        requireInserted: true,
      },
    );
  });

  it("snapshots tool arguments before queued persistence and retries", async () => {
    const input = { destination: "original" };
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let toolAttempts = 0;
    vi.mocked(insertRunEvent).mockImplementation(async (_runId, _seq, data) => {
      const event = JSON.parse(data);
      if (event.type === "text") await gate;
      if (event.type === "tool_start" && toolAttempts++ === 0)
        throw new Error("fixture write interrupted");
    });
    const run = startRun(
      "run-input-snapshot",
      "thread-input-snapshot",
      async (send) => {
        send({ type: "text", text: "working" });
        send({ type: "tool_start", tool: "send-report", input });
        input.destination = "mutated after execution started";
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    await vi.waitFor(() => {
      expect(input.destination).toBe("mutated after execution started");
    });
    release();
    await run.finalized;
    const starts = vi
      .mocked(insertRunEvent)
      .mock.calls.filter(
        ([, , data]) => JSON.parse(data).type === "tool_start",
      );
    expect(starts).toHaveLength(2);
    for (const [, , data, options] of starts) {
      expect(JSON.parse(data).input).toEqual({ destination: "original" });
      expect(options).toEqual({
        eventAt: expect.any(Number),
        toolInputSource: "execution",
        requireInserted: true,
      });
    }
  });

  it("persists terminal error events before marking errored runs complete", async () => {
    let releaseTerminalEvent!: () => void;
    const terminalEventPersisted = new Promise<void>((resolve) => {
      releaseTerminalEvent = resolve;
    });
    vi.mocked(insertRunEvent).mockImplementation(
      async (_runId, _seq, eventData) => {
        const event = JSON.parse(eventData);
        if (event.type === "error") {
          await terminalEventPersisted;
        }
      },
    );

    startRun(
      "run-terminal-event-order",
      "thread-terminal-event-order",
      async () => {
        throw new Error("boom");
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.waitFor(() => {
      expect(insertRunEvent).toHaveBeenCalledWith(
        "run-terminal-event-order",
        0,
        expect.stringContaining('"type":"error"'),
        { eventAt: expect.any(Number), requireInserted: true },
      );
    });
    expect(updateRunStatusIfRunning).not.toHaveBeenCalled();

    releaseTerminalEvent();

    await vi.waitFor(() => {
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        "run-terminal-event-order",
        "errored",
        expect.objectContaining({ terminalReason: expect.any(String) }),
      );
    });
  });

  it("identifies terminal events for attempt-scoped persistence", async () => {
    const persistedEvents: boolean[] = [];
    const run = startRun(
      "run-event-persistence-metadata",
      "thread-event-persistence-metadata",
      async (send) => {
        send({ type: "text", text: "finished" });
      },
      undefined,
      {
        softTimeoutMs: 0,
        persistEvent: async (write, metadata) => {
          persistedEvents.push(metadata.terminal);
          await write();
        },
      },
    );

    await run.finalized;

    expect(persistedEvents).toEqual([false, true]);
  });

  it("records terminal error diagnostics for errored runs", async () => {
    startRun(
      "run-error-diagnostics",
      "thread-error-diagnostics",
      async () => {
        throw new Error("boom");
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.waitFor(() => {
      expect(setRunError).toHaveBeenCalledWith(
        "run-error-diagnostics",
        "unknown",
        "boom",
      );
    });
  });

  it("resolves finalized only after the terminal event and status are durable", async () => {
    let persistFinalStatus: ((updated: boolean) => void) | undefined;
    vi.mocked(updateRunStatusIfRunning).mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          persistFinalStatus = resolve;
        }),
    );
    const onComplete = vi.fn(async () => {});
    const run = startRun(
      "run-finalization-boundary",
      "thread-finalization-boundary",
      async (send) => {
        send({ type: "text", text: "Finished response" });
      },
      onComplete,
      { softTimeoutMs: 0 },
    );
    let finalized = false;
    void run.finalized.then(() => {
      finalized = true;
    });

    await vi.waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    await vi.waitFor(() =>
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        "run-finalization-boundary",
        "completed",
        expect.objectContaining({ terminalReason: "done" }),
      ),
    );

    expect(insertRunEvent).toHaveBeenCalledWith(
      "run-finalization-boundary",
      1,
      JSON.stringify({ type: "done", durationMs: 50 }),
      { eventAt: expect.any(Number), requireInserted: true },
    );
    expect(finalized).toBe(false);

    persistFinalStatus?.(true);
    await run.finalized;

    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-finalization-boundary",
      expect.any(String),
      expect.objectContaining({ terminalReason: "done" }),
    );
    expect(finalized).toBe(true);
  });

  it.each([undefined, null, false])(
    "rejects finalization and records an errored run when event persistence rejects with %s",
    async (failure) => {
      vi.mocked(insertRunEvent).mockRejectedValue(failure);
      const run = startRun(
        "run-falsy-event-failure",
        "thread-falsy-event-failure",
        async (send) => {
          await send({ type: "text", text: "not persisted" }).catch(() => {});
        },
        undefined,
        { softTimeoutMs: 0 },
      );

      await expect(run.finalized).rejects.toBe(failure);
      expect(run.status).toBe("errored");
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        run.runId,
        "errored",
        expect.objectContaining({ terminalReason: expect.any(String) }),
      );
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        run.runId,
        expect.any(String),
        expect.objectContaining({
          terminalReason: "error:run_event_persistence_failed",
        }),
      );
    },
  );

  it("reports independent event and abort status failures even when they share an error", async () => {
    const failure = new Error("shared persistence failure");
    vi.mocked(insertRunEvent).mockRejectedValue(failure);
    vi.mocked(markRunAborted).mockRejectedValue(failure);
    const runId = "run-shared-finalization-failure";
    const run = startRun(
      runId,
      "thread-shared-finalization-failure",
      async (send) => {
        await send({ type: "text", text: "not persisted" }).catch(() => {});
        abortRun(runId, "user");
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    const result = await run.finalized.then(
      () => null,
      (error: unknown) => error,
    );
    expect(markRunAborted).toHaveBeenCalledWith(runId, "user");
    expect(result).toBeInstanceOf(AggregateError);
    expect((result as AggregateError).errors).toEqual([failure, failure]);
  });

  it("rejects finalized when terminal event persistence cannot be established", async () => {
    const terminalError = new Error("terminal event persistence failed");
    vi.mocked(insertRunEvent).mockImplementation(
      async (_runId, _seq, eventData) => {
        if (JSON.parse(eventData).type === "done") throw terminalError;
      },
    );

    const run = startRun(
      "run-terminal-persistence-failed",
      "thread-terminal-persistence-failed",
      async (send) => {
        send({ type: "done" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await expect(run.finalized).rejects.toThrow(
      "terminal event persistence failed",
    );
    expect(
      updateRunStatusIfRunning.mock.calls.some(
        ([id, status]) =>
          id === "run-terminal-persistence-failed" && status === "completed",
      ),
    ).toBe(false);
  });

  it("persists missing credential terminal events as errored runs", async () => {
    const events: AgentChatEvent[] = [];
    const onComplete = vi.fn(async () => {});
    const run = startRun(
      "run-missing-credential-terminal",
      "thread-missing-credential-terminal",
      async (send) => {
        send({ type: "missing_api_key" });
      },
      onComplete,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await vi.waitFor(() =>
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        "run-missing-credential-terminal",
        "errored",
        expect.objectContaining({ terminalReason: expect.any(String) }),
      ),
    );

    expect(
      updateRunStatusIfRunning.mock.calls.some(
        ([id, status]) =>
          id === "run-missing-credential-terminal" && status === "completed",
      ),
    ).toBe(false);
    expect(insertRunEvent).toHaveBeenCalledWith(
      "run-missing-credential-terminal",
      0,
      JSON.stringify({ type: "missing_api_key" }),
      { eventAt: expect.any(Number), requireInserted: true },
    );
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-missing-credential-terminal",
      expect.any(String),
      expect.objectContaining({ terminalReason: "missing_api_key" }),
    );
    expect(setRunError).toHaveBeenCalledWith(
      "run-missing-credential-terminal",
      LLM_MISSING_CREDENTIALS_ERROR_CODE,
      LLM_MISSING_CREDENTIALS_MESSAGE,
    );
    expect(events).toContainEqual({ type: "missing_api_key" });
    expect(onComplete).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "errored",
        events: [
          expect.objectContaining({ event: { type: "missing_api_key" } }),
        ],
      }),
    );
  });

  it("passes an emitted terminal error to completion callbacks as errored", async () => {
    const onComplete = vi.fn(async () => {});

    startRun(
      "run-error-terminal-callback",
      "thread-error-terminal-callback",
      async (send) => {
        send({
          type: "error",
          error: "Provider failed",
          errorCode: "provider_failed",
          recoverable: true,
        });
      },
      onComplete,
      { softTimeoutMs: 0 },
    );

    await vi.waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    expect(onComplete).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "errored",
        events: [
          expect.objectContaining({
            event: expect.objectContaining({
              type: "error",
              errorCode: "provider_failed",
            }),
          }),
        ],
      }),
    );
  });

  it("maps exhausted provider 429s to a terminal rate-limit error code", async () => {
    const events: AgentChatEvent[] = [];

    const run = startRun(
      "run-provider-rate-limit",
      "thread-provider-rate-limit",
      async () => {
        throw new EngineError("429 status code (no body)", {
          statusCode: 429,
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await vi.waitFor(() => {
      expect(events).toContainEqual({
        type: "error",
        error: "429 status code (no body)",
        errorCode: "provider_rate_limited",
        details: "429 status code (no body)",
      });
    });
  });

  it("retires explicitly aborted in-memory runs while preserving completion callbacks", async () => {
    const onComplete = vi.fn();
    const terminalEvents: AgentChatEvent[] = [];
    const run = startRun(
      "run-explicit-abort",
      "thread-explicit-abort",
      async (send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
        send({ type: "text", text: "late event after abort" });
      },
      onComplete,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => terminalEvents.push(event.event));

    expect(abortRun("run-explicit-abort")).toBe(true);
    await Promise.resolve();
    await Promise.resolve();

    expect(run.status).toBe("aborted");
    expect(run.events).toEqual([{ seq: 0, event: { type: "done" } }]);
    expect(run.subscribers.size).toBe(0);
    expect(terminalEvents).toContainEqual({ type: "done" });

    const replay = subscribeToRun("run-explicit-abort", 0);
    const reader = replay!.getReader();
    const chunks: string[] = [];
    const decoder = new TextDecoder();
    for (;;) {
      const result = await reader.read();
      if (result.done) break;
      chunks.push(decoder.decode(result.value));
    }
    expect(chunks.join("")).toContain(
      'data: {"type":"done","seq":0,"eventId":"run-explicit-abort:0"}',
    );

    await vi.waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    expect(markRunAborted).toHaveBeenCalledWith("run-explicit-abort", "user");
  });

  it("waits for a cross-isolate abort to become durable before resolving", async () => {
    let persistAbort: (() => void) | undefined;
    vi.mocked(markRunAborted).mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          persistAbort = () => resolve(true);
        }),
    );

    let resolved = false;
    const abortPromise = abortRunDurably(
      "run-cross-isolate",
      "user_stuck_retry",
    ).then((abortedInMemory) => {
      resolved = true;
      return abortedInMemory;
    });

    await vi.waitFor(() =>
      expect(markRunAborted).toHaveBeenCalledWith(
        "run-cross-isolate",
        "user_stuck_retry",
      ),
    );
    expect(resolved).toBe(false);

    persistAbort?.();
    await expect(abortPromise).resolves.toBe(false);
    expect(resolved).toBe(true);
  });

  it("waits for the initial run insert before acknowledging a durable abort", async () => {
    let releaseInsert!: () => void;
    const insertGate = new Promise<void>((resolve) => {
      releaseInsert = resolve;
    });
    vi.mocked(insertRun).mockReturnValueOnce(insertGate);

    let releaseRun!: () => void;
    const runGate = new Promise<void>((resolve) => {
      releaseRun = resolve;
    });
    const run = startRun(
      "run-abort-waits-for-insert",
      "thread-abort-waits-for-insert",
      async () => runGate,
      undefined,
      { softTimeoutMs: 0 },
    );

    const abortPromise = abortRunDurably(run.runId, "user");
    await Promise.resolve();
    expect(markRunAborted).not.toHaveBeenCalled();

    releaseInsert();
    await expect(abortPromise).resolves.toBe(true);
    expect(markRunAborted).toHaveBeenCalledWith(run.runId, "user");

    releaseRun();
    await run.finalized;
  });

  it("does not acknowledge an abort when the durable run row is missing", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    vi.mocked(markRunAborted).mockResolvedValueOnce(false);
    vi.mocked(getRunStatus).mockResolvedValueOnce(null);
    const run = startRun(
      "run-abort-missing-row",
      "thread-abort-missing-row",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    try {
      await expect(abortRunDurably(run.runId, "user")).rejects.toThrow(
        `Cannot confirm durable abort for missing run ${run.runId}`,
      );
    } finally {
      consoleError.mockRestore();
    }
    await run.finalized;
  });

  it("allows a pre-start stop when its durable run row does not exist yet", async () => {
    vi.mocked(markRunAborted).mockResolvedValueOnce(false);
    vi.mocked(getRunStatus).mockResolvedValueOnce(null);

    await expect(
      abortRunDurably("run-pre-start-stop", "user", {
        allowNotStarted: true,
      }),
    ).resolves.toBe(false);
  });

  it("writes the turn abort marker before reporting a terminal event flush failure", async () => {
    const terminalEventError = new AgentRunEventNotPersistedError(
      "run-stop-terminal-flush",
      0,
      true,
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const run = startRun(
      "run-stop-terminal-flush",
      "thread-stop-terminal-flush",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.flushEvents = vi.fn().mockRejectedValue(terminalEventError);
    vi.mocked(markRunAborted).mockResolvedValueOnce(false);
    vi.mocked(getRunStatus).mockResolvedValueOnce("completed");

    try {
      await expect(abortRunAndTurnDurably(run.runId, "user")).rejects.toBe(
        terminalEventError,
      );
    } finally {
      consoleError.mockRestore();
    }

    expect(markRunAborted).toHaveBeenCalledWith(run.runId, "user");
    expect(markTurnAborted).toHaveBeenCalledWith(
      run.threadId,
      run.turnId,
      "user",
    );
    await run.finalized;
  });

  it("retains the real event queue failure through a turn abort", async () => {
    const terminalEventError = new AgentRunEventNotPersistedError(
      "run-stop-real-queue",
      0,
      true,
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    vi.mocked(insertRunEvent).mockRejectedValueOnce(terminalEventError);
    let eventFailed!: () => void;
    const eventFailureObserved = new Promise<void>((resolve) => {
      eventFailed = resolve;
    });
    const run = startRun(
      "run-stop-real-queue",
      "thread-stop-real-queue",
      async (send, signal) => {
        try {
          await send({ type: "text", text: "not persisted" });
        } catch (error) {
          expect(error).toBe(terminalEventError);
        }
        eventFailed();
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    const finalized = expect(run.finalized).rejects.toBe(terminalEventError);

    try {
      await eventFailureObserved;
      await expect(abortRunAndTurnDurably(run.runId, "user")).rejects.toBe(
        terminalEventError,
      );
      expect(markTurnAborted).toHaveBeenCalledWith(
        run.threadId,
        run.turnId,
        "user",
      );
      await finalized;
    } finally {
      consoleError.mockRestore();
    }
  });

  it("reports a failed run marker as well as the terminal flush failure", async () => {
    const terminalEventError = new AgentRunEventNotPersistedError(
      "run-stop-run-marker-failure",
      0,
      true,
    );
    const markerError = new Error("run marker unavailable");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const run = startRun(
      "run-stop-run-marker-failure",
      "thread-stop-run-marker-failure",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.flushEvents = vi.fn().mockRejectedValue(terminalEventError);
    vi.mocked(markRunAborted).mockRejectedValueOnce(markerError);

    try {
      const error = await abortRunAndTurnDurably(run.runId, "user").catch(
        (error) => error,
      );
      expect(error).toBeInstanceOf(AggregateError);
      expect(error.errors).toEqual([terminalEventError, markerError]);
      expect(markTurnAborted).not.toHaveBeenCalled();
      await run.finalized;
    } finally {
      consoleError.mockRestore();
    }
  });

  it("reports a failed turn marker even when it throws the same error as the flush", async () => {
    const terminalEventError = new AgentRunEventNotPersistedError(
      "run-stop-marker-failure",
      0,
      true,
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const run = startRun(
      "run-stop-marker-failure",
      "thread-stop-marker-failure",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.flushEvents = vi.fn().mockRejectedValue(terminalEventError);
    vi.mocked(markTurnAborted).mockRejectedValueOnce(terminalEventError);

    try {
      const error = await abortRunAndTurnDurably(run.runId, "user").catch(
        (error) => error,
      );
      expect(error).toBeInstanceOf(AggregateError);
      expect(error.errors).toEqual([terminalEventError, terminalEventError]);
      expect(markTurnAborted).toHaveBeenCalledWith(
        run.threadId,
        run.turnId,
        "user",
      );
      await run.finalized;
    } finally {
      consoleError.mockRestore();
    }
  });

  it("reports independent flush failures from other runs in the same turn", async () => {
    const terminalEventError = new AgentRunEventNotPersistedError(
      "run-stop-first",
      0,
      true,
    );
    const otherError = new AgentRunEventNotPersistedError(
      "run-stop-second",
      1,
      true,
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const waitForAbort = async (_send: unknown, signal: AbortSignal) => {
      await new Promise<void>((resolve) => {
        signal.addEventListener("abort", () => resolve(), { once: true });
      });
    };
    const run = startRun(
      "run-stop-first",
      "thread-stop-multiple",
      waitForAbort,
      undefined,
      {
        softTimeoutMs: 0,
        turnId: "turn-stop-multiple",
      },
    );
    const otherRun = startRun(
      "run-stop-second",
      "thread-stop-multiple",
      waitForAbort,
      undefined,
      {
        softTimeoutMs: 0,
        turnId: "turn-stop-multiple",
      },
    );
    run.flushEvents = vi.fn().mockRejectedValue(terminalEventError);
    otherRun.flushEvents = vi.fn().mockRejectedValue(otherError);

    try {
      const error = await abortRunAndTurnDurably(run.runId, "user").catch(
        (error) => error,
      );
      expect(error).toBeInstanceOf(AggregateError);
      expect(error.errors).toEqual([terminalEventError, otherError]);
      expect(markTurnAborted).toHaveBeenCalledWith(
        run.threadId,
        run.turnId,
        "user",
      );
      await Promise.all([run.finalized, otherRun.finalized]);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("reports all concurrent turn flush failures without writing the marker after a retryable failure", async () => {
    const terminalError = new AgentRunEventNotPersistedError(
      "run-turn-terminal",
      0,
      true,
    );
    const retryableError = new Error("event store unavailable");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const waitForAbort = async (_send: unknown, signal: AbortSignal) => {
      await new Promise<void>((resolve) => {
        signal.addEventListener("abort", () => resolve(), { once: true });
      });
    };
    const run = startRun(
      "run-turn-terminal",
      "thread-turn-flushes",
      waitForAbort,
      undefined,
      {
        softTimeoutMs: 0,
        turnId: "turn-flushes",
      },
    );
    const otherRun = startRun(
      "run-turn-retryable",
      "thread-turn-flushes",
      waitForAbort,
      undefined,
      {
        softTimeoutMs: 0,
        turnId: "turn-flushes",
      },
    );
    run.flushEvents = vi.fn().mockRejectedValue(terminalError);
    otherRun.flushEvents = vi.fn().mockRejectedValue(retryableError);

    try {
      const error = await abortTurnByRefDurably(run.threadId, run.turnId).catch(
        (error) => error,
      );
      expect(error).toBeInstanceOf(AggregateError);
      expect(error.errors).toEqual([terminalError, retryableError]);
      expect(markTurnAborted).not.toHaveBeenCalled();
      await Promise.all([run.finalized, otherRun.finalized]);
    } finally {
      consoleError.mockRestore();
    }
  });

  it("does not widen a refused safe-boundary stop to a turn abort", async () => {
    const terminalEventError = new AgentRunEventNotPersistedError(
      "run-safe-boundary-terminal-flush",
      0,
      true,
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const run = startRun(
      "run-safe-boundary-terminal-flush",
      "thread-safe-boundary-terminal-flush",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.flushEvents = vi.fn().mockRejectedValueOnce(terminalEventError);
    vi.mocked(markRunAbortedAtSafeBoundary).mockResolvedValueOnce(false);

    try {
      await expect(
        abortRunAndTurnDurably(run.runId, "user", { safeBoundary: true }),
      ).rejects.toBe(terminalEventError);
    } finally {
      consoleError.mockRestore();
    }

    expect(markRunAbortedAtSafeBoundary).toHaveBeenCalledWith(
      run.runId,
      "user",
    );
    expect(markTurnAborted).not.toHaveBeenCalled();
    expect(run.abort.signal.aborted).toBe(false);
    run.abort.abort();
    await run.finalized;
  });

  it("writes the turn abort marker when a safe-boundary abort commits before a terminal flush failure", async () => {
    const terminalEventError = new AgentRunEventNotPersistedError(
      "run-safe-boundary-accepted-terminal-flush",
      0,
      true,
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const run = startRun(
      "run-safe-boundary-accepted-terminal-flush",
      "thread-safe-boundary-accepted-terminal-flush",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.flushEvents = vi.fn().mockRejectedValue(terminalEventError);
    vi.mocked(markRunAbortedAtSafeBoundary).mockResolvedValueOnce(true);

    try {
      await expect(
        abortRunAndTurnDurably(run.runId, "user", { safeBoundary: true }),
      ).rejects.toBe(terminalEventError);
    } finally {
      consoleError.mockRestore();
    }

    expect(markTurnAborted).toHaveBeenCalledWith(
      run.threadId,
      run.turnId,
      "user",
    );
    expect(run.abort.signal.aborted).toBe(true);
    await run.finalized;
  });

  it("writes the turn abort marker when the terminal event insert fails", async () => {
    const terminalEventError = new AgentRunEventNotPersistedError(
      "run-stop-terminal-insert",
      null,
      true,
      new Error("terminal event write unavailable"),
    );
    const run = startRun(
      "run-stop-terminal-insert",
      "thread-stop-terminal-insert",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    vi.mocked(markRunAborted).mockRejectedValueOnce(terminalEventError);

    await expect(abortRunAndTurnDurably(run.runId, "user")).rejects.toBe(
      terminalEventError,
    );

    expect(markTurnAborted).toHaveBeenCalledWith(
      run.threadId,
      run.turnId,
      "user",
    );
    await run.finalized;
  });

  it("does not abort the in-memory run when safe-boundary admission is denied", async () => {
    const waitForAbort = (signal: AbortSignal) =>
      new Promise<void>((resolve) => {
        signal.addEventListener("abort", () => resolve(), { once: true });
      });
    const run = startRun(
      "run-safe-boundary-abort",
      "thread-safe-boundary-abort",
      async (_send, signal) => waitForAbort(signal),
      undefined,
      { softTimeoutMs: 0 },
    );
    vi.mocked(markRunAbortedAtSafeBoundary).mockResolvedValueOnce(false);

    await expect(
      abortRunAtSafeBoundaryDurably(run.runId, "user"),
    ).resolves.toBe(false);
    expect(run.status).toBe("running");
    expect(run.abort.signal.aborted).toBe(false);

    vi.mocked(markRunAbortedAtSafeBoundary).mockResolvedValueOnce(true);
    await expect(
      abortRunAtSafeBoundaryDurably(run.runId, "user"),
    ).resolves.toBe(true);
    expect(run.status).toBe("aborted");
    expect(run.abort.signal.aborted).toBe(true);
    await run.finalized;
  });

  it("writes the abort reason with the final aborted status", async () => {
    const run = startRun(
      "run-abort-final-status-reason",
      "thread-abort-final-status-reason",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    abortRun(run.runId, "user");
    await run.finalized;

    expect(markRunAborted).toHaveBeenCalledWith(run.runId, "user");
    expect(
      updateRunStatusIfRunning.mock.calls.some(
        ([id, status]) => id === run.runId && status === "aborted",
      ),
    ).toBe(false);
  });

  it("signals in memory when safe-boundary abort committed before event persistence failed", async () => {
    const run = startRun(
      "run-safe-boundary-event-failure",
      "thread-safe-boundary-event-failure",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    vi.mocked(markRunAbortedAtSafeBoundary).mockRejectedValueOnce(
      new Error("terminal event write unavailable"),
    );
    vi.mocked(getRunAbortState).mockResolvedValueOnce({
      aborted: true,
      reason: "user",
    });

    await expect(
      abortRunAtSafeBoundaryDurably(run.runId, "user"),
    ).rejects.toThrow("terminal event write unavailable");
    expect(run.abort.signal.aborted).toBe(true);
    await run.finalized;
  });

  it("retries a rejected event persistence chain before durable safe-boundary abort", async () => {
    let seqZeroAttempts = 0;
    let releaseSecondFailure!: () => void;
    const secondFailureGate = new Promise<void>((resolve) => {
      releaseSecondFailure = resolve;
    });
    const operationOrder: string[] = [];
    const persistenceError = new Error("transient event persistence failure");
    vi.mocked(insertRunEvent).mockImplementation(async (_runId, seq) => {
      if (seq !== 0) return;
      seqZeroAttempts += 1;
      if (seqZeroAttempts === 1) throw persistenceError;
      if (seqZeroAttempts === 2) {
        await secondFailureGate;
        throw persistenceError;
      }
      operationOrder.push("event-persisted");
    });
    vi.mocked(markRunAbortedAtSafeBoundary).mockImplementationOnce(async () => {
      operationOrder.push("abort-marker");
      return true;
    });

    const run = startRun(
      "run-safe-boundary-event-retry",
      "thread-safe-boundary-event-retry",
      async (send, signal) => {
        send({ type: "text", text: "pending event" });
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.waitFor(() => expect(seqZeroAttempts).toBe(2));
    const abort = abortRunAtSafeBoundaryDurably(run.runId, "user");
    releaseSecondFailure();
    await expect(abort).resolves.toBe(true);
    await run.finalized;

    expect(seqZeroAttempts).toBe(3);
    expect(operationOrder).toEqual(["event-persisted", "abort-marker"]);
    expect(markRunAbortedAtSafeBoundary).toHaveBeenCalledWith(
      run.runId,
      "user",
    );
  });

  it("aborts the in-process run before a turn-reference abort resolves", async () => {
    let observedAbortReason: unknown;
    let signalRunStarted!: () => void;
    const runStarted = new Promise<void>((resolve) => {
      signalRunStarted = resolve;
    });
    const run = startRun(
      "run-turn-ref-abort",
      "thread-turn-ref-abort",
      async (_send, signal) => {
        signalRunStarted();
        await new Promise<void>((resolve) => {
          signal.addEventListener(
            "abort",
            () => {
              observedAbortReason = signal.reason;
              resolve();
            },
            { once: true },
          );
        });
      },
      undefined,
      { softTimeoutMs: 0, turnId: "turn-ref-abort" },
    );

    await runStarted;
    await abortTurnByRefDurably(
      "thread-turn-ref-abort",
      "turn-ref-abort",
      "dismissed",
    );

    expect(observedAbortReason).toBe("dismissed");
    expect(run.status).toBe("aborted");
    expect(markTurnAborted).toHaveBeenCalledWith(
      "thread-turn-ref-abort",
      "turn-ref-abort",
      "dismissed",
    );
  });

  it("does not abort a replacement in-memory run when a stale turn abort is rejected", async () => {
    const threadId = "thread-stale-turn-abort";
    const turnId = "turn-stale-turn-abort";
    const staleRun = startRun(
      "run-stale-turn-abort",
      threadId,
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", resolve, { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0, turnId },
    );
    const replacementRun = startRun(
      "run-replacement-turn-abort",
      threadId,
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", resolve, { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0, turnId },
    );
    const staleFence = {
      threadId,
      turnId,
      runId: staleRun.runId,
      generation: "1",
    };
    vi.mocked(markTurnAborted).mockRejectedValueOnce(
      new Error("stale execution fence"),
    );

    await expect(
      withExecutionFence(staleFence, () =>
        abortTurnByRefDurably(threadId, turnId, "user"),
      ),
    ).rejects.toThrow("stale execution fence");

    expect(staleRun.abort.signal.aborted).toBe(true);
    expect(replacementRun.abort.signal.aborted).toBe(false);
    await staleRun.finalized;
    replacementRun.abort.abort("test cleanup");
    await replacementRun.finalized;
  });

  it("propagates durable turn-marker failures so callers can retry", async () => {
    vi.mocked(getRunTurnRef).mockResolvedValue({
      threadId: "thread-marker-retry",
      turnId: "turn-marker-retry",
    });
    vi.mocked(markTurnAborted).mockRejectedValueOnce(
      new Error("turn marker store unavailable"),
    );

    await expect(abortTurnDurably("run-marker-retry")).rejects.toThrow(
      "turn marker store unavailable",
    );
    expect(markTurnAborted).toHaveBeenCalledWith(
      "thread-marker-retry",
      "turn-marker-retry",
      "user",
    );
  });

  it("replays every chunk of a completed logical turn as one stream", async () => {
    vi.mocked(getCurrentTurnRunEventsForThread).mockResolvedValueOnce([
      {
        runId: "run-turn-1",
        seq: 0,
        event: { type: "text", text: "first chunk" },
      },
      {
        runId: "run-turn-1",
        seq: 1,
        event: { type: "auto_continue", reason: "run_timeout" },
      },
      {
        runId: "run-turn-2",
        seq: 0,
        event: { type: "text", text: "second chunk" },
      },
      { runId: "run-turn-2", seq: 1, event: { type: "done" } },
    ]);

    const stream = await replayCompletedTurn("thread-turn", "turn-1");
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    const output = chunks.join("");
    expect(output).toContain(
      'data: {"type":"text","text":"first chunk","seq":0,"eventId":"run-turn-1:0"}',
    );
    expect(output).toContain(
      'data: {"type":"text","text":"second chunk","seq":1,"eventId":"run-turn-2:0"}',
    );
    expect(output).toContain(
      'data: {"type":"done","seq":2,"eventId":"run-turn-2:1"}',
    );
    expect(output).not.toContain("auto_continue");
    expect(getCurrentTurnRunEventsForThread).toHaveBeenCalledWith(
      "thread-turn",
      "turn-1",
    );
  });

  it("persists and replays follow-up suggestions with the canonical run id", async () => {
    const runId = "run-follow-up-replay";
    const suggestions: Extract<AgentChatEvent, { type: "suggestions" }> = {
      type: "suggestions",
      suggestions: [
        {
          id: `${runId}:follow-up:1`,
          label: "Refine the layout",
          prompt: "Refine the spacing of the design we just created.",
          runId,
          updatedAt: new Date().toISOString(),
        },
      ],
    };
    const run = startRun(
      runId,
      "thread-follow-up-replay",
      async (send) => {
        send({ type: "suggestions", suggestions: [] });
        send({ type: "text", text: "Created your design." });
        send(suggestions);
        send({ type: "done" });
      },
      undefined,
      { softTimeoutMs: 0, turnId: "turn-follow-up-replay" },
    );
    await run.finalized;

    const persisted = vi
      .mocked(insertRunEvent)
      .mock.calls.filter(([id]) => id === runId)
      .map(([id, seq, json]) => ({
        runId: id,
        seq,
        event: JSON.parse(json) as AgentChatEvent,
      }));
    expect(persisted.map(({ event }) => event)).toEqual([
      { type: "suggestions", suggestions: [] },
      { type: "text", text: "Created your design." },
      suggestions,
      { type: "done", durationMs: 0 },
    ]);
    vi.mocked(getCurrentTurnRunEventsForThread).mockResolvedValueOnce(
      persisted,
    );
    const stream = await replayCompletedTurn(
      "thread-follow-up-replay",
      "turn-follow-up-replay",
    );
    const output = await new Response(stream).text();
    const replayed = output
      .trim()
      .split("\n\n")
      .map((entry) => JSON.parse(entry.slice("data: ".length)));
    expect(replayed).toEqual(
      persisted.map(({ event, runId: id, seq }, replaySeq) => ({
        ...event,
        seq: replaySeq,
        eventId: `${id}:${seq}`,
      })),
    );
    expect(replayed[2].suggestions[0].runId).toBe(runId);
  });

  it("reports the lost fence as the status error when the abort cannot be confirmed", async () => {
    const runId = "run-status-abort-unconfirmed";
    const fence = {
      runId,
      threadId: "thread-status-abort-unconfirmed",
      turnId: "turn-status-abort-unconfirmed",
      generation: "1",
    };
    const lostFence = new StaleExecutionFenceError(fence);
    const unreadable = new Error("abort confirmation unavailable");
    vi.mocked(markRunAborted).mockImplementation(async () => {
      if (currentExecutionFence()) throw lostFence;
      return true;
    });
    vi.mocked(isExecutionLeaseRevokedByAbort).mockRejectedValueOnce(unreadable);
    const provider = vi.fn(
      (_error: unknown, _context: CaptureErrorContext) =>
        "evt_status_abort_unconfirmed",
    );
    const unregister = registerErrorCaptureProvider(
      "run-status-abort-unconfirmed",
      provider,
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      const run = startRun(
        runId,
        fence.threadId,
        async () => {
          abortRun(runId, "user");
        },
        undefined,
        { softTimeoutMs: 0, executionLease: true, turnId: fence.turnId },
      );
      await run.finalized.catch(() => {});
      const reported = (phase: string) =>
        provider.mock.calls.filter(
          ([, context]) => context.tags?.phase === phase,
        );
      expect(
        reported("execution-lease-abort-confirmation").map(([error]) => error),
      ).toEqual([unreadable]);
      const [[statusError, statusContext]] = reported(
        "terminal-status-persistence",
      );
      expect(statusError).toBe(lostFence);
      expect(statusContext.tags?.terminalErrorKind).toBe(
        "stale_execution_fence",
      );
    } finally {
      consoleError.mockRestore();
      unregister();
    }
  });

  it("surfaces durable cleanup failure after stopping the in-memory run", async () => {
    const persistenceError = new Error("abort persistence unavailable");
    vi.mocked(markRunAborted).mockRejectedValueOnce(persistenceError);
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    let abortReason: unknown;
    let signalRunStarted!: () => void;
    const runStarted = new Promise<void>((resolve) => {
      signalRunStarted = resolve;
    });
    const run = startRun(
      "run-durable-abort-failure",
      "thread-durable-abort-failure",
      async (_send, signal) => {
        signalRunStarted();
        await new Promise<void>((resolve) => {
          signal.addEventListener(
            "abort",
            () => {
              abortReason = signal.reason;
              resolve();
            },
            { once: true },
          );
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await runStarted;
    try {
      await expect(
        abortRunDurably("run-durable-abort-failure", "user_stuck_retry"),
      ).rejects.toBe(persistenceError);
    } finally {
      consoleError.mockRestore();
    }

    expect(abortReason).toBe("user_stuck_retry");
    expect(run.status).toBe("aborted");
    expect(markRunAborted).toHaveBeenCalledWith(
      "run-durable-abort-failure",
      "user_stuck_retry",
    );
    await run.finalized;
    expect(markRunAborted).toHaveBeenCalledTimes(2);
  });

  it("retries durable abort persistence after the event flush fails", async () => {
    const persistenceError = new Error("event flush unavailable");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const run = startRun(
      "run-abort-event-flush-failure",
      "thread-abort-event-flush-failure",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.flushEvents = vi.fn().mockRejectedValue(persistenceError);

    try {
      await expect(
        abortRunDurably("run-abort-event-flush-failure", "user"),
      ).rejects.toBe(persistenceError);
    } finally {
      consoleError.mockRestore();
    }

    await run.finalized;

    expect(markRunAborted).toHaveBeenCalledWith(
      "run-abort-event-flush-failure",
      "user",
    );
    expect(markRunAborted).toHaveBeenCalledOnce();
    expect(run.status).toBe("aborted");
  });

  it("repairs an abort marker after a terminal run rejects queued events", async () => {
    const terminalEventError = new AgentRunEventNotPersistedError(
      "run-terminal-event-flush-failure",
      0,
      true,
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const run = startRun(
      "run-terminal-event-flush-failure",
      "thread-terminal-event-flush-failure",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.flushEvents = vi.fn().mockRejectedValue(terminalEventError);

    try {
      await expect(abortRunDurably(run.runId, "user")).rejects.toBe(
        terminalEventError,
      );
    } finally {
      consoleError.mockRestore();
    }

    expect(markRunAborted).toHaveBeenCalledWith(run.runId, "user");
    expect(run.status).toBe("aborted");
    await run.finalized;
  });

  it("attempts a best-effort abort status write after a failed event flush", async () => {
    const persistenceError = new Error("event flush unavailable");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const run = startRun(
      "run-abort-event-flush-best-effort",
      "thread-abort-event-flush-best-effort",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.flushEvents = vi.fn().mockRejectedValue(persistenceError);

    try {
      expect(abortRun("run-abort-event-flush-best-effort", "user")).toBe(true);
      await vi.waitFor(() =>
        expect(markRunAborted).toHaveBeenCalledWith(
          "run-abort-event-flush-best-effort",
          "user",
        ),
      );
      expect(consoleError).toHaveBeenCalledWith(
        "[run-manager] failed to flush run events before abort:",
        "event flush unavailable",
      );
    } finally {
      consoleError.mockRestore();
    }

    expect(run.status).toBe("aborted");
    await run.finalized;
  });

  it("fails on missing runs and unreadable turn references", async () => {
    const readError = new Error("run store unavailable");
    vi.mocked(getRunTurnRef).mockResolvedValueOnce(null);
    await expect(abortTurnDurably("missing-run")).rejects.toThrow(
      "Cannot durably abort turn for missing run missing-run",
    );
    expect(markTurnAborted).not.toHaveBeenCalled();

    vi.mocked(getRunTurnRef).mockRejectedValueOnce(readError);
    await expect(abortTurnDurably("unreadable-run")).rejects.toBe(readError);
    expect(markTurnAborted).not.toHaveBeenCalled();
  });

  it("surfaces durable turn-marker persistence failures", async () => {
    const persistenceError = new Error("turn abort persistence unavailable");
    vi.mocked(getRunTurnRef).mockResolvedValueOnce({
      threadId: "thread-turn-abort-persistence-failure",
      turnId: "turn-turn-abort-persistence-failure",
    });
    vi.mocked(markTurnAborted).mockRejectedValueOnce(persistenceError);

    await expect(
      abortTurnDurably("run-turn-abort-persistence-failure"),
    ).rejects.toBe(persistenceError);
  });

  it("persists the partial turn on a no-progress recovery abort", async () => {
    const onComplete = vi.fn();
    let signalRunStarted!: () => void;
    const runStarted = new Promise<void>((resolve) => {
      signalRunStarted = resolve;
    });
    const run = startRun(
      "run-no-progress-abort",
      "thread-no-progress-abort",
      async (send, signal) => {
        await send({ type: "text", text: "half an answer" });
        signalRunStarted();
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      onComplete,
      { softTimeoutMs: 0 },
    );

    await runStarted;
    expect(abortRun("run-no-progress-abort", "no_progress")).toBe(true);
    await vi.advanceTimersByTimeAsync(0);

    expect(run.status).toBe("aborted");
    expect(onComplete).toHaveBeenCalledTimes(1);
    const savedRun = vi.mocked(onComplete).mock.calls[0][0] as ActiveRun;
    expect(savedRun.events).toContainEqual({
      seq: 0,
      event: { type: "text", text: "half an answer" },
    });
    expect(markRunAborted).toHaveBeenCalledWith(
      "run-no-progress-abort",
      "no_progress",
    );
  });

  it("emits a reason-shaped terminal event to subscribers instead of a bare done", async () => {
    const seen: AgentChatEvent[] = [];
    const run = startRun(
      "run-abort-terminal-shape",
      "thread-abort-terminal-shape",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((runEvent) => {
      seen.push(runEvent.event);
    });

    abortRun("run-abort-terminal-shape", "no_progress");
    await vi.advanceTimersByTimeAsync(0);

    expect(seen).toEqual([{ type: "auto_continue", reason: "no_progress" }]);
  });

  it("emits a plain done for a user stop", async () => {
    const seen: AgentChatEvent[] = [];
    const run = startRun(
      "run-abort-user-stop",
      "thread-abort-user-stop",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((runEvent) => {
      seen.push(runEvent.event);
    });

    abortRun("run-abort-user-stop", "user");
    await vi.advanceTimersByTimeAsync(0);

    expect(seen).toEqual([{ type: "done" }]);
  });

  it.each([false, true])(
    "checks a cross-isolate SQL abort before provider dispatch (lease=%s)",
    async (executionLease) => {
      const order: string[] = [];
      vi.mocked(insertRun).mockImplementationOnce(async () => {
        order.push("insert");
      });
      vi.mocked(getRunAbortState).mockImplementationOnce(async () => {
        order.push("abort-state");
        return { aborted: true, reason: "user" };
      });
      const runFn = vi.fn(async () => undefined);

      const run = startRun(
        executionLease
          ? "run-startup-sql-abort-with-lease"
          : "run-startup-sql-abort-without-lease",
        executionLease
          ? "thread-startup-sql-abort-with-lease"
          : "thread-startup-sql-abort-without-lease",
        runFn,
        undefined,
        { softTimeoutMs: 0, executionLease },
      );

      await run.finalized;

      expect(order).toEqual(["insert", "abort-state"]);
      expect(runFn).not.toHaveBeenCalled();
      expect(run.abortReason).toBe("user");
    },
  );

  it.each([false, true])(
    "fails closed when the pre-dispatch SQL abort check fails (lease=%s)",
    async (executionLease) => {
      vi.mocked(getRunAbortState).mockRejectedValueOnce(
        new Error("abort state unavailable"),
      );
      const runFn = vi.fn(async () => undefined);

      const run = startRun(
        executionLease
          ? "run-startup-sql-abort-failure-with-lease"
          : "run-startup-sql-abort-failure-without-lease",
        executionLease
          ? "thread-startup-sql-abort-failure-with-lease"
          : "thread-startup-sql-abort-failure-without-lease",
        runFn,
        undefined,
        { softTimeoutMs: 0, executionLease },
      );

      await run.finalized;

      expect(runFn).not.toHaveBeenCalled();
      expect(run.status).toBe("errored");
    },
  );

  it("observes cross-isolate SQL aborts even when the run is idle", async () => {
    vi.mocked(getRunAbortState)
      .mockResolvedValueOnce({ aborted: false })
      .mockResolvedValue({ aborted: true, reason: "no_progress" });
    let abortReason: unknown;

    const run = startRun(
      "run-sql-abort",
      "thread-sql-abort",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener(
            "abort",
            () => {
              abortReason = signal.reason;
              resolve();
            },
            { once: true },
          );
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.advanceTimersByTimeAsync(1501);

    expect(abortReason).toBe("no_progress");
    expect(run.abortReason).toBe("no_progress");
  });

  it("does not bump durable progress for keepalives or anonymous zero-byte action preparation", async () => {
    vi.setSystemTime(10_000);

    const run = startRun(
      "run-empty-prep-progress",
      "thread-empty-prep-progress",
      async (send, signal) => {
        send({ type: "stream_keepalive" });
        send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
        });
        send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          progressBytes: 0,
        });
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    // oracle-change: progress also rides in event batches now, so these tests compare the ordered list of durable progress writes from both paths instead of counting bumpRunProgress calls.
    expect(durableProgressWrites()).toEqual([]);

    expect(abortRun("run-empty-prep-progress")).toBe(true);
    await vi.waitFor(() => expect(run.status).toBe("aborted"));
  });

  it("bumps durable progress for the first identified zero-byte action preparation", async () => {
    vi.setSystemTime(10_000);

    const run = startRun(
      "run-identified-empty-prep-progress",
      "thread-identified-empty-prep-progress",
      async (send, signal) => {
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          id: "call-a",
          progressBytes: 0,
        });
        vi.setSystemTime(12_000);
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          id: "call-a",
          progressBytes: 0,
        });
        vi.setSystemTime(14_000);
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          id: "call-b",
          progressBytes: 0,
        });
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.waitFor(() =>
      expect(durableProgressWrites()).toEqual([
        "run-identified-empty-prep-progress",
      ]),
    );

    expect(abortRun("run-identified-empty-prep-progress")).toBe(true);
    await vi.waitFor(() => expect(run.status).toBe("aborted"));
  });

  describe("server and browser progress predicates", () => {
    // Keyed by every event type so a new type must be classified here.
    const samples: Record<AgentChatEvent["type"], AgentChatEvent> = {
      text: { type: "text", text: "hi" },
      thinking: { type: "thinking", text: "hmm" },
      suggestions: { type: "suggestions", suggestions: [] },
      rich_event: {
        type: "rich_event",
        event: { kind: "k", id: "e" } as never,
      },
      activity: { type: "activity", label: "Searching" },
      tool_input_start: { type: "tool_input_start", tool: "t" },
      tool_input_delta: { type: "tool_input_delta", tool: "t", text: "{" },
      stream_keepalive: { type: "stream_keepalive" },
      model_stream: { type: "model_stream", status: "end" },
      tool_start: { type: "tool_start", tool: "t", input: {} },
      tool_done: { type: "tool_done", tool: "t", result: "ok" },
      approval_required: {
        type: "approval_required",
        tool: "t",
        input: {},
        approvalKey: "k",
      },
      connection_required: {
        type: "connection_required",
        requestId: "r",
        provider: "p",
        reason: "connect",
      },
      agent_call: { type: "agent_call", agent: "a", status: "start" },
      agent_call_progress: {
        type: "agent_call_progress",
        agent: "a",
        state: "working",
        elapsedSeconds: 1,
      },
      agent_call_text: { type: "agent_call_text", agent: "a", text: "t" },
      agent_call_activity: {
        type: "agent_call_activity",
        agent: "a",
        snapshot: {} as never,
      },
      agent_task: {
        type: "agent_task",
        taskId: "t",
        threadId: "th",
        description: "d",
        status: "running",
      },
      agent_task_update: {
        type: "agent_task_update",
        taskId: "t",
        preview: "p",
      },
      agent_task_complete: {
        type: "agent_task_complete",
        taskId: "t",
        summary: "s",
      },
      done: { type: "done" },
      error: { type: "error", error: "e" },
      missing_api_key: { type: "missing_api_key" },
      loop_limit: { type: "loop_limit" },
      tripwire: { type: "tripwire", reason: "r" },
      auto_continue: { type: "auto_continue", reason: "run_timeout" },
      clear: { type: "clear" },
    };
    const cases: Array<[string, AgentChatEvent]> = [
      ...Object.entries(samples),
      [
        "anonymous zero-byte preparation activity",
        {
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          progressBytes: 0,
        },
      ],
    ];

    // Terminal events end the run, so the server writes no progress for them
    // and the browser's cursor no longer matters.
    const terminal = new Set([
      "done",
      "error",
      "missing_api_key",
      "loop_limit",
      "auto_continue",
    ]);
    const live = cases.filter(([, event]) => !terminal.has(event.type));

    it("classifies every event type", () => {
      expect(cases.length - live.length).toBe(terminal.size);
    });

    it.each(live)("agree on %s", async (name, event) => {
      vi.setSystemTime(10_000);
      const runId = `run-predicate-${name}`;
      startRun(
        runId,
        `thread-${runId}`,
        async (send, signal) => {
          send(event);
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve(), { once: true });
          });
        },
        undefined,
        { softTimeoutMs: 0 },
      );
      await vi.advanceTimersByTimeAsync(5_000);
      const serverPersistsProgress = durableProgressWrites().length > 0;
      expect(isDurableProgressEvent(event as never)).toBe(
        serverPersistsProgress,
      );
      abortRun(runId);
    });
  });

  it("does not bump durable progress for clear events or lower-byte restarts", async () => {
    vi.setSystemTime(10_000);

    const run = startRun(
      "run-clear-not-progress",
      "thread-clear-not-progress",
      async (send, signal) => {
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          id: "call-a",
          progressBytes: 64,
        });
        vi.setSystemTime(12_000);
        await send({ type: "clear" });
        vi.setSystemTime(14_000);
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          id: "call-b",
          progressBytes: 0,
        });
        vi.setSystemTime(16_000);
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          id: "call-b",
          progressBytes: 32,
        });
        vi.setSystemTime(18_000);
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          id: "call-c",
          progressBytes: 64,
        });
        vi.setSystemTime(20_000);
        send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          id: "call-c",
          progressBytes: 96,
        });
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.waitFor(() =>
      expect(durableProgressWrites()).toEqual([
        "run-clear-not-progress",
        "run-clear-not-progress",
      ]),
    );

    expect(abortRun("run-clear-not-progress")).toBe(true);
    await vi.waitFor(() => expect(run.status).toBe("aborted"));
  });

  it("applies clear restart high-water to no-id preparation progress", async () => {
    vi.setSystemTime(10_000);

    const run = startRun(
      "run-clear-no-id-progress",
      "thread-clear-no-id-progress",
      async (send, signal) => {
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          progressBytes: 64,
        });
        vi.setSystemTime(12_000);
        await send({ type: "clear" });
        vi.setSystemTime(14_000);
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          progressBytes: 32,
        });
        vi.setSystemTime(16_000);
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          progressBytes: 96,
        });
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.waitFor(() =>
      expect(durableProgressWrites()).toEqual([
        "run-clear-no-id-progress",
        "run-clear-no-id-progress",
      ]),
    );

    expect(abortRun("run-clear-no-id-progress")).toBe(true);
    await vi.waitFor(() => expect(run.status).toBe("aborted"));
  });

  it("bumps durable progress only when action-preparation bytes increase", async () => {
    vi.setSystemTime(10_000);

    const run = startRun(
      "run-streaming-prep-progress",
      "thread-streaming-prep-progress",
      async (send, signal) => {
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          id: "call-a",
          progressBytes: 0,
        });
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          id: "call-a",
          progressBytes: 64,
        });
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          id: "call-a",
          progressBytes: 64,
        });
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          id: "call-a",
          progressBytes: 96,
        });
        await vi.advanceTimersByTimeAsync(1_000);
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.waitFor(() =>
      expect(durableProgressWrites()).toEqual([
        "run-streaming-prep-progress",
        "run-streaming-prep-progress",
      ]),
    );

    expect(abortRun("run-streaming-prep-progress")).toBe(true);
    await vi.waitFor(() => expect(run.status).toBe("aborted"));
  });

  it("keys durable action-preparation progress by activity id", async () => {
    vi.setSystemTime(10_000);

    const run = startRun(
      "run-parallel-prep-progress",
      "thread-parallel-prep-progress",
      async (send, signal) => {
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          id: "call-a",
          progressBytes: 128,
        });
        vi.setSystemTime(12_000);
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          id: "call-b",
          progressBytes: 64,
        });
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.waitFor(() =>
      expect(durableProgressWrites()).toEqual([
        "run-parallel-prep-progress",
        "run-parallel-prep-progress",
      ]),
    );

    expect(abortRun("run-parallel-prep-progress")).toBe(true);
    await vi.waitFor(() => expect(run.status).toBe("aborted"));
  });

  it("treats no-id positive preparation bytes as durable progress", async () => {
    vi.setSystemTime(10_000);

    const run = startRun(
      "run-no-id-prep-progress",
      "thread-no-id-prep-progress",
      async (send, signal) => {
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          progressBytes: 128,
        });
        vi.setSystemTime(12_000);
        await send({
          type: "activity",
          label: "Preparing edit-design action",
          tool: "edit-design",
          progressBytes: 64,
        });
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.waitFor(() =>
      expect(durableProgressWrites()).toEqual([
        "run-no-id-prep-progress",
        "run-no-id-prep-progress",
      ]),
    );

    expect(abortRun("run-no-id-prep-progress")).toBe(true);
    await vi.waitFor(() => expect(run.status).toBe("aborted"));
  });

  it("carries a streamed progress bump in its event batch instead of a separate write", async () => {
    vi.setSystemTime(10_000);

    const run = startRun(
      "run-carried-progress",
      "thread-carried-progress",
      async (send, signal) => {
        await send({ type: "text", text: "first" });
        vi.setSystemTime(10_500);
        await send({ type: "text", text: "within the interval" });
        vi.setSystemTime(11_500);
        await send({ type: "text", text: "after the interval" });
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.waitFor(() =>
      expect(durableProgressWrites()).toEqual([
        "run-carried-progress",
        "run-carried-progress",
      ]),
    );
    expect(bumpRunProgress).not.toHaveBeenCalled();

    expect(abortRun("run-carried-progress")).toBe(true);
    await vi.waitFor(() => expect(run.status).toBe("aborted"));
  });

  it("retries a progress write that races the initial run-row insert", async () => {
    let resolveInsert!: () => void;
    const insertPromise = new Promise<void>((resolve) => {
      resolveInsert = resolve;
    });
    vi.mocked(insertRun).mockReturnValueOnce(insertPromise);
    vi.mocked(bumpRunProgress)
      .mockImplementationOnce(async () => false)
      .mockImplementationOnce(async () => true);

    const run = startRun(
      "run-progress-insert-race",
      "thread-progress-insert-race",
      async (send, signal) => {
        send({ type: "tool_input_delta", text: "{" });
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0, persistEvent: async (write) => write() },
    );

    await Promise.resolve();
    expect(bumpRunProgress).not.toHaveBeenCalled();

    resolveInsert();
    await vi.waitFor(() => expect(bumpRunProgress).toHaveBeenCalledTimes(2));
    expect(bumpRunProgress).toHaveBeenNthCalledWith(
      2,
      "run-progress-insert-race",
    );

    expect(abortRun("run-progress-insert-race")).toBe(true);
    await vi.waitFor(() => expect(run.status).toBe("aborted"));
  });

  it("reports progress when the durable run row is actually missing", async () => {
    const provider = vi.fn(() => "evt_run_progress_missing_row");
    const unregister = registerErrorCaptureProvider(
      "run-manager-progress-missing-row-test",
      provider,
    );
    vi.mocked(bumpRunProgress).mockResolvedValue(false);
    vi.mocked(getRunStatus).mockResolvedValue(null);

    try {
      const run = startRun(
        "run-progress-missing-row",
        "thread-progress-missing-row",
        async (send, signal) => {
          send({ type: "tool_input_delta", text: "{" });
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve(), { once: true });
          });
        },
        undefined,
        { softTimeoutMs: 0, persistEvent: async (write) => write() },
      );

      await vi.waitFor(() =>
        expect(provider).toHaveBeenCalledWith(
          expect.objectContaining({
            message: "Durable progress update affected no running run row",
          }),
          expect.objectContaining({
            tags: expect.objectContaining({
              source: "agent-run-manager",
              phase: "progress",
              kind: "no-row",
            }),
          }),
        ),
      );
      expect(abortRun("run-progress-missing-row")).toBe(true);
      await vi.waitFor(() => expect(run.status).toBe("aborted"));
    } finally {
      unregister();
    }
  });

  it("does not report progress writes after another worker terminalizes the run", async () => {
    const provider = vi.fn(() => "evt_run_progress_terminal_race");
    const unregister = registerErrorCaptureProvider(
      "run-manager-progress-terminal-race-test",
      provider,
    );
    vi.mocked(bumpRunProgress).mockResolvedValue(false);
    vi.mocked(getRunStatus).mockResolvedValue("completed");

    try {
      const run = startRun(
        "run-progress-terminal-race",
        "thread-progress-terminal-race",
        async (send, signal) => {
          send({ type: "tool_input_delta", text: "{" });
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve(), { once: true });
          });
        },
        undefined,
        { softTimeoutMs: 0, persistEvent: async (write) => write() },
      );

      await vi.waitFor(() => expect(run.status).toBe("aborted"));
      expect(provider).not.toHaveBeenCalled();
    } finally {
      unregister();
    }
  });

  it("surfaces and retries a failed durable progress write", async () => {
    const provider = vi.fn(() => "evt_run_progress");
    const unregister = registerErrorCaptureProvider(
      "run-manager-progress-persistence-test",
      provider,
    );
    const error = new Error("progress write failed");
    vi.mocked(bumpRunProgress)
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce(true);

    try {
      const run = startRun(
        "run-progress-write-failure",
        "thread-progress-write-failure",
        async (send, signal) => {
          send({ type: "tool_input_delta", text: "{" });
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve(), { once: true });
          });
        },
        undefined,
        { softTimeoutMs: 0, persistEvent: async (write) => write() },
      );

      await vi.waitFor(() =>
        expect(provider).toHaveBeenCalledWith(
          error,
          expect.objectContaining({
            route: "/_agent-native/agent-chat",
            tags: expect.objectContaining({
              source: "agent-run-manager",
              phase: "progress",
            }),
            extra: expect.objectContaining({
              runId: "run-progress-write-failure",
              threadId: "thread-progress-write-failure",
            }),
          }),
        ),
      );
      expect(bumpRunProgress).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(1_000);
      await vi.waitFor(() => expect(bumpRunProgress).toHaveBeenCalledTimes(2));

      expect(abortRun("run-progress-write-failure")).toBe(true);
      await vi.waitFor(() => expect(run.status).toBe("aborted"));
    } finally {
      unregister();
    }
  });

  it("re-arms progress coalescing after intermittent write failures on long streams", async () => {
    vi.setSystemTime(10_000);
    let attempts = 0;
    const successfulWrites: number[] = [];
    vi.mocked(bumpRunProgress).mockImplementation(async () => {
      attempts += 1;
      if (attempts % 3 !== 0) {
        throw new Error(`intermittent progress failure ${attempts}`);
      }
      successfulWrites.push(Date.now());
      return true;
    });

    let emitProgress: ((event: AgentChatEvent) => void) | undefined;
    const run = startRun(
      "run-progress-rearms-after-failure",
      "thread-progress-rearms-after-failure",
      async (send, signal) => {
        emitProgress = send;
        for (let index = 0; index < 2_000; index += 1) {
          send({ type: "tool_input_delta", text: "x" });
        }
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0, persistEvent: async (write) => write() },
    );

    await vi.advanceTimersByTimeAsync(0);
    expect(emitProgress).toBeTypeOf("function");

    await vi.advanceTimersByTimeAsync(3_000);
    expect(attempts).toBe(3);
    expect(successfulWrites).toEqual([12_000]);

    emitProgress!({ type: "tool_input_delta", text: "after-recovery" });
    await vi.advanceTimersByTimeAsync(3_000);
    expect(attempts).toBe(6);
    expect(successfulWrites).toEqual([12_000, 15_000]);

    expect(abortRun("run-progress-rearms-after-failure")).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(run.status).toBe("aborted");
    await run.finalized;
  });

  it("waits for the SQL run row insert before writing terminal status", async () => {
    let resolveInsert!: () => void;
    const insertPromise = new Promise<void>((resolve) => {
      resolveInsert = resolve;
    });
    vi.mocked(insertRun).mockReturnValueOnce(insertPromise);

    const run = startRun(
      "run-insert-race",
      "thread-insert-race",
      async (send) => {
        send({ type: "text", text: "fast answer" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.waitFor(() => expect(run.status).toBe("completed"));
    expect(
      updateRunStatusIfRunning.mock.calls.some(
        ([id, status]) => id === "run-insert-race" && status === "completed",
      ),
    ).toBe(false);

    resolveInsert();

    await vi.waitFor(() =>
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        "run-insert-race",
        "completed",
        expect.objectContaining({ terminalReason: "done" }),
      ),
    );
  });

  it.each(["batch", "single"] as const)(
    "waits for the initial run row before persisting early %s events",
    async (writeMode) => {
      vi.mocked(insertRunEvent).mockClear();
      vi.mocked(insertRunEvents).mockClear();
      let releaseInsert!: () => void;
      let insertSettled = false;
      const insertGate = new Promise<void>((resolve) => {
        releaseInsert = () => {
          insertSettled = true;
          resolve();
        };
      });
      vi.mocked(insertRun).mockReturnValueOnce(insertGate);

      if (writeMode === "single") {
        const insertEvent = vi.mocked(insertRunEvent).getMockImplementation()!;
        vi.mocked(insertRunEvent).mockImplementationOnce(async (...args) => {
          expect(insertSettled).toBe(true);
          return insertEvent(...args);
        });
      } else {
        const insertEvents = vi
          .mocked(insertRunEvents)
          .getMockImplementation()!;
        vi.mocked(insertRunEvents).mockImplementationOnce(async (...args) => {
          expect(insertSettled).toBe(true);
          return insertEvents(...args);
        });
      }

      const run = startRun(
        `run-early-event-${writeMode}`,
        `thread-early-event-${writeMode}`,
        async (send) => {
          await send({ type: "text", text: "early event" });
        },
        undefined,
        {
          softTimeoutMs: 0,
          ...(writeMode === "single"
            ? { persistEvent: async (write) => write() }
            : {}),
        },
      );

      try {
        await vi.waitFor(() => expect(insertRun).toHaveBeenCalled());
        await Promise.resolve();
        expect(insertRunEvent).not.toHaveBeenCalled();
        expect(insertRunEvents).not.toHaveBeenCalled();

        releaseInsert();
        await run.finalized;

        if (writeMode === "single") {
          expect(insertRunEvent).toHaveBeenCalledWith(
            run.runId,
            0,
            JSON.stringify({ type: "text", text: "early event" }),
            { eventAt: expect.any(Number), requireInserted: true },
          );
        } else {
          // oxlint-disable-next-line vitest/no-conditional-expect -- it.each picks which writer this case checks.
          expect(insertRunEvents).toHaveBeenCalledWith(
            run.runId,
            [
              {
                seq: 0,
                // oxlint-disable-next-line vitest/no-conditional-expect -- it.each picks which writer this case checks.
                eventAt: expect.any(Number),
                eventData: JSON.stringify({
                  type: "text",
                  text: "early event",
                }),
              },
            ],
            { bumpProgress: true },
          );
        }
      } finally {
        releaseInsert();
      }
    },
  );

  it("persists completed thread data before the terminal run status", async () => {
    const writeOrder: string[] = [];
    vi.mocked(updateRunStatusIfRunning).mockImplementation(async () => {
      writeOrder.push("status");
      return true;
    });

    const run = startRun(
      "run-thread-data-before-status",
      "thread-thread-data-before-status",
      async (send) => {
        await send({ type: "text", text: "saved answer" });
      },
      async () => {
        writeOrder.push("thread_data");
      },
      { softTimeoutMs: 0 },
    );

    await run.finalized;

    expect(writeOrder).toEqual(["thread_data", "status"]);
  });

  async function runTerminalErrorCase({
    kind,
    releaseKind,
    privateTurn,
    expected,
  }: {
    kind: "stale" | "spoofed";
    releaseKind: "stale" | "arbitrary" | "spoofed-stale";
    privateTurn: boolean;
    expected: string;
  }) {
    const sentinel = "private-terminal-sentinel";
    const fence = {
      runId: "run-terminal-error-kind",
      threadId: "thread-terminal-error-kind",
      turnId: "turn-terminal-error-kind",
      generation: sentinel,
    };
    const error =
      kind === "stale"
        ? new StaleExecutionFenceError(fence)
        : Object.assign(new Error(sentinel), {
            name: "StaleExecutionFenceError",
            code: "stale_execution_fence",
            cause: new StaleExecutionFenceError(fence),
          });
    const provider = vi.fn(
      (_error: unknown, _context: CaptureErrorContext) =>
        "evt_terminal_error_kind",
    );
    const unregister = registerErrorCaptureProvider(
      "run-terminal-error-kind",
      provider,
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    vi.mocked(updateRunStatusIfRunning).mockRejectedValueOnce(error);
    vi.mocked(reconcileTerminalRunFromEvents).mockResolvedValueOnce(true);
    const releaseError =
      releaseKind === "stale"
        ? new StaleExecutionFenceError(fence)
        : Object.assign(new Error(sentinel), {
            code:
              releaseKind === "spoofed-stale"
                ? "stale_execution_fence"
                : sentinel,
          });
    vi.mocked(releaseTurnExecutionLease).mockRejectedValueOnce(releaseError);

    try {
      const run = startRun(
        fence.runId,
        fence.threadId,
        async (send) => {
          await send({
            type: "text",
            text: privateTurn ? sentinel : "answer",
            ...(privateTurn ? { omitFromPersistedHistory: true } : {}),
          });
        },
        undefined,
        { softTimeoutMs: 0, executionLease: true, turnId: fence.turnId },
      );
      await run.finalized;

      const terminalReports = provider.mock.calls.filter(
        ([, context]) => context.tags?.phase === "terminal-status-persistence",
      );
      expect(terminalReports).toHaveLength(1);
      const [reportedError, context] = terminalReports[0];
      expect(context.tags).toMatchObject({
        source: "agent-run-manager",
        phase: "terminal-status-persistence",
        errorCode: "run_terminal_status_persistence_failed",
        terminalErrorKind: expected,
      });
      const terminalReportIndex = provider.mock.calls.findIndex(
        ([, reportContext]) =>
          reportContext.tags?.phase === "terminal-status-persistence",
      );
      const releaseReports = provider.mock.calls.filter(
        ([, reportContext]) =>
          reportContext.tags?.phase === "execution-lease-release",
      );
      expect(releaseReports).toHaveLength(1);
      const [reportedReleaseError, releaseContext] = releaseReports[0];
      expect(releaseContext.tags).toMatchObject({
        source: "agent-run-manager",
        phase: "execution-lease-release",
        errorCode:
          releaseKind === "stale"
            ? "stale_execution_fence"
            : privateTurn
              ? "execution_lease_release_failed"
              : sentinel,
      });
      const releaseReportIndex = provider.mock.calls.indexOf(releaseReports[0]);
      expect(releaseReportIndex).toBeGreaterThan(terminalReportIndex);
      expect(run.status).toBe("completed");
      expect(reconcileTerminalRunFromEvents).toHaveBeenCalledWith(fence.runId);
      return {
        sentinel,
        error,
        releaseError,
        reportedError,
        reportedReleaseError,
        context,
        releaseContext,
        consoleCalls: [...consoleError.mock.calls],
      };
    } finally {
      unregister();
      consoleError.mockRestore();
    }
  }

  it.each([
    { kind: "stale", releaseKind: "stale", expected: "stale_execution_fence" },
    { kind: "spoofed", releaseKind: "arbitrary", expected: "unclassified" },
    { kind: "spoofed", releaseKind: "spoofed-stale", expected: "unclassified" },
  ] as const)(
    "classifies and redacts the private terminal persistence error ($kind, release: $releaseKind)",
    async (testCase) => {
      const {
        sentinel,
        reportedError,
        reportedReleaseError,
        context,
        releaseContext,
        consoleCalls,
      } = await runTerminalErrorCase({ ...testCase, privateTurn: true });

      expect(reportedError).toBeInstanceOf(Error);
      expect(reportedError).toMatchObject({
        name: "Error",
        message: "Private content omitted",
      });
      expect(reportedError).toMatchObject({
        name: "Error",
        message: "Private content omitted",
      });
      expect(reportedReleaseError).toMatchObject({
        name: "Error",
        message: "Private content omitted",
      });
      expect(
        JSON.stringify({
          error: Object.getOwnPropertyDescriptors(reportedError),
          context,
        }),
      ).not.toContain(sentinel);
      expect(
        JSON.stringify({
          error: Object.getOwnPropertyDescriptors(reportedReleaseError),
          context: releaseContext,
        }),
      ).not.toContain(sentinel);
      expect(JSON.stringify(consoleCalls)).not.toContain(sentinel);
      expect(consoleCalls).toContainEqual([
        "[run-manager] terminal status persistence error:",
        "Private content omitted",
      ]);
    },
  );

  it("classifies the nonprivate spoofed terminal persistence error", async () => {
    const {
      sentinel,
      error,
      releaseError,
      reportedError,
      reportedReleaseError,
      consoleCalls,
    } = await runTerminalErrorCase({
      kind: "spoofed",
      releaseKind: "arbitrary",
      privateTurn: false,
      expected: "unclassified",
    });

    expect(reportedError).toBe(error);
    expect(reportedReleaseError).toBe(releaseError);
    expect(consoleCalls).toContainEqual([
      "[run-manager] terminal status persistence error:",
      sentinel,
    ]);
  });

  it("reconciles from the terminal event when the final status write misses", async () => {
    vi.mocked(updateRunStatusIfRunning).mockRejectedValueOnce(
      new Error("transient status write failure"),
    );
    vi.mocked(reconcileTerminalRunFromEvents).mockResolvedValueOnce(true);

    const run = startRun(
      "run-terminal-reconcile-fallback",
      "thread-terminal-reconcile-fallback",
      async (send) => {
        send({ type: "text", text: "fast answer" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.waitFor(() => expect(run.status).toBe("completed"));
    await vi.waitFor(() =>
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        "run-terminal-reconcile-fallback",
        "completed",
        expect.objectContaining({ terminalReason: "done" }),
      ),
    );
    expect(reconcileTerminalRunFromEvents).toHaveBeenCalledWith(
      "run-terminal-reconcile-fallback",
    );
  });

  it("does not treat a reconciled terminal status as displacement", async () => {
    vi.mocked(updateRunStatusIfRunning).mockRejectedValueOnce(
      new Error("transient status write failure"),
    );
    vi.mocked(reconcileTerminalRunFromEvents).mockImplementationOnce(
      async () => {
        vi.mocked(getRunStatus).mockResolvedValue("completed");
        await new Promise((resolve) => setTimeout(resolve, 5_000));
        return true;
      },
    );

    const run = startRun(
      "run-reconciled-terminal",
      "thread-reconciled-terminal",
      async () => {},
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.advanceTimersByTimeAsync(6_000);
    await run.finalized;

    expect(run.status).toBe("completed");
    expect(run.abortReason).toBeUndefined();
  });

  it.each([null, ""] as const)(
    "confirms an ambiguously committed terminal status after reconciliation fails with reason %s",
    async (initialTerminalReason) => {
      let persistedTerminalReason: string | null = initialTerminalReason;
      vi.mocked(getRunById).mockImplementation(async (id) => ({
        id,
        threadId: "thread-ambiguous-terminal-write",
        status: "completed",
        startedAt: Date.now(),
        errorCode: null,
        errorDetail: null,
        terminalReason: persistedTerminalReason,
      }));
      vi.mocked(setRunTerminalReasonIfStatus).mockImplementationOnce(
        async (_id, expectedStatus, terminalReason) => {
          expect(expectedStatus).toBe("completed");
          persistedTerminalReason = terminalReason;
          return true;
        },
      );
      vi.mocked(updateRunStatusIfRunning).mockImplementationOnce(async () => {
        vi.mocked(getRunStatus).mockResolvedValue("completed");
        throw new Error(
          "terminal status write committed but its reply was lost",
        );
      });
      vi.mocked(reconcileTerminalRunFromEvents).mockRejectedValueOnce(
        new Error("terminal event reconciliation failed"),
      );

      const run = startRun(
        "run-ambiguous-terminal-write",
        "thread-ambiguous-terminal-write",
        async () => {},
        undefined,
        { softTimeoutMs: 0 },
      );

      await vi.advanceTimersByTimeAsync(6_000);
      await run.finalized;

      expect(run.status).toBe("completed");
      expect(run.abortReason).toBeUndefined();
      expect(getRunById).toHaveBeenCalledWith("run-ambiguous-terminal-write");
      expect(setRunTerminalReasonIfStatus).toHaveBeenCalledWith(
        "run-ambiguous-terminal-write",
        "completed",
        "done",
      );
      expect(persistedTerminalReason).toBe("done");
    },
  );

  it("does not confirm an ambiguous status when another writer wins before the reason write", async () => {
    let persistedStatus = "completed";
    let persistedTerminalReason: string | null = null;
    vi.mocked(getRunById).mockImplementation(async (id) => ({
      id,
      threadId: "thread-ambiguous-terminal-race",
      status: persistedStatus,
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
      terminalReason: persistedTerminalReason,
    }));
    vi.mocked(setRunTerminalReasonIfStatus).mockImplementationOnce(
      async (_id, expectedStatus, terminalReason) => {
        persistedStatus = "errored";
        persistedTerminalReason = "error:other_worker_failed";
        if (persistedStatus !== expectedStatus || persistedTerminalReason) {
          return false;
        }
        persistedTerminalReason = terminalReason;
        return true;
      },
    );
    vi.mocked(updateRunStatusIfRunning).mockImplementationOnce(async () => {
      vi.mocked(getRunStatus).mockResolvedValue("completed");
      throw new Error("terminal status write outcome is unknown");
    });
    vi.mocked(reconcileTerminalRunFromEvents).mockResolvedValueOnce(false);

    const run = startRun(
      "run-ambiguous-terminal-race",
      "thread-ambiguous-terminal-race",
      async () => {},
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.advanceTimersByTimeAsync(6_000);
    await run.finalized;

    expect(setRunTerminalReasonIfStatus).toHaveBeenCalledWith(
      "run-ambiguous-terminal-race",
      "completed",
      "done",
    );
    expect(persistedStatus).toBe("errored");
    expect(persistedTerminalReason).toBe("error:other_worker_failed");
  });

  it("confirms the checkpoint reason on an ambiguously committed truncated status", async () => {
    let persistedStatus = "running";
    let persistedTerminalReason: string | null = null;
    vi.mocked(getRunById).mockImplementation(async (id) => ({
      id,
      threadId: "thread-ambiguous-checkpoint-status",
      status: persistedStatus,
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
      terminalReason: persistedTerminalReason,
    }));
    vi.mocked(updateRunStatusIfRunning).mockImplementationOnce(
      async (_id, status, options) => {
        persistedStatus = status;
        persistedTerminalReason = options?.terminalReason ?? null;
        throw new Error("checkpoint status reply was lost");
      },
    );
    vi.mocked(reconcileTerminalRunFromEvents).mockResolvedValueOnce(false);

    const run = startRun(
      "run-ambiguous-checkpoint-status",
      "thread-ambiguous-checkpoint-status",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", resolve, { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 10 },
    );

    await vi.advanceTimersByTimeAsync(11);
    await run.finalized;

    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-ambiguous-checkpoint-status",
      "truncated",
      expect.objectContaining({ terminalReason: "run_timeout" }),
    );
    expect(persistedStatus).toBe("truncated");
    expect(persistedTerminalReason).toBe("run_timeout");
    expect(setRunTerminalReasonIfStatus).not.toHaveBeenCalledWith(
      "run-ambiguous-checkpoint-status",
      expect.any(String),
      "run_timeout",
    );
  });

  it("does not report a rejected ambiguous status write as an abort-check failure", async () => {
    const provider = vi.fn(() => "evt_terminal_status_write");
    const unregister = registerErrorCaptureProvider(
      "run-manager-terminal-status-abort-check-test",
      provider,
    );
    const statusWrite = Promise.withResolvers<boolean>();
    vi.mocked(getRunById).mockResolvedValue({
      id: "run-ambiguous-terminal-abort-check",
      threadId: "thread-ambiguous-terminal-abort-check",
      status: "completed",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
      terminalReason: "done",
    });
    vi.mocked(updateRunStatusIfRunning).mockImplementationOnce(() => {
      vi.mocked(getRunStatus).mockResolvedValue("completed");
      return statusWrite.promise;
    });

    try {
      const run = startRun(
        "run-ambiguous-terminal-abort-check",
        "thread-ambiguous-terminal-abort-check",
        async () => {},
        undefined,
        { softTimeoutMs: 0 },
      );

      await vi.advanceTimersByTimeAsync(0);
      await vi.advanceTimersByTimeAsync(7_501);
      statusWrite.reject(new Error("terminal status response was lost"));
      await run.finalized;

      expect(provider).not.toHaveBeenCalledWith(
        expect.any(Error),
        expect.objectContaining({
          tags: expect.objectContaining({
            source: "agent-run-manager",
            phase: "abort-check",
          }),
        }),
      );
    } finally {
      unregister();
    }
  });

  it("does not confirm an ambiguous terminal write when the persisted status differs", async () => {
    vi.mocked(getRunById).mockResolvedValue({
      id: "run-ambiguous-terminal-mismatch",
      threadId: "thread-ambiguous-terminal-mismatch",
      status: "errored",
      startedAt: Date.now(),
      errorCode: "other_worker_failed",
      errorDetail: null,
      terminalReason: "error:other_worker_failed",
    });
    vi.mocked(updateRunStatusIfRunning).mockRejectedValueOnce(
      new Error("terminal status write outcome is unknown"),
    );
    vi.mocked(reconcileTerminalRunFromEvents).mockResolvedValueOnce(false);

    const run = startRun(
      "run-ambiguous-terminal-mismatch",
      "thread-ambiguous-terminal-mismatch",
      async () => {},
      undefined,
      { softTimeoutMs: 0 },
    );

    await run.finalized;

    expect(run.status).toBe("completed");
    expect(getRunById).toHaveBeenCalledWith("run-ambiguous-terminal-mismatch");
    expect(setRunTerminalReasonIfStatus).not.toHaveBeenCalledWith(
      "run-ambiguous-terminal-mismatch",
      expect.any(String),
      "done",
    );
  });

  it("captures initial run-row persistence failures with the run id", async () => {
    const provider = vi.fn(() => "evt_run_insert");
    const unregister = registerErrorCaptureProvider(
      "run-manager-insert-persistence-test",
      provider,
    );
    const err = new Error("insert failed");
    vi.mocked(insertRun).mockRejectedValueOnce(err);

    try {
      startRun(
        "run-insert-missing",
        "thread-insert-missing",
        async () => {},
        undefined,
        { softTimeoutMs: 0 },
      );

      await vi.waitFor(() =>
        expect(provider).toHaveBeenCalledWith(
          err,
          expect.objectContaining({
            route: "/_agent-native/agent-chat",
            tags: expect.objectContaining({
              source: "agent-run-manager",
              phase: "insert-run",
            }),
            extra: expect.objectContaining({
              runId: "run-insert-missing",
              threadId: "thread-insert-missing",
            }),
          }),
        ),
      );
    } finally {
      unregister();
    }
  });

  it("does not execute a service-principal run after its durable start is refused", async () => {
    const runFn = vi.fn(async () => {});
    vi.mocked(insertRun).mockRejectedValueOnce(
      new ServicePrincipalRefusedError(
        "service_principal_inactive",
        "This service principal is suspended or retired.",
      ),
    );

    const run = startRun(
      "run-refused-service-principal",
      "thread-refused-service-principal",
      runFn,
      undefined,
      {
        softTimeoutMs: 0,
        runRowAlreadyInserted: true,
        turnInitiator: {
          email: "svc-ci@service.org-1",
          orgId: "org-1",
          anonymous: false,
        },
      },
    );

    await run.finalized;

    expect(insertRun).toHaveBeenCalledWith(
      "run-refused-service-principal",
      "thread-refused-service-principal",
      undefined,
      { turnInitiator: expect.any(Object) },
    );
    expect(runFn).not.toHaveBeenCalled();
    expect(run.status).toBe("errored");
  });

  it("captures run-event persistence failures with the sequence and event type", async () => {
    const provider = vi.fn(() => "evt_run_event");
    const unregister = registerErrorCaptureProvider(
      "run-manager-event-persistence-test",
      provider,
    );
    const err = new Error("event insert failed");
    vi.mocked(insertRunEvent).mockRejectedValueOnce(err);

    try {
      startRun(
        "run-event-missing",
        "thread-event-missing",
        async (send) => {
          send({ type: "text", text: "hello" });
        },
        undefined,
        { softTimeoutMs: 0 },
      );

      await vi.waitFor(() =>
        expect(provider).toHaveBeenCalledWith(
          err,
          expect.objectContaining({
            route: "/_agent-native/agent-chat",
            tags: expect.objectContaining({
              source: "agent-run-manager",
              phase: "insert-event",
            }),
            extra: expect.objectContaining({
              runId: "run-event-missing",
              threadId: "thread-event-missing",
              seq: 0,
              eventType: "text",
            }),
          }),
        ),
      );
    } finally {
      unregister();
    }
  });

  it("captures background run errors through the generic capture registry", async () => {
    const provider = vi.fn(() => "evt_run");
    const unregister = registerErrorCaptureProvider(
      "run-manager-test",
      provider,
    );
    const err = new Error("llm stream failed");
    const events: AgentChatEvent[] = [];

    const run = startRun(
      "run-capture-error",
      "thread-capture-error",
      async () => {
        throw err;
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await vi.waitFor(() =>
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        "run-capture-error",
        "errored",
        expect.objectContaining({ terminalReason: expect.any(String) }),
      ),
    );
    unregister();

    expect(provider).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Error",
        message: "Internal Server Error",
      }),
      expect.objectContaining({
        route: "/_agent-native/agent-chat",
        tags: expect.objectContaining({
          source: "agent-run-manager",
          phase: "run",
          runStatus: "errored",
        }),
        extra: expect.objectContaining({
          runId: "run-capture-error",
          threadId: "thread-capture-error",
        }),
      }),
    );
    expect(events).toContainEqual(
      expect.objectContaining({
        type: "error",
        error: "llm stream failed",
      }),
    );
  });

  it.each(["run", "completion"] as const)(
    "keeps named run error messages out of Monitoring during %s",
    async (phase) => {
      const message =
        "Jane Doe's notes are locked\nDeck Quarterly Planning not found";
      const error = new EngineError(message, {
        errorCode: "provider_config_error",
        statusCode: 500,
      });
      error.stack = `EngineError: ${message}\n    at readNotes (/app/notes.ts:10:2)`;
      Object.assign(error, { cause: new Error("Jane Doe's private document") });
      const unregister = registerErrorCaptureProvider(
        "run-privacy",
        captureException,
      );
      try {
        startRun(
          `run-monitoring-privacy-${phase}`,
          `thread-monitoring-privacy-${phase}`,
          async () => {
            if (phase === "run") throw error;
          },
          phase === "completion"
            ? async () => {
                throw error;
              }
            : undefined,
          { softTimeoutMs: 0 },
        );
        await vi.waitFor(() =>
          expect(track).toHaveBeenCalledWith(
            "$exception",
            expect.anything(),
            undefined,
          ),
        );
        const payload = vi
          .mocked(track)
          .mock.calls.find(([name]) => name === "$exception")?.[1];
        expect(JSON.stringify(payload)).not.toContain("Jane Doe");
        expect(JSON.stringify(payload)).not.toContain("Quarterly Planning");
        expect(payload).toMatchObject({
          exceptionType: "EngineError",
          exceptionMessage: "Internal Server Error",
          exceptionStack:
            "EngineError: Internal Server Error\n    at readNotes (/app/notes.ts:10:2)",
          exceptionTags: {
            errorCode: "provider_config_error",
            errorCause: "provider_config_error",
            statusCode: "500",
          },
        });
        expect(error.message).toBe(message);
        expect(error.stack).toContain("Jane Doe");
      } finally {
        unregister();
      }
    },
  );

  it("does not capture expected quota or rate-limit terminal run errors", async () => {
    const provider = vi.fn(() => "evt_run");
    const unregister = registerErrorCaptureProvider(
      "run-manager-expected-errors-test",
      provider,
    );
    const events: AgentChatEvent[] = [];

    try {
      const run = startRun(
        "run-credits-limit",
        "thread-credits-limit",
        async () => {
          throw new EngineError(
            "You've reached the daily AI credits limit for your current plan.",
            {
              errorCode: "credits-limit-daily",
              upgradeUrl: "https://builder.io/account/billing",
            },
          );
        },
        undefined,
        { softTimeoutMs: 0 },
      );
      run.subscribers.add((event) => events.push(event.event));

      await vi.waitFor(() =>
        expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
          "run-credits-limit",
          "errored",
          expect.objectContaining({ terminalReason: expect.any(String) }),
        ),
      );
    } finally {
      unregister();
    }

    expect(provider).not.toHaveBeenCalled();
    expect(events).toContainEqual({
      type: "error",
      error: "You've reached the daily AI credits limit for your current plan.",
      errorCode: "credits-limit-daily",
      upgradeUrl: "https://builder.io/account/billing",
    });
  });

  it("does not capture exhausted provider 429s while preserving the terminal event", async () => {
    const provider = vi.fn(() => "evt_run");
    const unregister = registerErrorCaptureProvider(
      "run-manager-provider-rate-limit-test",
      provider,
    );
    const events: AgentChatEvent[] = [];

    try {
      const run = startRun(
        "run-provider-429-no-capture",
        "thread-provider-429-no-capture",
        async () => {
          throw new EngineError("429 status code (no body)", {
            statusCode: 429,
          });
        },
        undefined,
        { softTimeoutMs: 0 },
      );
      run.subscribers.add((event) => events.push(event.event));

      await vi.waitFor(() =>
        expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
          "run-provider-429-no-capture",
          "errored",
          expect.objectContaining({ terminalReason: expect.any(String) }),
        ),
      );
    } finally {
      unregister();
    }

    expect(provider).not.toHaveBeenCalled();
    expect(events).toContainEqual({
      type: "error",
      error: "429 status code (no body)",
      errorCode: "provider_rate_limited",
      details: "429 status code (no body)",
    });
  });

  it("carries a provider-retryable engine failure on the wire", async () => {
    const events: AgentChatEvent[] = [];

    const run = startRun(
      "run-provider-retryable",
      "thread-provider-retryable",
      async () => {
        throw new EngineError(
          "AI features aren't available on this site right now.",
          {
            providerRetryable: true,
          },
        );
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await vi.waitFor(() =>
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        "run-provider-retryable",
        "errored",
        expect.objectContaining({ terminalReason: expect.any(String) }),
      ),
    );

    expect(events).toContainEqual(
      expect.objectContaining({ type: "error", providerRetryable: true }),
    );
    const retryableEvent = events.find((event) => event.type === "error");
    expect(retryableEvent).not.toHaveProperty("recoverable");
  });

  it("leaves a terminal engine failure unrecoverable on the wire", async () => {
    const events: AgentChatEvent[] = [];

    const run = startRun(
      "run-provider-terminal",
      "thread-provider-terminal",
      async () => {
        throw new EngineError(
          "AI features aren't available on this site right now.",
          {
            errorCode: "credits-limit-reached",
          },
        );
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await vi.waitFor(() =>
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        "run-provider-terminal",
        "errored",
        expect.objectContaining({ terminalReason: expect.any(String) }),
      ),
    );

    const errorEvent = events.find((event) => event.type === "error");
    expect(errorEvent).toBeDefined();
    expect(errorEvent).not.toHaveProperty("recoverable");
    expect(errorEvent).not.toHaveProperty("providerRetryable");
  });

  it("preserves a terminal request rejection and its request ID in details", async () => {
    const events: AgentChatEvent[] = [];
    const message = "Invalid request timed out";

    const run = startRun(
      "run-provider-terminal-verdict",
      "thread-provider-terminal-verdict",
      async () => {
        throw new EngineError(message, {
          errorCode: "invalid_request",
          providerRetryable: false,
          requestId: "req_rejected_request",
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await vi.waitFor(() =>
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        "run-provider-terminal-verdict",
        "errored",
        expect.objectContaining({ terminalReason: expect.any(String) }),
      ),
    );

    expect(events).toContainEqual(
      expect.objectContaining({
        type: "error",
        error: message,
        errorCode: "invalid_request",
        providerRetryable: false,
        details: `${message}\n\nrequest_id: req_rejected_request`,
      }),
    );
  });

  it("does not capture missing LLM provider errors while preserving the terminal event", async () => {
    const provider = vi.fn(() => "evt_run");
    const unregister = registerErrorCaptureProvider(
      "run-manager-missing-provider-test",
      provider,
    );
    const events: AgentChatEvent[] = [];

    try {
      const run = startRun(
        "run-missing-provider-no-capture",
        "thread-missing-provider-no-capture",
        async () => {
          throw new EngineError(LLM_MISSING_CREDENTIALS_MESSAGE);
        },
        undefined,
        { softTimeoutMs: 0 },
      );
      run.subscribers.add((event) => events.push(event.event));

      await vi.waitFor(() =>
        expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
          "run-missing-provider-no-capture",
          "errored",
          expect.objectContaining({ terminalReason: expect.any(String) }),
        ),
      );
    } finally {
      unregister();
    }

    expect(provider).not.toHaveBeenCalled();
    expect(events).toContainEqual({
      type: "error",
      error: LLM_MISSING_CREDENTIALS_MESSAGE,
    });
  });

  it("does not capture provider auth failures while preserving the terminal event", async () => {
    const provider = vi.fn(() => "evt_run");
    const unregister = registerErrorCaptureProvider(
      "run-manager-provider-auth-test",
      provider,
    );
    const events: AgentChatEvent[] = [];

    try {
      const run = startRun(
        "run-provider-auth-no-capture",
        "thread-provider-auth-no-capture",
        async () => {
          throw new EngineError("401 status code (no body)");
        },
        undefined,
        { softTimeoutMs: 0 },
      );
      run.subscribers.add((event) => events.push(event.event));

      await vi.waitFor(() =>
        expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
          "run-provider-auth-no-capture",
          "errored",
          expect.objectContaining({ terminalReason: expect.any(String) }),
        ),
      );
    } finally {
      unregister();
    }

    expect(provider).not.toHaveBeenCalled();
    expect(events).toContainEqual({
      type: "error",
      error: "401 status code (no body)",
    });
  });

  it("does not capture provider connection failures and marks them recoverable", async () => {
    const provider = vi.fn(() => "evt_run");
    const unregister = registerErrorCaptureProvider(
      "run-manager-provider-connection-test",
      provider,
    );
    const events: AgentChatEvent[] = [];

    try {
      const run = startRun(
        "run-provider-connection-no-capture",
        "thread-provider-connection-no-capture",
        async () => {
          throw new EngineError("Connection error.");
        },
        undefined,
        { softTimeoutMs: 0 },
      );
      run.subscribers.add((event) => events.push(event.event));

      await vi.waitFor(() =>
        expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
          "run-provider-connection-no-capture",
          "errored",
          expect.objectContaining({ terminalReason: expect.any(String) }),
        ),
      );
    } finally {
      unregister();
    }

    expect(provider).not.toHaveBeenCalled();
    expect(events).toContainEqual({
      type: "error",
      error: "Connection error.",
      errorCode: "provider_network_error",
    });
  });

  it("classifies raw retry-wrapped OpenAI TLS failures as provider network errors", async () => {
    const provider = vi.fn(() => "evt_run");
    const unregister = registerErrorCaptureProvider(
      "run-manager-provider-tls-test",
      provider,
    );
    const events: AgentChatEvent[] = [];
    const message =
      "Failed after 2 attempts. Last error: Cannot connect to API: " +
      "ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR tlsv1 alert internal error";

    try {
      const run = startRun(
        "run-provider-tls-no-capture",
        "thread-provider-tls-no-capture",
        async () => {
          throw new Error(message);
        },
        undefined,
        { softTimeoutMs: 0 },
      );
      run.subscribers.add((event) => events.push(event.event));

      await vi.waitFor(() =>
        expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
          "run-provider-tls-no-capture",
          "errored",
          expect.objectContaining({ terminalReason: expect.any(String) }),
        ),
      );
    } finally {
      unregister();
    }

    expect(provider).not.toHaveBeenCalled();
    expect(events).toContainEqual({
      type: "error",
      error: message,
      errorCode: "provider_network_error",
    });
  });

  it("keeps a truncated gateway stream out of Sentry on both lanes", async () => {
    for (const [name, message] of [
      ["owner", "Builder gateway stream ended without a stop event"],
      ["visitor", "AI features aren't available on this site right now."],
    ] as const) {
      const provider = vi.fn(() => "evt_run");
      const unregister = registerErrorCaptureProvider(
        `run-manager-stream-ended-${name}`,
        provider,
      );
      const events: AgentChatEvent[] = [];

      try {
        const run = startRun(
          `run-stream-ended-${name}`,
          `thread-stream-ended-${name}`,
          async () => {
            throw new EngineError(message, {
              errorCode: "builder_gateway_stream_ended",
            });
          },
          undefined,
          { softTimeoutMs: 0 },
        );
        run.subscribers.add((event) => events.push(event.event));

        await vi.waitFor(() =>
          expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
            `run-stream-ended-${name}`,
            "errored",
            expect.objectContaining({ terminalReason: expect.any(String) }),
          ),
        );
      } finally {
        unregister();
      }

      expect(provider).not.toHaveBeenCalled();
      expect(events).toContainEqual({
        type: "error",
        error: message,
        errorCode: "builder_gateway_stream_ended",
      });
    }
  });

  // raw-sql-ok: This test passes error codes and run IDs, not SQL.
  it.each([
    [
      RUN_BUDGET_EXHAUSTED_ERROR_CODE,
      "I ran out of time before finishing this step.",
    ],
    [AGENT_RUN_NO_OUTPUT_ERROR_CODE, "The agent run ended without output."],
  ])(
    "does not capture expected incomplete-run error %s to Sentry",
    async (code, message) => {
      const provider = vi.fn(() => "evt_run");
      const unregister = registerErrorCaptureProvider(
        `run-incomplete-${code}-no-capture`,
        provider,
      );
      const events: AgentChatEvent[] = [];

      try {
        // raw-sql-ok: These interpolated values are run and thread IDs.
        const run = startRun(
          `run-incomplete-${code}-no-capture`,
          `thread-incomplete-${code}-no-capture`,
          async () => {
            throw new IncompleteAgentRunError(
              { code, message },
              {
                inputTokens: 0,
                outputTokens: 0,
                cacheReadTokens: 0,
                cacheWriteTokens: 0,
                model: "test-model",
              },
            );
          },
          undefined,
          { softTimeoutMs: 0 },
        );
        run.subscribers.add((event) => events.push(event.event));

        await run.finalized;

        expect(run.status).toBe("errored");
        expect(provider).not.toHaveBeenCalled();
        const expectedError =
          code === RUN_BUDGET_EXHAUSTED_ERROR_CODE
            ? {
                type: "error",
                error: message,
                errorCode: code,
                recoverable: true,
                providerRetryable: false,
              }
            : {
                type: "error",
                error: message,
                errorCode: code,
                providerRetryable: false,
              };
        expect(events).toContainEqual(expectedError);
      } finally {
        unregister();
      }
    },
  );

  it("emits terminal events only after the completion callback resolves", async () => {
    const driver = Promise.withResolvers<void>();
    let resolveComplete!: () => void;
    const onComplete = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveComplete = resolve;
        }),
    );
    const events: AgentChatEvent[] = [];

    const run = startRun(
      "run-terminal-after-save",
      "thread-terminal-after-save",
      async (send) => {
        await driver.promise;
        send({ type: "text", text: "saved first" });
        send({ type: "done" });
      },
      onComplete,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await vi.advanceTimersByTimeAsync(5_027);
    driver.resolve();
    await vi.advanceTimersByTimeAsync(0);

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(run.status).toBe("completed");
    expect(events).toEqual([{ type: "text", text: "saved first" }]);
    const done = { type: "done", durationMs: 5_027 };
    expect(
      onComplete.mock.calls[0][0].events.map((event) => event.event),
    ).toEqual([{ type: "text", text: "saved first" }, done]);
    expect(insertRunEvent).toHaveBeenCalledTimes(1);
    expect(insertRunEvent).toHaveBeenCalledWith(
      "run-terminal-after-save",
      0,
      JSON.stringify({ type: "text", text: "saved first" }),
    );
    expect(
      updateRunStatusIfRunning.mock.calls.some(
        ([id, status]) =>
          id === "run-terminal-after-save" && status === "completed",
      ),
    ).toBe(false);

    await vi.advanceTimersByTimeAsync(9_000);
    resolveComplete();
    await run.finalized;

    expect(events).toContainEqual(done);
    expect(insertRunEvent).toHaveBeenCalledWith(
      "run-terminal-after-save",
      1,
      JSON.stringify(done),
      { eventAt: expect.any(Number), requireInserted: true },
    );
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-terminal-after-save",
      "completed",
      expect.objectContaining({ terminalReason: "done" }),
    );
  });

  it("does not continue after an approval pause even when another tool result follows", async () => {
    const events: AgentChatEvent[] = [];
    const run = startRun(
      "run-approval-pause-terminal",
      "thread-approval-pause-terminal",
      async (send) => {
        send({
          type: "tool_done",
          tool: "publish-release",
          id: "call-approved-release",
          input: { release: "1.2.3" },
          result: "Awaiting human approval. This action did NOT execute.",
          approvalPause: true,
        });
        send({
          type: "tool_done",
          tool: "read-release",
          id: "call-sibling",
          input: {},
          result: "Release details loaded.",
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await run.finalized;

    expect(endsAfterToolResultWithoutAssistantFinal(run)).toBe(false);
    expect(events.at(-1)).toEqual({ type: "done", durationMs: 0 });
    expect(events.some((event) => event.type === "auto_continue")).toBe(false);
  });

  it("emits a continuation signal installed by the completion callback", async () => {
    const events: AgentChatEvent[] = [];
    const onComplete = vi.fn(async (completionRun: ActiveRun) => {
      completionRun.continuationTerminalEvent = {
        type: "auto_continue",
        reason: "stream_ended",
      };
    });
    const run = startRun(
      "run-server-continuation-terminal",
      "thread-server-continuation-terminal",
      async (send) => {
        send({
          type: "tool_done",
          tool: "generate-image-batch",
          id: "call-1",
          input: {},
          result: "generated",
          completedSideEffect: true,
        });
      },
      onComplete,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await run.finalized;

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(events).toContainEqual({
      type: "auto_continue",
      reason: "stream_ended",
    });
    expect(events.some((event) => event.type === "done")).toBe(false);
    expect(insertRunEvent).toHaveBeenCalledWith(
      "run-server-continuation-terminal",
      1,
      JSON.stringify({ type: "auto_continue", reason: "stream_ended" }),
      {
        eventAt: expect.any(Number),
        requireInserted: true,
        allowContinuationTerminal: true,
      },
    );
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-server-continuation-terminal",
      "truncated",
      { terminalReason: "stream_ended" },
    );
    const truncatedWriteIndex = updateRunStatusIfRunning.mock.calls.findIndex(
      ([id, status, options]) =>
        id === "run-server-continuation-terminal" &&
        status === "truncated" &&
        options?.terminalReason === "stream_ended",
    );
    const continuationWriteIndex = mockInsertRunEvent.mock.calls.findIndex(
      ([id, , eventData]) =>
        id === "run-server-continuation-terminal" &&
        (JSON.parse(String(eventData)) as AgentChatEvent).type ===
          "auto_continue",
    );
    expect(truncatedWriteIndex).toBeGreaterThanOrEqual(0);
    expect(continuationWriteIndex).toBeGreaterThanOrEqual(0);
    expect(
      updateRunStatusIfRunning.mock.invocationCallOrder[truncatedWriteIndex],
    ).toBeLessThan(
      mockInsertRunEvent.mock.invocationCallOrder[continuationWriteIndex],
    );
  });

  it("emits a terminal event the callback installed even when the loop already stashed one", async () => {
    const events: AgentChatEvent[] = [];
    const onComplete = vi.fn(async (completionRun: ActiveRun) => {
      completionRun.continuationTerminalEvent = {
        type: "error",
        error: "Sorry, we ran into an issue. ERROR ID: 0f3c9ab21d7e",
        errorCode: "builder_gateway_internal_error",
        recoverable: false,
      };
    });
    const run = startRun(
      "run-callback-terminal-override",
      "thread-callback-terminal-override",
      async (send) => {
        send({
          type: "error",
          error: "Sorry, we ran into an issue. ERROR ID: 0f3c9ab21d7e",
          errorCode: "builder_gateway_internal_error",
          recoverable: true,
        });
      },
      onComplete,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await run.finalized;

    expect(events.at(-1)).toEqual({
      type: "error",
      error: "Sorry, we ran into an issue. ERROR ID: 0f3c9ab21d7e",
      errorCode: "builder_gateway_internal_error",
      recoverable: false,
    });
    expect(setRunError).toHaveBeenCalledWith(
      "run-callback-terminal-override",
      "builder_gateway_internal_error",
      "Sorry, we ran into an issue. ERROR ID: 0f3c9ab21d7e",
    );
  });

  it("does not auto-continue an explicitly settled empty final", async () => {
    const events: AgentChatEvent[] = [];
    const run = startRun(
      "run-foreground-settled",
      "thread-foreground-settled",
      async (send) => {
        await Promise.resolve();
        send({
          type: "tool_done",
          tool: "save",
          id: "call-1",
          input: {},
          result: "saved",
          completedSideEffect: true,
        });
        send({ type: "done", reason: "action_settled" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));
    await run.finalized;
    expect(events.at(-1)).toEqual({
      type: "done",
      reason: "action_settled",
      durationMs: 0,
    });
    expect(events).not.toContainEqual({
      type: "auto_continue",
      reason: "stream_ended",
    });
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-foreground-settled",
      "completed",
      expect.objectContaining({ terminalReason: "done" }),
    );
  });

  it("auto-continues a foreground run that ends after completed tool work", async () => {
    const events: AgentChatEvent[] = [];
    const run = startRun(
      "run-foreground-tool-only",
      "thread-foreground-tool-only",
      async (send) => {
        await Promise.resolve();
        send({
          type: "tool_done",
          tool: "provider-api-request",
          id: "call-1",
          input: {},
          result: '{"ok":true}',
          completedSideEffect: false,
        });
        send({ type: "done" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await run.finalized;

    expect(events).toEqual([
      expect.objectContaining({ type: "tool_done" }),
      { type: "auto_continue", reason: "stream_ended" },
    ]);
    expect(events.some((event) => event.type === "done")).toBe(false);
    expect(run.status).toBe("completed");
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-foreground-tool-only",
      "truncated",
      { terminalReason: "stream_ended" },
    );
  });

  it("auto-continues a foreground run whose last tool call failed", async () => {
    const events: AgentChatEvent[] = [];
    const run = startRun(
      "run-foreground-tool-error",
      "thread-foreground-tool-error",
      async (send) => {
        await Promise.resolve();
        send({ type: "text", text: "I'll build this as production code." });
        send({
          type: "tool_done",
          tool: "resources",
          id: "call-1",
          input: {},
          result: "Resource not found: design/handoff",
          isError: true,
        });
        send({
          type: "tool_done",
          tool: "web_request",
          id: "call-2",
          input: {},
          result: "Request timed out after 15000ms",
          isError: true,
        });
        send({ type: "done" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await run.finalized;

    expect(events.some((event) => event.type === "done")).toBe(false);
    expect(events.at(-1)).toEqual({
      type: "auto_continue",
      reason: "stream_ended",
    });
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-foreground-tool-error",
      "truncated",
      { terminalReason: "stream_ended" },
    );
  });

  it("auto-continues when a precondition failure is the last tool result", async () => {
    // Analytics /ask: the first turn stopped silently after a
    // `provider-api-request` precondition failure, and the missing credential
    // only surfaced when the user typed "continue" by hand. The successful
    // lookups before it must not make the failing tail look like a finished
    // answer.
    const events: AgentChatEvent[] = [];
    const run = startRun(
      "run-precondition-tool-error",
      "thread-precondition-tool-error",
      async (send) => {
        await Promise.resolve();
        send({
          type: "tool_done",
          tool: "search-analytics-query-catalog",
          id: "call-1",
          input: {},
          result: '{"matches":3}',
        });
        send({
          type: "tool_done",
          tool: "data-source-status",
          id: "call-2",
          input: {},
          result: '{"sources":["bigquery"]}',
        });
        send({
          type: "tool_done",
          tool: "provider-api-request",
          id: "call-3",
          input: {},
          result:
            "Error running provider-api-request: stripe credential not configured.",
          isError: true,
        });
        send({ type: "done" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await run.finalized;

    expect(events.some((event) => event.type === "done")).toBe(false);
    expect(events.at(-1)).toEqual({
      type: "auto_continue",
      reason: "stream_ended",
    });
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-precondition-tool-error",
      "truncated",
      { terminalReason: "stream_ended" },
    );
  });

  it("does not continue a failed tool the agent already stopped on", async () => {
    // The bound on failed-tool continuations. A precondition the turn cannot
    // satisfy (missing credential, missing role) is classified on the first
    // attempt and emits a terminal error, so the chain must end on that real
    // message rather than retrying a failure whose outcome cannot change.
    const events: AgentChatEvent[] = [];
    const run = startRun(
      "run-permanent-precondition",
      "thread-permanent-precondition",
      async (send) => {
        await Promise.resolve();
        send({
          type: "tool_done",
          tool: "provider-api-request",
          id: "call-1",
          input: {},
          result: "Stopped: provider-api-request can't run yet.",
          isError: true,
        });
        send({
          type: "error",
          error:
            "I stopped because provider-api-request needs a setup step outside this turn.",
          errorCode: "permanent_precondition",
          recoverable: false,
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await run.finalized;

    expect(events).not.toContainEqual({
      type: "auto_continue",
      reason: "stream_ended",
    });
    expect(events.at(-1)).toMatchObject({
      type: "error",
      errorCode: "permanent_precondition",
    });
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-permanent-precondition",
      expect.any(String),
      expect.objectContaining({
        terminalReason: "error:permanent_precondition",
      }),
    );
  });

  it("completes a run that yields to a connection request after a failed tool result", async () => {
    // The agent loop sends no `done` after a connection request: it breaks out
    // and the run manager synthesizes the terminal. Reading the failed tool
    // result before it as an unfinished turn persisted `truncated`/`stream_ended`
    // with no successor, so the thread read as failed instead of waiting on the
    // user.
    const events: AgentChatEvent[] = [];
    const run = startRun(
      "run-connection-yield",
      "thread-connection-yield",
      async (send) => {
        await Promise.resolve();
        send({
          type: "tool_done",
          tool: "provider-api-request",
          id: "call-1",
          input: {},
          result: "hubspot requires an available workspace connection.",
          isError: true,
        });
        send({
          type: "connection_required",
          requestId: "request-1",
          provider: "hubspot",
          reason: "connect",
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await run.finalized;

    expect(events.some((event) => event.type === "auto_continue")).toBe(false);
    expect(events.at(-1)).toEqual({ type: "done", durationMs: 0 });
    expect(run.status).toBe("completed");
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-connection-yield",
      "completed",
      expect.objectContaining({ terminalReason: "done" }),
    );
    expect(
      updateRunStatusIfRunning.mock.calls.some(
        ([id, status]) =>
          id === "run-connection-yield" && status === "truncated",
      ),
    ).toBe(false);
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-connection-yield",
      expect.any(String),
      expect.objectContaining({ terminalReason: "done" }),
    );
  });

  it("auto-continues a run that ends during action preparation", async () => {
    const events: AgentChatEvent[] = [];
    const run = startRun(
      "run-action-preparation-only",
      "thread-action-preparation-only",
      async (send) => {
        send({ type: "text", text: "I will build the design now." });
        send({
          type: "activity",
          label: "Preparing generate-design action",
          tool: "generate-design",
          id: "call-generate-design",
        });
        send({
          type: "tool_input_start",
          tool: "generate-design",
          id: "call-generate-design",
        });
        send({
          type: "tool_input_delta",
          tool: "generate-design",
          id: "call-generate-design",
          text: '{"files":',
        });
        send({ type: "done" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await run.finalized;

    expect(events).toContainEqual({
      type: "auto_continue",
      reason: "stream_ended",
    });
    expect(events.some((event) => event.type === "done")).toBe(false);
    expect(run.status).toBe("completed");
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-action-preparation-only",
      "truncated",
      { terminalReason: "stream_ended" },
    );
  });

  it("keeps a completed custom UI tool result terminal", async () => {
    const events: AgentChatEvent[] = [];
    const run = startRun(
      "run-foreground-custom-ui",
      "thread-foreground-custom-ui",
      async (send) => {
        await Promise.resolve();
        send({
          type: "tool_done",
          tool: "render-inline-extension",
          id: "call-ui",
          input: {},
          result: '{"rendered":true}',
          chatUI: { renderer: "core.inline-extension" },
        });
        send({ type: "done" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await run.finalized;

    expect(events).toEqual([
      expect.objectContaining({ type: "tool_done" }),
      { type: "done", durationMs: 0 },
    ]);
    expect(events).not.toContainEqual({
      type: "auto_continue",
      reason: "stream_ended",
    });
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-foreground-custom-ui",
      expect.any(String),
      expect.objectContaining({ terminalReason: "done" }),
    );
  });

  it("marks runs errored when completion persistence fails", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const events: AgentChatEvent[] = [];
    const run = startRun(
      "run-completion-failed",
      "thread-completion-failed",
      async (send) => {
        send({ type: "text", text: "not durable yet" });
        send({ type: "done" });
      },
      async () => {
        throw new Error("thread_data write failed");
      },
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await vi.waitFor(() =>
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        "run-completion-failed",
        "errored",
        expect.objectContaining({
          threadProjectionPending: true,
          terminalReason: expect.any(String),
        }),
      ),
    );

    expect(events).toContainEqual(
      expect.objectContaining({
        type: "error",
        error: "Agent response could not be saved.",
      }),
    );
    consoleError.mockRestore();
  });

  it("keeps failed thread projection retryable when terminal reconciliation is needed", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    vi.mocked(updateRunStatusIfRunning).mockResolvedValueOnce(false);
    vi.mocked(reconcileTerminalRunFromEvents).mockResolvedValueOnce(true);

    const run = startRun(
      "run-completion-reconcile-failed",
      "thread-completion-reconcile-failed",
      async (send) => {
        send({ type: "text", text: "not durable yet" });
        send({ type: "done" });
      },
      async () => {
        throw new Error("thread_data write failed");
      },
      { softTimeoutMs: 0 },
    );

    await run.finalized;

    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-completion-reconcile-failed",
      "errored",
      expect.objectContaining({
        threadProjectionPending: true,
        terminalReason: expect.any(String),
      }),
    );
    expect(reconcileTerminalRunFromEvents).toHaveBeenCalledWith(
      "run-completion-reconcile-failed",
      { threadProjectionPending: true },
    );
    consoleError.mockRestore();
  });

  it("does not advertise a continuation when completion persistence fails before handoff", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const events: AgentChatEvent[] = [];
    const run = startRun(
      "run-completion-boundary-failed",
      "thread-completion-boundary-failed",
      async (send) => {
        send({ type: "text", text: "partial response" });
        send({ type: "auto_continue", reason: "stream_ended" });
      },
      async () => {
        throw new Error("thread_data write failed");
      },
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => events.push(event.event));

    await run.finalized;

    expect(events).toContainEqual({
      type: "error",
      error: "Agent response could not be saved.",
    });
    expect(events).not.toContainEqual({
      type: "auto_continue",
      reason: "stream_ended",
    });
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-completion-boundary-failed",
      expect.any(String),
      expect.objectContaining({ terminalReason: "completion_error" }),
    );
    consoleError.mockRestore();
  });

  it("normalizes missing SQL abort reasons to user aborts", async () => {
    vi.mocked(getRunAbortState)
      .mockResolvedValueOnce({ aborted: false })
      .mockResolvedValue({ aborted: true });
    let abortReason: unknown;

    const run = startRun(
      "run-sql-abort-default",
      "thread-sql-abort-default",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener(
            "abort",
            () => {
              abortReason = signal.reason;
              resolve();
            },
            { once: true },
          );
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.advanceTimersByTimeAsync(1501);

    expect(abortReason).toBe("user");
    expect(run.abortReason).toBe("user");
  });

  it("retries a transient SQL subscription polling failure and preserves terminal events", async () => {
    vi.mocked(getRunEventsSince)
      .mockClear()
      .mockRejectedValueOnce(new Error("transient pool timeout"))
      .mockResolvedValueOnce([
        {
          seq: 0,
          eventData: JSON.stringify({ type: "text", text: "recovered" }),
        },
        {
          seq: 1,
          eventData: JSON.stringify({ type: "done" }),
        },
      ]);

    const stream = subscribeToRun("run-sql-retry", 0);
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    const first = await reader.read();
    if (!first.done) chunks.push(decoder.decode(first.value));
    await vi.waitFor(() => expect(getRunEventsSince).toHaveBeenCalledTimes(1));
    await vi.advanceTimersByTimeAsync(SQL_SUBSCRIPTION_RETRY_BASE_MS);

    for (let i = 0; i < 3; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    const output = chunks.join("");
    expect(getRunEventsSince).toHaveBeenCalledTimes(2);
    expect(output).toContain(
      'data: {"type":"text","text":"recovered","seq":0,"eventId":"run-sql-retry:0"}',
    );
    expect(output).toContain(
      'data: {"type":"done","seq":1,"eventId":"run-sql-retry:1"}',
    );
    expect(output).not.toContain("run_subscription_poll_failed");
  });

  it("keeps the exact SQL cursor after a recoverable poll failure", async () => {
    vi.mocked(getRunEventsSince)
      .mockClear()
      .mockRejectedValueOnce(new Error("transient pool timeout"))
      .mockResolvedValueOnce([
        {
          seq: 4,
          eventData: JSON.stringify({ type: "text", text: "cursor-safe" }),
        },
        { seq: 5, eventData: JSON.stringify({ type: "done" }) },
      ]);

    const stream = subscribeToRun("run-sql-cursor-safe", 4);
    const reader = stream!.getReader();
    const decoder = new TextDecoder();

    await vi.waitFor(() => expect(getRunEventsSince).toHaveBeenCalledTimes(1));
    await vi.advanceTimersByTimeAsync(SQL_SUBSCRIPTION_RETRY_BASE_MS);

    const chunks: string[] = [];
    for (let i = 0; i < 2; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    expect(getRunEventsSince).toHaveBeenNthCalledWith(
      1,
      "run-sql-cursor-safe",
      4,
    );
    expect(getRunEventsSince).toHaveBeenNthCalledWith(
      2,
      "run-sql-cursor-safe",
      4,
    );
    expect(chunks.join("")).toContain(
      '"text":"cursor-safe","seq":4,"eventId":"run-sql-cursor-safe:4"',
    );
  });

  it("fails a SQL reconnect instead of skipping a persisted event sequence", async () => {
    const capture = vi.fn();
    const unregister = registerErrorCaptureProvider(
      "run-manager-sql-sequence-gap-test",
      capture,
    );
    vi.mocked(getRunEventsSince)
      .mockClear()
      .mockResolvedValue([
        {
          seq: 4,
          eventData: JSON.stringify({ type: "text", text: "last contiguous" }),
        },
        { seq: 6, eventData: JSON.stringify({ type: "done" }) },
      ]);

    try {
      const stream = subscribeToRun("run-sql-sequence-gap", 4);
      const reader = stream!.getReader();
      const decoder = new TextDecoder();
      const chunks: string[] = [];
      while (true) {
        const next = await reader.read();
        if (next.done) break;
        chunks.push(decoder.decode(next.value));
      }

      const output = chunks.join("");
      expect(output).toContain(
        '"text":"last contiguous","seq":4,"eventId":"run-sql-sequence-gap:4"',
      );
      expect(output).toContain('"errorCode":"run_subscription_poll_failed"');
      expect(output).not.toContain('"type":"done","seq":6');
      expect(getRunEventsSince).toHaveBeenCalledExactlyOnceWith(
        "run-sql-sequence-gap",
        4,
      );
      expect(capture).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "SqlRunEventIntegrityError",
          message:
            "Run run-sql-sequence-gap event sequence gap: expected 5, received 6",
        }),
        expect.objectContaining({
          tags: expect.objectContaining({
            phase: "sql-subscription-poll",
            consecutiveFailures: "1",
          }),
          extra: expect.objectContaining({
            runId: "run-sql-sequence-gap",
            fromSeq: 4,
            lastSeq: 5,
          }),
        }),
      );
    } finally {
      unregister();
    }
  });

  it("fails a SQL subscription loudly after bounded consecutive polling failures", async () => {
    const capture = vi.fn();
    const unregister = registerErrorCaptureProvider(
      "run-manager-sql-subscription-test",
      capture,
    );
    vi.mocked(getRunEventsSince)
      .mockClear()
      .mockRejectedValue(new Error("database unavailable"));

    try {
      const stream = subscribeToRun("run-sql-persistent-failure", 4);
      const reader = stream!.getReader();
      const decoder = new TextDecoder();
      const chunks: string[] = [];

      const first = await reader.read();
      if (!first.done) chunks.push(decoder.decode(first.value));
      await vi.waitFor(() =>
        expect(getRunEventsSince).toHaveBeenCalledTimes(1),
      );
      await vi.advanceTimersByTimeAsync(
        SQL_SUBSCRIPTION_RETRY_BASE_MS +
          SQL_SUBSCRIPTION_RETRY_BASE_MS * 2 +
          SQL_SUBSCRIPTION_RETRY_BASE_MS * 4,
      );

      for (let i = 0; i < 3; i++) {
        const next = await reader.read();
        if (next.done) break;
        chunks.push(decoder.decode(next.value));
      }

      expect(getRunEventsSince).toHaveBeenCalledTimes(
        SQL_SUBSCRIPTION_MAX_CONSECUTIVE_FAILURES,
      );
      expect(chunks.join("")).toContain(
        '"errorCode":"run_subscription_poll_failed"',
      );
      expect(chunks.join("")).toContain('"recoverable":true');
      const failure = chunks
        .join("")
        .split("data: ")
        .map((chunk) => chunk.split("\n", 1)[0])
        .map((chunk) => {
          try {
            return JSON.parse(chunk) as Record<string, unknown>;
          } catch {
            return null;
          }
        })
        .find((event) => event?.errorCode === "run_subscription_poll_failed");
      expect(failure).toEqual(
        expect.not.objectContaining({ seq: expect.anything() }),
      );
      expect(failure).toEqual(
        expect.not.objectContaining({ eventId: expect.anything() }),
      );
      expect(capture).toHaveBeenCalledWith(
        expect.any(Error),
        expect.objectContaining({
          tags: expect.objectContaining({
            phase: "sql-subscription-poll",
            consecutiveFailures: String(
              SQL_SUBSCRIPTION_MAX_CONSECUTIVE_FAILURES,
            ),
          }),
          extra: expect.objectContaining({
            runId: "run-sql-persistent-failure",
            fromSeq: 4,
            lastSeq: 4,
          }),
        }),
      );
    } finally {
      unregister();
    }
  });

  it("closes SQL subscriptions cleanly for aborted runs without terminal events", async () => {
    vi.mocked(getRunById).mockResolvedValue({
      id: "run-sql-aborted",
      threadId: "thread-sql-aborted",
      status: "aborted",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
    });
    vi.mocked(getRunEventsSince).mockResolvedValue([]);

    const stream = subscribeToRun("run-sql-aborted", 0);
    expect(stream).not.toBeNull();
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    expect(chunks.join("")).toContain(
      'data: {"type":"done","seq":0,"eventId":"run-sql-aborted:0"}',
    );
    expect(getRunEventsSince).toHaveBeenCalledWith("run-sql-aborted", 0);
  });

  it("synthesizes done for completed SQL runs missing terminal events", async () => {
    vi.mocked(getRunById).mockResolvedValue({
      id: "run-sql-completed",
      threadId: "thread-sql-completed",
      status: "completed",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
    });
    vi.mocked(getRunEventsSince).mockResolvedValue([]);

    const stream = subscribeToRun("run-sql-completed", 0);
    expect(stream).not.toBeNull();
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    expect(chunks.join("")).toContain(
      'data: {"type":"done","seq":0,"eventId":"run-sql-completed:0"}',
    );
  });

  it("preserves continuation boundaries for completed SQL runs", async () => {
    vi.mocked(getRunById).mockResolvedValue({
      id: "run-sql-continuation",
      threadId: "thread-sql-continuation",
      status: "completed",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
      terminalReason: "stream_ended",
    });
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(getLastTerminalRunEvent).mockResolvedValue(null);

    const stream = subscribeToRun("run-sql-continuation", 0);
    expect(stream).not.toBeNull();
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    const output = chunks.join("");
    expect(output).toContain(
      'data: {"type":"auto_continue","reason":"stream_ended","seq":0,"eventId":"run-sql-continuation:0"}',
    );
    expect(output).not.toContain('"type":"done"');
  });

  it("never reads a deferred handoff as done before its auto_continue is saved", async () => {
    // The deferred handoff flips the chunk to truncated inside onComplete; the
    // run manager saves its auto_continue only after onComplete returns.
    vi.mocked(getRunById).mockResolvedValue({
      id: "run-sql-deferred",
      threadId: "thread-sql-deferred",
      status: "truncated",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
      terminalReason: "background_continuation_dispatch_deferred",
    } as any);
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(getLastTerminalRunEvent).mockResolvedValue(null);

    const stream = subscribeToRun("run-sql-deferred", 0);
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    const output = chunks.join("");
    expect(output).toContain('"type":"auto_continue"');
    expect(output).not.toContain('"type":"done"');
  });

  it("re-emits auto_continue instead of done for a completed chunk-boundary SQL run", async () => {
    vi.mocked(getRunById).mockResolvedValue({
      id: "run-sql-chunk",
      threadId: "thread-sql-chunk",
      status: "completed",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
      terminalReason: "run_timeout",
    } as any);
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(getLastTerminalRunEvent).mockResolvedValue(null);

    const stream = subscribeToRun("run-sql-chunk", 0);
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    expect(chunks.join("")).toContain(
      'data: {"type":"auto_continue","reason":"run_timeout","seq":0,"eventId":"run-sql-chunk:0"}',
    );
    expect(chunks.join("")).not.toContain('"type":"done"');
  });

  it("re-emits auto_continue instead of done for an aborted no-progress SQL run", async () => {
    vi.mocked(getRunById).mockResolvedValue({
      id: "run-sql-aborted",
      threadId: "thread-sql-aborted",
      status: "aborted",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
      terminalReason: "aborted:no_progress",
    } as any);
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(getLastTerminalRunEvent).mockResolvedValue(null);

    const stream = subscribeToRun("run-sql-aborted", 0);
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    expect(chunks.join("")).toContain(
      'data: {"type":"auto_continue","reason":"no_progress","seq":0,"eventId":"run-sql-aborted:0"}',
    );
    expect(chunks.join("")).not.toContain('"type":"done"');
  });

  it("prefers the persisted terminal event over a synthesized one for an aborted SQL run", async () => {
    vi.mocked(getRunById).mockResolvedValue({
      id: "run-sql-aborted-real",
      threadId: "thread-sql-aborted-real",
      status: "aborted",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
      terminalReason: "aborted:user",
    } as any);
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(getLastTerminalRunEvent).mockResolvedValue({
      seq: 12,
      event: { type: "done", reason: "user" },
    });

    const stream = subscribeToRun("run-sql-aborted-real", 20);
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    expect(chunks.join("")).toContain(
      'data: {"type":"done","reason":"user","seq":12,"eventId":"run-sql-aborted-real:12"}',
    );
  });

  it("ignores a reserved checkpoint when reconnecting to an already-aborted SQL run", async () => {
    vi.mocked(getRunById).mockResolvedValue({
      id: "run-sql-aborted-checkpoint",
      threadId: "thread-sql-aborted-checkpoint",
      status: "aborted",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
      terminalReason: "aborted:user",
    } as any);
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(getLastTerminalRunEvent).mockResolvedValue({
      seq: CHECKPOINT_TERMINAL_EVENT_SEQ,
      event: { type: "auto_continue", reason: "run_timeout" },
    });

    const stream = subscribeToRun("run-sql-aborted-checkpoint", 0);
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    expect(chunks.join("")).toContain(
      'data: {"type":"done","seq":0,"eventId":"run-sql-aborted-checkpoint:0"}',
    );
    expect(chunks.join("")).not.toContain('"type":"auto_continue"');
  });

  it("waits for the real terminal event when an in-memory run has none buffered", async () => {
    const run = startRun(
      "run-memory-terminal-race",
      "thread-memory-terminal-race",
      async () => {},
      undefined,
      { softTimeoutMs: 0 },
    );
    await vi.waitFor(() => expect(run.status).not.toBe("running"));
    run.events.length = 0;

    const stream = subscribeToRun("run-memory-terminal-race", 0);
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];
    let closed = false;
    const pump = (async () => {
      while (true) {
        const next = await reader.read();
        if (next.done) {
          closed = true;
          return;
        }
        chunks.push(decoder.decode(next.value));
      }
    })();

    await vi.advanceTimersByTimeAsync(1_000);
    expect(closed).toBe(false);
    expect(chunks.join("")).not.toContain('"type":"done"');

    for (const notify of run.subscribers) {
      notify({ seq: 0, event: { type: "done" } });
    }
    await pump;
    expect(closed).toBe(true);
    expect(chunks.join("")).toContain(
      'data: {"type":"done","seq":0,"eventId":"run-memory-terminal-race:0"}',
    );
  });

  it("re-emits an in-memory terminal event when the cursor is past it", async () => {
    const run = startRun(
      "run-memory-past-cursor",
      "thread-memory-past-cursor",
      async () => {},
      undefined,
      { softTimeoutMs: 0 },
    );
    await run.finalized;
    expect(run.status).toBe("completed");
    expect(run.events).toEqual([
      { seq: 0, event: { type: "done", durationMs: 0 } },
    ]);

    const stream = subscribeToRun("run-memory-past-cursor", 1);
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    expect(chunks.join("")).toContain(
      'data: {"type":"done","durationMs":0,"seq":0,"eventId":"run-memory-past-cursor:0"}',
    );
  });

  it("retries instead of reporting a missing row when the terminal lookup fails", async () => {
    vi.mocked(getRunById).mockResolvedValue(null);
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(getLastTerminalRunEvent).mockRejectedValue(
      new Error("connection terminated unexpectedly"),
    );

    const stream = subscribeToRun("run-sql-terminal-lookup-failed", 0);
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];
    const pump = (async () => {
      while (true) {
        const next = await reader.read();
        if (next.done) return;
        chunks.push(decoder.decode(next.value));
      }
    })();

    await vi.advanceTimersByTimeAsync(1_000);
    await pump;

    const output = chunks.join("");
    expect(output).not.toContain(RUN_RECORD_MISSING_ERROR_CODE);
    expect(output).toContain(RUN_TERMINAL_LOOKUP_FAILED_ERROR_CODE);
  });

  it("fails loud when an in-memory run never emits its terminal event", async () => {
    const run = startRun(
      "run-memory-terminal-lost",
      "thread-memory-terminal-lost",
      async () => {},
      undefined,
      { softTimeoutMs: 0 },
    );
    await vi.waitFor(() => expect(run.status).not.toBe("running"));
    run.events.length = 0;

    const stream = subscribeToRun("run-memory-terminal-lost", 0);
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];
    const pump = (async () => {
      while (true) {
        const next = await reader.read();
        if (next.done) return;
        chunks.push(decoder.decode(next.value));
      }
    })();

    await vi.advanceTimersByTimeAsync(IN_MEMORY_TERMINAL_SETTLE_MS + 10);
    await pump;

    expect(chunks.join("")).toContain(UNKNOWN_RUN_STATUS_ERROR_CODE);
  });

  it("emits a terminal event when the run row is gone instead of closing silently", async () => {
    vi.mocked(getRunById).mockResolvedValue(null);
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(getLastTerminalRunEvent).mockResolvedValue(null);

    const stream = subscribeToRun("run-sql-missing-row", 0);
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    const output = chunks.join("");
    expect(output).toContain('"type":"error"');
    expect(output).toContain(RUN_RECORD_MISSING_ERROR_CODE);
  });

  it("keeps polling a not-yet-visible run row instead of ending the stream", async () => {
    // The run id is minted in the request handler and the events endpoint often
    // runs in another isolate, so the first status probe can precede the
    // producer's INSERT. That ordinary race must not end the turn.
    runStoreTestState.runRecordMissingGraceMs = 60_000;
    vi.mocked(getRunById).mockResolvedValue(null);
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(getLastTerminalRunEvent).mockResolvedValue(null);

    const stream = subscribeToRun("run-sql-not-yet-inserted", 0);
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];
    let closed = false;
    const pump = (async () => {
      while (true) {
        const next = await reader.read();
        if (next.done) {
          closed = true;
          return;
        }
        chunks.push(decoder.decode(next.value));
      }
    })();

    await vi.advanceTimersByTimeAsync(3_000);

    const output = chunks.join("");
    expect(closed).toBe(false);
    expect(output).not.toContain('"type":"error"');
    expect(output).not.toContain('"type":"done"');
    await reader.cancel();
    await pump;
  });

  it("replays a pruned run's real terminal event rather than a missing-row error", async () => {
    vi.mocked(getRunById).mockResolvedValue(null);
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(getLastTerminalRunEvent).mockResolvedValue({
      seq: 5,
      event: { type: "done" },
    });

    const stream = subscribeToRun("run-sql-missing-row-with-event", 9);
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    expect(chunks.join("")).toContain(
      'data: {"type":"done","seq":5,"eventId":"run-sql-missing-row-with-event:5"}',
    );
  });

  it("emits a terminal event for an unrecognized non-running status", async () => {
    vi.mocked(getRunById).mockResolvedValue({
      id: "run-sql-unknown-status",
      threadId: "thread-sql-unknown-status",
      status: "some_future_status",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
      terminalReason: null,
    } as any);
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(getLastTerminalRunEvent).mockResolvedValue(null);

    const stream = subscribeToRun("run-sql-unknown-status", 0);
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    const output = chunks.join("");
    expect(output).toContain('"type":"error"');
    expect(output).toContain(UNKNOWN_RUN_STATUS_ERROR_CODE);
  });

  it("re-emits the run's real terminal event when the subscriber cursor is past it", async () => {
    vi.mocked(getRunById).mockResolvedValue({
      id: "run-sql-past-cursor",
      threadId: "thread-sql-past-cursor",
      status: "completed",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
      terminalReason: "auto_continue",
    } as any);
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(getLastTerminalRunEvent).mockResolvedValue({
      seq: 7,
      event: { type: "auto_continue", reason: "no_progress" },
    });

    const stream = subscribeToRun("run-sql-past-cursor", 9);
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    expect(chunks.join("")).toContain(
      'data: {"type":"auto_continue","reason":"no_progress","seq":7,"eventId":"run-sql-past-cursor:7"}',
    );
  });

  it("preserves SQL lookup failures instead of reporting an empty thread", async () => {
    vi.mocked(getRunByThread).mockRejectedValueOnce(
      new Error("database unavailable"),
    );

    await expect(
      getActiveRunForThreadAsync("thread-unreadable"),
    ).rejects.toThrow("database unavailable");
  });

  it("returns recently-completed SQL runs from /runs/active so reconnect can replay them", async () => {
    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-recent-completed",
      threadId: "thread-recent",
      status: "completed",
      startedAt: Date.now() - 1000,
      heartbeatAt: Date.now() - 1000,
      completedAt: Date.now() - 500,
      lastProgressAt: Date.now() - 800,
    });

    const result = await getActiveRunForThreadAsync("thread-recent");

    expect(result).toMatchObject({
      runId: "run-recent-completed",
      threadId: "thread-recent",
      turnId: "run-recent-completed",
      status: "completed",
      heartbeatAt: expect.any(Number),
      inFlight: false,
    });
    expect(getRunByThread).toHaveBeenCalledWith("thread-recent", {
      includeTerminal: true,
    });
  });

  it("returns recent user-aborted SQL runs with their abort reason", async () => {
    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-recent-aborted",
      threadId: "thread-aborted",
      status: "aborted",
      startedAt: Date.now() - 1_000,
      heartbeatAt: Date.now() - 1_000,
      completedAt: Date.now() - 500,
      lastProgressAt: Date.now() - 800,
      terminalReason: "aborted:user",
    });

    const result = await getActiveRunForThreadAsync("thread-aborted");

    expect(result).toMatchObject({
      runId: "run-recent-aborted",
      status: "aborted",
      terminalReason: "aborted:user",
      inFlight: false,
    });
  });

  it("resolves a duplicate-submission marker to the live accepted SQL run", async () => {
    vi.mocked(getRunByThread)
      .mockResolvedValueOnce({
        id: "run-duplicate-request",
        threadId: "thread-duplicate",
        status: "aborted",
        startedAt: Date.now(),
        heartbeatAt: Date.now(),
        completedAt: Date.now(),
        lastProgressAt: null,
        terminalReason: "aborted:duplicate_submission",
      })
      .mockResolvedValueOnce({
        id: "run-accepted-live",
        threadId: "thread-duplicate",
        status: "running",
        startedAt: Date.now() - 1_000,
        heartbeatAt: Date.now(),
        completedAt: null,
        lastProgressAt: Date.now(),
      });

    const result = await getActiveRunForThreadAsync("thread-duplicate");

    expect(result).toMatchObject({
      runId: "run-accepted-live",
      status: "running",
      inFlight: true,
    });
  });

  it("reaps a stale accepted live run found behind a duplicate-submission marker", async () => {
    const now = Date.now();
    vi.mocked(getRunByThread)
      .mockResolvedValueOnce({
        id: "run-duplicate-stale-live",
        threadId: "thread-duplicate-stale-live",
        turnId: "turn-duplicate-stale-live",
        status: "aborted",
        startedAt: now,
        heartbeatAt: now,
        completedAt: now,
        lastProgressAt: null,
        terminalReason: "aborted:duplicate_submission",
      })
      .mockResolvedValueOnce({
        id: "run-accepted-stale-live",
        threadId: "thread-duplicate-stale-live",
        turnId: "turn-accepted-stale-live",
        status: "running",
        startedAt: now - 100_000,
        heartbeatAt: now - 95_000,
        completedAt: null,
        lastProgressAt: now - 95_000,
        dispatchMode: "background-processing",
      });
    vi.mocked(reapIfStale).mockResolvedValueOnce(true);

    const result = await getActiveRunForThreadAsync(
      "thread-duplicate-stale-live",
    );

    expect(result).toBeNull();
    expect(reapIfStale).toHaveBeenCalledWith("run-accepted-stale-live");
  });

  it("leaves a deferred accepted background run for redispatch behind a duplicate marker", async () => {
    const now = Date.now();
    const heartbeatAt = now - 30_000;
    vi.mocked(getRunByThread)
      .mockResolvedValueOnce({
        id: "run-duplicate-deferred",
        threadId: "thread-duplicate-deferred",
        turnId: "turn-duplicate-deferred",
        status: "aborted",
        startedAt: now,
        heartbeatAt: now,
        completedAt: now,
        lastProgressAt: null,
        terminalReason: "aborted:duplicate_submission",
      })
      .mockResolvedValueOnce({
        id: "run-accepted-deferred",
        threadId: "thread-duplicate-deferred",
        turnId: "turn-accepted-deferred",
        status: "running",
        startedAt: now - 30_000,
        heartbeatAt,
        completedAt: null,
        lastProgressAt: heartbeatAt,
        dispatchMode: "background",
      });
    vi.mocked(reapIfStale).mockResolvedValueOnce(false);

    const result = await getActiveRunForThreadAsync(
      "thread-duplicate-deferred",
    );

    expect(reapUnclaimedBackgroundRun).not.toHaveBeenCalled();
    expect(reapIfStale).toHaveBeenCalledWith("run-accepted-deferred");
    expect(result).toMatchObject({
      runId: "run-accepted-deferred",
      status: "running",
      inFlight: true,
      heartbeatAt,
      dispatchMode: "background",
      awaitingRedispatch: true,
    });
  });

  it("skips a duplicate-submission marker when no accepted run is live", async () => {
    const now = Date.now();
    const duplicateMarker = {
      id: "run-duplicate-request-terminal",
      threadId: "thread-duplicate-terminal",
      turnId: "turn-duplicate-terminal",
      status: "aborted",
      startedAt: now,
      heartbeatAt: now,
      completedAt: now,
      lastProgressAt: null,
      errorCode: null,
      abortReason: "duplicate_submission",
      dispatchMode: "foreground",
      terminalReason: "aborted:duplicate_submission",
      diagStage: null,
    };
    vi.mocked(getRunByThread)
      .mockResolvedValueOnce({
        id: duplicateMarker.id,
        threadId: duplicateMarker.threadId,
        turnId: duplicateMarker.turnId,
        status: duplicateMarker.status,
        startedAt: duplicateMarker.startedAt,
        heartbeatAt: duplicateMarker.heartbeatAt,
        completedAt: duplicateMarker.completedAt,
        lastProgressAt: duplicateMarker.lastProgressAt,
        terminalReason: duplicateMarker.terminalReason,
      })
      .mockResolvedValueOnce(null);
    vi.mocked(listRunsForThread).mockResolvedValue([duplicateMarker]);

    await expect(
      getActiveRunForThreadAsync("thread-duplicate-terminal"),
    ).resolves.toBeNull();
  });

  it.each([
    { acceptedStatus: "completed", wireStatus: "completed" },
    { acceptedStatus: "errored", wireStatus: "errored" },
    { acceptedStatus: "aborted", wireStatus: "aborted" },
    { acceptedStatus: "truncated", wireStatus: "completed" },
  ] as const)(
    "resolves a duplicate-submission marker to its recent accepted $acceptedStatus run",
    async ({ acceptedStatus, wireStatus }) => {
      const now = Date.now();
      const duplicateMarker = {
        id: "run-duplicate-request-terminal",
        threadId: "thread-duplicate-terminal",
        turnId: "turn-duplicate-terminal",
        status: "aborted",
        startedAt: now,
        heartbeatAt: now,
        completedAt: now,
        lastProgressAt: null,
        errorCode: null,
        abortReason: "duplicate_submission",
        dispatchMode: "foreground",
        terminalReason: "aborted:duplicate_submission",
        diagStage: null,
      };
      const acceptedRun = {
        id: "run-accepted-terminal",
        threadId: "thread-duplicate-terminal",
        turnId: "turn-accepted",
        status: acceptedStatus,
        startedAt: now - 1_000,
        heartbeatAt: now - 1_000,
        completedAt: now - 500,
        lastProgressAt: now - 800,
        errorCode: null,
        abortReason: null,
        dispatchMode: "foreground",
        terminalReason:
          acceptedStatus === "aborted"
            ? "aborted:user"
            : acceptedStatus === "truncated"
              ? "run_timeout"
              : null,
        diagStage: null,
      };
      const turnAbortMarker = {
        id: "turn-abort-marker",
        threadId: "thread-duplicate-terminal",
        turnId: "turn-accepted",
        status: "aborted",
        startedAt: now - 500,
        heartbeatAt: now - 500,
        completedAt: now - 500,
        lastProgressAt: null,
        dispatchMode: "turn-abort",
        terminalReason: "aborted:user",
      };
      vi.mocked(getRunByThread)
        .mockResolvedValueOnce({
          id: duplicateMarker.id,
          threadId: duplicateMarker.threadId,
          turnId: duplicateMarker.turnId,
          status: duplicateMarker.status,
          startedAt: duplicateMarker.startedAt,
          heartbeatAt: duplicateMarker.heartbeatAt,
          completedAt: duplicateMarker.completedAt,
          lastProgressAt: duplicateMarker.lastProgressAt,
          terminalReason: duplicateMarker.terminalReason,
        })
        .mockResolvedValueOnce(null);
      vi.mocked(listRunsForThread).mockResolvedValue([
        duplicateMarker,
        turnAbortMarker,
        acceptedRun,
      ]);

      const result = await getActiveRunForThreadAsync(
        "thread-duplicate-terminal",
      );

      expect(result).toMatchObject({
        runId: "run-accepted-terminal",
        threadId: "thread-duplicate-terminal",
        turnId: "turn-accepted",
        status: wireStatus,
        inFlight: false,
        terminalReason: acceptedRun.terminalReason,
      });
      expect(result?.runId).not.toBe("run-duplicate-request-terminal");
      expect(listRunsForThread).toHaveBeenCalledWith(
        "thread-duplicate-terminal",
        { limit: 50 },
      );
    },
  );

  it("does not reconnect an accepted run beyond the terminal window after a duplicate marker", async () => {
    const now = Date.now();
    const duplicateMarker = {
      id: "run-duplicate-request-stale",
      threadId: "thread-duplicate-stale",
      turnId: "turn-duplicate-stale",
      status: "aborted",
      startedAt: now,
      heartbeatAt: now,
      completedAt: now,
      lastProgressAt: null,
      errorCode: null,
      abortReason: "duplicate_submission",
      dispatchMode: "foreground",
      terminalReason: "aborted:duplicate_submission",
      diagStage: null,
    };
    const acceptedRun = {
      id: "run-accepted-stale",
      threadId: "thread-duplicate-stale",
      turnId: "turn-accepted-stale",
      status: "completed",
      startedAt: now - TERMINAL_RUN_RECONNECT_WINDOW_MS - 60_000,
      heartbeatAt: now - TERMINAL_RUN_RECONNECT_WINDOW_MS - 60_000,
      completedAt: now - TERMINAL_RUN_RECONNECT_WINDOW_MS - 60_000,
      lastProgressAt: null,
      errorCode: null,
      abortReason: null,
      dispatchMode: "foreground",
      terminalReason: null,
      diagStage: null,
    };
    vi.mocked(getRunByThread)
      .mockResolvedValueOnce({
        id: duplicateMarker.id,
        threadId: duplicateMarker.threadId,
        turnId: duplicateMarker.turnId,
        status: duplicateMarker.status,
        startedAt: duplicateMarker.startedAt,
        heartbeatAt: duplicateMarker.heartbeatAt,
        completedAt: duplicateMarker.completedAt,
        lastProgressAt: duplicateMarker.lastProgressAt,
        terminalReason: duplicateMarker.terminalReason,
      })
      .mockResolvedValueOnce(null);
    vi.mocked(listRunsForThread).mockResolvedValue([
      duplicateMarker,
      acceptedRun,
    ]);

    await expect(
      getActiveRunForThreadAsync("thread-duplicate-stale"),
    ).resolves.toBeNull();
  });

  it("surfaces a truncated SQL run on /runs/active, reported with the legacy wire status", async () => {
    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-recent-truncated",
      threadId: "thread-truncated",
      status: "truncated",
      startedAt: Date.now() - 1000,
      heartbeatAt: Date.now() - 1000,
      completedAt: Date.now() - 500,
      lastProgressAt: Date.now() - 800,
      terminalReason: "run_timeout",
    });

    const result = await getActiveRunForThreadAsync("thread-truncated");

    expect(result).toMatchObject({
      runId: "run-recent-truncated",
      status: "completed",
      terminalReason: "run_timeout",
    });
  });

  it("ignores stale terminal runs older than the reconnect window", async () => {
    const completedAt = Date.now() - TERMINAL_RUN_RECONNECT_WINDOW_MS - 60_000;
    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-old-completed",
      threadId: "thread-old",
      status: "completed",
      startedAt: completedAt - 5_000,
      heartbeatAt: null,
      completedAt,
      lastProgressAt: null,
    });

    const result = await getActiveRunForThreadAsync("thread-old");

    expect(result).toBeNull();
  });

  it("keeps terminal replay available beyond the durable client watchdog", async () => {
    const {
      SSE_DURABLE_NO_PROGRESS_TIMEOUT_MS,
      SSE_IN_FLIGHT_WORK_TIMEOUT_MS,
    } = await import("../client/sse-event-processor.js");

    expect(TERMINAL_RUN_RECONNECT_WINDOW_MS).toBeGreaterThan(
      SSE_DURABLE_NO_PROGRESS_TIMEOUT_MS,
    );
    expect(TERMINAL_RUN_RECONNECT_WINDOW_MS).toBeGreaterThan(
      SSE_IN_FLIGHT_WORK_TIMEOUT_MS,
    );
  });

  it("uses completed_at (not started_at) for the reconnect window so long-running tasks are still reachable", async () => {
    const startedAt = Date.now() - TERMINAL_RUN_RECONNECT_WINDOW_MS - 120_000;
    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-long-then-recent-complete",
      threadId: "thread-long",
      status: "completed",
      startedAt,
      heartbeatAt: Date.now() - 5_000,
      completedAt: Date.now() - 2_000,
      lastProgressAt: Date.now() - 5_000,
    });

    const result = await getActiveRunForThreadAsync("thread-long");

    expect(result).toMatchObject({
      runId: "run-long-then-recent-complete",
      status: "completed",
    });
  });

  it("falls back to heartbeat_at when completed_at is missing on legacy rows", async () => {
    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-legacy-no-completed-at",
      threadId: "thread-legacy",
      status: "errored",
      startedAt: Date.now() - TERMINAL_RUN_RECONNECT_WINDOW_MS - 120_000,
      heartbeatAt: Date.now() - 3_000,
      completedAt: null,
      lastProgressAt: null,
    });

    const result = await getActiveRunForThreadAsync("thread-legacy");

    expect(result).toMatchObject({
      runId: "run-legacy-no-completed-at",
      status: "errored",
    });
  });

  it("returns recently-errored SQL runs so the client can reconnect to the synthesized error", async () => {
    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-recent-errored",
      threadId: "thread-errored",
      status: "errored",
      startedAt: Date.now() - 1000,
      heartbeatAt: null,
      completedAt: Date.now() - 500,
      lastProgressAt: null,
    });

    const result = await getActiveRunForThreadAsync("thread-errored");

    expect(result).toMatchObject({
      runId: "run-recent-errored",
      status: "errored",
      inFlight: false,
    });
  });

  it("enriches in-memory active runs with SQL dispatch metadata", async () => {
    const run = startRun(
      "run-mem-background",
      "thread-mem-background",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
    );
    vi.mocked(getRunByThread).mockResolvedValueOnce({
      id: "run-mem-background",
      threadId: "thread-mem-background",
      status: "running",
      startedAt: Date.now() - 5_000,
      heartbeatAt: Date.now() - 1_000,
      completedAt: null,
      lastProgressAt: Date.now() - 1_000,
      dispatchMode: "background-processing",
      terminalReason: null,
      diagStage: '{"stage":"worker_started","at":1}',
    });

    const result = await getActiveRunForThreadAsync("thread-mem-background");

    expect(result).toMatchObject({
      runId: "run-mem-background",
      status: "running",
      inFlight: true,
      dispatchMode: "background-processing",
      terminalReason: null,
      diagStage: '{"stage":"worker_started","at":1}',
    });
    abortRun(run.runId, "test");
  });

  it("prefers terminal SQL truth over a stale in-memory running buffer", async () => {
    const run = startRun(
      "run-mem-terminal",
      "thread-mem-terminal",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
    );
    vi.mocked(getRunByThread).mockResolvedValueOnce({
      id: "run-mem-terminal",
      threadId: "thread-mem-terminal",
      status: "completed",
      startedAt: Date.now() - 120_000,
      heartbeatAt: Date.now() - 5_000,
      completedAt: Date.now() - 2_000,
      lastProgressAt: Date.now() - 3_000,
      dispatchMode: "background-processing",
      terminalReason: "done",
      diagStage: '{"stage":"completed","at":1}',
    });

    const result = await getActiveRunForThreadAsync("thread-mem-terminal");

    expect(result).toMatchObject({
      runId: "run-mem-terminal",
      status: "completed",
      inFlight: false,
      dispatchMode: "background-processing",
      terminalReason: "done",
    });
    abortRun(run.runId, "test");
  });

  it("prefers a terminal in-memory run while its SQL status write is pending", async () => {
    const run = startRun(
      "run-sql-status-pending",
      "thread-sql-status-pending",
      async () => {},
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(run.status).toBe("completed");

    vi.mocked(getRunByThread).mockResolvedValueOnce({
      id: "run-sql-status-pending",
      threadId: "thread-sql-status-pending",
      status: "running",
      startedAt: run.startedAt,
      heartbeatAt: run.startedAt,
      completedAt: null,
      lastProgressAt: null,
      dispatchMode: null,
      terminalReason: null,
      diagStage: null,
    });

    const result = await getActiveRunForThreadAsync(
      "thread-sql-status-pending",
    );

    expect(result).toMatchObject({
      runId: "run-sql-status-pending",
      status: "completed",
    });
  });

  it("finds a newer continuation when the previous run still looks running in SQL", async () => {
    const run = startRun(
      "run-stale-sql-with-successor",
      "thread-stale-sql-with-successor",
      async () => {},
      undefined,
      { turnId: "turn-stale-sql-with-successor" },
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(run.status).toBe("completed");

    vi.mocked(getRunByThread)
      .mockResolvedValueOnce({
        id: "run-stale-sql-with-successor",
        threadId: "thread-stale-sql-with-successor",
        turnId: "turn-stale-sql-with-successor",
        status: "running",
        startedAt: run.startedAt,
        heartbeatAt: run.startedAt,
        completedAt: null,
        lastProgressAt: null,
      })
      .mockResolvedValueOnce({
        id: "run-continuation-successor",
        threadId: "thread-stale-sql-with-successor",
        turnId: "turn-stale-sql-with-successor",
        status: "running",
        startedAt: run.startedAt + 1,
        heartbeatAt: run.startedAt + 1,
        completedAt: null,
        lastProgressAt: run.startedAt + 1,
      });

    const result = await getActiveRunForThreadAsync(
      "thread-stale-sql-with-successor",
    );

    expect(result).toMatchObject({
      runId: "run-continuation-successor",
      status: "running",
      turnId: "turn-stale-sql-with-successor",
    });
  });

  it("keeps the accepted in-memory run authoritative over a duplicate-submission marker", async () => {
    const turnId = "turn-in-memory-duplicate-marker";
    const run = startRun(
      "run-in-memory-accepted",
      "thread-in-memory-duplicate-marker",
      async () => {},
      undefined,
      { turnId },
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(run.status).toBe("completed");

    const duplicateMarker = {
      id: "run-in-memory-duplicate-marker",
      threadId: "thread-in-memory-duplicate-marker",
      turnId,
      status: "aborted",
      startedAt: run.startedAt + 1,
      heartbeatAt: Date.now(),
      completedAt: Date.now(),
      lastProgressAt: null,
      terminalReason: "aborted:duplicate_submission",
    };
    vi.mocked(getRunByThread)
      .mockResolvedValueOnce(duplicateMarker)
      .mockResolvedValueOnce(duplicateMarker);

    const result = await getActiveRunForThreadAsync(
      "thread-in-memory-duplicate-marker",
    );

    expect(result).toMatchObject({
      runId: run.runId,
      status: "completed",
      turnId,
      inFlight: false,
    });
    expect(result).not.toHaveProperty("successorOfRunId");
    expect(result?.runId).not.toBe("run-in-memory-duplicate-marker");
  });

  it("finds a newer same-turn successor behind a duplicate-submission marker", async () => {
    const turnId = "turn-successor-behind-duplicate-marker";
    const threadId = "thread-successor-behind-duplicate-marker";
    const run = startRun(
      "run-successor-source",
      threadId,
      async () => {},
      undefined,
      { turnId },
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(run.status).toBe("completed");

    const duplicateMarker = {
      id: "run-duplicate-after-successor",
      threadId,
      turnId,
      status: "aborted",
      startedAt: run.startedAt + 2,
      heartbeatAt: run.startedAt + 2,
      completedAt: run.startedAt + 2,
      lastProgressAt: null,
      terminalReason: "aborted:duplicate_submission",
    };
    const acceptedSuccessor = {
      id: "run-accepted-same-turn-successor",
      threadId,
      turnId,
      status: "running",
      startedAt: run.startedAt + 1,
      heartbeatAt: Date.now(),
      completedAt: null,
      lastProgressAt: Date.now(),
      terminalReason: null,
      inFlightSince: Date.now(),
    };
    vi.mocked(getRunByThread)
      .mockResolvedValueOnce({
        id: run.runId,
        threadId,
        turnId,
        status: "running",
        startedAt: run.startedAt,
        heartbeatAt: run.startedAt,
        completedAt: null,
        lastProgressAt: null,
      })
      .mockResolvedValueOnce(duplicateMarker);
    vi.mocked(listRunsForThread).mockResolvedValue([
      duplicateMarker,
      acceptedSuccessor,
    ]);

    const result = await getActiveRunForThreadAsync(threadId);

    expect(result).toMatchObject({
      runId: acceptedSuccessor.id,
      threadId,
      turnId,
      status: "running",
      inFlight: true,
      successorOfRunId: run.runId,
      hasInFlightWork: true,
    });
    expect(listRunsForThread).toHaveBeenCalledWith(threadId, { limit: 50 });
  });

  it("does not treat a turn-abort marker as a same-turn successor", async () => {
    const threadId = "thread-turn-abort-successor-marker";
    const turnId = "turn-turn-abort-successor-marker";
    const run = startRun(
      "run-turn-abort-successor-source",
      threadId,
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 10, turnId },
    );

    await vi.advanceTimersByTimeAsync(11);
    expect(run.status).toBe("completed");

    vi.mocked(getRunByThread)
      .mockResolvedValueOnce({
        id: run.runId,
        threadId,
        turnId,
        status: "running",
        startedAt: run.startedAt,
        heartbeatAt: run.startedAt,
        completedAt: null,
        lastProgressAt: null,
      })
      .mockResolvedValueOnce({
        id: "turn-abort-marker",
        threadId,
        turnId,
        status: "aborted",
        startedAt: run.startedAt + 1,
        heartbeatAt: run.startedAt + 1,
        completedAt: run.startedAt + 1,
        lastProgressAt: null,
        dispatchMode: "turn-abort",
        terminalReason: "aborted:user",
      });

    const result = await getActiveRunForThreadAsync(threadId);

    expect(result).toMatchObject({
      runId: run.runId,
      status: "completed",
      turnId,
    });
    expect(result).not.toHaveProperty("successorOfRunId");
  });

  it("propagates run snapshot lookup failures instead of returning in-memory status", async () => {
    const run = startRun(
      "run-snapshot-lookup-error",
      "thread-snapshot-lookup-error",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 10, turnId: "turn-snapshot-lookup-error" },
    );

    await vi.advanceTimersByTimeAsync(11);
    vi.mocked(getRunByThread).mockRejectedValueOnce(
      new Error("SQL lookup unavailable"),
    );

    await expect(
      getActiveRunForThreadAsync("thread-snapshot-lookup-error"),
    ).rejects.toThrow("SQL lookup unavailable");
    abortRun(run.runId, "test");
  });

  it("propagates same-turn successor lookup failures", async () => {
    const run = startRun(
      "run-successor-lookup-error",
      "thread-successor-lookup-error",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 10, turnId: "turn-successor-lookup-error" },
    );

    await vi.advanceTimersByTimeAsync(11);
    vi.mocked(getRunByThread)
      .mockResolvedValueOnce({
        id: run.runId,
        threadId: "thread-successor-lookup-error",
        turnId: "turn-successor-lookup-error",
        status: "running",
        startedAt: run.startedAt,
        heartbeatAt: run.startedAt,
        completedAt: null,
        lastProgressAt: null,
      })
      .mockRejectedValueOnce(new Error("Successor lookup unavailable"));

    await expect(
      getActiveRunForThreadAsync("thread-successor-lookup-error"),
    ).rejects.toThrow("Successor lookup unavailable");
    abortRun(run.runId, "test");
  });

  it("FIX 1: prefers a newer running successor over a stale in-memory chunk-terminal run for the same turn", async () => {
    const run = startRun(
      "run-fix1-chunk0",
      "thread-fix1-successor",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 10, turnId: "turn-fix1" },
    );

    await vi.advanceTimersByTimeAsync(11);
    expect(run.status).toBe("completed");

    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-fix1-successor",
      threadId: "thread-fix1-successor",
      turnId: "turn-fix1",
      status: "running",
      startedAt: run.startedAt + 1_000,
      heartbeatAt: Date.now(),
      completedAt: null,
      lastProgressAt: Date.now(),
      dispatchMode: "background",
      terminalReason: null,
      diagStage: null,
    });

    const result = await getActiveRunForThreadAsync("thread-fix1-successor");

    expect(result).toMatchObject({
      runId: "run-fix1-successor",
      status: "running",
      dispatchMode: "background",
      awaitingRedispatch: true,
    });
  });

  it("returns a completed same-turn successor that finished before the status poll", async () => {
    const run = startRun(
      "run-terminal-successor-source",
      "thread-terminal-successor",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 10, turnId: "turn-terminal-successor" },
    );

    await vi.advanceTimersByTimeAsync(11);
    expect(run.status).toBe("completed");

    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-terminal-successor-child",
      threadId: "thread-terminal-successor",
      turnId: "turn-terminal-successor",
      status: "completed",
      startedAt: run.startedAt + 1_000,
      heartbeatAt: Date.now(),
      completedAt: Date.now(),
      lastProgressAt: Date.now(),
      dispatchMode: "background",
      terminalReason: "done",
    });

    const result = await getActiveRunForThreadAsync(
      "thread-terminal-successor",
    );

    expect(result).toMatchObject({
      runId: "run-terminal-successor-child",
      status: "completed",
      inFlight: false,
      successorOfRunId: "run-terminal-successor-source",
      terminalReason: "done",
      awaitingRedispatch: false,
    });
    abortRun(run.runId, "test");
  });

  it("normalizes a truncated same-turn successor to the legacy wire status", async () => {
    const run = startRun(
      "run-truncated-successor-source",
      "thread-truncated-successor",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 10, turnId: "turn-truncated-successor" },
    );

    await vi.advanceTimersByTimeAsync(11);
    expect(run.status).toBe("completed");

    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-truncated-successor-child",
      threadId: "thread-truncated-successor",
      turnId: "turn-truncated-successor",
      status: "truncated",
      startedAt: run.startedAt + 1_000,
      heartbeatAt: Date.now(),
      completedAt: Date.now(),
      lastProgressAt: Date.now(),
      dispatchMode: "background",
      terminalReason: "run_timeout",
    });

    const result = await getActiveRunForThreadAsync(
      "thread-truncated-successor",
    );

    expect(result).toMatchObject({
      runId: "run-truncated-successor-child",
      status: "completed",
      inFlight: false,
      successorOfRunId: "run-truncated-successor-source",
      terminalReason: "run_timeout",
      awaitingRedispatch: false,
    });
    abortRun(run.runId, "test");
  });

  it("marks an unclaimed same-turn in-memory successor as awaiting redispatch", async () => {
    const run = startRun(
      "run-deferred-successor-source",
      "thread-deferred-successor",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 10, turnId: "turn-deferred-successor" },
    );

    await vi.advanceTimersByTimeAsync(11);
    expect(run.status).toBe("completed");

    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-deferred-successor-child",
      threadId: "thread-deferred-successor",
      turnId: "turn-deferred-successor",
      status: "running",
      startedAt: run.startedAt + 1_000,
      heartbeatAt: Date.now() - 1_000,
      completedAt: null,
      lastProgressAt: null,
      dispatchMode: "background",
      terminalReason: null,
    });

    const result = await getActiveRunForThreadAsync(
      "thread-deferred-successor",
    );

    expect(result).toMatchObject({
      runId: "run-deferred-successor-child",
      status: "running",
      dispatchMode: "background",
      awaitingRedispatch: true,
    });
    abortRun(run.runId, "test");
  });

  it("FIX 1: falls back to the stale in-memory terminal status when no successor exists yet", async () => {
    const run = startRun(
      "run-fix1-nosucc",
      "thread-fix1-nosucc",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 10, turnId: "turn-fix1-nosucc" },
    );
    await vi.advanceTimersByTimeAsync(11);
    expect(run.status).toBe("completed");

    vi.mocked(getRunByThread).mockResolvedValue(null);

    const result = await getActiveRunForThreadAsync("thread-fix1-nosucc");
    expect(result).toMatchObject({
      runId: "run-fix1-nosucc",
      status: "completed",
    });
  });

  it("FIX 1: does not adopt a newer run on the same thread that belongs to a DIFFERENT turn", async () => {
    const run = startRun(
      "run-fix1-diffturn",
      "thread-fix1-diffturn",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 10, turnId: "turn-fix1-A" },
    );
    await vi.advanceTimersByTimeAsync(11);
    expect(run.status).toBe("completed");

    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-fix1-unrelated",
      threadId: "thread-fix1-diffturn",
      turnId: "turn-fix1-B",
      status: "running",
      startedAt: run.startedAt + 1_000,
      heartbeatAt: Date.now(),
      completedAt: null,
      lastProgressAt: Date.now(),
      dispatchMode: null,
      terminalReason: null,
      diagStage: null,
    });

    const result = await getActiveRunForThreadAsync("thread-fix1-diffturn");
    expect(result).toMatchObject({
      runId: "run-fix1-diffturn",
      status: "completed",
    });
  });

  it("reaps an unclaimed-stale background run PAST the redispatch bound (202 acked, worker never started, no recovery left)", async () => {
    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-unclaimed",
      threadId: "thread-unclaimed",
      status: "running",
      startedAt: Date.now() - (5 * 60_000 + 30_000), // past the 5-min bound
      heartbeatAt: Date.now() - 30_000,
      completedAt: null,
      lastProgressAt: null,
      dispatchMode: "background",
      diagStage: null,
    });
    vi.mocked(reapUnclaimedBackgroundRun).mockResolvedValueOnce(true);
    vi.mocked(reapIfStale).mockClear();

    const result = await getActiveRunForThreadAsync("thread-unclaimed");

    expect(result).toBeNull();
    expect(reapUnclaimedBackgroundRun).toHaveBeenCalledWith("run-unclaimed");
    expect(reapIfStale).not.toHaveBeenCalled();
  });

  it("captures an unclaimed-run reap failure while returning the current running snapshot", async () => {
    const provider = vi.fn(() => "evt_unclaimed_reap_failure");
    const unregister = registerErrorCaptureProvider(
      "run-manager-unclaimed-reap-failure-test",
      provider,
    );
    const reapError = new Error("unclaimed reap transaction failed");
    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-unclaimed-reap-failure",
      threadId: "thread-unclaimed-reap-failure",
      status: "running",
      startedAt: Date.now() - (5 * 60_000 + 30_000),
      heartbeatAt: Date.now() - 30_000,
      completedAt: null,
      lastProgressAt: null,
      dispatchMode: "background",
      diagStage: null,
    });
    vi.mocked(reapUnclaimedBackgroundRun).mockRejectedValueOnce(reapError);
    const staleReapError = new Error("stale reap transaction failed");
    vi.mocked(reapIfStale).mockRejectedValueOnce(staleReapError);

    try {
      const result = await getActiveRunForThreadAsync(
        "thread-unclaimed-reap-failure",
      );

      expect(result).toMatchObject({
        runId: "run-unclaimed-reap-failure",
        status: "running",
        reapFailed: true,
      });
      expect(provider).toHaveBeenCalledWith(
        reapError,
        expect.objectContaining({
          tags: expect.objectContaining({
            source: "agent-run-manager",
            phase: "unclaimed-background-reap",
          }),
          extra: expect.objectContaining({
            runId: "run-unclaimed-reap-failure",
            threadId: "thread-unclaimed-reap-failure",
          }),
        }),
      );
      expect(provider).toHaveBeenCalledWith(
        staleReapError,
        expect.objectContaining({
          tags: expect.objectContaining({
            source: "agent-run-manager",
            phase: "stale-run-reap",
          }),
          extra: expect.objectContaining({
            runId: "run-unclaimed-reap-failure",
            threadId: "thread-unclaimed-reap-failure",
          }),
        }),
      );
    } finally {
      unregister();
    }
  });

  it("does NOT reap a deferred background successor while still WITHIN the redispatch bound — leaves it for the sweep", async () => {
    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-deferred",
      threadId: "thread-deferred",
      status: "running",
      startedAt: Date.now() - 30_000, // within the 5-min bound
      heartbeatAt: Date.now() - 30_000,
      completedAt: null,
      lastProgressAt: null,
      dispatchMode: "background",
      diagStage: null,
    });
    vi.mocked(reapUnclaimedBackgroundRun).mockClear();
    vi.mocked(reapIfStale).mockResolvedValueOnce(false);

    const result = await getActiveRunForThreadAsync("thread-deferred");

    expect(reapUnclaimedBackgroundRun).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      runId: "run-deferred",
      status: "running",
      dispatchMode: "background",
      awaitingRedispatch: true,
    });
  });

  it("does NOT attempt unclaimed recovery for a claimed (background-processing) run", async () => {
    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-processing",
      threadId: "thread-processing",
      status: "running",
      startedAt: Date.now() - 5_000,
      heartbeatAt: Date.now() - 1_000,
      completedAt: null,
      lastProgressAt: Date.now() - 1_000,
      dispatchMode: "background-processing",
      diagStage: '{"stage":"worker_started","at":1}',
    });
    vi.mocked(reapUnclaimedBackgroundRun).mockClear();

    const result = await getActiveRunForThreadAsync("thread-processing");

    expect(reapUnclaimedBackgroundRun).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      runId: "run-processing",
      status: "running",
      dispatchMode: "background-processing",
      diagStage: '{"stage":"worker_started","at":1}',
      awaitingRedispatch: false,
    });
  });

  it("surfaces hasInFlightWork: true from the SQL fallback path when in_flight_since is set", async () => {
    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-in-flight",
      threadId: "thread-in-flight",
      status: "running",
      startedAt: Date.now() - 5_000,
      heartbeatAt: Date.now() - 95_000, // stale heartbeat, exactly the bug scenario
      completedAt: null,
      lastProgressAt: Date.now() - 95_000,
      dispatchMode: "background-processing",
      diagStage: null,
      inFlightSince: Date.now() - 5_000,
    } as any);
    vi.mocked(reapIfStale).mockResolvedValueOnce(false);

    const result = await getActiveRunForThreadAsync("thread-in-flight");

    expect(result).toMatchObject({
      runId: "run-in-flight",
      status: "running",
      hasInFlightWork: true,
    });
  });

  it("surfaces hasInFlightWork: false from the SQL fallback path when in_flight_since is not set", async () => {
    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-idle",
      threadId: "thread-idle",
      status: "running",
      startedAt: Date.now() - 5_000,
      heartbeatAt: Date.now() - 1_000,
      completedAt: null,
      lastProgressAt: Date.now() - 1_000,
      dispatchMode: "background-processing",
      diagStage: null,
      inFlightSince: null,
    } as any);
    vi.mocked(reapIfStale).mockResolvedValueOnce(false);

    const result = await getActiveRunForThreadAsync("thread-idle");

    expect(result).toMatchObject({
      runId: "run-idle",
      status: "running",
      hasInFlightWork: false,
    });
  });

  it("surfaces hasInFlightWork: false for a terminal run — no live work can still be in flight", async () => {
    vi.mocked(getRunByThread).mockResolvedValue({
      id: "run-terminal",
      threadId: "thread-terminal",
      status: "completed",
      startedAt: Date.now() - 10_000,
      heartbeatAt: Date.now() - 2_000,
      completedAt: Date.now() - 1_000,
      lastProgressAt: Date.now() - 2_000,
      dispatchMode: null,
      diagStage: null,
      inFlightSince: Date.now() - 2_000, // stale marker from before completion
    } as any);

    const result = await getActiveRunForThreadAsync("thread-terminal");

    expect(result).toMatchObject({
      runId: "run-terminal",
      status: "completed",
      hasInFlightWork: false,
    });
  });

  it("synthesizes a friendly stale-run error for errored SQL runs missing terminal events and heals SQL", async () => {
    vi.mocked(getRunById).mockResolvedValue({
      id: "run-sql-errored",
      threadId: "thread-sql-errored",
      status: "errored",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
    });
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(getLastTerminalRunEvent).mockResolvedValue(null);
    vi.mocked(ensureTerminalRunEvent).mockClear();

    const stream = subscribeToRun("run-sql-errored", 0);
    expect(stream).not.toBeNull();
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    const output = chunks.join("");
    expect(output).toContain('"type":"error"');
    expect(output).toContain('"errorCode":"stale_run"');
    expect(output).toContain('"recoverable":true');
    expect(ensureTerminalRunEvent).toHaveBeenCalledWith(
      "run-sql-errored",
      expect.objectContaining({ errorCode: "stale_run" }),
    );
  });

  it("replays the real Connection error. instead of inventing stale_run on reconnect", async () => {
    vi.mocked(getRunById).mockResolvedValue({
      id: "run-connection-error",
      threadId: "thread-connection-error",
      status: "errored",
      startedAt: Date.now(),
      errorCode: "unknown",
      errorDetail: "Connection error.",
    });
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(getLastTerminalRunEvent).mockResolvedValue({
      seq: 2,
      event: { type: "error", error: "Connection error." },
    });
    vi.mocked(ensureTerminalRunEvent).mockClear();

    const stream = subscribeToRun("run-connection-error", 3);
    expect(stream).not.toBeNull();
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    const output = chunks.join("");
    expect(output).toContain('"error":"Connection error."');
    expect(output).not.toContain('"errorCode":"stale_run"');
    expect(output).not.toContain("heartbeat stopped");
    expect(ensureTerminalRunEvent).not.toHaveBeenCalled();
  });

  it("uses row error_detail when the terminal event row is missing", async () => {
    vi.mocked(getRunById).mockResolvedValue({
      id: "run-row-detail",
      threadId: "thread-row-detail",
      status: "errored",
      startedAt: Date.now(),
      errorCode: "unknown",
      errorDetail: "Connection error.",
    });
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(getLastTerminalRunEvent).mockResolvedValue(null);
    vi.mocked(ensureTerminalRunEvent).mockClear();

    const stream = subscribeToRun("run-row-detail", 0);
    expect(stream).not.toBeNull();
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    const output = chunks.join("");
    expect(output).toContain('"error":"Connection error."');
    expect(output).not.toContain('"errorCode":"stale_run"');
    expect(ensureTerminalRunEvent).toHaveBeenCalledWith(
      "run-row-detail",
      expect.objectContaining({
        type: "error",
        error: "Connection error.",
      }),
    );
  });

  it("still streams the synthesized stale-run error when persistence to SQL fails", async () => {
    vi.mocked(getRunById).mockResolvedValue({
      id: "run-sql-errored-persist-fail",
      threadId: "thread-persist-fail",
      status: "errored",
      startedAt: Date.now(),
      errorCode: null,
      errorDetail: null,
    });
    vi.mocked(getRunEventsSince).mockResolvedValue([]);
    vi.mocked(getLastTerminalRunEvent).mockResolvedValue(null);
    vi.mocked(ensureTerminalRunEvent).mockRejectedValueOnce(
      new Error("DB unavailable"),
    );

    const stream = subscribeToRun("run-sql-errored-persist-fail", 0);
    expect(stream).not.toBeNull();
    const reader = stream!.getReader();
    const decoder = new TextDecoder();
    const chunks: string[] = [];

    for (let i = 0; i < 5; i++) {
      const next = await reader.read();
      if (next.done) break;
      chunks.push(decoder.decode(next.value));
    }

    const output = chunks.join("");
    expect(output).toContain('"errorCode":"stale_run"');
  });

  it("self-aborts and does not overwrite status when the SQL row is no longer running", async () => {
    vi.mocked(getRunAbortState).mockResolvedValue({
      aborted: false,
      status: "errored",
    });

    let abortFired = false;
    const run = startRun(
      "run-zombie-reap",
      "thread-zombie-reap",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => {
            abortFired = true;
            resolve();
          });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.advanceTimersByTimeAsync(3001);

    expect(abortFired).toBe(true);
    expect(run.abortReason).toBe("displaced");
  });

  it("does not treat its own terminal status write as displacement", async () => {
    vi.mocked(updateRunStatusIfRunning).mockImplementationOnce(async () => {
      vi.mocked(getRunAbortState).mockResolvedValue({
        aborted: false,
        status: "completed",
      });
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      return true;
    });

    const run = startRun(
      "run-own-terminal",
      "thread-own-terminal",
      async () => {},
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.advanceTimersByTimeAsync(6_000);
    await run.finalized;

    expect(run.status).toBe("completed");
    expect(run.abortReason).toBeUndefined();
  });

  it("detects displacement while onComplete is pending", async () => {
    const completionStarted = Promise.withResolvers<void>();
    const completion = Promise.withResolvers<void>();
    const run = startRun(
      "run-displaced-during-completion",
      "thread-displaced-during-completion",
      async () => {},
      async () => {
        completionStarted.resolve();
        await completion.promise;
      },
      { softTimeoutMs: 0 },
    );

    await completionStarted.promise;
    vi.mocked(getRunAbortState).mockResolvedValue({
      aborted: false,
      status: "completed",
    });
    await vi.advanceTimersByTimeAsync(3001);

    expect(run.abortReason).toBe("displaced");

    completion.resolve();
    await run.finalized;
    expect(markRunAborted).toHaveBeenCalledWith(
      "run-displaced-during-completion",
      "displaced",
    );
  });

  it("uses the atomic abort write so a reaped row is not overwritten", async () => {
    vi.mocked(updateRunStatusIfRunning).mockResolvedValue(false);
    vi.mocked(getRunAbortState).mockResolvedValue({
      aborted: false,
      status: "errored",
    });
    vi.mocked(getRunStatus).mockResolvedValue("errored");
    vi.mocked(markRunAborted).mockResolvedValueOnce(false);

    const run = startRun(
      "run-no-clobber",
      "thread-no-clobber",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve());
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.advanceTimersByTimeAsync(3001);
    await run.finalized;
    expect(markRunAborted).toHaveBeenCalledWith("run-no-clobber", "displaced");
    expect(updateRunStatusIfRunning).not.toHaveBeenCalled();
    expect(updateRunStatus).not.toHaveBeenCalledWith(
      "run-no-clobber",
      expect.anything(),
    );
  });

  it("keeps running to completion when a background abort-state poll fails", async () => {
    vi.mocked(getRunAbortState)
      .mockResolvedValueOnce({ aborted: false, status: "running" })
      .mockRejectedValue(new Error("read timeout"));

    let abortFired = false;
    const run = startRun(
      "run-abort-check-unreadable",
      "thread-abort-check-unreadable",
      async (send, signal) => {
        signal.addEventListener("abort", () => {
          abortFired = true;
        });
        await new Promise<void>((resolve) => setTimeout(resolve, 120_000));
        send({ type: "done" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await vi.advanceTimersByTimeAsync(60_000);
    expect(abortFired).toBe(false);
    expect(run.status).toBe("running");

    await vi.advanceTimersByTimeAsync(61_000);
    expect(abortFired).toBe(false);
    expect(run.status).toBe("completed");
    expect(run.abortReason).toBeUndefined();
  });

  it("chains event persistence so inserts commit in seq order", async () => {
    const persistOrder: number[] = [];
    let resolveSeq0!: () => void;
    const seq0Barrier = new Promise<void>((r) => {
      resolveSeq0 = r;
    });

    vi.mocked(insertRunEvent).mockImplementation(async (_runId, seq) => {
      if (seq === 0) {
        await seq0Barrier;
      }
      persistOrder.push(seq);
    });

    const run = startRun(
      "run-persist-order",
      "thread-persist-order",
      async (send) => {
        send({ type: "text", text: "first" });
        send({ type: "text", text: "second" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add(() => {});

    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(persistOrder).not.toContain(1);

    resolveSeq0();
    await vi.waitFor(() => expect(persistOrder).toContain(1));

    expect(persistOrder.indexOf(0)).toBeLessThan(persistOrder.indexOf(1));
  });

  it("delivers a reconnecting subscriber the event whose persistence was pending", async () => {
    let releasePersistence!: () => void;
    let markWriteStarted!: () => void;
    const writeStarted = new Promise<void>((resolve) => {
      markWriteStarted = resolve;
    });
    const persistenceGate = new Promise<void>((resolve) => {
      releasePersistence = resolve;
    });
    vi.mocked(insertRunEvent).mockImplementationOnce(async () => {
      markWriteStarted();
      await persistenceGate;
    });

    const run = startRun(
      "run-reconnect-during-persistence",
      "thread-reconnect-during-persistence",
      async (send) => {
        await send({ type: "text", text: "durable before publish" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    await writeStarted;
    expect(run.events).toEqual([]);

    const reader = subscribeToRun(
      "run-reconnect-during-persistence",
      0,
    )!.getReader();
    await reader.read();
    const nextEvent = reader.read();
    releasePersistence();
    const delivered = await nextEvent;
    expect(delivered.done).toBe(false);
    const data = new TextDecoder().decode(delivered.value);
    expect(data).toContain('"seq":0');
    expect(data).toContain('"eventId":"run-reconnect-during-persistence:0"');
    expect(data).toContain('"text":"durable before publish"');

    await run.finalized;
    await reader.cancel();
  });

  it("delivers a persisted event when a reconnect lands before live publication", async () => {
    let releasePersistence!: () => void;
    let markWriteStarted!: () => void;
    const writeStarted = new Promise<void>((resolve) => {
      markWriteStarted = resolve;
    });
    const persistenceGate = new Promise<void>((resolve) => {
      releasePersistence = resolve;
    });
    const persisted = Promise.withResolvers<void>();
    vi.mocked(insertRunEvent).mockImplementationOnce(async () => {
      markWriteStarted();
      await persistenceGate;
      persisted.resolve();
    });

    const run = startRun(
      "run-reconnect-after-persist-before-publish",
      "thread-reconnect-after-persist-before-publish",
      async (send) => {
        await send({ type: "text", text: "persisted before reconnect" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    await writeStarted;

    releasePersistence();
    await persisted.promise;
    expect(run.events).toEqual([]);

    const reader = subscribeToRun(
      "run-reconnect-after-persist-before-publish",
      0,
    )!.getReader();
    const ping = await reader.read();
    expect(new TextDecoder().decode(ping.value)).toContain(": ping ");
    const delivered = await reader.read();

    expect(delivered.done).toBe(false);
    const data = new TextDecoder().decode(delivered.value);
    expect(data).toContain('"seq":0');
    expect(data).toContain(
      '"eventId":"run-reconnect-after-persist-before-publish:0"',
    );
    expect(data).toContain('"text":"persisted before reconnect"');

    await run.finalized;
    await reader.cancel();
  });

  it("does not advance a reconnect cursor before the event is durably retried", async () => {
    let startRunFn!: () => void;
    let startSecondSend!: () => void;
    let markFirstEventPublished!: () => void;
    let markFirstWriteStarted!: () => void;
    let rejectFirstWrite!: (error: Error) => void;
    let markRetryWriteStarted!: () => void;
    let releaseRetryWrite!: () => void;
    const runGate = new Promise<void>((resolve) => {
      startRunFn = resolve;
    });
    const secondSendGate = new Promise<void>((resolve) => {
      startSecondSend = resolve;
    });
    const firstEventPublished = new Promise<void>((resolve) => {
      markFirstEventPublished = resolve;
    });
    const firstWriteStarted = new Promise<void>((resolve) => {
      markFirstWriteStarted = resolve;
    });
    const retryWriteGate = new Promise<void>((resolve) => {
      releaseRetryWrite = resolve;
    });
    const retryWriteStarted = new Promise<void>((resolve) => {
      markRetryWriteStarted = resolve;
    });
    let secondEventWriteAttempts = 0;
    vi.mocked(insertRunEvent).mockImplementation(async (_runId, seq) => {
      if (seq !== 1) return;
      if (secondEventWriteAttempts++ === 0) {
        markFirstWriteStarted();
        await new Promise<void>((_resolve, reject) => {
          rejectFirstWrite = reject;
        });
        return;
      }
      markRetryWriteStarted();
      await retryWriteGate;
    });

    const run = startRun(
      "run-reconnect-write-retry",
      "thread-reconnect-write-retry",
      async (send) => {
        await runGate;
        await send({ type: "text", text: "first durable event" });
        await secondSendGate;
        await send({ type: "text", text: "retried second event" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    const liveEvents: Array<{ seq: number; type: string }> = [];
    run.subscribers.add((event) => {
      liveEvents.push({ seq: event.seq, type: event.event.type });
      if (event.seq === 0) markFirstEventPublished();
    });
    startRunFn();
    await firstEventPublished;

    startSecondSend();
    await firstWriteStarted;
    expect(liveEvents).toEqual([{ seq: 0, type: "text" }]);
    rejectFirstWrite(new Error("temporary event write failure"));
    await retryWriteStarted;
    expect(liveEvents).toEqual([{ seq: 0, type: "text" }]);

    const reader = subscribeToRun("run-reconnect-write-retry", 1)!.getReader();
    const decoder = new TextDecoder();
    const initialPing = await reader.read();
    expect(initialPing.done).toBe(false);
    expect(decoder.decode(initialPing.value)).toContain(": ping ");
    const nextEvent = reader.read();
    releaseRetryWrite();
    const delivered = await nextEvent;

    expect(delivered.done).toBe(false);
    const data = decoder.decode(delivered.value);
    expect(data).toContain('"seq":1');
    expect(data).toContain('"eventId":"run-reconnect-write-retry:1"');
    expect(data).toContain('"text":"retried second event"');

    await run.finalized;
    await reader.cancel();
    expect(liveEvents.filter(({ seq }) => seq === 1)).toEqual([
      { seq: 1, type: "text" },
    ]);
  });

  it("replays persisted progress when a reconnect cursor falls behind", async () => {
    let releaseSecondWrite!: () => void;
    let markSecondWriteStarted!: () => void;
    const secondWriteStarted = new Promise<void>((resolve) => {
      markSecondWriteStarted = resolve;
    });
    const secondWriteGate = new Promise<void>((resolve) => {
      releaseSecondWrite = resolve;
    });
    vi.mocked(insertRunEvent).mockImplementation(async (_runId, seq) => {
      if (seq === 1) {
        markSecondWriteStarted();
        await secondWriteGate;
      }
    });

    const run = startRun(
      "run-reconnect-behind-persisted-progress",
      "thread-reconnect-behind-persisted-progress",
      async (send) => {
        await send({ type: "text", text: "first persisted event" });
        await send({ type: "text", text: "second pending event" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    await secondWriteStarted;
    expect(run.events).toEqual([
      { seq: 0, event: { type: "text", text: "first persisted event" } },
    ]);

    const reader = subscribeToRun(
      "run-reconnect-behind-persisted-progress",
      0,
    )!.getReader();
    const decoder = new TextDecoder();
    const readEvent = async () => {
      while (true) {
        const next = await reader.read();
        if (next.done) throw new Error("Run stream closed before its event");
        const chunk = decoder.decode(next.value);
        if (chunk.includes("data: ")) return chunk;
      }
    };

    const first = await readEvent();
    expect(first).toContain('"seq":0');
    expect(first).toContain('"text":"first persisted event"');
    const secondEvent = readEvent();
    releaseSecondWrite();
    const second = await secondEvent;
    expect(second).toContain('"seq":1');
    expect(second).toContain('"text":"second pending event"');

    await run.finalized;
    await reader.cancel();
  });

  it("batches events queued behind a write without persisting past a tool event", async () => {
    let releaseToolStart!: () => void;
    const toolStartBarrier = new Promise<void>((resolve) => {
      releaseToolStart = resolve;
    });
    const durableOrder: number[] = [];
    vi.mocked(insertRunEvent).mockImplementation(async (_runId, seq, data) => {
      if (JSON.parse(String(data)).type === "tool_start") {
        await toolStartBarrier;
      }
      durableOrder.push(seq);
    });
    vi.mocked(insertRunEvents).mockClear();

    const run = startRun(
      "run-persist-batch",
      "thread-persist-batch",
      async (send) => {
        send({ type: "tool_start", id: "t1", tool: "write", input: {} });
        send({ type: "text", text: "a" });
        send({ type: "text", text: "b" });
        send({ type: "text", text: "c" });
        send({ type: "tool_done", id: "t1", tool: "write", result: "ok" });
        send({ type: "text", text: "d" });
        send({ type: "text", text: "e" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add(() => {});

    releaseToolStart();
    await vi.waitFor(() => expect(durableOrder).toContain(6));

    expect(durableOrder.slice(0, 7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(
      vi
        .mocked(insertRunEvents)
        .mock.calls.map(([, events]) => events.map(({ seq }) => seq)),
    ).toEqual([
      [1, 2, 3],
      [5, 6],
    ]);
  });

  it("does not publish a batch whose persistence failed", async () => {
    const persistenceError = new Error("batch event was not persisted");
    const priorInsertRunEvents = vi
      .mocked(insertRunEvents)
      .getMockImplementation();
    vi.mocked(insertRunEvents).mockImplementation(async () => {
      throw persistenceError;
    });
    const published: AgentChatEvent[] = [];

    try {
      const run = startRun(
        "run-batch-persistence-failed",
        "thread-batch-persistence-failed",
        async (send) => {
          send({ type: "text", text: "not persisted" });
        },
        undefined,
        { softTimeoutMs: 0 },
      );
      run.subscribers.add(({ event }) => published.push(event));

      await expect(run.finalized).rejects.toThrow(
        "batch event was not persisted",
      );
      expect(published).not.toContainEqual({
        type: "text",
        text: "not persisted",
      });
      expect(run.events).not.toContainEqual({
        seq: 0,
        event: { type: "text", text: "not persisted" },
      });
    } finally {
      if (priorInsertRunEvents) {
        vi.mocked(insertRunEvents).mockImplementation(priorInsertRunEvents);
      }
    }
  });

  it("rejects later events and flushes after terminal batch persistence fails", async () => {
    const terminalEventError = new AgentRunEventNotPersistedError(
      "run-batch-terminal",
      0,
      true,
    );
    const priorInsertRunEvents = vi
      .mocked(insertRunEvents)
      .getMockImplementation();
    vi.mocked(insertRunEvents).mockClear();
    vi.mocked(insertRunEvents).mockRejectedValue(terminalEventError);
    const published: AgentChatEvent[] = [];
    const publicationErrors: unknown[] = [];
    let markFirstPublicationRejected!: () => void;
    let releaseSecondPublication!: () => void;
    const firstPublicationRejected = new Promise<void>((resolve) => {
      markFirstPublicationRejected = resolve;
    });
    const secondPublicationAllowed = new Promise<void>((resolve) => {
      releaseSecondPublication = resolve;
    });

    try {
      const run = startRun(
        "run-batch-terminal",
        "thread-batch-terminal",
        async (send) => {
          try {
            await send({ type: "text", text: "not persisted" });
          } catch (error) {
            publicationErrors.push(error);
          }
          markFirstPublicationRejected();
          await secondPublicationAllowed;
          try {
            await send({ type: "text", text: "also not persisted" });
          } catch (error) {
            publicationErrors.push(error);
          }
        },
        undefined,
        { softTimeoutMs: 0 },
      );
      run.subscribers.add(({ event }) => published.push(event));

      await firstPublicationRejected;
      await expect(run.flushEvents?.()).rejects.toBe(terminalEventError);
      releaseSecondPublication();
      await expect(run.finalized).rejects.toBe(terminalEventError);
      expect(insertRunEvents).toHaveBeenCalledTimes(1);
      expect(publicationErrors).toEqual([
        terminalEventError,
        terminalEventError,
      ]);
      expect(published).not.toContainEqual({
        type: "text",
        text: "not persisted",
      });
      expect(published).not.toContainEqual({
        type: "text",
        text: "also not persisted",
      });
      await expect(run.flushEvents?.()).rejects.toBe(terminalEventError);
    } finally {
      if (priorInsertRunEvents) {
        vi.mocked(insertRunEvents).mockImplementation(priorInsertRunEvents);
      }
    }
  });

  it("keeps events emitted during an in-flight batch in a later durable write", async () => {
    let markFirstWriteStarted!: () => void;
    let markSecondEventQueued!: () => void;
    let markSecondWriteStarted!: () => void;
    let releaseFirstWrite!: () => void;
    let releaseSecondWrite!: () => void;
    const firstWriteStarted = new Promise<void>((resolve) => {
      markFirstWriteStarted = resolve;
    });
    const secondEventQueued = new Promise<void>((resolve) => {
      markSecondEventQueued = resolve;
    });
    const secondWriteStarted = new Promise<void>((resolve) => {
      markSecondWriteStarted = resolve;
    });
    const firstWriteGate = new Promise<void>((resolve) => {
      releaseFirstWrite = resolve;
    });
    const secondWriteGate = new Promise<void>((resolve) => {
      releaseSecondWrite = resolve;
    });
    const writeBatches: number[][] = [];
    const durableOrder: number[] = [];
    const publishedOrder: number[] = [];
    vi.mocked(insertRunEvents).mockClear();
    vi.mocked(insertRunEvents).mockImplementationOnce(
      async (_runId, events) => {
        const batch = events.map(({ seq }) => seq);
        writeBatches.push(batch);
        markFirstWriteStarted();
        await firstWriteGate;
        durableOrder.push(...batch);
      },
    );
    vi.mocked(insertRunEvents).mockImplementationOnce(
      async (_runId, events) => {
        const batch = events.map(({ seq }) => seq);
        writeBatches.push(batch);
        markSecondWriteStarted();
        await secondWriteGate;
        durableOrder.push(...batch);
      },
    );

    const run = startRun(
      "run-batch-write-snapshot",
      "thread-batch-write-snapshot",
      async (send) => {
        const firstEvent = send({ type: "text", text: "first" });
        await firstWriteStarted;
        const secondEvent = send({ type: "text", text: "second" });
        markSecondEventQueued();
        await Promise.all([firstEvent, secondEvent]);
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    run.subscribers.add((event) => publishedOrder.push(event.seq));

    try {
      await firstWriteStarted;
      await secondEventQueued;
      expect(writeBatches).toEqual([[0]]);
      expect(publishedOrder).toEqual([]);

      releaseFirstWrite();
      await secondWriteStarted;
      expect(durableOrder).toEqual([0]);
      expect(publishedOrder).toEqual([0]);
      expect(writeBatches).toEqual([[0], [1]]);

      releaseSecondWrite();
      await run.finalized;
    } finally {
      releaseFirstWrite();
      releaseSecondWrite();
    }

    expect(durableOrder).toEqual([0, 1]);
    expect(publishedOrder.slice(0, 2)).toEqual([0, 1]);
    expect(writeBatches).toEqual([[0], [1]]);
  });

  it("completes private text and UI tool responses without an unwanted continuation", async () => {
    for (const kind of ["text", "ui"] as const) {
      const runId = `run-private-completion-${kind}`;
      let completionBoundary: boolean | undefined;
      let completionEvents: RunEvent[] = [];
      const run = startRun(
        runId,
        `thread-${runId}`,
        async (send) => {
          await send({
            type: "tool_start",
            tool: "read",
            input: {},
            omitFromPersistedHistory: true,
          });
          await send({
            type: "tool_done",
            tool: "read",
            input: {},
            result: "private result",
            ...(kind === "ui"
              ? { chatUI: { renderer: "core.inline-extension" } }
              : {}),
          });
          if (kind === "text")
            await send({ type: "text", text: "private final answer" });
        },
        (completionRun) => {
          completionBoundary =
            endsAfterToolResultWithoutAssistantFinal(completionRun);
          completionEvents = completionRun.events;
        },
        { softTimeoutMs: 0 },
      );
      await run.finalized;
      expect(endsAfterToolResultWithoutAssistantFinal(run)).toBe(false);
      expect(completionBoundary).toBe(false);
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        runId,
        "completed",
        expect.objectContaining({ terminalReason: "done" }),
      );
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        runId,
        expect.any(String),
        expect.objectContaining({ terminalReason: "done" }),
      );
      expect(
        run.events
          .map(({ event }) => event)
          .filter((event) => event.type === "text"),
      ).toEqual(
        kind === "text" ? [{ type: "text", text: "private final answer" }] : [],
      );
      expect(JSON.stringify(run.events)).not.toContain("private result");
      expect(
        completionEvents
          .map(({ event }) => event)
          .filter((event) => event.type === "text"),
      ).toEqual(
        kind === "text"
          ? [{ type: "text", text: "", omitFromPersistedHistory: true }]
          : [],
      );
      expect(
        run.events.some(({ event }) => event.type === "auto_continue"),
      ).toBe(false);
    }
  });

  it("does not auto-continue a turn whose explicitly private reply was blanked in retained events", async () => {
    const runId = "run-private-written-final";
    const run = startRun(
      runId,
      `thread-${runId}`,
      async (send) => {
        await send({
          type: "tool_done",
          id: "call-1",
          tool: "manage-gmail-draft",
          input: {},
          result: "private draft saved",
          completedSideEffect: true,
          omitFromPersistedHistory: true,
        });
        await send({
          type: "text",
          text: "Your draft is saved.",
          omitFromPersistedHistory: true,
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    await run.finalized;
    expect(run.status).toBe("completed");
    expect(JSON.stringify(run.events)).not.toContain("Your draft is saved.");
    expect(endsAfterToolResultWithoutAssistantFinal(run)).toBe(false);
    expect(
      updateRunStatusIfRunning.mock.calls.some(
        ([id, status]) => id === runId && status === "truncated",
      ),
    ).toBe(false);
  });

  it("auto-continues a private turn that ends after a completed side-effect tool with empty text", async () => {
    const runId = "run-private-empty-final";
    const run = startRun(
      runId,
      `thread-${runId}`,
      async (send) => {
        await send({
          type: "tool_start",
          id: "call-1",
          tool: "manage-gmail-draft",
          input: {},
          omitFromPersistedHistory: true,
        });
        await send({
          type: "tool_done",
          id: "call-1",
          tool: "manage-gmail-draft",
          input: {},
          result: "private draft saved",
          completedSideEffect: true,
          omitFromPersistedHistory: true,
        });
        await send({
          type: "text",
          text: "",
          omitFromPersistedHistory: true,
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    await run.finalized;
    expect(run.status).toBe("completed");
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(runId, "truncated", {
      terminalReason: "stream_ended",
    });
    expect(
      updateRunStatusIfRunning.mock.calls.some(
        ([id, status]) => id === runId && status === "completed",
      ),
    ).toBe(false);
    expect(
      run.events.some(
        ({ event }) =>
          event.type === "auto_continue" && event.reason === "stream_ended",
      ),
    ).toBe(true);
    expect(setRunError).not.toHaveBeenCalled();
  });

  it("keeps a real framework error code and safe user message on a private run instead of Private content omitted", async () => {
    for (const [code, expectedMessage] of [
      [
        "private_history_unrecoverable",
        "I stopped because this turn's private steps could not be safely resumed, so I could not confirm whether an earlier step already finished. Check what was saved before sending the request again.",
      ],
      [
        "tool_call_journal_unreadable",
        "I stopped because I could not read this turn's run ledger, so I could not tell which steps had already finished. Retrying would risk repeating a step that already completed. Please send the request again.",
      ],
      [
        "private_history_provenance_unavailable",
        "Private turn provenance is unavailable. Please send the request again.",
      ],
      [
        "write_tool_outcome_unknown",
        "I stopped before running a write action again because an earlier attempt may have already saved changes and I could not confirm the result. Check what was saved before retrying.",
      ],
    ] as const) {
      const runId = `run-private-real-error-code-${code}`;
      const run = startRun(
        runId,
        `thread-${runId}`,
        async (send) => {
          await send({
            type: "tool_start",
            tool: "read",
            input: {},
            omitFromPersistedHistory: true,
          });
          await send({
            type: "error",
            error: "private sentinel text",
            errorCode: code,
          });
        },
        undefined,
        { softTimeoutMs: 0 },
      );
      await run.finalized;
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        runId,
        expect.any(String),
        expect.objectContaining({ terminalReason: `error:${code}` }),
      );
      expect(setRunError).toHaveBeenCalledWith(runId, code, expectedMessage);
      expect(JSON.stringify(setRunError.mock.calls)).not.toContain(
        "private sentinel text",
      );
    }
  });

  it("continues after a failed private UI result or a later unfinished tool", async () => {
    for (const kind of ["failed-ui", "later-tool"] as const) {
      const runId = `run-private-unfinished-${kind}`;
      const run = startRun(
        runId,
        `thread-${runId}`,
        async (send) => {
          await send({
            type: "tool_done",
            tool: "render",
            input: {},
            result: "private",
            chatUI: { renderer: "core.inline-extension" },
            omitFromPersistedHistory: true,
            ...(kind === "failed-ui" ? { isError: true } : {}),
          });
          if (kind === "later-tool") {
            await send({
              type: "text",
              text: "private final before later tool",
            });
            await send({
              type: "tool_done",
              tool: "read",
              input: {},
              result: "private",
            });
          }
        },
        undefined,
        { softTimeoutMs: 0 },
      );
      await run.finalized;
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        runId,
        "truncated",
        { terminalReason: "stream_ended" },
      );
      expect(
        run.events.some(
          ({ event }) =>
            event.type === "auto_continue" && event.reason === "stream_ended",
        ),
      ).toBe(true);
    }
  });

  it("does not leak private persistence failures or error codes into diagnostics", async () => {
    const sentinel = "private-persistence-sentinel";
    const provider = vi.fn(() => "event-id");
    const unregister = registerErrorCaptureProvider(
      "private-persistence-test",
      provider,
    );
    const writes: string[] = [];
    let failOnce = true;
    try {
      const run = startRun(
        "run-private-persistence-failure",
        "thread-private-persistence-failure",
        async (send) => {
          await send({
            type: "tool_start",
            tool: "read",
            input: { sentinel },
            omitFromPersistedHistory: true,
          });
          await send({ type: "error", error: sentinel, errorCode: sentinel });
        },
        undefined,
        {
          softTimeoutMs: 0,
          persistEvent: async (write, metadata) => {
            writes.push(metadata.eventData);
            if (failOnce) {
              failOnce = false;
              throw new Error(sentinel);
            }
            await write();
          },
        },
      );
      await run.finalized;
      expect(provider).toHaveBeenCalled();
      expect(
        provider.mock.calls
          .map(
            ([error, context]) => `${error.message} ${JSON.stringify(context)}`,
          )
          .join(" "),
      ).not.toContain(sentinel);
      expect(writes.join(" ")).not.toContain(sentinel);
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        "run-private-persistence-failure",
        expect.any(String),
        expect.objectContaining({
          terminalReason: "error:private_content_omitted",
        }),
      );
      expect(setRunError).toHaveBeenCalledWith(
        "run-private-persistence-failure",
        "private_content_omitted",
        "Private content omitted",
      );
    } finally {
      unregister();
    }
  });

  it("keeps private run events live but omits them from batches and retained state", async () => {
    const body = "private-run-event-sentinel";
    let releaseRun!: () => void;
    const runBarrier = new Promise<void>((resolve) => {
      releaseRun = resolve;
    });
    vi.mocked(insertRunEvents).mockClear();

    const run = startRun(
      "run-private-event-cache",
      "thread-private-event-cache",
      async (send) => {
        await runBarrier;
        await send({
          type: "tool_input_start",
          id: "private-call",
          tool: "read-private-message",
          omitFromPersistedHistory: true,
        });
        await send({
          type: "text",
          text: `Summary: ${body}`,
          omitFromPersistedHistory: true,
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );
    const liveEvents: RunEvent[] = [];
    run.subscribers.add((event) => liveEvents.push(event));
    releaseRun();

    await run.finalized;

    expect(
      liveEvents.find(({ event }) => event.type === "text")?.event,
    ).toMatchObject({ type: "text", text: `Summary: ${body}` });
    expect(JSON.stringify(run.events)).not.toContain(body);
    const batchedEvents = vi
      .mocked(insertRunEvents)
      .mock.calls.flatMap(([, events]) =>
        events.map(({ eventData }) => eventData),
      );
    expect(batchedEvents.join("\n")).not.toContain(body);
    expect(batchedEvents).toContain(
      JSON.stringify({
        type: "text",
        omitFromPersistedHistory: true,
        text: "",
      }),
    );
  });

  it("omits private run failures from stored error details while preserving the live error", async () => {
    const body = "private-run-error-sentinel";
    const completionEvents: unknown[] = [];
    vi.mocked(setRunError).mockClear();
    const run = startRun(
      "run-private-error",
      "thread-private-error",
      async (send) => {
        await send({
          type: "tool_start",
          id: "private-call",
          tool: "read-private-message",
          input: { body },
          omitFromPersistedHistory: true,
        });
        throw new Error(`Private read failed: ${body}`);
      },
      async (completedRun) => {
        completionEvents.push(...completedRun.events);
      },
      { softTimeoutMs: 0 },
    );
    const liveEvents: RunEvent[] = [];
    run.subscribers.add((event) => liveEvents.push(event));

    await run.finalized;

    expect(
      liveEvents.find(({ event }) => event.type === "error")?.event,
    ).toMatchObject({
      type: "error",
      error: `Private read failed: ${body}`,
    });
    expect(JSON.stringify(run.events)).not.toContain(body);
    expect(JSON.stringify(completionEvents)).not.toContain(body);
    expect(JSON.stringify(completionEvents)).toContain(
      "Private content omitted",
    );
    expect(JSON.stringify(vi.mocked(setRunError).mock.calls)).not.toContain(
      body,
    );
    expect(vi.mocked(setRunError).mock.calls).toContainEqual([
      "run-private-error",
      "private_content_omitted",
      "Private content omitted",
    ]);
  });

  it("retries a failed sequence before persisting later events", async () => {
    const attempts: number[] = [];
    const durableOrder: number[] = [];
    let seq0Attempts = 0;
    const transientError = new Error("transient event persistence failure");

    vi.mocked(insertRunEvent).mockImplementation(async (_runId, seq) => {
      attempts.push(seq);
      if (seq === 0 && seq0Attempts++ === 0) {
        throw transientError;
      }
      durableOrder.push(seq);
    });

    const run = startRun(
      "run-persist-retry-order",
      "thread-persist-retry-order",
      async (send) => {
        send({ type: "text", text: "first" });
        send({ type: "text", text: "second" });
        send({ type: "done" });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    await run.finalized;

    expect(attempts).toEqual([0, 0, 1, 2]);
    expect(durableOrder).toEqual([0, 1, 2]);
    expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
      "run-persist-retry-order",
      "completed",
      expect.objectContaining({ terminalReason: "done" }),
    );
  });

  it.each(["done", "auto_continue"] as const)(
    "does not finalize %s after a permanent gap",
    async (terminalType) => {
      const attempts: number[] = [];
      const durableOrder: number[] = [];
      const permanentError = new Error("permanent event persistence failure");
      const onComplete = vi.fn();

      vi.mocked(insertRunEvent).mockImplementation(async (_runId, seq) => {
        attempts.push(seq);
        if (seq === 0) throw permanentError;
        durableOrder.push(seq);
      });

      const run = startRun(
        "run-persist-permanent-gap",
        "thread-persist-permanent-gap",
        async (send) => {
          send({ type: "text", text: "first" });
          send({ type: "text", text: "second" });
          send(
            terminalType === "done"
              ? { type: "done" }
              : { type: "auto_continue", reason: "stream_ended" },
          );
        },
        onComplete,
        { softTimeoutMs: 0 },
      );
      const liveEvents: AgentChatEvent[] = [];
      run.subscribers.add((runEvent) => liveEvents.push(runEvent.event));

      await expect(run.finalized).rejects.toThrow(
        "permanent event persistence failure",
      );
      expect(attempts).toEqual([0, 0]);
      expect(durableOrder).toEqual([]);
      expect(liveEvents).toEqual([
        expect.objectContaining({
          type: "error",
          errorCode: "run_event_persistence_failed",
        }),
      ]);
      expect(run.events).toEqual([
        expect.objectContaining({
          seq: 0,
          event: expect.objectContaining({
            type: "error",
            errorCode: "run_event_persistence_failed",
          }),
        }),
      ]);
      expect(
        updateRunStatusIfRunning.mock.calls.some(
          ([id, status]) =>
            id === "run-persist-permanent-gap" && status === "completed",
        ),
      ).toBe(false);
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        "run-persist-permanent-gap",
        "errored",
        expect.objectContaining({ terminalReason: expect.any(String) }),
      );
      expect(setRunError).toHaveBeenCalledWith(
        "run-persist-permanent-gap",
        "run_event_persistence_failed",
        "Agent run ended unexpectedly",
      );
      expect(onComplete).toHaveBeenCalledWith(
        expect.objectContaining({
          status: "errored",
          events: expect.arrayContaining([
            expect.objectContaining({
              event: expect.objectContaining({
                type: "error",
                errorCode: "run_event_persistence_failed",
              }),
            }),
          ]),
        }),
      );
      expect(onComplete.mock.calls[0][0].events.at(-1).event.type).toBe(
        "error",
      );
      expect(updateRunStatusIfRunning).toHaveBeenCalledWith(
        "run-persist-permanent-gap",
        expect.any(String),
        expect.objectContaining({
          terminalReason: "error:run_event_persistence_failed",
        }),
      );
      expect(cleanupOldRuns).toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(5 * 60_000);
      expect(getRun("run-persist-permanent-gap")).toBeNull();
    },
  );

  it("keeps user cancellation while reporting a permanent event write failure", async () => {
    let rejectFirstWrite!: (error: Error) => void;
    let seqZeroAttempts = 0;
    let resolveAbort!: (persisted: boolean) => void;
    const abortWrite = new Promise<boolean>((resolve) => {
      resolveAbort = resolve;
    });
    vi.mocked(markRunAborted).mockReturnValueOnce(abortWrite);
    const writeError = new Error("permanent event persistence failure");
    const onComplete = vi.fn();
    vi.mocked(insertRunEvent).mockImplementation(async (_runId, seq) => {
      if (seq === 0 && seqZeroAttempts++ === 0) {
        await new Promise<void>((_resolve, reject) => {
          rejectFirstWrite = reject;
        });
      }
      throw writeError;
    });

    const run = startRun(
      "run-abort-during-event-persistence",
      "thread-abort-during-event-persistence",
      async (send, signal) => {
        send({ type: "text", text: "pending event" });
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      onComplete,
      { softTimeoutMs: 0 },
    );

    await vi.waitFor(() => expect(rejectFirstWrite).toBeTypeOf("function"));
    expect(abortRun(run.runId, "user")).toBe(true);
    rejectFirstWrite(writeError);
    try {
      await vi.waitFor(() => expect(markRunAborted).toHaveBeenCalled());
      expect(onComplete).not.toHaveBeenCalled();
    } finally {
      resolveAbort(true);
    }
    await expect(run.finalized).rejects.toBe(writeError);

    expect(run.status).toBe("aborted");
    expect(onComplete).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "aborted",
        events: expect.arrayContaining([
          expect.objectContaining({
            event: expect.objectContaining({ type: "done" }),
          }),
        ]),
      }),
    );
    expect(setRunError).not.toHaveBeenCalledWith(
      run.runId,
      "run_event_persistence_failed",
      expect.anything(),
    );
    expect(markRunAborted).toHaveBeenCalledWith(run.runId, "user");
    expect(
      updateRunStatusIfRunning.mock.calls.some(
        ([id, status]) => id === run.runId && status === "aborted",
      ),
    ).toBe(false);
  });

  it("does not write an aborted status when the atomic abort transaction fails", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    vi.mocked(markRunAborted).mockRejectedValue(
      new Error("abort transaction failed"),
    );
    const run = startRun(
      "run-atomic-abort-failure",
      "thread-atomic-abort-failure",
      async (_send, signal) => {
        await new Promise<void>((resolve) => {
          signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
      undefined,
      { softTimeoutMs: 0 },
    );

    expect(abortRun(run.runId, "user")).toBe(true);
    await expect(run.finalized).rejects.toThrow("abort transaction failed");

    expect(markRunAborted).toHaveBeenCalledWith(run.runId, "user");
    expect(
      updateRunStatusIfRunning.mock.calls.some(
        ([id, status]) => id === run.runId && status === "aborted",
      ),
    ).toBe(false);
    expect(run.status).toBe("aborted");
    consoleError.mockRestore();
  });

  describe("no-progress backstop", () => {
    it("exports foreground and background backstop constants", () => {
      expect(RUN_NO_PROGRESS_HARD_TIMEOUT_MS).toBe(150_000);
      expect(DEFAULT_BACKGROUND_NO_PROGRESS_TIMEOUT_MS).toBe(
        RUN_NO_PROGRESS_HARD_TIMEOUT_MS,
      );
      expect(DEFAULT_BACKGROUND_NO_PROGRESS_TIMEOUT_MS).toBeLessThan(
        BACKGROUND_SOFT_TIMEOUT_CEILING_MS,
      );
    });

    // ORDERING INVARIANT. The hosted foreground path rides a synchronous
    // serverless function whose real wall is ~57-59s. Any watchdog at or above
    // the soft timeout is unreachable dead code — the flat 150s backstop, the
    // 90s in-loop watchdogs and the 12-minute tool timeout all were. These
    // assertions exist so the next constant change cannot silently reintroduce
    // the inversion.
    it("keeps every foreground watchdog strictly inside the chunk budget", () => {
      const softTimeoutMs = DEFAULT_HOSTED_RUN_SOFT_TIMEOUT_MS;
      const noProgress = resolveRunNoProgressTimeoutMs({ softTimeoutMs });
      const toolCeiling = resolveRunToolTimeoutCeilingMs(softTimeoutMs);

      expect(noProgress).toBeLessThan(softTimeoutMs);
      expect(toolCeiling).toBeLessThan(softTimeoutMs);
      expect(softTimeoutMs).toBeLessThanOrEqual(HOSTED_SOFT_TIMEOUT_CEILING_MS);
      expect(noProgress).toBe(30_000);
      expect(toolCeiling).toBe(35_000);
    });

    it("keeps the tool ceiling inside a background AUTOMATION's own budget", () => {
      const automationHardAbortMs = 10 * 60_000;
      const automationBudgetMs =
        automationHardAbortMs - BACKGROUND_AUTOMATION_SOFT_TIMEOUT_HEADROOM_MS;

      expect(
        resolveRunToolTimeoutCeilingMs(BACKGROUND_SOFT_TIMEOUT_CEILING_MS),
      ).toBeGreaterThan(automationBudgetMs);

      expect(resolveRunToolTimeoutCeilingMs(automationBudgetMs)).toBeLessThan(
        automationBudgetMs,
      );
    });

    it("clamps a background-sized foreground override down to the chunk budget", () => {
      expect(
        resolveRunNoProgressTimeoutMs({
          softTimeoutMs: DEFAULT_HOSTED_RUN_SOFT_TIMEOUT_MS,
          overrideMs: 3 * 60_000,
        }),
      ).toBe(30_000);
      expect(
        resolveRunNoProgressTimeoutMs({
          softTimeoutMs: DEFAULT_HOSTED_RUN_SOFT_TIMEOUT_MS,
          overrideMs: 0,
        }),
      ).toBe(0);
      expect(
        resolveRunNoProgressTimeoutMs({
          softTimeoutMs: DEFAULT_HOSTED_RUN_SOFT_TIMEOUT_MS,
          overrideMs: 12_000,
        }),
      ).toBe(12_000);
    });

    it("uses the server-owned bound for background no-progress while preserving its override", () => {
      expect(
        resolveRunNoProgressTimeoutMs({
          softTimeoutMs: BACKGROUND_SOFT_TIMEOUT_CEILING_MS,
          backgroundFunction: true,
        }),
      ).toBe(DEFAULT_BACKGROUND_NO_PROGRESS_TIMEOUT_MS);
      expect(
        resolveRunNoProgressTimeoutMs({
          softTimeoutMs: BACKGROUND_SOFT_TIMEOUT_CEILING_MS,
          backgroundFunction: true,
          overrideMs: 30_000,
          backgroundOverrideMs: 3 * 60_000,
        }),
      ).toBe(3 * 60_000);
      expect(resolveRunNoProgressTimeoutMs({ softTimeoutMs: 0 })).toBe(0);
    });

    it("checkpoints via auto_continue(no_progress) and aborts when only keepalives stream past the window", async () => {
      const events: AgentChatEvent[] = [];
      let aborted = false;
      let abortReason: unknown;

      const run = startRun(
        "run-no-progress-keepalive-only",
        "thread-no-progress-keepalive-only",
        async (send, signal) => {
          const keepaliveTimer = setInterval(() => {
            send({ type: "stream_keepalive" });
          }, 1500);
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => {
              clearInterval(keepaliveTimer);
              aborted = true;
              abortReason = signal.reason;
              resolve();
            });
          });
        },
        undefined,
        { softTimeoutMs: 0, noProgressTimeoutMs: 5_000 },
      );
      run.subscribers.add((event) => events.push(event.event));

      await vi.advanceTimersByTimeAsync(6_001);

      expect(aborted).toBe(true);
      expect(abortReason).toBe("no_progress");
      expect(events).toContainEqual(
        expect.objectContaining({
          type: "auto_continue",
          reason: "no_progress",
        }),
      );
      expect(run.status).toBe("completed");
    });

    it("does NOT backstop a run with a tool_start in flight (no tool_done yet)", async () => {
      let aborted = false;

      const run = startRun(
        "run-no-progress-tool-in-flight",
        "thread-no-progress-tool-in-flight",
        async (send, signal) => {
          send({
            type: "tool_start",
            tool: "long-running-tool",
            id: "call-1",
            input: {},
          });
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => {
              aborted = true;
              resolve();
            });
          });
        },
        undefined,
        { softTimeoutMs: 0, noProgressTimeoutMs: 5_000 },
      );

      await vi.advanceTimersByTimeAsync(20_000);

      expect(aborted).toBe(false);
      expect(run.status).toBe("running");

      expect(abortRun("run-no-progress-tool-in-flight")).toBe(true);
      await vi.waitFor(() => expect(aborted).toBe(true));
    });

    it("renews execution ownership throughout a 12-minute tool call", async () => {
      const runId = "run-long-tool-lease-renewal";
      const threadId = "thread-long-tool-lease-renewal";
      let releaseTool!: () => void;
      let markStarted!: () => void;
      const started = new Promise<void>((resolve) => {
        markStarted = resolve;
      });
      const toolGate = new Promise<void>((resolve) => {
        releaseTool = resolve;
      });
      vi.mocked(claimTurnExecutionLease).mockClear();
      vi.mocked(renewTurnExecutionLease).mockClear();
      vi.mocked(releaseTurnExecutionLease).mockClear();

      const run = startRun(
        runId,
        threadId,
        async (send) => {
          await send({
            type: "tool_start",
            tool: "long-running-tool",
            id: "call-long-tool",
            input: {},
          });
          markStarted();
          await toolGate;
          await send({
            type: "tool_done",
            tool: "long-running-tool",
            id: "call-long-tool",
            result: "finished",
          });
        },
        undefined,
        {
          softTimeoutMs: 0,
          noProgressTimeoutMs: 0,
          executionLease: true,
        },
      );

      await started;
      await vi.advanceTimersByTimeAsync(12 * 60_000);

      expect(renewTurnExecutionLease).toHaveBeenCalledTimes(480);
      expect(run.status).toBe("running");
      expect(markRunAborted).not.toHaveBeenCalled();

      releaseTool();
      await run.finalized;
      expect(releaseTurnExecutionLease).toHaveBeenCalledOnce();
    });

    it("does not abort a completed run when its lease expires during finalization", async () => {
      const completion = Promise.withResolvers<void>();
      const completionStarted = Promise.withResolvers<void>();
      vi.mocked(renewTurnExecutionLease).mockClear();
      vi.mocked(renewTurnExecutionLease).mockRejectedValueOnce(
        new StaleExecutionFenceError({
          runId: "run-finalization-lease-loss",
          threadId: "thread-finalization-lease-loss",
          turnId: "turn-finalization-lease-loss",
          generation: "1",
        }),
      );

      const run = startRun(
        "run-finalization-lease-loss",
        "thread-finalization-lease-loss",
        async (send) => {
          send({ type: "done" });
        },
        async () => {
          completionStarted.resolve();
          await completion.promise;
        },
        { softTimeoutMs: 0, executionLease: true },
      );

      await completionStarted.promise;
      await vi.advanceTimersByTimeAsync(1_500);

      expect(run.abort.signal.aborted).toBe(false);

      completion.resolve();
      await run.finalized;
      expect(run.status).toBe("completed");
      expect(markRunAborted).not.toHaveBeenCalledWith(
        "run-finalization-lease-loss",
        EXECUTION_LEASE_LOST_ABORT_REASON,
      );
    });

    it("does not attempt a fenced abort after the heartbeat loses the execution lease", async () => {
      const runId = "run-heartbeat-lease-loss";
      const threadId = "thread-heartbeat-lease-loss";
      let releaseTool!: () => void;
      let markStarted!: () => void;
      const started = new Promise<void>((resolve) => {
        markStarted = resolve;
      });
      const toolGate = new Promise<void>((resolve) => {
        releaseTool = resolve;
      });
      vi.mocked(markRunAborted).mockClear();
      vi.mocked(renewTurnExecutionLease).mockClear();
      vi.mocked(renewTurnExecutionLease).mockRejectedValue(
        new StaleExecutionFenceError({
          runId,
          threadId,
          turnId: "turn-heartbeat-lease-loss",
          generation: "1",
        }),
      );
      const unregister = registerErrorCaptureProvider(
        "heartbeat-lease-loss",
        captureException,
      );

      const run = startRun(
        runId,
        threadId,
        async (send) => {
          await send({
            type: "tool_start",
            tool: "long-running-tool",
            id: "call-heartbeat-lease-loss",
            input: {},
          });
          markStarted();
          await toolGate;
        },
        undefined,
        {
          softTimeoutMs: 0,
          noProgressTimeoutMs: 0,
          executionLease: true,
        },
      );

      await started;
      await vi.advanceTimersByTimeAsync(3 * 1_500);

      expect(run.abort.signal.aborted).toBe(true);
      expect(run.abortReason).toBe(EXECUTION_LEASE_LOST_ABORT_REASON);
      expect(renewTurnExecutionLease).toHaveBeenCalledTimes(3);
      expect(track).not.toHaveBeenCalledWith(
        "$exception",
        expect.anything(),
        undefined,
      );

      releaseTool();
      await run.finalized;
      expect(markRunAborted).not.toHaveBeenCalledWith(runId, expect.anything());
      unregister();
    });

    it("does NOT backstop a run with an agent_call in flight (status start, no done/error yet)", async () => {
      let aborted = false;

      const run = startRun(
        "run-no-progress-agent-call-in-flight",
        "thread-no-progress-agent-call-in-flight",
        async (send, signal) => {
          send({ type: "agent_call", agent: "sub-agent", status: "start" });
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => {
              aborted = true;
              resolve();
            });
          });
        },
        undefined,
        { softTimeoutMs: 0, noProgressTimeoutMs: 5_000 },
      );

      await vi.advanceTimersByTimeAsync(20_000);

      expect(aborted).toBe(false);
      expect(run.status).toBe("running");

      expect(abortRun("run-no-progress-agent-call-in-flight")).toBe(true);
      await vi.waitFor(() => expect(aborted).toBe(true));
    });

    it("a real progress event resets the no-progress window", async () => {
      let aborted = false;

      const run = startRun(
        "run-no-progress-reset-by-progress",
        "thread-no-progress-reset-by-progress",
        async (send, signal) => {
          setTimeout(
            () => send({ type: "text", text: "still working" }),
            3_000,
          );
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => {
              aborted = true;
              resolve();
            });
          });
        },
        undefined,
        { softTimeoutMs: 0, noProgressTimeoutMs: 5_000 },
      );
      run.subscribers.add(() => {});

      await vi.advanceTimersByTimeAsync(6_000);
      expect(aborted).toBe(false);
      expect(run.status).toBe("running");

      await vi.advanceTimersByTimeAsync(3_000);
      expect(aborted).toBe(true);
      expect(run.status).toBe("completed");
    });

    it("resolves a tool_start/tool_done pair back to zero in-flight, so the backstop can fire again afterward", async () => {
      let aborted = false;
      let abortReason: unknown;

      const run = startRun(
        "run-no-progress-after-tool-completes",
        "thread-no-progress-after-tool-completes",
        async (send, signal) => {
          send({
            type: "tool_start",
            tool: "quick-tool",
            id: "call-1",
            input: {},
          });
          setTimeout(() => {
            send({
              type: "tool_done",
              tool: "quick-tool",
              id: "call-1",
              result: "ok",
            });
          }, 1_000);
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => {
              aborted = true;
              abortReason = signal.reason;
              resolve();
            });
          });
        },
        undefined,
        { softTimeoutMs: 0, noProgressTimeoutMs: 5_000 },
      );
      run.subscribers.add(() => {});

      await vi.advanceTimersByTimeAsync(5_001);
      expect(aborted).toBe(false);

      await vi.advanceTimersByTimeAsync(1_000);
      expect(aborted).toBe(true);
      expect(abortReason).toBe("no_progress");
    });

    it("is disabled by default (noProgressTimeoutMs=0) when no soft-timeout regime is active (non-hosted)", async () => {
      let aborted = false;

      const run = startRun(
        "run-no-progress-disabled-default",
        "thread-no-progress-disabled-default",
        async (send, signal) => {
          const keepaliveTimer = setInterval(() => {
            send({ type: "stream_keepalive" });
          }, 1500);
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => {
              clearInterval(keepaliveTimer);
              aborted = true;
              resolve();
            });
          });
        },
        undefined,
        { softTimeoutMs: 0 },
      );

      await vi.advanceTimersByTimeAsync(
        RUN_NO_PROGRESS_HARD_TIMEOUT_MS + 10_000,
      );

      expect(aborted).toBe(false);
      expect(run.status).toBe("running");

      expect(abortRun("run-no-progress-disabled-default")).toBe(true);
      await vi.waitFor(() => expect(aborted).toBe(true));
    });

    it("is armed with the default 150s window when a foreground soft-timeout regime is active and no override is given", async () => {
      let aborted = false;
      let abortReason: unknown;

      const run = startRun(
        "run-no-progress-hosted-default-armed",
        "thread-no-progress-hosted-default-armed",
        async (send, signal) => {
          const keepaliveTimer = setInterval(() => {
            send({ type: "stream_keepalive" });
          }, 1500);
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => {
              clearInterval(keepaliveTimer);
              aborted = true;
              abortReason = signal.reason;
              resolve();
            });
          });
        },
        undefined,
        { softTimeoutMs: BACKGROUND_SOFT_TIMEOUT_CEILING_MS },
      );
      run.subscribers.add(() => {});

      await vi.advanceTimersByTimeAsync(RUN_NO_PROGRESS_HARD_TIMEOUT_MS + 1);

      expect(aborted).toBe(true);
      expect(abortReason).toBe("no_progress");
      expect(run.status).toBe("completed");
    });

    it("stops a stalled durable-background run at the server-owned no-progress bound", async () => {
      let aborted = false;
      let abortReason: unknown;

      const run = startRun(
        "run-no-progress-background-default-armed",
        "thread-no-progress-background-default-armed",
        async (send, signal) => {
          const keepaliveTimer = setInterval(() => {
            send({ type: "stream_keepalive" });
          }, 1500);
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => {
              clearInterval(keepaliveTimer);
              aborted = true;
              abortReason = signal.reason;
              resolve();
            });
          });
        },
        undefined,
        {
          softTimeoutMs: BACKGROUND_SOFT_TIMEOUT_CEILING_MS,
          backgroundFunction: true,
        },
      );
      run.subscribers.add(() => {});

      await vi.advanceTimersByTimeAsync(RUN_NO_PROGRESS_HARD_TIMEOUT_MS + 1);

      expect(aborted).toBe(true);
      expect(abortReason).toBe("no_progress");
      expect(run.status).toBe("completed");
    });

    it("does NOT backstop a run with a model stream in flight, then gives the completed call one grace window", async () => {
      const events: AgentChatEvent[] = [];
      let aborted = false;
      let abortReason: unknown;
      let endStream: (() => void) | undefined;

      const run = startRun(
        "run-no-progress-model-stream-in-flight",
        "thread-no-progress-model-stream-in-flight",
        async (send, signal) => {
          send({ type: "model_stream", status: "start" });
          const keepaliveTimer = setInterval(() => {
            send({ type: "stream_keepalive" });
          }, 1500);
          endStream = () => {
            clearInterval(keepaliveTimer);
            send({ type: "model_stream", status: "end" });
          };
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => {
              clearInterval(keepaliveTimer);
              aborted = true;
              abortReason = signal.reason;
              resolve();
            });
          });
        },
        undefined,
        { softTimeoutMs: 0, noProgressTimeoutMs: 5_000 },
      );
      run.subscribers.add((event) => events.push(event.event));

      await vi.advanceTimersByTimeAsync(30_000);
      expect(aborted).toBe(false);
      expect(events).not.toContainEqual(
        expect.objectContaining({ type: "auto_continue" }),
      );

      endStream?.();
      await vi.advanceTimersByTimeAsync(3_000);
      expect(aborted).toBe(false);

      await vi.advanceTimersByTimeAsync(5_000);
      expect(aborted).toBe(true);
      expect(abortReason).toBe("no_progress");
      expect(events).toContainEqual(
        expect.objectContaining({
          type: "auto_continue",
          reason: "no_progress",
        }),
      );
    });

    it("does not checkpoint a long silent model call whose result is then processed", async () => {
      let aborted = false;
      let finishCall: (() => void) | undefined;

      const run = startRun(
        "run-no-progress-silent-call-then-tool",
        "thread-no-progress-silent-call-then-tool",
        async (send, signal) => {
          send({ type: "model_stream", status: "start" });
          await new Promise<void>((resolve) => {
            finishCall = resolve;
            signal.addEventListener("abort", () => {
              aborted = true;
              resolve();
            });
          });
          send({ type: "model_stream", status: "end" });
          // Result processing takes a while before the first tool event.
          await new Promise<void>((resolve) => setTimeout(resolve, 3_000));
          send({ type: "tool_start", tool: "lookup", id: "call-1", input: {} });
          send({ type: "tool_done", tool: "lookup", id: "call-1", result: "" });
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve());
          });
        },
        undefined,
        { softTimeoutMs: 0, noProgressTimeoutMs: 5_000 },
      );

      await vi.advanceTimersByTimeAsync(30_000);
      expect(aborted).toBe(false);
      finishCall?.();
      await vi.advanceTimersByTimeAsync(3_500);
      expect(aborted).toBe(false);
      expect(run.events.map((e) => e.event.type)).toContain("tool_start");

      abortRun("run-no-progress-silent-call-then-tool");
      await run.finalized;
    });

    it("grants processing grace after every completed silent model call", async () => {
      let aborted = false;
      const finishCalls: Array<() => void> = [];

      const run = startRun(
        "run-no-progress-two-silent-calls",
        "thread-no-progress-two-silent-calls",
        async (send, signal) => {
          signal.addEventListener("abort", () => {
            aborted = true;
          });
          // Two back-to-back long silent calls: the second must get its own
          // processing grace even though no progress event separated them.
          for (let call = 0; call < 2; call++) {
            send({ type: "model_stream", status: "start" });
            await new Promise<void>((resolve) => finishCalls.push(resolve));
            send({ type: "model_stream", status: "end" });
            await new Promise<void>((resolve) => setTimeout(resolve, 3_000));
          }
          send({ type: "tool_start", tool: "lookup", id: "call-1", input: {} });
          send({ type: "tool_done", tool: "lookup", id: "call-1", result: "" });
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve());
          });
        },
        undefined,
        { softTimeoutMs: 0, noProgressTimeoutMs: 5_000 },
      );

      await vi.advanceTimersByTimeAsync(30_000);
      finishCalls[0]?.();
      await vi.advanceTimersByTimeAsync(3_100);
      await vi.advanceTimersByTimeAsync(30_000);
      expect(aborted).toBe(false);
      finishCalls[1]?.();
      await vi.advanceTimersByTimeAsync(3_500);
      expect(aborted).toBe(false);
      expect(run.events.map((e) => e.event.type)).toContain("tool_done");

      abortRun("run-no-progress-two-silent-calls");
      await run.finalized;
    });

    it("backstops repeated completed model-stream brackets without answer progress", async () => {
      const events: AgentChatEvent[] = [];
      let aborted = false;
      let abortReason: unknown;

      const run = startRun(
        "run-no-progress-completed-model-streams",
        "thread-no-progress-completed-model-streams",
        async (send, signal) => {
          const streamTimer = setInterval(() => {
            send({ type: "model_stream", status: "start" });
            send({ type: "model_stream", status: "end" });
          }, 1_000);
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => {
              clearInterval(streamTimer);
              aborted = true;
              abortReason = signal.reason;
              resolve();
            });
          });
        },
        undefined,
        { softTimeoutMs: 0, noProgressTimeoutMs: 5_000 },
      );
      run.subscribers.add((event) => events.push(event.event));

      await vi.advanceTimersByTimeAsync(6_000);

      expect(aborted).toBe(true);
      expect(abortReason).toBe("no_progress");
      expect(events.some((event) => event.type === "model_stream")).toBe(true);
      expect(events).toContainEqual(
        expect.objectContaining({
          type: "auto_continue",
          reason: "no_progress",
        }),
      );
      await run.finalized;
    });

    it("mirrors the SQL in-flight marker across the model-stream bracket", async () => {
      vi.mocked(setRunInFlightMarker).mockClear();
      let endStream: (() => void) | undefined;

      const run = startRun(
        "run-in-flight-marker-model-stream",
        "thread-in-flight-marker-model-stream",
        async (send, signal) => {
          send({ type: "model_stream", status: "start" });
          endStream = () => send({ type: "model_stream", status: "end" });
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve());
          });
        },
        undefined,
        { softTimeoutMs: 0 },
      );

      await vi.waitFor(() =>
        expect(vi.mocked(setRunInFlightMarker)).toHaveBeenCalledWith(
          "run-in-flight-marker-model-stream",
          true,
          expect.any(Number),
        ),
      );

      endStream?.();
      await vi.waitFor(() =>
        expect(vi.mocked(setRunInFlightMarker)).toHaveBeenCalledWith(
          "run-in-flight-marker-model-stream",
          false,
          expect.any(Number),
        ),
      );

      expect(abortRun("run-in-flight-marker-model-stream")).toBe(true);
      await run.finalized;
    });

    it("clears a model-stream bracket leaked by a throw mid-stream", async () => {
      vi.mocked(setRunInFlightMarker).mockClear();

      const run = startRun(
        "run-in-flight-marker-model-stream-leak",
        "thread-in-flight-marker-model-stream-leak",
        async (send) => {
          send({ type: "model_stream", status: "start" });
          throw new Error("transport died mid-stream");
        },
        undefined,
        { softTimeoutMs: 0 },
      );

      await run.finalized;

      expect(vi.mocked(setRunInFlightMarker)).toHaveBeenCalledWith(
        "run-in-flight-marker-model-stream-leak",
        false,
        expect.any(Number),
      );
    });
  });

  describe("chunk-scoped checkpoints", () => {
    it("bounds recoverable chunks with the cumulative soft-timeout timer", async () => {
      let signalReason: unknown;
      let boundaryReason: string | null = null;

      const run = startRun(
        "run-chunk-soft-timeout",
        "thread-chunk-soft-timeout",
        async (_send, signal, control) => {
          await new Promise<void>((resolve) => {
            signal.addEventListener(
              "abort",
              () => {
                signalReason = signal.reason;
                boundaryReason = control.chunkBoundaryReason();
                resolve();
              },
              { once: true },
            );
          });
        },
        undefined,
        { softTimeoutMs: 100, recoverChunkBoundaries: true },
      );

      await vi.advanceTimersByTimeAsync(101);
      await run.finalized;

      expect(signalReason).toBe("run_timeout");
      expect(boundaryReason).toBe("run_timeout");
      expect(run.abort.signal.aborted).toBe(true);
    });

    it("ends only the chunk on a no-progress boundary, leaving the turn alive", async () => {
      const chunkAborts: unknown[] = [];
      let turnAborted = false;
      let boundaryReason: string | null = null;
      let finish: (() => void) | undefined;

      const run = startRun(
        "run-chunk-no-progress",
        "thread-chunk-no-progress",
        async (send, signal, control) => {
          control.turnSignal.addEventListener("abort", () => {
            turnAborted = true;
          });
          const keepaliveTimer = setInterval(() => {
            send({ type: "stream_keepalive" });
          }, 1500);
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve(), { once: true });
          });
          clearInterval(keepaliveTimer);
          chunkAborts.push(signal.reason);
          boundaryReason = control.chunkBoundaryReason();
          const next = control.beginChunk();
          send({ type: "text", text: "recovered" });
          await new Promise<void>((resolve) => {
            finish = resolve;
            next.addEventListener("abort", () => resolve(), { once: true });
          });
        },
        undefined,
        {
          softTimeoutMs: BACKGROUND_SOFT_TIMEOUT_CEILING_MS,
          backgroundFunction: true,
          recoverChunkBoundaries: true,
        },
      );
      run.subscribers.add(() => {});

      await vi.advanceTimersByTimeAsync(
        DEFAULT_BACKGROUND_NO_PROGRESS_TIMEOUT_MS + 1,
      );

      expect(chunkAborts).toEqual(["no_progress"]);
      expect(boundaryReason).toBe("no_progress");
      expect(turnAborted).toBe(false);
      expect(run.abort.signal.aborted).toBe(false);
      expect(run.status).toBe("running");
      expect(run.events.some((e) => e.event.type === "auto_continue")).toBe(
        false,
      );
      expect(run.events.some((e) => e.event.type === "text")).toBe(true);

      finish?.();
      await run.finalized;
      expect(run.status).toBe("completed");
    });

    it("re-arms the backstop for each recovered chunk instead of firing on the previous chunk's silence", async () => {
      const chunkAborts: unknown[] = [];

      const run = startRun(
        "run-chunk-rearm",
        "thread-chunk-rearm",
        async (send, signal, control) => {
          let current = signal;
          for (let i = 0; i < 2; i++) {
            await new Promise<void>((resolve) => {
              current.addEventListener("abort", () => resolve(), {
                once: true,
              });
            });
            chunkAborts.push(current.reason);
            current = control.beginChunk();
          }
          await new Promise<void>((resolve) => {
            current.addEventListener("abort", () => resolve(), { once: true });
          });
        },
        undefined,
        {
          softTimeoutMs: BACKGROUND_SOFT_TIMEOUT_CEILING_MS,
          backgroundFunction: true,
          recoverChunkBoundaries: true,
        },
      );
      run.subscribers.add(() => {});

      await vi.advanceTimersByTimeAsync(
        DEFAULT_BACKGROUND_NO_PROGRESS_TIMEOUT_MS + 1,
      );
      expect(chunkAborts).toEqual(["no_progress"]);

      await vi.advanceTimersByTimeAsync(
        DEFAULT_BACKGROUND_NO_PROGRESS_TIMEOUT_MS - 5_000,
      );
      expect(chunkAborts).toEqual(["no_progress"]);
      await vi.advanceTimersByTimeAsync(5_001);
      expect(chunkAborts).toEqual(["no_progress", "no_progress"]);

      expect(abortRun("run-chunk-rearm")).toBe(true);
      await run.finalized;
    });

    it("still ends the turn immediately on a user Stop", async () => {
      let turnAborted = false;
      let boundaryReason: string | null = "unset";
      let signalRunStarted!: () => void;
      const runStarted = new Promise<void>((resolve) => {
        signalRunStarted = resolve;
      });

      const run = startRun(
        "run-chunk-user-stop",
        "thread-chunk-user-stop",
        async (send, signal, control) => {
          signalRunStarted();
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve(), { once: true });
          });
          turnAborted = control.turnSignal.aborted;
          boundaryReason = control.chunkBoundaryReason();
          expect(control.beginChunk().aborted).toBe(true);
        },
        undefined,
        {
          softTimeoutMs: BACKGROUND_SOFT_TIMEOUT_CEILING_MS,
          backgroundFunction: true,
          recoverChunkBoundaries: true,
        },
      );
      run.subscribers.add(() => {});

      await runStarted;
      expect(abortRun("run-chunk-user-stop")).toBe(true);
      await run.finalized;

      expect(turnAborted).toBe(true);
      expect(boundaryReason).toBeNull();
      expect(run.status).toBe("aborted");
    });

    it("still cancels the chunk opened AFTER a recovery when the turn aborts", async () => {
      let recoveredChunk: AbortSignal | undefined;
      let recoveredChunkAbortReason: unknown;

      const run = startRun(
        "run-chunk-abort-after-recovery",
        "thread-chunk-abort-after-recovery",
        async (send, signal, control) => {
          const keepaliveTimer = setInterval(() => {
            send({ type: "stream_keepalive" });
          }, 1500);
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve(), { once: true });
          });
          clearInterval(keepaliveTimer);
          recoveredChunk = control.beginChunk();
          await new Promise<void>((resolve) => {
            recoveredChunk!.addEventListener(
              "abort",
              () => {
                recoveredChunkAbortReason = recoveredChunk!.reason;
                resolve();
              },
              { once: true },
            );
          });
        },
        undefined,
        {
          softTimeoutMs: BACKGROUND_SOFT_TIMEOUT_CEILING_MS,
          backgroundFunction: true,
          recoverChunkBoundaries: true,
        },
      );
      run.subscribers.add(() => {});

      await vi.advanceTimersByTimeAsync(
        DEFAULT_BACKGROUND_NO_PROGRESS_TIMEOUT_MS + 1,
      );
      expect(recoveredChunk).toBeDefined();
      expect(recoveredChunk!.aborted).toBe(false);

      expect(abortRun("run-chunk-abort-after-recovery", "user")).toBe(true);
      await run.finalized;

      expect(recoveredChunkAbortReason).toBe("user");
      expect(run.status).toBe("aborted");
    });

    it("reports a run that ends on a terminal error event as errored, not completed", async () => {
      const completions: string[] = [];

      const run = startRun(
        "run-terminal-error-return",
        "thread-terminal-error-return",
        async (send) => {
          send({ type: "text", text: "partial" });
          send({
            type: "error",
            error: "I ran out of time before finishing this step.",
            errorCode: "run_budget_exhausted",
            recoverable: false,
          });
        },
        (completed) => {
          completions.push(completed.status);
        },
        { softTimeoutMs: 0 },
      );

      await run.finalized;

      expect(completions).toEqual(["errored"]);
      expect(run.status).toBe("errored");
      expect(getRun("run-terminal-error-return")?.status).toBe("errored");
    });

    it("counts a boundary as recovered only once a round actually starts", async () => {
      const boundaryEvents: Array<Record<string, unknown>> = [];
      track.mockImplementation((name: string, properties: unknown) => {
        if (name === "agent_run_boundary") {
          boundaryEvents.push(properties as Record<string, unknown>);
        }
      });

      const run = startRun(
        "run-boundary-not-recovered",
        "thread-boundary-not-recovered",
        async (send, signal) => {
          const keepaliveTimer = setInterval(() => {
            send({ type: "stream_keepalive" });
          }, 1500);
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve(), { once: true });
          });
          clearInterval(keepaliveTimer);
          // Gives up instead of calling beginChunk() — the budget-exhausted case.
        },
        undefined,
        {
          softTimeoutMs: BACKGROUND_SOFT_TIMEOUT_CEILING_MS,
          backgroundFunction: true,
          recoverChunkBoundaries: true,
        },
      );
      run.subscribers.add(() => {});

      await vi.advanceTimersByTimeAsync(
        DEFAULT_BACKGROUND_NO_PROGRESS_TIMEOUT_MS + 1,
      );
      await run.finalized;

      await vi.waitFor(() => expect(boundaryEvents.length).toBe(1));
      expect(boundaryEvents[0]).toMatchObject({
        reason: "no_progress",
        recovered: false,
      });
    });

    it("counts a boundary as recovered when the caller opens the next round", async () => {
      const boundaryEvents: Array<Record<string, unknown>> = [];
      track.mockImplementation((name: string, properties: unknown) => {
        if (name === "agent_run_boundary") {
          boundaryEvents.push(properties as Record<string, unknown>);
        }
      });
      let finish: (() => void) | undefined;

      const run = startRun(
        "run-boundary-recovered",
        "thread-boundary-recovered",
        async (send, signal, control) => {
          const keepaliveTimer = setInterval(() => {
            send({ type: "stream_keepalive" });
          }, 1500);
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve(), { once: true });
          });
          clearInterval(keepaliveTimer);
          const next = control.beginChunk();
          await new Promise<void>((resolve) => {
            finish = resolve;
            next.addEventListener("abort", () => resolve(), { once: true });
          });
        },
        undefined,
        {
          softTimeoutMs: BACKGROUND_SOFT_TIMEOUT_CEILING_MS,
          backgroundFunction: true,
          recoverChunkBoundaries: true,
        },
      );
      run.subscribers.add(() => {});

      await vi.advanceTimersByTimeAsync(
        DEFAULT_BACKGROUND_NO_PROGRESS_TIMEOUT_MS + 1,
      );
      await vi.waitFor(() => expect(boundaryEvents.length).toBe(1));
      expect(boundaryEvents[0]).toMatchObject({
        reason: "no_progress",
        recovered: true,
      });

      finish?.();
      await run.finalized;
    });

    it("keeps the terminal turn-ending checkpoint for a run that did not opt in", async () => {
      let abortReason: unknown;

      const run = startRun(
        "run-chunk-not-opted-in",
        "thread-chunk-not-opted-in",
        async (send, signal) => {
          const keepaliveTimer = setInterval(() => {
            send({ type: "stream_keepalive" });
          }, 1500);
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => {
              clearInterval(keepaliveTimer);
              abortReason = signal.reason;
              resolve();
            });
          });
        },
        undefined,
        {
          softTimeoutMs: BACKGROUND_SOFT_TIMEOUT_CEILING_MS,
          backgroundFunction: true,
        },
      );
      run.subscribers.add(() => {});

      await vi.advanceTimersByTimeAsync(
        DEFAULT_BACKGROUND_NO_PROGRESS_TIMEOUT_MS + 1,
      );

      expect(abortReason).toBe("no_progress");
      expect(run.events.at(-1)?.event).toMatchObject({
        type: "auto_continue",
        reason: "no_progress",
      });
      expect(vi.mocked(persistRunCheckpointEvent)).toHaveBeenCalledWith(
        "run-chunk-not-opted-in",
        { type: "auto_continue", reason: "no_progress" },
        "no_progress",
      );
    });
  });

  describe("terminal tracking event", () => {
    it("does not emit when status persistence and reconciliation both fail", async () => {
      vi.mocked(updateRunStatusIfRunning).mockRejectedValueOnce(
        new Error("status persistence failed"),
      );
      vi.mocked(reconcileTerminalRunFromEvents).mockResolvedValueOnce(false);

      const run = startRun(
        "run-tracking-persistence-failed",
        "thread-tracking-persistence-failed",
        async (send) => {
          send({ type: "text", text: "fast answer" });
        },
        undefined,
        { softTimeoutMs: 0 },
      );

      await run.finalized;

      expect(reconcileTerminalRunFromEvents).toHaveBeenCalledWith(
        "run-tracking-persistence-failed",
      );
      expect(track).not.toHaveBeenCalled();
    });

    it("emits after reconciliation positively confirms terminal persistence", async () => {
      vi.mocked(updateRunStatusIfRunning).mockResolvedValueOnce(false);
      vi.mocked(reconcileTerminalRunFromEvents).mockResolvedValueOnce(true);

      const run = startRun(
        "run-tracking-reconciled",
        "thread-tracking-reconciled",
        async (send) => {
          send({ type: "text", text: "fast answer" });
        },
        undefined,
        { softTimeoutMs: 0 },
      );

      await run.finalized;
      await vi.waitFor(() => expect(track).toHaveBeenCalledTimes(1));

      expect(reconcileTerminalRunFromEvents).toHaveBeenCalledWith(
        "run-tracking-reconciled",
      );
      expect(track).toHaveBeenCalledWith(
        "agent_run_terminal",
        expect.objectContaining({
          run_id: "run-tracking-reconciled",
          status: "completed",
          terminal_reason: "done",
        }),
        expect.anything(),
      );
    });

    it("tracks successful reconciliation when the event-derived state differs from the manager status", async () => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const runId = "run-tracking-reconciled-event-state";
      const threadId = "thread-tracking-reconciled-event-state";
      vi.mocked(updateRunStatusIfRunning).mockRejectedValueOnce(
        new Error("terminal status write outcome is unknown"),
      );
      vi.mocked(reconcileTerminalRunFromEvents).mockImplementationOnce(
        async () => {
          vi.mocked(getRunById).mockResolvedValue({
            id: runId,
            threadId,
            status: "completed",
            startedAt: Date.now(),
            errorCode: null,
            errorDetail: null,
            terminalReason: "done",
          });
          return true;
        },
      );

      try {
        const run = startRun(
          runId,
          threadId,
          async (send) => {
            send({ type: "done" });
          },
          async () => {
            throw new Error("thread_data write failed");
          },
          { softTimeoutMs: 0 },
        );

        await run.finalized;
        await vi.waitFor(() => expect(track).toHaveBeenCalledTimes(1));

        expect(reconcileTerminalRunFromEvents).toHaveBeenCalledWith(runId, {
          threadProjectionPending: true,
        });
        expect(track).toHaveBeenCalledWith(
          "agent_run_terminal",
          expect.objectContaining({
            run_id: runId,
            status: "errored",
            terminal_reason: "completion_error",
          }),
          expect.anything(),
        );
      } finally {
        consoleError.mockRestore();
      }
    });

    it("emits exactly one agent_run_terminal event on a normal completion", async () => {
      startRun(
        "run-tracking-done",
        "thread-tracking-done",
        async (send) => {
          send({ type: "text", text: "fast answer" });
        },
        undefined,
        { softTimeoutMs: 0 },
      );

      await vi.waitFor(() => expect(track).toHaveBeenCalledTimes(1));

      expect(track).toHaveBeenCalledWith(
        "agent_run_terminal",
        expect.objectContaining({
          run_id: "run-tracking-done",
          thread_id: "thread-tracking-done",
          turn_id: "run-tracking-done",
          status: "completed",
          terminal_reason: "done",
          duration_ms: expect.any(Number),
          app: "test-app",
        }),
        expect.anything(),
      );
      const [, properties] = vi.mocked(track).mock.calls[0];
      expect(properties).not.toHaveProperty("error_code");
      expect(properties).not.toHaveProperty("error_detail");
      expect(properties).not.toHaveProperty("abort_reason");
      expect(properties).not.toHaveProperty("dispatch_mode");
    });

    it("attributes agent_run_terminal to the run's user", async () => {
      startRun(
        "run-tracking-user",
        "thread-tracking-user",
        async (send) => {
          send({ type: "text", text: "fast answer" });
        },
        undefined,
        { softTimeoutMs: 0, userId: "ada@acme-corp.io" },
      );

      await vi.waitFor(() => expect(track).toHaveBeenCalledTimes(1));

      const [name, , source] = vi.mocked(track).mock.calls[0];
      expect(name).toBe("agent_run_terminal");
      expect(source).toMatchObject({ userId: "ada@acme-corp.io" });
    });

    it("leaves an aborted run to the SQL write that ended it, never a false completion", async () => {
      vi.mocked(recordAgentRun).mockClear();
      const live = startRun(
        "run-tracking-abort",
        "thread-tracking-abort",
        async (send, signal) => {
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve(), { once: true });
          });
        },
        undefined,
        { softTimeoutMs: 0 },
      );

      expect(abortRun("run-tracking-abort")).toBe(true);
      await live.finalized;
      // The terminal send loads its provider lazily; let it land first.
      await vi.dynamicImportSettled();
      await Promise.resolve();

      expect(track).not.toHaveBeenCalledWith(
        "agent_run_terminal",
        expect.anything(),
        expect.anything(),
      );
      // The run counter has no SQL-side writer, so this process still counts it.
      expect(recordAgentRun).toHaveBeenCalledWith(
        expect.objectContaining({
          status: "aborted",
          terminalReason: "aborted:user",
        }),
      );
    });

    it("keeps named run error messages out of agent_run_terminal", async () => {
      vi.mocked(recordAgentRun).mockClear();
      startRun(
        "run-tracking-error",
        "thread-tracking-error",
        async () => {
          throw new Error("Jane Doe's notes are locked");
        },
        undefined,
        { softTimeoutMs: 0 },
      );

      await vi.waitFor(() => expect(track).toHaveBeenCalledTimes(1));

      const [, properties] = vi.mocked(track).mock.calls[0];
      expect(JSON.stringify(properties)).not.toContain("Jane Doe");
      expect(properties).not.toHaveProperty("error_detail");

      expect(track).toHaveBeenCalledWith(
        "agent_run_terminal",
        expect.objectContaining({
          run_id: "run-tracking-error",
          status: "errored",
          terminal_reason: "error:unknown",
          error_code: "unknown",
          error_cause: "unknown",
        }),
        expect.anything(),
      );
      expect(recordAgentRun).toHaveBeenCalledWith(
        expect.objectContaining({ status: "errored", errorCode: "unknown" }),
      );
      expect(setRunError).toHaveBeenCalledWith(
        "run-tracking-error",
        "unknown",
        "Jane Doe's notes are locked",
      );
    });

    it("reports a soft-timeout continuation boundary as truncated, not completed", async () => {
      startRun(
        "run-tracking-truncated",
        "thread-tracking-truncated",
        async (send, signal) => {
          await new Promise<void>((resolve) => {
            signal.addEventListener("abort", () => resolve(), { once: true });
          });
        },
        undefined,
        { softTimeoutMs: 1_000 },
      );

      await vi.advanceTimersByTimeAsync(1_001);
      await vi.waitFor(() => expect(track).toHaveBeenCalledTimes(2));

      expect(track).toHaveBeenCalledWith(
        "agent_run_boundary",
        expect.objectContaining({
          run_id: "run-tracking-truncated",
          reason: "run_timeout",
          recovered: false,
        }),
        expect.anything(),
      );
      expect(track).toHaveBeenCalledWith(
        "agent_run_terminal",
        expect.objectContaining({
          run_id: "run-tracking-truncated",
          status: "truncated",
          terminal_reason: "run_timeout",
        }),
        expect.anything(),
      );
    });

    it("omits dispatch_mode rather than calling an unlabelled run foreground", async () => {
      startRun(
        "run-dispatch-mode-absent",
        "thread-dispatch-mode-absent",
        async (send) => {
          send({ type: "text", text: "answer" });
        },
        undefined,
        { softTimeoutMs: 0 },
      );

      await vi.waitFor(() => expect(track).toHaveBeenCalled());
      const [, properties] =
        track.mock.calls.find(([name]) => name === "agent_run_terminal") ?? [];
      expect(properties).toBeDefined();
      expect(properties).not.toHaveProperty("dispatch_mode");
    });

    it("reports the caller's dispatch mode when it supplies one", async () => {
      startRun(
        "run-dispatch-mode-background",
        "thread-dispatch-mode-background",
        async (send) => {
          send({ type: "text", text: "answer" });
        },
        undefined,
        { softTimeoutMs: 0, dispatchMode: "background" },
      );

      await vi.waitFor(() =>
        expect(
          track.mock.calls.some(
            ([name, properties]) =>
              name === "agent_run_terminal" &&
              (properties as Record<string, unknown>).dispatch_mode ===
                "background",
          ),
        ).toBe(true),
      );
    });

    it("forwards model, engine, and attempt_count when the caller supplies them", async () => {
      startRun(
        "run-tracking-model",
        "thread-tracking-model",
        async (send) => {
          send({ type: "text", text: "answer" });
        },
        undefined,
        {
          softTimeoutMs: 0,
          model: "gpt-5-6-sol",
          engineName: "openai",
          attemptCount: 2,
        },
      );

      await vi.waitFor(() => expect(track).toHaveBeenCalledTimes(1));

      expect(track).toHaveBeenCalledWith(
        "agent_run_terminal",
        expect.objectContaining({
          run_id: "run-tracking-model",
          model: "gpt-5-6-sol",
          engine: "openai",
          attempt_count: 2,
        }),
        expect.anything(),
      );
    });

    it("omits model/engine from the event rather than emitting them empty when unknown", async () => {
      startRun(
        "run-tracking-no-model",
        "thread-tracking-no-model",
        async (send) => {
          send({ type: "text", text: "answer" });
        },
        undefined,
        { softTimeoutMs: 0 },
      );

      await vi.waitFor(() => expect(track).toHaveBeenCalledTimes(1));

      const [, properties] = vi.mocked(track).mock.calls[0];
      expect(properties).not.toHaveProperty("model");
      expect(properties).not.toHaveProperty("engine");
      expect(properties).not.toHaveProperty("attempt_count");
    });

    it("carries a model resolved mid-run via mutation of the same options object", async () => {
      const runOptions: Parameters<typeof startRun>[4] = { softTimeoutMs: 0 };
      startRun(
        "run-tracking-late-model",
        "thread-tracking-late-model",
        async (send) => {
          runOptions.model = "resolved-late-model";
          send({ type: "text", text: "answer" });
        },
        undefined,
        runOptions,
      );

      await vi.waitFor(() => expect(track).toHaveBeenCalledTimes(1));

      expect(track).toHaveBeenCalledWith(
        "agent_run_terminal",
        expect.objectContaining({
          run_id: "run-tracking-late-model",
          model: "resolved-late-model",
        }),
        expect.anything(),
      );
    });
  });
});

// oracle-change: moved abort-state assertions into a focused test file.
describe("engineRequestShapeTags", () => {
  it("reports what was sent as searchable string tags", () => {
    expect(
      engineRequestShapeTags({
        model: "gpt-5-6-sol",
        payloadBytes: 131072,
        toolCount: 39,
        messageCount: 13,
      }),
    ).toEqual({
      engineModel: "gpt-5-6-sol",
      enginePayloadBytes: "131072",
      engineToolCount: "39",
      engineMessageCount: "13",
    });
  });

  it("emits nothing when the failure happened before a request was built", () => {
    expect(engineRequestShapeTags(undefined)).toEqual({});
  });
});
