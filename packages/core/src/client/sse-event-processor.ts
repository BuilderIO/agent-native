import type { AgentSuggestion } from "@agent-native/agentkit/protocol";

import type { A2AAgentActivitySnapshot } from "../a2a/activity.js";
import type { ActionChatUIConfig } from "../action-ui.js";
import {
  LLM_MISSING_CREDENTIALS_ERROR_CODE,
  LLM_MISSING_CREDENTIALS_MESSAGE,
} from "../agent/engine/credential-errors.js";
import {
  BUILDER_GATEWAY_INTERNAL_ERROR_CODE,
  isTerminalRecoveryErrorCode,
} from "../agent/engine/error-detail.js";
import {
  UNKNOWN_TOOL_ERROR_CODE,
  type A2APeerApproval,
  type AgentChatRichEventEnvelope,
} from "../agent/types.js";
import type { ArtifactReceipt } from "../artifacts/detect.js";
import type { AgentMcpAppPayload } from "../mcp-client/app-result.js";
import { normalizeConnectRequiredResult } from "../shared/connect-required.js";
import { shouldOmitChatEventFromHistory } from "../shared/private-snapshot.js";
import { isNonProgressEventType } from "../shared/progress-events.js";
import { toolInputsMatch } from "../shared/tool-inputs.js";
import { getBrowserTabId } from "./browser-tab-id.js";
import {
  emitChatFirstOpenApp,
  emitChatFirstOpenAppStart,
} from "./chat-first-state.js";
import { formatChatErrorText, normalizeChatError } from "./error-format.js";
import {
  humanizeToolLabelText,
  humanizeToolName,
  isToolCallActive,
  runningToolLabel,
} from "./tool-display.js";

export type ContentPart =
  | { type: "text"; text: string; omitFromPersistedHistory?: true }
  | {
      /**
       * Model chain-of-thought / extended-thinking prose. Streamed from
       * server `thinking` SSE events (and code-agent thinking transcript
       * items). Rendered as a collapsible plain-English cell — not a tool
       * call.
       */
      type: "reasoning";
      text: string;
      omitFromPersistedHistory?: true;
    }
  | {
      type: "tool-call";
      omitFromPersistedHistory?: true;
      toolCallId: string;
      toolName: string;
      argsText: string;
      args: Record<string, string>;
      result?: string;
      isError?: boolean;
      /**
       * Machine-readable reason from `tool_done`. `unknown_tool` marks a call
       * that never ran because the model invented the tool name; chat UIs hide
       * those cells rather than show the raw identifier.
       */
      errorCode?: string;
      approvalPause?: true;
      approvalPauseCandidate?: true;
      approvalResumeCandidate?: true;
      /**
       * Set when the stream ended while this tool was still in flight. We know
       * it started and NOT whether its side effect landed, so it is deliberately
       * separate from `isError` — an email that WAS delivered must never render
       * as a failure just because the transport dropped before `tool_done`.
       */
      outcome?: "unknown";
      completedSideEffect?: boolean;
      artifacts?: ArtifactReceipt[];
      mcpApp?: AgentMcpAppPayload;
      chatUI?: ActionChatUIConfig;
      chatUIResult?: unknown;
      activity?: boolean;
      repeatCount?: number;
      /**
       * Set when the server emitted an `approval_required` event for this tool
       * call (opt-in `needsApproval` actions). The action did NOT run; the UI
       * renders an Approve/Deny affordance. `approvalKey` is echoed back in
       * `approvedToolCalls` to approve, `dismissed` records a local Deny.
       * `askId` identifies THIS gate hit; it changes when a failed resume
       * re-emits `approval_required` for the same call, which is how the UI
       * tells that apart from the same ask simply re-rendering (see
       * `ApprovalAffordance` in chat/tool-call-display.tsx).
       */
      approval?: {
        approvalKey: string;
        label?: string;
        dismissed?: boolean;
        askId?: string;
        allowPersistentApproval?: false;
      };
      /**
       * Structured metadata from the coding-tools executor side-channel.
       * Present only on code-agent tool calls from executors new enough to
       * emit it.  The `toolKind` discriminant identifies the shape.
       */
      structuredMeta?: Record<string, unknown>;
    };

type AgentChatStreamResult = {
  readonly content?: readonly ContentPart[];
  readonly status?:
    | { readonly type: "complete"; readonly reason: "stop" }
    | { readonly type: "incomplete"; readonly reason: "error" };
  readonly metadata?: {
    readonly custom?: Record<string, unknown>;
  };
};

export interface SSEEvent {
  type: string;
  omitFromPersistedHistory?: true;
  allText?: boolean;
  text?: string;
  suggestions?: AgentSuggestion[];
  event?: AgentChatRichEventEnvelope;
  tool?: string;
  navigationKeys?: string[];
  /** Server-assigned call identifier emitted on tool_start / tool_done events. */
  id?: string;
  /** Stable transport identity, preserved when a durable turn is replayed. */
  eventId?: string;
  label?: string;
  progressBytes?: number;
  input?: Record<string, string>;
  result?: string;
  isError?: boolean;
  completedSideEffect?: boolean;
  notExecuted?: boolean;
  approvalPause?: boolean;
  artifacts?: ArtifactReceipt[];
  mcpApp?: AgentMcpAppPayload;
  chatUI?: ActionChatUIConfig;
  chatUIResult?: unknown;
  /** Stable key the client echoes back in `approvedToolCalls` to approve a
   *  paused `needsApproval` tool call. Present on `approval_required` events. */
  approvalKey?: string;
  /** Model-side tool-call id for `approval_required` (mirrors AgentChatEvent). */
  toolCallId?: string;
  /** Identifies this `approval_required` gate hit (mirrors AgentChatEvent). */
  askId?: string;
  /** False when this action requires a fresh approval for every call. */
  allowPersistentApproval?: false;
  /** Host-resolved connection request. URLs and scopes are never streamed. */
  requestId?: string;
  provider?: string;
  connectionReason?: "connect" | "grant" | "reauthorize" | "admin_required";
  appId?: string;
  source?: { id: string; kind?: string; label?: string; uri?: string };
  error?: string;
  message?: string;
  seq?: number;
  agent?: string;
  status?: string;
  state?: string;
  elapsedSeconds?: number;
  detail?: string;
  agentCallId?: string;
  durationMs?: number;
  terminalCode?: string;
  /** A peer approval on a pending `agent_call` (mirrors AgentChatEvent). */
  approval?: A2APeerApproval;
  snapshot?: A2AAgentActivitySnapshot;
  reason?: string;
  // Agent task fields
  taskId?: string;
  threadId?: string;
  description?: string;
  name?: string;
  preview?: string;
  currentStep?: string;
  summary?: string;
  // Structured error metadata — Builder gateway sets these on quota/auth/setup
  // failures so the UI can render a CTA alongside the error text.
  errorCode?: string;
  upgradeUrl?: string;
  details?: string;
  recoverable?: boolean;
  /** The engine said another attempt may succeed — see `AgentChatEvent`. */
  providerRetryable?: boolean;
  maxIterations?: number;
}

export type AgentAutoContinueReason =
  | "run_timeout"
  | "loop_limit"
  | "no_progress"
  | "stream_ended"
  | "stale_run";

export type AgentActivityTrailEntry = { label: string; tool?: string };

export interface AgentCallProgress {
  state: string;
  elapsedSeconds: number;
  detail?: string;
}

export interface AgentAutoContinueErrorInfo {
  message: string;
  details?: string;
  errorCode?: string;
  recoverable?: boolean;
  upgradeUrl?: string;
}

/**
 * Kept verbatim in sync with `INTERRUPTED_TOOL_RESULT_MARKER`
 * (agent/production-agent.ts): the server matches this substring in replayed
 * history to count how many times a write tool was interrupted, which is the
 * only thing that tells "we do not know if it landed" apart from "it failed".
 */
export const INTERRUPTED_TOOL_RESULT =
  "Interrupted before this tool returned a result.";
const INTERRUPTED_ACTIVITY_RESULT = "Stopped before this action started.";

/**
 * Maximum number of assistant-ui repository updates we deliver in one browser
 * event-loop turn. Durable-run replay can put hundreds of SSE frames into the
 * stream queue before the client attaches; allowing even a small burst through
 * assistant-ui can synchronously nest React external-store notifications until
 * React throws "Maximum update depth exceeded."
 *
 * A task scheduled on the first result resets the count when the stream is
 * naturally idle between network chunks. We only await it when results are
 * arriving densely enough to hit this bound, so normal live token streaming
 * keeps its existing latency while replay bursts yield cooperatively.
 */
const SSE_RENDER_UPDATES_PER_EVENT_LOOP_TURN = 1;

function waitForNextEventLoopTurn(): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

export function settleInterruptedToolCalls(
  content: ContentPart[],
  result = INTERRUPTED_TOOL_RESULT,
  options?: {
    includeActivity?: boolean;
    activityResult?: string;
    userStopped?: boolean;
  },
): boolean {
  let changed = false;
  for (const part of content) {
    const clearsSyntheticInterruption =
      options?.userStopped === true &&
      part.type === "tool-call" &&
      part.outcome === "unknown" &&
      (part.result === INTERRUPTED_TOOL_RESULT ||
        part.result === INTERRUPTED_ACTIVITY_RESULT);
    if (
      part.type === "tool-call" &&
      (part.result === undefined || clearsSyntheticInterruption) &&
      (part.activity !== true || options?.includeActivity === true)
    ) {
      if (options?.userStopped) {
        // A deliberate Stop is a neutral terminal state. The card must stop
        // spinning, but the user should not see an error or an unknown-outcome
        // warning for an action they chose to cancel.
        part.result = "";
        delete part.outcome;
      } else {
        part.result =
          part.activity === true
            ? (options?.activityResult ?? INTERRUPTED_ACTIVITY_RESULT)
            : result;
        // Interrupted is not failed: the side effect may well have landed. Never
        // set `isError` here — that is reserved for a result the server told us
        // failed.
        part.outcome = "unknown";
      }
      changed = true;
    }
  }
  return changed;
}

export class AgentAutoContinueSignal extends Error {
  readonly reason: AgentAutoContinueReason;
  readonly maxIterations?: number;
  readonly activityTrail: AgentActivityTrailEntry[];
  readonly errorInfo?: AgentAutoContinueErrorInfo;
  /**
   * True when a CLIENT watchdog produced this signal rather than the server
   * asking for a continuation. The two need opposite handling: a server
   * `auto_continue` wants a fresh POST, a client watchdog only means "the
   * browser stopped seeing bytes" and must reattach instead.
   */
  readonly clientWatchdog: boolean;

  constructor(options: {
    reason: AgentAutoContinueReason;
    maxIterations?: number;
    activityTrail?: AgentActivityTrailEntry[];
    errorInfo?: AgentAutoContinueErrorInfo;
    clientWatchdog?: boolean;
  }) {
    super(`Agent run needs automatic continuation: ${options.reason}`);
    this.name = "AgentAutoContinueSignal";
    this.reason = options.reason;
    this.maxIterations = options.maxIterations;
    this.activityTrail = options.activityTrail ?? [];
    this.errorInfo = options.errorInfo;
    this.clientWatchdog = options.clientWatchdog === true;
  }
}

/**
 * Client no-progress window for foreground runs. MUST stay ABOVE the server's
 * authoritative backstop (`RUN_NO_PROGRESS_HARD_TIMEOUT_MS`, 150s in
 * agent/run-manager.ts) so the server's recovery ladder always gets first
 * chance and the browser is never the primary stall detector. At the old 75s
 * this fired below every server bound, so the whole server ladder was dead
 * code and the median hosted foreground turn ended as a client-declared stall.
 * Progress accounting here deliberately mirrors the server's
 * `shouldBumpProgressForEvent` (keepalives and zero-byte prep activity do not
 * count) so the two never disagree about what "progress" means.
 */
export const SSE_NO_PROGRESS_TIMEOUT_MS = 180_000;
export const SSE_ACTION_PREPARATION_STALL_TIMEOUT_MS = 90_000;
/**
 * Window applied instead of the normal no-progress budget while a tool call or
 * A2A delegation is open. The server deliberately suspends its own backstop for
 * exactly this case — tool execution legitimately emits nothing for minutes —
 * so without the mirror here the browser silently caps every long tool at the
 * shorter window and kills a run the server believes is healthy.
 */
export const SSE_IN_FLIGHT_WORK_TIMEOUT_MS = 15 * 60_000;

/**
 * Open-work delta for one event: +1 when a tool call or A2A delegation starts,
 * -1 when it settles. Mirrors the server's `in_flight_since` marker.
 */
