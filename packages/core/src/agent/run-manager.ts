import { getAppConfig } from "../app-config/index.js";
import {
  BACKGROUND_AUTOMATION_SOFT_TIMEOUT_HEADROOM_MS,
  BACKGROUND_SOFT_TIMEOUT_CEILING_MS,
  RUN_NO_PROGRESS_HARD_TIMEOUT_MS,
} from "../app-config/run-lifecycle-invariants.js";
import type { DbExec } from "../db/client.js";
import {
  getCurrentRequestDbPoolScope,
  retainRequestDbPoolScope,
} from "../db/request-pool-context.js";
import { recordAgentRun } from "../observability/metrics.js";
import { parseServiceIdentityEmail } from "../org/service-identity.js";
import { ServicePrincipalRefusedError } from "../org/service-principal-guard.js";
import { captureError } from "../server/capture-error.js";
import { shouldOmitChatEventFromHistory } from "../shared/private-snapshot.js";
import { isNonProgressEventType } from "../shared/progress-events.js";
import {
  EXECUTION_LEASE_LOST_ABORT_REASON,
  isRequestedStopAbortReason,
} from "./abort-reasons.js";
import {
  isLlmCredentialError,
  LLM_MISSING_CREDENTIALS_ERROR_CODE,
  LLM_MISSING_CREDENTIALS_MESSAGE,
} from "./engine/credential-errors.js";
import {
  classifyTerminalErrorCode,
  describeErrorWithCauses,
  isProviderConnectionError,
  isRejectedRequestErrorCode,
} from "./engine/error-detail.js";
import { getAgentEngineEntry } from "./engine/registry.js";
import { EngineError } from "./engine/types.js";
import type { EngineRequestShape } from "./engine/types.js";
import {
  currentExecutionFence,
  MissingExecutionFenceError,
  StaleExecutionFenceError,
  withExecutionFence,
  type ExecutionFence,
} from "./execution-fence.js";
import {
  isHostedRuntime,
  isLongRunningHostedRuntime,
  isShortRequestWallRuntime,
} from "./host-runtime.js";
import { LeaseRenewalDiagnostics } from "./lease-renewal-diagnostics.js";
import {
  AGENT_RUN_NO_OUTPUT_ERROR_CODE,
  resolvePrivateSafeError,
  RUN_BUDGET_EXHAUSTED_ERROR_CODE,
} from "./run-errors.js";
import {
  type AgentTurnInitiator,
  AgentRunEventNotPersistedError,
  insertRun,
  insertRunEvent,
  insertRunEvents,
  updateRunStatusIfRunning,
  markRunAborted,
  abortRunAfterExecutionLeaseClaimFailure,
  markRunAbortedAtSafeBoundary,
  markRunThreadProjectionPending,
  getRunAbortState,
  isExecutionLeaseRevokedByAbort,
  getRunStatus,
  getRunEventsSince,
  getCurrentTurnRunEventsForThread,
  persistedRunEventData,
  getRunById,
  getRunByThread,
  getRunTurnRef,
  listRunsForThread,
  markTurnAborted,
  cleanupOldRuns,
  updateRunHeartbeat,
  bumpRunProgress,
  setRunInFlightMarker,
  reapIfStale,
  reapUnclaimedBackgroundRun,
  shouldRedispatchUnclaimedBackgroundRun,
  reconcileTerminalRunFromEvents,
  ensureTerminalRunEvent,
  getLastTerminalRunEvent,
  resolveErroredRunTerminalEvent,
  setRunError,
  setRunTerminalReasonIfStatus,
  persistRunCheckpointEvent,
  recordRunDiagnostic,
  RUN_DIAG_STAGE,
  claimTurnExecutionLease,
  renewTurnExecutionLease,
  releaseTurnExecutionLease,
  TurnExecutionLeaseBusyError,
  terminalEventForAbortReason,
  type UserStopOptions,
  RUN_RECORD_MISSING_ERROR_EVENT,
  RUN_RECORD_MISSING_GRACE_MS,
  RUN_TERMINAL_LOOKUP_FAILED_ERROR_EVENT,
  UNKNOWN_RUN_STATUS_ERROR_EVENT,
} from "./run-store.js";
import { trackRunTerminal } from "./run-terminal-tracking.js";
import { CONTINUATION_REASONS, isContinuationTerminalReason } from "./types.js";
import type {
  AgentChatEvent,
  RunEvent,
  RunStatus,
  UnknownWriteCause,
} from "./types.js";

export interface ActiveRun {
  runId: string;
  threadId: string;
  parentId?: string | null;
  turnId: string;
  agentKitApprovalContinuation?: boolean;
  events: RunEvent[];
  status: RunStatus;
  subscribers: Set<(event: RunEvent) => void>;
  abort: AbortController;
  nextEventSeq?: number;
  pendingAbortEvent?: RunEvent;
  // Set while a same-id replacement has not loaded the journal it appends to.
  // No event may take a sequence until it has.
  hydrateJournal?: () => Promise<void>;
  abortTerminalPublication?: Promise<void>;
  // Which sequences are taken is unknown, so events stream without one.
  journalUnreadable?: boolean;
  flushEvents?: () => Promise<void>;
  waitForPersistence?: () => Promise<void>;
  abortReason?: string;
  abortPersistenceManaged?: boolean;
  abortPersistencePromise?: Promise<boolean>;
  continuationTerminalEvent?: Extract<
    AgentChatEvent,
    { type: "auto_continue" } | { type: "error" }
  >;
  startedAt: number;
}

export interface StartedRun extends ActiveRun {
  finalized: Promise<void>;
  livenessReady: Promise<boolean>;
}

const activeRuns = new Map<string, StartedRun>();
const threadToRun = new Map<string, string>();
// Repoints a live stream at the same-id run that takes its subscriber over.
const subscriberHandoffs = new WeakMap<
  (event: RunEvent) => void,
  (next: ActiveRun) => void
>();

function peekRunEventSeq(run: ActiveRun): number {
  return run.nextEventSeq ?? run.events.length;
}

function allocateRunEventSeq(run: ActiveRun): number {
  const seq = peekRunEventSeq(run);
  run.nextEventSeq = seq + 1;
  return seq;
}

function reportAbortFlushFailure(run: ActiveRun, error: unknown): void {
  captureError(error, {
    route: "/_agent-native/agent-chat/runs/:id/abort",
    aiTraceId: run.runId,
    tags: {
      source: "agent-run-manager",
      phase: "abort-event-flush",
    },
    extra: { runId: run.runId, threadId: run.threadId },
  });
  console.error(
    "[run-manager] failed to flush run events before abort:",
    error instanceof Error ? error.message : error,
  );
}

async function flushRunEventsBeforeAbort(
  run?: ActiveRun,
): Promise<AgentRunEventNotPersistedError | null> {
  try {
    await run?.waitForPersistence?.();
    await run?.flushEvents?.();
    return null;
  } catch (error) {
    if (run) reportAbortFlushFailure(run, error);
    if (error instanceof AgentRunEventNotPersistedError && error.terminalRun) {
      return error;
    }
    throw error;
  }
}

const CLEANUP_DELAY_MS = 5 * 60 * 1000;

const HEARTBEAT_ATTEMPT_DEADLINE_MS = 5_000;

const SUPERSEDED_RUN_SETTLE_MS = 5_000;

const REVOKED_LEASE_ABORT_STATE_DEADLINE_MS = 2_000;

const ABORT_STATE_READ_RETRY_MS = 200;

/**
 * Reads a run's abort state, retrying a failed read until the deadline.
 * Null means it couldn't be read in time, which is not the same as no Stop.
 * Each failed read goes to `onFailedRead`, so the caller can report the last.
 */