export function sseInFlightWorkDelta(ev: SSEEvent): number {
  if (ev.type === "tool_start") return 1;
  if (ev.type === "tool_done") return -1;
  if (ev.type === "agent_call") {
    if (ev.status === "start") return 1;
    if (
      ev.status === "done" ||
      ev.status === "pending" ||
      ev.status === "error"
    )
      return -1;
  }
  return 0;
}
/**
 * Widened client watchdog windows for durable background runs. The SERVER is
 * the recovery brain for these runs: its run-manager no-progress backstop
 * emits `auto_continue` over the same stream the client is already reading,
 * and its unclaimed-run sweep reaps dead workers into loud terminal errors.
 * The client watchdogs therefore sit ABOVE the server's durable-background
 * backstop so a healthy background run never trips them — the server's own
 * recovery event arrives first over the wire. When one does fire, the thrown
 * signal only means "reattach the read" (the adapter's background follow loop
 * re-polls /runs/active); it never escalates to a client-declared error or a
 * synthetic continuation POST. Progress ACCOUNTING (what counts as a
 * meaningful event) is unchanged — only the client-initiated recovery timing
 * is relaxed.
 */
export const SSE_DURABLE_NO_PROGRESS_TIMEOUT_MS = 13 * 60_000;
export const SSE_DURABLE_ACTION_PREPARATION_STALL_TIMEOUT_MS = 13 * 60_000;

function sseTimeoutOverrideMs(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : undefined;
}

export function sseNoProgressTimeoutMs(options?: SSEStreamOptions): number {
  return (
    sseTimeoutOverrideMs(options?.noProgressTimeoutMs) ??
    (options?.durableBackgroundRun === true
      ? SSE_DURABLE_NO_PROGRESS_TIMEOUT_MS
      : SSE_NO_PROGRESS_TIMEOUT_MS)
  );
}

function sseActionPreparationStallTimeoutMs(
  options?: SSEStreamOptions,
): number {
  return (
    sseTimeoutOverrideMs(options?.actionPreparationStallTimeoutMs) ??
    (options?.durableBackgroundRun === true
      ? SSE_DURABLE_ACTION_PREPARATION_STALL_TIMEOUT_MS
      : SSE_ACTION_PREPARATION_STALL_TIMEOUT_MS)
  );
}

export interface SSEStreamOptions {
  /**
   * Durable background runs have their own server-side liveness budget and
   * heartbeat. While one is active, generic keepalive-only periods keep the
   * client attached. Tool-input preparation is stricter: real byte progress
   * keeps long payloads alive, but zero-byte/silent preparation still recovers
   * so one stuck action cannot pin the chat forever — just on the wider
   * durable windows above (behind the server's own 150s backstop) instead of
   * the tight foreground 75s/90s windows.
   */
  durableBackgroundRun?: boolean;
  /**
   * Optional reader-local watchdog override. A background follow reader can
   * use a shorter value because a timeout only detaches that read; the follow
   * loop immediately re-checks the server-owned run state.
   */
  noProgressTimeoutMs?: number;
  /** Reader-local counterpart to `noProgressTimeoutMs` for action preparation. */
  actionPreparationStallTimeoutMs?: number;
  /** Mark the adapter's final `done` snapshot terminal before it is yielded. */
  markTerminalResults?: boolean;
  /**
   * Optional caller-owned preparation watchdog state. Passing the same object
   * across reconnect reads keeps a stuck action preparation from getting a
   * fresh stall budget every time the browser reattaches to the same run.
   */
  preparingActionState?: PreparingActionState;
  /** Run identity attached to processor-generated error events. */
  runId?: string;
  /** Logical turn identity attached to processor-generated error events. */
  turnId?: string;
  /**
   * Caller-owned sequence admission shared by every read of one run. Durable
   * reconnects can replay the last persisted frame after a dropped response;
   * admit it once before any progress accounting or content folding.
   */
  seenEventSeqs?: Set<number>;
  /** Caller-owned identity admission shared by every read of one logical turn. */
  seenEventIds?: Set<string>;
}

export function admitSSEEvent(
  event: SSEEvent,
  seenEventSeqs?: Set<number>,
  seenEventIds?: Set<string>,
): boolean {
  // During a rolling deploy, the same durable frame can arrive once from an
  // old worker with only `seq` and again from a new worker with `seq` plus
  // `eventId`. Check both identities before recording either one so the
  // metadata added by the new worker cannot turn that replay into a second
  // tool call.
  const alreadySeenById = Boolean(
    event.eventId && seenEventIds?.has(event.eventId),
  );
  const alreadySeenBySeq =
    event.seq !== undefined && seenEventSeqs?.has(event.seq);
  if (alreadySeenById || alreadySeenBySeq) return false;
  if (event.eventId && seenEventIds) seenEventIds.add(event.eventId);
  if (event.seq !== undefined && seenEventSeqs) seenEventSeqs.add(event.seq);
  return true;
}

type ActivityTrailEntry = AgentActivityTrailEntry;

type PreparingActionEntry = {
  tool: string;
  startedAt?: number;
  lastProgressBytes?: number;
  /**
   * Timestamp of the last real streaming progress for the in-preparation tool
   * input. The server emits a throttled `activity` heartbeat per
   * `tool-input-delta`, so while the model is actively streaming a (possibly
   * very large) tool argument this keeps advancing. The stall guard measures
   * silence from HERE — not from `startedAt` — so a legitimately large, still-
   * streaming input is never aborted; only genuine silence (keepalive-only, no
   * further deltas) can trip it.
   */
  lastProgressAt?: number;
};

export type PreparingActionState = {
  entries?: Map<string, PreparingActionEntry>;
  toolEntries?: Map<string, PreparingActionEntry>;
};

function activityProgressBytes(ev: SSEEvent): number | undefined {
  return typeof ev.progressBytes === "number" &&
    Number.isFinite(ev.progressBytes) &&
    ev.progressBytes >= 0
    ? Math.floor(ev.progressBytes)
    : undefined;
}

function isPreparingActionActivity(ev: SSEEvent): boolean {
  if (ev.type !== "activity") return false;
  const label = (ev.label ?? "").trim().toLowerCase();
  return label.startsWith("preparing ") && label.includes(" action");
}

function isMeaningfulProgressEvent(
  ev: SSEEvent,
  actionPreparationProgress?: boolean,
  options?: SSEStreamOptions,
): boolean {
  if (ev.type === "stream_keepalive") {
    return options?.durableBackgroundRun === true;
  }
  if (ev.type === "activity" && isPreparingActionActivity(ev)) {
    if (options?.durableBackgroundRun === true) return true;
    return actionPreparationProgress === true;
  }
  return true;
}

/**
 * The browser's durable liveness cursor must mirror the server's
 * `last_progress_at` predicate. The stream watchdog intentionally has a
 * broader background policy, so it cannot be reused for this cursor: raw
 * keepalives and repeated zero-byte preparation are not proof of real work.
 */
export function isDurableProgressEvent(
  ev: SSEEvent,
  actionPreparationProgress?: boolean,
): boolean {
  if (isNonProgressEventType(ev.type)) return false;
  if (ev.type === "activity" && isPreparingActionActivity(ev)) {
    return actionPreparationProgress === true;
  }
  return true;
}

function baseActivityLabel(ev: SSEEvent, tool?: string): string {
  return humanizeToolLabelText(ev.label ?? "Working", tool);
}

function preparationActivityLabel(
  tool: string | undefined,
  progressBytes: number | undefined,
): string {
  const action = humanizeToolName(tool);
  if (progressBytes === undefined) {
    return `Starting ${action}...`;
  }
  if (progressBytes <= 0) {
    return `Preparing ${action}...`;
  }
  return `Writing ${action}...`;
}

function visibleActivityLabel(ev: SSEEvent, tool?: string): string {
  const progressBytes = activityProgressBytes(ev);
  if (isPreparingActionActivity(ev)) {
    return preparationActivityLabel(tool, progressBytes);
  }
  return baseActivityLabel(ev, tool);
}

function findPendingToolCallIndex(
  content: ContentPart[],
  toolName: string,
  toolCallId?: string,
): number {
  // Prefer id-based match when the event carries an id: parallel same-name
  // calls can be in flight simultaneously, and name-only matching would
  // attach a result to the wrong call.
  if (toolCallId) {
    const exactIndex = findPendingToolCallIndexById(content, toolCallId);
    if (exactIndex >= 0) return exactIndex;
    // Fall through to name-matching: the start event may have arrived before
    // the server started emitting ids (e.g. older server build), so the
    // stored toolCallId is the locally-generated "tc_N" value rather than the
    // server-assigned one. In that case match by name as a fallback.
  }
  for (let i = content.length - 1; i >= 0; i--) {
    const part = content[i];
    if (
      part.type === "tool-call" &&
      part.toolName === toolName &&
      part.result === undefined
    ) {
      return i;
    }
  }
  return -1;
}

function findPendingToolCallIndexById(
  content: readonly ContentPart[],
  toolCallId: string,
): number {
  for (let i = content.length - 1; i >= 0; i--) {
    const part = content[i];
    if (
      part.type === "tool-call" &&
      part.toolCallId === toolCallId &&
      part.result === undefined
    ) {
      return i;
    }
  }
  return -1;
}

/**
 * Locate the tool call an `approval_required` event refers to.
 *
 * Stricter than `findPendingToolCallIndex`: when the server supplies a call id
 * we never fall back to "newest pending call with this name". A paused
 * `tool_done` resolves the call right after the gate fires, so a replayed or
 * reordered approval would otherwise miss on id and silently attach this call's
 * approvalKey to a *different* in-flight call of the same action — putting the
 * wrong key behind a visible Approve button. A resumed paused call is eligible
 * only after its exact `tool_start` marks it as an approval-resume candidate.
 *
 * Without an event id, the required input must identify one pending call or
 * explicitly resumed pause by itself. A name-only match can attach a stale
 * approval to a different same-name call. With an event id, the only tolerated
 * fallback is a single unambiguous reader-local (`tc_N`) placeholder, which is
 * how a call looks when an older server omitted the id on `tool_start`.
 */
export function findApprovalToolCallIndex(
  content: readonly ContentPart[],
  toolName: string,
  toolCallId?: string,
  approvalInput?: unknown,
): number {
  if (!toolCallId) {
    if (!approvalInput) return -1;
    const matchingInputCandidates: number[] = [];
    for (let i = 0; i < content.length; i += 1) {
      const part = content[i];
      if (
        part.type === "tool-call" &&
        part.toolName === toolName &&
        (part.result === undefined ||
          (part.approvalPause === true &&
            part.approvalResumeCandidate === true)) &&
        toolInputsMatch(part.args, approvalInput)
      ) {
        matchingInputCandidates.push(i);
      }
    }
    return matchingInputCandidates.length === 1
      ? matchingInputCandidates[0]!
      : -1;
  }

  const exactIndex = findPendingToolCallIndexById(content, toolCallId);
  if (exactIndex >= 0) return exactIndex;

  const resumedCandidates: number[] = [];
  for (let i = 0; i < content.length; i += 1) {
    const part = content[i];
    if (
      part.type === "tool-call" &&
      part.toolCallId === toolCallId &&
      part.toolName === toolName &&
      part.result !== undefined &&
      part.approvalPause === true &&
      part.approvalResumeCandidate === true &&
      (approvalInput === undefined || toolInputsMatch(part.args, approvalInput))
    ) {
      resumedCandidates.push(i);
    }
  }
  if (resumedCandidates.length === 1) return resumedCandidates[0]!;

  const readerLocalCandidates: number[] = [];
  for (let i = 0; i < content.length; i += 1) {
    const part = content[i];
    if (
      part.type === "tool-call" &&
      part.toolName === toolName &&
      part.result === undefined &&
      toolInputsMatch(part.args, approvalInput) &&
      /^tc_\d+$/.test(part.toolCallId)
    ) {
      readerLocalCandidates.push(i);
    }
  }
  return readerLocalCandidates.length === 1 ? readerLocalCandidates[0]! : -1;
}

function findOldestPendingActivityToolCallIndex(
  content: ContentPart[],
  toolName: string,
): number {
  for (let i = 0; i < content.length; i += 1) {
    const part = content[i];
    if (
      part.type === "tool-call" &&
      part.toolName === toolName &&
      part.activity === true &&
      part.result === undefined
    ) {
      return i;
    }
  }
  return -1;
}

function findPendingActivityToolCallIndex(
  content: ContentPart[],
  toolName: string,
  toolCallId?: string,
): number {
  if (!toolCallId) {
    return findPendingToolCallIndex(content, toolName);
  }

  // Activity events emitted while the model is assembling tool input already
  // carry the engine's stable call id. Match that id exactly so repeated
  // progress for one call updates one placeholder while parallel same-name
  // calls retain separate cards.
  const exactIndex = findPendingToolCallIndexById(content, toolCallId);
  if (exactIndex >= 0) return exactIndex;

  // Older activity events may omit the id before a later progress event adds
  // it. Upgrade one unambiguous reader-local placeholder instead of painting a
  // second card for the same logical call.
  const readerLocalCandidates: number[] = [];
  for (let i = 0; i < content.length; i += 1) {
    const part = content[i];
    if (
      part.type === "tool-call" &&
      part.toolName === toolName &&
      part.activity === true &&
      part.result === undefined &&
      /^tc_\d+$/.test(part.toolCallId)
    ) {
      readerLocalCandidates.push(i);
    }
  }
  return readerLocalCandidates.length === 1 ? readerLocalCandidates[0] : -1;
}

function findCompletedToolCallIndex(
  content: ContentPart[],
  toolCallId?: string,
): number {
  if (!toolCallId) return -1;
  for (let i = content.length - 1; i >= 0; i--) {
    const part = content[i];
    if (
      part.type === "tool-call" &&
      part.toolCallId === toolCallId &&
      part.result !== undefined
    ) {
      return i;
    }
  }
  return -1;
}

function appendActivityTrail(
  trail: ActivityTrailEntry[],
  next: ActivityTrailEntry,
) {
  const label = next.label.trim();
  if (!label) return;
  const tool = next.tool?.trim();
  const last = trail[trail.length - 1];
  if (last?.label === label && last.tool === tool) return;
  trail.push({ label, ...(tool ? { tool } : {}) });
  if (trail.length > 8) {
    trail.splice(0, trail.length - 8);
  }
}

function refreshPreparingToolEntry(state: PreparingActionState, tool: string) {
  const remainingEntries = [...(state.entries?.values() ?? [])].filter(
    (entry) => entry.tool === tool,
  );
  if (remainingEntries.length === 0) {
    state.toolEntries?.delete(tool);
    return;
  }
  const deadlineBasis = (entry: PreparingActionEntry) =>
    entry.lastProgressAt ?? entry.startedAt ?? Number.POSITIVE_INFINITY;
  const oldestEntry = remainingEntries.reduce((oldest, entry) =>
    deadlineBasis(entry) < deadlineBasis(oldest) ? entry : oldest,
  );
  const lastProgressBytes = remainingEntries.reduce<number | undefined>(
    (max, entry) =>
      entry.lastProgressBytes === undefined
        ? max
        : Math.max(max ?? 0, entry.lastProgressBytes),
    undefined,
  );
  const toolEntries =
    state.toolEntries ?? new Map<string, PreparingActionEntry>();
  state.toolEntries = toolEntries;
  toolEntries.set(tool, {
    tool,
    startedAt: oldestEntry.startedAt,
    lastProgressAt: oldestEntry.lastProgressAt,
    lastProgressBytes,
  });
}

function updatePreparingActionState(
  state: PreparingActionState,
  ev: SSEEvent,
  now: number,
): boolean | undefined {
  if (ev.type === "activity" && isPreparingActionActivity(ev)) {
    const tool = ev.tool?.trim() || undefined;
    if (!tool) return false;
    const id = ev.id?.trim();
    const key = id || tool;
    const entries = state.entries ?? new Map<string, PreparingActionEntry>();
    state.entries = entries;
    let entry = entries.get(key);
    if (!entry) {
      entry = {
        tool,
        startedAt: now,
        lastProgressAt: undefined,
        lastProgressBytes: undefined,
      };
      entries.set(key, entry);
    }
    const toolEntries =
      state.toolEntries ?? new Map<string, PreparingActionEntry>();
    state.toolEntries = toolEntries;
    let toolEntry = toolEntries.get(tool);
    if (!toolEntry) {
      toolEntry = {
        tool,
        startedAt: now,
        lastProgressAt: undefined,
        lastProgressBytes: undefined,
      };
      toolEntries.set(tool, toolEntry);
    }
    const progressBytes = activityProgressBytes(ev);
    const previousBytes = entry.lastProgressBytes ?? 0;
    let madeProgress = false;
    if (progressBytes !== undefined) {
      entry.lastProgressBytes = Math.max(previousBytes, progressBytes);
      toolEntry.lastProgressBytes = Math.max(
        toolEntry.lastProgressBytes ?? 0,
        progressBytes,
      );
      madeProgress = id ? progressBytes > previousBytes : progressBytes > 0;
    }
    if (madeProgress) {
      // A byte increase is proof the model is still streaming this action's
      // argument. Repeated zero-byte prep activity is only a heartbeat.
      entry.lastProgressAt = now;
      toolEntry.lastProgressAt = now;
      return true;
    }
    return false;
  }

  if (
    ev.type === "clear" ||
    ev.type === "text" ||
    ev.type === "tool_start" ||
    ev.type === "tool_done" ||
    ev.type === "done" ||
    ev.type === "error" ||
    ev.type === "missing_api_key"
  ) {
    if (ev.type === "tool_start" || ev.type === "tool_done") {
      const tool = ev.tool?.trim();
      const id = ev.id?.trim();
      for (const [key, entry] of state.entries ?? []) {
        if ((id && key === id) || (!id && tool && entry.tool === tool)) {
          state.entries?.delete(key);
        }
      }
      if (tool) {
        refreshPreparingToolEntry(state, tool);
      }
    } else {
      state.entries?.clear();
      state.toolEntries?.clear();
    }
  }
  return undefined;
}

function hasStalledPreparingAction(
  state: PreparingActionState,
  now: number,
  stallTimeoutMs: number,
) {
  // Fire only when a tool input has gone SILENT — no further streaming deltas
  // for the whole window — never merely because a large input has been
  // streaming for a long time. `lastProgressAt` advances on every delta
  // heartbeat, so an actively-streaming large output keeps resetting this and
  // survives; a genuinely stuck prep (keepalive-only, no deltas) trips it.
  // Durable background reads pass the wider durable window so the server's
  // own 150s no-progress backstop gets first chance to recover the stall.
  for (const entry of [
    ...(state.toolEntries?.values() ?? []),
    ...(state.entries?.values() ?? []),
  ]) {
    if (
      entry.startedAt !== undefined &&
      now - (entry.lastProgressAt ?? entry.startedAt) >= stallTimeoutMs
    ) {
      return true;
    }
  }
  return false;
}

async function readChunkWithProgressTimeout(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  lastMeaningfulEventAt: number,
  noProgressTimeoutMs: number,
): Promise<ReadableStreamReadResult<Uint8Array>> {
  const elapsed = Date.now() - lastMeaningfulEventAt;
  const timeoutMs = Math.max(0, noProgressTimeoutMs - elapsed);
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  const readPromise = reader.read();
  // If the timeout wins and cancellation causes the pending read to reject,
  // swallow that rejection because the generator is already recovering.
  void readPromise.catch(() => {});

  const timeoutPromise = new Promise<"timeout">((resolve) => {
    timeoutId = setTimeout(() => resolve("timeout"), timeoutMs);
  });
  const result = await Promise.race([readPromise, timeoutPromise]);
  if (timeoutId) {
    clearTimeout(timeoutId);
  }
  if (result === "timeout") {
    await reader.cancel("no_progress").catch(() => {});
    throw new AgentAutoContinueSignal({
      reason: "no_progress",
      clientWatchdog: true,
    });
  }
  return result;
}

function isAutoRecoverableError(ev: SSEEvent, errMsg: string): boolean {
  const code = String(ev.errorCode ?? "").toLowerCase();
  const msg = errMsg.toLowerCase();

  // Explicit terminal classifications outrank EVERY inference below — the
  // code list as well as the message sniff — matching the server's precedence
  // in `isRecoverableContinuationError`. The repeat guards stop a turn with a
  // message that names the looping tool, so a stop on
  // `list-workspace-connections` matched the "connection" sniff and
  // auto-continued the very loop it was emitted to break; the background
  // no-progress breaker stops one while PRESERVING the underlying transient
  // code (so the failure stays diagnosable), so reading the code instead of the
  // flag re-POSTs the exact chain the server just refused to continue.
  if (ev.providerRetryable === false || ev.recoverable === false) return false;

  // A recoverable server timeout is a continuation boundary, even though its
  // visitor-facing message sounds terminal.
  if (code === "run_timeout" && ev.recoverable === true) return true;

  // These messages can carry `recoverable: true` for banner rendering, but
  // repeating the request would retry the same rejected credential or a run
  // the user already stopped.
  if (
    msg.includes(
      "the provider rejected the credential used for this request",
    ) ||
    msg.includes("stopped before finishing") ||
    msg.includes("stopped before it finished")
  ) {
    return false;
  }

  if (isTerminalRecoveryErrorCode(code)) {
    return false;
  }

  if (
    code === "builder_gateway_network_error" ||
    code === "builder_gateway_timeout" ||
    code === "provider_network_error" ||
    code === "stale_run" ||
    code === "timeout" ||
    code === "timeout_error" ||
    code === "http_408" ||
    code === "http_500" ||
    // The gateway's unhandled-500 envelope delivered in-stream instead of as a
    // status. Recoverable for the same reason `http_500` is.
    code === BUILDER_GATEWAY_INTERNAL_ERROR_CODE ||
    code === "http_502" ||
    code === "http_503" ||
    code === "http_504" ||
    code === "overloaded_error" ||
    // A gateway stream that ended without a stop event. The partial turn is
    // real, so this continues rather than retrying: the code carries what the
    // message used to (`msg.includes("stream ended")` below), which a
    // Builder-credits deployment replaces with its one visitor line.
    code === "builder_gateway_stream_ended"
  ) {
    return true;
  }

  if (ev.recoverable === true) return true;

  if (msg.includes("daily gateway request cap")) return false;

  // The engine's structural verdict, checked after every terminal code above so
  // it can never revive a quota or auth rejection. It is the only retry signal
  // left once the message is one visitor line: an upstream "Overloaded" carries
  // no code, and its text is what the rewrite removed.
  if (ev.providerRetryable === true) return true;

  // "gateway error" intentionally absent — that's the no-detail Builder
  // gateway fallback and the production-agent already retries it
  // synchronously up to MAX_RETRIES before the error escapes here. Treating
  // it as auto-recoverable on top of that produced a 32-continuation
  // runaway in production for users hitting a misbehaving Builder route.
  // (See `code === "builder_gateway_error"` in the not-recoverable list.)
  return (
    msg.includes("overloaded") ||
    msg.includes("rate_limit") ||
    msg.includes("too many requests") ||
    msg.includes("timeout") ||
    msg.includes("gateway timeout") ||
    msg.includes("inactivity timeout") ||
    msg.includes("socket hang up") ||
    msg.includes("connection reset") ||
    msg.includes("connection") ||
    msg.includes("network") ||
    msg.includes("stream closed") ||
    msg.includes("stream ended") ||
    msg.includes("temporarily unavailable") ||
    msg.includes("502") ||
    msg.includes("503") ||
    msg.includes("504") ||
    msg.includes("529")
  );
}

function isMissingCredentialText(message: string, errorCode?: string): boolean {
  const code = String(errorCode ?? "").toLowerCase();
  const msg = message.toLowerCase();
  return (
    code === "missing_api_key" ||
    code === "missing_credentials" ||
    msg.includes("apikey") ||
    msg.includes("authtoken") ||
    msg.includes("anthropic_api_key") ||
    msg.includes("missing_api_key") ||
    msg.includes("missing api key") ||
    msg.includes("missing credentials") ||
    msg.includes("no llm provider") ||
    msg.includes("llm provider is connected")
  );
}

function isMissingProviderErrorText(
  message: string,
  errorCode?: string,
): boolean {
  const code = String(errorCode ?? "").toLowerCase();
  return (
    code === "missing_api_key" ||
    code === "missing_credentials" ||
    /no llm provider(?: key)? (?:is connected|was found)/i.test(message)
  );
}

function dispatchActivityClear(tabId: string | undefined) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("agent-chat:activity-clear", {
      detail: { tabId },
    }),
  );
}

// Fires once per chunk (see ProcessEventState.streamProgressDispatched) the
// moment a chunk produces real model output (visible text or a reasoning
// delta). Unlike `agent-chat:activity-clear` — which also fires for
// old-chunk `tool_done` replays and server-retry `clear` events, and so
// cannot be used to detect genuine forward progress — this event exists
// solely so listeners can distinguish "the run is actually producing new
// output" from those replay/retry cases.
function dispatchStreamProgress(tabId: string | undefined) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("agent-chat:stream-progress", {
      detail: { tabId },
    }),
  );
}

function dispatchMissingApiKey(tabId: string | undefined) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("agent-chat:missing-api-key", {
      detail: { tabId },
    }),
  );
}

function pendingToolNames(content: ContentPart[]): {
  activity: string[];
  running: string[];
} {
  const activity = new Set<string>();
  const running = new Set<string>();
  for (const part of content) {
    if (part.type === "tool-call" && part.result === undefined) {
      if (part.activity === true) {
        activity.add(part.toolName);
      } else {
        running.add(part.toolName);
      }
    }
  }
  return { activity: [...activity], running: [...running] };
}