export async function readAbortStateBeforeDeadline<TState>(
  read: () => Promise<TState>,
  deadlineMs: number,
  onFailedRead?: (error: unknown) => void,
): Promise<TState | null> {
  const deadline = Date.now() + deadlineMs;
  while (Date.now() < deadline) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedOut = new Promise<"timed-out">((resolve) => {
      timer = setTimeout(() => resolve("timed-out"), deadline - Date.now());
    });
    try {
      const result = await Promise.race([
        read().then((state) => ({ state })),
        timedOut,
      ]);
      if (result === "timed-out") return null;
      return result.state;
    } catch (error) {
      // coercion-ok: a failed read is retried until the deadline, then reported.
      onFailedRead?.(error);
      const wait = Math.min(ABORT_STATE_READ_RETRY_MS, deadline - Date.now());
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

const MAX_UNSETTLED_HEARTBEATS = 4;

export const DEFAULT_HOSTED_RUN_SOFT_TIMEOUT_MS = 40_000;

export const HOSTED_SOFT_TIMEOUT_CEILING_MS = 40_000;

/**
 * Foreground soft timeout on hosts that stream a response for as long as it
 * runs (Cloud Run, Fly, Render). It is a checkpoint just under a 30-minute
 * service request timeout, not a slice: Cloud Run's timeout caps the whole
 * streamed request, so a run past it would die without a checkpoint.
 */
export const LONG_RUNNING_HOST_RUN_SOFT_TIMEOUT_MS = 25 * 60_000;

export const DEFAULT_BACKGROUND_NO_PROGRESS_TIMEOUT_MS =
  RUN_NO_PROGRESS_HARD_TIMEOUT_MS;

const FOREGROUND_NO_PROGRESS_SOFT_TIMEOUT_FRACTION = 0.75;

const RUN_TOOL_TIMEOUT_HEADROOM_MS = 5_000;

export function resolveRunToolTimeoutCeilingMs(softTimeoutMs: number): number {
  if (!(softTimeoutMs > 0)) return 0;
  return Math.max(1_000, softTimeoutMs - RUN_TOOL_TIMEOUT_HEADROOM_MS);
}

export function resolveRunNoProgressTimeoutMs(params: {
  softTimeoutMs: number;
  backgroundFunction?: boolean;
  overrideMs?: number;
  backgroundOverrideMs?: number;
}): number {
  const { softTimeoutMs, backgroundFunction } = params;
  const explicit = (value: number | undefined) =>
    typeof value === "number" && Number.isFinite(value) && value >= 0
      ? value
      : undefined;

  const configured = getAppConfig().agent;

  const budgetCeilingMs = Math.floor(
    softTimeoutMs * FOREGROUND_NO_PROGRESS_SOFT_TIMEOUT_FRACTION,
  );

  if (backgroundFunction === true) {
    const override =
      explicit(params.backgroundOverrideMs) ?? explicit(params.overrideMs);
    if (!(softTimeoutMs > 0)) return override ?? 0;
    if (override !== undefined) {
      return override === 0 ? 0 : Math.min(override, budgetCeilingMs);
    }
    return Math.min(configured.backgroundNoProgressTimeoutMs, budgetCeilingMs);
  }

  const override = explicit(params.overrideMs);
  if (!(softTimeoutMs > 0)) return override ?? 0;

  const ceiling = Math.min(RUN_NO_PROGRESS_HARD_TIMEOUT_MS, budgetCeilingMs);
  if (override === undefined) return ceiling;
  return override === 0 ? 0 : Math.min(override, ceiling);
}

const MAX_CONSECUTIVE_EMPTY_MODEL_CALLS = 3;

function inFlightWorkDelta(event: AgentChatEvent): -1 | 0 | 1 {
  switch (event.type) {
    case "tool_start":
      return 1;
    case "tool_done":
      return -1;
    case "agent_call":
    case "model_stream":
      return event.status === "start" ? 1 : -1;
    default:
      return 0;
  }
}

export const DEFAULT_COMPLETED_RUN_RETENTION_MS = 24 * 60 * 60 * 1000;

export const DEFAULT_ERRORED_RUN_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

export const TERMINAL_RUN_RECONNECT_WINDOW_MS = 20 * 60 * 1000;
const RECONNECTABLE_TERMINAL_RUN_STATUSES = new Set([
  "completed",
  "truncated",
  "errored",
  "aborted",
]);

function isKnownRunStatus(status: string): status is RunStatus {
  return (
    status === "running" ||
    status === "completed" ||
    status === "truncated" ||
    status === "errored" ||
    status === "aborted"
  );
}

function isDuplicateSubmissionMarker(run: {
  status: string;
  terminalReason?: string | null;
}): boolean {
  return (
    run.status === "aborted" &&
    run.terminalReason === "aborted:duplicate_submission"
  );
}

function isTurnAbortMarker(run: { dispatchMode?: string | null }): boolean {
  return run.dispatchMode === "turn-abort";
}

export const SQL_SUBSCRIPTION_ACTIVE_POLL_MS = 125;

export const SQL_SUBSCRIPTION_IDLE_POLL_MS = 500;

export const SQL_SUBSCRIPTION_ACTIVE_GRACE_MS = 2_000;

export const SQL_SUBSCRIPTION_STATUS_POLL_MS = 500;

export const SQL_SUBSCRIPTION_IDLE_DECAY_AFTER_POLLS = 4;

export const SQL_SUBSCRIPTION_IDLE_MAX_POLL_MS = 2_000;

export const SQL_SUBSCRIPTION_REAP_POLL_MS = 5_000;

export const SQL_SUBSCRIPTION_RETRY_BASE_MS = 250;

export const IN_MEMORY_TERMINAL_SETTLE_MS = 5_000;

export const SQL_SUBSCRIPTION_MAX_CONSECUTIVE_FAILURES = 4;

export const SQL_SUBSCRIPTION_RETRY_MAX_MS = 2_000;

export function resolveSqlSubscriptionPollMs(
  now: number,
  activePollUntil: number,
  consecutiveEmptyPolls = 0,
): number {
  if (now < activePollUntil) return SQL_SUBSCRIPTION_ACTIVE_POLL_MS;
  const steps = Math.min(
    16,
    Math.max(
      0,
      Math.floor(consecutiveEmptyPolls) -
        SQL_SUBSCRIPTION_IDLE_DECAY_AFTER_POLLS,
    ),
  );
  return Math.min(
    SQL_SUBSCRIPTION_IDLE_MAX_POLL_MS,
    SQL_SUBSCRIPTION_IDLE_POLL_MS * 2 ** steps,
  );
}

export function nextSqlSubscriptionEmptyPolls(
  current: number,
  hadEvents: boolean,
  now: number,
  activePollUntil: number,
): number {
  if (hadEvents) return 0;
  if (now < activePollUntil) return current;
  return current + 1;
}

export function resolveSqlSubscriptionRetryMs(
  consecutiveFailures: number,
): number {
  const retryIndex = Math.max(0, Math.floor(consecutiveFailures) - 1);
  return Math.min(
    SQL_SUBSCRIPTION_RETRY_MAX_MS,
    SQL_SUBSCRIPTION_RETRY_BASE_MS * 2 ** retryIndex,
  );
}

const PROVIDER_RATE_LIMITED_ERROR_CODE = "provider_rate_limited";
const PROVIDER_NETWORK_ERROR_CODE = "provider_network_error";

function isPreparingActionActivityEvent(event: AgentChatEvent): boolean {
  if (event.type !== "activity") return false;
  const label = event.label.trim().toLowerCase();
  return label.startsWith("preparing ") && label.includes(" action");
}

function getRunErrorMessage(err: unknown): string {
  if (
    typeof err === "object" &&
    err !== null &&
    "message" in err &&
    typeof err.message === "string" &&
    err.message.trim().length > 0
  ) {
    return err.message;
  }
  return "Unknown error";
}

function getRunErrorCode(err: unknown): string | undefined {
  if (err instanceof EngineError) {
    if (err.errorCode) return err.errorCode;
    if (err.statusCode === 429) return PROVIDER_RATE_LIMITED_ERROR_CODE;
  }
  if (isProviderConnectionError(err)) return PROVIDER_NETWORK_ERROR_CODE;
  return classifyTerminalErrorCode(describeErrorWithCauses(err));
}

export function engineRequestShapeTags(
  shape: EngineRequestShape | undefined,
): Record<string, string> {
  if (!shape) return {};
  return {
    engineModel: shape.model,
    enginePayloadBytes: String(shape.payloadBytes),
    engineToolCount: String(shape.toolCount),
    engineMessageCount: String(shape.messageCount),
  };
}

function getEngineRunErrorDetails(err: EngineError): string | undefined {
  if (err.statusCode === 429) return err.message;
  if (
    isRejectedRequestErrorCode(err.errorCode) &&
    err.requestId &&
    !err.message.includes(err.requestId)
  ) {
    return `${err.message}\n\nrequest_id: ${err.requestId}`;
  }
  return undefined;
}

function shouldCaptureRunError(err: unknown): boolean {
  const errorCode = getRunErrorCode(err);
  if (isLlmCredentialError(err, errorCode)) return false;
  if (
    err instanceof EngineError &&
    (err.statusCode === 401 || err.statusCode === 403)
  ) {
    return false;
  }
  if (!(err instanceof Error)) return true;
  if (/^40[13] status code\b/i.test(err.message)) return false;
  if (isProviderConnectionError(err)) return false;
  if (!errorCode) return true;
  const normalizedCode = errorCode.toLowerCase();
  return (
    !normalizedCode.startsWith("credits-limit") &&
    normalizedCode !== AGENT_RUN_NO_OUTPUT_ERROR_CODE &&
    normalizedCode !== RUN_BUDGET_EXHAUSTED_ERROR_CODE &&
    normalizedCode !== "builder_gateway_network_error" &&
    normalizedCode !== "builder_gateway_stream_ended" &&
    normalizedCode !== PROVIDER_NETWORK_ERROR_CODE &&
    normalizedCode !== "provider_rate_limited" &&
    normalizedCode !== "rate_limit_exceeded"
  );
}

export interface StartRunOptions {
  waitUntil?: (promise: Promise<unknown>) => void;
  softTimeoutMs?: number;
  softTimeoutDeadlineAt?: number;
  useHostedSoftTimeoutDefault?: boolean;
  turnId?: string;
  agentKitApprovalContinuation?: boolean;
  parentId?: string | null;
  backgroundFunction?: boolean;
  noProgressTimeoutMs?: number;
  backgroundNoProgressTimeoutMs?: number;
  dispatchMode?: "foreground" | "foreground-self-chain" | "background";
  turnInitiator?: AgentTurnInitiator;
  runRowAlreadyInserted?: boolean;
  /** Serialized with the run insert before the run driver starts. */
  afterRunInsert?: (tx: DbExec) => Promise<void>;
  executionLease?: boolean;
  model?: string;
  engineName?: string;
  userId?: string;
  attemptCount?: number;
  recoverChunkBoundaries?: boolean;
  persistEvent?: (
    write: () => Promise<void>,
    metadata: {
      terminal: boolean;
      runId: string;
      seq: number;
      eventData: string;
    },
  ) => Promise<void>;
}

export interface RunChunkControl {
  readonly turnSignal: AbortSignal;
  readonly chunkSignal: AbortSignal;
  chunkBoundaryReason(): string | null;
  beginChunk(): AbortSignal;
  flushEvents(): Promise<void>;
}

export interface ResolveRunSoftTimeoutOptions {
  useHostedDefault?: boolean;
  backgroundFunction?: boolean;
}

export { isHostedRuntime, isShortRequestWallRuntime };

export function resolveRunSoftTimeoutMs(
  overrideMs?: number,
  options?: ResolveRunSoftTimeoutOptions,
): number {
  const hosted = isHostedRuntime();
  const longRunningHost = isLongRunningHostedRuntime();
  const background = options?.backgroundFunction === true;
  const hostedForegroundCeilingMs =
    getAppConfig().agent.hostedRunSoftTimeoutCeilingMs ??
    (longRunningHost
      ? LONG_RUNNING_HOST_RUN_SOFT_TIMEOUT_MS
      : HOSTED_SOFT_TIMEOUT_CEILING_MS);
  const ceiling = background
    ? BACKGROUND_SOFT_TIMEOUT_CEILING_MS
    : hostedForegroundCeilingMs;
  const clampHosted = (ms: number): number =>
    hosted && ms > ceiling ? ceiling : ms;

  if (typeof overrideMs === "number" && Number.isFinite(overrideMs)) {
    return clampHosted(Math.max(0, overrideMs));
  }
  const configured = getAppConfig().agent.runSoftTimeoutMs;
  if (configured !== undefined) return clampHosted(configured);
  if (background) {
    return hosted ? BACKGROUND_SOFT_TIMEOUT_CEILING_MS : 0;
  }
  if (!options?.useHostedDefault || !hosted) return 0;
  return longRunningHost
    ? hostedForegroundCeilingMs
    : Math.min(DEFAULT_HOSTED_RUN_SOFT_TIMEOUT_MS, hostedForegroundCeilingMs);
}

export function resolveCompletedRunRetentionMs(): number {
  return (
    getAppConfig().agent.completedRunRetentionMs ??
    DEFAULT_COMPLETED_RUN_RETENTION_MS
  );
}

export function resolveErroredRunRetentionMs(): number {
  return (
    getAppConfig().agent.erroredRunRetentionMs ??
    DEFAULT_ERRORED_RUN_RETENTION_MS
  );
}

export function resolveBackgroundRunHardTimeoutMs(): number {
  return getAppConfig().agent.backgroundRunHardTimeoutMs;
}

export function resolveBackgroundAutomationSoftTimeoutMs(
  overrideMs?: number,
): number {
  const budget = Math.max(
    1_000,
    resolveBackgroundRunHardTimeoutMs() -
      BACKGROUND_AUTOMATION_SOFT_TIMEOUT_HEADROOM_MS,
  );
  const resolved = resolveRunSoftTimeoutMs(overrideMs, {
    useHostedDefault: true,
    backgroundFunction: true,
  });
  return resolved > 0 ? Math.min(resolved, budget) : 0;
}

function isTerminalRunEvent(event: AgentChatEvent): boolean {
  return (
    event.type === "done" ||
    event.type === "error" ||
    event.type === "missing_api_key" ||
    event.type === "loop_limit" ||
    event.type === "auto_continue"
  );
}

interface PendingRunEventPublication {
  runEvent: RunEvent;
  bumpsProgress: boolean;
  progressCarried?: boolean;
  resolve: () => void;
  reject: (error: unknown) => void;
  settled: boolean;
}

interface PendingRunEventWrite {
  write: () => Promise<void>;
  publications: PendingRunEventPublication[];
}

interface RunEventBatch {
  events: Array<{ seq: number; eventAt: number; eventData: string }>;
  pendingWrite: PendingRunEventWrite;
  bumpsProgress: boolean;
}

function isBatchableRunEvent(event: AgentChatEvent): boolean {
  return (
    event.type !== "tool_start" &&
    event.type !== "tool_done" &&
    !isTerminalRunEvent(event)
  );
}

const retainedPrivateRepliesWithText = new WeakSet<AgentChatEvent>();
const retainedPrivateCompletedUiTools = new WeakSet<AgentChatEvent>();

export function carriesAssistantText(event: AgentChatEvent): boolean {
  return (
    event.type === "text" &&
    (event.text.trim().length > 0 || retainedPrivateRepliesWithText.has(event))
  );
}

/**
 * A tool result with no later assistant text is an unfinished turn, not a
 * successful terminal response. Keep this predicate beside the run-manager's
 * terminal synthesis so the run-manager and production continuation paths use
 * the same boundary evidence.
 *
 * A FAILED tool result counts too. Skipping it made the verdict depend on
 * whether some earlier call in the same turn happened to succeed: a turn ending
 * on `resources` ok then `web_request` failed continued, while the same turn
 * with both failing terminated as a plain `done`. The client can only render
 * "stopped after these actions ... without sending a final message" for that,
 * so the tool's real error — an expired handoff URL, a missing credential —
 * never reached the user, and typing "continue" by hand was the only way to see
 * it. The model has not read the error yet at this point, which makes a failed
 * tail strictly more unfinished than a successful one.
 */
export function endsAfterToolResultWithoutAssistantFinal(
  run: ActiveRun,
): boolean {
  let toolResultAfterLastAssistantText = false;
  for (const { event } of run.events) {
    if (event.type === "done" && event.reason === "action_settled") {
      toolResultAfterLastAssistantText = false;
      continue;
    }
    if (carriesAssistantText(event)) {
      toolResultAfterLastAssistantText = false;
      continue;
    }
    if (event.type === "tool_done") {
      if (event.approvalPause === true) return false;
      toolResultAfterLastAssistantText =
        event.isError === true ||
        (event.chatUI === undefined &&
          event.mcpApp === undefined &&
          !retainedPrivateCompletedUiTools.has(event));
      continue;
    }
    if (
      event.type === "clear" ||
      event.type === "error" ||
      event.type === "missing_api_key" ||
      event.type === "connection_required" ||
      event.type === "auto_continue" ||
      event.type === "loop_limit"
    ) {
      toolResultAfterLastAssistantText = false;
    }
  }
  return toolResultAfterLastAssistantText;
}

export function endsDuringActionPreparation(run: ActiveRun): boolean {
  let preparingAction = false;
  for (const { event } of run.events) {
    if (
      isPreparingActionActivityEvent(event) ||
      event.type === "tool_input_start" ||
      event.type === "tool_input_delta"
    ) {
      preparingAction = true;
      continue;
    }
    if (
      carriesAssistantText(event) ||
      event.type === "tool_start" ||
      event.type === "tool_done" ||
      event.type === "approval_required" ||
      event.type === "connection_required" ||
      event.type === "clear" ||
      event.type === "error" ||
      event.type === "missing_api_key" ||
      event.type === "auto_continue" ||
      event.type === "loop_limit"
    ) {
      preparingAction = false;
    }
  }
  return preparingAction;
}

function terminalEventForcesErroredStatus(event: AgentChatEvent | null) {
  return event?.type === "error" || event?.type === "missing_api_key";
}

function terminalReasonForRun(
  finalStatus: "completed" | "truncated" | "errored" | "aborted",
  terminalEvent: AgentChatEvent | null,
  abortReason: string | undefined,
  completionError: unknown,
): string {
  if (
    finalStatus !== "aborted" &&
    completionError &&
    terminalEvent?.type === "auto_continue"
  ) {
    return "completion_error";
  }
  if (terminalEvent?.type === "auto_continue") {
    return terminalEvent.reason || "auto_continue";
  }
  if (terminalEvent?.type === "loop_limit") return "loop_limit";
  if (terminalEvent?.type === "missing_api_key") return "missing_api_key";
  if (terminalEvent?.type === "error") {
    return `error:${terminalEvent.errorCode || "unknown"}`;
  }
  if (finalStatus === "truncated") return "stream_ended";
  if (finalStatus === "aborted") return `aborted:${abortReason ?? "user"}`;
  if (completionError) return "completion_error";
  if (finalStatus === "errored") return "error:unknown";
  return "done";
}

function emitRunBoundaryTrackingEvent(args: {
  runId: string;
  threadId: string;
  reason: string;
  recovered: boolean;
  boundaryIndex: number;
  dispatchMode?: string;
  model?: string;
  engineName?: string;
  userId?: string;
}): void {
  const properties: Record<string, unknown> = {
    source: "agent_run_manager",
    run_id: args.runId,
    thread_id: args.threadId,
    reason: args.reason,
    recovered: args.recovered,
    boundary_index: args.boundaryIndex,
    dispatch_mode: args.dispatchMode,
    model: args.model,
    engine: args.engineName,
  };
  for (const key of Object.keys(properties)) {
    if (properties[key] === undefined) delete properties[key];
  }
  try {
    void Promise.all([
      import("../tracking/registry.js"),
      import("../observability/tracking-identity.js"),
    ])
      .then(([{ track }, { trackingIdentityProperties }]) => {
        track(
          "agent_run_boundary",
          { ...properties, ...trackingIdentityProperties() },
          { userId: args.userId },
        );
      })
      .catch(() => {});
    // coercion-ok: a boundary counter must never affect the run it counts.
  } catch {
    // Tracking must never affect the agent run or its persisted status.
  }
}

function emitRunTerminalTrackingEvent(args: {
  runId: string;
  threadId: string;
  turnId: string;
  status: "completed" | "errored" | "aborted" | "truncated";
  terminalReason: string;
  errorCode?: string;
  dispatchMode?: string;
  abortReason?: string;
  durationMs: number;
  model?: string;
  engineName?: string;
  userId?: string;
  attemptCount?: number;
  blockedTool?: string;
  blockedBy?: UnknownWriteCause;
}): void {
  try {
    recordAgentRun({
      status: args.status,
      terminalReason: args.terminalReason,
      errorCode: args.errorCode,
      requestModel: args.model,
      providerName: args.engineName,
      supportedModels: args.engineName
        ? getAgentEngineEntry(args.engineName)?.supportedModels
        : undefined,
    });
    // coercion-ok: metrics must never affect the agent run or its status.
  } catch {
    // Metrics must never affect the agent run or its persisted status.
  }
  // An abort is reported by the SQL write that ended the row, which may be
  // another process's stop; reporting it here too would double-count it.
  if (args.status === "aborted") return;
  void trackRunTerminal(
    {
      runId: args.runId,
      threadId: args.threadId,
      turnId: args.turnId,
      status: args.status,
      terminalReason: args.terminalReason,
      errorCode: args.errorCode,
      dispatchMode: args.dispatchMode,
      abortReason: args.abortReason,
      durationMs: args.durationMs,
      model: args.model,
      engineName: args.engineName,
      attemptCount: args.attemptCount,
      blockedTool: args.blockedTool,
      blockedBy: args.blockedBy,
    },
    { userId: args.userId },
  );
}

function abortInMemoryRun(
  run: ActiveRun,
  reason: string = "user",
  stop?: UserStopOptions,
) {
  run.abortReason = reason;
  run.status = "aborted";
  if (threadToRun.get(run.threadId) === run.runId) {
    threadToRun.delete(run.threadId);
  }
  run.abort.abort(reason);
  if (run.hydrateJournal) {
    const publish = () => publishAbortTerminal(run, reason, stop);
    run.abortTerminalPublication ??= run
      .hydrateJournal()
      .then(publish, publish);
    return;
  }
  void publishAbortTerminal(run, reason, stop);
}

function publishAbortTerminal(
  run: ActiveRun,
  reason: string,
  stop?: UserStopOptions,
): Promise<void> | void {
  const existingTerminalEvent = [...run.events]
    .reverse()
    .find((event) => isTerminalRunEvent(event.event));
  const terminalRunEvent = existingTerminalEvent ??
    run.pendingAbortEvent ?? {
      seq: allocateRunEventSeq(run),
      event: terminalEventForAbortReason(reason, stop),
    };
  if (!existingTerminalEvent && !run.pendingAbortEvent) {
    run.pendingAbortEvent = terminalRunEvent;
    const publishTerminal = () => {
      run.pendingAbortEvent = undefined;
      run.events.push(terminalRunEvent);
      for (const subscriber of run.subscribers) {
        try {
          subscriber(terminalRunEvent);
        } catch {
          // coercion-ok: one disconnected subscriber must not block terminal delivery.
          // ignore — subscriber is being removed below
        }
      }
      run.subscribers.clear();
    };
    if (run.flushEvents) {
      return run
        .flushEvents()
        .catch((error) => reportAbortFlushFailure(run, error))
        .then(publishTerminal);
    }
    publishTerminal();
    return;
  }
  if (!existingTerminalEvent && run.pendingAbortEvent) return;
  for (const subscriber of run.subscribers) {
    try {
      subscriber(terminalRunEvent);
    } catch {
      // ignore — subscriber is being removed below
    }
  }
  run.subscribers.clear();
}

export function startRun(
  runId: string,
  threadId: string,
  runFn: (
    send: (event: AgentChatEvent) => Promise<void>,
    signal: AbortSignal,
    control: RunChunkControl,
  ) => Promise<void>,
  onComplete?: (run: ActiveRun) => void | Promise<void>,
  options?: StartRunOptions,
): StartedRun {
  if (options?.runRowAlreadyInserted && options.afterRunInsert) {
    throw new Error("Run admission checks require a new run row.");
  }
  if (
    options?.softTimeoutDeadlineAt !== undefined &&
    !Number.isFinite(options.softTimeoutDeadlineAt)
  ) {
    throw new Error("Run soft-timeout deadline must be a finite timestamp.");
  }
  const existingRunId = threadToRun.get(threadId);
  let supersededRun: StartedRun | undefined;
  let inheritedSubscribers: Array<(event: RunEvent) => void> = [];
  if (existingRunId) {
    if (existingRunId === runId) {
      const existingRun = activeRuns.get(existingRunId);
      if (existingRun?.status === "running") {
        // Detached before the abort: its terminal would take the sequence the
        // replacement's first event uses, and close the stream ahead of it.
        inheritedSubscribers = [...existingRun.subscribers];
        existingRun.subscribers.clear();
        abortInMemoryRun(existingRun, "superseded");
        supersededRun = existingRun;
      }
    } else {
      abortRun(existingRunId);
    }
  }

  const abort = new AbortController();
  const isRunAborted = (): boolean => abort.signal.aborted;
  const recoverChunkBoundaries = options?.recoverChunkBoundaries === true;
  let chunkAbort: AbortController | null = recoverChunkBoundaries
    ? new AbortController()
    : null;
  let chunkBoundaryReason: string | null = null;
  let chunkSoftTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  let armChunkSoftTimeout: () => void = () => {};
  let recoverableRunDeadlineAt: number | null = null;
  let recoveredChunkBoundaries = 0;
  let pendingBoundary: {
    reason: "no_progress" | "run_timeout";
    diagnostic: { silentForMs?: number; lastEventType?: string };
    index: number;
  } | null = null;
  const settleBoundary = (recovered: boolean) => {
    const boundary = pendingBoundary;
    if (!boundary) return;
    pendingBoundary = null;
    recordRunBoundaryDiagnostic(
      boundary.reason,
      boundary.diagnostic,
      recovered ? "recovered" : "terminal",
    );
    emitRunBoundaryTrackingEvent({
      runId,
      threadId,
      reason: boundary.reason,
      recovered,
      boundaryIndex: boundary.index,
      dispatchMode: options?.dispatchMode,
      model: options?.model,
      engineName: options?.engineName,
      userId: options?.userId,
    });
  };
  if (chunkAbort) {
    abort.signal.addEventListener("abort", () => {
      chunkAbort?.abort(abort.signal.reason);
    });
  }
  const runControl: RunChunkControl = {
    flushEvents: () => flushEventWrites(true),
    get turnSignal() {
      return abort.signal;
    },
    get chunkSignal() {
      return chunkAbort?.signal ?? abort.signal;
    },
    chunkBoundaryReason: () => chunkBoundaryReason,
    beginChunk: () => {
      if (abort.signal.aborted || !chunkAbort) return abort.signal;
      settleBoundary(true);
      chunkBoundaryReason = null;
      if (chunkSoftTimeoutTimer) clearTimeout(chunkSoftTimeoutTimer);
      chunkAbort = new AbortController();
      armChunkSoftTimeout();
      lastRealProgressAt = Date.now();
      consecutiveEmptyModelCalls = 0;
      return chunkAbort.signal;
    },
  };
  let softTimedOut = false;
  let resolveFinalized: () => void = () => {};
  let rejectFinalized: (reason?: unknown) => void = () => {};
  let resolveLivenessReady: (ready: boolean) => void = () => {};
  const finalized = new Promise<void>((resolve, reject) => {
    resolveFinalized = resolve;
    rejectFinalized = reject;
  });
  const livenessReady = new Promise<boolean>((resolve) => {
    resolveLivenessReady = resolve;
  });
  void finalized.catch(() => {});
  const run: StartedRun = {
    runId,
    threadId,
    ...(options?.parentId !== undefined ? { parentId: options.parentId } : {}),
    turnId: options?.turnId ?? runId,
    ...(options?.agentKitApprovalContinuation
      ? { agentKitApprovalContinuation: true }
      : {}),
    events: [],
    status: "running",
    subscribers: new Set(),
    abort,
    nextEventSeq: 0,
    startedAt: Date.now(),
    finalized,
    livenessReady,
  };

  activeRuns.set(runId, run);
  threadToRun.set(threadId, runId);
  for (const subscriber of inheritedSubscribers) {
    subscriberHandoffs.get(subscriber)?.(run);
    run.subscribers.add(subscriber);
  }

  let privateTurn = false;
  const privateReplyEventsForCompletion = new WeakMap<RunEvent, RunEvent>();
  const safeRunError = (error: unknown) =>
    privateTurn ? new Error("Private content omitted") : error;

  const captureRunPersistenceError = (
    error: unknown,
    phase: "insert-run" | "insert-event" | "read-journal",
    extra: Record<string, unknown> = {},
  ) => {
    captureError(safeRunError(error), {
      route: "/_agent-native/agent-chat",
      aiTraceId: runId,
      tags: {
        source: "agent-run-manager",
        phase,
        runStatus: run.status,
      },
      extra: {
        runId,
        threadId,
        eventCount: run.events.length,
        startedAt: run.startedAt,
        ...extra,
      },
      contexts: {
        agentRun: {
          runId,
          threadId,
          status: run.status,
          phase,
          eventCount: run.events.length,
          startedAt: run.startedAt,
        },
      },
    });
  };

  // Persist run to SQL without blocking the response. Keep the promise so
  // final status cannot race ahead of a slow initial INSERT and then get
  // overwritten by a late row stuck at status='running'.
  const insertOptions =
    options?.dispatchMode || options?.turnInitiator || options?.afterRunInsert
      ? {
          ...(options?.dispatchMode
            ? { dispatchMode: options.dispatchMode }
            : {}),
          ...(options?.turnInitiator
            ? { turnInitiator: options.turnInitiator }
            : {}),
          ...(options.afterRunInsert
            ? { afterInsert: options.afterRunInsert }
            : {}),
        }
      : undefined;
  const servicePrincipalRunStart = Boolean(
    options?.turnInitiator &&
    parseServiceIdentityEmail(options.turnInitiator.email),
  );
  let servicePrincipalStartRefused = false;
  const insertedRun = (
    options?.runRowAlreadyInserted && !servicePrincipalRunStart
      ? Promise.resolve()
      : insertOptions
        ? insertRun(runId, threadId, options?.turnId, insertOptions)
        : insertRun(runId, threadId, options?.turnId)
  ).catch((error) => {
    captureRunPersistenceError(error, "insert-run");
    if (error instanceof ServicePrincipalRefusedError) {
      servicePrincipalStartRefused = true;
    }
    if (
      options?.executionLease ||
      error instanceof ServicePrincipalRefusedError
    )
      throw error;
  });
  // A same-id replacement appends to the superseded run's journal. That run's
  // queued events must land before this one claims the lease that fences it out.
  const insertRunPromise = supersededRun
    ? insertedRun.then(async () => {
        try {
          await supersededRun.waitForPersistence?.();
          await supersededRun.flushEvents?.();
        } catch {
          // coercion-ok: the superseded run reports its own write failure; this run continues from what the journal holds.
        }
      })
    : insertedRun;
  let journalHydration: Promise<void> | undefined;
  const hydrateSupersededJournal = (): Promise<void> => {
    journalHydration ??= insertRunPromise
      .then(async () => {
        const history = (await getRunEventsSince(runId, 0)).map(
          ({ seq, eventData }): RunEvent => ({
            seq,
            event: JSON.parse(eventData) as AgentChatEvent,
          }),
        );
        // In-memory replay indexes run.events by seq, so history goes in front.
        run.events.unshift(...history);
        run.nextEventSeq = (history.at(-1)?.seq ?? -1) + 1;
        for (const runEvent of history) {
          for (const subscriber of run.subscribers) {
            try {
              subscriber(runEvent);
            } catch {
              run.subscribers.delete(subscriber);
            }
          }
        }
      })
      .catch((error) => {
        run.journalUnreadable = true;
        captureRunPersistenceError(error, "read-journal");
        throw error;
      })
      .finally(() => {
        run.hydrateJournal = undefined;
      });
    return journalHydration;
  };
  if (supersededRun) run.hydrateJournal = hydrateSupersededJournal;
  const waitForRunInsert = async (): Promise<void> => {
    try {
      await insertRunPromise;
    } catch (error) {
      if (!servicePrincipalStartRefused) throw error;
    }
  };

  let executionLeaseClaimFailed = false;
  const stoppedByRequest = () =>
    run.status === "aborted" &&
    isRequestedStopAbortReason(run.abortReason ?? "");
  const handleExecutionLeaseClaimFailure = (error: unknown): undefined => {
    executionLeaseClaimFailed = true;
    // A Stop makes the row unclaimable, so the refusal must not rename it.
    if (!stoppedByRequest()) {
      abortInMemoryRun(
        run,
        error instanceof TurnExecutionLeaseBusyError
          ? "execution-lease-busy"
          : "execution-lease-claim-failed",
      );
    }
    captureError(error, {
      route: "/_agent-native/agent-chat",
      aiTraceId: runId,
      tags: {
        source: "agent-run-manager",
        phase: "execution-lease-claim",
        errorCode:
          error instanceof TurnExecutionLeaseBusyError
            ? error.code
            : "execution_lease_claim_failed",
      },
      extra: { runId, threadId, turnId: run.turnId },
    });
    return undefined;
  };
  // A superseded run renews its lease until it finalizes, so an earlier claim
  // is refused as busy. After the bound it still holds the lease, and the claim
  // is refused rather than running beside it.
  const waitForSupersededRun = async (): Promise<void> => {
    if (!supersededRun) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      // coercion-ok: a failed finalization is the superseded run's to report; the claim decides whether this run may start.
      supersededRun.finalized.catch(() => {}),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, SUPERSEDED_RUN_SETTLE_MS);
      }),
    ]);
    clearTimeout(timer);
  };
  // Another server's Stop is known here only from the row.
  const adoptStopBehindClaimFailure = async (): Promise<void> => {
    if (abort.signal.aborted) return;
    try {
      const state = await getRunAbortState(runId);
      if (state.aborted && isRequestedStopAbortReason(state.reason ?? "user")) {
        adoptPersistedAbort(state);
      }
    } catch (error) {
      captureError(error, {
        route: "/_agent-native/agent-chat",
        aiTraceId: runId,
        tags: {
          source: "agent-run-manager",
          phase: "execution-lease-claim-abort-state-read",
        },
        extra: { runId, threadId, turnId: run.turnId },
      });
    }
  };
  const executionFencePromise: Promise<ExecutionFence | undefined> =
    options?.executionLease
      ? insertRunPromise
          .then(waitForSupersededRun)
          .then(() => claimTurnExecutionLease(threadId, run.turnId, runId))
          .catch(async (error: unknown) => {
            await adoptStopBehindClaimFailure();
            return handleExecutionLeaseClaimFailure(error);
          })
      : Promise.resolve(undefined);
  const withWorkerFence = async <T>(
    work: () => Promise<T>,
    fenceOptions?: { outlivesStop?: boolean },
  ): Promise<T> => {
    if (!options?.executionLease) return work();
    const fence = await executionFencePromise;
    if (!fence) throw new MissingExecutionFenceError();
    return withExecutionFence(
      fenceOptions?.outlivesStop ? { ...fence, outlivesStop: true } : fence,
      work,
    );
  };

  const lostOwnFenceToDurableAbort = async (
    error: unknown,
  ): Promise<boolean> => {
    if (!(error instanceof StaleExecutionFenceError)) return false;
    const fence = await executionFencePromise;
    if (
      fence === undefined ||
      error.fence.threadId !== fence.threadId ||
      error.fence.turnId !== fence.turnId ||
      error.fence.runId !== fence.runId ||
      error.fence.generation !== fence.generation
    ) {
      return false;
    }
    try {
      return await isExecutionLeaseRevokedByAbort(fence);
    } catch (confirmationError) {
      captureError(safeRunError(confirmationError), {
        route: "/_agent-native/agent-chat",
        aiTraceId: runId,
        tags: {
          source: "agent-run-manager",
          phase: "execution-lease-abort-confirmation",
        },
        extra: { runId, threadId, turnId: run.turnId },
      });
      return false;
    }
  };

  let persistenceChain: Promise<void> = Promise.resolve();
  const pendingEventWrites: PendingRunEventWrite[] = [];
  let persistenceDrain: Promise<void> | null = null;
  let persistenceFailure: unknown;
  let persistenceFailureBlocked = false;
  const flushEventWrites = (retryAfterFailure: boolean): Promise<void> => {
    if (
      persistenceFailure instanceof AgentRunEventNotPersistedError &&
      persistenceFailure.terminalRun
    ) {
      const failed = Promise.reject(persistenceFailure);
      persistenceChain = failed;
      return failed;
    }
    if (persistenceDrain) {
      const activeDrain = persistenceDrain;
      const settledDrain = retryAfterFailure
        ? activeDrain.catch((error) => {
            if (
              error instanceof AgentRunEventNotPersistedError &&
              error.terminalRun
            ) {
              throw error;
            }
          })
        : activeDrain;
      const flush = settledDrain.then(() =>
        pendingEventWrites.length > 0
          ? flushEventWrites(retryAfterFailure)
          : undefined,
      );
      persistenceChain = flush;
      return flush;
    }
    if (pendingEventWrites.length === 0) {
      persistenceChain = Promise.resolve();
      return persistenceChain;
    }
    if (persistenceFailureBlocked && !retryAfterFailure) {
      const blocked = Promise.reject(persistenceFailure);
      persistenceChain = blocked;
      return blocked;
    }
    if (retryAfterFailure) {
      persistenceFailure = undefined;
      persistenceFailureBlocked = false;
    }
    const drain = Promise.resolve().then(async () => {
      while (pendingEventWrites.length > 0) {
        const pending = pendingEventWrites[0];
        try {
          await pending.write();
        } catch (error) {
          const terminalRun =
            error instanceof AgentRunEventNotPersistedError &&
            error.terminalRun;
          persistenceFailure = error;
          persistenceFailureBlocked = true;
          for (const queued of pendingEventWrites) {
            for (const publication of queued.publications) {
              if (publication.settled) continue;
              publication.settled = true;
              publication.reject(error);
            }
          }
          if (terminalRun) {
            pendingEventWrites.length = 0;
            openEventBatch = null;
          }
          throw error;
        }
        pendingEventWrites.shift();
        for (const publication of pending.publications) {
          publishRunEvent(publication.runEvent, {
            bumpsProgress: publication.bumpsProgress,
            carried: publication.progressCarried === true,
          });
          if (publication.settled) continue;
          publication.settled = true;
          publication.resolve();
        }
      }
    });
    const activeDrain = drain.finally(() => {
      if (persistenceDrain === activeDrain) persistenceDrain = null;
    });
    persistenceDrain = activeDrain;
    persistenceChain = activeDrain;
    return activeDrain;
  };
  run.waitForPersistence = supersededRun
    ? async () => {
        await insertRunPromise;
        // A durable abort appends to the journal, so the history is read first.
        // coercion-ok: journalUnreadable records a failed read; Stop must still be written.
        await hydrateSupersededJournal().catch(() => {});
      }
    : () => insertRunPromise;
  run.flushEvents = () => flushEventWrites(true);
  // Streamed deltas arrive hundreds per tool call, and a write tool waits for
  // every queued event to persist first; one round trip per event put tens of
  // seconds between the model finishing and the tool starting.
  let openEventBatch = null as RunEventBatch | null;

  const PROGRESS_BUMP_INTERVAL_MS = 1_000;
  let lastProgressBumpAt = 0;
  let progressWriteInFlight: Promise<void> | null = null;
  let progressWriteTimer: ReturnType<typeof setTimeout> | null = null;
  let progressWritePending = false;
  let progressWriteAttempts = 0;
  let progressWriteFailures = 0;
  let consecutiveProgressWriteFailures = 0;
  const preparingActivityBytes = new Map<string, number>();
  const preparingActivityTools = new Map<string, string>();
  const preparingActivityRestartHighWater = new Map<string, number>();
  let eventPersistenceErrorCaptured = false;
  const recordProgressWriteFailure = (error: unknown, kind: string) => {
    progressWriteFailures += 1;
    consecutiveProgressWriteFailures += 1;
    if (progressWriteFailures === 1 || progressWriteFailures % 10 === 0) {
      const capturedError =
        error instanceof Error ? error : new Error(String(error));
      console.error(
        `[run-manager] durable progress write ${kind} failed`,
        runId,
        {
          attempts: progressWriteAttempts,
          failures: progressWriteFailures,
          consecutiveFailures: consecutiveProgressWriteFailures,
          eventCount: run.events.length,
        },
        capturedError,
      );
      captureError(capturedError, {
        route: "/_agent-native/agent-chat",
        tags: {
          source: "agent-run-manager",
          phase: "progress",
          kind,
          consecutiveFailures: String(consecutiveProgressWriteFailures),
        },
        aiTraceId: runId,
        extra: {
          runId,
          threadId,
          attempts: progressWriteAttempts,
          failures: progressWriteFailures,
          eventCount: run.events.length,
        },
      });
    }
  };
  const writeProgress = async (): Promise<void> => {
    let updated = await bumpRunProgress(runId);
    if (updated === false) {
      await insertRunPromise;
      updated = await bumpRunProgress(runId);
    }
    if (updated === false) {
      if (run.status !== "running") return;
      const persistedStatus = await getRunStatus(runId);
      if (run.status !== "running") return;
      if (persistedStatus !== null && persistedStatus !== "running") {
        abortInMemoryRun(run, "displaced");
        return;
      }
      recordProgressWriteFailure(
        new Error("Durable progress update affected no running run row"),
        "no-row",
      );
      progressWritePending = true;
      return;
    }
    consecutiveProgressWriteFailures = 0;
  };
  function startProgressWrite(): void {
    if (
      !progressWritePending ||
      progressWriteInFlight ||
      openEventBatch ||
      run.status !== "running"
    ) {
      return;
    }
    progressWritePending = false;
    lastProgressBumpAt = Date.now();
    progressWriteAttempts += 1;
    const write = withWorkerFence(writeProgress)
      .catch((error: unknown) => {
        recordProgressWriteFailure(error, "error");
        progressWritePending = true;
      })
      .finally(() => {
        progressWriteInFlight = null;
        scheduleProgressWrite();
      });
    progressWriteInFlight = write;
  }
  function scheduleProgressWrite(): void {
    if (
      !progressWritePending ||
      progressWriteInFlight ||
      progressWriteTimer ||
      run.status !== "running"
    ) {
      return;
    }
    const delayMs = Math.max(
      0,
      lastProgressBumpAt + PROGRESS_BUMP_INTERVAL_MS - Date.now(),
    );
    if (delayMs === 0) {
      startProgressWrite();
      return;
    }
    progressWriteTimer = setTimeout(() => {
      progressWriteTimer = null;
      startProgressWrite();
    }, delayMs);
  }
  const bumpProgressIfDue = () => {
    progressWritePending = true;
    scheduleProgressWrite();
  };
  const takeProgressBumpForFlush = (batchBumpsProgress: boolean): boolean => {
    if (
      (!batchBumpsProgress && !progressWritePending) ||
      progressWriteInFlight ||
      run.status !== "running" ||
      Date.now() - lastProgressBumpAt < PROGRESS_BUMP_INTERVAL_MS
    ) {
      return false;
    }
    if (progressWriteTimer) clearTimeout(progressWriteTimer);
    progressWriteTimer = null;
    progressWritePending = false;
    lastProgressBumpAt = Date.now();
    progressWriteAttempts += 1;
    return true;
  };
  const shouldBumpProgressForEvent = (event: AgentChatEvent): boolean => {
    if (event.type === "clear") {
      for (const [key, bytes] of preparingActivityBytes) {
        const toolKey = preparingActivityTools.get(key) ?? key;
        preparingActivityRestartHighWater.set(
          toolKey,
          Math.max(preparingActivityRestartHighWater.get(toolKey) ?? 0, bytes),
        );
      }
      preparingActivityBytes.clear();
      preparingActivityTools.clear();
    }
    if (isNonProgressEventType(event.type)) return false;
    if (event.type === "activity" && isPreparingActionActivityEvent(event)) {
      const toolKey = event.tool?.trim() || event.label.trim();
      const activityKey = `${toolKey}:${event.id?.trim() || "no-id"}`;
      const progressBytes =
        typeof event.progressBytes === "number" &&
        Number.isFinite(event.progressBytes) &&
        event.progressBytes >= 0
          ? Math.floor(event.progressBytes)
          : undefined;
      if (progressBytes === undefined) return false;
      const restartHighWater =
        preparingActivityRestartHighWater.get(toolKey) ?? 0;
      if (!event.id?.trim()) {
        if (progressBytes <= restartHighWater) return false;
        preparingActivityTools.set(activityKey, toolKey);
        preparingActivityBytes.set(
          activityKey,
          Math.max(preparingActivityBytes.get(activityKey) ?? 0, progressBytes),
        );
        if (preparingActivityRestartHighWater.has(toolKey)) {
          preparingActivityRestartHighWater.set(
            toolKey,
            Math.max(restartHighWater, progressBytes),
          );
        }
        return progressBytes > 0;
      }
      const previousBytes = Math.max(
        preparingActivityBytes.get(activityKey) ?? 0,
        restartHighWater,
      );
      if (
        !preparingActivityBytes.has(activityKey) &&
        progressBytes === 0 &&
        !preparingActivityRestartHighWater.has(toolKey)
      ) {
        preparingActivityTools.set(activityKey, toolKey);
        preparingActivityBytes.set(activityKey, 0);
        preparingActivityRestartHighWater.set(toolKey, 0);
        return true;
      }
      if (progressBytes <= previousBytes) {
        preparingActivityTools.set(activityKey, toolKey);
        preparingActivityBytes.set(
          activityKey,
          Math.max(previousBytes, progressBytes),
        );
        return false;
      }
      preparingActivityTools.set(activityKey, toolKey);
      preparingActivityBytes.set(activityKey, progressBytes);
      if (preparingActivityRestartHighWater.has(toolKey)) {
        preparingActivityRestartHighWater.set(
          toolKey,
          Math.max(
            preparingActivityRestartHighWater.get(toolKey) ?? 0,
            progressBytes,
          ),
        );
      }
      return true;
    }
    if (event.type === "tool_start" || event.type === "tool_done") {
      preparingActivityBytes.clear();
      preparingActivityTools.clear();
      preparingActivityRestartHighWater.clear();
    }
    if (event.type === "done" || event.type === "error") {
      preparingActivityBytes.clear();
      preparingActivityTools.clear();
      preparingActivityRestartHighWater.clear();
    }
    return true;
  };

  let lastRealProgressAt = Date.now();
  // Every completed model call refreshes the silence clock (its result is still
  // being processed), so a loop of calls that produce no text, tool call or
  // result is caught by counting consecutive empty calls instead.
  let consecutiveEmptyModelCalls = 0;
  let modelCallHadProgress = false;
  let inFlightWorkCount = 0;
  let inFlightMarkerSince: number | null = null;
  let inFlightMarkerWrite = Promise.resolve();
  const mirrorInFlightMarker = (inFlight: boolean) => {
    const markerSince = inFlight ? Date.now() : inFlightMarkerSince;
    if (inFlight) {
      inFlightMarkerSince = markerSince;
    } else {
      inFlightMarkerSince = null;
    }
    inFlightMarkerWrite = inFlightMarkerWrite
      .catch(() => undefined)
      .then(() =>
        withWorkerFence(() =>
          setRunInFlightMarker(runId, inFlight, markerSince ?? undefined),
        ),
      )
      .catch((error: unknown) => {
        console.error(
          `[run-manager] failed to mirror in-flight marker (${inFlight ? "set" : "clear"})`,
          runId,
          error instanceof Error ? error.message : error,
        );
      });
  };
  const trackInFlightWork = (event: AgentChatEvent) => {
    const delta = inFlightWorkDelta(event);
    if (delta === 0) return;
    const wasIdle = inFlightWorkCount === 0;
    inFlightWorkCount = Math.max(0, inFlightWorkCount + delta);
    if (wasIdle && inFlightWorkCount > 0) {
      mirrorInFlightMarker(true);
    } else if (!wasIdle && inFlightWorkCount === 0) {
      mirrorInFlightMarker(false);
    }
  };
  let checkpointRunBoundaryTask: Promise<void> = Promise.resolve();
  let checkpointAbortInFlight = false;
  let checkpointPersistenceFailed = false;
  let checkpointStatusReadFailed = false;
  let checkpointUnknownStatus: string | null = null;
  let checkpointObservedTerminalStatus: Exclude<RunStatus, "running"> | null =
    null;
  const observeCheckpointRunStatus = (
    persistedRun: Awaited<ReturnType<typeof getRunById>>,
    context: "after checkpoint persistence" | "after checkpoint rejection",
  ): "missing" | "unknown" | "running" | "terminal" => {
    if (!persistedRun) {
      checkpointStatusReadFailed = true;
      console.error(`[run-manager] run row missing ${context}`, runId);
      return "missing";
    }
    if (!isKnownRunStatus(persistedRun.status)) {
      checkpointUnknownStatus = persistedRun.status;
      return "unknown";
    }
    if (persistedRun.status === "running") return "running";

    checkpointObservedTerminalStatus = persistedRun.status;
    run.status = persistedRun.status;
    if (persistedRun.status === "aborted") {
      run.abortReason = persistedRun.terminalReason?.startsWith("aborted:")
        ? persistedRun.terminalReason.slice("aborted:".length)
        : undefined;
    }
    return "terminal";
  };
  let runDriverSettled = false;
  let pendingTerminalEvent: RunEvent | null = null;
  let persistedCheckpointTerminalEvent: RunEvent | null = null;
  const rememberPersistedCheckpointTerminalEvent = (
    persistedRun: Awaited<ReturnType<typeof getRunById>>,
    checkpointEvent: AgentChatEvent,
  ) => {
    if (persistedRun?.status !== "truncated") return;
    const persistedReason = persistedRun.terminalReason;
    const persistedContinuationReason = CONTINUATION_REASONS.find(
      (reason) => reason === persistedReason,
    );
    const reason =
      persistedContinuationReason ??
      (checkpointEvent.type === "auto_continue"
        ? checkpointEvent.reason
        : "stream_ended");
    persistedCheckpointTerminalEvent = {
      seq: peekRunEventSeq(run),
      event: { type: "auto_continue", reason },
    };
  };
  const checkpointRunBoundary = (
    event: AgentChatEvent,
    terminalReason: "no_progress" | "run_timeout",
    diagnostic: { silentForMs?: number; lastEventType?: string },
  ): Promise<void> => {
    if (
      checkpointAbortInFlight ||
      run.status !== "running" ||
      abort.signal.aborted
    )
      return checkpointRunBoundaryTask;
    checkpointAbortInFlight = true;
    const task = (async () => {
      let checkpointPersisted = false;
      try {
        await withWorkerFence(() =>
          persistRunCheckpointEvent(
            runId,
            privateTurn ? { ...event, omitFromPersistedHistory: true } : event,
            terminalReason,
          ),
        );
        checkpointPersisted = true;
        let persistedRun: Awaited<ReturnType<typeof getRunById>>;
        try {
          persistedRun = await getRunById(runId);
        } catch (error) {
          checkpointStatusReadFailed = true;
          console.error(
            "[run-manager] could not confirm run status after checkpoint persistence",
            runId,
            error instanceof Error ? error.message : error,
          );
          return;
        }
        const checkpointStatus = observeCheckpointRunStatus(
          persistedRun,
          "after checkpoint persistence",
        );
        if (checkpointStatus !== "running") {
          rememberPersistedCheckpointTerminalEvent(persistedRun, event);
          return;
        }
        softTimedOut = true;
        recordRunBoundaryDiagnostic(terminalReason, diagnostic, "terminal");
        emitRunBoundaryTrackingEvent({
          runId,
          threadId,
          reason: terminalReason,
          recovered: false,
          boundaryIndex: recoveredChunkBoundaries + 1,
          dispatchMode: options?.dispatchMode,
          model: options?.model,
          engineName: options?.engineName,
          userId: options?.userId,
        });
        if (!pendingTerminalEvent && run.status === "running") {
          send(event);
          persistedCheckpointTerminalEvent = pendingTerminalEvent;
        }
      } catch (error) {
        let persistedCheckpointStatus: ReturnType<
          typeof observeCheckpointRunStatus
        > = "running";
        if (
          error instanceof AgentRunEventNotPersistedError &&
          error.terminalRun
        ) {
          try {
            const persistedRun = await getRunById(runId);
            persistedCheckpointStatus = observeCheckpointRunStatus(
              persistedRun,
              "after checkpoint rejection",
            );
            rememberPersistedCheckpointTerminalEvent(persistedRun, event);
          } catch (statusError) {
            checkpointStatusReadFailed = true;
            console.error(
              "[run-manager] could not confirm run status after checkpoint rejection",
              runId,
              statusError instanceof Error ? statusError.message : statusError,
            );
          }
        }
        if (
          !checkpointStatusReadFailed &&
          (persistedCheckpointStatus === "terminal" ||
            (pendingTerminalEvent && !checkpointPersisted))
        ) {
          softTimedOut = true;
        } else if (
          !checkpointStatusReadFailed &&
          persistedCheckpointStatus !== "unknown"
        ) {
          checkpointPersistenceFailed = true;
        }
        if (
          persistedCheckpointStatus !== "terminal" &&
          persistedCheckpointStatus !== "unknown" &&
          !checkpointStatusReadFailed
        ) {
          console.error(
            "[run-manager] could not persist run boundary checkpoint",
            runId,
            error instanceof Error ? error.message : error,
          );
        }
        if (
          !pendingTerminalEvent &&
          persistedCheckpointStatus !== "terminal" &&
          persistedCheckpointStatus !== "unknown" &&
          !checkpointStatusReadFailed
        ) {
          send({
            type: "error",
            error: "The agent could not save its continuation checkpoint.",
            errorCode: "run_checkpoint_persistence_failed",
          });
        }
      } finally {
        abort.abort(run.abortReason ?? terminalReason);
        checkpointAbortInFlight = false;
      }
    })();
    checkpointRunBoundaryTask = task;
    return task;
  };

  const recordRunBoundaryDiagnostic = (
    reason: string,
    diagnostic: { silentForMs?: number; lastEventType?: string },
    disposition: "recovered" | "terminal",
  ) => {
    if (getCurrentRequestDbPoolScope()?.closing) return;
    void retainRequestDbPoolScope(
      withWorkerFence(() =>
        recordRunDiagnostic(
          runId,
          RUN_DIAG_STAGE.runBoundaryReached,
          JSON.stringify({
            reason,
            disposition,
            silentForMs: diagnostic.silentForMs,
            lastEventType: diagnostic.lastEventType,
            inFlightWorkCount,
            eventCount: run.events.length,
            elapsedMs: Date.now() - run.startedAt,
          }),
          // coercion-ok: diagnostic persistence must not create an unhandled rejection.
        ).catch(() => {}),
      ),
    ).catch(() => {});
  };

  const reachRunBoundary = (
    reason: "no_progress" | "run_timeout",
    diagnostic: { silentForMs?: number; lastEventType?: string } = {},
  ) => {
    if (runDriverSettled || run.status !== "running" || abort.signal.aborted)
      return;
    const activeChunkAbort = chunkAbort;
    const canRecoverChunk =
      activeChunkAbort !== null &&
      (recoverableRunDeadlineAt === null ||
        Date.now() < recoverableRunDeadlineAt);
    if (canRecoverChunk) {
      if (activeChunkAbort.signal.aborted) return;
      recoveredChunkBoundaries += 1;
      console.warn(
        `[run-manager] chunk boundary (${reason}) — recovering in-invocation`,
        runId,
        diagnostic,
      );
      pendingBoundary = { reason, diagnostic, index: recoveredChunkBoundaries };
      chunkBoundaryReason = reason;
      activeChunkAbort.abort(reason);
      return;
    }
    if (chunkAbort) chunkBoundaryReason = reason;
    const event: AgentChatEvent = { type: "auto_continue", reason };
    void checkpointRunBoundary(event, reason, diagnostic);
  };

  const checkNoProgressBackstop = () => {
    if (noProgressTimeoutMs <= 0) return;
    if (run.status !== "running" || abort.signal.aborted) return;
    if (inFlightWorkCount > 0) return;
    const silentForMs = Date.now() - lastRealProgressAt;
    const emptyCallLoop =
      consecutiveEmptyModelCalls > MAX_CONSECUTIVE_EMPTY_MODEL_CALLS;
    if (!emptyCallLoop && silentForMs < noProgressTimeoutMs) return;
    const lastEventType = run.events.at(-1)?.event.type;
    if (!chunkAbort) {
      console.error(
        `[run-manager] no real progress for ${noProgressTimeoutMs}ms with no tool ` +
          `or model stream in flight — ` +
          `checkpointing run for continuation`,
        runId,
      );
      captureError(
        new Error(
          `Agent run checkpointed after ${silentForMs}ms of silence (no_progress)`,
        ),
        {
          route: "/_agent-native/agent-chat",
          aiTraceId: runId,
          tags: {
            source: "agent-run-manager",
            phase: "no-progress-backstop",
            terminalReason: "no_progress",
            lastEventType,
          },
          extra: {
            runId,
            threadId,
            silentForMs,
            noProgressTimeoutMs,
            lastEventType,
            eventCount: run.events.length,
          },
        },
      );
    }
    reachRunBoundary("no_progress", { silentForMs, lastEventType });
  };

  let lastAbortCheck = Date.now() - 3000;
  let consecutiveAbortCheckFailures = 0;
  let completionInProgress = false;
  let ownTerminalStatusEstablished = false;
  let terminalStatusWrite: Promise<boolean> | null = null;
  let terminalStatusWriteOutcomeUnknown = false;
  const adoptPersistedAbort = (state: {
    reason?: string;
    shownThroughSeq?: number;
  }) => {
    run.abortPersistenceManaged = true;
    abortInMemoryRun(run, state.reason ?? "user", userStopFrom(state));
  };
  const inspectSqlAbortState = async (
    includeTerminalStatus: boolean,
  ): Promise<void> => {
    // raw-sql-ok: getRunAbortState binds runId through its query args.
    const state = await getRunAbortState(runId);
    if (state.aborted && !abort.signal.aborted) {
      adoptPersistedAbort(state);
      return;
    }
    let status: string | null = null;
    if (
      includeTerminalStatus &&
      !abort.signal.aborted &&
      !ownTerminalStatusEstablished
    ) {
      status = state.status;
      if (status !== null && status !== "running") {
        const pendingStatusWrite = terminalStatusWrite;
        if (pendingStatusWrite) {
          try {
            await pendingStatusWrite;
          } catch (error) {
            if (!terminalStatusWriteOutcomeUnknown) throw error;
            return;
          }
        }
        if (terminalStatusWriteOutcomeUnknown) return;
      }
    }
    if (
      status !== null &&
      status !== "running" &&
      !abort.signal.aborted &&
      !ownTerminalStatusEstablished
    ) {
      abortInMemoryRun(run, "displaced");
    }
  };

  const checkSqlAbort = (): Promise<void> => {
    const now = Date.now();
    if (now - lastAbortCheck < 3000) return Promise.resolve();
    lastAbortCheck = now;
    return inspectSqlAbortState(true)
      .then(() => {
        consecutiveAbortCheckFailures = 0;
      })
      .catch((error) => {
        consecutiveAbortCheckFailures += 1;
        if (
          consecutiveAbortCheckFailures === 3 ||
          consecutiveAbortCheckFailures % 20 === 0
        ) {
          captureError(error, {
            route: "/_agent-native/agent-chat",
            tags: {
              source: "agent-run-manager",
              phase: "abort-check",
              consecutiveFailures: String(consecutiveAbortCheckFailures),
            },
            aiTraceId: runId,
            extra: {
              runId,
              threadId,
              unreadableForMs: consecutiveAbortCheckFailures * 3000,
            },
          });
        }
      });
  };

  const abortForRevokedLease = async () => {
    let lastReadError: unknown;
    const state = await readAbortStateBeforeDeadline(
      // raw-sql-ok: getRunAbortState binds runId through its query args.
      () => getRunAbortState(runId),
      REVOKED_LEASE_ABORT_STATE_DEADLINE_MS,
      (error) => {
        lastReadError = error;
      },
    );
    if (completionInProgress || abort.signal.aborted) return;
    if (state?.aborted) adoptPersistedAbort(state);
    else {
      if (!state) {
        captureError(
          new Error("Could not read the run's abort state in time", {
            cause: lastReadError,
          }),
          {
            route: "/_agent-native/agent-chat",
            aiTraceId: runId,
            tags: {
              source: "agent-run-manager",
              phase: "revoked-lease-abort-state-read",
            },
            extra: { runId, threadId },
          },
        );
      }
      abortInMemoryRun(run, EXECUTION_LEASE_LOST_ABORT_REASON);
    }
  };

  let consecutiveHeartbeatFailures = 0;
  let heartbeatInFlight = false;
  let livenessResolved = false;
  let heartbeatAttempt = 0;
  let unsettledHeartbeats = 0;
  const leaseRenewalDiagnostics = options?.executionLease
    ? new LeaseRenewalDiagnostics(runId, {
        intervalMs: 1_500,
        attemptDeadlineMs: HEARTBEAT_ATTEMPT_DEADLINE_MS,
        maxPending: MAX_UNSETTLED_HEARTBEATS,
      })
    : undefined;
  const heartbeatTimer: ReturnType<typeof setInterval> = setInterval(() => {
    if (!heartbeatInFlight && unsettledHeartbeats < MAX_UNSETTLED_HEARTBEATS) {
      heartbeatInFlight = true;
      const measurement = leaseRenewalDiagnostics?.start(unsettledHeartbeats);
      unsettledHeartbeats += 1;
      const attempt = ++heartbeatAttempt;
      const releaseStuckHeartbeat = setTimeout(() => {
        measurement?.deadlineReached();
        if (heartbeatAttempt === attempt) heartbeatInFlight = false;
      }, HEARTBEAT_ATTEMPT_DEADLINE_MS);
      (options?.executionLease
        ? executionFencePromise.then(async (fence) => {
            if (!fence) return false;
            await renewTurnExecutionLease(fence);
            return true;
          })
        : updateRunHeartbeat(runId).then(() => true)
      )
        .then((livenessConfirmed) => {
          measurement?.settle(
            livenessConfirmed ? "renewed" : "fence_unavailable",
          );
          consecutiveHeartbeatFailures = 0;
          if (livenessConfirmed && !livenessResolved) {
            livenessResolved = true;
            resolveLivenessReady(true);
          }
        })
        .catch((error) => {
          measurement?.settle(
            error instanceof StaleExecutionFenceError ? "fence_lost" : "error",
            error,
          );
          if (error instanceof StaleExecutionFenceError) {
            if (!completionInProgress) return abortForRevokedLease();
            return;
          }
          consecutiveHeartbeatFailures += 1;
          if (consecutiveHeartbeatFailures >= 3) {
            captureError(error, {
              route: "/_agent-native/agent-chat",
              tags: {
                source: "agent-run-manager",
                phase: "heartbeat",
                consecutiveFailures: String(consecutiveHeartbeatFailures),
              },
              aiTraceId: runId,
              extra: { runId, threadId },
            });
          }
        })
        .finally(() => {
          clearTimeout(releaseStuckHeartbeat);
          unsettledHeartbeats -= 1;
          if (heartbeatAttempt === attempt) heartbeatInFlight = false;
        });
    }
    void checkSqlAbort();
    checkNoProgressBackstop();
  }, 1500);
  const softTimeoutMs = resolveRunSoftTimeoutMs(options?.softTimeoutMs, {
    useHostedDefault: options?.useHostedSoftTimeoutDefault === true,
    backgroundFunction: options?.backgroundFunction === true,
  });
  const hasSoftTimeout =
    softTimeoutMs > 0 || options?.softTimeoutDeadlineAt !== undefined;
  const runDeadlineAt = hasSoftTimeout
    ? Math.min(
        softTimeoutMs > 0
          ? Date.now() + softTimeoutMs
          : Number.POSITIVE_INFINITY,
        options?.softTimeoutDeadlineAt ?? Number.POSITIVE_INFINITY,
      )
    : null;
  const noProgressTimeoutMs = resolveRunNoProgressTimeoutMs({
    softTimeoutMs,
    backgroundFunction: options?.backgroundFunction === true,
    overrideMs: options?.noProgressTimeoutMs,
    backgroundOverrideMs: options?.backgroundNoProgressTimeoutMs,
  });
  const softTimeoutTimer =
    hasSoftTimeout && !recoverChunkBoundaries
      ? setTimeout(
          () => {
            const lastEventType = run.events.at(-1)?.event.type;
            reachRunBoundary("run_timeout", {
              ...(lastEventType === undefined ? {} : { lastEventType }),
            });
          },
          Math.max(0, (runDeadlineAt ?? Date.now()) - Date.now()),
        )
      : null;
  if (recoverChunkBoundaries && hasSoftTimeout) {
    recoverableRunDeadlineAt = runDeadlineAt;
    armChunkSoftTimeout = () => {
      if (chunkSoftTimeoutTimer) clearTimeout(chunkSoftTimeoutTimer);
      if (abort.signal.aborted || run.status !== "running") return;
      chunkSoftTimeoutTimer = setTimeout(
        () => {
          chunkSoftTimeoutTimer = null;
          reachRunBoundary("run_timeout", {
            lastEventType: run.events.at(-1)?.event.type,
          });
        },
        Math.max(0, (runDeadlineAt ?? Date.now()) - Date.now()),
      );
    };
    armChunkSoftTimeout();
  }
  const captureRunError = (error: unknown, phase: "run" | "completion") => {
    const errorCode = privateTurn ? undefined : getRunErrorCode(error);
    const engineError =
      !privateTurn && error instanceof EngineError ? error : null;
    captureError(safeRunError(error), {
      route: "/_agent-native/agent-chat",
      aiTraceId: runId,
      errorMessagePolicy: "omit",
      tags: {
        source: "agent-run-manager",
        phase,
        runStatus: run.status,
        softTimedOut: softTimedOut ? "true" : "false",
        abortReason: run.abortReason,
        errorCode,
        gatewayRequestId: engineError?.requestId,
        statusCode:
          engineError?.statusCode != null
            ? String(engineError.statusCode)
            : undefined,
        ...engineRequestShapeTags(engineError?.requestShape),
      },
      extra: {
        runId,
        threadId,
        eventCount: run.events.length,
        startedAt: run.startedAt,
        softTimeoutMs,
      },
      contexts: {
        agentRun: {
          runId,
          threadId,
          status: run.status,
          phase,
          eventCount: run.events.length,
          startedAt: run.startedAt,
          softTimeoutMs,
          softTimedOut,
          abortReason: run.abortReason,
        },
      },
    });
  };

  const persistEventHook = options?.persistEvent;
  const persistRunEvent = async (
    runEvent: RunEvent,
    eventData: string,
    eventAt: number,
  ): Promise<void> => {
    await waitForRunInsert();
    const requireInserted = !servicePrincipalStartRefused;
    const write = () =>
      insertRunEvent(runId, runEvent.seq, eventData, {
        eventAt,
        ...(runEvent.event.type === "tool_start" ||
        runEvent.event.type === "tool_done"
          ? { toolInputSource: "execution" as const }
          : {}),
        ...(requireInserted ? { requireInserted: true } : {}),
        ...(runEvent.event.type === "auto_continue"
          ? { allowContinuationTerminal: true }
          : {}),
      });
    return withWorkerFence(() =>
      options?.persistEvent
        ? options.persistEvent(write, {
            terminal: isTerminalRunEvent(runEvent.event),
            runId,
            seq: runEvent.seq,
            eventData,
          })
        : write(),
    );
  };

  const publishRunEvent = (
    runEvent: RunEvent,
    progress?: { bumpsProgress: boolean; carried: boolean },
  ) => {
    const retainedEvent =
      runEvent.event.omitFromPersistedHistory === true
        ? {
            ...runEvent,
            event: JSON.parse(
              persistedRunEventData(JSON.stringify(runEvent.event)),
            ) as AgentChatEvent,
          }
        : runEvent;
    if (
      runEvent.event.omitFromPersistedHistory === true &&
      runEvent.event.type === "tool_done" &&
      (runEvent.event.chatUI !== undefined ||
        runEvent.event.mcpApp !== undefined)
    ) {
      retainedPrivateCompletedUiTools.add(retainedEvent.event);
    }
    if (
      runEvent.event.omitFromPersistedHistory === true &&
      runEvent.event.type === "text" &&
      runEvent.event.text.trim().length > 0
    ) {
      retainedPrivateRepliesWithText.add(retainedEvent.event);
    }
    run.events.push(retainedEvent);
    for (const subscriber of run.subscribers) {
      try {
        subscriber(runEvent);
      } catch {
        run.subscribers.delete(subscriber);
      }
    }
    trackInFlightWork(runEvent.event);
    if (
      progress
        ? progress.bumpsProgress
        : shouldBumpProgressForEvent(runEvent.event)
    ) {
      lastRealProgressAt = Date.now();
      consecutiveEmptyModelCalls = 0;
      modelCallHadProgress = true;
      if (!progress?.carried) bumpProgressIfDue();
    } else if (runEvent.event.type === "model_stream") {
      if (runEvent.event.status === "start") {
        modelCallHadProgress = false;
      } else {
        lastRealProgressAt = Date.now();
        if (!modelCallHadProgress) consecutiveEmptyModelCalls++;
      }
    }
  };

  const queueRunEvent = (
    pendingWrite: PendingRunEventWrite,
    runEvent: RunEvent,
    bumpsProgress: boolean,
  ): Promise<void> => {
    let resolve!: () => void;
    let reject!: (error: unknown) => void;
    const publication = new Promise<void>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    const pendingPublication: PendingRunEventPublication = {
      runEvent,
      bumpsProgress,
      resolve,
      reject,
      settled: false,
    };
    pendingWrite.publications.push(pendingPublication);
    void flushEventWrites(false).catch((error) => {
      if (pendingPublication.settled) return;
      pendingPublication.settled = true;
      pendingPublication.reject(error);
    });
    return publication;
  };

  const emitRunEvent = (
    runEvent: RunEvent,
    options?: { surfacePersistenceError?: boolean },
  ): Promise<void> => {
    if (
      persistenceFailure instanceof AgentRunEventNotPersistedError &&
      persistenceFailure.terminalRun
    ) {
      const publication = Promise.reject(persistenceFailure);
      if (!options?.surfacePersistenceError) publication.catch(() => {});
      void checkSqlAbort();
      return publication;
    }
    if (privateTurn && runEvent.event.omitFromPersistedHistory !== true) {
      if (shouldOmitChatEventFromHistory(runEvent.event, true)) {
        runEvent = {
          ...runEvent,
          event: { ...runEvent.event, omitFromPersistedHistory: true },
        };
      } else if (runEvent.event.type === "text") {
        runEvent = {
          ...runEvent,
          event: { type: "text", text: runEvent.event.text },
        };
        const omittedReply: AgentChatEvent = {
          type: "text",
          text: "",
          omitFromPersistedHistory: true,
        };
        if (carriesAssistantText(runEvent.event)) {
          retainedPrivateRepliesWithText.add(omittedReply);
        }
        privateReplyEventsForCompletion.set(runEvent, {
          ...runEvent,
          event: omittedReply,
        });
      }
    }
    const eventData = JSON.stringify(runEvent.event);
    const persistedEventData =
      runEvent.event.omitFromPersistedHistory === true
        ? persistedRunEventData(eventData)
        : eventData;
    const eventAt = Date.now();
    const bumpsProgress = shouldBumpProgressForEvent(runEvent.event);
    const retryOnce = async (write: () => Promise<void>) => {
      try {
        await write();
      } catch (error) {
        if (!eventPersistenceErrorCaptured) {
          eventPersistenceErrorCaptured = true;
          captureRunPersistenceError(error, "insert-event", {
            seq: runEvent.seq,
            eventType: runEvent.event.type,
          });
        }
        if (
          error instanceof AgentRunEventNotPersistedError &&
          error.terminalRun
        ) {
          throw error;
        }
        await write();
      }
    };
    let publication: Promise<void>;
    if (isBatchableRunEvent(runEvent.event) && !persistEventHook) {
      if (!openEventBatch) {
        const batch: RunEventBatch = {
          events: [],
          bumpsProgress: false,
          pendingWrite: {
            publications: [],
            write: () => {
              if (openEventBatch === batch) openEventBatch = null;
              return (async () => {
                let bumpProgress = false;
                try {
                  await waitForRunInsert();
                  if (servicePrincipalStartRefused) return;
                  bumpProgress = takeProgressBumpForFlush(batch.bumpsProgress);
                  await retryOnce(() =>
                    withWorkerFence(() =>
                      insertRunEvents(runId, batch.events, { bumpProgress }),
                    ),
                  );
                  if (bumpProgress) {
                    for (const publication of batch.pendingWrite.publications) {
                      publication.progressCarried = true;
                    }
                    consecutiveProgressWriteFailures = 0;
                  }
                } catch (error) {
                  if (bumpProgress) progressWritePending = true;
                  throw error;
                } finally {
                  scheduleProgressWrite();
                }
              })();
            },
          },
        };
        openEventBatch = batch;
        pendingEventWrites.push(batch.pendingWrite);
      }
      openEventBatch.events.push({
        seq: runEvent.seq,
        eventAt,
        eventData: persistedEventData,
      });
      if (bumpsProgress) openEventBatch.bumpsProgress = true;
      publication = queueRunEvent(
        openEventBatch.pendingWrite,
        runEvent,
        bumpsProgress,
      );
    } else {
      // Anything emitted after this event must not persist before it.
      openEventBatch = null;
      const pendingWrite: PendingRunEventWrite = {
        publications: [],
        write: () =>
          retryOnce(() =>
            persistRunEvent(runEvent, persistedEventData, eventAt),
          ),
      };
      pendingEventWrites.push(pendingWrite);
      publication = queueRunEvent(pendingWrite, runEvent, bumpsProgress);
    }

    if (!options?.surfacePersistenceError) publication.catch(() => {});

    void checkSqlAbort();
    return publication;
  };

  const send = (event: AgentChatEvent) => {
    if (run.status === "aborted" && abort.signal.aborted)
      return Promise.resolve();
    if (event.omitFromPersistedHistory === true) privateTurn = true;
    const eventWithPrivacy = shouldOmitChatEventFromHistory(event, privateTurn)
      ? { ...event, omitFromPersistedHistory: true as const }
      : event;

    // Explicit false distinguishes current completions from legacy pauses.
    const normalizedEvent =
      eventWithPrivacy.type === "tool_done" &&
      eventWithPrivacy.approvalPause === undefined
        ? { ...eventWithPrivacy, approvalPause: false }
        : eventWithPrivacy;
    const runEvent: RunEvent = {
      seq: peekRunEventSeq(run),
      event: normalizedEvent,
    };
    if (isTerminalRunEvent(event)) {
      if (persistedCheckpointTerminalEvent) return Promise.resolve();
      if (
        checkpointPersistenceFailed &&
        pendingTerminalEvent?.event.type === "error" &&
        pendingTerminalEvent.event.errorCode ===
          "run_checkpoint_persistence_failed"
      ) {
        return Promise.resolve();
      }
      pendingTerminalEvent = runEvent;
      return Promise.resolve();
    }

    run.nextEventSeq = runEvent.seq + 1;
    return emitRunEvent(runEvent);
  };

  const startDriver = async (): Promise<void> => {
    if (options?.executionLease) {
      if (!(await executionFencePromise)) {
        if (!executionLeaseClaimFailed) {
          handleExecutionLeaseClaimFailure(
            new Error("Turn execution lease claim did not return a fence"),
          );
        }
        return;
      }
      await withWorkerFence(async () => {
        if (abort.signal.aborted) return;
        if (supersededRun) await hydrateSupersededJournal();
        await inspectSqlAbortState(false);
        consecutiveAbortCheckFailures = 0;
        if (isRunAborted()) return;
        const runBody = () => runFn(send, runControl.chunkSignal, runControl);
        await (leaseRenewalDiagnostics
          ? leaseRenewalDiagnostics.run(runBody)
          : runBody());
      });
      return;
    }
    if (servicePrincipalRunStart) await insertRunPromise;
    if (abort.signal.aborted) return;
    if (supersededRun) await hydrateSupersededJournal();
    await inspectSqlAbortState(false);
    consecutiveAbortCheckFailures = 0;
    if (isRunAborted()) return;
    await runFn(send, runControl.chunkSignal, runControl);
  };

  const runPromise = startDriver()
    .then(async () => {
      runDriverSettled = true;
      if (checkpointAbortInFlight) await checkpointRunBoundaryTask;
      settleBoundary(false);
      if (abort.signal.aborted) {
        if (run.status !== "aborted") {
          run.status =
            checkpointObservedTerminalStatus ??
            (checkpointPersistenceFailed
              ? "errored"
              : softTimedOut
                ? "completed"
                : "aborted");
        }
        return;
      }
      run.status = "completed";
    })
    .catch(async (err) => {
      runDriverSettled = true;
      if (checkpointAbortInFlight) await checkpointRunBoundaryTask;
      settleBoundary(false);
      if (abort.signal.aborted) {
        if (run.status !== "aborted") {
          run.status =
            checkpointObservedTerminalStatus ??
            (checkpointPersistenceFailed
              ? "errored"
              : softTimedOut
                ? "completed"
                : "aborted");
        }
        return;
      }
      run.status = "errored";
      if (shouldCaptureRunError(err)) {
        captureRunError(err, "run");
      }
      const errorMessage = getRunErrorMessage(err);
      const errorCode = getRunErrorCode(err);
      const details =
        err instanceof EngineError ? getEngineRunErrorDetails(err) : undefined;
      send({
        type: "error",
        error: errorMessage,
        ...(errorCode ? { errorCode } : {}),
        ...(errorCode === RUN_BUDGET_EXHAUSTED_ERROR_CODE
          ? { recoverable: true }
          : {}),
        ...(details ? { details } : {}),
        ...(err instanceof EngineError && err.upgradeUrl
          ? { upgradeUrl: err.upgradeUrl }
          : {}),
        ...(err instanceof EngineError && err.providerRetryable !== undefined
          ? { providerRetryable: err.providerRetryable }
          : {}),
        ...(err instanceof EngineError && err.contextOverflow === true
          ? { contextOverflow: true }
          : {}),
      });
    })
    .finally(async () => {
      completionInProgress = true;
      let completionError: unknown = null;
      let terminalPersistenceError: unknown = null;
      let eventPersistenceFailure: { error: unknown } | null = null;
      let runTerminalErrorCode: string | undefined;
      let runTerminalBlockedTool: string | undefined;
      let runTerminalBlockedBy: UnknownWriteCause | undefined;
      let terminalPersistenceEstablished = false;
      let continuationStatusPersistedBeforeEvent = false;
      let suppressContinuationEvent = false;
      if (supersededRun) {
        // A run that never reached its driver has not loaded its history yet.
        try {
          await hydrateSupersededJournal();
        } catch (error) {
          eventPersistenceFailure = { error };
        }
        await run.abortTerminalPublication;
      }
      try {
        await persistenceChain;
      } catch (error) {
        eventPersistenceFailure ??= { error };
      }
      try {
        await run.abortPersistencePromise;
      } catch (error) {
        eventPersistenceFailure ??= { error };
      }
      if (eventPersistenceFailure && run.status !== "aborted") {
        run.status = "errored";
        pendingTerminalEvent = {
          seq: allocateRunEventSeq(run),
          event: {
            type: "error",
            error: "Agent run ended unexpectedly",
            errorCode: "run_event_persistence_failed",
          },
        };
      }
      if (checkpointStatusReadFailed || checkpointUnknownStatus !== null) {
        const event = checkpointStatusReadFailed
          ? RUN_TERMINAL_LOOKUP_FAILED_ERROR_EVENT
          : UNKNOWN_RUN_STATUS_ERROR_EVENT;
        const abortAlreadyWon =
          run.status === "aborted" && run.abortReason !== undefined;
        if (!abortAlreadyWon) {
          run.status = "errored";
          if (!eventPersistenceFailure) {
            pendingTerminalEvent = {
              seq: peekRunEventSeq(run),
              event: { ...event },
            };
          }
        }
        if (checkpointUnknownStatus !== null) {
          console.error(
            "[run-manager] checkpoint observed an unknown persisted run status",
            runId,
            checkpointUnknownStatus,
          );
        }
      }
      const durationMs = Math.max(0, Date.now() - run.startedAt);
      const resolveTerminalEventForCompletion = (): RunEvent | null => {
        if (run.status === "aborted" && run.abortReason !== undefined)
          return null;
        if (eventPersistenceFailure) {
          return pendingTerminalEvent
            ? { ...pendingTerminalEvent, seq: run.events.length }
            : null;
        }
        if (checkpointStatusReadFailed || checkpointUnknownStatus !== null) {
          return pendingTerminalEvent
            ? { ...pendingTerminalEvent, seq: peekRunEventSeq(run) }
            : null;
        }
        if (persistedCheckpointTerminalEvent) {
          return {
            ...persistedCheckpointTerminalEvent,
            seq: peekRunEventSeq(run),
          };
        }
        const continuationTerminalEvent = run.continuationTerminalEvent
          ? {
              seq: peekRunEventSeq(run),
              event: run.continuationTerminalEvent,
            }
          : null;
        if (continuationTerminalEvent) return continuationTerminalEvent;
        const event =
          pendingTerminalEvent?.event ??
          (run.status === "completed" ? { type: "done" } : null);
        return event
          ? {
              seq: peekRunEventSeq(run),
              event: event.type === "done" ? { ...event, durationMs } : event,
            }
          : null;
      };
      let terminalEventForCompletion = resolveTerminalEventForCompletion();
      let terminalEvent = terminalEventForCompletion?.event ?? null;
      // With the journal unread, run.events is not the reply; the projection
      // retry reads the journal again.
      if (
        onComplete &&
        !run.journalUnreadable &&
        !checkpointStatusReadFailed &&
        checkpointUnknownStatus === null
      ) {
        try {
          const privateTurnForCompletion =
            privateTurn ||
            run.events.some(
              ({ event }) => event.omitFromPersistedHistory === true,
            );
          const completionEvent = terminalEventForCompletion
            ? privateTurnForCompletion
              ? {
                  ...terminalEventForCompletion,
                  event: JSON.parse(
                    persistedRunEventData(
                      JSON.stringify({
                        ...terminalEventForCompletion.event,
                        omitFromPersistedHistory: true,
                      }),
                    ),
                  ) as AgentChatEvent,
                }
              : terminalEventForCompletion
            : null;
          const completionStatus =
            run.status !== "aborted" &&
            terminalEventForcesErroredStatus(terminalEvent)
              ? "errored"
              : run.status;
          const completionEvents = privateTurnForCompletion
            ? run.events.map(
                (event) => privateReplyEventsForCompletion.get(event) ?? event,
              )
            : run.events;
          const completionRun: ActiveRun =
            terminalEventForCompletion ||
            completionStatus !== run.status ||
            completionEvents !== run.events
              ? {
                  ...run,
                  status: completionStatus,
                  events: completionEvent
                    ? [...completionEvents, completionEvent]
                    : completionEvents,
                }
              : run;
          if (!executionLeaseClaimFailed) {
            await withWorkerFence(async () => onComplete(completionRun), {
              outlivesStop: stoppedByRequest(),
            });
          }
          run.continuationTerminalEvent ??=
            completionRun.continuationTerminalEvent;
        } catch (err) {
          completionError = err;
          captureRunError(err, "completion");
          console.error(
            "[run-manager] onComplete callback error:",
            privateTurn
              ? "Private content omitted"
              : err instanceof Error
                ? err.message
                : err,
          );
        }
      }

      terminalEventForCompletion = resolveTerminalEventForCompletion();
      terminalEvent = terminalEventForCompletion?.event ?? null;

      const finalStatus =
        run.status === "aborted"
          ? "aborted"
          : run.status === "errored" ||
              completionError ||
              terminalEventForcesErroredStatus(terminalEvent)
            ? "errored"
            : run.status === "truncated"
              ? "truncated"
              : "completed";
      run.status = finalStatus;
      const shouldAutoContinueAfterUnfinishedTurn =
        finalStatus === "completed" &&
        !checkpointStatusReadFailed &&
        checkpointUnknownStatus === null &&
        !(
          terminalEventForCompletion?.event.type === "done" &&
          terminalEventForCompletion.event.reason === "action_settled"
        ) &&
        (endsAfterToolResultWithoutAssistantFinal(run) ||
          endsDuringActionPreparation(run)) &&
        (!terminalEventForCompletion ||
          (terminalEventForCompletion.event.type === "done" &&
            terminalEventForCompletion.event.reason !== "user"));
      const unfinishedTurnContinuationEvent =
        shouldAutoContinueAfterUnfinishedTurn
          ? ({
              type: "auto_continue" as const,
              reason: "stream_ended" as const,
            } satisfies Extract<AgentChatEvent, { type: "auto_continue" }>)
          : null;
      if (unfinishedTurnContinuationEvent) {
        terminalEvent = unfinishedTurnContinuationEvent;
      }
      const terminalReason =
        eventPersistenceFailure && finalStatus !== "aborted"
          ? "error:run_event_persistence_failed"
          : privateTurn && terminalEvent?.type === "error"
            ? `error:${resolvePrivateSafeError(terminalEvent.errorCode)?.errorCode ?? "private_content_omitted"}`
            : terminalReasonForRun(
                finalStatus,
                terminalEvent,
                run.abortReason,
                completionError,
              );
      const persistedStatus =
        finalStatus === "completed" &&
        isContinuationTerminalReason(terminalReason)
          ? "truncated"
          : finalStatus;
      let volatileTerminalEvent: RunEvent | null = null;
      const threadProjectionPending = Boolean(
        completionError ||
        (onComplete &&
          (run.journalUnreadable ||
            checkpointStatusReadFailed ||
            checkpointUnknownStatus !== null)),
      );
      const terminalStatusOptions = {
        ...(threadProjectionPending ? { threadProjectionPending: true } : {}),
        terminalReason,
      };
      const persistTerminalStatus = () =>
        updateRunStatusIfRunning(runId, persistedStatus, terminalStatusOptions);
      const persistOwnTerminalState = async (
        persist: () => Promise<boolean>,
      ) => {
        let writeStarted = false;
        const write = withWorkerFence(() => {
          writeStarted = true;
          return persist();
        }).catch((error) => {
          if (writeStarted) terminalStatusWriteOutcomeUnknown = true;
          throw error;
        });
        terminalStatusWrite = write;
        try {
          const established = await write;
          if (established && !terminalStatusWriteOutcomeUnknown) {
            ownTerminalStatusEstablished = true;
          }
          return established;
        } finally {
          if (terminalStatusWrite === write) terminalStatusWrite = null;
        }
      };
      const persistOwnTerminalStatus = () =>
        persistOwnTerminalState(persistTerminalStatus);
      const confirmAmbiguousTerminalStatus = async () => {
        const persistedRun = await getRunById(runId);
        if (persistedRun?.status !== persistedStatus) return false;

        const expectedTerminalReason = terminalReason.slice(0, 200);
        if (persistedRun.terminalReason === expectedTerminalReason) {
          return true;
        }
        if (persistedRun.terminalReason) return false;

        return withWorkerFence(() =>
          setRunTerminalReasonIfStatus(
            runId,
            persistedStatus,
            expectedTerminalReason,
          ),
        );
      };
      const reconcileTerminalRun = async () => {
        let reconciled = false;
        try {
          reconciled = await persistOwnTerminalState(() =>
            threadProjectionPending
              ? reconcileTerminalRunFromEvents(runId, {
                  threadProjectionPending: true,
                })
              : reconcileTerminalRunFromEvents(runId),
          );
        } catch (error) {
          if (!terminalStatusWriteOutcomeUnknown) throw error;
        }
        if (reconciled) {
          terminalStatusWriteOutcomeUnknown = false;
          ownTerminalStatusEstablished = true;
          return true;
        }
        if (!terminalStatusWriteOutcomeUnknown) {
          return reconciled;
        }
        const confirmed = await confirmAmbiguousTerminalStatus();
        terminalStatusWriteOutcomeUnknown = false;
        if (confirmed) ownTerminalStatusEstablished = true;
        return confirmed;
      };
      const reportTerminalStatusPersistenceError = (error: unknown) => {
        captureError(safeRunError(error), {
          route: "/_agent-native/agent-chat",
          aiTraceId: runId,
          tags: {
            source: "agent-run-manager",
            phase: "terminal-status-persistence",
            errorCode: "run_terminal_status_persistence_failed",
            terminalErrorKind:
              error instanceof StaleExecutionFenceError
                ? "stale_execution_fence"
                : "unclassified",
          },
          extra: { runId, threadId, turnId: run.turnId },
        });
        console.error(
          "[run-manager] terminal status persistence error:",
          privateTurn
            ? "Private content omitted"
            : error instanceof Error
              ? error.message
              : error,
        );
      };

      if (finalStatus === "completed" || finalStatus === "errored") {
        const terminalEventToEmit: AgentChatEvent = eventPersistenceFailure
          ? {
              type: "error",
              error: "Agent run ended unexpectedly",
              errorCode: "run_event_persistence_failed",
            }
          : finalStatus === "completed"
            ? (unfinishedTurnContinuationEvent ??
              terminalEventForCompletion?.event ?? { type: "done" })
            : terminalEventForCompletion?.event.type === "error" ||
                terminalEventForCompletion?.event.type === "missing_api_key"
              ? terminalEventForCompletion.event
              : terminalEventForCompletion?.event.type === "auto_continue" &&
                  run.continuationTerminalEvent
                ? terminalEventForCompletion.event
                : {
                    type: "error",
                    error: completionError
                      ? "Agent response could not be saved."
                      : "Agent run ended unexpectedly",
                  };
        if (terminalEventToEmit.type === "auto_continue") {
          if (persistedStatus !== "truncated") {
            suppressContinuationEvent = true;
          } else {
            try {
              await insertRunPromise;
              continuationStatusPersistedBeforeEvent =
                await persistOwnTerminalStatus();
              if (!continuationStatusPersistedBeforeEvent) {
                await reconcileTerminalRun();
                const persistedRun = await getRunById(runId);
                continuationStatusPersistedBeforeEvent =
                  persistedRun?.status === "truncated" &&
                  persistedRun.terminalReason === terminalReason;
              }
              if (continuationStatusPersistedBeforeEvent) {
                terminalPersistenceEstablished = true;
              } else {
                suppressContinuationEvent = true;
              }
            } catch (error) {
              suppressContinuationEvent = true;
              reportTerminalStatusPersistenceError(error);
            }
          }
        }
        const last = run.events[run.events.length - 1];
        if (
          (!last || !isTerminalRunEvent(last.event)) &&
          !suppressContinuationEvent
        ) {
          const terminal: RunEvent = {
            seq: terminalEventForCompletion?.seq ?? allocateRunEventSeq(run),
            event: privateTurn
              ? { ...terminalEventToEmit, omitFromPersistedHistory: true }
              : terminalEventToEmit,
          };
          if (eventPersistenceFailure) {
            volatileTerminalEvent = terminal;
          } else {
            try {
              await emitRunEvent(terminal, { surfacePersistenceError: true });
            } catch (err) {
              terminalPersistenceError = err;
              captureRunError(err, "completion");
              console.error(
                "[run-manager] terminal event persistence error:",
                privateTurn
                  ? "Private content omitted"
                  : err instanceof Error
                    ? err.message
                    : err,
              );
              try {
                await persistRunEvent(
                  terminal,
                  persistedRunEventData(JSON.stringify(terminal.event)),
                  Date.now(),
                );
                terminalPersistenceError = null;
              } catch (retryError) {
                terminalPersistenceError = retryError;
                captureRunError(retryError, "completion");
                console.error(
                  "[run-manager] terminal event retry persistence error:",
                  privateTurn
                    ? "Private content omitted"
                    : retryError instanceof Error
                      ? retryError.message
                      : retryError,
                );
              }
            }
          }
        }
      }
      if (!volatileTerminalEvent) {
        for (const subscriber of run.subscribers) {
          run.subscribers.delete(subscriber);
        }
      }

      if (inFlightWorkCount > 0 || inFlightMarkerSince !== null) {
        inFlightWorkCount = 0;
        if (!executionLeaseClaimFailed) mirrorInFlightMarker(false);
      }

      if (executionLeaseClaimFailed || finalStatus === "aborted") {
        if (!executionLeaseClaimFailed && run.abortPersistenceManaged) {
          terminalPersistenceEstablished = true;
        } else if (
          !executionLeaseClaimFailed &&
          (run.abortReason === "superseded" ||
            run.abortReason === EXECUTION_LEASE_LOST_ABORT_REASON)
        ) {
          terminalPersistenceEstablished = false;
        } else {
          let abortStatusAttempted = false;
          try {
            await insertRunPromise;
            abortStatusAttempted = true;
            const reason = run.abortReason ?? "execution-lease-claim-failed";
            if (executionLeaseClaimFailed) {
              terminalPersistenceEstablished =
                await abortRunAfterExecutionLeaseClaimFailure(runId, reason);
            } else {
              try {
                terminalPersistenceEstablished =
                  (await withWorkerFence(() =>
                    markRunAborted(runId, reason),
                  )) || (await reconcileTerminalRun());
              } catch (error) {
                if (!(await lostOwnFenceToDurableAbort(error))) throw error;
                terminalPersistenceEstablished = true;
              }
            }
          } catch (error) {
            terminalPersistenceEstablished = false;
            reportTerminalStatusPersistenceError(error);
            if (
              eventPersistenceFailure &&
              (abortStatusAttempted || eventPersistenceFailure.error !== error)
            ) {
              throw new AggregateError(
                [eventPersistenceFailure.error, error],
                "Run event and abort status persistence both failed",
              );
            }
            throw error;
          }
        }
        // A replacement refused its claim has no fence to save the replaced
        // run's reply under, and the Stop revoked that run's own lease.
        const saveOwed = executionLeaseClaimFailed
          ? supersededRun !== undefined
          : Boolean(completionError) || run.journalUnreadable === true;
        if (onComplete && saveOwed && stoppedByRequest()) {
          // The abort already made the run terminal, so no later status write
          // carries the projection retry, and the reply it wrote would never
          // reach the thread.
          try {
            await markRunThreadProjectionPending(runId);
          } catch (error) {
            reportTerminalStatusPersistenceError(error);
          }
        }
      } else {
        try {
          if (!continuationStatusPersistedBeforeEvent) {
            await insertRunPromise;
          }
          if (
            !continuationStatusPersistedBeforeEvent &&
            (!terminalPersistenceError || eventPersistenceFailure)
          ) {
            let statusUpdated = false;
            try {
              statusUpdated = await persistOwnTerminalStatus();
            } catch (error) {
              reportTerminalStatusPersistenceError(error);
            }
            if (statusUpdated) {
              terminalPersistenceEstablished = !terminalPersistenceError;
            } else {
              terminalPersistenceEstablished = await reconcileTerminalRun();
            }
          }
        } catch (error) {
          terminalPersistenceEstablished = false;
          reportTerminalStatusPersistenceError(error);
        }
      }

      if (finalStatus === "errored") {
        let errorCode: string | undefined;
        let errorDetail: string | undefined;
        const privateRun =
          privateTurn ||
          run.events.some(
            ({ event }) => event.omitFromPersistedHistory === true,
          );
        const diagnosticEvents = pendingTerminalEvent
          ? [...run.events, pendingTerminalEvent]
          : run.events;
        if (privateRun) {
          const reportedCode = diagnosticEvents
            .map(({ event }) => event)
            .reverse()
            .find((event) => event.type === "error")?.errorCode;
          const safeError = resolvePrivateSafeError(reportedCode);
          errorCode = safeError
            ? safeError.errorCode
            : "private_content_omitted";
          errorDetail = safeError
            ? safeError.message
            : "Private content omitted";
        }
        for (let i = diagnosticEvents.length - 1; !privateRun && i >= 0; i--) {
          const ev = diagnosticEvents[i].event as {
            type: string;
            error?: string;
            errorCode?: string;
            details?: string;
            blockedTool?: string;
            blockedBy?: UnknownWriteCause;
          };
          if (ev.type === "missing_api_key") {
            errorCode = LLM_MISSING_CREDENTIALS_ERROR_CODE;
            errorDetail = LLM_MISSING_CREDENTIALS_MESSAGE;
            break;
          } else if (ev.type === "error") {
            errorCode = ev.errorCode;
            errorDetail = ev.error ?? ev.details;
            runTerminalBlockedTool = ev.blockedTool;
            runTerminalBlockedBy = ev.blockedBy;
            break;
          }
        }
        if (completionError && !errorCode && !privateRun) {
          errorCode = "completion_error";
          errorDetail =
            errorDetail ??
            (completionError instanceof Error
              ? completionError.message
              : String(completionError));
        }
        errorCode ??= classifyTerminalErrorCode(errorDetail);
        runTerminalErrorCode = errorCode ?? "unknown";
        await withWorkerFence(() =>
          setRunError(runId, errorCode ?? "unknown", errorDetail),
        );
      }

      if (volatileTerminalEvent) {
        // The errored run row can reproduce this terminal on replay. Do not
        // publish later sequence numbers across the missing durable prefix.
        publishRunEvent({ ...volatileTerminalEvent, seq: run.events.length });
        for (const subscriber of run.subscribers) {
          run.subscribers.delete(subscriber);
        }
      }

      if (terminalPersistenceError) {
        const reconciled = eventPersistenceFailure
          ? false
          : await reconcileTerminalRun();
        if (!reconciled) throw terminalPersistenceError;
        terminalPersistenceEstablished = true;
      }

      // 5c. Emit a terminal-outcome analytics event, reusing the same
      // best-effort tracking seam as $ai_generation (dynamic import + a
      // swallowed catch so a broken/absent provider can never affect the
      // run). Fired AFTER the atomic-complete SQL writes above so it never
      // races the thread_data-before-status invariant those steps exist to
      // protect. `persistedStatus` (not `finalStatus`) is used so a
      // continuation boundary reports as "truncated" rather than a false
      // "completed" — that distinction is the whole point of this event.
      if (terminalPersistenceEstablished) {
        emitRunTerminalTrackingEvent({
          runId,
          threadId,
          turnId: run.turnId,
          status: persistedStatus,
          terminalReason,
          errorCode: runTerminalErrorCode,
          blockedTool: runTerminalBlockedTool,
          blockedBy: runTerminalBlockedBy,
          dispatchMode: options?.dispatchMode,
          abortReason: run.abortReason,
          durationMs: Date.now() - run.startedAt,
          model: options?.model,
          engineName: options?.engineName,
          userId: options?.userId,
          attemptCount: options?.attemptCount,
        });
      }
      if (eventPersistenceFailure) {
        throw eventPersistenceFailure.error;
      }
    })
    .finally(async () => {
      clearInterval(heartbeatTimer);
      if (!livenessResolved) {
        livenessResolved = true;
        resolveLivenessReady(false);
      }
      if (softTimeoutTimer) clearTimeout(softTimeoutTimer);
      if (chunkSoftTimeoutTimer) clearTimeout(chunkSoftTimeoutTimer);
      if (progressWriteTimer) clearTimeout(progressWriteTimer);
      progressWriteTimer = null;
      progressWritePending = false;
      if (options?.executionLease && !executionLeaseClaimFailed) {
        try {
          const fence = await executionFencePromise;
          if (fence) {
            try {
              await releaseTurnExecutionLease(fence);
            } catch (error) {
              if (!(await lostOwnFenceToDurableAbort(error))) throw error;
            }
          }
        } catch (error) {
          captureError(safeRunError(error), {
            route: "/_agent-native/agent-chat",
            aiTraceId: runId,
            tags: {
              source: "agent-run-manager",
              phase: "execution-lease-release",
              errorCode: privateTurn
                ? error instanceof StaleExecutionFenceError
                  ? "stale_execution_fence"
                  : "execution_lease_release_failed"
                : error instanceof Error && "code" in error
                  ? String((error as Error & { code?: unknown }).code)
                  : "execution_lease_release_failed",
            },
            extra: { runId, threadId, turnId: run.turnId },
          });
        }
      }
      setTimeout(() => {
        if (activeRuns.get(runId) === run) {
          activeRuns.delete(runId);
          if (threadToRun.get(threadId) === runId) {
            threadToRun.delete(threadId);
          }
        }
      }, CLEANUP_DELAY_MS);
      cleanupOldRuns(
        resolveCompletedRunRetentionMs(),
        resolveErroredRunRetentionMs(),
      ).catch(() => {});
    });
  runPromise.then(resolveFinalized, rejectFinalized);

  options?.waitUntil?.(runPromise);

  return run;
}