function contentSnapshot(content: ContentPart[]): ContentPart[] {
  return content.map((part) => {
    if (part.type === "text" || part.type === "reasoning") return { ...part };
    return {
      ...part,
      args: { ...part.args },
      ...(part.mcpApp ? { mcpApp: { ...part.mcpApp } } : {}),
      ...(part.chatUI ? { chatUI: { ...part.chatUI } } : {}),
      ...(part.artifacts
        ? { artifacts: part.artifacts.map((artifact) => ({ ...artifact })) }
        : {}),
      ...(part.approval ? { approval: { ...part.approval } } : {}),
      ...(part.structuredMeta
        ? { structuredMeta: { ...part.structuredMeta } }
        : {}),
    };
  });
}

function mergeArtifactReceipts(
  current: ArtifactReceipt[] | undefined,
  incoming: ArtifactReceipt[],
): ArtifactReceipt[] {
  const receipts = new Map<string, ArtifactReceipt>();
  for (const artifact of current ?? []) {
    receipts.set(`${artifact.kind}:${artifact.id}`, artifact);
  }
  for (const artifact of incoming) {
    receipts.set(`${artifact.kind}:${artifact.id}`, artifact);
  }
  return [...receipts.values()];
}

function repeatSignatureValue(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value ?? "");
  }
}

function completedToolRepeatSignature(
  part: Extract<ContentPart, { type: "tool-call" }>,
): string | null {
  if (
    part.result === undefined ||
    part.activity === true ||
    part.approval ||
    part.mcpApp ||
    part.chatUI ||
    part.structuredMeta
  ) {
    return null;
  }
  return [
    part.toolName,
    part.argsText,
    repeatSignatureValue(part.args),
    part.result,
    part.isError === true ? "error" : "",
    part.completedSideEffect === true ? "side-effect" : "",
  ].join("\u0000");
}

/**
 * Result prefixes the server emits when a tool_start/tool_done pair is a
 * REPLAY of a call that already executed in an earlier interrupted chunk of
 * this turn (tool-call journal hard-block and zombie-ledger recovery in
 * production-agent.ts). These are not new calls — rendering them as separate
 * cards produces the "same tool twice, one spinning / one done" duplicate.
 */
const JOURNAL_RECOVERY_RESULT_PREFIXES = [
  "(Already completed in an earlier interrupted attempt",
  "(Recovered from prior interrupted chunk",
] as const;

function isJournalRecoveryResult(result: unknown): boolean {
  return (
    typeof result === "string" &&
    JOURNAL_RECOVERY_RESULT_PREFIXES.some((prefix) => result.startsWith(prefix))
  );
}

/**
 * Merge a journal/ledger-recovered tool_done into the earlier card for the
 * same logical call instead of leaving a duplicate pair. Two shapes occur:
 *
 * 1. The original card already completed (reconnect/continuation replay): the
 *    recovery card at `completedIndex` is redundant — drop it, keeping the
 *    original result.
 * 2. The recovery result attached to the ORIGINAL still-pending card (the
 *    id-less replay tool_done name-matches the earliest pending card): the
 *    replay's own tool_start pushed a second pending card AFTER it that no
 *    tool_done will ever resolve — remove that stuck-spinner artifact.
 *
 * Gated strictly on the recovery result markers so genuinely repeated
 * identical calls are never collapsed. Returns true when it spliced the card
 * at `completedIndex` (callers must not reuse the index afterwards).
 */
function coalesceJournalRecoveredTool(
  content: ContentPart[],
  completedIndex: number,
): boolean {
  const current = content[completedIndex];
  if (!current || current.type !== "tool-call") return false;
  if (!isJournalRecoveryResult(current.result)) return false;
  const matchesCurrentCall = (
    part: ContentPart,
  ): part is Extract<ContentPart, { type: "tool-call" }> =>
    part.type === "tool-call" &&
    part.activity !== true &&
    part.toolName === current.toolName &&
    part.argsText === current.argsText;

  for (let i = completedIndex - 1; i >= 0; i--) {
    const prior = content[i];
    if (!matchesCurrentCall(prior)) continue;
    if (prior.result === undefined) {
      // The original was interrupted mid-flight (spinner) — resolve it with
      // the recovered result instead of showing a second card.
      prior.result = current.result;
      if (current.isError !== undefined) prior.isError = current.isError;
      if (current.completedSideEffect !== undefined) {
        prior.completedSideEffect = current.completedSideEffect;
      }
      if (current.mcpApp) prior.mcpApp = current.mcpApp;
      if (current.chatUI) prior.chatUI = current.chatUI;
      if (current.approval) prior.approval = { ...current.approval };
    }
    if (current.artifacts !== undefined) {
      prior.artifacts = mergeArtifactReceipts(
        prior.artifacts,
        current.artifacts,
      );
    }
    content.splice(completedIndex, 1);
    return true;
  }

  // No earlier card — the recovery result landed on the original pending card
  // itself. Remove any later still-pending replay-start artifact for the same
  // call so it doesn't spin forever.
  for (let i = content.length - 1; i > completedIndex; i--) {
    const later = content[i];
    if (
      later.type === "tool-call" &&
      matchesCurrentCall(later) &&
      later.result === undefined
    ) {
      content.splice(i, 1);
    }
  }
  return false;
}

function coalesceCompletedToolRepeat(
  content: ContentPart[],
  completedIndex: number,
): void {
  const current = content[completedIndex];
  const previous = content[completedIndex - 1];
  if (
    !current ||
    !previous ||
    current.type !== "tool-call" ||
    previous.type !== "tool-call"
  ) {
    return;
  }

  const currentSignature = completedToolRepeatSignature(current);
  if (
    !currentSignature ||
    currentSignature !== completedToolRepeatSignature(previous)
  ) {
    return;
  }

  previous.repeatCount =
    (previous.repeatCount ?? 1) + (current.repeatCount ?? 1);
  if (current.artifacts !== undefined) {
    previous.artifacts = mergeArtifactReceipts(
      previous.artifacts,
      current.artifacts,
    );
  }
  content.splice(completedIndex, 1);
}

function formatToolNames(tools: string[]): string {
  const names = tools.map(humanizeToolName);
  if (names.length === 0) return "the promised action";
  if (names.length === 1) return `the ${names[0]} action`;
  return `these actions: ${names.join(", ")}`;
}

function interruptedToolMessage(pending: {
  activity: string[];
  running: string[];
}): string {
  if (pending.running.length > 0) {
    return `The agent stopped before ${formatToolNames(pending.running)} returned a result. The requested changes may not have been made.`;
  }
  const actionLabel = formatToolNames(pending.activity);
  return `The agent stopped before starting ${actionLabel}. No tool result was returned, so the requested changes were not made.`;
}

function lastAssistantTextIndex(content: ContentPart[]): number {
  for (let i = content.length - 1; i >= 0; i--) {
    const part = content[i];
    if (part.type === "text" && part.text.trim().length > 0) return i;
  }
  return -1;
}

function completedToolNamesAfterLastAssistantText(
  content: ContentPart[],
): string[] {
  const lastTextIndex = lastAssistantTextIndex(content);
  const names = new Set<string>();
  for (let i = lastTextIndex + 1; i < content.length; i++) {
    const part = content[i];
    if (
      part.type === "tool-call" &&
      part.activity !== true &&
      part.result !== undefined &&
      part.isError !== true &&
      part.outcome !== "unknown"
    ) {
      names.add(part.toolName);
    }
  }
  return [...names];
}

function completedToolOnlyMessage(toolNames: string[]): string | null {
  if (toolNames.length === 0) return null;
  const label = formatToolNames(toolNames);
  return `The agent completed ${label}, but stopped before sending a final message. Review the completed tool card above or ask the agent to continue.`;
}

const MAX_REPORTED_TOOL_ERROR_LENGTH = 300;

/**
 * The failing tool results the turn ended on, newest first.
 *
 * A turn that stops on a failed tool used to render the same "review the tool
 * card above" note as one that stops on a successful tool, so the reason it
 * stopped — an expired handoff URL, a missing Stripe credential — was one the
 * user had to go hunting for. The error text the tool already returned is the
 * answer, so say it.
 */
function failedToolResultsAfterLastAssistantText(
  content: ContentPart[],
): { toolName: string; error: string }[] {
  const lastTextIndex = lastAssistantTextIndex(content);
  const failures: { toolName: string; error: string }[] = [];
  for (let index = content.length - 1; index > lastTextIndex; index--) {
    const part = content[index];
    if (
      part?.type !== "tool-call" ||
      part.activity === true ||
      part.isError !== true ||
      part.result === undefined
    ) {
      continue;
    }
    failures.push({
      toolName: part.toolName,
      error: typeof part.result === "string" ? part.result.trim() : "",
    });
  }
  return failures;
}

function failedToolMessage(
  failures: { toolName: string; error: string }[],
): string | null {
  const latest = failures[0];
  if (!latest) return null;
  const label = formatToolNames(failures.map((failure) => failure.toolName));
  const detail = latest.error
    ? ` ${truncateToolError(latest.error)}`
    : " No error detail was returned.";
  return `The agent stopped after ${label} failed, without sending a final message.${detail} Ask the agent to continue, or fix the underlying failure and retry.`;
}

function truncateToolError(error: string): string {
  const singleLine = error.replace(/\s+/g, " ").trim();
  return singleLine.length > MAX_REPORTED_TOOL_ERROR_LENGTH
    ? `${singleLine.slice(0, MAX_REPORTED_TOOL_ERROR_LENGTH)}…`
    : singleLine;
}

function isConnectRequiredToolResult(result: string | undefined): boolean {
  if (!result) return false;
  try {
    return normalizeConnectRequiredResult(JSON.parse(result)) !== null;
    // coercion-ok: Non-JSON tool output cannot describe a structured connection card.
  } catch {
    return false;
  }
}

function hasCompletedUserFacingToolOutput(content: ContentPart[]): boolean {
  const lastTextIndex = lastAssistantTextIndex(content);
  let lastCompletedToolIsUserFacing = false;
  let hasCompletedTool = false;
  for (let index = lastTextIndex + 1; index < content.length; index++) {
    const part = content[index];
    if (
      part?.type !== "tool-call" ||
      part.activity === true ||
      part.result === undefined ||
      part.isError === true ||
      part.outcome === "unknown"
    ) {
      continue;
    }
    hasCompletedTool = true;
    lastCompletedToolIsUserFacing =
      part.chatUI !== undefined ||
      part.mcpApp !== undefined ||
      isConnectRequiredToolResult(part.result);
  }
  return hasCompletedTool && lastCompletedToolIsUserFacing;
}

export function hasFailedOrUnknownToolResult(content: ContentPart[]): boolean {
  return content.some(
    (part) =>
      part.type === "tool-call" &&
      (part.isError === true || part.outcome === "unknown"),
  );
}

export function appendMissingFinalResponseWarning(
  content: ContentPart[],
  completedToolNames?: Iterable<string>,
  omitFromPersistedHistory = false,
): {
  message: string;
  errorCode: string;
  recoverable: true;
  failedTools?: string[];
} | null {
  if (content.some((part) => isToolCallActive(part))) return null;
  const lastTextIndex = lastAssistantTextIndex(content);
  const successfulToolNames = [
    ...new Set(
      completedToolNames ?? completedToolNamesAfterLastAssistantText(content),
    ),
  ];
  let lastToolIndex = -1;
  let lastToolResultFailed = false;
  const materializedToolNames = new Set<string>();
  for (let index = lastTextIndex + 1; index < content.length; index++) {
    const part = content[index];
    if (
      part.type === "tool-call" &&
      part.activity !== true &&
      part.result !== undefined
    ) {
      lastToolIndex = index;
      lastToolResultFailed = part.isError === true;
      materializedToolNames.add(part.toolName);
    }
  }
  // A rendered custom UI or connection card is a final response only when
  // nothing failed after it.
  if (!lastToolResultFailed && hasCompletedUserFacingToolOutput(content)) {
    return null;
  }
  if (successfulToolNames.length === 0 && lastTextIndex > lastToolIndex) {
    return null;
  }
  // A failure outranks the completed-tool note: it is both the reason the turn
  // stopped and the only part of it the user cannot reconstruct on their own.
  const failures = failedToolResultsAfterLastAssistantText(content);
  const completedToolMessage = completedToolOnlyMessage(successfulToolNames);
  const message =
    failedToolMessage(failures) ??
    completedToolMessage ??
    (materializedToolNames.size > 0
      ? `The agent stopped after ${formatToolNames([...materializedToolNames])} without sending a final message. Review the tool card above or ask the agent to continue.`
      : "The agent stopped without sending a final message. Ask the agent to continue or retry.");
  if (!content.some((part) => part.type === "text" && part.text === message)) {
    content.push({
      type: "text",
      text: message,
      ...(omitFromPersistedHistory ? { omitFromPersistedHistory: true } : {}),
    });
  }
  return {
    message,
    errorCode:
      successfulToolNames.length > 0 || materializedToolNames.size > 0
        ? "final_response_missing_after_tool"
        : "final_response_missing",
    recoverable: true,
    ...(failures.length > 0
      ? { failedTools: failures.map((failure) => failure.toolName) }
      : {}),
  };
}

interface ProcessEventState {
  completedToolsAfterLastAssistantText: Set<string>;
  omitFromPersistedHistory?: boolean;
  assistantTurnBoundaryPending?: boolean;
  /** Set once `agent-chat:stream-progress` has been dispatched for the
   *  current chunk, so a burst of per-token text/reasoning deltas only fires
   *  it once. Cleared by `resetProcessEventState` on a server `clear` retry
   *  so the next batch of real output re-arms it. */
  streamProgressDispatched: boolean;
  optimisticOpenAppTargets?: Map<string, string>;
}

function markAssistantText(state: ProcessEventState | undefined) {
  state?.completedToolsAfterLastAssistantText.clear();
}

function markCompletedToolAfterAssistantText(
  state: ProcessEventState | undefined,
  toolName: string,
) {
  state?.completedToolsAfterLastAssistantText.add(toolName);
}

function resetProcessEventState(state: ProcessEventState | undefined) {
  state?.completedToolsAfterLastAssistantText.clear();
  state?.optimisticOpenAppTargets?.clear();
  if (state) state.streamProgressDispatched = false;
}

// Returns true the first time it's called for a given state (or every time
// when state is unavailable, since there is nothing to dedupe against) and
// false on subsequent calls until `resetProcessEventState` re-arms it.
function shouldDispatchStreamProgress(
  state: ProcessEventState | undefined,
): boolean {
  if (state?.streamProgressDispatched) return false;
  if (state) state.streamProgressDispatched = true;
  return true;
}

function readOpenAppString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function openAppHandoffSignature(detail: {
  app?: string | undefined;
  path?: string | undefined;
  url?: string | undefined;
  view?: string | undefined;
  focus?: boolean | undefined;
}): string {
  return JSON.stringify([
    detail.app ?? "",
    detail.path ?? "",
    detail.url ?? "",
    detail.view ?? "",
    detail.focus === true,
  ]);
}

function emitOptimisticOpenAppHandoff(
  rawInput: unknown,
  toolCallId: string | undefined,
  state: ProcessEventState | undefined,
  context?: { runId?: string; turnId?: string },
): void {
  if (!rawInput || typeof rawInput !== "object" || Array.isArray(rawInput)) {
    return;
  }
  const input = rawInput as Record<string, unknown>;
  const app = readOpenAppString(input.app ?? input.appId ?? input.application);
  const url = readOpenAppString(input.url ?? input.href);
  if (!app && !url) return;
  const path = readOpenAppString(input.path ?? input.targetPath);
  const view = readOpenAppString(input.view);
  const focus = input.focus === true ? true : undefined;
  const signature = openAppHandoffSignature({ app, path, url, view, focus });
  const key = toolCallId ?? "__open_app__";
  if (state) {
    state.optimisticOpenAppTargets ??= new Map();
    if (state.optimisticOpenAppTargets.get(key) === signature) return;
    state.optimisticOpenAppTargets.set(key, signature);
  }
  emitChatFirstOpenAppStart({
    ...(app ? { app } : {}),
    ...(path ? { path } : {}),
    ...(url ? { url } : {}),
    ...(view ? { view } : {}),
    ...(focus ? { focus } : {}),
    optimistic: true,
    ...(context?.turnId ? { turnId: context.turnId } : {}),
  });
}

function tryEmitStreamingOpenAppHandoff(
  argsText: string,
  toolCallId: string | undefined,
  state: ProcessEventState | undefined,
  context?: { runId?: string; turnId?: string },
): void {
  const trimmed = argsText.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) return;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    emitOptimisticOpenAppHandoff(parsed, toolCallId, state, context);
  } catch {
    // coercion-ok: partial streaming tool JSON may not be complete yet.
  }
}

function emitFirstPartyOpenAppHandoff(
  ev: SSEEvent,
  state: ProcessEventState | undefined,
  context?: { runId?: string; turnId?: string },
): void {
  if (ev.type !== "tool_done" || (ev.tool ?? "unknown") !== "open_app") {
    return;
  }
  if (ev.isError === true) return;
  if (!ev.result?.trim()) {
    console.warn(
      "[chat-first] open_app completed without a readable result; no app pane opened",
    );
    return;
  }

  let result: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(ev.result);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      console.warn(
        "[chat-first] open_app completed without a readable result; no app pane opened",
      );
      return;
    }
    result = parsed as Record<string, unknown>;
  } catch {
    // coercion-ok: unreadable tool output must not be treated as a successful handoff.
    console.warn(
      "[chat-first] open_app completed without a readable result; no app pane opened",
    );
    return;
  }

  const app = readOpenAppString(
    result.app ?? result.appId ?? result.application,
  );
  const path = readOpenAppString(result.path ?? result.targetPath);
  const url = readOpenAppString(result.url ?? result.href);
  const view = readOpenAppString(result.view);
  const detail = {
    ...(app ? { app } : {}),
    ...(path ? { path } : {}),
    ...(url ? { url } : {}),
    ...(view ? { view } : {}),
    ...(result.focus === true ? { focus: true } : {}),
    ...(context?.turnId ? { turnId: context.turnId } : {}),
  };
  const key = ev.id ?? "__open_app__";
  state?.optimisticOpenAppTargets?.delete(key);
  const delivery = emitChatFirstOpenApp(detail);
  if (!delivery.delivered) {
    console.warn(
      `[chat-first] open_app was completed but not delivered (${delivery.reason ?? "unknown"})`,
    );
  }
}

/**
 * Process a single SSE event and update the content accumulator.
 * Returns: "continue" to keep going, "done" to stop, or a yield-ready result.
 */