export function subscribeToRun(
  runId: string,
  fromSeq: number,
): ReadableStream<Uint8Array> | null {
  const run = activeRuns.get(runId);
  if (run) {
    return subscribeInMemory(run, fromSeq);
  }
  return subscribeFromSQL(runId, fromSeq);
}

export async function replayCompletedTurn(
  threadId: string,
  turnId: string,
): Promise<ReadableStream<Uint8Array> | null> {
  const persisted = await getCurrentTurnRunEventsForThread(threadId, turnId);
  if (persisted.length === 0) return null;
  const events = persisted.filter(
    ({ event }) => event.type !== "auto_continue",
  );
  const hasTerminalEvent = events.some(({ event }) =>
    isTerminalRunEvent(event),
  );
  if (!hasTerminalEvent) {
    const last = events.at(-1);
    events.push({
      runId: last?.runId ?? `turn-replay-${turnId}`,
      seq: (last?.seq ?? -1) + 1,
      event: { type: "done" },
    });
  }
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      events.forEach(({ event, runId, seq }, replaySeq) => {
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              ...event,
              seq: replaySeq,
              eventId: runEventIdentity(runId, seq),
            })}\n\n`,
          ),
        );
      });
      controller.close();
    },
  });
}

function runEventIdentity(runId: string, seq: number): string {
  return `${runId}:${seq}`;
}

function streamRunEvent(
  run: ActiveRun,
  runEvent: RunEvent,
): Record<string, unknown> {
  return streamEventWithIdentity(
    run.runId,
    runEvent.event,
    run.journalUnreadable ? undefined : runEvent.seq,
  );
}

function streamEventWithIdentity(
  runId: string,
  event: AgentChatEvent | Record<string, unknown>,
  seq?: number,
): Record<string, unknown> {
  return seq === undefined
    ? { ...event }
    : { ...event, seq, eventId: runEventIdentity(runId, seq) };
}

class SqlRunEventIntegrityError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "SqlRunEventIntegrityError";
  }
}

function parseSqlRunEvent(
  runId: string,
  expectedSeq: number,
  persisted: { seq: number; eventData: string },
): AgentChatEvent {
  if (!Number.isSafeInteger(persisted.seq) || persisted.seq !== expectedSeq) {
    throw new SqlRunEventIntegrityError(
      `Run ${runId} event sequence gap: expected ${expectedSeq}, received ${persisted.seq}`,
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(persisted.eventData);
  } catch (cause) {
    throw new SqlRunEventIntegrityError(
      `Run ${runId} event ${persisted.seq} contains invalid JSON`,
      { cause },
    );
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    typeof (parsed as { type?: unknown }).type !== "string"
  ) {
    throw new SqlRunEventIntegrityError(
      `Run ${runId} event ${persisted.seq} is not a typed event`,
    );
  }
  return parsed as AgentChatEvent;
}

function subscribeInMemory(
  run: ActiveRun,
  fromSeq: number,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let subscriberRef: ((event: RunEvent) => void) | null = null;
  let pingTimer: ReturnType<typeof setInterval> | null = null;
  let terminalSettleTimer: ReturnType<typeof setTimeout> | null = null;
  // A replacement republishes the journal to subscribers it inherited.
  let nextSeq = fromSeq;

  return new ReadableStream({
    start(controller) {
      const ping = () => {
        try {
          controller.enqueue(encoder.encode(`: ping ${Date.now()}\n\n`));
        } catch {
          if (subscriberRef) run.subscribers.delete(subscriberRef);
          if (pingTimer) clearInterval(pingTimer);
          if (terminalSettleTimer) clearTimeout(terminalSettleTimer);
        }
      };
      ping();
      pingTimer = setInterval(ping, 10_000);

      for (const runEvent of run.events.slice(Math.max(0, fromSeq))) {
        try {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify(streamRunEvent(run, runEvent))}\n\n`,
            ),
          );
        } catch {
          return;
        }
        nextSeq = Math.max(nextSeq, runEvent.seq + 1);
      }

      if (
        run.status !== "running" &&
        !run.pendingAbortEvent &&
        !run.hydrateJournal
      ) {
        let bufferedTerminalIndex = -1;
        for (let index = run.events.length - 1; index >= 0; index -= 1) {
          const buffered = run.events[index];
          if (buffered && isTerminalRunEvent(buffered.event)) {
            bufferedTerminalIndex = index;
            break;
          }
        }
        if (bufferedTerminalIndex >= 0) {
          if (bufferedTerminalIndex < fromSeq) {
            const buffered = run.events[bufferedTerminalIndex]!;
            try {
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify(streamRunEvent(run, buffered))}\n\n`,
                ),
              );
            } catch {
              if (pingTimer) clearInterval(pingTimer);
              return;
            }
          }
          if (pingTimer) clearInterval(pingTimer);
          controller.close();
          return;
        }
        terminalSettleTimer = setTimeout(() => {
          captureError(
            new Error(
              `Agent run ${run.runId} reached status ${run.status} without emitting a terminal event`,
            ),
            {
              route: "/_agent-native/agent-chat/runs/:id/events",
              aiTraceId: run.runId,
              tags: {
                source: "agent-run-manager",
                phase: "memory-subscription-terminal",
                runStatus: run.status,
              },
              extra: { runId: run.runId, threadId: run.threadId, fromSeq },
            },
          );
          try {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify(
                  streamEventWithIdentity(
                    run.runId,
                    UNKNOWN_RUN_STATUS_ERROR_EVENT,
                    run.journalUnreadable ? undefined : run.events.length,
                  ),
                )}\n\n`,
              ),
            );
            // coercion-ok: enqueue throws only once the reader is gone; the lost terminal event is already reported by captureError above.
          } catch {}
          if (subscriberRef) run.subscribers.delete(subscriberRef);
          if (pingTimer) clearInterval(pingTimer);
          try {
            controller.close();
            // coercion-ok: closing an already-closed controller is this cleanup's success case, not a failure to report.
          } catch {}
        }, IN_MEMORY_TERMINAL_SETTLE_MS);
      }

      subscriberRef = (event: RunEvent) => {
        // A same-id replacement publishes its history after subscribers attach.
        // An unreadable journal streams no sequence, so none can be a repeat.
        if (
          !run.journalUnreadable &&
          event.seq < nextSeq &&
          !isTerminalRunEvent(event.event)
        )
          return;
        try {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify(streamRunEvent(run, event))}\n\n`,
            ),
          );
          nextSeq = Math.max(nextSeq, event.seq + 1);
          if (isTerminalRunEvent(event.event)) {
            run.subscribers.delete(subscriberRef!);
            if (pingTimer) clearInterval(pingTimer);
            if (terminalSettleTimer) clearTimeout(terminalSettleTimer);
            controller.close();
          }
        } catch {
          run.subscribers.delete(subscriberRef!);
        }
      };

      subscriberHandoffs.set(subscriberRef, (next) => {
        run = next;
      });
      run.subscribers.add(subscriberRef);
    },
    cancel() {
      if (subscriberRef) run.subscribers.delete(subscriberRef);
      if (pingTimer) clearInterval(pingTimer);
      if (terminalSettleTimer) clearTimeout(terminalSettleTimer);
    },
  });
}

function subscribeFromSQL(
  runId: string,
  fromSeq: number,
): ReadableStream<Uint8Array> | null {
  const encoder = new TextEncoder();
  let cancelled = false;
  let pollTimer: ReturnType<typeof setTimeout> | null = null;
  let pingTimer: ReturnType<typeof setInterval> | null = null;

  return new ReadableStream({
    async start(controller) {
      let lastSeq = fromSeq;
      const subscriptionStartedAt = Date.now();
      let activePollUntil = 0;
      let lastStatusCheckAt = 0;
      let lastReapCheckAt = 0;
      let consecutivePollFailures = 0;
      let consecutiveEmptyPolls = 0;
      const ping = () => {
        try {
          controller.enqueue(encoder.encode(`: ping ${Date.now()}\n\n`));
        } catch {
          cancelled = true;
          if (pingTimer) clearInterval(pingTimer);
        }
      };
      ping();
      pingTimer = setInterval(ping, 10_000);

      const closeStream = () => {
        cancelled = true;
        if (pollTimer) clearTimeout(pollTimer);
        if (pingTimer) clearInterval(pingTimer);
        try {
          controller.close();
        } catch {}
      };

      const failSubscription = (error: unknown) => {
        const event: AgentChatEvent = {
          type: "error",
          error:
            "The live agent connection could not load persisted run progress.",
          errorCode: "run_subscription_poll_failed",
          details:
            "The agent may still be running. Reconnect to resume from the last persisted event.",
          recoverable: true,
        };
        captureError(error, {
          route: "/_agent-native/agent-chat/runs/:id/events",
          aiTraceId: runId,
          tags: {
            source: "agent-run-manager",
            phase: "sql-subscription-poll",
            consecutiveFailures: String(consecutivePollFailures),
          },
          extra: {
            runId,
            fromSeq,
            lastSeq,
            error: getRunErrorMessage(error),
          },
        });
        try {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify(streamEventWithIdentity(runId, event))}\n\n`,
            ),
          );
        } catch {}
        closeStream();
      };

      const publishPersistedEvents = (
        events: Array<{ seq: number; eventData: string }>,
      ): boolean => {
        for (const persisted of events) {
          const parsed = parseSqlRunEvent(runId, lastSeq, persisted);
          try {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify(streamEventWithIdentity(runId, parsed, persisted.seq))}\n\n`,
              ),
            );
          } catch {
            cancelled = true;
            return false;
          }
          lastSeq = persisted.seq + 1;
          if (isTerminalRunEvent(parsed)) return true;
        }
        return false;
      };

      const poll = async () => {
        if (cancelled) return;
        try {
          const events = await getRunEventsSince(runId, lastSeq);
          consecutiveEmptyPolls = nextSqlSubscriptionEmptyPolls(
            consecutiveEmptyPolls,
            events.length > 0,
            Date.now(),
            activePollUntil,
          );
          if (events.length > 0) {
            activePollUntil = Date.now() + SQL_SUBSCRIPTION_ACTIVE_GRACE_MS;
          }
          if (publishPersistedEvents(events)) {
            closeStream();
            return;
          }
          if (cancelled) return;

          if (events.length === 0) {
            const now = Date.now();
            if (now - lastStatusCheckAt < SQL_SUBSCRIPTION_STATUS_POLL_MS) {
              if (!cancelled) {
                consecutivePollFailures = 0;
                const pollMs = resolveSqlSubscriptionPollMs(
                  now,
                  activePollUntil,
                  consecutiveEmptyPolls,
                );
                pollTimer = setTimeout(poll, pollMs);
              }
              return;
            }
            lastStatusCheckAt = now;
            if (now - lastReapCheckAt >= SQL_SUBSCRIPTION_REAP_POLL_MS) {
              lastReapCheckAt = now;
              await reapIfStale(runId).catch(() => {});
            }
            const run = await getRunById(runId);
            if (
              !run &&
              now - subscriptionStartedAt < RUN_RECORD_MISSING_GRACE_MS
            ) {
              if (!cancelled) {
                consecutivePollFailures = 0;
                pollTimer = setTimeout(
                  poll,
                  resolveSqlSubscriptionPollMs(
                    now,
                    activePollUntil,
                    consecutiveEmptyPolls,
                  ),
                );
              }
              return;
            }
            if (!run || run.status !== "running") {
              const finalEvents = await getRunEventsSince(runId, lastSeq);
              if (publishPersistedEvents(finalEvents)) {
                closeStream();
                return;
              }
              if (cancelled) return;
              if (run?.status === "aborted") {
                const existing = await getLastTerminalRunEvent(runId).catch(
                  () => null,
                );
                const persistedTerminal =
                  existing?.event.type === "auto_continue" ? null : existing;
                const abortReason = run.terminalReason?.startsWith("aborted:")
                  ? run.terminalReason.slice("aborted:".length)
                  : undefined;
                const terminalEvent = persistedTerminal
                  ? persistedTerminal.event
                  : terminalEventForAbortReason(abortReason);
                try {
                  controller.enqueue(
                    encoder.encode(
                      `data: ${JSON.stringify(
                        streamEventWithIdentity(
                          runId,
                          terminalEvent,
                          persistedTerminal?.seq ?? lastSeq,
                        ),
                      )}\n\n`,
                    ),
                  );
                } catch {
                  cancelled = true;
                  return;
                }
              } else if (
                run?.status === "completed" ||
                run?.status === "truncated"
              ) {
                // A chunk boundary is status "truncated" (with a continuation
                // terminal_reason, and a chained successor run already carrying
                // the turn). Synthesizing `done` here told the client the agent
                // stopped while it was still working, which surfaced as a
                // premature "stopped without sending a final message". Prefer
                // the run's REAL terminal event, then the terminal_reason,
                // before falling back to `done`. "completed" is still checked
                // for chunk-boundary rows written before the truncated status
                // existed, which linger for one retention window. A truncated
                // row always hands its turn on, whatever its reason (a deferred
                // handoff is truncated before its auto_continue is saved).
                const existing = await getLastTerminalRunEvent(runId).catch(
                  () => null,
                );
                const terminalEvent = existing
                  ? existing.event
                  : isContinuationTerminalReason(run.terminalReason)
                    ? { type: "auto_continue", reason: run.terminalReason }
                    : run.status === "truncated"
                      ? { type: "auto_continue", reason: "stream_ended" }
                      : { type: "done" };
                try {
                  controller.enqueue(
                    encoder.encode(
                      `data: ${JSON.stringify(
                        streamEventWithIdentity(
                          runId,
                          terminalEvent,
                          existing?.seq ?? lastSeq,
                        ),
                      )}\n\n`,
                    ),
                  );
                } catch {
                  cancelled = true;
                  return;
                }
              } else if (run?.status === "errored") {
                const existing = await getLastTerminalRunEvent(runId).catch(
                  () => null,
                );
                const resolved = existing
                  ? { event: existing.event, shouldPersist: false }
                  : resolveErroredRunTerminalEvent(run);
                if (resolved.shouldPersist) {
                  await ensureTerminalRunEvent(runId, resolved.event).catch(
                    () => {},
                  );
                }
                try {
                  controller.enqueue(
                    encoder.encode(
                      `data: ${JSON.stringify(
                        streamEventWithIdentity(
                          runId,
                          resolved.event,
                          existing?.seq ?? lastSeq,
                        ),
                      )}\n\n`,
                    ),
                  );
                } catch {
                  cancelled = true;
                  return;
                }
              } else {
                const lookup = await getLastTerminalRunEvent(runId).then(
                  (event) => ({ read: true as const, event }),
                  () => ({ read: false as const, event: null }),
                );
                const existing = lookup.event;
                const terminalEvent = existing
                  ? existing.event
                  : !lookup.read
                    ? { ...RUN_TERMINAL_LOOKUP_FAILED_ERROR_EVENT }
                    : run
                      ? { ...UNKNOWN_RUN_STATUS_ERROR_EVENT }
                      : { ...RUN_RECORD_MISSING_ERROR_EVENT };
                if (!existing) {
                  captureError(
                    new Error(
                      !lookup.read
                        ? `Agent run ${runId} terminal-event lookup failed; outcome unknown`
                        : run
                          ? `Agent run ${runId} left 'running' with unrecognized status ${run.status}`
                          : `Agent run ${runId} has no agent_runs row and no terminal event`,
                    ),
                    {
                      route: "/_agent-native/agent-chat/runs/:id/events",
                      aiTraceId: runId,
                      tags: {
                        source: "agent-run-manager",
                        phase: "sql-subscription-terminal",
                        runStatus: run?.status ?? "missing",
                        terminalLookup: lookup.read ? "read" : "failed",
                      },
                      extra: { runId, fromSeq, lastSeq },
                    },
                  );
                }
                try {
                  controller.enqueue(
                    encoder.encode(
                      `data: ${JSON.stringify(
                        streamEventWithIdentity(
                          runId,
                          terminalEvent,
                          existing?.seq ?? lastSeq,
                        ),
                      )}\n\n`,
                    ),
                  );
                } catch {
                  cancelled = true;
                  return;
                }
              }
              if (pingTimer) clearInterval(pingTimer);
              controller.close();
              return;
            }
          }

          if (!cancelled) {
            consecutivePollFailures = 0;
            const pollMs = resolveSqlSubscriptionPollMs(
              Date.now(),
              activePollUntil,
              consecutiveEmptyPolls,
            );
            pollTimer = setTimeout(poll, pollMs);
          }
        } catch (error) {
          if (error instanceof SqlRunEventIntegrityError) {
            consecutivePollFailures += 1;
            failSubscription(error);
            return;
          }
          consecutivePollFailures += 1;
          if (
            consecutivePollFailures >= SQL_SUBSCRIPTION_MAX_CONSECUTIVE_FAILURES
          ) {
            failSubscription(error);
            return;
          }
          pollTimer = setTimeout(
            poll,
            resolveSqlSubscriptionRetryMs(consecutivePollFailures),
          );
        }
      };

      await poll();
    },
    cancel() {
      cancelled = true;
      if (pollTimer) clearTimeout(pollTimer);
      if (pingTimer) clearInterval(pingTimer);
    },
  });
}

export function getActiveRunForThread(threadId: string): ActiveRun | null {
  const runId = threadToRun.get(threadId);
  if (runId) {
    const run = activeRuns.get(runId);
    if (run) return run;
  }
  return null;
}

function legacyWireRunStatus(status: string): string {
  return status === "truncated" ? "completed" : status;
}

export async function getActiveRunForThreadAsync(threadId: string): Promise<{
  runId: string;
  threadId: string;
  turnId: string;
  status: string;
  /**
   * The one answer to "is a run in flight on this thread". A terminal run is
   * still returned inside `TERMINAL_RUN_RECONNECT_WINDOW_MS` so a reconnecting
   * client can replay it, which is why `status` alone being present means
   * nothing; `/runs/active` reports this as its `active` flag.
   */
  inFlight: boolean;
  heartbeatAt: number;
  lastProgressAt: number | null;
  dispatchMode?: string | null;
  terminalReason?: string | null;
  successorOfRunId?: string;
  reapFailed?: boolean;
  diagStage?: string | null;
  /**
   * True exactly when this run is a `chainServerDrivenContinuation` deferral
   * (dispatch_mode === 'background', never claimed) still inside
   * `UNCLAIMED_BACKGROUND_RUN_REDISPATCH_BOUND_MS` — the same condition this
   * function already uses below to skip its own `reapUnclaimedBackgroundRun`.
   * Surfaced on `/runs/active` (agent-chat-plugin.ts) so
   * `agent-chat-adapter.ts`'s follow loop can tell "silently deferred,
   * server-side recovery in progress" apart from "dead" and stop counting the
   * quiet gap against its idle timeout — see the THREE-SITE INVARIANT comment
   * below and in agent-chat-plugin.ts / production-agent.ts. False for a live
   * in-memory run; the same-turn successor path can select an unclaimed SQL
   * successor beside a stale in-memory predecessor, so it uses the same bound.
   */
  awaitingRedispatch: boolean;
  hasInFlightWork: boolean;
} | null> {
  const memRun = getActiveRunForThread(threadId);
  if (memRun && (memRun.status === "running" || memRun.events.length > 0)) {
    const sqlSnapshot = await fetchRunThreadSnapshot(memRun.runId, threadId);

    if (
      memRun.status !== "running" &&
      (!sqlSnapshot || sqlSnapshot.status === "running")
    ) {
      const successor = await fetchNewerRunForSameTurn(threadId, memRun);
      if (successor) {
        return {
          runId: successor.id,
          threadId: successor.threadId,
          turnId: successor.turnId ?? successor.id,
          status: legacyWireRunStatus(successor.status),
          inFlight: successor.status === "running",
          heartbeatAt: successor.heartbeatAt ?? successor.startedAt,
          lastProgressAt: successor.lastProgressAt,
          dispatchMode: successor.dispatchMode,
          terminalReason: successor.terminalReason,
          successorOfRunId: memRun.runId,
          diagStage: successor.diagStage,
          awaitingRedispatch:
            successor.status === "running" &&
            successor.dispatchMode === "background" &&
            shouldRedispatchUnclaimedBackgroundRun({
              startedAt: successor.startedAt,
            }),
          hasInFlightWork: successor.inFlightSince != null,
        };
      }
    }

    const sqlStatus =
      sqlSnapshot?.status === "running" && memRun.status !== "running"
        ? memRun.status
        : (sqlSnapshot?.status ?? memRun.status);
    const status = legacyWireRunStatus(sqlStatus);
    const heartbeatAt =
      status === "running"
        ? Date.now()
        : (sqlSnapshot?.heartbeatAt ?? memRun.startedAt);
    return {
      runId: memRun.runId,
      threadId: memRun.threadId,
      turnId: memRun.turnId,
      status,
      inFlight: status === "running",
      heartbeatAt,
      lastProgressAt: sqlSnapshot?.lastProgressAt ?? null,
      dispatchMode: sqlSnapshot?.dispatchMode ?? null,
      terminalReason: sqlSnapshot?.terminalReason ?? null,
      diagStage: sqlSnapshot?.diagStage ?? null,
      awaitingRedispatch: false,
      hasInFlightWork: sqlSnapshot?.inFlightSince != null,
    };
  }
  let sqlRun = await getRunByThread(threadId, { includeTerminal: true });
  if (!sqlRun) return null;
  if (isDuplicateSubmissionMarker(sqlRun)) {
    // A foreground duplicate request has its own synthetic aborted row, but
    // the accepted run remains the thread's actual work. Another isolate has
    // no in-memory run map to disambiguate those rows, so prefer the live row.
    const liveRun = await getRunByThread(threadId);
    if (liveRun) {
      sqlRun = liveRun;
    } else {
      const acceptedRun = (
        await listRunsForThread(threadId, { limit: 50 })
      ).find(
        (run) => !isDuplicateSubmissionMarker(run) && !isTurnAbortMarker(run),
      );
      if (
        !acceptedRun ||
        !RECONNECTABLE_TERMINAL_RUN_STATUSES.has(acceptedRun.status)
      ) {
        return null;
      }
      const terminalAge =
        Date.now() -
        (acceptedRun.completedAt ??
          acceptedRun.heartbeatAt ??
          acceptedRun.startedAt);
      if (terminalAge > TERMINAL_RUN_RECONNECT_WINDOW_MS) return null;
      return {
        runId: acceptedRun.id,
        threadId: acceptedRun.threadId,
        turnId: acceptedRun.turnId ?? acceptedRun.id,
        status: legacyWireRunStatus(acceptedRun.status),
        inFlight: false,
        heartbeatAt: acceptedRun.heartbeatAt ?? acceptedRun.startedAt,
        lastProgressAt: acceptedRun.lastProgressAt,
        dispatchMode: acceptedRun.dispatchMode,
        terminalReason: acceptedRun.terminalReason,
        diagStage: acceptedRun.diagStage,
        awaitingRedispatch: false,
        hasInFlightWork: false,
      };
    }
  }
  if (sqlRun.status === "running") {
    // FALLBACK HARDENING: a background-dispatched run that is still UNCLAIMED
    // (dispatch_mode === 'background', never flipped to 'background-processing')
    // past the tight grace means the bg-fn worker never started — a silent
    // async-worker death that the 202-ack inline fallback can't catch. Reap it
    // early and recoverably (background_worker_never_started) so the run no
    // longer hangs for the full 90s window. Only fires when there is provably
    // no live worker; a claimed/heartbeating run is left alone by the
    // conditional SQL.
    //
    // REDISPATCH-BOUND GUARD (must be kept in lockstep with the "Unclaimed
    // background-run sweep" in agent-chat-plugin.ts and with
    // chainServerDrivenContinuation's deferral in production-agent.ts — do NOT
    // remove this guard without reading those two sites):
    // `chainServerDrivenContinuation` now DEFERS a dispatch-failed successor
    // instead of erroring it — it leaves the row status='running',
    // dispatch_mode='background' with its dispatch_payload intact so the sweep
    // can silently redispatch it. This client poll runs every ~1s while a
    // client is connected, so without this guard it would reap that deferred
    // successor at the 25s unclaimed grace — long before the ~2-min sweep —
    // converting the intended SILENT server-side recovery into a user-visible
    // `background_worker_never_started` manual-retry error (that terminal
    // reason does NOT auto-continue in the client follow loop; only `stale_run`
    // does). While the successor is still inside its redispatch bound we skip
    // this reap and leave it for the sweep. The outer backstops still bound it:
    // `reapIfStale` below reaps a heartbeat-stale background row at 90s
    // (BACKGROUND_RUN_STALE_MS) to the recoverable `stale_run` — which the
    // follow loop AUTO-continues — and once the redispatch bound is exceeded
    // this reap fires loudly as before. So recovery stays automatic in the
    // common case and loud failure is only moved later, never removed.
    //
    // `isUnclaimedBackgroundDispatch` also becomes the `awaitingRedispatch`
    // wire field below once the still-inside-the-bound check passes — see
    // this function's doc comment and the THREE-SITE INVARIANT comment in
    // agent-chat-plugin.ts / production-agent.ts.
    const isUnclaimedBackgroundDispatch = sqlRun.dispatchMode === "background";
    const stillInsideRedispatchBound = shouldRedispatchUnclaimedBackgroundRun({
      startedAt: sqlRun.startedAt,
    });
    let reapFailed = false;
    if (isUnclaimedBackgroundDispatch && !stillInsideRedispatchBound) {
      const recovered = await reapUnclaimedBackgroundRun(sqlRun.id).then(
        (value) => ({ ok: true as const, value }),
        (error) => {
          captureError(error, {
            route: "/_agent-native/agent-chat/runs/active",
            aiTraceId: sqlRun.id,
            tags: {
              source: "agent-run-manager",
              phase: "unclaimed-background-reap",
            },
            extra: { runId: sqlRun.id, threadId },
          });
          return { ok: false as const };
        },
      );
      if (!recovered.ok) reapFailed = true;
      else if (recovered.value) return null;
    }
    const reaped = await reapIfStale(sqlRun.id).then(
      (value) => ({ ok: true as const, value }),
      (error) => {
        captureError(error, {
          route: "/_agent-native/agent-chat/runs/active",
          aiTraceId: sqlRun.id,
          tags: {
            source: "agent-run-manager",
            phase: "stale-run-reap",
          },
          extra: { runId: sqlRun.id, threadId },
        });
        return { ok: false as const };
      },
    );
    if (!reaped.ok) reapFailed = true;
    else if (reaped.value) return null;
    return {
      runId: sqlRun.id,
      threadId: sqlRun.threadId,
      turnId: sqlRun.turnId ?? sqlRun.id,
      status: sqlRun.status,
      inFlight: true,
      heartbeatAt: sqlRun.heartbeatAt ?? sqlRun.startedAt,
      lastProgressAt: sqlRun.lastProgressAt,
      dispatchMode: sqlRun.dispatchMode,
      terminalReason: sqlRun.terminalReason,
      ...(reapFailed ? { reapFailed: true } : {}),
      diagStage: sqlRun.diagStage,
      awaitingRedispatch:
        isUnclaimedBackgroundDispatch && stillInsideRedispatchBound,
      hasInFlightWork: sqlRun.inFlightSince != null,
    };
  }
  if (
    sqlRun.status === "completed" ||
    sqlRun.status === "truncated" ||
    sqlRun.status === "errored" ||
    sqlRun.status === "aborted"
  ) {
    const referenceAt =
      sqlRun.completedAt ?? sqlRun.heartbeatAt ?? sqlRun.startedAt;
    const terminalAge = Date.now() - referenceAt;
    if (terminalAge > TERMINAL_RUN_RECONNECT_WINDOW_MS) return null;
    return {
      runId: sqlRun.id,
      threadId: sqlRun.threadId,
      turnId: sqlRun.turnId ?? sqlRun.id,
      status: legacyWireRunStatus(sqlRun.status),
      inFlight: false,
      heartbeatAt: sqlRun.heartbeatAt ?? sqlRun.startedAt,
      lastProgressAt: sqlRun.lastProgressAt,
      dispatchMode: sqlRun.dispatchMode,
      terminalReason: sqlRun.terminalReason,
      diagStage: sqlRun.diagStage,
      awaitingRedispatch: false,
      hasInFlightWork: false,
    };
  }
  return null;
}

async function fetchRunThreadSnapshot(runId: string, threadId: string) {
  const byThread = await getRunByThread(threadId, {
    includeTerminal: true,
  });
  if (byThread && byThread.id === runId) return byThread;
  return null;
}

async function fetchNewerRunForSameTurn(
  threadId: string,
  memRun: ActiveRun,
): Promise<Awaited<ReturnType<typeof getRunByThread>> | null> {
  const latest = await getRunByThread(threadId, { includeTerminal: true });
  if (!latest) return null;

  const isNewerReconnectableSuccessor = (run: {
    id: string;
    turnId?: string | null;
    status: string;
    startedAt: number;
    heartbeatAt: number | null;
    completedAt: number | null;
    dispatchMode?: string | null;
    terminalReason?: string | null;
  }) => {
    if (
      isDuplicateSubmissionMarker(run) ||
      isTurnAbortMarker(run) ||
      run.id === memRun.runId ||
      run.startedAt <= memRun.startedAt ||
      (run.turnId ?? run.id) !== memRun.turnId
    ) {
      return false;
    }
    if (run.status === "running") return true;
    if (!RECONNECTABLE_TERMINAL_RUN_STATUSES.has(run.status)) return false;
    const terminalAge =
      Date.now() - (run.completedAt ?? run.heartbeatAt ?? run.startedAt);
    return terminalAge <= TERMINAL_RUN_RECONNECT_WINDOW_MS;
  };

  if (!isDuplicateSubmissionMarker(latest)) {
    return isNewerReconnectableSuccessor(latest) ? latest : null;
  }

  const acceptedSuccessor = (
    await listRunsForThread(threadId, { limit: 50 })
  ).find(isNewerReconnectableSuccessor);
  return acceptedSuccessor ?? null;
}

export function getRun(runId: string): ActiveRun | null {
  return activeRuns.get(runId) ?? null;
}

function userStopFrom(
  options: UserStopOptions | undefined,
): UserStopOptions | undefined {
  return options?.shownThroughSeq === undefined
    ? undefined
    : { shownThroughSeq: options.shownThroughSeq };
}

function abortRunInMemory(
  runId: string,
  reason: string,
  stop?: UserStopOptions,
): boolean {
  const run = activeRuns.get(runId);
  if (run) {
    abortInMemoryRun(run, reason, stop);
  }
  return !!run;
}

export function abortRun(runId: string, reason: string = "user"): boolean {
  const run = activeRuns.get(runId);
  const abortedInMemory = abortRunInMemory(runId, reason);
  const markAborted = () => markRunAborted(runId, reason);
  const abortPersistence = flushRunEventsBeforeAbort(run)
    .then(markAborted, markAborted)
    .then(
      (persisted) => {
        if (run) run.abortPersistenceManaged = persisted;
        return persisted;
      },
      (error) => {
        if (run) run.abortPersistenceManaged = false;
        captureError(error, {
          route: "/_agent-native/agent-chat/runs/:id/abort",
          aiTraceId: runId,
          tags: { source: "agent-run-manager", phase: "abort-run-status" },
          extra: { runId, threadId: run?.threadId, reason },
        });
        console.error(
          "[run-manager] durable abort status write failed:",
          error instanceof Error ? error.message : error,
        );
        return false;
      },
    );
  if (run) run.abortPersistencePromise = abortPersistence;
  return abortedInMemory;
}

/**
 * Abort a run and wait until the cross-isolate SQL state and terminal event
 * are durable. Request handlers that start recovery immediately after aborting
 * must use this path; otherwise the recovery POST can race the old row while
 * it is still marked running.
 */
export async function abortRunDurably(
  runId: string,
  reason: string = "user",
  options?: { allowNotStarted?: boolean } & UserStopOptions,
): Promise<boolean> {
  const run = activeRuns.get(runId);
  const stop = userStopFrom(options);
  const abortedInMemory = abortRunInMemory(runId, reason, stop);
  const persistence = (async () => {
    let eventFlushFailure: AgentRunEventNotPersistedError | null;
    try {
      eventFlushFailure = await flushRunEventsBeforeAbort(run);
    } catch (error) {
      if (run) run.abortPersistenceManaged = false;
      throw error;
    }
    let abortPersistedDurably = false;
    try {
      const abortPersisted = await (stop
        ? markRunAborted(runId, reason, stop)
        : markRunAborted(runId, reason));
      abortPersistedDurably = abortPersisted;
      if (!abortPersisted || eventFlushFailure) {
        const persistedStatus = await getRunStatus(runId);
        abortPersistedDurably ||= persistedStatus === "aborted";
        if (persistedStatus === null) {
          // Agent Teams persists Stop intent before run registration.
          // Workers recheck it before dispatch.
          if (options?.allowNotStarted && !run && !eventFlushFailure)
            return false;
          throw new Error(
            `Cannot confirm durable abort for missing run ${runId}`,
          );
        }
        if (!abortPersisted && persistedStatus === "running") {
          throw new Error(`Durable abort did not transition run ${runId}`);
        }
      }
      if (run) run.abortPersistenceManaged = abortPersistedDurably;
    } catch (error) {
      if (run) run.abortPersistenceManaged = abortPersistedDurably;
      captureError(error, {
        route: "/_agent-native/agent-chat/runs/:id/abort",
        aiTraceId: runId,
        tags: {
          source: "agent-run-manager",
          phase: "abort-run",
        },
        extra: {
          runId,
          threadId: activeRuns.get(runId)?.threadId,
          reason,
          abortedInMemory,
        },
      });
      console.error(
        "[run-manager] durable abort persistence failed:",
        error instanceof Error ? error.message : error,
      );
      if (eventFlushFailure) {
        throw new AggregateError(
          [eventFlushFailure, error],
          "Run abort event flush and marker persistence failed",
        );
      }
      throw error;
    }
    if (eventFlushFailure) throw eventFlushFailure;
    return abortedInMemory;
  })();
  if (run) {
    run.abortPersistencePromise = persistence.then(
      () => run.abortPersistenceManaged ?? false,
      () => run.abortPersistenceManaged ?? false,
    );
  }
  return persistence;
}

interface SafeBoundaryAbortResult {
  aborted: boolean;
  eventFlushFailure: AgentRunEventNotPersistedError | null;
}

async function abortRunAtSafeBoundaryDurablyResult(
  runId: string,
  reason: string = "user",
  stop?: UserStopOptions,
): Promise<SafeBoundaryAbortResult> {
  const run = activeRuns.get(runId);
  const eventFlushFailure = await flushRunEventsBeforeAbort(run);
  let aborted: boolean;
  try {
    aborted = await (stop
      ? markRunAbortedAtSafeBoundary(runId, reason, stop)
      : markRunAbortedAtSafeBoundary(runId, reason));
  } catch (error) {
    try {
      const state = await getRunAbortState(runId);
      if (state.aborted && run) {
        abortRunInMemory(runId, state.reason ?? reason, userStopFrom(state));
      }
    } catch (stateError) {
      captureError(stateError, {
        route: "/_agent-native/agent-chat/runs/:id/abort",
        aiTraceId: runId,
        tags: {
          source: "agent-run-manager",
          phase: "safe-boundary-abort-state-read",
        },
        extra: {
          runId,
          reason,
          abortError: error instanceof Error ? error.message : String(error),
        },
      });
    }
    if (eventFlushFailure) {
      throw new AggregateError(
        [eventFlushFailure, error],
        "Run abort event flush and marker persistence failed",
      );
    }
    throw error;
  }
  if (!aborted) {
    return { aborted: false, eventFlushFailure };
  }
  if (run) abortInMemoryRun(run, reason, stop);
  return { aborted: true, eventFlushFailure };
}

/** Abort after the durable run store confirms no model or tool work is in flight. */
export async function abortRunAtSafeBoundaryDurably(
  runId: string,
  reason: string = "user",
): Promise<boolean> {
  const result = await abortRunAtSafeBoundaryDurablyResult(runId, reason);
  if (result.eventFlushFailure) throw result.eventFlushFailure;
  return result.aborted;
}

async function abortTurnByRefDurablyInternal(
  threadId: string,
  turnId: string,
  reason: string,
  reportedFlushFailure?: {
    runId: string;
    error: AgentRunEventNotPersistedError;
  },
): Promise<"aborted" | "already_terminal"> {
  const fence = currentExecutionFence();
  if (fence && (fence.threadId !== threadId || fence.turnId !== turnId)) {
    throw new StaleExecutionFenceError(fence);
  }
  const runsToFlush: ActiveRun[] = [];
  for (const run of activeRuns.values()) {
    if (
      run.threadId === threadId &&
      run.turnId === turnId &&
      (!fence || run.runId === fence.runId)
    ) {
      abortInMemoryRun(run, reason);
      runsToFlush.push(run);
    }
  }
  const flushResults = await Promise.allSettled(
    runsToFlush.map((run) => flushRunEventsBeforeAbort(run)),
  );
  // Only the same run's repeated flush is already reported by the caller;
  // a marker write can fail with the very same error object independently.
  const unreportedFlushFailures: unknown[] = [];
  let hasRejectedFlush = false;
  for (const [index, result] of flushResults.entries()) {
    if (result.status === "rejected") {
      hasRejectedFlush = true;
      unreportedFlushFailures.push(result.reason);
    } else if (
      result.value &&
      !(
        reportedFlushFailure &&
        runsToFlush[index]?.runId === reportedFlushFailure.runId &&
        result.value === reportedFlushFailure.error
      )
    ) {
      unreportedFlushFailures.push(result.value);
    }
  }
  if (hasRejectedFlush) {
    if (unreportedFlushFailures.length === 1) throw unreportedFlushFailures[0];
    throw new AggregateError(
      unreportedFlushFailures,
      "Turn abort event flushes failed",
    );
  }
  let result: "aborted" | "already_terminal";
  try {
    result = await markTurnAborted(threadId, turnId, reason);
  } catch (error) {
    if (unreportedFlushFailures.length) {
      throw new AggregateError(
        [...unreportedFlushFailures, error],
        "Turn abort event flush and marker persistence failed",
      );
    }
    throw error;
  }
  if (unreportedFlushFailures.length === 1) throw unreportedFlushFailures[0];
  if (unreportedFlushFailures.length > 1) {
    throw new AggregateError(
      unreportedFlushFailures,
      "Turn abort event flushes failed",
    );
  }
  return result;
}

export async function abortTurnByRefDurably(
  threadId: string,
  turnId: string,
  reason: string = "user",
): Promise<"aborted" | "already_terminal"> {
  return abortTurnByRefDurablyInternal(threadId, turnId, reason);
}

async function abortTurnDurablyInternal(
  runId: string,
  reason: string,
  reportedFlushFailure?: {
    runId: string;
    error: AgentRunEventNotPersistedError;
  },
): Promise<"aborted" | "already_terminal"> {
  const memRun = activeRuns.get(runId);
  try {
    const ref = memRun
      ? { threadId: memRun.threadId, turnId: memRun.turnId }
      : await getRunTurnRef(runId);
    if (!ref) {
      throw new Error(`Cannot durably abort turn for missing run ${runId}`);
    }
    return await abortTurnByRefDurablyInternal(
      ref.threadId,
      ref.turnId,
      reason,
      reportedFlushFailure,
    );
  } catch (error) {
    captureError(error, {
      route: "/_agent-native/agent-chat/runs/:id/abort",
      aiTraceId: runId,
      tags: { source: "agent-run-manager", phase: "abort-turn" },
      extra: { runId, reason },
    });
    throw error;
  }
}

export async function abortTurnDurably(
  runId: string,
  reason: string = "user",
): Promise<"aborted" | "already_terminal"> {
  return abortTurnDurablyInternal(runId, reason);
}

/** Persist a Stop's turn marker even when a terminal event flush must be reported. */
export async function abortRunAndTurnDurably(
  runId: string,
  reason: string = "user",
  options?: { safeBoundary?: boolean } & UserStopOptions,
): Promise<boolean> {
  let abortedInMemory = false;
  let terminalFlushFailure: AgentRunEventNotPersistedError | undefined;
  const stop = userStopFrom(options);
  try {
    if (options?.safeBoundary) {
      const result = await abortRunAtSafeBoundaryDurablyResult(
        runId,
        reason,
        stop,
      );
      abortedInMemory = result.aborted;
      terminalFlushFailure = result.eventFlushFailure ?? undefined;
    } else {
      abortedInMemory = await abortRunDurably(runId, reason, stop);
    }
  } catch (error) {
    if (
      !(error instanceof AgentRunEventNotPersistedError) ||
      !error.terminalRun
    ) {
      throw error;
    }
    terminalFlushFailure = error;
  }

  if (!options?.safeBoundary || abortedInMemory) {
    try {
      await abortTurnDurablyInternal(
        runId,
        reason,
        terminalFlushFailure
          ? { runId, error: terminalFlushFailure }
          : undefined,
      );
    } catch (error) {
      if (terminalFlushFailure) {
        throw new AggregateError(
          [terminalFlushFailure, error],
          "Run event flush and turn abort persistence failed",
        );
      }
      throw error;
    }
  }
  if (terminalFlushFailure) throw terminalFlushFailure;
  return abortedInMemory;
}

export { getSlotHoldingRunId, tryClaimRunSlot } from "./run-store.js";