export function processEvent(
  ev: SSEEvent,
  content: ContentPart[],
  toolCallCounter: { value: number },
  tabId: string | undefined,
  state?: ProcessEventState,
  context?: { runId?: string; turnId?: string },
): {
  action:
    | "continue"
    | "done"
    | "yield"
    | "error"
    | "missing_api_key"
    | "auto_continue";
  result?: AgentChatStreamResult;
  autoContinue?: {
    reason: AgentAutoContinueReason;
    maxIterations?: number;
    errorInfo?: AgentAutoContinueErrorInfo;
  };
} {
  if (ev.type === "user_message") {
    if (state) {
      state.omitFromPersistedHistory = false;
      state.assistantTurnBoundaryPending = true;
      state.optimisticOpenAppTargets?.clear();
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("agent-native:turn-start", {
          detail: {
            tabId,
            ...(context?.runId ? { runId: context.runId } : {}),
            ...(context?.turnId ? { turnId: context.turnId } : {}),
          },
        }),
      );
    }
  } else if (ev.omitFromPersistedHistory === true && state) {
    state.omitFromPersistedHistory = true;
  }
  const omitFromPersistedHistory = shouldOmitChatEventFromHistory(
    ev,
    state?.omitFromPersistedHistory === true,
  );

  if (ev.type === "clear") {
    // Server is retrying — discard rejected draft text and unfinished tool
    // output while keeping completed tool results visible.
    clearAssistantDraftContent(content, ev.allText === true);
    resetProcessEventState(state);
    dispatchActivityClear(tabId);
    return {
      action: "yield",
      result: { content: contentSnapshot(content) },
    };
  }

  if (ev.type === "text") {
    // Visible output means the run is plainly not hanging — drop any running
    // activity label so a transient "Contacting model" / "Still generating
    // image" doesn't linger beside streamed text. Idempotent (clears once, then
    // no-ops) so per-token text deltas stay cheap.
    if (ev.text) {
      dispatchActivityClear(tabId);
      // Real output resumed — let listeners (e.g. the auto-resume "Resuming…"
      // indicator) clear state that must NOT be cleared by activity-clear
      // alone, since activity-clear also fires for old-chunk/retry replays.
      if (shouldDispatchStreamProgress(state)) dispatchStreamProgress(tabId);
    }
    if (ev.text?.trim()) markAssistantText(state);
    const lastPart = content.at(-1);
    if (
      lastPart &&
      lastPart.type === "text" &&
      (lastPart.omitFromPersistedHistory === true) ===
        omitFromPersistedHistory &&
      state?.assistantTurnBoundaryPending !== true
    ) {
      lastPart.text += ev.text ?? "";
    } else {
      content.push({
        type: "text",
        text: ev.text ?? "",
        ...(omitFromPersistedHistory ? { omitFromPersistedHistory: true } : {}),
      });
    }
    if (state) state.assistantTurnBoundaryPending = false;
    return {
      action: "yield",
      result: { content: contentSnapshot(content) },
    };
  }

  if (ev.type === "thinking" || ev.type === "reasoning") {
    // Model chain-of-thought. Coalesce consecutive deltas into one reasoning
    // part so the UI can render a single collapsible "Thinking" cell.
    const delta = ev.text ?? "";
    if (!delta) return { action: "continue" };
    if (shouldDispatchStreamProgress(state)) dispatchStreamProgress(tabId);
    const lastPart = content.at(-1);
    if (
      lastPart &&
      lastPart.type === "reasoning" &&
      state?.assistantTurnBoundaryPending !== true
    ) {
      lastPart.text += delta;
      if (omitFromPersistedHistory) {
        lastPart.omitFromPersistedHistory = true;
      }
    } else {
      content.push({
        type: "reasoning",
        text: delta,
        ...(omitFromPersistedHistory ? { omitFromPersistedHistory: true } : {}),
      });
    }
    if (state) state.assistantTurnBoundaryPending = false;
    return {
      action: "yield",
      result: { content: contentSnapshot(content) },
    };
  }

  if (ev.type === "stream_keepalive") {
    return { action: "continue" };
  }

  if (ev.type === "activity") {
    const tool = ev.tool?.trim() || undefined;
    const label = visibleActivityLabel(ev, tool);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("agent-chat:activity", {
          detail: {
            label,
            ...(tool ? { tool } : {}),
            tabId,
          },
        }),
      );
    }
    if (!tool) return { action: "continue" };

    const pendingToolCallIndex = findPendingActivityToolCallIndex(
      content,
      tool,
      ev.id,
    );
    if (pendingToolCallIndex >= 0 && ev.id) {
      const pending = content[pendingToolCallIndex];
      if (pending?.type === "tool-call" && pending.toolCallId !== ev.id) {
        content[pendingToolCallIndex] = { ...pending, toolCallId: ev.id };
      }
    }
    if (pendingToolCallIndex === -1) {
      // Only surface a placeholder spinner when this tool has no card yet. A
      // trailing activity heartbeat that arrives after the matching tool_done
      // (e.g. reordered reconnect replay) must NOT resurrect a spinner for an
      // already-completed call — that is the "pop back to an older state"
      // flicker. The real card reappears on the next tool_start regardless.
      const hasCompletedSameTool = content.some(
        (part) =>
          part.type === "tool-call" &&
          part.toolName === tool &&
          part.result !== undefined &&
          (!ev.id || part.toolCallId === ev.id),
      );
      if (!hasCompletedSameTool) {
        content.push({
          type: "tool-call",
          toolCallId: ev.id ?? `tc_${++toolCallCounter.value}`,
          toolName: tool,
          argsText: "",
          args: {},
          activity: true,
          ...(omitFromPersistedHistory
            ? { omitFromPersistedHistory: true }
            : {}),
        });
      }
    }
    return {
      action: "yield",
      result: { content: contentSnapshot(content) },
    };
  }

  if (ev.type === "tool_input_start" || ev.type === "tool_input_delta") {
    const tool = ev.tool?.trim() || "unknown";
    const pendingToolCallIndex = findPendingActivityToolCallIndex(
      content,
      tool,
      ev.id,
    );
    let toolCallIndex = pendingToolCallIndex;

    if (toolCallIndex < 0) {
      const hasCompletedSameTool = content.some(
        (part) =>
          part.type === "tool-call" &&
          part.toolName === tool &&
          part.result !== undefined &&
          (!ev.id || part.toolCallId === ev.id),
      );
      if (!hasCompletedSameTool) {
        content.push({
          type: "tool-call",
          toolCallId: ev.id ?? `tc_${++toolCallCounter.value}`,
          toolName: tool,
          argsText: "",
          args: {},
          activity: true,
          ...(omitFromPersistedHistory
            ? { omitFromPersistedHistory: true }
            : {}),
        });
        toolCallIndex = content.length - 1;
      }
    }

    const pending = toolCallIndex >= 0 ? content[toolCallIndex] : undefined;
    if (pending?.type === "tool-call") {
      if (ev.id && pending.toolCallId !== ev.id) {
        pending.toolCallId = ev.id;
      }
      if (ev.type === "tool_input_delta" && ev.text) {
        pending.argsText += ev.text;
        if (tool === "open_app") {
          tryEmitStreamingOpenAppHandoff(
            pending.argsText,
            ev.id ?? pending.toolCallId,
            state,
            context,
          );
        }
      }
      if (omitFromPersistedHistory) {
        pending.omitFromPersistedHistory = true;
      }
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("agent-native:tool-input", {
          detail: {
            phase: ev.type === "tool_input_start" ? "start" : "delta",
            tool,
            ...(ev.id ? { id: ev.id } : {}),
            argsText:
              pending?.type === "tool-call" ? pending.argsText : undefined,
            ...(ev.type === "tool_input_delta" ? { text: ev.text ?? "" } : {}),
            tabId,
          },
        }),
      );
    }

    return {
      action: "yield",
      result: { content: contentSnapshot(content) },
    };
  }

  if (ev.type === "tool_start") {
    const args = (ev.input ?? {}) as Record<string, string>;
    const tool = ev.tool ?? "unknown";
    const completedIndex = findCompletedToolCallIndex(content, ev.id);
    if (completedIndex >= 0) {
      const completedPart = content[completedIndex];
      if (completedPart?.type === "tool-call") {
        if (omitFromPersistedHistory) {
          completedPart.omitFromPersistedHistory = true;
        }
        if (completedPart.approvalPause === true) {
          completedPart.approvalResumeCandidate = true;
        }
        delete completedPart.approvalPauseCandidate;
      }
      return { action: "continue" };
    }
    if (tool === "open_app") {
      emitOptimisticOpenAppHandoff(args, ev.id, state, context);
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("agent-native:tool-start", {
          detail: { tool, input: args },
        }),
      );
      window.dispatchEvent(
        new CustomEvent("agent-chat:activity", {
          detail: {
            label: runningToolLabel(tool),
            tool,
            tabId,
          },
        }),
      );
    }
    // Pass the server-assigned id so we upgrade the pending activity card
    // using id-match when available (parallel same-name calls stay separate).
    const pendingToolCallIndex = ev.id
      ? findPendingActivityToolCallIndex(content, tool, ev.id)
      : findOldestPendingActivityToolCallIndex(content, tool);
    const pendingToolCall =
      pendingToolCallIndex >= 0 ? content[pendingToolCallIndex] : undefined;
    const pendingIsActivityPlaceholder =
      pendingToolCall?.type === "tool-call" &&
      pendingToolCall.activity === true &&
      pendingToolCall.result === undefined;
    // A re-emitted start for the SAME id — a retry/auto-continue clear that
    // keeps the in-flight card mounted, or a reconnect replay — must update the
    // existing card in place instead of pushing a duplicate. Matching on id
    // keeps genuinely parallel same-name calls, which carry distinct ids,
    // separate.
    const pendingIsSameIdReplay =
      pendingToolCall?.type === "tool-call" &&
      ev.id !== undefined &&
      pendingToolCall.toolCallId === ev.id;
    if (
      pendingToolCall &&
      pendingToolCall.type === "tool-call" &&
      (pendingIsActivityPlaceholder || pendingIsSameIdReplay)
    ) {
      // Upgrade the pending card in place. Prefer the server-assigned id so the
      // subsequent tool_done can match it precisely (parallel same-name calls
      // each carry their own id). Fall back to the locally-generated id.
      const startedToolCall: ContentPart = {
        type: "tool-call",
        toolCallId: ev.id ?? pendingToolCall.toolCallId,
        toolName: tool,
        argsText: JSON.stringify(args),
        args,
        ...(omitFromPersistedHistory ? { omitFromPersistedHistory: true } : {}),
      };
      content[pendingToolCallIndex] = startedToolCall;
      if (pendingIsActivityPlaceholder) {
        // Move narration ahead of the pending batch together. Moving one card
        // per start would reorder parallel calls by arrival instead of id.
        let first = pendingToolCallIndex;
        while (first > 0) {
          const previous = content.at(first - 1);
          if (
            previous?.type !== "tool-call" ||
            !previous.activity ||
            previous.result !== undefined
          )
            break;
          first--;
        }
        let end = pendingToolCallIndex + 1;
        while (end < content.length) {
          const next = content.at(end);
          if (
            next?.type !== "text" &&
            !(
              next?.type === "tool-call" &&
              next.activity &&
              next.result === undefined
            )
          )
            break;
          end++;
        }
        const batch = content.slice(first, end);
        if (batch.some((part) => part.type === "text")) {
          content.splice(
            first,
            batch.length,
            ...batch.filter((part) => part.type === "text"),
            ...batch.filter((part) => part.type !== "text"),
          );
        }
      }
    } else {
      content.push({
        type: "tool-call",
        toolCallId: ev.id ?? `tc_${++toolCallCounter.value}`,
        toolName: tool,
        argsText: JSON.stringify(args),
        args,
        ...(omitFromPersistedHistory ? { omitFromPersistedHistory: true } : {}),
      });
    }
    return {
      action: "yield",
      result: { content: contentSnapshot(content) },
    };
  }

  if (ev.type === "approval_required") {
    // Opt-in `needsApproval` gate: the server emitted `tool_start` immediately
    // before this, so the matching tool-call part already exists. Mark it as
    // awaiting approval so the UI can render the Approve/Deny affordance. The
    // action did NOT execute; a paused `tool_done` follows.
    const approvalTool = ev.tool ?? "unknown";
    const approvalKey = ev.approvalKey;
    if (approvalKey) {
      // `toolCallId` is the model-side id in the `approval_required` contract;
      // `id` is only carried by older frames. Same precedence as the runtime
      // path so both processors resolve an event to the same call.
      const idx = findApprovalToolCallIndex(
        content,
        approvalTool,
        ev.toolCallId ?? ev.id,
        ev.input,
      );
      if (idx >= 0) {
        const part = content[idx];
        if (part.type === "tool-call") {
          part.approval = {
            approvalKey,
            ...(ev.label ? { label: ev.label } : {}),
            ...(ev.askId ? { askId: ev.askId } : {}),
            ...(ev.allowPersistentApproval === false
              ? { allowPersistentApproval: false }
              : {}),
          };
          part.approvalPauseCandidate = true;
          delete part.approvalResumeCandidate;
        }
      }
    }
    return {
      action: "yield",
      result: { content: contentSnapshot(content) },
    };
  }

  if (ev.type === "tool_done") {
    // Normalize identically to tool_start (which stores `ev.tool ?? "unknown"`)
    // so a tool_done frame with an undefined tool name still matches its
    // pending tool-call entry instead of leaving it forever unresolved.
    const doneTool = ev.tool ?? "unknown";
    const completedIndex = findCompletedToolCallIndex(content, ev.id);
    let approvedResumeIndex = -1;
    if (completedIndex >= 0) {
      const completedPart = content[completedIndex];
      if (completedPart?.type !== "tool-call") {
        return { action: "continue" };
      }
      if (omitFromPersistedHistory) {
        completedPart.omitFromPersistedHistory = true;
      }
      const legacyApprovalPause =
        ev.approvalPause === undefined &&
        completedPart.approvalPauseCandidate === true;
      const renewedApprovalPause =
        ev.approvalPause === true &&
        completedPart.approvalPause === true &&
        completedPart.approvalPauseCandidate === true;
      if (
        (ev.approvalPause === true && completedPart.approvalPause !== true) ||
        legacyApprovalPause ||
        renewedApprovalPause ||
        (completedPart.approvalPause === true &&
          completedPart.approvalResumeCandidate === true &&
          ev.approvalPause !== true)
      ) {
        approvedResumeIndex = completedIndex;
      } else {
        return { action: "continue" };
      }
    }
    emitFirstPartyOpenAppHandoff(ev, state, context);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("agent-native:tool-done", {
          detail: {
            tool: doneTool,
            result: ev.result,
            isError: ev.isError === true,
            completedSideEffect: ev.completedSideEffect === true,
            navigationKeys: ev.navigationKeys,
            tabId,
            browserTabId: getBrowserTabId(),
            runId: context?.runId,
            ...(ev.id ? { toolCallId: ev.id } : {}),
            eventId: ev.eventId ?? ev.id,
          },
        }),
      );
    }
    // Clear any sticky running-activity label (e.g. "Still generating image"):
    // the tool that was emitting activity heartbeats has finished, so the label
    // must not linger while the model streams its follow-up text or reasoning.
    dispatchActivityClear(tabId);
    // Use id-based lookup when available so parallel same-name tool calls
    // get their results correctly assigned; fall back to name-matching.
    const doneIdx =
      approvedResumeIndex >= 0
        ? approvedResumeIndex
        : findPendingToolCallIndex(content, doneTool, ev.id);
    if (doneIdx >= 0) {
      const part = content.at(doneIdx);
      if (part?.type === "tool-call") {
        if (omitFromPersistedHistory) {
          part.omitFromPersistedHistory = true;
        }
        part.result = ev.result ?? "";
        const legacyApprovalPause =
          ev.approvalPause === undefined &&
          part.approvalPauseCandidate === true;
        if (ev.approvalPause === true || legacyApprovalPause) {
          part.approvalPause = true;
        } else {
          delete part.approvalPause;
          delete part.approval;
        }
        delete part.approvalPauseCandidate;
        delete part.approvalResumeCandidate;
        if (ev.isError !== undefined) part.isError = ev.isError;
        if (ev.notExecuted) {
          part.structuredMeta = { ...part.structuredMeta, notExecuted: true };
        }
        if (ev.errorCode === UNKNOWN_TOOL_ERROR_CODE) {
          part.errorCode = ev.errorCode;
        }
        if (ev.completedSideEffect !== undefined) {
          part.completedSideEffect = ev.completedSideEffect;
        }
        if (ev.artifacts !== undefined) {
          part.artifacts = mergeArtifactReceipts(part.artifacts, ev.artifacts);
        }
        if (ev.mcpApp) part.mcpApp = ev.mcpApp;
        if (ev.chatUI) part.chatUI = ev.chatUI;
        if (ev.chatUIResult !== undefined) {
          part.chatUIResult = ev.chatUIResult;
        }
        if (
          part.activity !== true &&
          part.isError !== true &&
          !ev.notExecuted
        ) {
          markCompletedToolAfterAssistantText(state, part.toolName);
        }
        // Journal/ledger replay merge first (may splice the card at doneIdx —
        // when it does, the adjacent-repeat coalesce below must not run on the
        // stale index).
        if (!coalesceJournalRecoveredTool(content, doneIdx)) {
          coalesceCompletedToolRepeat(content, doneIdx);
        }
      }
    }
    return {
      action: "yield",
      result: { content: contentSnapshot(content) },
    };
  }

  if (ev.type === "agent_call") {
    const agentName = ev.agent ?? "agent";
    if (ev.status === "start") {
      const toolCallId = ev.agentCallId ?? `tc_${++toolCallCounter.value}`;
      content.push({
        type: "tool-call",
        toolCallId,
        toolName: `agent:${agentName}`,
        argsText: "",
        args: {},
        activity: true,
      });
    } else if (
      ev.status === "done" ||
      ev.status === "pending" ||
      ev.status === "error"
    ) {
      for (let i = content.length - 1; i >= 0; i--) {
        const part = content[i];
        if (
          part.type === "tool-call" &&
          part.toolName === `agent:${agentName}` &&
          (!ev.agentCallId || part.toolCallId === ev.agentCallId) &&
          part.result === undefined
        ) {
          part.result =
            ev.status === "error"
              ? "Error calling agent"
              : ev.status === "pending"
                ? "Remote agent task is still pending"
                : "Done";
          part.structuredMeta = {
            ...part.structuredMeta,
            ...(ev.status === "pending" ? { agentPending: true } : {}),
            ...(ev.durationMs != null
              ? { agentDurationMs: ev.durationMs }
              : {}),
          };
          break;
        }
      }
    }
    return {
      action: "yield",
      result: { content: contentSnapshot(content) },
    };
  }

  if (ev.type === "agent_call_text") {
    const agentName = ev.agent ?? "agent";
    // Find the in-progress agent tool-call and append streaming text to argsText
    for (let i = content.length - 1; i >= 0; i--) {
      const part = content[i];
      if (
        part.type === "tool-call" &&
        part.toolName === `agent:${agentName}` &&
        (!ev.agentCallId || part.toolCallId === ev.agentCallId) &&
        part.result === undefined
      ) {
        part.argsText += ev.text ?? "";
        break;
      }
    }
    return {
      action: "yield",
      result: { content: contentSnapshot(content) },
    };
  }

  if (ev.type === "agent_call_progress") {
    const agentName = ev.agent ?? "agent";
    if (typeof ev.state !== "string") {
      return { action: "continue" };
    }
    const elapsedSeconds =
      typeof ev.elapsedSeconds === "number" &&
      Number.isFinite(ev.elapsedSeconds) &&
      ev.elapsedSeconds >= 0
        ? ev.elapsedSeconds
        : 0;
    for (let i = content.length - 1; i >= 0; i--) {
      const part = content[i];
      if (
        part.type === "tool-call" &&
        part.toolName === `agent:${agentName}` &&
        (!ev.agentCallId || part.toolCallId === ev.agentCallId) &&
        part.result === undefined
      ) {
        part.structuredMeta = {
          ...part.structuredMeta,
          agentProgress: {
            state: ev.state,
            elapsedSeconds,
            ...(ev.detail ? { detail: ev.detail } : {}),
          } satisfies AgentCallProgress,
        };
        break;
      }
    }
    return {
      action: "yield",
      result: { content: contentSnapshot(content) },
    };
  }

  if (ev.type === "agent_call_activity" && ev.snapshot) {
    const agentName = ev.agent ?? "agent";
    for (let i = content.length - 1; i >= 0; i--) {
      const part = content[i];
      if (
        part.type === "tool-call" &&
        part.toolName === `agent:${agentName}` &&
        (!ev.agentCallId || part.toolCallId === ev.agentCallId)
      ) {
        const previous = part.structuredMeta?.agentActivity as
          | A2AAgentActivitySnapshot
          | undefined;
        if (!previous || ev.snapshot.sequence >= previous.sequence) {
          part.structuredMeta = {
            ...part.structuredMeta,
            agentActivity: ev.snapshot,
          };
        }
        break;
      }
    }
    return {
      action: "yield",
      result: { content: contentSnapshot(content) },
    };
  }

  // ─── Agent task events (sub-agent chips) ─────────────────────────
  // These events are dispatched as CustomEvents so AgentTaskCard components
  // can listen for updates to their specific taskId.
  if (
    ev.type === "agent_task" ||
    ev.type === "agent_task_update" ||
    ev.type === "agent_task_complete"
  ) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("agent-task-event", { detail: ev }));
    }
    // Don't add to content — the agent-teams tool call handles rendering
    return { action: "continue" };
  }

  if (ev.type === "missing_api_key") {
    const errMsg = LLM_MISSING_CREDENTIALS_MESSAGE;
    const errorCode = LLM_MISSING_CREDENTIALS_ERROR_CODE;
    const runError = {
      message: normalizeChatError(errMsg, errorCode).message,
      errorCode,
    };
    if (typeof window !== "undefined") {
      dispatchMissingApiKey(tabId);
      window.dispatchEvent(
        new CustomEvent("agent-chat:run-error", {
          detail: {
            ...runError,
            tabId,
            ...(context?.runId ? { runId: context.runId } : {}),
            ...(context?.turnId ? { turnId: context.turnId } : {}),
          },
        }),
      );
    }
    // This event is terminal. There may be no visible text or tool_done after
    // the last preparation activity, so do not leave its label mounted.
    dispatchActivityClear(tabId);
    settleInterruptedToolCalls(content, undefined, { includeActivity: true });
    return {
      action: "missing_api_key",
      result: {
        content: contentSnapshot(content),
        status: { type: "incomplete" as const, reason: "error" as const },
        metadata: { custom: { runError } },
      },
    };
  }

  if (ev.type === "loop_limit") {
    const maxIterations =
      typeof ev.maxIterations === "number" ? ev.maxIterations : undefined;
    return {
      action: "auto_continue",
      autoContinue: {
        reason: "loop_limit",
        ...(maxIterations ? { maxIterations } : {}),
      },
    };
  }

  if (ev.type === "auto_continue") {
    // The continuation reads a fresh stream into this same content array, so
    // the boundary has to be written before the next text delta glues on.
    const tail = content.at(-1);
    if (tail?.type === "text" && tail.text && !tail.text.endsWith("\n\n")) {
      tail.text += tail.text.endsWith("\n") ? "\n" : "\n\n";
    }
    const reason =
      ev.reason === "stream_ended" ||
      ev.reason === "loop_limit" ||
      ev.reason === "no_progress" ||
      ev.reason === "run_timeout"
        ? ev.reason
        : ev.errorCode === "stream_ended" ||
            ev.errorCode === "loop_limit" ||
            ev.errorCode === "no_progress" ||
            ev.errorCode === "run_timeout"
          ? ev.errorCode
          : ev.error === "stream_ended" ||
              ev.error === "loop_limit" ||
              ev.error === "no_progress" ||
              ev.error === "run_timeout"
            ? ev.error
            : ev.status === "stream_ended" ||
                ev.status === "loop_limit" ||
                ev.status === "no_progress" ||
                ev.status === "run_timeout"
              ? ev.status
              : "run_timeout";
    return {
      action: "auto_continue",
      autoContinue: {
        reason,
        ...(typeof ev.maxIterations === "number"
          ? { maxIterations: ev.maxIterations }
          : {}),
      },
    };
  }

  if (ev.type === "error") {
    const errMsg = ev.error ?? "Unknown error";
    if (isAutoRecoverableError(ev, errMsg)) {
      const normalized = normalizeChatError(errMsg, ev.errorCode);
      return {
        action: "auto_continue",
        autoContinue: {
          reason:
            ev.errorCode === "stale_run"
              ? "stale_run"
              : ev.errorCode === "builder_gateway_timeout" ||
                  ev.errorCode === "run_timeout" ||
                  errMsg.toLowerCase().includes("timeout")
                ? "run_timeout"
                : "stream_ended",
          errorInfo: {
            message: normalized.message,
            ...(ev.details || normalized.details
              ? { details: ev.details ?? normalized.details }
              : {}),
            ...(ev.errorCode ? { errorCode: ev.errorCode } : {}),
            recoverable: ev.recoverable ?? true,
            ...(ev.upgradeUrl ? { upgradeUrl: ev.upgradeUrl } : {}),
          },
        },
      };
    }
    const normalized = normalizeChatError(errMsg, ev.errorCode);
    const missingProviderError = isMissingProviderErrorText(
      errMsg,
      ev.errorCode,
    );
    if (isMissingCredentialText(errMsg, ev.errorCode)) {
      dispatchMissingApiKey(tabId);
    }
    const runError = {
      message: normalized.message,
      ...(normalized.details || ev.details
        ? { details: ev.details ?? normalized.details }
        : {}),
      ...(ev.errorCode ? { errorCode: ev.errorCode } : {}),
      ...(ev.recoverable ? { recoverable: ev.recoverable } : {}),
    };
    // Non-recoverable errors end the turn. Recoverable errors return above as
    // auto-continue signals and must keep their activity state alive.
    dispatchActivityClear(tabId);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("agent-chat:run-error", {
          detail: {
            ...runError,
            tabId,
            ...(context?.runId ? { runId: context.runId } : {}),
            ...(context?.turnId ? { turnId: context.turnId } : {}),
          },
        }),
      );
    }
    settleInterruptedToolCalls(content, undefined, { includeActivity: true });
    if (!missingProviderError) {
      content.push({
        type: "text",
        text: formatChatErrorText(errMsg, ev.upgradeUrl, ev.errorCode),
        ...(omitFromPersistedHistory ? { omitFromPersistedHistory: true } : {}),
      });
    }
    return {
      action: "error",
      result: {
        content: contentSnapshot(content),
        status: { type: "incomplete" as const, reason: "error" as const },
        metadata: { custom: { runError } },
      },
    };
  }

  if (ev.type === "done") {
    // `done` is authoritative even when the final model chunk contains only
    // a wrap-up marker. Clear any preparation label before inspecting pending
    // tools so both success and interrupted-terminal paths settle the UI.
    dispatchActivityClear(tabId);
    const userStoppedRun = ev.reason === "user";
    const interruptedTools = pendingToolNames(content);
    const allInterruptedTools = [
      ...interruptedTools.running,
      ...interruptedTools.activity,
    ];
    if (allInterruptedTools.length > 0) {
      settleInterruptedToolCalls(content, undefined, {
        includeActivity: true,
        userStopped: userStoppedRun,
      });
      if (userStoppedRun) {
        return {
          action: "done",
          result: {
            content: contentSnapshot(content),
            status: { type: "complete" as const, reason: "stop" as const },
            metadata: { custom: { userStopped: true } },
          },
        };
      }
      const message = interruptedToolMessage(interruptedTools);
      const runError = {
        message,
        details: `interrupted_actions: ${allInterruptedTools.join(", ")}`,
        errorCode: "action_not_started",
        recoverable: true,
      };
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("agent-chat:run-error", {
            detail: {
              ...runError,
              tabId,
              ...(context?.runId ? { runId: context.runId } : {}),
              ...(context?.turnId ? { turnId: context.turnId } : {}),
            },
          }),
        );
      }
      content.push({
        type: "text",
        text: formatChatErrorText(message, undefined, runError.errorCode),
        ...(omitFromPersistedHistory ? { omitFromPersistedHistory: true } : {}),
      });
      return {
        action: "error",
        result: {
          content: contentSnapshot(content),
          status: { type: "incomplete" as const, reason: "error" as const },
          metadata: { custom: { runError } },
        },
      };
    }
    if (userStoppedRun) {
      return {
        action: "done",
        result: {
          content: contentSnapshot(content),
          status: { type: "complete" as const, reason: "stop" as const },
          metadata: { custom: { userStopped: true } },
        },
      };
    }
    if (ev.reason === "loop_breaker") {
      const finalResponseWarning = appendMissingFinalResponseWarning(
        content,
        state ? state.completedToolsAfterLastAssistantText : undefined,
        omitFromPersistedHistory,
      );
      return {
        action: "done",
        result: {
          content: contentSnapshot(content),
          status: { type: "complete" as const, reason: "stop" as const },
          metadata: {
            custom: {
              runWarning: {
                errorCode: "tool_loop_stopped",
                ...(ev.message ? { message: ev.message } : {}),
                ...(finalResponseWarning ? { finalResponseWarning } : {}),
              },
            },
          },
        },
      };
    }
    const runWarning =
      ev.reason === "action_settled" && !hasFailedOrUnknownToolResult(content)
        ? null
        : appendMissingFinalResponseWarning(
            content,
            state ? state.completedToolsAfterLastAssistantText : undefined,
            omitFromPersistedHistory,
          );
    if (runWarning) {
      return {
        action: "done",
        result: {
          content: contentSnapshot(content),
          status: { type: "complete" as const, reason: "stop" as const },
          metadata: {
            custom: {
              runWarning,
            },
          },
        },
      };
    }
    return {
      action: "done",
      result: { content: contentSnapshot(content) },
    };
  }

  return { action: "continue" };
}

/**
 * Drop the draft the server is about to re-emit — the narration since the last
 * completed tool, not the whole turn. A `clear` arrives on a final-answer-guard
 * retry or a continuation, both of which resume AFTER the last completed tool
 * call, so anything before that boundary is settled multi-step narration the
 * retry will never re-send. Wiping it read to users as "it deleted its reply
 * and started over", and `thread-data-builder` replays this same scoping on
 * rebuild, so the loss survived a reload.
 */
export function clearAssistantDraftContent(
  content: ContentPart[],
  allText = false,
): void {
  for (let index = content.length - 1; index >= 0; index--) {
    const part = content[index];
    if (!part) continue;
    if (
      part.type === "tool-call" &&
      part.activity !== true &&
      part.result !== undefined
    ) {
      if (!allText) return;
      continue;
    }
    if (part.type === "text" || part.type === "reasoning") {
      content.splice(index, 1);
      continue;
    }
    if (part.type === "tool-call" && part.result === undefined) {
      // Only drop ephemeral placeholders. Materialized in-flight tool cards
      // (real args from tool_start) stay mounted so a retry/auto-continue clear
      // does not hide→show the same call when the next chunk re-emits it.
      const isEphemeral =
        part.activity === true ||
        part.argsText === "" ||
        Object.keys(part.args ?? {}).length === 0;
      if (isEphemeral) content.splice(index, 1);
    }
  }
}

/**
 * Read and process SSE events from a ReadableStream response body.
 * Yields Core-owned stream results for each meaningful event.
 *
 * When `runId` is provided, every yielded result carries
 * `metadata.custom.runId` so the UI can expose the trace ID via
 * "Copy Request ID" — including mid-stream, so users can grab it before
 * the run completes (or if the run hangs / ends prematurely).
 */
export async function* readSSEStream(
  body: ReadableStream<Uint8Array>,
  content: ContentPart[],
  toolCallCounter: { value: number },
  tabId: string | undefined,
  onSeq?: (seq: number, isProgress?: boolean) => void,
  runId?: string | null,
  options?: SSEStreamOptions,
): AsyncGenerator<AgentChatStreamResult> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let lastMeaningfulEventAt = Date.now();
  const noProgressTimeoutMs = sseNoProgressTimeoutMs(options);
  const preparationStallTimeoutMs = sseActionPreparationStallTimeoutMs(options);
  const activityTrail: ActivityTrailEntry[] = [];
  const preparingActionState: PreparingActionState =
    options?.preparingActionState ?? {};
  const processEventState: ProcessEventState = {
    completedToolsAfterLastAssistantText: new Set(),
    streamProgressDispatched: false,
  };
  let renderUpdatesThisTurn = 0;
  let nextEventLoopTurn: Promise<void> | null = null;
  let inFlightWork = 0;
  const currentNoProgressTimeoutMs = () =>
    inFlightWork > 0
      ? Math.max(noProgressTimeoutMs, SSE_IN_FLIGHT_WORK_TIMEOUT_MS)
      : noProgressTimeoutMs;

  const paceRenderUpdate = async (hasBufferedEvent: boolean): Promise<void> => {
    // A single event in a network chunk already has a natural read boundary.
    // Avoid inserting a task into quiet streams so watchdogs and fake-clock
    // consumers can continue to observe their own timers normally.
    if (!hasBufferedEvent) {
      renderUpdatesThisTurn = 0;
      return;
    }

    renderUpdatesThisTurn += 1;
    if (!nextEventLoopTurn) {
      nextEventLoopTurn = waitForNextEventLoopTurn().then(() => {
        renderUpdatesThisTurn = 0;
        nextEventLoopTurn = null;
      });
    }
    if (renderUpdatesThisTurn >= SSE_RENDER_UPDATES_PER_EVENT_LOOP_TURN) {
      await nextEventLoopTurn;
    }
  };

  const withStreamMetadata = (
    r: AgentChatStreamResult,
  ): AgentChatStreamResult => {
    if (!runId && activityTrail.length === 0) return r;
    const metadata = (r.metadata ?? {}) as Record<string, unknown>;
    const custom =
      metadata.custom && typeof metadata.custom === "object"
        ? (metadata.custom as Record<string, unknown>)
        : {};
    const runError =
      runId && custom.runError && typeof custom.runError === "object"
        ? {
            ...(custom.runError as Record<string, unknown>),
            runId,
          }
        : custom.runError;
    return {
      ...r,
      metadata: {
        ...metadata,
        custom: {
          ...custom,
          ...(runId ? { runId } : {}),
          ...(runError ? { runError } : {}),
          ...(activityTrail.length > 0
            ? { activityTrail: [...activityTrail] }
            : {}),
        },
      },
    };
  };

  try {
    while (true) {
      let readResult: ReadableStreamReadResult<Uint8Array>;
      try {
        readResult = await readChunkWithProgressTimeout(
          reader,
          lastMeaningfulEventAt,
          currentNoProgressTimeoutMs(),
        );
      } catch (err) {
        if (err instanceof AgentAutoContinueSignal) {
          throw new AgentAutoContinueSignal({
            reason: err.reason,
            maxIterations: err.maxIterations,
            activityTrail: [...activityTrail],
            errorInfo: err.errorInfo,
            clientWatchdog: err.clientWatchdog,
          });
        }
        throw err;
      }
      const { done, value } = readResult;
      if (done) break;

      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      let sawProgressEvent = false;
      let bufferedDataEvents = lines.reduce(
        (count, pendingLine) =>
          count +
          (pendingLine.startsWith("data: ") &&
          pendingLine.slice(6).trim().length > 0
            ? 1
            : 0),
        0,
      );

      for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
        const line = lines[lineIndex]!;
        if (!line.startsWith("data: ")) continue;
        const raw = line.slice(6).trim();
        if (!raw) continue;
        bufferedDataEvents -= 1;

        let ev: SSEEvent;
        try {
          ev = JSON.parse(raw);
        } catch {
          continue;
        }
        if (!admitSSEEvent(ev, options?.seenEventSeqs, options?.seenEventIds)) {
          continue;
        }
        const now = Date.now();
        inFlightWork = Math.max(0, inFlightWork + sseInFlightWorkDelta(ev));
        const actionPreparationProgress = updatePreparingActionState(
          preparingActionState,
          ev,
          now,
        );
        const meaningfulProgress = isMeaningfulProgressEvent(
          ev,
          actionPreparationProgress,
          options,
        );
        const durableProgress = isDurableProgressEvent(
          ev,
          actionPreparationProgress,
        );
        if (meaningfulProgress) {
          sawProgressEvent = true;
          lastMeaningfulEventAt = now;
        }

        // Track sequence number for reconnection
        if (ev.seq !== undefined && onSeq) {
          onSeq(ev.seq, durableProgress);
        }

        if (ev.type === "clear") {
          activityTrail.length = 0;
        } else if (ev.type === "activity") {
          const tool = ev.tool?.trim() || undefined;
          appendActivityTrail(activityTrail, {
            label: baseActivityLabel(ev, tool),
            ...(tool ? { tool } : {}),
          });
        } else if (ev.type === "tool_start") {
          const tool = ev.tool ?? "unknown";
          appendActivityTrail(activityTrail, {
            label: runningToolLabel(tool),
            tool,
          });
        } else if (ev.type === "tool_done") {
          const tool = ev.tool ?? "unknown";
          for (let i = activityTrail.length - 1; i >= 0; i--) {
            if (activityTrail[i]?.tool === tool) {
              activityTrail.splice(i, 1);
            }
          }
        }

        const { action, result, autoContinue } = processEvent(
          ev,
          content,
          toolCallCounter,
          tabId,
          processEventState,
          {
            runId: options?.runId ?? runId ?? undefined,
            turnId: options?.turnId,
          },
        );

        const terminalResult =
          result &&
          options?.markTerminalResults === true &&
          action === "done" &&
          result.status == null
            ? {
                ...result,
                status: {
                  type: "complete" as const,
                  reason: "stop" as const,
                },
              }
            : result;
        if (terminalResult) {
          const hasBufferedEvent = bufferedDataEvents > 0;
          await paceRenderUpdate(hasBufferedEvent);
          yield withStreamMetadata(terminalResult);
        }
        if (
          hasStalledPreparingAction(
            preparingActionState,
            Date.now(),
            preparationStallTimeoutMs,
          )
        ) {
          throw new AgentAutoContinueSignal({
            reason: "no_progress",
            activityTrail: [...activityTrail],
            clientWatchdog: true,
          });
        }
        if (action === "auto_continue") {
          throw new AgentAutoContinueSignal(
            autoContinue
              ? { ...autoContinue, activityTrail: [...activityTrail] }
              : { reason: "stream_ended", activityTrail: [...activityTrail] },
          );
        }
        if (
          action === "done" ||
          action === "error" ||
          action === "missing_api_key"
        ) {
          return;
        }
      }

      if (
        !sawProgressEvent &&
        Date.now() - lastMeaningfulEventAt >= currentNoProgressTimeoutMs()
      ) {
        throw new AgentAutoContinueSignal({
          reason: "no_progress",
          activityTrail: [...activityTrail],
          clientWatchdog: true,
        });
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // The timeout path cancels the stream before unwinding; some runtimes
      // still consider the pending read active for a tick.
    }
  }

  // Stream ended without explicit done event. Even an empty content array is
  // abnormal here: a healthy run emits a terminal `done` event. Treat this as
  // recoverable so the adapter can first reconnect to the run, then continue
  // from durable history if the producer is gone.
  throw new AgentAutoContinueSignal({
    reason: "stream_ended",
    activityTrail: [...activityTrail],
    clientWatchdog: true,
  });
}

/**
 * Read raw SSE events from a ReadableStream and process them into ContentPart[].
 * Unlike readSSEStream, this doesn.t yield Core-owned stream results — it updates the
 * content array in-place and calls onUpdate for each meaningful change.
 * Designed for reconnection scenarios where we render outside assistant-ui's runtime.
 */
export async function readSSEStreamRaw(
  body: ReadableStream<Uint8Array>,
  content: ContentPart[],
  toolCallCounter: { value: number },
  tabId: string | undefined,
  onUpdate: (content: ContentPart[]) => void,
  onSeq?: (seq: number, isProgress?: boolean) => void,
  options?: SSEStreamOptions,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let lastMeaningfulEventAt = Date.now();
  const noProgressTimeoutMs = sseNoProgressTimeoutMs(options);
  const preparationStallTimeoutMs = sseActionPreparationStallTimeoutMs(options);
  const activityTrail: ActivityTrailEntry[] = [];
  const preparingActionState: PreparingActionState =
    options?.preparingActionState ?? {};
  const processEventState: ProcessEventState = {
    completedToolsAfterLastAssistantText: new Set(),
    streamProgressDispatched: false,
  };
  // Tracks whether the most recent content state was already pushed via
  // onUpdate inside the loop, so the post-loop flush below doesn't emit the
  // identical content a second time when the stream closes without a terminal
  // event.
  let emittedLatestContent = false;
  let inFlightWork = 0;
  const currentNoProgressTimeoutMs = () =>
    inFlightWork > 0
      ? Math.max(noProgressTimeoutMs, SSE_IN_FLIGHT_WORK_TIMEOUT_MS)
      : noProgressTimeoutMs;

  try {
    while (true) {
      let readResult: ReadableStreamReadResult<Uint8Array>;
      try {
        readResult = await readChunkWithProgressTimeout(
          reader,
          lastMeaningfulEventAt,
          currentNoProgressTimeoutMs(),
        );
      } catch (err) {
        if (err instanceof AgentAutoContinueSignal) {
          throw new AgentAutoContinueSignal({
            reason: err.reason,
            maxIterations: err.maxIterations,
            activityTrail: [...activityTrail],
            errorInfo: err.errorInfo,
            clientWatchdog: err.clientWatchdog,
          });
        }
        throw err;
      }
      const { done, value } = readResult;
      if (done) break;

      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";

      let sawProgressEvent = false;
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const raw = line.slice(6).trim();
        if (!raw) continue;

        let ev: SSEEvent;
        try {
          ev = JSON.parse(raw);
        } catch {
          continue;
        }
        if (!admitSSEEvent(ev, options?.seenEventSeqs, options?.seenEventIds)) {
          continue;
        }
        const now = Date.now();
        inFlightWork = Math.max(0, inFlightWork + sseInFlightWorkDelta(ev));
        const actionPreparationProgress = updatePreparingActionState(
          preparingActionState,
          ev,
          now,
        );
        const meaningfulProgress = isMeaningfulProgressEvent(
          ev,
          actionPreparationProgress,
          options,
        );
        const durableProgress = isDurableProgressEvent(
          ev,
          actionPreparationProgress,
        );
        if (meaningfulProgress) {
          sawProgressEvent = true;
          lastMeaningfulEventAt = now;
        }

        if (ev.seq !== undefined && onSeq) {
          onSeq(ev.seq, durableProgress);
        }

        if (ev.type === "clear") {
          activityTrail.length = 0;
        } else if (ev.type === "activity") {
          const tool = ev.tool?.trim() || undefined;
          appendActivityTrail(activityTrail, {
            label: baseActivityLabel(ev, tool),
            ...(tool ? { tool } : {}),
          });
        } else if (ev.type === "tool_start") {
          const tool = ev.tool ?? "unknown";
          appendActivityTrail(activityTrail, {
            label: runningToolLabel(tool),
            tool,
          });
        } else if (ev.type === "tool_done") {
          const tool = ev.tool ?? "unknown";
          for (let i = activityTrail.length - 1; i >= 0; i--) {
            if (activityTrail[i]?.tool === tool) {
              activityTrail.splice(i, 1);
            }
          }
        }

        const { action, autoContinue } = processEvent(
          ev,
          content,
          toolCallCounter,
          tabId,
          processEventState,
          { runId: options?.runId, turnId: options?.turnId },
        );

        if (
          action === "yield" ||
          action === "done" ||
          action === "error" ||
          action === "missing_api_key"
        ) {
          onUpdate(contentSnapshot(content));
          emittedLatestContent = true;
        }
        if (action === "auto_continue") {
          onUpdate(contentSnapshot(content));
          emittedLatestContent = true;
          throw new AgentAutoContinueSignal(
            autoContinue
              ? { ...autoContinue, activityTrail: [...activityTrail] }
              : { reason: "stream_ended", activityTrail: [...activityTrail] },
          );
        }
        if (
          hasStalledPreparingAction(
            preparingActionState,
            Date.now(),
            preparationStallTimeoutMs,
          )
        ) {
          onUpdate(contentSnapshot(content));
          throw new AgentAutoContinueSignal({
            reason: "no_progress",
            activityTrail: [...activityTrail],
            clientWatchdog: true,
          });
        }
        if (
          action === "done" ||
          action === "error" ||
          action === "missing_api_key"
        ) {
          return;
        }
      }

      if (
        !sawProgressEvent &&
        Date.now() - lastMeaningfulEventAt >= currentNoProgressTimeoutMs()
      ) {
        throw new AgentAutoContinueSignal({
          reason: "no_progress",
          activityTrail: [...activityTrail],
          clientWatchdog: true,
        });
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // See readSSEStream: cancellation may race lock release in browsers.
    }
  }
  if (content.length > 0 && !emittedLatestContent) {
    onUpdate(contentSnapshot(content));
  }
  throw new AgentAutoContinueSignal({
    reason: "stream_ended",
    clientWatchdog: true,
  });
}
