import {
  readAgentKitGuidedAnswers,
  type AgentKitUploadDriver,
} from "@agent-native/agentkit";
import {
  AgentKitRunSlotBusyError,
  createAgentThreadState,
  reduceAgentEvent,
} from "@agent-native/agentkit/client";
import type {
  AgentTransport,
  AgentAnnotation,
  AgentAnnotationSnapshot,
  AgentCapabilitiesDiscovery,
  AgentCapabilityDescriptor,
  AgentCapabilityId,
  AgentActivity,
  AgentConnectionRequest,
  AgentError,
  AgentEvent,
  AgentInteraction,
  AgentMessage,
  AgentMessagePart,
  AgentObjectReference,
  AgentParticipant,
  AgentRunSnapshot,
  AgentQueuedMessage,
  AgentSubmissionPayload,
  AgentRequestContext,
  DiscoverCapabilitiesInput,
  AgentTask,
  AgentToolCall,
  AgentThreadSnapshot,
  AgentWidgetSnapshot,
  TextPart,
} from "@agent-native/agentkit/protocol";
import {
  AGENT_NATIVE_SUBMISSION_DEADLINES_CAPABILITY_ID,
  createCapabilityUnavailableError,
  createCapabilityUnsupportedError,
  agentEventSequenceEnd,
  isAgentKitProtocolVersion,
  isPersistableAttachmentUrl,
  negotiateAgentKitProtocolVersion,
  AgentProtocolValidationError,
  parseAgentEvent,
  parseAgentQueuedMessage,
  parseForkThreadInput,
  parseNullableAgentQueuedSubmissionStatus,
  parseAgentRunOptions,
  parseAgentThreadSnapshot,
  parseAgentToolCall,
  persistableFilePart,
} from "@agent-native/agentkit/protocol";

import {
  EXECUTION_LEASE_LOST_ABORT_REASON,
  EXECUTION_LEASE_LOST_ERROR,
} from "../../agent/abort-reasons.js";
import {
  failedRunIdsWithError,
  isRenderedRunNotStartedNotice,
  projectRootAssistantMessages,
} from "../../agent/thread-message-projection.js";
import {
  RUN_NOT_STARTED_METADATA_KEY,
  retryContextFromRequest,
} from "../../shared/agent-chat-run-not-started.js";
import { AGENT_CHAT_THREAD_ABSENCE_HEADER } from "../../shared/agent-chat.js";
import {
  assertNoInlineImageBytes,
  stripInlineBytes,
} from "../../shared/inline-bytes.js";
import { PRIVATE_SNAPSHOT_IDENTITY_FIELDS } from "../../shared/private-snapshot.js";
import { toolInputFingerprint } from "../../shared/tool-inputs.js";
import {
  AGENT_CHAT_AI_SETUP_REQUIRED_CODE,
  agentEngineStatusUrlForChatApi,
  requireAgentEngineConfiguredForDispatch,
} from "../agent-engine-readiness.js";
import { agentNativePath } from "../api-path.js";
import { flushClientAppStateBeforeAgentTurn } from "../application-state.js";
import {
  CHAT_CAPABILITY_UNAVAILABLE_MESSAGE,
  CHAT_CAPABILITY_UNSUPPORTED_MESSAGE,
  CHAT_REQUEST_TOO_LARGE_MESSAGE,
  formatChatErrorText,
} from "../error-format.js";
import { dispatchAgentChatRunning } from "../use-agent-chat-running-threads.js";
import {
  appendChatThreadScopeParams,
  type ChatThreadScope,
} from "../use-chat-threads.js";
import {
  AGENT_NATIVE_PROTOCOL_METADATA_KEY,
  createAgentKitProtocolAdapter,
  type AgentNativeProtocolMetadata,
  type AgentKitProtocolAdapter,
  type CreateAgentKitProtocolAdapterOptions,
} from "./agentkit-protocol.js";
import {
  createAgentNativeUploadRuntime,
  fileUploadUrlForChatApi,
} from "./native-uploads.js";
import { trackRunFeedback, trackRunOutcome } from "./run-outcome-telemetry.js";
import { runOutcomeForCode } from "./run-outcome.js";
import {
  AGENT_CALL_APPROVAL_WIDGET_KIND,
  createAgentNativeChatRuntime,
  isAgentNativeChatRuntime,
  type AgentCallApprovalWidgetData,
  type AgentChatRuntime,
  type CreateAgentNativeChatRuntimeOptions,
} from "./runtime.js";
import { trackTurnSubmitted } from "./turn-submitted-telemetry.js";

const nativeUploadCleanups = new WeakMap<object, () => void>();

export function getAgentNativeAgentKitUploadDriver(
  transport: AgentTransport,
): AgentKitUploadDriver | undefined {
  return nativeUploadCleanups.has(transport) ? transport.upload : undefined;
}

export function clearAgentNativeAgentKitUploads(transport: object): void {
  nativeUploadCleanups.get(transport)?.();
}

export interface CreateAgentNativeAgentKitTransportOptions extends CreateAgentNativeChatRuntimeOptions {
  /** Optional host runtime executed through AgentKit's protocol lifecycle. */
  readonly runtime?: AgentChatRuntime;
  /** Restrict durable thread and queue requests to the configured resource scope. */
  readonly isolateHistoryByScope?: boolean;
  /**
   * Client-side thread snapshot persistence. When false, the transport omits
   * its optional persistThreadSnapshot operation, so the client performs no
   * snapshot writes; server-side thread history is unaffected.
   */
  readonly persistThreadSnapshots?: boolean;
  readonly adapter?: Omit<CreateAgentKitProtocolAdapterOptions, "operations">;
  readonly operations?: CreateAgentKitProtocolAdapterOptions["operations"];
  readonly feedbackUrl?: string;
}

interface StoredThread {
  id?: unknown;
  title?: unknown;
  preview?: unknown;
  messageCount?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
  threadData?: unknown;
  metadata?: unknown;
  runLifecycles?: unknown;
}

interface ActiveRunStatus {
  active?: unknown;
  status?: unknown;
  runId?: unknown;
  awaitingRedispatch?: unknown;
  hasInFlightWork?: unknown;
  terminalReason?: unknown;
  turnId?: unknown;
}

interface SnapshotAnnotationConflict {
  messageId: string;
  annotationId?: string;
  operation: "upsert" | "remove";
}

const RUN_SLOT_POLL_INTERVAL_MS = 150;
const RUN_SLOT_STABLE_POLLS = 2;
const SAFE_BOUNDARY_POLL_INTERVAL_MS = 500;
// Stop and send waits this long for the inbox to start an interrupted
// message before leaving it as the next turn.
const RECEIPT_SUBMISSION_WAIT_MS = 15_000;
const RECEIPT_SUBMISSION_POLL_MS = 250;
const RECEIPT_SUBMISSION_MAX_POLL_MS = 2_000;
const MAX_READINESS_SOURCES = 128;
const MAX_THREAD_SNAPSHOT_REQUEST_BYTES = 4 * 1024 * 1024;
const MAX_THREAD_SNAPSHOT_RETRIES = 2;
const MAX_THREAD_SNAPSHOT_ANNOTATION_REPLACEMENT_BYTES = 64 * 1024;
// How many promotion attempts may see a receipt-managed row still "queued" before the client takes it over.
// Module scope on purpose: the app can rebuild its transport between attempts, and an instance-scoped count
// would restart every time and never reach the threshold.
const RECEIPT_QUEUED_TAKEOVER_ATTEMPTS = 3;
// A row the inbox has left queued for this long is taken over even when the attempts are spread across
// rebuilt transports (the app can create a new one between promotions).
const RECEIPT_QUEUED_TAKEOVER_MS = 4_000;
const receiptQueuedWaits = new Map<string, number>();
const receiptQueuedFirstSeen = new Map<string, number>();

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Stored reasoning, each part naming the tool calls that followed it: the
 * merged reply keeps reasoning ahead of its text, and the saved run keeps no
 * reasoning events, so this is the only record of where each part fell.
 */
function storedReasoningWithToolCalls(
  storedParts: AgentMessagePart[],
): Extract<AgentMessagePart, { type: "reasoning" }>[] {
  const reasoning: Extract<AgentMessagePart, { type: "reasoning" }>[] = [];
  for (const part of storedParts) {
    if (part.type === "reasoning") {
      reasoning.push({ ...part });
      continue;
    }
    const data = part.type === "data" ? asRecord(part.data) : null;
    const current = reasoning.at(-1);
    if (
      !current ||
      data?.type !== "tool-call" ||
      typeof data.toolCallId !== "string" ||
      !data.toolCallId
    ) {
      continue;
    }
    current.toolCallIds = [...(current.toolCallIds ?? []), data.toolCallId];
  }
  return reasoning;
}

function mergeStoredReasoningParts(
  messageParts: AgentMessagePart[],
  storedParts: AgentMessagePart[],
): AgentMessagePart[] {
  const storedReasoning = storedReasoningWithToolCalls(storedParts);
  if (storedReasoning.length === 0) return messageParts;
  const reasoningText = (parts: AgentMessagePart[]) =>
    parts
      .filter(
        (part): part is Extract<AgentMessagePart, { type: "reasoning" }> =>
          part.type === "reasoning",
      )
      .map((part) => part.text)
      .join("");
  if (reasoningText(messageParts) === reasoningText(storedReasoning)) {
    const current = messageParts.filter(
      (part): part is Extract<AgentMessagePart, { type: "reasoning" }> =>
        part.type === "reasoning",
    );
    if (
      current.length !== storedReasoning.length ||
      current.some(
        (part, index) => part.text !== storedReasoning[index]?.text,
      ) ||
      !storedReasoning.some((part) => part.toolCallIds?.length)
    ) {
      return messageParts;
    }
    let reasoningIndex = 0;
    return messageParts.map((part) => {
      if (part.type !== "reasoning") return part;
      const toolCallIds = storedReasoning[reasoningIndex++]?.toolCallIds;
      return toolCallIds ? { ...part, toolCallIds } : part;
    });
  }
  const withoutReasoning = messageParts.filter(
    (part) => part.type !== "reasoning",
  );
  const firstTextIndex = withoutReasoning.findIndex(
    (part) => part.type === "text",
  );
  const insertionIndex =
    firstTextIndex < 0 ? withoutReasoning.length : firstTextIndex;
  return [
    ...withoutReasoning.slice(0, insertionIndex),
    ...storedReasoning,
    ...withoutReasoning.slice(insertionIndex),
  ];
}

function mergeStoredAssistantTextParts(
  messageParts: AgentMessagePart[],
  storedParts: AgentMessagePart[],
): AgentMessagePart[] {
  const messageText = messageParts
    .filter(
      (part): part is Extract<AgentMessagePart, { type: "text" }> =>
        part.type === "text",
    )
    .map((part) => part.text)
    .join("");
  const storedText = storedParts
    .filter(
      (part): part is Extract<AgentMessagePart, { type: "text" }> =>
        part.type === "text",
    )
    .map((part) => part.text)
    .join("");
  if (
    messageText &&
    storedText.startsWith(messageText) &&
    storedText.length > messageText.length
  ) {
    const snapshotPartByStoredIndex = new Map<number, AgentMessagePart>();
    let nextSnapshotPartIndex = 0;
    for (const [storedIndex, storedPart] of storedParts.entries()) {
      const storedData =
        storedPart.type === "data" ? asRecord(storedPart.data) : null;
      const toolCallId = storedData?.toolCallId;
      if (typeof toolCallId !== "string") continue;
      const storedDataType = storedData?.type;
      const snapshotIndex = messageParts.findIndex((part, index) => {
        if (index < nextSnapshotPartIndex || part.type !== "data") return false;
        const data = asRecord(part.data);
        return data?.toolCallId === toolCallId && data?.type === storedDataType;
      });
      if (snapshotIndex < 0) continue;
      snapshotPartByStoredIndex.set(storedIndex, messageParts[snapshotIndex]!);
      nextSnapshotPartIndex = snapshotIndex + 1;
    }

    let storedTextOffset = 0;
    const missingTextParts = storedParts.flatMap((part, index) => {
      if (part.type !== "text") return [];
      const visibleTextLength = Math.max(
        0,
        messageText.length - storedTextOffset,
      );
      storedTextOffset += part.text.length;
      if (part.text.length <= visibleTextLength) return [];
      return [
        { index, part: { ...part, text: part.text.slice(visibleTextLength) } },
      ];
    });

    for (const { index, part } of missingTextParts) {
      const priorAnchor = [...snapshotPartByStoredIndex.entries()]
        .filter(([storedIndex]) => storedIndex < index)
        .at(-1)?.[1];
      const nextAnchor = [...snapshotPartByStoredIndex.entries()].find(
        ([storedIndex]) => storedIndex > index,
      )?.[1];
      const nextAnchorIndex = nextAnchor
        ? messageParts.indexOf(nextAnchor)
        : -1;
      const priorAnchorIndex = priorAnchor
        ? messageParts.indexOf(priorAnchor)
        : -1;
      let insertionIndex: number;
      if (nextAnchorIndex >= 0) {
        insertionIndex = nextAnchorIndex;
      } else if (priorAnchorIndex >= 0) {
        insertionIndex = priorAnchorIndex + 1;
      } else {
        let lastTextIndex = -1;
        for (const [candidateIndex, candidate] of messageParts.entries()) {
          if (candidate.type === "text") lastTextIndex = candidateIndex;
        }
        insertionIndex = lastTextIndex + 1;
      }
      const precedingPart = messageParts[insertionIndex - 1];
      if (precedingPart?.type === "text") {
        messageParts = messageParts.map((candidate, candidateIndex) =>
          candidateIndex === insertionIndex - 1
            ? { ...precedingPart, text: `${precedingPart.text}${part.text}` }
            : candidate,
        );
      } else {
        messageParts = [
          ...messageParts.slice(0, insertionIndex),
          part,
          ...messageParts.slice(insertionIndex),
        ];
      }
    }
  }
  return mergeStoredReasoningParts(messageParts, storedParts);
}

function latestSnapshotRunRecord(
  runs: unknown,
): Record<string, unknown> | undefined {
  if (!Array.isArray(runs)) return undefined;
  return runs.reduce<Record<string, unknown> | undefined>((latest, run) => {
    const record = asRecord(run);
    if (typeof record?.id !== "string") return latest;
    if (!latest) return record;
    const latestTime = latest.startedAt ?? latest.completedAt;
    const runTime = record.startedAt ?? record.completedAt;
    return latestTime && runTime && runTime < latestTime ? latest : record;
  }, undefined);
}

function protocolTurnId(metadata: unknown): string | undefined {
  const native = asRecord(
    asRecord(metadata)?.[AGENT_NATIVE_PROTOCOL_METADATA_KEY],
  );
  const observability = asRecord(native?.observability);
  return typeof observability?.turnId === "string"
    ? observability.turnId
    : undefined;
}

function protocolInterruptedRunId(metadata: unknown): string | undefined {
  const native = asRecord(
    asRecord(metadata)?.[AGENT_NATIVE_PROTOCOL_METADATA_KEY],
  );
  const observability = asRecord(native?.observability);
  return typeof observability?.interruptedRunId === "string"
    ? observability.interruptedRunId
    : undefined;
}

function scopeObject(scope: unknown): AgentObjectReference | undefined {
  const value = asRecord(scope);
  if (typeof value?.id !== "string" || typeof value.type !== "string") {
    return undefined;
  }
  return {
    id: value.id,
    kind: value.type,
    label:
      typeof value.label === "string" && value.label ? value.label : value.id,
    metadata: { agentNativeScope: true },
  };
}

function adapterMetadata(
  options: CreateAgentNativeAgentKitTransportOptions,
): Record<string, unknown> | undefined {
  const configured = options.adapter?.metadata;
  const configuredNative = asRecord(
    configured?.[AGENT_NATIVE_PROTOCOL_METADATA_KEY],
  );
  const configuredContext = asRecord(configuredNative?.context);
  const configuredObjects = Array.isArray(configuredNative?.smartObjects)
    ? configuredNative.smartObjects
    : [];
  const focusedObject = scopeObject(options.scope);
  const context = {
    ...configuredContext,
    ...(options.browserTabId ? { browserTabId: options.browserTabId } : {}),
    surface: options.surface ?? "app",
    ...(options.mode ? { mode: options.mode } : {}),
    ...(options.scope !== undefined ? { scope: options.scope } : {}),
    ...(focusedObject
      ? {
          focusedObjects: [
            ...(Array.isArray(configuredContext?.focusedObjects)
              ? configuredContext.focusedObjects
              : []),
            focusedObject,
          ],
        }
      : {}),
  };
  const native = {
    ...configuredNative,
    ...(Object.keys(context).length ? { context } : {}),
    ...(focusedObject
      ? { smartObjects: [...configuredObjects, focusedObject] }
      : {}),
  } satisfies AgentNativeProtocolMetadata;
  if (!configured && Object.keys(native).length === 0) return undefined;
  return {
    ...configured,
    [AGENT_NATIVE_PROTOCOL_METADATA_KEY]: native,
  };
}

function timestamp(value: unknown, fallback: string): string {
  if (typeof value === "string" && !Number.isNaN(Date.parse(value))) {
    return new Date(value).toISOString();
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return new Date(value).toISOString();
  }
  return fallback;
}

function strictTimestamp(value: unknown, field: string): string {
  const milliseconds =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value)
        : Number.NaN;
  if (!Number.isFinite(milliseconds)) {
    throw new TypeError(`Agent run lifecycle ${field} must be a timestamp.`);
  }
  const date = new Date(milliseconds);
  if (Number.isNaN(date.getTime())) {
    throw new TypeError(`Agent run lifecycle ${field} must be a timestamp.`);
  }
  return date.toISOString();
}

const GENERIC_RUN_FAILURE_MESSAGE = "The server reported that this run failed.";

function runLifecycleStatus(
  status: string,
  terminalReason: string | null,
  abortReason: string | null,
): AgentRunSnapshot["status"] {
  switch (status) {
    case "running":
      return "running";
    case "completed":
      return terminalReason && terminalReason !== "done"
        ? "failed"
        : "completed";
    case "truncated":
    case "errored":
      return "failed";
    case "aborted": {
      const reason =
        abortReason ??
        (terminalReason?.startsWith("aborted:")
          ? terminalReason.slice("aborted:".length)
          : terminalReason) ??
        "user";
      return runOutcomeForCode(`aborted_${reason}`) === "stopped"
        ? "cancelled"
        : "failed";
    }
    default:
      throw new TypeError(`Agent run lifecycle status is invalid: ${status}`);
  }
}

function runLifecycleError(
  status: AgentRunSnapshot["status"],
  sqlStatus: string,
  errorCode: string | null,
  terminalReason: string | null,
  abortReason: string | null,
): AgentError | undefined {
  if (status !== "failed") return undefined;
  const normalizedTerminalReason = terminalReason?.startsWith("aborted:")
    ? terminalReason.slice("aborted:".length)
    : terminalReason;
  const terminalCode = normalizedTerminalReason?.startsWith("error:")
    ? normalizedTerminalReason.slice("error:".length)
    : normalizedTerminalReason;
  const normalizedAbortReason =
    abortReason ??
    (terminalReason?.startsWith("aborted:")
      ? terminalReason.slice("aborted:".length)
      : terminalReason);
  const code =
    errorCode ??
    (sqlStatus === "aborted" ? normalizedAbortReason : undefined) ??
    (terminalCode && terminalCode !== "done" ? terminalCode : undefined) ??
    (sqlStatus === "truncated" ? "run_truncated" : "run_failed");
  const truncated =
    sqlStatus === "truncated" ||
    (sqlStatus === "completed" &&
      terminalReason !== null &&
      terminalReason !== "done");
  const interruptedAbort =
    sqlStatus === "aborted" &&
    runOutcomeForCode(`aborted_${normalizedAbortReason ?? "user"}`) ===
      "interrupted";
  const metadata = {
    ...(terminalReason ? { terminalReason } : {}),
    ...(abortReason ? { abortReason } : {}),
  };
  if (
    sqlStatus === "aborted" &&
    normalizedAbortReason === EXECUTION_LEASE_LOST_ABORT_REASON
  ) {
    return { ...EXECUTION_LEASE_LOST_ERROR, metadata };
  }
  return {
    code,
    message:
      code === "run_timeout"
        ? "The run reached its time limit before completion was confirmed."
        : truncated
          ? "The server stopped the run before it confirmed completion."
          : GENERIC_RUN_FAILURE_MESSAGE,
    ...(truncated || interruptedAbort ? { retryable: true } : {}),
    ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
  };
}

function mergeRunErrors(
  row: AgentError | undefined,
  live: AgentError | undefined,
): AgentError | undefined {
  if (!row || !live) return row;
  const metadata = { ...row.metadata, ...live.metadata };
  // A persisted generic assistant failure must not restore retryability.
  if (
    row.code === EXECUTION_LEASE_LOST_ERROR.code ||
    live.code === EXECUTION_LEASE_LOST_ERROR.code
  ) {
    return { ...EXECUTION_LEASE_LOST_ERROR, metadata };
  }
  return {
    ...row,
    ...live,
    code: row.code === "run_failed" ? live.code : row.code,
    message:
      live.message === GENERIC_RUN_FAILURE_MESSAGE ? row.message : live.message,
    ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
  };
}

function projectRunLifecycles(
  runs: AgentRunSnapshot[] | undefined,
  value: unknown,
  liveRun?: AgentRunSnapshot,
): AgentRunSnapshot[] | undefined {
  if (value === undefined) return runs;
  const projection = asRecord(value);
  if (
    !projection ||
    !Array.isArray(projection.queriedRunIds) ||
    !Array.isArray(projection.runs)
  ) {
    throw new TypeError("Agent chat run lifecycle projection is invalid.");
  }
  const queriedRunIds = new Set<string>();
  for (const runId of projection.queriedRunIds) {
    if (typeof runId !== "string" || !runId) {
      throw new TypeError(
        "Agent chat queried run IDs must be non-empty strings.",
      );
    }
    queriedRunIds.add(runId);
  }
  const summaries = new Map<
    string,
    {
      status: string;
      startedAt: unknown;
      completedAt: unknown;
      errorCode: string | null;
      abortReason: string | null;
      terminalReason: string | null;
    }
  >();
  for (const rawSummary of projection.runs) {
    const summary = asRecord(rawSummary);
    if (
      !summary ||
      typeof summary.id !== "string" ||
      !summary.id ||
      typeof summary.status !== "string" ||
      typeof summary.startedAt !== "number" ||
      !Number.isFinite(summary.startedAt) ||
      (summary.completedAt !== null &&
        (typeof summary.completedAt !== "number" ||
          !Number.isFinite(summary.completedAt))) ||
      (summary.errorCode !== null && typeof summary.errorCode !== "string") ||
      (summary.abortReason !== null &&
        typeof summary.abortReason !== "string") ||
      (summary.terminalReason !== null &&
        typeof summary.terminalReason !== "string")
    ) {
      throw new TypeError("Agent chat run lifecycle summary is invalid.");
    }
    if (!queriedRunIds.has(summary.id) || summaries.has(summary.id)) {
      throw new TypeError("Agent chat run lifecycle summary is unexpected.");
    }
    summaries.set(summary.id, {
      status: summary.status,
      startedAt: summary.startedAt,
      completedAt: summary.completedAt,
      errorCode: summary.errorCode,
      abortReason: summary.abortReason,
      terminalReason: summary.terminalReason,
    });
  }
  if (runs === undefined) return runs;
  return runs.map((run) => {
    if (!queriedRunIds.has(run.id)) return run;
    const summary = summaries.get(run.id);
    if (!summary) return run;
    // Protocol approval/input requests can outlive the Core turn row while
    // retaining their own resumable event stream.
    const status =
      run.status === "awaiting_approval" || run.status === "awaiting_input"
        ? run.status
        : runLifecycleStatus(
            summary.status,
            summary.terminalReason,
            summary.abortReason,
          );
    if (
      liveRun?.id === run.id &&
      ["completed", "failed", "cancelled"].includes(liveRun.status) &&
      status !== liveRun.status
    ) {
      return run;
    }
    const error = mergeRunErrors(
      runLifecycleError(
        status,
        summary.status,
        summary.errorCode,
        summary.terminalReason,
        summary.abortReason,
      ),
      liveRun?.id === run.id ? liveRun.error : undefined,
    );
    const {
      completedAt: _completedAt,
      error: _error,
      startedAt: _startedAt,
      ...protocolFields
    } = run;
    return {
      ...protocolFields,
      status,
      startedAt: strictTimestamp(summary.startedAt, "startedAt"),
      ...(summary.completedAt !== null
        ? { completedAt: strictTimestamp(summary.completedAt, "completedAt") }
        : {}),
      ...(error ? { error } : {}),
    };
  });
}

function messagePart(
  value: unknown,
  fallbackTextFormat?: TextPart["format"],
): AgentMessagePart | null {
  const part = asRecord(value);
  if (!part || typeof part.type !== "string") return null;
  if (part.type === "text" && typeof part.text === "string") {
    const format =
      part.format === "plain" || part.format === "markdown"
        ? part.format
        : fallbackTextFormat;
    return {
      type: "text",
      text: part.text,
      ...(format ? { format } : {}),
    };
  }
  if (part.type === "reasoning" && typeof part.text === "string") {
    return {
      type: "reasoning",
      text: part.text,
      visibility: "summary",
    };
  }
  if (part.type === "file" || part.type === "image") {
    const name =
      typeof part.name === "string"
        ? part.name
        : typeof part.filename === "string"
          ? part.filename
          : part.type;
    return {
      type: "file",
      name,
      ...(typeof part.url === "string" ? { url: part.url } : {}),
      ...(typeof part.fileId === "string" ? { fileId: part.fileId } : {}),
      ...(typeof part.mediaType === "string"
        ? { mediaType: part.mediaType }
        : typeof part.mimeType === "string"
          ? { mediaType: part.mimeType }
          : {}),
      ...(part.omitted === "inline-bytes"
        ? { omitted: "inline-bytes" as const }
        : {}),
    };
  }
  return {
    type: "data",
    data: part,
    mediaType: "application/x-agent-native-repository-part",
  };
}

function attachmentReferenceUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:"
      ? value
      : undefined;
  } catch {
    return value.startsWith("/") && !value.startsWith("//") ? value : undefined;
  }
}

function storedAttachmentPart(value: unknown): AgentMessagePart | null {
  const attachment = asRecord(value);
  if (
    !attachment ||
    (attachment.type !== "file" && attachment.type !== "image")
  ) {
    return null;
  }
  const contentParts = Array.isArray(attachment.content)
    ? attachment.content.map(asRecord).filter((part) => part !== null)
    : [];
  const reference = contentParts.find(
    (part) =>
      (part.type === "file" && typeof part.url === "string") ||
      (part.type === "image" && typeof part.image === "string"),
  );
  const metadata = asRecord(attachment.metadata);
  const url =
    attachmentReferenceUrl(metadata?.uploadUrl) ??
    attachmentReferenceUrl(reference?.url ?? reference?.image);
  const name =
    (typeof attachment.name === "string" && attachment.name) ||
    (typeof reference?.filename === "string" && reference.filename) ||
    attachment.type;
  const fileId =
    (typeof attachment.id === "string" && attachment.id) ||
    (typeof reference?.fileId === "string" && reference.fileId);
  const mediaType =
    (typeof attachment.contentType === "string" && attachment.contentType) ||
    (typeof reference?.mimeType === "string" && reference.mimeType);
  return {
    type: "file",
    name,
    ...(url ? { url } : {}),
    ...(fileId ? { fileId } : {}),
    ...(mediaType ? { mediaType } : {}),
  };
}

function storedMessages(
  value: unknown,
  now: () => string,
  fallbackTextFormat?: TextPart["format"],
): AgentMessage[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new TypeError("Agent chat history must be an array.");
  }
  return value.flatMap((entry, index) => {
    const outer = asRecord(entry);
    const message = asRecord(outer?.message ?? outer);
    if (!message) {
      throw new TypeError(`Agent chat message ${index} must be an object.`);
    }
    const role = message.role;
    if (
      role !== "user" &&
      role !== "assistant" &&
      role !== "system" &&
      role !== "tool"
    ) {
      return [];
    }
    const content = message.content;
    const textFormat = role === "assistant" ? fallbackTextFormat : undefined;
    const parts =
      typeof content === "string"
        ? [
            {
              type: "text" as const,
              text: content,
              ...(textFormat ? { format: textFormat } : {}),
            },
          ]
        : Array.isArray(content)
          ? content
              .map((part) => messagePart(part, textFormat))
              .filter((part) => part !== null)
          : [];
    const attachmentParts = Array.isArray(message.attachments)
      ? message.attachments
          .map(storedAttachmentPart)
          .filter((part) => part !== null)
      : [];
    return [
      {
        id:
          typeof message.id === "string"
            ? message.id
            : `repository-message-${index}`,
        role,
        parts: [...parts, ...attachmentParts],
        createdAt: timestamp(message.createdAt, now()),
        ...(asRecord(message.metadata)
          ? { metadata: asRecord(message.metadata)! }
          : {}),
        ...(messageStatus(message.status)
          ? { status: messageStatus(message.status) }
          : {}),
      },
    ];
  });
}

function sameUserPrompt(left: AgentMessage, right: AgentMessage): boolean {
  if (
    left.role !== "user" ||
    right.role !== "user" ||
    !left.createdAt ||
    !right.createdAt ||
    Date.parse(left.createdAt) !== Date.parse(right.createdAt) ||
    left.parts.length !== right.parts.length
  ) {
    return false;
  }
  return left.parts.every((part, index) => {
    const other = right.parts[index];
    if (!other || part.type !== other.type) return false;
    if (part.type === "text" && other.type === "text") {
      return part.text === other.text;
    }
    if (part.type !== "file" || other.type !== "file") return false;
    const sameReference =
      (part.fileId && other.fileId && part.fileId === other.fileId) ||
      (part.url && other.url && part.url === other.url);
    if (sameReference) return true;
    if ((part.fileId && other.fileId) || (part.url && other.url)) return false;
    return (
      Boolean(part.name) &&
      part.name === other.name &&
      part.mediaType === other.mediaType
    );
  });
}

function completedDurableRunIds(messages: AgentMessage[]): Set<string> {
  return new Set(
    messages.flatMap((message) => {
      const runId = asRecord(message.metadata)?.runId;
      const custom = asRecord(asRecord(message.metadata)?.custom);
      return message.role === "assistant" &&
        message.status === "complete" &&
        custom?.continued !== true &&
        custom?.userStopped !== true &&
        typeof runId === "string"
        ? [runId]
        : [];
    }),
  );
}

function isSettledReply(message: AgentMessage): boolean {
  const custom = asRecord(asRecord(message.metadata)?.custom);
  return (
    message.status === undefined ||
    message.status === "complete" ||
    custom?.userStopped === true ||
    asRecord(custom?.runError) !== null
  );
}

function userStoppedDurableRunIds(messages: AgentMessage[]): Set<string> {
  return new Set(
    messages.flatMap((message) => {
      const runId = asRecord(message.metadata)?.runId;
      const custom = asRecord(asRecord(message.metadata)?.custom);
      return message.role === "assistant" &&
        custom?.userStopped === true &&
        typeof runId === "string"
        ? [runId]
        : [];
    }),
  );
}

function durableRunFailures(messages: AgentMessage[]): Map<string, AgentError> {
  return new Map(
    messages.flatMap((message) => {
      const runId = asRecord(message.metadata)?.runId;
      const error = asRecord(
        asRecord(asRecord(message.metadata)?.custom)?.runError,
      );
      if (
        message.role !== "assistant" ||
        message.status !== "error" ||
        typeof runId !== "string" ||
        !error ||
        typeof error.message !== "string"
      ) {
        return [];
      }
      return [
        [
          runId,
          {
            code:
              typeof error.errorCode === "string"
                ? error.errorCode
                : "run_failed",
            message: error.message,
            ...(error.details !== undefined ? { details: error.details } : {}),
            ...(typeof error.recoverable === "boolean"
              ? { retryable: error.recoverable }
              : {}),
          },
        ] as const,
      ];
    }),
  );
}

function removeRenderedRunError(
  message: AgentMessage,
  failedRuns: ReadonlyMap<string, AgentError>,
): AgentMessage {
  const runId = asRecord(message.metadata)?.runId;
  if (message.role !== "assistant" || typeof runId !== "string") return message;
  const error = failedRuns.get(runId);
  const last = message.parts.at(-1);
  if (!error || last?.type !== "text") return message;

  const formatted = formatChatErrorText(error.message, undefined, error.code);
  if (last.text !== formatted && !last.text.endsWith(`\n\n${formatted}`)) {
    return message;
  }
  const partialReply = last.text.slice(0, -formatted.length).trimEnd();
  const parts = message.parts.slice(0, -1);
  if (partialReply) parts.push({ ...last, text: partialReply });
  return { ...message, parts };
}

/** The turn each durable prompt started, keyed by the run it was submitted to. */
function durableSubmittedTurns(messages: AgentMessage[]): Map<string, string> {
  return new Map(
    messages.flatMap((message) => {
      const custom = asRecord(asRecord(message.metadata)?.custom);
      return message.role === "user" &&
        typeof custom?.submittedRunId === "string" &&
        typeof custom.submittedTurnId === "string"
        ? [[custom.submittedRunId, custom.submittedTurnId] as const]
        : [];
    }),
  );
}

/** The runs that left a durable reply on each turn. */
function durableReplyRunsByTurn(
  messages: AgentMessage[],
): Map<string, Set<string>> {
  const result = new Map<string, Set<string>>();
  for (const message of messages) {
    const turnId = asRecord(asRecord(message.metadata)?.custom)?.turnId;
    if (message.role !== "assistant" || typeof turnId !== "string") continue;
    const runIds = result.get(turnId) ?? new Set<string>();
    for (const runId of durableRunIds(message)) runIds.add(runId);
    result.set(turnId, runIds);
  }
  return result;
}

/**
 * The completed durable replies' runs that the server does not record as failed
 * or stopped. A reply is saved as complete before its run's outcome is decided.
 */
function finishedDurableRunIds(
  threadId: string,
  completedRunIds: Set<string>,
  runLifecycles: unknown,
): Set<string> {
  const recorded =
    projectRunLifecycles(
      [...completedRunIds].map((id) => ({
        id,
        threadId,
        status: "completed" as const,
        lastSequence: 0,
      })),
      runLifecycles,
    ) ?? [];
  return new Set(
    recorded.flatMap((run) =>
      run.status === "failed" || run.status === "cancelled" ? [] : [run.id],
    ),
  );
}

/** The runs a finished durable reply folded in before its own run ended it. */
function carriedOnDurableRunIds(
  messages: AgentMessage[],
  finishedRunIds: Set<string>,
): Set<string> {
  return new Set(
    messages.flatMap((message) => {
      const finalRunId = asRecord(message.metadata)?.runId;
      return typeof finalRunId === "string" && finishedRunIds.has(finalRunId)
        ? durableRunIds(message).filter((runId) => runId !== finalRunId)
        : [];
    }),
  );
}

/** Every run folded into a durable reply, oldest first, ending with its own. */
function durableRunIds(message: AgentMessage): string[] {
  const metadata = asRecord(message.metadata);
  const folded = asRecord(metadata?.custom)?.foldedRunIds;
  return [
    ...new Set(
      [...(Array.isArray(folded) ? folded : []), metadata?.runId].filter(
        (id): id is string => typeof id === "string",
      ),
    ),
  ];
}

const REFUSED_TURN_CUSTOM_KEYS = [
  RUN_NOT_STARTED_METADATA_KEY,
  "submittedRunId",
  "submittedTurnId",
] as const;

/** The retry context of a refused prompt, bounded the way the server stores it. */
function refusedTurnRetryContext(
  metadata: Record<string, unknown> | null | undefined,
) {
  return retryContextFromRequest({
    metadata,
    model: metadata?.model,
    engine: metadata?.engine,
    effort: metadata?.effort,
    mode: metadata?.requestMode,
  });
}

/**
 * A snapshot copy of a prompt the server refused stands in for the durable one,
 * and a client save keeps only a few markers of it, so the refusal marker and
 * the retry context come from the durable message when the copy lacks them.
 */
function withRefusedTurnMetadata(
  message: AgentMessage,
  stored: AgentMessage,
): AgentMessage {
  const storedMetadata = asRecord(stored.metadata);
  const storedCustom = asRecord(storedMetadata?.custom);
  if (storedCustom?.[RUN_NOT_STARTED_METADATA_KEY] !== true) return message;
  const metadata = asRecord(message.metadata);
  const custom = asRecord(metadata?.custom);
  return {
    ...message,
    metadata: {
      ...refusedTurnRetryContext(storedMetadata),
      ...metadata,
      custom: {
        ...Object.fromEntries(
          REFUSED_TURN_CUSTOM_KEYS.flatMap((key) =>
            storedCustom[key] === undefined ? [] : [[key, storedCustom[key]]],
          ),
        ),
        ...custom,
      },
    },
  };
}

function orderMessagesByDurableSequence(
  snapshotMessages: AgentMessage[],
  missingMessages: AgentMessage[],
  durableMessages: AgentMessage[],
  durableIndexById: Map<string, number>,
  durableIdBySnapshotId: Map<string, string>,
  durableIdBeforeSnapshotId: Map<string, string>,
): AgentMessage[] {
  const messageByDurableId = new Map(
    missingMessages.map((message) => [message.id, message]),
  );
  const snapshotIdByDurableId = new Map<string, string>();
  const durableIndexBySnapshotId = new Map<string, number>();
  for (const message of snapshotMessages) {
    const durableId =
      durableIdBySnapshotId.get(message.id) ??
      (durableIndexById.has(message.id) ? message.id : undefined);
    const durableIndex = durableId
      ? durableIndexById.get(durableId)
      : undefined;
    if (
      !durableId ||
      durableIndex === undefined ||
      snapshotIdByDurableId.has(durableId)
    ) {
      continue;
    }
    snapshotIdByDurableId.set(durableId, message.id);
    durableIndexBySnapshotId.set(message.id, durableIndex);
    messageByDurableId.set(durableId, message);
  }

  if (snapshotIdByDurableId.size === 0) {
    return [...snapshotMessages, ...missingMessages]
      .map((message, index) => ({ message, index }))
      .sort((left, right) => {
        const leftCreatedAt = Date.parse(left.message.createdAt ?? "");
        const rightCreatedAt = Date.parse(right.message.createdAt ?? "");
        if (
          Number.isFinite(leftCreatedAt) &&
          Number.isFinite(rightCreatedAt) &&
          leftCreatedAt !== rightCreatedAt
        ) {
          return leftCreatedAt - rightCreatedAt;
        }
        return left.index - right.index;
      })
      .map(({ message }) => message);
  }

  const insertions = new Map<number, AgentMessage[]>();
  for (let index = 0; index < snapshotMessages.length; index += 1) {
    const message = snapshotMessages[index]!;
    if (durableIndexBySnapshotId.has(message.id)) continue;

    const precedingDurableId = durableIdBeforeSnapshotId.get(message.id);
    const precedingDurableIndex = precedingDurableId
      ? durableIndexById.get(precedingDurableId)
      : undefined;
    let insertionIndex =
      precedingDurableIndex === undefined
        ? undefined
        : precedingDurableIndex + 1;
    for (
      let next = index + 1;
      insertionIndex === undefined && next < snapshotMessages.length;
      next += 1
    ) {
      const durableIndex = durableIndexBySnapshotId.get(
        snapshotMessages[next]!.id,
      );
      if (durableIndex !== undefined) {
        insertionIndex = durableIndex;
        break;
      }
    }
    if (insertionIndex === undefined) {
      for (let previous = index - 1; previous >= 0; previous -= 1) {
        const durableIndex = durableIndexBySnapshotId.get(
          snapshotMessages[previous]!.id,
        );
        if (durableIndex !== undefined) {
          insertionIndex = durableIndex + 1;
          break;
        }
      }
    }
    if (insertionIndex === undefined) continue;
    const messages = insertions.get(insertionIndex) ?? [];
    messages.push(message);
    insertions.set(insertionIndex, messages);
  }

  const ordered: AgentMessage[] = [];
  for (let index = 0; index <= durableMessages.length; index += 1) {
    ordered.push(...(insertions.get(index) ?? []));
    const durableMessage = durableMessages[index];
    if (!durableMessage) continue;
    const projected = messageByDurableId.get(durableMessage.id);
    if (projected) ordered.push(projected);
  }
  return ordered;
}

function reconcileDurableMessages(
  messages: AgentMessage[],
  durable: AgentMessage[],
  events: AgentThreadSnapshot["events"],
  runs: AgentThreadSnapshot["runs"],
  toolCalls: AgentThreadSnapshot["toolCalls"],
): AgentMessage[] {
  const submittedRunId = (message: AgentMessage) => {
    const value = asRecord(asRecord(message.metadata)?.custom)?.submittedRunId;
    return typeof value === "string" ? value : undefined;
  };
  const submittedAgentKitMessageId = (message: AgentMessage) => {
    const value = asRecord(
      asRecord(message.metadata)?.custom,
    )?.agentKitMessageId;
    return typeof value === "string" ? value : undefined;
  };
  const sameSubmittedPrompt = (
    snapshot: AgentMessage,
    stored: AgentMessage,
  ) => {
    const storedMessageId = submittedAgentKitMessageId(stored);
    return (
      (storedMessageId === undefined || storedMessageId === snapshot.id) &&
      sameUserPrompt(snapshot, stored)
    );
  };
  const submittedUsers = durable.filter(
    (message) =>
      message.role === "user" &&
      asRecord(message.metadata)?.hideUserMessage !== true &&
      submittedRunId(message) !== undefined,
  );
  const submittedIds = new Set(submittedUsers.map((message) => message.id));
  const durableIndexById = new Map(
    durable.map((message, index) => [message.id, index]),
  );
  const submittedUsersByRun = new Map<string, AgentMessage | null>();
  for (const stored of submittedUsers) {
    const runId = submittedRunId(stored)!;
    submittedUsersByRun.set(
      runId,
      submittedUsersByRun.has(runId) ? null : stored,
    );
  }
  const submittedUsersByAgentKitMessageId = new Map<
    string,
    AgentMessage | null
  >();
  for (const stored of submittedUsers) {
    const messageId = submittedAgentKitMessageId(stored);
    if (!messageId) continue;
    submittedUsersByAgentKitMessageId.set(
      messageId,
      submittedUsersByAgentKitMessageId.has(messageId) ? null : stored,
    );
  }
  const durableById = new Map(durable.map((message) => [message.id, message]));
  const assistantIdsByRun = new Map<string, Set<string>>();
  const completedAssistantIdsByRun = new Map<string, Set<string>>();
  for (const event of events ?? []) {
    if (
      (event.type !== "message.created" &&
        event.type !== "message.completed") ||
      event.message.role !== "assistant"
    ) {
      continue;
    }
    const ids = assistantIdsByRun.get(event.runId) ?? new Set<string>();
    ids.add(event.message.id);
    assistantIdsByRun.set(event.runId, ids);
    if (event.type === "message.completed") {
      const completedIds =
        completedAssistantIdsByRun.get(event.runId) ?? new Set<string>();
      completedIds.add(event.message.id);
      completedAssistantIdsByRun.set(event.runId, completedIds);
    }
  }
  for (const value of runs ?? []) {
    const run = asRecord(value);
    if (
      typeof run?.id !== "string" ||
      typeof run.activeMessageId !== "string"
    ) {
      continue;
    }
    const ids = assistantIdsByRun.get(run.id) ?? new Set<string>();
    ids.add(run.activeMessageId);
    assistantIdsByRun.set(run.id, ids);
  }
  const runByAssistantId = new Map<string, string>();
  for (const [runId, ids] of assistantIdsByRun) {
    if (ids.size === 1) runByAssistantId.set([...ids][0]!, runId);
  }
  const durableByRun = new Map<string, AgentMessage | null>();
  for (const message of durable) {
    if (message.role !== "assistant") continue;
    const runId = asRecord(message.metadata)?.runId;
    if (typeof runId !== "string") continue;
    durableByRun.set(runId, durableByRun.has(runId) ? null : message);
  }
  const durableByFoldedRun = new Map<string, AgentMessage | null>();
  for (const message of durable) {
    if (message.role !== "assistant") continue;
    for (const runId of durableRunIds(message)) {
      durableByFoldedRun.set(
        runId,
        durableByFoldedRun.has(runId) ? null : message,
      );
    }
  }
  const textOf = (parts: AgentMessage["parts"]) =>
    parts
      .filter((part) => part.type === "text")
      .map((part) => part.text)
      .join("");
  // A run that recovered an interrupted turn records only itself on its reply,
  // while an open page streamed it into the run the prompt was submitted to.
  // The recovering run's events open their own message, so the reply is on
  // screen only when one of that run's messages is exactly it; anything less
  // keeps the saved reply, so the answer is never dropped.
  const submittedRunByTurn = new Map<string, string | null>();
  for (const stored of submittedUsers) {
    const turnId = asRecord(asRecord(stored.metadata)?.custom)?.submittedTurnId;
    if (typeof turnId !== "string") continue;
    submittedRunByTurn.set(
      turnId,
      submittedRunByTurn.has(turnId) ? null : submittedRunId(stored)!,
    );
  }
  // A completed successor owns its turn, so discard a different completed
  // answer from the submitted run while leaving partial output and other turns.
  const supersededCompletedAssistantIds = new Set<string>();
  for (const reply of durable) {
    const metadata = asRecord(reply.metadata);
    const custom = asRecord(metadata?.custom);
    const turnId = custom?.turnId;
    const submitted =
      typeof turnId === "string" ? submittedRunByTurn.get(turnId) : undefined;
    const replyRunId = metadata?.runId;
    const replyText = textOf(reply.parts);
    if (
      reply.role !== "assistant" ||
      reply.status !== "complete" ||
      custom?.continued === true ||
      typeof submitted !== "string" ||
      typeof replyRunId !== "string" ||
      replyRunId === submitted ||
      durableRunIds(reply).includes(submitted) ||
      durableByRun.has(submitted) ||
      !replyText
    ) {
      continue;
    }
    for (const id of completedAssistantIdsByRun.get(submitted) ?? []) {
      const snapshot = messages.find(
        (message) => message.role === "assistant" && message.id === id,
      );
      if (snapshot && textOf(snapshot.parts) !== replyText) {
        supersededCompletedAssistantIds.add(id);
      }
    }
  }
  const shownByInterruptedRun = (reply: AgentMessage) => {
    const turnId = asRecord(asRecord(reply.metadata)?.custom)?.turnId;
    const submitted =
      typeof turnId === "string" ? submittedRunByTurn.get(turnId) : undefined;
    if (
      !submitted ||
      durableRunIds(reply).includes(submitted) ||
      durableByRun.has(submitted)
    ) {
      return false;
    }
    const ids = assistantIdsByRun.get(submitted);
    const replyText = textOf(reply.parts);
    if (!ids || !replyText) return false;
    return messages.some(
      (message) =>
        message.role === "assistant" &&
        ids.has(message.id) &&
        textOf(message.parts) === replyText,
    );
  };

  const rootAssistantProjection = projectRootAssistantMessages({
    rootMessages: durable,
    snapshotMessages: messages,
    events,
    runs,
    toolCalls,
  });
  const representedDurableAssistantIds =
    rootAssistantProjection.representedRootMessageIds;
  const snapshotRunIdsByMessageId =
    rootAssistantProjection.snapshotRunIdsByMessageId;
  const supersededSnapshotMessageIds =
    rootAssistantProjection.supersededSnapshotMessageIds;
  const snapshotRunId = (message: AgentMessage) => {
    const metadataRunId = asRecord(message.metadata)?.runId;
    return (
      runByAssistantId.get(message.id) ??
      snapshotRunIdsByMessageId.get(message.id) ??
      (typeof metadataRunId === "string" ? metadataRunId : undefined)
    );
  };
  const snapshotAssistantsByRun = new Map<string, AgentMessage[]>();
  for (const message of messages) {
    if (message.role !== "assistant") continue;
    const runId = snapshotRunId(message);
    if (!runId) continue;
    const candidates = snapshotAssistantsByRun.get(runId) ?? [];
    candidates.push(message);
    snapshotAssistantsByRun.set(runId, candidates);
  }
  const continuedSnapshotIds = new Set<string>();
  const durableIdBeforeSnapshotId = new Map<string, string>();
  for (const message of messages) {
    if (message.role !== "assistant") continue;
    const writerRunIds = [...assistantIdsByRun].flatMap(([runId, ids]) =>
      ids.size === 1 && ids.has(message.id) ? [runId] : [],
    );
    const finisherRunIds = writerRunIds.filter(
      (runId) =>
        completedAssistantIdsByRun.get(runId)?.has(message.id) &&
        runs?.some((run) => run.id === runId && run.status === "completed"),
    );
    const pausedReplies = writerRunIds.flatMap((runId) => {
      const reply = durableByRun.get(runId);
      return !finisherRunIds.includes(runId) &&
        reply?.role === "assistant" &&
        reply.status === "complete" &&
        durableRunIds(reply).length === 1 &&
        !representedDurableAssistantIds.has(reply.id)
        ? [reply]
        : [];
    });
    const pausedReply = pausedReplies.at(0);
    if (
      finisherRunIds.length === 0 ||
      pausedReplies.length !== 1 ||
      !pausedReply
    ) {
      continue;
    }
    continuedSnapshotIds.add(message.id);
    if (!textOf(message.parts).startsWith(textOf(pausedReply.parts))) {
      durableIdBeforeSnapshotId.set(message.id, pausedReply.id);
    }
  }
  for (const [runId, candidates] of snapshotAssistantsByRun) {
    const durableReply = durableByRun.get(runId);
    const snapshotReply = candidates[0];
    const eventMessageIds = assistantIdsByRun.get(runId);
    const terminalRun = runs?.some(
      (run) =>
        run.id === runId &&
        ["completed", "failed", "cancelled"].includes(run.status),
    );
    const durableMetadata = asRecord(durableReply?.metadata);
    const snapshotText = snapshotReply ? textOf(snapshotReply.parts) : "";
    const durableText =
      durableReply?.role === "assistant" ? textOf(durableReply.parts) : "";
    // A single event-associated message ID is the only safe identity when text diverges.
    if (
      durableReply?.role === "assistant" &&
      durableReply.status === "complete" &&
      durableMetadata?.runId === runId &&
      durableRunIds(durableReply).length === 1 &&
      asRecord(durableMetadata.custom)?.continued !== true &&
      submittedUsersByRun.get(runId)?.role === "user" &&
      terminalRun &&
      candidates.length === 1 &&
      snapshotReply &&
      snapshotReply.id !== durableReply.id &&
      eventMessageIds?.size === 1 &&
      eventMessageIds.has(snapshotReply.id) &&
      snapshotText.length > 0 &&
      durableText.length > 0 &&
      snapshotText !== durableText &&
      !representedDurableAssistantIds.has(durableReply.id) &&
      !continuedSnapshotIds.has(snapshotReply.id)
    ) {
      supersededSnapshotMessageIds.add(snapshotReply.id);
    }
  }
  const rootMessageIdsBySnapshotMessageId = new Map(
    [...rootAssistantProjection.snapshotMessageIdsByRootMessageId].map(
      ([rootId, snapshotId]) => [snapshotId, rootId],
    ),
  );
  const snapshotUserIds = new Set(
    messages.flatMap((message) =>
      message.role === "user" ? [message.id] : [],
    ),
  );
  const representedDurableUserIds = new Set(
    [...submittedUsersByAgentKitMessageId].flatMap(([snapshotId, stored]) =>
      stored && snapshotId !== stored.id && snapshotUserIds.has(snapshotId)
        ? [stored.id]
        : [],
    ),
  );
  const deduplicatedMessages = messages.filter(
    (message) =>
      !(message.role === "user" && representedDurableUserIds.has(message.id)) &&
      !representedDurableAssistantIds.has(message.id) &&
      !supersededSnapshotMessageIds.has(message.id) &&
      !supersededCompletedAssistantIds.has(message.id),
  );

  const representedSubmittedUserIds = new Set<string>();
  const storedUserBySnapshotId = new Map<string, AgentMessage>();
  const unmatchedSnapshotUsers: AgentMessage[] = [];
  const representedAssistantIds = new Set(
    deduplicatedMessages.flatMap((message) =>
      message.role === "assistant" ? [message.id] : [],
    ),
  );
  const snapshotAssistantRunIds = new Set<string>();
  for (const message of deduplicatedMessages) {
    if (
      message.role === "user" &&
      asRecord(message.metadata)?.hideUserMessage !== true
    ) {
      const runId = submittedRunId(message);
      const hasAgentKitMessageId = submittedUsersByAgentKitMessageId.has(
        message.id,
      );
      const represented = hasAgentKitMessageId
        ? submittedUsersByAgentKitMessageId.get(message.id)
        : submittedIds.has(message.id)
          ? durableById.get(message.id)
          : runId
            ? submittedUsersByRun.get(runId)
            : undefined;
      if (represented?.role === "user") {
        representedSubmittedUserIds.add(represented.id);
        storedUserBySnapshotId.set(message.id, represented);
      } else if (!runId) {
        unmatchedSnapshotUsers.push(message);
      }
    } else if (message.role === "assistant") {
      const metadataRunId = asRecord(message.metadata)?.runId;
      const runId =
        typeof metadataRunId === "string"
          ? metadataRunId
          : (snapshotRunIdsByMessageId.get(message.id) ??
            runByAssistantId.get(message.id));
      if (runId) snapshotAssistantRunIds.add(runId);
    }
  }
  const matchedSnapshotUserIds = new Set<string>();
  for (const snapshotUser of unmatchedSnapshotUsers) {
    const candidates = submittedUsers.filter(
      (message) =>
        !representedSubmittedUserIds.has(message.id) &&
        sameSubmittedPrompt(snapshotUser, message),
    );
    if (candidates.length !== 1) continue;
    const stored = candidates[0]!;
    const matchingSnapshots = unmatchedSnapshotUsers.filter(
      (message) =>
        !matchedSnapshotUserIds.has(message.id) &&
        sameSubmittedPrompt(message, stored),
    );
    if (matchingSnapshots.length !== 1) continue;
    representedSubmittedUserIds.add(stored.id);
    matchedSnapshotUserIds.add(snapshotUser.id);
    storedUserBySnapshotId.set(snapshotUser.id, stored);
  }
  // ponytail: only collapse balanced indistinguishable prompt groups; use
  // stable message IDs when the client exposes them for unequal groups.
  for (const snapshotUser of unmatchedSnapshotUsers) {
    if (matchedSnapshotUserIds.has(snapshotUser.id)) continue;
    const candidates = submittedUsers.filter(
      (message) =>
        !representedSubmittedUserIds.has(message.id) &&
        sameSubmittedPrompt(snapshotUser, message),
    );
    if (candidates.length < 2) continue;
    const matchingSnapshots = unmatchedSnapshotUsers.filter(
      (message) =>
        !matchedSnapshotUserIds.has(message.id) &&
        candidates.every((candidate) =>
          sameSubmittedPrompt(message, candidate),
        ),
    );
    if (matchingSnapshots.length !== candidates.length) continue;
    for (const candidate of candidates) {
      representedSubmittedUserIds.add(candidate.id);
    }
    for (const message of matchingSnapshots) {
      matchedSnapshotUserIds.add(message.id);
    }
    for (let index = 0; index < matchingSnapshots.length; index += 1) {
      storedUserBySnapshotId.set(
        matchingSnapshots[index]!.id,
        candidates[index]!,
      );
    }
  }

  const missingMessages: AgentMessage[] = submittedUsers.filter(
    (message) => !representedSubmittedUserIds.has(message.id),
  );
  const completedRunIds = new Set([
    ...(runs ?? [])
      .filter((run) =>
        ["completed", "failed", "cancelled"].includes(run.status),
      )
      .map((run) => run.id),
    ...completedDurableRunIds(durable),
  ]);
  const durableAssistantRunIds = new Set(
    durable.flatMap((message) => {
      const runId = asRecord(message.metadata)?.runId;
      const custom = asRecord(asRecord(message.metadata)?.custom);
      return message.role === "assistant" &&
        ["complete", "error"].includes(message.status ?? "") &&
        custom?.continued !== true &&
        typeof runId === "string"
        ? [runId]
        : [];
    }),
  );
  const recoverableAssistantRunIds = new Set([
    ...completedRunIds,
    ...durableAssistantRunIds,
  ]);
  for (const message of durable) {
    if (
      message.role !== "assistant" ||
      representedDurableAssistantIds.has(message.id) ||
      representedAssistantIds.has(message.id)
    ) {
      continue;
    }
    const runId = asRecord(message.metadata)?.runId;
    if (typeof runId !== "string" || !recoverableAssistantRunIds.has(runId)) {
      continue;
    }
    if (shownByInterruptedRun(message)) continue;
    missingMessages.push(message);
    representedAssistantIds.add(message.id);
  }
  // A restored reply takes the id its run's events name. Under the saved id,
  // nothing ties the run's work, timing or later deltas to the reply.
  const eventIdByRestoredId = new Map<string, string>();
  const shownIds = new Set(deduplicatedMessages.map((message) => message.id));
  for (const message of missingMessages) {
    const runId = asRecord(message.metadata)?.runId;
    if (
      message.role !== "assistant" ||
      typeof runId !== "string" ||
      durableByRun.get(runId) !== message
    ) {
      continue;
    }
    const eventIds = assistantIdsByRun.get(runId);
    const eventId = eventIds?.size === 1 ? [...eventIds][0] : undefined;
    if (!eventId || shownIds.has(eventId) || durableById.has(eventId)) {
      continue;
    }
    eventIdByRestoredId.set(message.id, eventId);
    shownIds.add(eventId);
  }

  const durableIdBySnapshotId = new Map<string, string>();
  for (const [snapshotId, stored] of storedUserBySnapshotId) {
    durableIdBySnapshotId.set(snapshotId, stored.id);
  }
  for (const [snapshotId, rootId] of rootMessageIdsBySnapshotMessageId) {
    durableIdBySnapshotId.set(snapshotId, rootId);
  }
  const projectedMessages = orderMessagesByDurableSequence(
    deduplicatedMessages,
    missingMessages.sort(
      (left, right) =>
        (durableIndexById.get(left.id) ?? 0) -
        (durableIndexById.get(right.id) ?? 0),
    ),
    durable,
    durableIndexById,
    durableIdBySnapshotId,
    durableIdBeforeSnapshotId,
  );
  const reconciledMessages = projectedMessages.map((message) => {
    if (message.role === "user") {
      const stored = storedUserBySnapshotId.get(message.id);
      if (!stored) return message;
      const createdAt = message.createdAt ?? stored.createdAt;
      const reconciled =
        createdAt === message.createdAt
          ? message
          : { ...message, ...(createdAt ? { createdAt } : {}) };
      return withRefusedTurnMetadata(reconciled, stored);
    }
    if (message.role !== "assistant") return message;
    const pausedReplyId = durableIdBeforeSnapshotId.get(message.id);
    const messageRunId = snapshotRunId(message);
    if (
      pausedReplyId &&
      messageRunId &&
      durableByRun.get(messageRunId)?.id === pausedReplyId
    ) {
      return message;
    }
    const representedRootId = rootMessageIdsBySnapshotMessageId.get(message.id);
    const representedRoot = representedRootId
      ? durableById.get(representedRootId)
      : undefined;
    if (representedRoot?.role === "assistant") {
      const parts = mergeStoredAssistantTextParts(
        message.parts,
        representedRoot.parts,
      );
      const terminalStatus =
        representedRoot.status === "complete" ||
        representedRoot.status === "error"
          ? representedRoot.status
          : undefined;
      const createdAt = message.createdAt ?? representedRoot.createdAt;
      if (
        parts !== message.parts ||
        terminalStatus !== undefined ||
        createdAt !== message.createdAt
      ) {
        message = {
          ...message,
          ...(parts !== message.parts ? { parts } : {}),
          ...(createdAt ? { createdAt } : {}),
          ...(terminalStatus ? { status: terminalStatus } : {}),
        };
      }
    }
    const runId = snapshotRunId(message);
    const sameRunRoot = runId ? durableByRun.get(runId) : undefined;
    if (
      sameRunRoot &&
      rootAssistantProjection.snapshotMessageIdsByRootMessageId.has(
        sameRunRoot.id,
      ) &&
      rootAssistantProjection.snapshotMessageIdsByRootMessageId.get(
        sameRunRoot.id,
      ) !== message.id &&
      !durableById.has(message.id)
    ) {
      return message;
    }
    const matched =
      durableById.get(message.id) ??
      (runId ? durableByRun.get(runId) : undefined);
    // An earlier run of a folded reply is completed with the continuation text
    // the page never saw, unless the page saved that continuation as its own
    // message (folding it in would show it twice).
    const folded =
      matched || !runId ? undefined : durableByFoldedRun.get(runId);
    const foldedTerminalRunId = asRecord(folded?.metadata)?.runId;
    const stored =
      matched ??
      (typeof foldedTerminalRunId === "string" &&
      snapshotAssistantRunIds.has(foldedTerminalRunId)
        ? undefined
        : folded);
    if (stored?.role !== "assistant") return message;
    const foldedRunIds = durableRunIds(stored);
    const spansRuns = foldedRunIds.length > 1;
    const foldedGroup = spansRuns
      ? projectedMessages.filter(
          (candidate) =>
            candidate.role === "assistant" &&
            foldedRunIds.includes(snapshotRunId(candidate) ?? ""),
        )
      : [message];
    const isFoldedTerminalProjection =
      !spansRuns || foldedGroup.at(-1) === message;
    const messageMetadata = asRecord(message.metadata);
    const storedMetadata = asRecord(stored.metadata);
    const messageCustom = asRecord(messageMetadata?.custom);
    const storedCustom = asRecord(storedMetadata?.custom);
    const metadata = storedMetadata
      ? {
          ...messageMetadata,
          ...storedMetadata,
          ...(messageCustom || storedCustom
            ? { custom: { ...messageCustom, ...storedCustom } }
            : {}),
        }
      : message.metadata;
    const reconciledParts = isFoldedTerminalProjection
      ? mergeStoredReasoningParts(message.parts, stored.parts)
      : message.parts;
    const reconciled =
      stored === matched
        ? {
            ...message,
            ...(reconciledParts !== message.parts
              ? { parts: reconciledParts }
              : {}),
            ...(stored.status === "complete" || stored.status === "error"
              ? { status: stored.status }
              : {}),
            ...(metadata ? { metadata } : {}),
          }
        : reconciledParts !== message.parts
          ? { ...message, parts: reconciledParts }
          : message;
    const lastPart = reconciled.parts.at(-1);
    if (lastPart && lastPart.type !== "text" && !spansRuns) return reconciled;
    // Only the last message the page saved for a folded reply takes the
    // continuation, and it is measured against everything the page saved.
    if (spansRuns && foldedGroup.at(-1) !== message) return reconciled;
    const currentText = textOf(foldedGroup.flatMap((entry) => entry.parts));
    const storedText = textOf(stored.parts);
    const orderedFoldedRunIds = [
      ...new Set(
        [
          ...(Array.isArray(storedCustom?.foldedRunIds)
            ? storedCustom.foldedRunIds
            : []),
          asRecord(stored.metadata)?.runId,
        ].filter((id): id is string => typeof id === "string"),
      ),
    ];
    const hasEarlierFoldedRun = orderedFoldedRunIds
      .slice(0, -1)
      .some((id) => snapshotAssistantRunIds.has(id));
    if (
      spansRuns &&
      runId === asRecord(stored.metadata)?.runId &&
      !hasEarlierFoldedRun &&
      currentText.length > 0 &&
      storedText.endsWith(currentText) &&
      storedText.length > currentText.length
    ) {
      let replacedText = false;
      const parts = reconciled.parts.map((part) => {
        if (part.type !== "text") return part;
        if (replacedText) return { ...part, text: "" };
        replacedText = true;
        return { ...part, text: storedText };
      });
      if (!replacedText) parts.push({ type: "text", text: storedText });
      return { ...reconciled, parts };
    }
    if (
      !storedText.startsWith(currentText) ||
      storedText.length <= currentText.length
    ) {
      return reconciled;
    }
    const suffix = storedText.slice(currentText.length);
    const parts = [...reconciled.parts];
    if (lastPart?.type === "text") {
      parts[parts.length - 1] = { ...lastPart, text: lastPart.text + suffix };
    } else {
      parts.push({ type: "text", text: suffix });
    }
    return { ...reconciled, parts };
  });
  return reconciledMessages.map((message) => {
    const eventId = eventIdByRestoredId.get(message.id);
    return eventId ? { ...message, id: eventId } : message;
  });
}

function messageStatus(value: unknown): AgentMessage["status"] | undefined {
  const status = asRecord(value)?.type ?? value;
  if (status === "incomplete") return "error";
  if (status === "running") return "streaming";
  return status === "streaming" || status === "complete" || status === "error"
    ? status
    : undefined;
}

function storedQueue(
  value: unknown,
  threadId: string,
  fallbackCreatedAt: string,
): AgentQueuedMessage[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new TypeError("Agent chat queued messages must be an array.");
  }
  return value.map((entry, index) => {
    const queued = asRecord(entry);
    if (
      !queued ||
      typeof queued.id !== "string" ||
      typeof queued.text !== "string"
    ) {
      throw new TypeError(
        `Agent chat queued message ${index} requires string id and text fields.`,
      );
    }
    const attachments = Array.isArray(queued.attachments)
      ? queued.attachments
          .map((part) => messagePart(part))
          .filter(
            (part): part is Extract<AgentMessagePart, { type: "file" }> =>
              part?.type === "file",
          )
      : undefined;
    const requestAttachments =
      queued.requestAttachments === undefined
        ? undefined
        : parseAgentQueuedMessage({
            id: queued.id,
            threadId,
            text: queued.text,
            createdAt: timestamp(queued.createdAt, fallbackCreatedAt),
            requestAttachments: queued.requestAttachments,
          }).requestAttachments;
    const references =
      queued.references === undefined
        ? undefined
        : parseAgentQueuedMessage({
            id: queued.id,
            threadId,
            text: queued.text,
            createdAt: timestamp(queued.createdAt, fallbackCreatedAt),
            references: queued.references,
          }).references;
    return {
      id: queued.id,
      threadId,
      text: queued.text,
      createdAt: timestamp(queued.createdAt, fallbackCreatedAt),
      ...(attachments?.length ? { attachments } : {}),
      ...(requestAttachments?.length ? { requestAttachments } : {}),
      ...(references?.length ? { references } : {}),
      ...(asRecord(queued.metadata)
        ? { metadata: asRecord(queued.metadata)! }
        : {}),
      ...(queued.interruptActiveRun === true
        ? { interruptActiveRun: true }
        : {}),
      ...(queued.delivery === "steering" || queued.delivery === "after_reply"
        ? { delivery: queued.delivery }
        : {}),
      ...(queued.options === undefined
        ? {}
        : {
            options: parseAgentRunOptions(
              queued.options,
              `queuedMessages[${index}].options`,
            ),
          }),
    };
  });
}

function storedRepository(stored: StoredThread): Record<string, unknown> {
  if (stored.threadData === undefined || stored.threadData === "") return {};
  if (typeof stored.threadData !== "string") {
    throw new TypeError("Agent chat threadData must be a JSON string.");
  }
  const parsed = JSON.parse(stored.threadData) as unknown;
  const repository = asRecord(parsed);
  if (!repository) {
    throw new TypeError("Agent chat threadData must contain an object.");
  }
  return repository;
}

function persistedError(value: unknown): AgentError {
  const error = asRecord(value);
  if (typeof error?.code !== "string" || typeof error.message !== "string") {
    throw new TypeError(
      "Agent chat run errors must include a code and message.",
    );
  }
  const persisted: Record<string, unknown> = {
    code: error.code.slice(0, 128),
    message: error.message.slice(0, 2_048),
  };
  if (typeof error.retryable === "boolean") {
    persisted.retryable = error.retryable;
  }
  if (typeof error.correlationId === "string") {
    persisted.correlationId = error.correlationId.slice(0, 128);
  }
  if (
    error.code === "capability_unsupported" ||
    error.code === "capability_unavailable"
  ) {
    persisted.capability =
      typeof error.capability === "string"
        ? error.capability.slice(0, 128)
        : "x-unknown";
    persisted.retryable =
      error.code === "capability_unsupported"
        ? false
        : typeof error.retryable === "boolean"
          ? error.retryable
          : false;
  } else if (error.code === "operation_unsupported") {
    persisted.operation =
      typeof error.operation === "string"
        ? error.operation.slice(0, 128)
        : "unknown";
    persisted.retryable = false;
  } else if (error.code === "protocol_version_unsupported") {
    persisted.supportedVersions = Array.isArray(error.supportedVersions)
      ? error.supportedVersions.filter(isAgentKitProtocolVersion).slice(0, 32)
      : [];
    persisted.receivedVersions = Array.isArray(error.receivedVersions)
      ? error.receivedVersions
          .filter(
            (version): version is number =>
              Number.isSafeInteger(version) && Number(version) > 0,
          )
          .slice(0, 32)
      : [];
    persisted.retryable = false;
  }
  return persisted as unknown as AgentError;
}

function persistedAnnotation(annotation: AgentAnnotation): AgentAnnotation {
  return {
    id: annotation.id,
    kind: annotation.kind,
    label: annotation.label,
    ...(annotation.url ? { url: annotation.url } : {}),
    ...(annotation.start !== undefined ? { start: annotation.start } : {}),
    ...(annotation.end !== undefined ? { end: annotation.end } : {}),
  };
}

function persistedConnectionRequest(
  request: AgentConnectionRequest,
): AgentConnectionRequest {
  return {
    id: request.id,
    provider: request.provider,
    reason: request.reason,
    status: request.status,
    ...(request.appId ? { appId: request.appId } : {}),
    ...(request.detail ? { detail: request.detail } : {}),
    ...(request.source
      ? {
          source: {
            id: request.source.id,
            ...(request.source.kind ? { kind: request.source.kind } : {}),
            ...(request.source.label ? { label: request.source.label } : {}),
            ...(request.source.uri ? { uri: request.source.uri } : {}),
          },
        }
      : {}),
    ...(request.createdAt ? { createdAt: request.createdAt } : {}),
    ...(request.updatedAt ? { updatedAt: request.updatedAt } : {}),
  };
}

const MAX_PERSISTED_DELEGATION_TEXT_CHARS = 2_048;
const MAX_PERSISTED_DELEGATION_METADATA_CHARS = 256;

function persistedDelegationText(text: string | undefined): string | undefined {
  return text ? text.slice(0, MAX_PERSISTED_DELEGATION_TEXT_CHARS) : undefined;
}

function persistedScalarMetadata(
  metadata: Record<string, unknown> | undefined,
): { metadata: Record<string, string | number | boolean> } | undefined {
  if (!metadata) return undefined;
  const scalars = Object.fromEntries(
    Object.entries(metadata).filter(
      ([, value]) =>
        typeof value === "boolean" ||
        (typeof value === "number" && Number.isFinite(value)) ||
        (typeof value === "string" &&
          value.length <= MAX_PERSISTED_DELEGATION_METADATA_CHARS),
    ),
  ) as Record<string, string | number | boolean>;
  return Object.keys(scalars).length > 0 ? { metadata: scalars } : undefined;
}

function persistedReference(
  reference: AgentObjectReference,
): AgentObjectReference {
  return {
    id: reference.id,
    kind: reference.kind,
    label: reference.label,
    ...(reference.uri ? { uri: reference.uri } : {}),
  };
}

/** Readable steps and reply only, never the delegated agent's raw snapshot. */
function persistedSummary(
  summary: AgentMessagePart[] | undefined,
): AgentMessagePart[] | undefined {
  const parts = (summary ?? []).flatMap((part): AgentMessagePart[] =>
    part.type === "text"
      ? [
          {
            type: "text",
            text: part.text.slice(0, MAX_PERSISTED_DELEGATION_TEXT_CHARS),
            ...(part.format ? { format: part.format } : {}),
          },
        ]
      : [],
  );
  return parts.length > 0 ? parts : undefined;
}

function persistedParticipant(agent: AgentParticipant): AgentParticipant {
  const description = persistedDelegationText(agent.description);
  return {
    id: agent.id,
    name: agent.name,
    status: agent.status,
    ...(agent.kind ? { kind: agent.kind } : {}),
    ...(agent.parentAgentId ? { parentAgentId: agent.parentAgentId } : {}),
    ...(agent.activeTaskId ? { activeTaskId: agent.activeTaskId } : {}),
    ...(description ? { description } : {}),
    ...(agent.origin ? { origin: persistedReference(agent.origin) } : {}),
    ...(agent.startedAt ? { startedAt: agent.startedAt } : {}),
    ...(agent.updatedAt ? { updatedAt: agent.updatedAt } : {}),
    ...(agent.completedAt ? { completedAt: agent.completedAt } : {}),
    ...persistedScalarMetadata(agent.metadata),
  };
}

function persistedInteraction(interaction: AgentInteraction): AgentInteraction {
  const detail = persistedDelegationText(interaction.detail);
  return {
    id: interaction.id,
    kind: interaction.kind,
    agentId: interaction.agentId,
    ...(interaction.targetAgentId
      ? { targetAgentId: interaction.targetAgentId }
      : {}),
    ...(interaction.label ? { label: interaction.label } : {}),
    ...(detail ? { detail } : {}),
    ...(interaction.scope ? { scope: interaction.scope } : {}),
    ...(interaction.object
      ? { object: persistedReference(interaction.object) }
      : {}),
    ...(interaction.source
      ? { source: persistedReference(interaction.source) }
      : {}),
    ...(interaction.occurredAt ? { occurredAt: interaction.occurredAt } : {}),
    ...persistedScalarMetadata(interaction.metadata),
  };
}

function persistedDelegatedActivityFields(
  activity: AgentActivity,
): Partial<AgentActivity> {
  if (!activity.agentId) return {};
  const detail = persistedDelegationText(activity.detail);
  const summary = persistedSummary(activity.summary);
  return {
    agentId: activity.agentId,
    ...(detail ? { detail } : {}),
    ...(activity.scope ? { scope: activity.scope } : {}),
    ...(activity.object ? { object: persistedReference(activity.object) } : {}),
    ...(activity.source ? { source: persistedReference(activity.source) } : {}),
    ...(summary ? { summary } : {}),
    ...persistedScalarMetadata(activity.metadata),
  };
}

function persistedTask(task: AgentTask): AgentTask {
  const detail = persistedDelegationText(task.detail);
  const summary = persistedSummary(task.summary);
  return {
    id: task.id,
    title: task.title,
    status: task.status,
    ...(task.kind ? { kind: task.kind } : {}),
    ...(task.parentTaskId ? { parentTaskId: task.parentTaskId } : {}),
    ...(task.assignedAgentId ? { assignedAgentId: task.assignedAgentId } : {}),
    ...(task.runId ? { runId: task.runId } : {}),
    ...(detail ? { detail } : {}),
    ...(task.progress ? { progress: task.progress } : {}),
    ...(task.object ? { object: persistedReference(task.object) } : {}),
    ...(task.source ? { source: persistedReference(task.source) } : {}),
    ...(summary ? { summary } : {}),
    ...(task.createdAt ? { createdAt: task.createdAt } : {}),
    ...(task.updatedAt ? { updatedAt: task.updatedAt } : {}),
    ...(task.completedAt ? { completedAt: task.completedAt } : {}),
    ...persistedScalarMetadata(task.metadata),
  };
}

function persistedAnnotations(
  annotations: AgentAnnotationSnapshot[] = [],
  messageIds: ReadonlySet<string>,
): AgentAnnotationSnapshot[] {
  return annotations.flatMap(({ messageId, annotation }) =>
    messageIds.has(messageId)
      ? [{ messageId, annotation: persistedAnnotation(annotation) }]
      : [],
  );
}

function assistantMessageIdsByRun(
  events: AgentThreadSnapshot["events"],
): Map<string, string> {
  const messageIdsByRun = new Map<string, Set<string>>();
  for (const event of events ?? []) {
    if (
      (event.type !== "message.created" &&
        event.type !== "message.completed") ||
      event.message.role !== "assistant"
    ) {
      continue;
    }
    const messageIds = messageIdsByRun.get(event.runId) ?? new Set<string>();
    messageIds.add(event.message.id);
    messageIdsByRun.set(event.runId, messageIds);
  }
  const uniqueMessageIdsByRun = new Map<string, string>();
  for (const [runId, messageIds] of messageIdsByRun) {
    if (messageIds.size === 1) {
      uniqueMessageIdsByRun.set(runId, [...messageIds][0]!);
    }
  }
  return uniqueMessageIdsByRun;
}

function persistedFileUrl(url?: string): string | undefined {
  // Keep the exact spelling used by persistableFilePart for unique matching.
  if (
    !isPersistableAttachmentUrl(url) ||
    /[\u0000-\u0020\u007f#]/.test(url) ||
    url.endsWith("?")
  )
    return undefined;
  return url;
}

function persistedRetryRequestAttachments(value: unknown): Array<{
  type: "image";
  name: string;
  contentType?: string;
  url: string;
  referenceUrl?: string;
}> {
  if (!Array.isArray(value)) return [];
  return value.flatMap((candidate) => {
    const attachment = asRecord(candidate);
    if (
      attachment?.type !== "image" ||
      typeof attachment.name !== "string" ||
      !attachment.name.trim()
    ) {
      return [];
    }
    const primaryUrl = persistedFileUrl(
      typeof attachment.url === "string" ? attachment.url : undefined,
    );
    const referenceUrl = persistedFileUrl(
      typeof attachment.referenceUrl === "string"
        ? attachment.referenceUrl
        : undefined,
    );
    const url = primaryUrl ?? referenceUrl;
    if (!url) return [];
    const contentType =
      typeof attachment.contentType === "string" &&
      /^image\/[a-z0-9.+-]+$/i.test(attachment.contentType)
        ? attachment.contentType
        : undefined;
    return [
      {
        type: "image",
        name: attachment.name,
        ...(contentType ? { contentType } : {}),
        url,
        ...(referenceUrl && referenceUrl !== url ? { referenceUrl } : {}),
      },
    ];
  });
}

function restoredHistoryEvent(value: unknown, path: string): unknown {
  const event = asRecord(value);
  if (event?.omitFromPersistedHistory !== true) return value;
  try {
    return parseAgentEvent(value, path);
  } catch (error) {
    if (
      !(error instanceof AgentProtocolValidationError) ||
      !Object.keys(event).every(
        (key) =>
          PRIVATE_SNAPSHOT_IDENTITY_FIELDS.has(key) || key === "metadata",
      )
    )
      throw error;
    const field = error.path.startsWith(path + ".")
      ? error.path.slice(path.length + 1)
      : "";
    const missingPayload =
      /^[a-zA-Z]+$/.test(field) &&
      !PRIVATE_SNAPSHOT_IDENTITY_FIELDS.has(field) &&
      !Object.hasOwn(event, field);
    const missingToolDelta =
      error.path === path &&
      event.type === "tool.delta" &&
      !Object.hasOwn(event, "inputTextDelta") &&
      !Object.hasOwn(event, "outputTextDelta");
    if (!missingPayload && !missingToolDelta) throw error;
    if (field === "text") parseAgentEvent({ ...event, text: "" }, path);
    return parseAgentEvent(
      {
        id: event.id,
        threadId: event.threadId,
        runId: event.runId,
        sequence: event.sequence,
        occurredAt: event.occurredAt,
        ...(Object.hasOwn(event, "metadata")
          ? { metadata: event.metadata }
          : {}),
        type: "x-agent-native.persisted-event-omission",
        payload: { sourceType: event.type },
      },
      path,
    );
  }
}

const MAX_PERSISTED_EVENT_OMISSION_RANGE = 256;
const MAX_PERSISTED_EVENT_PREFIX_RANGES = 4_096;

function selectionValue(candidate: unknown): string | undefined {
  if (
    typeof candidate !== "string" ||
    candidate.length === 0 ||
    candidate.length > 256 ||
    /[\u0000-\u001f]/.test(candidate) ||
    /^data:/i.test(candidate.trim())
  ) {
    return undefined;
  }
  return candidate;
}

function persistedHistoryEvents(events: AgentEvent[] = []): AgentEvent[] {
  const persisted: AgentEvent[] = [];
  const seenRuns = new Set<string>();
  let generatedPrefixRanges = 0;
  const lastOmissionByRun = new Map<
    string,
    { index: number; firstSequence: number; lastSequence: number }
  >();
  for (const event of events) {
    if (!seenRuns.has(event.runId)) {
      seenRuns.add(event.runId);
      const prefixRangeCount = Math.ceil(
        Math.max(0, event.sequence - 1) / MAX_PERSISTED_EVENT_OMISSION_RANGE,
      );
      if (
        generatedPrefixRanges + prefixRangeCount >
        MAX_PERSISTED_EVENT_PREFIX_RANGES
      ) {
        throw new RangeError(
          "Agent chat retained history prefix exceeds the supported omission range count.",
        );
      }
      generatedPrefixRanges += prefixRangeCount;
      for (
        let firstSequence = 1;
        firstSequence < event.sequence;
        firstSequence += MAX_PERSISTED_EVENT_OMISSION_RANGE
      ) {
        const lastSequence = Math.min(
          event.sequence - 1,
          firstSequence + MAX_PERSISTED_EVENT_OMISSION_RANGE - 1,
        );
        const index = persisted.length;
        persisted.push({
          id: `persisted-history-prefix:${event.runId}:${firstSequence}`,
          threadId: event.threadId,
          runId: event.runId,
          sequence: firstSequence,
          occurredAt: event.occurredAt,
          type: "x-agent-native.persisted-event-omission-range",
          payload: {
            lastSequence,
            sourceType: "runtime_history_prefix",
          },
        } as AgentEvent);
        lastOmissionByRun.set(event.runId, {
          index,
          firstSequence,
          lastSequence,
        });
      }
    }
    const base = () => {
      return {
        id: event.id,
        threadId: event.threadId,
        runId: event.runId,
        sequence: event.sequence,
        occurredAt: event.occurredAt,
      };
    };
    if (event.type === "run.started") {
      persisted.push({ ...base(), type: event.type });
      lastOmissionByRun.delete(event.runId);
      continue;
    }
    if (event.type === "run.completed" || event.type === "run.cancelled") {
      persisted.push({ ...base(), type: event.type });
      lastOmissionByRun.delete(event.runId);
      continue;
    }
    if (event.type === "run.failed") {
      // A successor still answers the initiating message. Retain only the
      // adapter's bounded message ID, never arbitrary terminal metadata.
      const source =
        event.error.code === EXECUTION_LEASE_LOST_ERROR.code
          ? selectionValue(event.metadata?.["x-agent-native.startMessageId"])
          : undefined;
      persisted.push({
        ...(source
          ? { metadata: { "x-agent-native.startMessageId": source } }
          : {}),
        ...base(),
        type: event.type,
        error: persistedError(event.error),
      });
      lastOmissionByRun.delete(event.runId);
      continue;
    }
    if (event.type === "run.status") {
      persisted.push({ ...base(), type: event.type, status: event.status });
      lastOmissionByRun.delete(event.runId);
      continue;
    }
    if (
      event.type === "x-agent-native.persisted-event-omission" ||
      event.type === "x-agent-native.persisted-event-omission-range"
    ) {
      const index = persisted.length;
      persisted.push(event);
      lastOmissionByRun.set(event.runId, {
        index,
        firstSequence: event.sequence,
        lastSequence: agentEventSequenceEnd(event),
      });
      continue;
    }
    if (
      event.type === "activity.started" ||
      event.type === "activity.updated" ||
      event.type === "activity.completed"
    ) {
      const activity = event.activity;
      persisted.push({
        ...base(),
        type: event.type,
        activity: {
          id: activity.id,
          kind: activity.kind,
          label: activity.label,
          status: activity.status,
          ...(activity.runId ? { runId: activity.runId } : {}),
          ...(activity.agentId ? { agentId: activity.agentId } : {}),
          ...(activity.startedAt ? { startedAt: activity.startedAt } : {}),
          ...(activity.completedAt
            ? { completedAt: activity.completedAt }
            : {}),
          ...persistedDelegatedActivityFields(activity),
        },
      });
      lastOmissionByRun.delete(event.runId);
      continue;
    }
    // Without these, a reloaded chat loses its delegated agents' steps.
    if (
      event.type === "agent.registered" ||
      event.type === "agent.updated" ||
      event.type === "agent.unregistered"
    ) {
      persisted.push({
        ...base(),
        type: event.type,
        agent: persistedParticipant(event.agent),
      });
      lastOmissionByRun.delete(event.runId);
      continue;
    }
    if (event.type === "agent.interaction") {
      persisted.push({
        ...base(),
        type: event.type,
        interaction: persistedInteraction(event.interaction),
      });
      lastOmissionByRun.delete(event.runId);
      continue;
    }
    if (
      event.type === "task.created" ||
      event.type === "task.updated" ||
      event.type === "task.completed"
    ) {
      persisted.push({
        ...base(),
        type: event.type,
        task: persistedTask(event.task),
      });
      lastOmissionByRun.delete(event.runId);
      continue;
    }
    if (
      event.type === "connection.requested" ||
      event.type === "connection.updated"
    ) {
      persisted.push({
        ...base(),
        type: event.type,
        request: persistedConnectionRequest(event.request),
      });
      lastOmissionByRun.delete(event.runId);
      continue;
    }
    // A message the user sent into a running turn is where the run's work
    // before it ends; without it a reload folds that work into the next reply.
    if (event.type === "message.created" && event.message.role === "user") {
      persisted.push({
        ...base(),
        type: event.type,
        message: {
          id: event.message.id,
          role: event.message.role,
          parts: event.message.parts.filter((part) => part.type === "text"),
          ...(event.message.createdAt
            ? { createdAt: event.message.createdAt }
            : {}),
        },
      });
      lastOmissionByRun.delete(event.runId);
      continue;
    }
    if (
      event.type === "message.completed" &&
      event.message.role === "assistant"
    ) {
      persisted.push({
        ...base(),
        type: event.type,
        message: {
          id: event.message.id,
          role: event.message.role,
          parts: event.message.parts.filter((part) => part.type === "text"),
          ...(event.message.createdAt
            ? { createdAt: event.message.createdAt }
            : {}),
          ...(event.message.status ? { status: event.message.status } : {}),
        },
      });
      lastOmissionByRun.delete(event.runId);
      continue;
    }
    const previous = lastOmissionByRun.get(event.runId);
    if (
      previous &&
      event.sequence === previous.lastSequence + 1 &&
      event.sequence - previous.firstSequence + 1 <=
        MAX_PERSISTED_EVENT_OMISSION_RANGE
    ) {
      const omitted = persisted[previous.index];
      if (omitted) {
        persisted[previous.index] = {
          ...omitted,
          type: "x-agent-native.persisted-event-omission-range",
          payload: {
            ...(asRecord("payload" in omitted ? omitted.payload : undefined) ??
              {}),
            lastSequence: event.sequence,
          },
        } as AgentEvent;
      }
      previous.lastSequence = event.sequence;
      continue;
    }
    const index = persisted.length;
    persisted.push({
      ...base(),
      type: "x-agent-native.persisted-event-omission",
      payload: { sourceType: event.type },
    });
    lastOmissionByRun.set(event.runId, {
      index,
      firstSequence: event.sequence,
      lastSequence: event.sequence,
    });
  }
  return persisted;
}

function persistedMessages(messages: AgentMessage[]): AgentMessage[] {
  return messages.map((message) => ({
    id: message.id,
    role: message.role,
    parts: message.parts.flatMap((part): AgentMessagePart[] => {
      if (part.type === "text") {
        return [
          {
            type: "text",
            text: part.text,
            ...(part.format ? { format: part.format } : {}),
          },
        ];
      }
      if (part.type === "citation") {
        return [
          {
            type: "citation",
            title: part.title,
            ...(part.url ? { url: part.url } : {}),
            ...(part.sourceId ? { sourceId: part.sourceId } : {}),
          },
        ];
      }
      if (part.type === "annotation") {
        return [
          {
            type: "annotation",
            annotation: persistedAnnotation(part.annotation),
          },
        ];
      }
      if (part.type === "file") {
        const stored = persistableFilePart(part);
        if (!stored.url && !stored.fileId && !stored.omitted) return [];
        return [
          {
            type: "file",
            name: stored.name,
            ...(stored.mediaType ? { mediaType: stored.mediaType } : {}),
            ...(stored.url ? { url: stored.url } : {}),
            ...(stored.fileId ? { fileId: stored.fileId } : {}),
            ...(stored.omitted ? { omitted: stored.omitted } : {}),
          },
        ];
      }
      return [];
    }),
    ...(message.createdAt ? { createdAt: message.createdAt } : {}),
    ...(message.status ? { status: message.status } : {}),
    ...persistedMessageMetadata(message),
  }));
}

function queuedMessageFileParts(
  queued: AgentQueuedMessage,
): Extract<AgentMessagePart, { type: "file" }>[] {
  const files = (queued.attachments ?? []).map(persistableFilePart);
  const seenUrls = new Set(
    files.flatMap((part) => (part.url ? [part.url] : [])),
  );
  const unmatchedStored = [...files];
  for (const attachment of queued.requestAttachments ?? []) {
    const url =
      persistedFileUrl(attachment.referenceUrl) ??
      persistedFileUrl(attachment.url);
    if (url) {
      if (seenUrls.has(url)) {
        const storedIndex = unmatchedStored.findIndex(
          (part) => part.url === url,
        );
        if (storedIndex >= 0) unmatchedStored.splice(storedIndex, 1);
      } else {
        files.push({
          type: "file",
          name: attachment.name,
          ...(attachment.contentType
            ? { mediaType: attachment.contentType }
            : {}),
          url,
        });
        seenUrls.add(url);
      }
      continue;
    }
    if (!attachment.data) continue;
    const matchIndex = unmatchedStored.findIndex(
      (part) =>
        !part.url &&
        part.name === attachment.name &&
        part.mediaType === attachment.contentType,
    );
    if (matchIndex >= 0) {
      unmatchedStored.splice(matchIndex, 1);
    } else {
      files.push({
        type: "file",
        name: attachment.name,
        ...(attachment.contentType
          ? { mediaType: attachment.contentType }
          : {}),
        omitted: "inline-bytes",
      });
    }
  }
  return files;
}

export function withQueuedMessageHistory(
  messages: AgentMessage[],
  queued: AgentQueuedMessage,
): AgentMessage[] {
  const existing = messages.find((message) => message.id === queued.id);
  const parts = existing ? [...existing.parts] : [];
  if (!parts.some((part) => part.type === "text")) {
    parts.unshift({ type: "text", text: queued.text });
  }
  const unmatchedFiles = parts.filter(
    (part): part is Extract<AgentMessagePart, { type: "file" }> =>
      part.type === "file",
  );
  for (const file of queuedMessageFileParts(queued)) {
    const matchIndex = unmatchedFiles.findIndex((part) =>
      file.url
        ? part.url === file.url
        : !part.url &&
          part.name === file.name &&
          part.mediaType === file.mediaType,
    );
    if (matchIndex >= 0) {
      unmatchedFiles.splice(matchIndex, 1);
    } else {
      parts.push(file);
    }
  }
  const message: AgentMessage = existing
    ? { ...existing, role: "user", parts }
    : {
        id: queued.id,
        role: "user",
        parts,
        createdAt: queued.createdAt,
      };
  return existing
    ? messages.map((candidate) =>
        candidate.id === queued.id ? message : candidate,
      )
    : [...messages, message];
}

function persistedMessageMetadata(
  message: AgentMessage,
): { metadata: Record<string, unknown> } | Record<string, never> {
  const metadata = asRecord(message.metadata);
  const guidedQuestionAnswers =
    message.role === "user"
      ? readAgentKitGuidedAnswers(metadata?.guidedQuestionAnswers)
      : undefined;
  const custom = asRecord(metadata?.custom);
  const answeredRunId = custom?.agentNativeRecoveryOfRunId;
  const refused = custom?.[RUN_NOT_STARTED_METADATA_KEY] === true;
  const refusedCustom = refused
    ? Object.fromEntries(
        REFUSED_TURN_CUSTOM_KEYS.flatMap((key) =>
          custom[key] === undefined ? [] : [[key, custom[key]]],
        ),
      )
    : {};
  const retryRequestAttachments = persistedRetryRequestAttachments(
    custom?.agentNativeRetryRequestAttachments,
  );
  const submittedRunId = selectionValue(custom?.submittedRunId);
  const submittedTurnId = selectionValue(custom?.submittedTurnId);
  const requestImages = custom?.agentNativeRetryRequestAttachments;
  const unavailable =
    custom?.agentNativeRetryAttachmentsUnavailable === true ||
    (requestImages !== undefined &&
      (!Array.isArray(requestImages) ||
        requestImages.length !== retryRequestAttachments.length ||
        requestImages.some((image) => {
          const item = asRecord(image);
          return (
            typeof item?.url !== "string" ||
            !persistedFileUrl(item.url) ||
            (item.referenceUrl !== undefined &&
              (typeof item.referenceUrl !== "string" ||
                !persistedFileUrl(item.referenceUrl)))
          );
        }))) ||
    message.parts.some((part) => {
      if (part.type !== "file") return false;
      const stored = persistableFilePart(part);
      return !stored.url && !stored.fileId && !stored.omitted;
    });
  const keptCustom = {
    ...refusedCustom,
    ...(message.role === "user" && submittedRunId ? { submittedRunId } : {}),
    ...(message.role === "user" && submittedTurnId ? { submittedTurnId } : {}),
    ...(message.role === "user" && unavailable
      ? { agentNativeRetryAttachmentsUnavailable: true }
      : {}),
    ...(typeof answeredRunId === "string" && answeredRunId
      ? { agentNativeRecoveryOfRunId: answeredRunId }
      : {}),
    ...(retryRequestAttachments.length > 0
      ? {
          agentNativeRetryRequestAttachments: retryRequestAttachments,
        }
      : {}),
  };
  const model = selectionValue(metadata?.model);
  const engine = selectionValue(metadata?.engine);
  const effort =
    typeof metadata?.effort === "string" &&
    [
      "auto",
      "none",
      "minimal",
      "low",
      "medium",
      "high",
      "xhigh",
      "max",
    ].includes(metadata.effort)
      ? metadata.effort
      : undefined;
  const requestMode =
    metadata?.requestMode === "act" || metadata?.requestMode === "plan"
      ? metadata.requestMode
      : undefined;
  const kept = {
    ...(refused ? refusedTurnRetryContext(metadata) : {}),
    ...(guidedQuestionAnswers ? { guidedQuestionAnswers } : {}),
    ...(metadata?.hideUserMessage === true ? { hideUserMessage: true } : {}),
    ...(model ? { model } : {}),
    ...(engine ? { engine } : {}),
    ...(effort ? { effort } : {}),
    ...(requestMode ? { requestMode } : {}),
    ...(Object.keys(keptCustom).length > 0 ? { custom: keptCustom } : {}),
  };
  return Object.keys(kept).length > 0 ? { metadata: kept } : {};
}

function mergeStoredAndIncomingMessages(
  stored: AgentMessage[],
  incoming: AgentMessage[],
): AgentMessage[] {
  const messages = new Map(stored.map((message) => [message.id, message]));
  for (const message of incoming) {
    messages.set(message.id, message);
  }
  return [...messages.values()];
}

function mergeLegacyRootMessages(
  snapshotMessages: AgentMessage[],
  legacyMessages: AgentMessage[],
): AgentMessage[] {
  const merged = [...snapshotMessages];
  for (const message of legacyMessages) {
    const createdAt = Date.parse(message.createdAt ?? "");
    const index = merged.findIndex((candidate) => {
      const candidateCreatedAt = Date.parse(candidate.createdAt ?? "");
      return (
        Number.isFinite(createdAt) &&
        Number.isFinite(candidateCreatedAt) &&
        candidateCreatedAt > createdAt
      );
    });
    if (index === -1) merged.push(message);
    else merged.splice(index, 0, message);
  }
  return merged;
}

function mergeStoredAndIncomingToolCalls(
  stored: AgentToolCall[],
  incoming: AgentToolCall[],
): AgentToolCall[] {
  const toolCalls = new Map(stored.map((toolCall) => [toolCall.id, toolCall]));
  for (const toolCall of incoming) {
    toolCalls.set(toolCall.id, toolCall);
  }
  return [...toolCalls.values()];
}

function mergeStoredAndIncomingWidgets(
  stored: AgentWidgetSnapshot[],
  incoming: AgentWidgetSnapshot[],
): AgentWidgetSnapshot[] {
  const widgets = new Map(
    stored.map((snapshot) => [snapshot.widget.id, snapshot]),
  );
  for (const snapshot of incoming) {
    widgets.set(snapshot.widget.id, snapshot);
  }
  return [...widgets.values()];
}

function persistedAgentCallApproval(
  data: Record<string, unknown> | null,
): AgentCallApprovalWidgetData | undefined {
  const agent = data?.agent;
  const id = data?.id;
  const tool = data?.tool;
  const url = data?.url;
  const taskId = data?.taskId;
  const callId = data?.callId;
  return typeof agent === "string" &&
    typeof id === "string" &&
    typeof tool === "string" &&
    typeof url === "string" &&
    typeof taskId === "string" &&
    typeof callId === "string"
    ? { agent, id, tool, url, taskId, callId }
    : undefined;
}

function persistedActionWidgets(
  widgets: AgentWidgetSnapshot[] = [],
  messageIds: ReadonlySet<string>,
): AgentWidgetSnapshot[] {
  return widgets.flatMap(({ messageId, widget }): AgentWidgetSnapshot[] => {
    if (!messageIds.has(messageId)) return [];
    const data = asRecord(widget.data);
    // A peer's approval card has no tool call; it keeps the page to open and
    // the paused task to continue, so it still shows after a reload.
    if (widget.kind === AGENT_CALL_APPROVAL_WIDGET_KIND) {
      const approval = persistedAgentCallApproval(data);
      return approval
        ? [
            {
              messageId,
              widget: { id: widget.id, kind: widget.kind, data: approval },
            },
          ]
        : [];
    }
    if (
      typeof data?.toolCallId !== "string" ||
      typeof data.toolName !== "string"
    ) {
      return [];
    }
    const description = asRecord(widget.metadata)?.description;
    return [
      {
        messageId,
        widget: {
          id: widget.id,
          kind: widget.kind,
          data: { toolCallId: data.toolCallId, toolName: data.toolName },
          ...(widget.title ? { title: widget.title } : {}),
          ...(typeof description === "string"
            ? { metadata: { description } }
            : {}),
        },
      },
    ];
  });
}

function persistedToolCalls(toolCalls: AgentToolCall[] = []): AgentToolCall[] {
  return toolCalls.flatMap((toolCall) => {
    const serialized = JSON.stringify(toolCall);
    if (
      serialized &&
      new TextEncoder().encode(serialized).byteLength <= 64 * 1024
    ) {
      return [JSON.parse(serialized) as AgentToolCall];
    }
    const metadata = asRecord(toolCall.metadata);
    const agentKitSnapshot = asRecord(metadata?.agentKitSnapshot);
    const inputFingerprint =
      toolCall.input === undefined
        ? agentKitSnapshot?.inputFingerprint
        : toolInputFingerprint(toolCall.input);
    const approvalAskId =
      typeof metadata?.approvalAskId === "string" &&
      metadata.approvalAskId.length <= 512
        ? metadata.approvalAskId
        : undefined;
    return [
      {
        id: toolCall.id,
        name: toolCall.name,
        status: toolCall.status,
        ...(toolCall.runId ? { runId: toolCall.runId } : {}),
        ...(toolCall.messageId ? { messageId: toolCall.messageId } : {}),
        metadata: {
          ...(metadata?.approvalPause === true ? { approvalPause: true } : {}),
          ...(metadata?.completedSideEffect === true
            ? { completedSideEffect: true }
            : {}),
          ...(approvalAskId ? { approvalAskId } : {}),
          agentKitSnapshot: {
            toolCallResult: "omitted",
            reason: serialized ? "size_limit" : "not_json",
            ...(typeof inputFingerprint === "string"
              ? { inputFingerprint }
              : {}),
          },
        },
      },
    ];
  });
}

function changedSnapshotEntries<T>(
  incoming: T[],
  previous: unknown,
  getId: (entry: T) => string | undefined,
): T[] {
  const previousById = new Map<string, unknown>();
  for (const entry of Array.isArray(previous) ? previous : []) {
    const id = getId(entry as T);
    if (id) previousById.set(id, entry);
  }
  return incoming.filter((entry) => {
    const id = getId(entry);
    if (!id || !previousById.has(id)) return true;
    return JSON.stringify(previousById.get(id)) !== JSON.stringify(entry);
  });
}

function samePersistedMessageContent(
  left: AgentMessage,
  right: AgentMessage,
): boolean {
  return (
    left.role === right.role &&
    JSON.stringify(left.parts) === JSON.stringify(right.parts) &&
    JSON.stringify(left.status) === JSON.stringify(right.status) &&
    JSON.stringify(left.metadata) === JSON.stringify(right.metadata)
  );
}

function snapshotEntryId(value: unknown): string | undefined {
  const entry = asRecord(value);
  return typeof entry?.id === "string" ? entry.id : undefined;
}

function snapshotWidgetId(value: unknown): string | undefined {
  const entry = asRecord(value);
  const widget = asRecord(entry?.widget);
  return typeof widget?.id === "string" ? widget.id : undefined;
}

function snapshotAnnotationKey(value: unknown): string {
  const entry = asRecord(value);
  const annotation = asRecord(entry?.annotation);
  return typeof annotation?.id === "string"
    ? JSON.stringify(["id", annotation.id])
    : JSON.stringify(["value", value]);
}

function persistedChatJson(
  value: unknown,
  label: string,
  policy: "placeholder" | "reject" = "placeholder",
): string {
  const safe = stripInlineBytes(value, policy);
  assertNoInlineImageBytes(safe, label);
  return JSON.stringify(safe);
}

function threadSnapshotBody(input: {
  stored: StoredThread;
  title?: string;
  snapshotMessages: AgentMessage[];
  agentKit: Record<string, unknown>;
}): string {
  const threadData = persistedChatJson(
    { messages: [], agentKit: input.agentKit },
    "thread snapshot thread_data",
  );
  return persistedChatJson(
    {
      threadData,
      title:
        input.title ??
        (typeof input.stored.title === "string" ? input.stored.title : ""),
      preview:
        typeof input.stored.preview === "string" ? input.stored.preview : "",
      messageCount: input.snapshotMessages.length,
    },
    "thread snapshot request",
  );
}

function storedMessageId(value: unknown): string | undefined {
  const outer = asRecord(value);
  const message = asRecord(outer?.message ?? outer);
  return typeof message?.id === "string" ? message.id : undefined;
}

function storedActionWidgets(value: unknown): {
  toolCalls: AgentToolCall[];
  widgets: AgentWidgetSnapshot[];
} {
  if (!Array.isArray(value)) return { toolCalls: [], widgets: [] };
  const toolCalls: AgentToolCall[] = [];
  const widgets: AgentWidgetSnapshot[] = [];

  for (const [index, entry] of value.entries()) {
    const outer = asRecord(entry);
    const message = asRecord(outer?.message ?? outer);
    if (!message || !Array.isArray(message.content)) continue;
    const messageId =
      typeof message.id === "string"
        ? message.id
        : `repository-message-${index}`;

    for (const value of message.content) {
      const part = asRecord(value);
      const chatUI = asRecord(part?.chatUI);
      if (
        part?.type !== "tool-call" ||
        typeof part.toolCallId !== "string" ||
        typeof part.toolName !== "string" ||
        typeof chatUI?.renderer !== "string" ||
        chatUI.renderer.length === 0 ||
        part.result === undefined
      ) {
        continue;
      }

      const input = asRecord(part.args);
      const toolCall: AgentToolCall = {
        id: part.toolCallId,
        name: part.toolName,
        ...(input ? { input } : {}),
        output: "chatUIResult" in part ? part.chatUIResult : part.result,
        status: part.isError === true ? "failed" : "completed",
        messageId,
      };
      toolCalls.push(toolCall);
      if (part.isError === true) continue;
      const widget: AgentWidgetSnapshot["widget"] = {
        id: `${part.toolCallId}:chat-ui`,
        kind: chatUI.renderer,
        data: { toolCallId: part.toolCallId, toolName: part.toolName },
        ...(typeof chatUI.title === "string" ? { title: chatUI.title } : {}),
        ...(typeof chatUI.description === "string"
          ? { metadata: { description: chatUI.description } }
          : {}),
      };
      widgets.push({ messageId, widget });
    }
  }

  return { toolCalls, widgets };
}

async function responseError(response: Response): Promise<Error> {
  if (response.status === 413) {
    return Object.assign(new Error(CHAT_REQUEST_TOO_LARGE_MESSAGE), {
      code: "http_413",
      status: response.status,
      retryable: false,
    });
  }

  let body: string;
  try {
    body = await response.text();
  } catch (cause) {
    return Object.assign(
      new Error(
        `Agent chat request failed with ${response.status}, and its error body could not be read.`,
        { cause },
      ),
      {
        code: httpErrorCode(response.status),
        status: response.status,
        retryable: isRetryableHttpStatus(response.status),
      },
    );
  }
  let payload: Record<string, unknown> | undefined;
  try {
    payload = asRecord(JSON.parse(body)) ?? undefined;
  } catch {
    payload = undefined;
  }
  const data = asRecord(payload?.data);
  const nestedError = asRecord(payload?.error);
  const nestedMessage =
    typeof payload?.error === "string"
      ? payload.error
      : typeof data?.message === "string"
        ? data.message
        : typeof nestedError?.message === "string"
          ? nestedError.message
          : typeof payload?.message === "string"
            ? payload.message
            : typeof payload?.statusMessage === "string"
              ? payload.statusMessage
              : undefined;
  const explicitRetryable =
    data?.retryable ?? payload?.retryable ?? nestedError?.retryable;
  const activeRunId =
    (typeof data?.activeRunId === "string" ? data.activeRunId : undefined) ||
    (typeof payload?.activeRunId === "string"
      ? payload.activeRunId
      : undefined) ||
    (typeof nestedError?.activeRunId === "string"
      ? nestedError.activeRunId
      : undefined);
  const submittedRunId =
    (typeof data?.submittedRunId === "string"
      ? data.submittedRunId
      : undefined) ||
    (typeof payload?.submittedRunId === "string"
      ? payload.submittedRunId
      : undefined) ||
    (typeof nestedError?.submittedRunId === "string"
      ? nestedError.submittedRunId
      : undefined);
  const code =
    (typeof data?.code === "string" && data.code) ||
    (typeof payload?.code === "string" && payload.code) ||
    (typeof payload?.errorCode === "string" && payload.errorCode) ||
    (typeof nestedError?.code === "string" && nestedError.code) ||
    (response.status === 409 && (activeRunId || submittedRunId)
      ? "run_slot_busy"
      : undefined) ||
    httpErrorCode(response.status);
  const setupState = data?.state ?? payload?.state ?? nestedError?.state;
  const runSlotBusy = response.status === 409 && code === "run_slot_busy";
  const error = runSlotBusy
    ? new AgentKitRunSlotBusyError(
        typeof activeRunId === "string" ? activeRunId : undefined,
        submittedRunId,
      )
    : new Error(
        nestedMessage ??
          (body.trim() || `Agent chat request failed with ${response.status}.`),
      );
  Object.assign(error, {
    ...(nestedMessage ? { message: nestedMessage } : {}),
    code,
    ...(code === AGENT_CHAT_AI_SETUP_REQUIRED_CODE && setupState === "missing"
      ? { state: "missing" }
      : {}),
    status: response.status,
    retryable:
      typeof explicitRetryable === "boolean"
        ? explicitRetryable
        : isRetryableHttpStatus(response.status),
    ...(activeRunId ? { activeRunId } : {}),
    ...(submittedRunId ? { submittedRunId } : {}),
    ...(data?.details === undefined &&
    payload?.details === undefined &&
    nestedError?.details === undefined
      ? {}
      : {
          details: data?.details ?? payload?.details ?? nestedError?.details,
        }),
  });
  return error;
}

function httpErrorCode(status: number): string {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  return `http_${status}`;
}

function isRetryableHttpStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

function throwIfRequestAborted(signal?: AbortSignal): void {
  if (!signal?.aborted) return;
  const error = new Error("The AgentKit request was aborted.");
  error.name = "AbortError";
  throw error;
}

function waitForSnapshotRetry(
  attempt: number,
  signal?: AbortSignal,
): Promise<void> {
  throwIfRequestAborted(signal);
  return new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout>;
    const onAbort = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      const error = new Error("The AgentKit request was aborted.");
      error.name = "AbortError";
      reject(error);
    };
    timer = setTimeout(
      () => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      },
      100 * 2 ** attempt,
    );
    signal?.addEventListener("abort", onAbort, { once: true });
    if (signal?.aborted) onAbort();
  });
}

function snapshotAnnotationConflicts(
  value: unknown,
): SnapshotAnnotationConflict[] {
  const response = asRecord(value);
  if (!response || response.ok !== true) {
    throw new TypeError("Agent chat thread save response must be an object.");
  }
  if (response.annotationConflicts === undefined) return [];
  if (!Array.isArray(response.annotationConflicts)) {
    throw new TypeError("Agent chat annotation conflicts must be an array.");
  }
  return response.annotationConflicts.map((value) => {
    const conflict = asRecord(value);
    if (
      typeof conflict?.messageId !== "string" ||
      (conflict.operation !== "upsert" && conflict.operation !== "remove") ||
      (conflict.annotationId !== undefined &&
        typeof conflict.annotationId !== "string")
    ) {
      throw new TypeError("Agent chat annotation conflict is invalid.");
    }
    return {
      messageId: conflict.messageId,
      ...(typeof conflict.annotationId === "string"
        ? { annotationId: conflict.annotationId }
        : {}),
      operation: conflict.operation,
    };
  });
}

function scopedThreadEndpoint(
  endpoint: string,
  options: CreateAgentNativeAgentKitTransportOptions,
): string {
  if (!options.isolateHistoryByScope) return endpoint;
  const scope = asRecord(options.scope);
  if (typeof scope?.type !== "string" || typeof scope.id !== "string") {
    return endpoint;
  }
  const params = new URLSearchParams();
  appendChatThreadScopeParams(params, {
    type: scope.type,
    id: scope.id,
  } satisfies ChatThreadScope);
  const query = params.toString();
  return query ? `${endpoint}?${query}` : endpoint;
}

export function createAgentNativeAgentKitTransport(
  options: CreateAgentNativeAgentKitTransportOptions = {},
): AgentKitProtocolAdapter {
  const apiUrl = options.apiUrl ?? agentNativePath("/_agent-native/agent-chat");
  const fetcher = options.fetch ?? fetch;
  const now = options.adapter?.now ?? (() => new Date().toISOString());
  const defaultUploads =
    !options.operations?.createUpload &&
    !options.operations?.completeUpload &&
    !options.operations?.cancelUpload
      ? createAgentNativeUploadRuntime({
          url: fileUploadUrlForChatApi(apiUrl),
          fetch: fetcher,
          headers: (threadId) => headers({ sessionId: threadId }),
        })
      : undefined;
  const promotionClaimIds = new Map<string, string>();
  const durableAssistantMessageIdsByRun = new Map<string, string | null>();
  const assistantHistoryMessageIdsByRun = new Map<string, string>();
  const readinessSourcesBySession = new Map<
    string,
    {
      statusUrl: string;
      fetch: typeof fetch;
      headers: () => Promise<Headers>;
    }
  >();
  let transport: AgentKitProtocolAdapter;

  function promotionClaimId(threadId: string, messageId: string): string {
    const key = JSON.stringify([threadId, messageId]);
    let claimId = promotionClaimIds.get(key);
    if (!claimId) {
      const suffix =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      claimId = `queue-claim-${suffix}`;
      promotionClaimIds.set(key, claimId);
    }
    return claimId;
  }

  function clearPromotionClaimId(threadId: string, messageId: string): void {
    promotionClaimIds.delete(JSON.stringify([threadId, messageId]));
  }

  async function assertAiSetupReady(
    input: { engine?: string; threadId?: string },
    _context?: AgentRequestContext,
  ): Promise<void> {
    const sessionId = input.threadId ?? options.threadId;
    const sessionKey = sessionId ?? "";
    let source = readinessSourcesBySession.get(sessionKey);
    if (!source) {
      if (readinessSourcesBySession.size >= MAX_READINESS_SOURCES) {
        const oldestSession = readinessSourcesBySession.keys().next().value;
        if (oldestSession !== undefined) {
          readinessSourcesBySession.delete(oldestSession);
        }
      }
      source = {
        statusUrl: agentEngineStatusUrlForChatApi(apiUrl),
        fetch: fetcher,
        headers: () => headers({ sessionId }),
      };
      readinessSourcesBySession.set(sessionKey, source);
    }
    return requireAgentEngineConfiguredForDispatch({
      engine: input.engine ?? options.engine,
      source,
    });
  }

  async function headers(input: { sessionId?: string } = {}): Promise<Headers> {
    const configured =
      typeof options.headers === "function"
        ? await options.headers({ sessionId: input.sessionId })
        : options.headers;
    return new Headers(configured);
  }

  async function fetchThread(
    threadId: string,
    signal?: AbortSignal,
  ): Promise<StoredThread | null> {
    throwIfRequestAborted(signal);
    const requestHeaders = await headers({ sessionId: threadId });
    requestHeaders.set(AGENT_CHAT_THREAD_ABSENCE_HEADER, "typed");
    throwIfRequestAborted(signal);
    const response = await fetcher(
      scopedThreadEndpoint(
        `${apiUrl}/threads/${encodeURIComponent(threadId)}`,
        options,
      ),
      { headers: requestHeaders, signal },
    );
    throwIfRequestAborted(signal);
    if (response.status === 404) return null;
    if (!response.ok) throw await responseError(response);
    const value = await response.json();
    const record = asRecord(value);
    if (!record) {
      throw new TypeError("Agent chat thread response must be an object.");
    }
    if (record.absent === true) return null;
    return value as StoredThread;
  }

  function projectThread(
    threadId: string,
    stored: StoredThread,
  ): AgentThreadSnapshot {
    const projectedAt = now();
    const createdAt = timestamp(stored.createdAt, projectedAt);
    const updatedAt = timestamp(stored.updatedAt, createdAt);
    const repository = storedRepository(stored);
    const agentKit = asRecord(repository.agentKit);
    const storedMessageProjection = storedMessages(
      repository.messages,
      now,
      options.adapter?.textFormat,
    );
    const queuedMessages = storedQueue(
      repository.queuedMessages,
      threadId,
      updatedAt,
    );
    const agentKitMessages = Array.isArray(agentKit?.messages)
      ? (agentKit.messages.map((value: unknown) => {
          const message = asRecord(value);
          return message && !Object.hasOwn(message, "parts")
            ? { ...message, parts: [] }
            : value;
        }) as AgentMessage[])
      : undefined;
    const agentKitMessageIds = new Set(
      agentKitMessages?.map((message) => message.id) ?? [],
    );
    const legacyRootMessages = storedMessageProjection.filter((message) => {
      if (agentKitMessageIds.has(message.id)) return false;
      const metadata = asRecord(message.metadata);
      const custom = asRecord(metadata?.custom);
      if (
        typeof metadata?.runId === "string" ||
        typeof custom?.submittedRunId === "string" ||
        typeof custom?.agentKitMessageId === "string"
      ) {
        return false;
      }
      return !message.parts.some((part) => {
        if (part.type !== "data") return false;
        const repositoryPart = asRecord(part.data);
        return repositoryPart?.type === "tool-call";
      });
    });
    const mergeAllStoredMessages =
      agentKit?._mergeRootMessages === true || agentKitMessages?.length === 0;
    const messagesWithLegacyRoot =
      agentKitMessages &&
      agentKit?._mergeRootMessages !== true &&
      agentKitMessages.length > 0
        ? mergeLegacyRootMessages(agentKitMessages, legacyRootMessages)
        : undefined;
    const protocolSnapshot = agentKit
      ? parseAgentThreadSnapshot({
          id: threadId,
          title: typeof stored.title === "string" ? stored.title : undefined,
          createdAt,
          updatedAt,
          metadata: asRecord(stored.metadata) ?? undefined,
          messages: agentKitMessages
            ? mergeAllStoredMessages
              ? mergeStoredAndIncomingMessages(
                  storedMessageProjection,
                  agentKitMessages,
                )
              : (messagesWithLegacyRoot ?? agentKitMessages)
            : storedMessageProjection,
          events: Array.isArray(agentKit.events)
            ? agentKit.events.map((value: unknown, index: number) =>
                restoredHistoryEvent(value, `threadSnapshot.events[${index}]`),
              )
            : agentKit.events,
          runs: agentKit.runs,
          activeRunIds: agentKit.activeRunIds,
          suggestions: agentKit.suggestions,
          toolCalls: Array.isArray(agentKit.toolCalls)
            ? agentKit.toolCalls.filter((value: unknown, index: number) => {
                const toolCall = asRecord(value);
                if (
                  toolCall?.omitFromPersistedHistory === true &&
                  !Object.hasOwn(toolCall, "name")
                ) {
                  parseAgentToolCall(
                    { ...toolCall, name: "redacted" },
                    `threadSnapshot.toolCalls[${index}]`,
                  );
                  return false;
                }
                return true;
              })
            : agentKit.toolCalls,
          activities: agentKit.activities,
          widgets: agentKit.widgets,
          annotations: agentKit.annotations,
        })
      : undefined;
    const runSnapshots = projectRunLifecycles(
      protocolSnapshot?.runs,
      stored.runLifecycles,
    );
    const failedRunIds = failedRunIdsWithError(
      runSnapshots ?? protocolSnapshot?.runs,
    );
    const durableMessages = storedMessageProjection.filter(
      (message) => !isRenderedRunNotStartedNotice(message, failedRunIds),
    );
    const protocolMessages = protocolSnapshot?.messages?.filter(
      (message) => !isRenderedRunNotStartedNotice(message, failedRunIds),
    );
    const messages = protocolMessages
      ? reconcileDurableMessages(
          protocolMessages,
          durableMessages,
          protocolSnapshot?.events ?? [],
          runSnapshots ?? protocolSnapshot?.runs,
          protocolSnapshot?.toolCalls ?? [],
        )
      : durableMessages;
    const actionWidgets = storedActionWidgets(repository.messages);
    const canonicalToolCallMessageIds = new Map(
      (protocolSnapshot?.toolCalls ?? []).flatMap((toolCall) =>
        toolCall.messageId ? [[toolCall.id, toolCall.messageId] as const] : [],
      ),
    );
    const embeddedWidgetIds = new Set(
      messages.flatMap((message) =>
        message.parts.flatMap((part) =>
          part.type === "widget" ? [part.widget.id] : [],
        ),
      ),
    );
    const persistedWidgetIds = new Set([
      ...(protocolSnapshot?.widgets ?? []).map(({ widget }) => widget.id),
      ...embeddedWidgetIds,
    ]);
    const messageIds = new Set(messages.map((message) => message.id));
    const reconciledActionWidgets = actionWidgets.widgets.map(
      ({ messageId, widget }) => {
        const toolCallId = asRecord(widget.data)?.toolCallId;
        const canonicalMessageId =
          typeof toolCallId === "string"
            ? canonicalToolCallMessageIds.get(toolCallId)
            : undefined;
        return {
          messageId:
            canonicalMessageId && messageIds.has(canonicalMessageId)
              ? canonicalMessageId
              : messageId,
          widget,
        };
      },
    );
    const widgetMessageIds = new Set(
      reconciledActionWidgets
        .filter(({ widget }) => !persistedWidgetIds.has(widget.id))
        .map(({ messageId }) => messageId),
    );
    for (const message of storedMessageProjection) {
      if (!widgetMessageIds.has(message.id) || messageIds.has(message.id)) {
        continue;
      }
      messages.push({
        ...message,
        parts: message.parts.filter((part) => part.type !== "data"),
      });
      messageIds.add(message.id);
    }
    for (const { messageId, widget } of reconciledActionWidgets) {
      if (!persistedWidgetIds.has(widget.id) && !messageIds.has(messageId)) {
        throw new TypeError(
          `Action widget ${widget.id} references missing message ${messageId}.`,
        );
      }
    }
    const toolCalls = new Map<string, AgentToolCall>(
      (protocolSnapshot?.toolCalls ?? []).map(
        (toolCall): [string, AgentToolCall] => [toolCall.id, toolCall],
      ),
    );
    for (const toolCall of actionWidgets.toolCalls) {
      if (!toolCalls.has(toolCall.id)) toolCalls.set(toolCall.id, toolCall);
    }
    const widgets = new Map<string, AgentWidgetSnapshot>(
      (protocolSnapshot?.widgets ?? []).map(
        (widget): [string, AgentWidgetSnapshot] => [widget.widget.id, widget],
      ),
    );
    for (const widget of reconciledActionWidgets) {
      if (
        !widgets.has(widget.widget.id) &&
        !embeddedWidgetIds.has(widget.widget.id)
      ) {
        widgets.set(widget.widget.id, widget);
      }
    }
    return {
      id: threadId,
      title: typeof stored.title === "string" ? stored.title : undefined,
      createdAt,
      updatedAt,
      metadata: asRecord(stored.metadata) ?? undefined,
      messages,
      queuedMessages,
      ...(protocolSnapshot?.events ? { events: protocolSnapshot.events } : {}),
      ...(runSnapshots ? { runs: runSnapshots } : {}),
      ...(protocolSnapshot?.activeRunIds
        ? { activeRunIds: protocolSnapshot.activeRunIds }
        : {}),
      ...(protocolSnapshot?.suggestions
        ? { suggestions: protocolSnapshot.suggestions }
        : {}),
      ...(protocolSnapshot?.activities
        ? { activities: protocolSnapshot.activities }
        : {}),
      ...(protocolSnapshot?.annotations
        ? { annotations: protocolSnapshot.annotations }
        : {}),
      toolCalls: [...toolCalls.values()],
      widgets: [...widgets.values()],
    };
  }

  async function snapshot(
    threadId: string,
  ): Promise<AgentThreadSnapshot | null> {
    const stored = await fetchThread(threadId);
    return stored ? projectThread(threadId, stored) : null;
  }

  async function activeRunStatus(threadId: string): Promise<ActiveRunStatus> {
    const response = await fetcher(
      `${apiUrl}/runs/active?threadId=${encodeURIComponent(threadId)}`,
      { headers: await headers({ sessionId: threadId }) },
    );
    if (!response.ok) throw await responseError(response);
    const value = asRecord(await response.json());
    if (!value) {
      throw new TypeError("Agent chat active-run response must be an object.");
    }
    return value;
  }

  async function abortRunAtSafeBoundary(
    threadId: string,
    runId: string,
  ): Promise<boolean> {
    const requestHeaders = await headers({ sessionId: threadId });
    requestHeaders.set("content-type", "application/json");
    const response = await fetcher(
      `${apiUrl}/runs/${encodeURIComponent(runId)}/abort`,
      {
        method: "POST",
        headers: requestHeaders,
        body: JSON.stringify({ reason: "user", safeBoundary: true }),
      },
    );
    if (!response.ok) throw await responseError(response);
    const value = asRecord(await response.json());
    if (typeof value?.aborted !== "boolean") {
      throw new TypeError(
        "Agent chat safe-boundary abort response must include aborted.",
      );
    }
    return value.aborted;
  }

  async function activeRunSnapshot(
    threadId: string,
    value: ActiveRunStatus,
  ): Promise<AgentRunSnapshot | null | undefined> {
    const status = value.status;
    if (typeof value.active !== "boolean") return undefined;
    if (status === "unknown") return undefined;
    // An idle thread has no run; a run that just finished keeps its id and
    // status for replay even though it is no longer `active`.
    if (value.active === false && (status === "idle" || !value.runId)) {
      return null;
    }
    if (typeof value.runId !== "string" || !value.runId) {
      throw new TypeError(
        "Agent chat active-run response must include an active run ID.",
      );
    }
    let runStatus: AgentRunSnapshot["status"];
    let error: AgentRunSnapshot["error"];
    const terminalReason =
      typeof value.terminalReason === "string"
        ? value.terminalReason
        : undefined;
    const legacyTruncated =
      status === "truncated" ||
      (["complete", "completed"].includes(String(status)) &&
        terminalReason !== undefined &&
        terminalReason !== "done");
    if (legacyTruncated && value.awaitingRedispatch === true) {
      runStatus = "running";
    } else if (legacyTruncated) {
      runStatus = "failed";
      error = {
        code:
          terminalReason && terminalReason !== "done"
            ? terminalReason.startsWith("error:")
              ? terminalReason.slice("error:".length)
              : terminalReason
            : "run_truncated",
        message:
          terminalReason === "run_timeout"
            ? "The run reached its time limit before completion was confirmed."
            : "The server stopped the run before it confirmed completion.",
        retryable: true,
        ...(terminalReason ? { metadata: { terminalReason } } : {}),
      };
    } else if (status === "complete" || status === "completed") {
      runStatus = "completed";
    } else if (status === "failed" || status === "errored") {
      runStatus = "failed";
      error = {
        code: terminalReason?.startsWith("error:")
          ? terminalReason.slice("error:".length)
          : (terminalReason ?? "run_failed"),
        message:
          terminalReason === "run_timeout"
            ? "The run reached its time limit before completion was confirmed."
            : GENERIC_RUN_FAILURE_MESSAGE,
        ...(terminalReason ? { metadata: { terminalReason } } : {}),
      };
    } else if (status === "aborted") {
      runStatus = runLifecycleStatus("aborted", terminalReason ?? null, null);
      error = runLifecycleError(
        runStatus,
        "aborted",
        null,
        terminalReason ?? null,
        null,
      );
    } else if (status === "cancelled") {
      runStatus = "cancelled";
    } else if (status === "truncated") {
      runStatus = "failed";
      error = {
        code: "run_truncated",
        message: "The server stopped the run before it confirmed completion.",
        retryable: true,
      };
    } else if (
      status === "queued" ||
      status === "running" ||
      status === "awaiting_approval" ||
      status === "awaiting_input"
    ) {
      runStatus = status;
    } else {
      throw new TypeError(
        "Agent chat active-run response has an invalid status.",
      );
    }
    const localRun = await protocolTransport.getRun?.({
      threadId,
      runId: value.runId,
    });
    if (
      localRun?.status === "awaiting_approval" ||
      localRun?.status === "awaiting_input"
    ) {
      // The Core turn can be terminal while the protocol run still owns a
      // pending approval or input request and its resumable event stream.
      runStatus = localRun.status;
      error = undefined;
    }
    return {
      id: localRun?.id ?? value.runId,
      threadId,
      status: runStatus,
      // The durable SSE endpoint replays from its first event when a browser
      // has no saved AgentKit cursor; the protocol adapter rebuilds the log.
      lastSequence: 0,
      ...(error ? { error } : {}),
    };
  }

  async function threadSnapshotWithActiveRun(
    threadId: string,
  ): Promise<AgentThreadSnapshot | null> {
    const stored = await fetchThread(threadId);
    const thread = stored ? projectThread(threadId, stored) : null;
    if (!stored || !thread) return thread;
    const repository = storedRepository(stored);
    const durableMessages = storedMessages(
      repository.messages,
      now,
      options.adapter?.textFormat,
    );
    for (const message of durableMessages) {
      if (message.role !== "assistant") continue;
      const foldedRunIds = durableRunIds(message);
      if (foldedRunIds.length < 2) continue;
      for (const runId of foldedRunIds) {
        const previous = durableAssistantMessageIdsByRun.get(runId);
        durableAssistantMessageIdsByRun.set(
          runId,
          previous === undefined || previous === message.id ? message.id : null,
        );
      }
    }
    for (const [runId, messageId] of assistantMessageIdsByRun(thread.events)) {
      assistantHistoryMessageIdsByRun.set(runId, messageId);
    }
    const assistantMessageIds = new Set(
      thread.messages.flatMap((message) =>
        message.role === "assistant" ? [message.id] : [],
      ),
    );
    // A reply the server saved after the client stopped listening, such as a
    // stopped run's, has no events tying it to its run. Without that link the
    // transcript cannot place the run's end under it.
    const savedReplyIdsByRun = new Map<string, string>();
    for (const message of durableMessages) {
      const runId = asRecord(message.metadata)?.runId;
      if (
        message.role === "assistant" &&
        typeof runId === "string" &&
        assistantMessageIds.has(message.id)
      ) {
        savedReplyIdsByRun.set(runId, message.id);
      }
    }
    const runsWithAssistantHistory = (thread.runs ?? []).map((run) => {
      const activeMessageId =
        run.activeMessageId ??
        assistantHistoryMessageIdsByRun.get(run.id) ??
        (["completed", "failed", "cancelled"].includes(run.status)
          ? savedReplyIdsByRun.get(run.id)
          : undefined);
      return activeMessageId ? { ...run, activeMessageId } : run;
    });
    for (const run of runsWithAssistantHistory) {
      if (
        typeof run.activeMessageId === "string" &&
        assistantMessageIds.has(run.activeMessageId)
      ) {
        assistantHistoryMessageIdsByRun.set(run.id, run.activeMessageId);
      }
    }
    if (options.runtime && !isAgentNativeChatRuntime(options.runtime)) {
      return thread;
    }
    const completedRunIds = completedDurableRunIds(durableMessages);
    const userStoppedRunIds = userStoppedDurableRunIds(durableMessages);
    const durableFailures = durableRunFailures(durableMessages);
    const activeStatus = await activeRunStatus(threadId);
    const activeRun = await activeRunSnapshot(threadId, activeStatus);
    if (activeRun === undefined) return thread;
    let discoveredRun = activeRun;
    if (discoveredRun && !discoveredRun.activeMessageId) {
      const activeMessageId = assistantHistoryMessageIdsByRun.get(
        discoveredRun.id,
      );
      if (activeMessageId) {
        discoveredRun = { ...discoveredRun, activeMessageId };
      }
    }
    const knownActiveRunId =
      discoveredRun &&
      !["completed", "failed", "cancelled"].includes(discoveredRun.status)
        ? discoveredRun.id
        : undefined;
    const submittedTurns = durableSubmittedTurns(durableMessages);
    const replyRunsByTurn = durableReplyRunsByTurn(durableMessages);
    const finishedRunIds = finishedDurableRunIds(
      threadId,
      completedRunIds,
      stored.runLifecycles,
    );
    const carriedOnRunIds = carriedOnDurableRunIds(
      durableMessages,
      finishedRunIds,
    );
    const discoveredTurnId =
      typeof activeStatus.turnId === "string" ? activeStatus.turnId : undefined;
    // The stale-run reaper hands an interrupted turn to a successor run, which
    // then owns the turn's outcome: the server reports it, or it completed a
    // reply. A successor that failed or was stopped leaves the failure showing.
    // A run that carried out an approved action has no prompt of its own, so
    // only the turn's saved reply ties it to the turn.
    const carriedOnByNewerRun = (runId: string) => {
      if (runId === discoveredRun?.id) return false;
      if (carriedOnRunIds.has(runId)) return true;
      const turnId = submittedTurns.get(runId);
      if (discoveredRun && discoveredTurnId !== undefined) {
        if (discoveredTurnId === turnId) return true;
        const replyRunIds = [...(replyRunsByTurn.get(discoveredTurnId) ?? [])];
        if (replyRunIds.includes(runId)) {
          const discoveredIndex = replyRunIds.indexOf(discoveredRun.id);
          return (
            discoveredIndex === -1 ||
            discoveredIndex > replyRunIds.indexOf(runId)
          );
        }
      }
      if (!turnId) return false;
      return [...(replyRunsByTurn.get(turnId) ?? [])].some(
        (id) => id !== runId && finishedRunIds.has(id),
      );
    };
    const completeCarriedOnRun = (run: AgentRunSnapshot): AgentRunSnapshot => {
      if (
        !(
          ["queued", "running"].includes(run.status) ||
          (run.status === "failed" &&
            runOutcomeForCode(run.error?.code) === "interrupted")
        ) ||
        !carriedOnByNewerRun(run.id)
      ) {
        return run;
      }
      const { error: _error, ...attempt } = run;
      return { ...attempt, status: "completed" };
    };
    const runs = runsWithAssistantHistory
      .filter((entry) => entry.id !== discoveredRun?.id)
      .map(completeCarriedOnRun)
      .map((run) => {
        if (
          activeRun === null &&
          run.status === "running" &&
          userStoppedRunIds.has(run.id)
        ) {
          return { ...run, status: "cancelled" as const };
        }
        if (
          activeRun === null &&
          run.status === "running" &&
          completedRunIds.has(run.id)
        ) {
          return { ...run, status: "completed" as const };
        }
        if (
          activeRun !== undefined &&
          run.id !== knownActiveRunId &&
          ![
            "completed",
            "failed",
            "cancelled",
            "awaiting_approval",
            "awaiting_input",
          ].includes(run.status)
        ) {
          return {
            ...run,
            status: "failed" as const,
            error: {
              ...(durableFailures.get(run.id) ?? {
                code: "run_state_unavailable",
                message:
                  "The server no longer reports this run as active, so its final result could not be confirmed.",
                retryable: true,
              }),
            },
          };
        }
        return run;
      });
    if (discoveredRun) runs.push(discoveredRun);
    const activeRunIds =
      discoveredRun &&
      !["completed", "failed", "cancelled"].includes(discoveredRun.status)
        ? [discoveredRun.id]
        : activeRun === null
          ? runs
              .filter((run) =>
                ["awaiting_approval", "awaiting_input"].includes(run.status),
              )
              .map((run) => run.id)
          : [];
    const renderedDurableFailures = new Map<string, AgentError>();
    const authoritativeRuns = (
      projectRunLifecycles(
        runs,
        stored.runLifecycles,
        discoveredRun ?? undefined,
      ) ?? runs
    ).map((entry) => {
      // The server's record of an interrupted run does not say that a newer
      // run finished its turn.
      const run = completeCarriedOnRun(entry);
      const failure = durableFailures.get(run.id);
      if (run.status !== "failed" || !failure) return run;
      renderedDurableFailures.set(run.id, failure);
      return { ...run, error: mergeRunErrors(run.error, failure) ?? failure };
    });

    let threadMessages = thread.messages;
    let replayedEvents: AgentEvent[] | undefined;
    if (
      discoveredRun &&
      ["completed", "failed", "cancelled"].includes(discoveredRun.status) &&
      durableMessages.some(
        (message) =>
          message.role === "user" &&
          asRecord(asRecord(message.metadata)?.custom)?.submittedRunId ===
            discoveredRun.id,
      ) &&
      ![...durableMessages, ...thread.messages].some(
        (message) =>
          message.role === "assistant" &&
          isSettledReply(message) &&
          (durableRunIds(message).includes(discoveredRun.id) ||
            message.id === discoveredRun.activeMessageId),
      )
    ) {
      const replayEvents = await protocolTransport.replayTerminalRun({
        threadId,
        runId: discoveredRun.id,
        signal: AbortSignal.timeout(10_000),
      });
      const replay = replayEvents.reduce(
        reduceAgentEvent,
        createAgentThreadState(threadId),
      );
      if (replay.runs[discoveredRun.id]?.status !== discoveredRun.status) {
        throw new Error(
          `Could not replay the terminal run ${discoveredRun.id}: ${replay.runs[discoveredRun.id]?.status} vs ${discoveredRun.status}.`,
        );
      }
      threadMessages = [
        ...thread.messages.filter(
          (message) =>
            message.role !== "assistant" ||
            message.status !== "streaming" ||
            !(
              durableRunIds(message).includes(discoveredRun.id) ||
              message.id === discoveredRun.activeMessageId
            ),
        ),
        ...replay.messages,
      ];
      replayedEvents = [
        ...(thread.events ?? []).filter(
          (event) => event.runId !== discoveredRun.id,
        ),
        ...replayEvents,
      ];
    }
    const failedRunIds = failedRunIdsWithError(authoritativeRuns);
    const messages = reconcileDurableMessages(
      threadMessages,
      durableMessages.filter(
        (message) => !isRenderedRunNotStartedNotice(message, failedRunIds),
      ),
      replayedEvents ?? thread.events,
      authoritativeRuns,
      thread.toolCalls,
    ).map((message) =>
      removeRenderedRunError(message, renderedDurableFailures),
    );
    const replayFromStart = [
      "running",
      "awaiting_approval",
      "awaiting_input",
    ].includes(discoveredRun?.status ?? "");
    const replayedMessageIds = new Set<string>();
    for (const event of thread.events ?? []) {
      if (
        event.runId === discoveredRun?.id &&
        (event.type === "message.created" ||
          event.type === "message.completed") &&
        event.message.role === "assistant"
      ) {
        replayedMessageIds.add(event.message.id);
      }
    }
    const messagesForReplay = replayFromStart
      ? messages.filter((message) => {
          if (message.role !== "assistant") return true;
          return !(
            durableRunIds(message).includes(discoveredRun?.id ?? "") ||
            replayedMessageIds.has(message.id) ||
            (message.status === "streaming" &&
              typeof asRecord(message.metadata)?.runId !== "string")
          );
        })
      : messages;
    const eventsForReplay =
      replayFromStart && discoveredRun
        ? (replayedEvents ?? thread.events)?.filter(
            (event) => event.runId !== discoveredRun.id,
          )
        : replayedEvents;
    return {
      ...thread,
      // Replay starts at sequence zero, so rebuild an active assistant instead
      // of appending the same prefix to its persisted partial projection.
      messages: messagesForReplay,
      ...(eventsForReplay ? { events: eventsForReplay } : {}),
      runs: authoritativeRuns,
      activeRunIds,
    };
  }

  async function persistThreadSnapshot(
    input: {
      threadId: string;
      snapshot: AgentThreadSnapshot;
    },
    context?: AgentRequestContext,
  ): Promise<void> {
    const signal = context?.signal;
    throwIfRequestAborted(signal);
    let stored = await fetchThread(input.threadId, signal);
    let createdByAnotherRequest = false;
    if (!stored) {
      const requestHeaders = await headers({ sessionId: input.threadId });
      throwIfRequestAborted(signal);
      requestHeaders.set("content-type", "application/json");
      const response = await fetcher(
        scopedThreadEndpoint(`${apiUrl}/threads`, options),
        {
          method: "POST",
          headers: requestHeaders,
          body: JSON.stringify({
            id: input.threadId,
            title: input.snapshot.title ?? "",
          }),
          signal,
        },
      );
      throwIfRequestAborted(signal);
      if (response.status === 409) {
        const racedThread = await fetchThread(input.threadId, signal);
        if (!racedThread) throw await responseError(response);
        stored = racedThread;
        createdByAnotherRequest = true;
      } else {
        if (!response.ok) throw await responseError(response);
        const value = await response.json();
        if (!asRecord(value)) {
          throw new TypeError("Agent chat thread response must be an object.");
        }
        stored = value as StoredThread;
      }
    }
    const repository = storedRepository(stored);
    const previousAgentKit = asRecord(repository.agentKit) ?? {};
    const storedSnapshot = createdByAnotherRequest
      ? projectThread(input.threadId, stored)
      : null;
    const snapshotMessages = storedSnapshot
      ? mergeStoredAndIncomingMessages(
          mergeStoredAndIncomingMessages(
            storedSnapshot.messages,
            storedMessages(
              repository.messages,
              now,
              options.adapter?.textFormat,
            ),
          ),
          input.snapshot.messages,
        )
      : input.snapshot.messages;
    const snapshotToolCalls = storedSnapshot
      ? mergeStoredAndIncomingToolCalls(
          storedSnapshot.toolCalls ?? [],
          input.snapshot.toolCalls ?? [],
        )
      : input.snapshot.toolCalls;
    const snapshotWidgets = createdByAnotherRequest
      ? mergeStoredAndIncomingWidgets(
          Array.isArray(previousAgentKit.widgets)
            ? (previousAgentKit.widgets as AgentWidgetSnapshot[])
            : [],
          input.snapshot.widgets ?? [],
        )
      : input.snapshot.widgets;
    const compactEvents = persistedHistoryEvents(input.snapshot.events);
    const runsById = new Map<string, unknown>();
    const previousRuns = Array.isArray(previousAgentKit.runs)
      ? previousAgentKit.runs
      : [];
    for (const run of [...previousRuns, ...(input.snapshot.runs ?? [])]) {
      const record = asRecord(run);
      if (typeof record?.id === "string") runsById.set(record.id, run);
    }
    const snapshotMessageIds = new Set(
      snapshotMessages.map((message) => message.id),
    );
    const previousAgentKitMessageIds = new Set(
      (Array.isArray(previousAgentKit.messages)
        ? previousAgentKit.messages
        : []
      ).flatMap((message) => {
        const id = snapshotEntryId(message);
        return id ? [id] : [];
      }),
    );
    const topLevelMessageProjections = new Map(
      persistedMessages(
        Array.isArray(repository.messages)
          ? storedMessages(
              repository.messages,
              now,
              options.adapter?.textFormat,
            )
          : [],
      ).map((message) => [message.id, message]),
    );
    const persistedSnapshotMessages = persistedMessages(snapshotMessages);
    const changedMessages = changedSnapshotEntries(
      persistedSnapshotMessages,
      previousAgentKit.messages,
      snapshotEntryId,
    ).filter((message) => {
      if (previousAgentKitMessageIds.has(message.id)) return true;
      const topLevelMessage = topLevelMessageProjections.get(message.id);
      return (
        !topLevelMessage ||
        !samePersistedMessageContent(topLevelMessage, message)
      );
    });
    const mergeRootMessages =
      previousAgentKit._mergeRootMessages === true ||
      persistedSnapshotMessages.some((message) => {
        const topLevelMessage = topLevelMessageProjections.get(message.id);
        return (
          !previousAgentKitMessageIds.has(message.id) &&
          topLevelMessage !== undefined &&
          samePersistedMessageContent(topLevelMessage, message)
        );
      });
    const changedWidgets = changedSnapshotEntries(
      persistedActionWidgets(snapshotWidgets, snapshotMessageIds),
      previousAgentKit.widgets,
      snapshotWidgetId,
    );
    const changedToolCalls = changedSnapshotEntries(
      persistedToolCalls(snapshotToolCalls),
      previousAgentKit.toolCalls,
      snapshotEntryId,
    );
    const previousEventsByRun = new Map<string, unknown[]>();
    for (const event of Array.isArray(previousAgentKit.events)
      ? previousAgentKit.events
      : []) {
      const runId = asRecord(event)?.runId;
      if (typeof runId !== "string") continue;
      const events = previousEventsByRun.get(runId);
      if (events) events.push(event);
      else previousEventsByRun.set(runId, [event]);
    }
    const incomingEventsByRun = new Map<string, AgentEvent[]>();
    for (const event of compactEvents) {
      const events = incomingEventsByRun.get(event.runId);
      if (events) events.push(event);
      else incomingEventsByRun.set(event.runId, [event]);
    }
    const changedEventRunIds = new Set<string>();
    for (const [runId, events] of incomingEventsByRun) {
      if (
        JSON.stringify(previousEventsByRun.get(runId) ?? []) ===
        JSON.stringify(events)
      ) {
        continue;
      }
      changedEventRunIds.add(runId);
    }
    const changedEvents = compactEvents.filter((event) =>
      changedEventRunIds.has(event.runId),
    );
    const eventRunLastSequenceById = new Map<string, number>();
    for (const event of input.snapshot.events ?? []) {
      const previousSequence = eventRunLastSequenceById.get(event.runId) ?? 0;
      const sequenceEnd = agentEventSequenceEnd(event);
      if (Number.isSafeInteger(sequenceEnd)) {
        eventRunLastSequenceById.set(
          event.runId,
          Math.max(previousSequence, sequenceEnd),
        );
      }
    }
    const changedEventsByRun = new Map<string, AgentEvent[]>();
    for (const event of changedEvents) {
      const runEvents = changedEventsByRun.get(event.runId);
      if (runEvents) runEvents.push(event);
      else changedEventsByRun.set(event.runId, [event]);
    }
    const eventRunSnapshotBatches = new Map<
      string,
      {
        runId: string;
        snapshotId: string;
        lastSequence: number;
        expectedEventCount: number;
      }
    >();
    for (const [runId, events] of changedEventsByRun) {
      const lastSequence = eventRunLastSequenceById.get(runId) ?? events.length;
      const snapshotId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      eventRunSnapshotBatches.set(runId, {
        runId,
        snapshotId,
        lastSequence,
        expectedEventCount: new Set(events.map((event) => event.id)).size,
      });
    }
    const lastChangedEventIndexByRun = new Map<string, number>();
    changedEvents.forEach((event, index) => {
      lastChangedEventIndexByRun.set(event.runId, index);
    });
    const changedEventUpdates = changedEvents.map((event, index) => {
      return {
        key: "events",
        entry: event,
        eventRunSnapshotBatch: eventRunSnapshotBatches.get(event.runId),
        completesEventRunSnapshot:
          lastChangedEventIndexByRun.get(event.runId) === index,
      };
    });
    const persistedRuns = [...runsById.values()].map((run) => {
      const record = asRecord(run);
      return record && record.error !== undefined
        ? { ...record, error: persistedError(record.error) }
        : run;
    });
    const changedRuns = changedSnapshotEntries(
      persistedRuns,
      previousAgentKit.runs,
      snapshotEntryId,
    );
    const latestRun = latestSnapshotRunRecord(persistedRuns);
    const latestRunId = latestRun?.id;
    const previousLatestRun = latestSnapshotRunRecord(previousAgentKit.runs);
    const latestRunSequence =
      typeof latestRun?.lastSequence === "number" &&
      Number.isSafeInteger(latestRun.lastSequence) &&
      latestRun.lastSequence >= 0
        ? latestRun.lastSequence
        : undefined;
    const previousLatestRunSequence =
      typeof previousLatestRun?.lastSequence === "number" &&
      Number.isSafeInteger(previousLatestRun.lastSequence) &&
      previousLatestRun.lastSequence >= 0
        ? previousLatestRun.lastSequence
        : undefined;
    const latestRunIsNew = latestRun?.id !== previousLatestRun?.id;
    const latestRunJustCompleted =
      latestRun?.id === previousLatestRun?.id &&
      previousLatestRun?.status !== "completed" &&
      latestRunSequence !== undefined &&
      previousLatestRunSequence !== undefined &&
      latestRunSequence >= previousLatestRunSequence;
    const latestRunSuggestionsChanged =
      input.snapshot.suggestions !== undefined &&
      JSON.stringify(input.snapshot.suggestions) !==
        JSON.stringify(previousAgentKit.suggestions);
    const shouldPersistLatestRunSuggestions =
      latestRun?.status === "completed" &&
      (latestRunIsNew ||
        latestRunJustCompleted ||
        (latestRunSuggestionsChanged &&
          latestRunSequence !== undefined &&
          previousLatestRunSequence !== undefined &&
          latestRunSequence > previousLatestRunSequence));
    const annotations =
      input.snapshot.annotations ??
      (Array.isArray(previousAgentKit.annotations)
        ? (previousAgentKit.annotations as AgentAnnotationSnapshot[])
        : []);
    const persistedSnapshotAnnotations = persistedAnnotations(
      annotations,
      snapshotMessageIds,
    );
    const previousAnnotationsByMessage = new Map<string, unknown[]>();
    for (const annotation of Array.isArray(previousAgentKit.annotations)
      ? previousAgentKit.annotations
      : []) {
      const messageId = asRecord(annotation)?.messageId;
      if (typeof messageId !== "string") continue;
      const messageAnnotations = previousAnnotationsByMessage.get(messageId);
      if (messageAnnotations) messageAnnotations.push(annotation);
      else previousAnnotationsByMessage.set(messageId, [annotation]);
    }
    const incomingAnnotationsByMessage = new Map<
      string,
      AgentAnnotationSnapshot[]
    >();
    for (const annotation of persistedSnapshotAnnotations) {
      const messageAnnotations = incomingAnnotationsByMessage.get(
        annotation.messageId,
      );
      if (messageAnnotations) messageAnnotations.push(annotation);
      else incomingAnnotationsByMessage.set(annotation.messageId, [annotation]);
    }
    const annotationMessageIdsToReplace: Array<{
      messageId: string;
      annotationsToRemove: Array<{ key: string; baseline: unknown }>;
    }> = [];
    const changedAnnotations: Array<{
      entry: AgentAnnotationSnapshot;
      baseline: unknown | null;
    }> = [];
    const annotationMessageIds = new Set([
      ...previousAnnotationsByMessage.keys(),
      ...incomingAnnotationsByMessage.keys(),
    ]);
    for (const messageId of annotationMessageIds) {
      const previous = previousAnnotationsByMessage.get(messageId) ?? [];
      const incoming = incomingAnnotationsByMessage.get(messageId) ?? [];
      const previousByKey = new Map(
        previous.map((annotation) => [
          snapshotAnnotationKey(annotation),
          annotation,
        ]),
      );
      const incomingKeys = new Set(incoming.map(snapshotAnnotationKey));
      const annotationsToRemove = previous.flatMap((annotation) => {
        const key = snapshotAnnotationKey(annotation);
        return incomingKeys.has(key) ? [] : [{ key, baseline: annotation }];
      });
      const changedIncoming = incoming.flatMap((annotation) => {
        const previousAnnotation = previousByKey.get(
          snapshotAnnotationKey(annotation),
        );
        if (
          previousAnnotation !== undefined &&
          JSON.stringify(previousAnnotation) === JSON.stringify(annotation)
        ) {
          return [];
        }
        return [
          {
            entry: annotation,
            baseline: previousAnnotation ?? null,
          },
        ];
      });
      if (annotationsToRemove.length === 0 && changedIncoming.length === 0) {
        continue;
      }
      if (annotationsToRemove.length > 0) {
        let removals: typeof annotationsToRemove = [];
        for (const removal of annotationsToRemove) {
          const candidate = {
            messageId,
            annotationsToRemove: [...removals, removal],
          };
          if (
            new TextEncoder().encode(JSON.stringify(candidate)).byteLength <=
            MAX_THREAD_SNAPSHOT_ANNOTATION_REPLACEMENT_BYTES
          ) {
            removals.push(removal);
            continue;
          }
          if (removals.length === 0) {
            throw new RangeError(
              "An annotation removal exceeds the persistence request size limit.",
            );
          }
          annotationMessageIdsToReplace.push({
            messageId,
            annotationsToRemove: removals,
          });
          removals = [removal];
          const singleRemoval = { messageId, annotationsToRemove: removals };
          if (
            new TextEncoder().encode(JSON.stringify(singleRemoval)).byteLength >
            MAX_THREAD_SNAPSHOT_ANNOTATION_REPLACEMENT_BYTES
          ) {
            throw new RangeError(
              "An annotation removal exceeds the persistence request size limit.",
            );
          }
        }
        if (removals.length > 0) {
          annotationMessageIdsToReplace.push({
            messageId,
            annotationsToRemove: removals,
          });
        }
      }
      changedAnnotations.push(...changedIncoming);
    }
    type SnapshotUpdate = {
      key: string;
      entry: unknown;
      eventRunSnapshotBatch?: {
        runId: string;
        snapshotId: string;
        lastSequence: number;
        expectedEventCount: number;
      };
      completesEventRunSnapshot?: boolean;
      includeSuggestions?: boolean;
    };
    const updates: SnapshotUpdate[] = [
      ...changedMessages.map((entry) => ({ key: "messages", entry })),
      ...changedWidgets.map((entry) => ({ key: "widgets", entry })),
      ...changedToolCalls.map((entry) => ({ key: "toolCalls", entry })),
      ...changedEventUpdates,
      ...changedAnnotations.map((entry) => ({
        key: "annotationUpserts",
        entry,
      })),
      ...annotationMessageIdsToReplace.map((entry) => ({
        key: "annotationMessageIdsToReplace",
        entry,
      })),
      ...changedRuns.map((entry) => ({
        key: "runs",
        entry,
        ...(shouldPersistLatestRunSuggestions &&
        asRecord(entry)?.id === latestRunId
          ? { includeSuggestions: true }
          : {}),
      })),
    ];
    const fixedAgentKit = {
      _snapshotDelta: true,
      ...(mergeRootMessages ? { _mergeRootMessages: true } : {}),
      messages: [],
      widgets: [],
      toolCalls: [],
      events: [],
      eventRunSnapshotBatches: [],
      annotationMessageIdsToReplace: [],
      annotations: [],
      annotationUpserts: [],
      runs: [],
    };
    const requestHeaders = await headers({ sessionId: input.threadId });
    requestHeaders.set("content-type", "application/json");
    const bodyFor = (entries: typeof updates) => {
      const agentKit: Record<string, unknown> = { ...fixedAgentKit };
      for (const key of [
        "messages",
        "widgets",
        "toolCalls",
        "events",
        "eventRunSnapshotBatches",
        "annotationMessageIdsToReplace",
        "annotations",
        "annotationUpserts",
        "runs",
      ]) {
        agentKit[key] = [];
      }
      const eventSnapshotBatchRunIds = new Set<string>();
      const completedEventRunIds = new Set(
        entries.flatMap((update) =>
          update.key === "events" &&
          update.completesEventRunSnapshot &&
          update.eventRunSnapshotBatch
            ? [update.eventRunSnapshotBatch.runId]
            : [],
        ),
      );
      for (const {
        key,
        entry,
        eventRunSnapshotBatch,
        includeSuggestions,
      } of entries) {
        if (key === "events") {
          (agentKit.events as unknown[]).push(entry);
          if (
            eventRunSnapshotBatch &&
            !eventSnapshotBatchRunIds.has(eventRunSnapshotBatch.runId)
          ) {
            eventSnapshotBatchRunIds.add(eventRunSnapshotBatch.runId);
            (agentKit.eventRunSnapshotBatches as unknown[]).push({
              ...eventRunSnapshotBatch,
              complete: completedEventRunIds.has(eventRunSnapshotBatch.runId),
            });
          }
          continue;
        }
        if (key === "runs") {
          (agentKit.runs as unknown[]).push(entry);
          if (includeSuggestions && input.snapshot.suggestions !== undefined) {
            agentKit.suggestions = input.snapshot.suggestions;
          }
        } else {
          (agentKit[key] as unknown[]).push(entry);
        }
      }
      return threadSnapshotBody({
        stored,
        title: input.snapshot.title,
        snapshotMessages,
        agentKit,
      });
    };
    const chunks: Array<typeof updates> = [];
    let chunk: typeof updates = [];
    const encoder = new TextEncoder();
    const baseBodyBytes = encoder.encode(bodyFor([])).byteLength;
    let chunkBytes = baseBodyBytes;
    const chunkKeyCounts = new Map<string, number>();
    for (const update of updates) {
      const duplicateAnnotationRemoval =
        update.key === "annotationMessageIdsToReplace" &&
        chunk.some(
          (entry) =>
            entry.key === "annotationMessageIdsToReplace" &&
            asRecord(entry.entry)?.messageId ===
              asRecord(update.entry)?.messageId,
        );
      if (duplicateAnnotationRemoval) {
        chunks.push(chunk);
        chunk = [];
        chunkBytes = baseBodyBytes;
        chunkKeyCounts.clear();
      }
      const entryBytes =
        encoder.encode(bodyFor([update])).byteLength - baseBodyBytes;
      const addition = entryBytes + (chunkKeyCounts.has(update.key) ? 1 : 0);
      if (chunkBytes + addition > MAX_THREAD_SNAPSHOT_REQUEST_BYTES) {
        if (chunk.length === 0) {
          throw new RangeError(
            "An Agent chat snapshot entry exceeds the persistence request size limit.",
          );
        }
        chunks.push(chunk);
        chunk = [];
        chunkBytes = baseBodyBytes;
        chunkKeyCounts.clear();
      }
      const firstEntryBytes =
        entryBytes + (chunkKeyCounts.has(update.key) ? 1 : 0);
      if (chunkBytes + firstEntryBytes > MAX_THREAD_SNAPSHOT_REQUEST_BYTES) {
        throw new RangeError(
          "An Agent chat snapshot entry exceeds the persistence request size limit.",
        );
      }
      chunk.push(update);
      chunkBytes += firstEntryBytes;
      chunkKeyCounts.set(update.key, (chunkKeyCounts.get(update.key) ?? 0) + 1);
    }
    if (chunk.length > 0 || chunks.length === 0) chunks.push(chunk);

    const threadUrl = scopedThreadEndpoint(
      apiUrl + "/threads/" + encodeURIComponent(input.threadId),
      options,
    );
    const persistChunk = async (
      entries: typeof updates,
    ): Promise<SnapshotAnnotationConflict[]> => {
      throwIfRequestAborted(signal);
      const body = bodyFor(entries);
      if (encoder.encode(body).byteLength > MAX_THREAD_SNAPSHOT_REQUEST_BYTES) {
        if (entries.length > 1) {
          const middle = Math.floor(entries.length / 2);
          return [
            ...(await persistChunk(entries.slice(0, middle))),
            ...(await persistChunk(entries.slice(middle))),
          ];
        }
        throw new RangeError(
          "An Agent chat snapshot entry exceeds the persistence request size limit.",
        );
      }
      for (let attempt = 0; ; attempt += 1) {
        const retryAfterReadFailure = async (error: unknown) => {
          if (
            asRecord(error)?.name === "AbortError" ||
            attempt >= MAX_THREAD_SNAPSHOT_RETRIES
          ) {
            throw error;
          }
          await waitForSnapshotRetry(attempt, signal);
        };
        throwIfRequestAborted(signal);
        let response: Response | undefined = undefined;
        try {
          response = await fetcher(threadUrl, {
            method: "PUT",
            headers: requestHeaders,
            body,
            signal,
          });
          throwIfRequestAborted(signal);
        } catch (error) {
          await retryAfterReadFailure(error);
          continue;
        }
        if (response.status === 413 && entries.length > 1) {
          const middle = Math.floor(entries.length / 2);
          return [
            ...(await persistChunk(entries.slice(0, middle))),
            ...(await persistChunk(entries.slice(middle))),
          ];
        }
        if (!response.ok) {
          let error: Error;
          try {
            error = await responseError(response);
          } catch (readError) {
            await retryAfterReadFailure(readError);
            continue;
          }
          throwIfRequestAborted(signal);
          if (
            asRecord(error)?.retryable !== true ||
            attempt >= MAX_THREAD_SNAPSHOT_RETRIES
          ) {
            throw error;
          }
          await waitForSnapshotRetry(attempt, signal);
          continue;
        }
        try {
          const result = snapshotAnnotationConflicts(await response.json());
          throwIfRequestAborted(signal);
          return result;
        } catch (readError) {
          await retryAfterReadFailure(readError);
        }
      }
    };
    const annotationConflicts = new Map<string, SnapshotAnnotationConflict>();
    for (const entries of chunks) {
      throwIfRequestAborted(signal);
      for (const conflict of await persistChunk(entries)) {
        annotationConflicts.set(
          JSON.stringify([
            conflict.messageId,
            conflict.annotationId ?? null,
            conflict.operation,
          ]),
          conflict,
        );
      }
    }
    if (annotationConflicts.size > 0) {
      const error = new Error(
        "An annotation changed in another save. The latest saved value was preserved; reload the thread before retrying.",
      );
      error.name = "AgentAnnotationSaveConflictError";
      throw error;
    }
  }

  type QueueMutation =
    | {
        type: "append";
        message: AgentQueuedMessage;
        submissionPayload?: AgentSubmissionPayload;
      }
    | { type: "remove"; messageId: string }
    | { type: "cancel"; messageId: string }
    | { type: "moveToTop"; messageId: string }
    | { type: "steer"; messageId: string }
    | { type: "reorder"; messageIds: readonly string[] }
    | { type: "claim"; messageId: string; claimId: string }
    | { type: "release"; messageId: string; claimId: string };

  async function persistQueueMutation(
    threadId: string,
    mutation: QueueMutation,
  ): Promise<{
    queuedMessages: AgentQueuedMessage[];
    message?: AgentQueuedMessage;
    claimedMessage?: AgentQueuedMessage;
    alreadySubmitted?: true;
    submittedRunId?: string;
    submissionExpired?: boolean;
    receiptManaged?: boolean;
  }> {
    if (mutation.type === "append") {
      assertNoInlineImageBytes(
        { type: "file", metadata: mutation.message.metadata },
        "queuedMessage.metadata",
      );
    }
    const body = persistedChatJson(
      { mutation },
      "queued message request",
      "reject",
    );
    const requestHeaders = await headers({ sessionId: threadId });
    requestHeaders.set("content-type", "application/json");
    const response = await fetcher(
      scopedThreadEndpoint(
        `${apiUrl}/threads/${encodeURIComponent(threadId)}/queued`,
        options,
      ),
      {
        method: "POST",
        headers: requestHeaders,
        body,
      },
    );
    if (!response.ok) throw await responseError(response);
    const value = asRecord(await response.json());
    if (!value || !Array.isArray(value.queuedMessages)) {
      throw new TypeError("Agent chat queue mutation response is invalid.");
    }
    const message = value.message
      ? storedQueue([value.message], threadId, now())[0]
      : undefined;
    const claimedMessage = value.claimedMessage
      ? storedQueue([value.claimedMessage], threadId, now())[0]
      : undefined;
    if (
      value.alreadySubmitted !== undefined &&
      value.alreadySubmitted !== true &&
      value.alreadySubmitted !== false
    ) {
      throw new TypeError(
        "Agent chat queue mutation alreadySubmitted must be a boolean.",
      );
    }
    const submittedRunId =
      typeof value.submittedRunId === "string" &&
      value.submittedRunId.length > 0
        ? value.submittedRunId
        : undefined;
    if (value.alreadySubmitted === true && !submittedRunId) {
      throw new TypeError(
        "Agent chat queue submission receipt must include submittedRunId.",
      );
    }
    if (value.alreadySubmitted !== true && value.submittedRunId !== undefined) {
      throw new TypeError(
        "Agent chat queue submittedRunId requires alreadySubmitted.",
      );
    }
    return {
      queuedMessages: storedQueue(value.queuedMessages, threadId, now()),
      ...(message ? { message } : {}),
      ...(claimedMessage ? { claimedMessage } : {}),
      ...(value.alreadySubmitted === true && submittedRunId
        ? { alreadySubmitted: true as const, submittedRunId }
        : {}),
      ...(value.submissionExpired === true ? { submissionExpired: true } : {}),
      ...(value.receiptManaged === true ? { receiptManaged: true } : {}),
    };
  }

  // A claim answer that carries the queue instead of a dedicated claimed row still tells us which row the
  // claim is for. Without this the promotion threw "claim response is invalid" against a server that lists
  // the row in `queuedMessages`, and the queued message never became a turn.
  function claimedRowFromClaim(
    claim: {
      claimedMessage?: AgentQueuedMessage;
      queuedMessages: AgentQueuedMessage[];
    },
    messageId: string,
  ): AgentQueuedMessage | undefined {
    return (
      claim.claimedMessage ??
      claim.queuedMessages.find((candidate) => candidate.id === messageId)
    );
  }

  // A server that predates `active` meaning "in flight" reports a run inside
  // its reconnect window as `active` with a terminal status.
  function runIsInFlight(status: ActiveRunStatus): boolean {
    return (
      status.active === true &&
      ![
        "completed",
        "complete",
        "failed",
        "cancelled",
        "errored",
        "aborted",
      ].includes(String(status.status ?? ""))
    );
  }

  function runSlotIsClear(status: ActiveRunStatus): boolean {
    return status.awaitingRedispatch !== true && !runIsInFlight(status);
  }

  async function waitForRunSlot(
    threadId: string,
    maxPolls = RUN_SLOT_STABLE_POLLS * 2,
  ): Promise<void> {
    let consecutiveClearPolls = 0;
    let status: ActiveRunStatus | undefined;
    let lastError: unknown;
    for (let poll = 0; poll < maxPolls; poll += 1) {
      try {
        status = await activeRunStatus(threadId);
        lastError = undefined;
        consecutiveClearPolls = runSlotIsClear(status)
          ? consecutiveClearPolls + 1
          : 0;
        if (consecutiveClearPolls >= RUN_SLOT_STABLE_POLLS) return;
      } catch (error) {
        if (asRecord(error)?.retryable !== true) throw error;
        lastError = error;
        consecutiveClearPolls = 0;
      }
      if (poll + 1 < maxPolls) {
        await new Promise((resolve) =>
          setTimeout(resolve, RUN_SLOT_POLL_INTERVAL_MS),
        );
      }
    }
    if (lastError) throw lastError;
    const activeRunId =
      typeof status?.runId === "string" ? status.runId : undefined;
    const localRun = activeRunId
      ? await protocolTransport.getRun?.({ threadId, runId: activeRunId })
      : null;
    throw new AgentKitRunSlotBusyError(localRun?.id ?? activeRunId);
  }

  async function startRunTrackingRunningState(
    input: Parameters<AgentKitProtocolAdapter["startRun"]>[0],
    context: Parameters<AgentKitProtocolAdapter["startRun"]>[1],
    beforeSubmit?: () => Promise<void>,
  ): ReturnType<AgentKitProtocolAdapter["startRun"]> {
    dispatchAgentChatRunning({
      isRunning: true,
      phase: "working",
      threadId: input.threadId,
      tabId: input.threadId,
    });
    try {
      const run = await startRun(input, context, beforeSubmit);
      if (!run.runId) {
        dispatchAgentChatRunning({
          isRunning: false,
          phase: "idle",
          threadId: input.threadId,
          tabId: input.threadId,
          reason: "submission_queued",
        });
        return run;
      }
      dispatchAgentChatRunning({
        isRunning: true,
        phase: "working",
        threadId: input.threadId,
        tabId: input.threadId,
        runId: run.runId,
        reason: "run.submitted",
      });
      return run;
    } catch (error) {
      dispatchAgentChatRunning({
        isRunning: false,
        phase: "idle",
        threadId: input.threadId,
        tabId: input.threadId,
        reason: "start_failed",
      });
      throw error;
    }
  }

  async function readQueue(threadId: string): Promise<AgentQueuedMessage[]> {
    const thread = await snapshot(threadId);
    if (!thread) {
      throw new Error(
        `Cannot load queued messages because thread ${threadId} does not exist.`,
      );
    }
    return thread.queuedMessages ? [...thread.queuedMessages] : [];
  }

  function submittedQueueMessage(
    thread: AgentThreadSnapshot,
    messageId: string,
  ): AgentMessage | undefined {
    const isSubmitted = (message: AgentMessage) =>
      message.id === messageId ||
      asRecord(message.metadata?.custom)?.agentNativeQueuedMessageId ===
        messageId;
    const messageEvent = thread.events?.find(
      (event) => event.type === "message.created" && isSubmitted(event.message),
    );
    return (
      thread.messages.find(isSubmitted) ??
      (messageEvent?.type === "message.created"
        ? messageEvent.message
        : undefined)
    );
  }

  async function readQueuedSubmissionStatus(
    threadId: string,
    messageId: string,
  ) {
    const requestHeaders = await headers({ sessionId: threadId });
    requestHeaders.set(AGENT_CHAT_THREAD_ABSENCE_HEADER, "typed");
    const response = await fetcher(
      scopedThreadEndpoint(
        `${apiUrl}/threads/${encodeURIComponent(threadId)}/queue/${encodeURIComponent(messageId)}/receipt`,
        options,
      ),
      { headers: requestHeaders },
    );
    if (response.status === 404) return null;
    if (!response.ok) throw await responseError(response);
    return parseNullableAgentQueuedSubmissionStatus(await response.json());
  }

  /**
   * Sends a receipt-managed queued row as a new turn when the server inbox has left it queued and nothing is
   * running. The inbox owns delivery normally, but with no run active and the receipt still `queued` the row
   * waits forever (the row stayed on "Send now" and its text never reached the
   * transcript). The row is removed from the queue first, so the inbox cannot submit it a second time.
   */
  /**
   * The inbox owns a receipt-managed row; only when it keeps reporting the row still queued does the client
   * take it over (see `submitReceiptManagedRowDirectly`).
   */
  async function reconcileReceiptManagedRow(
    threadId: string,
    messageId: string,
  ) {
    try {
      return await reconcileQueuedSubmission(threadId, messageId);
    } catch (error) {
      if (asRecord(error)?.code !== "queue_item_busy") throw error;
      return await submitReceiptManagedRowDirectly(threadId, messageId);
    }
  }

  async function submitReceiptManagedRowDirectly(
    threadId: string,
    messageId: string,
  ) {
    const thread = await snapshot(threadId);
    if (!thread) throw new Error(`Unknown agent chat thread: ${threadId}`);
    const queued = (thread.queuedMessages ?? []).find(
      (message) => message.id === messageId,
    );
    if (!queued) {
      const submitted = submittedQueueMessage(thread, messageId);
      const runId = asRecord(submitted?.metadata?.custom)?.submittedRunId;
      if (submitted && typeof runId === "string") {
        clearPromotionClaimId(threadId, messageId);
        return { runId, alreadySubmitted: true as const };
      }
      return { alreadyRemoved: true as const };
    }
    const busy = () => {
      const error = new Error(
        `Queued submission ${messageId} is still waiting in the server inbox.`,
      );
      Object.assign(error, { code: "queue_item_busy", retryable: true });
      return error;
    };
    try {
      if (runIsInFlight(await activeRunStatus(threadId))) throw busy();
    } catch (error) {
      if (asRecord(error)?.code === "queue_item_busy") throw error;
      // A transport that cannot report the active run leaves delivery to the inbox, as before.
      throw busy();
    }
    // The inbox owns delivery: give it a few promotion attempts before taking the row over, so a drain that
    // is merely slow still delivers it once, and only a row nobody is going to send is sent here.
    const seenKey = JSON.stringify([threadId, messageId]);
    const seen = (receiptQueuedWaits.get(seenKey) ?? 0) + 1;
    receiptQueuedWaits.set(seenKey, seen);
    const firstSeen = receiptQueuedFirstSeen.get(seenKey) ?? Date.now();
    receiptQueuedFirstSeen.set(seenKey, firstSeen);
    const waitedTooLong = Date.now() - firstSeen >= RECEIPT_QUEUED_TAKEOVER_MS;
    if (seen < RECEIPT_QUEUED_TAKEOVER_ATTEMPTS && !waitedTooLong) throw busy();
    const latest = (await snapshot(threadId)) ?? thread;
    const run = await startRunTrackingRunningState(
      {
        threadId,
        messages: [
          ...latest.messages.filter((message) => message.id !== queued.id),
          {
            id: queued.id,
            role: "user",
            parts: [
              { type: "text", text: queued.text },
              ...(queued.attachments ?? []),
            ],
            createdAt: queued.createdAt,
            ...(queued.metadata === undefined
              ? {}
              : { metadata: queued.metadata }),
          },
        ],
        ...(queued.requestAttachments === undefined
          ? {}
          : { requestAttachments: queued.requestAttachments }),
        ...(queued.references === undefined
          ? {}
          : { references: queued.references }),
        ...(queued.options === undefined ? {} : { options: queued.options }),
        ...(queued.metadata === undefined ? {} : { metadata: queued.metadata }),
      },
      undefined,
      async () => {
        await persistQueueMutation(threadId, { type: "remove", messageId });
        receiptQueuedWaits.delete(seenKey);
        receiptQueuedFirstSeen.delete(seenKey);
        clearPromotionClaimId(threadId, messageId);
      },
    );
    if (!run.runId) {
      throw new TypeError(
        "A queue promotion cannot be acknowledged as a new queued submission.",
      );
    }
    return run;
  }

  async function reconcileQueuedSubmission(
    threadId: string,
    messageId: string,
  ) {
    const status = await readQueuedSubmissionStatus(threadId, messageId);
    if (!status) {
      throw new TypeError(
        `Receipt-managed queue message ${messageId} has no submission receipt.`,
      );
    }
    if (status.state === "submitted") {
      if (!status.submittedRunId) {
        throw new TypeError(
          `Submitted queue message ${messageId} has no run ID.`,
        );
      }
      return {
        runId: status.submittedRunId,
        alreadySubmitted: true as const,
      };
    }
    if (status.state === "removed" || status.state === "expired") {
      return { alreadyRemoved: true as const };
    }
    if (status.state === "blocked") {
      const error = new Error(
        `Queued submission ${messageId} is blocked in the server inbox.`,
      );
      Object.assign(error, { code: "queue_item_blocked", retryable: false });
      throw error;
    }
    const error = new Error(
      `Queued submission ${messageId} is still waiting in the server inbox.`,
    );
    Object.assign(error, { code: "queue_item_busy", retryable: true });
    throw error;
  }

  /**
   * Stop and send for a message the server inbox owns: it goes to the head of
   * the inbox, the active run stops at its next safe boundary, and the inbox
   * starts it. The client never starts it itself, so it is sent once.
   */
  async function interruptForReceiptManagedSubmission(
    threadId: string,
    messageId: string,
  ) {
    await persistQueueMutation(threadId, { type: "moveToTop", messageId });
    const active = await activeRunStatus(threadId);
    if (runIsInFlight(active)) {
      if (typeof active.runId !== "string" || !active.runId) {
        throw new TypeError(
          "Agent chat active-run response must include an active run ID.",
        );
      }
      if (!(await abortRunAtSafeBoundary(threadId, active.runId))) {
        return { delivery: "after_reply" as const };
      }
    }
    return waitForReceiptSubmission(threadId, messageId);
  }

  async function waitForReceiptSubmission(threadId: string, messageId: string) {
    const deadline = Date.now() + RECEIPT_SUBMISSION_WAIT_MS;
    let delay = RECEIPT_SUBMISSION_POLL_MS;
    for (;;) {
      try {
        return await reconcileQueuedSubmission(threadId, messageId);
      } catch (error) {
        if (asRecord(error)?.code !== "queue_item_busy") throw error;
      }
      if (Date.now() + delay > deadline) {
        return { delivery: "after_reply" as const };
      }
      await new Promise((resolve) => setTimeout(resolve, delay));
      delay = Math.min(delay * 2, RECEIPT_SUBMISSION_MAX_POLL_MS);
    }
  }

  const runtime =
    options.runtime ??
    createAgentNativeChatRuntime(options, {
      onTurnSubmitted: trackTurnSubmitted,
    });
  const feedbackUrl =
    options.feedbackUrl ??
    agentNativePath("/_agent-native/observability/feedback");
  const onRunOutcome = options.adapter?.onRunOutcome ?? trackRunOutcome;
  const {
    persistThreadSnapshot: hostPersistThreadSnapshot,
    ...hostOperations
  } = options.operations ?? {};
  const protocolTransport = createAgentKitProtocolAdapter(runtime, {
    ...options.adapter,
    onRunOutcome,
    readSavedReplyText: async ({ threadId, runId, signal }) => {
      const stored = await fetchThread(threadId, signal);
      if (!stored) return null;
      const reply = storedMessages(
        storedRepository(stored).messages,
        now,
        options.adapter?.textFormat,
      )
        .filter(
          (message) =>
            message.role === "assistant" &&
            asRecord(message.metadata)?.runId === runId,
        )
        .at(-1);
      const custom = asRecord(asRecord(reply?.metadata)?.custom);
      if (
        !reply ||
        (reply.status !== undefined && reply.status !== "complete") ||
        custom?.userStopped === true ||
        asRecord(custom?.runError) !== null
      ) {
        return null;
      }
      return reply.parts
        .map((part) => (part.type === "text" ? part.text : ""))
        .join("");
    },
    // A spread would freeze the host's label at its locale when this was built.
    get autoContinueLabel() {
      return options.adapter?.autoContinueLabel;
    },
    metadata: adapterMetadata(options),
    capabilities: {
      ...options.adapter?.capabilities,
      threadHistory: true,
      threadForking: true,
      feedback: true,
      messageQueue: true,
      suggestions: true,
      connectionRequests: true,
    },
    operations: {
      ...defaultUploads?.operations,
      getThread: async ({ threadId }) => {
        const thread = await snapshot(threadId);
        if (!thread) return null;
        const {
          messages: _messages,
          queuedMessages: _queue,
          ...summary
        } = thread;
        return summary;
      },
      getThreadSnapshot: ({ threadId }) =>
        threadSnapshotWithActiveRun(threadId),
      listQueuedMessages: async ({ threadId }) => readQueue(threadId),
      getQueuedSubmissionStatus: async ({ threadId, messageId }) => {
        return readQueuedSubmissionStatus(threadId, messageId);
      },
      queueMessage: async ({
        threadId,
        id,
        text,
        attachments,
        requestAttachments,
        references,
        metadata,
        options: runOptions,
        interruptActiveRun,
        submissionPayload,
      }) => {
        const queueSubmissionPayload = submissionPayload
          ? { ...submissionPayload, metadata }
          : undefined;
        const message: AgentQueuedMessage = {
          id:
            id ??
            options.adapter?.createId?.("queued-message") ??
            `queued-message-${
              typeof crypto !== "undefined" && crypto.randomUUID
                ? crypto.randomUUID()
                : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
            }`,
          threadId,
          text,
          createdAt: now(),
          attachments,
          requestAttachments,
          references,
          metadata,
          options: runOptions,
          ...(interruptActiveRun ? { interruptActiveRun: true } : {}),
        };
        const result = await persistQueueMutation(threadId, {
          type: "append",
          message,
          ...(queueSubmissionPayload
            ? { submissionPayload: queueSubmissionPayload }
            : {}),
        });
        if (result.submissionExpired) {
          throw Object.assign(
            new Error("The prompt expired before it could be queued."),
            { code: "submission_expired", retryable: false },
          );
        }
        if (!result.message) {
          throw new TypeError("Agent chat queue mutation omitted its message.");
        }
        if (result.alreadySubmitted) {
          if (!result.submittedRunId) {
            throw new TypeError(
              "Agent chat queue submission receipt must include submittedRunId.",
            );
          }
          return {
            message: result.message,
            alreadySubmitted: true,
            submittedRunId: result.submittedRunId,
          };
        }
        return { message: result.message };
      },
      removeQueuedMessage: async ({ threadId, messageId }) => {
        await persistQueueMutation(threadId, { type: "cancel", messageId });
        clearPromotionClaimId(threadId, messageId);
      },
      moveQueuedMessageToTop: async ({ threadId, messageId }) => {
        await persistQueueMutation(threadId, { type: "moveToTop", messageId });
      },
      reorderQueuedMessages: async ({ threadId, messageIds }) => {
        await persistQueueMutation(threadId, {
          type: "reorder",
          messageIds,
        });
      },
      steerQueuedMessage: async ({
        threadId,
        messageId,
        interruptActiveRun,
        deliverInActiveRun,
      }) => {
        const initial = await snapshot(threadId);
        if (!initial) throw new Error(`Unknown agent chat thread: ${threadId}`);
        const queued = (initial.queuedMessages ?? []).find(
          (message) => message.id === messageId,
        );
        if (!queued) {
          const submitted = submittedQueueMessage(initial, messageId);
          const runId = asRecord(submitted?.metadata?.custom)?.submittedRunId;
          if (submitted && typeof runId === "string") {
            clearPromotionClaimId(threadId, messageId);
            return { runId, alreadySubmitted: true };
          }
          return { alreadyRemoved: true as const };
        }
        // A message another path already took is settled by what the thread
        // now holds, not reported as a failure.
        async function resolveMissingQueuedMessage(error: unknown) {
          if (
            !(error instanceof Error) ||
            !error.message.includes(`Unknown queued message: ${messageId}`)
          ) {
            return undefined;
          }
          const latest = await snapshot(threadId);
          const submitted = latest && submittedQueueMessage(latest, messageId);
          const runId = asRecord(submitted?.metadata?.custom)?.submittedRunId;
          if (submitted && typeof runId === "string") {
            clearPromotionClaimId(threadId, messageId);
            return { runId, alreadySubmitted: true as const };
          }
          if (
            latest &&
            !(latest.queuedMessages ?? []).some(
              (message) => message.id === messageId,
            )
          ) {
            clearPromotionClaimId(threadId, messageId);
            return { alreadyRemoved: true as const };
          }
          return undefined;
        }
        if (
          deliverInActiveRun &&
          !interruptActiveRun &&
          runIsInFlight(await activeRunStatus(threadId))
        ) {
          if (!serverBackedCapabilities) {
            // Only the Agent-Native server can hand a message to a running
            // turn; elsewhere it goes first once this reply ends.
            await persistQueueMutation(threadId, {
              type: "moveToTop",
              messageId,
            });
            return { delivery: "after_reply" as const };
          }
          // The run takes it at its next tool boundary, or it sends as the
          // next turn; the server owns delivery either way.
          let steered: Awaited<ReturnType<typeof persistQueueMutation>>;
          try {
            steered = await persistQueueMutation(threadId, {
              type: "steer",
              messageId,
            });
          } catch (error) {
            const resolved = await resolveMissingQueuedMessage(error);
            if (resolved) return resolved;
            // The queue is mid-promotion for another message (or another turn
            // claimed the run slot). This message is still queued and goes after
            // the current reply -- a state the drawer already renders. Throwing
            // here put "This message sends after this reply." on screen as an
            // error for a Send now that the server then honoured.
            const code = asRecord(error)?.code;
            if (code === "queue_item_busy" || code === "run_slot_busy")
              return { delivery: "after_reply" as const };
            throw error;
          }
          if (steered.alreadySubmitted && steered.submittedRunId) {
            clearPromotionClaimId(threadId, messageId);
            return {
              runId: steered.submittedRunId,
              alreadySubmitted: true as const,
            };
          }
          if (steered.submissionExpired)
            return { alreadyRemoved: true as const };
          return { delivery: steered.message?.delivery ?? "steering" };
        }
        const claimId = promotionClaimId(threadId, messageId);
        let claim: Awaited<ReturnType<typeof persistQueueMutation>>;
        try {
          claim = await persistQueueMutation(threadId, {
            type: "claim",
            messageId,
            claimId,
          });
        } catch (error) {
          const resolved = await resolveMissingQueuedMessage(error);
          if (resolved) return resolved;
          throw error;
        }
        let claimHeld = true;
        try {
          if (claim.alreadySubmitted && claim.submittedRunId) {
            clearPromotionClaimId(threadId, messageId);
            claimHeld = false;
            return {
              runId: claim.submittedRunId,
              alreadySubmitted: true as const,
            };
          }
          if (claim.submissionExpired) {
            clearPromotionClaimId(threadId, messageId);
            return { alreadyRemoved: true as const };
          }
          if (claim.receiptManaged) {
            clearPromotionClaimId(threadId, messageId);
            claimHeld = false;
            return interruptActiveRun
              ? await interruptForReceiptManagedSubmission(threadId, messageId)
              : await reconcileReceiptManagedRow(threadId, messageId);
          }
          const firstClaimedRow = claimedRowFromClaim(claim, messageId);
          if (!firstClaimedRow) {
            throw new TypeError("Agent chat queue claim response is invalid.");
          }
          let claimedMessage = firstClaimedRow;
          const releaseClaim = async () => {
            if (!claimHeld) return;
            await persistQueueMutation(threadId, {
              type: "release",
              messageId,
              claimId,
            });
            claimHeld = false;
          };
          if (interruptActiveRun) {
            const initialActiveRun = await activeRunStatus(threadId);
            const targetTurnId =
              typeof initialActiveRun.turnId === "string"
                ? initialActiveRun.turnId
                : undefined;
            const targetRunId =
              typeof initialActiveRun.runId === "string"
                ? initialActiveRun.runId
                : undefined;
            let activeRun = initialActiveRun;
            while (runIsInFlight(activeRun)) {
              const sameTargetRun = targetTurnId
                ? activeRun.turnId === targetTurnId
                : activeRun.runId === targetRunId;
              if (!sameTargetRun) {
                throw new AgentKitRunSlotBusyError(
                  typeof activeRun.runId === "string"
                    ? activeRun.runId
                    : undefined,
                );
              }
              if (typeof activeRun.runId !== "string" || !activeRun.runId) {
                throw new TypeError(
                  "Agent chat active-run response must include an active run ID.",
                );
              }
              let aborted: boolean;
              if (serverBackedCapabilities) {
                aborted = await abortRunAtSafeBoundary(
                  threadId,
                  activeRun.runId,
                );
              } else if (activeRun.hasInFlightWork === false) {
                await transport.cancelRun({
                  threadId,
                  runId: activeRun.runId,
                });
                aborted = true;
              } else {
                aborted = false;
              }
              if (aborted) {
                await waitForRunSlot(threadId, RUN_SLOT_STABLE_POLLS * 4);
                break;
              }
              await releaseClaim();
              await new Promise((resolve) =>
                setTimeout(resolve, SAFE_BOUNDARY_POLL_INTERVAL_MS),
              );
              activeRun = await activeRunStatus(threadId);
            }
            if (!claimHeld) {
              claim = await persistQueueMutation(threadId, {
                type: "claim",
                messageId,
                claimId,
              });
              if (claim.submissionExpired) {
                clearPromotionClaimId(threadId, messageId);
                return { alreadyRemoved: true as const };
              }
              if (claim.receiptManaged) {
                clearPromotionClaimId(threadId, messageId);
                claimHeld = false;
                return await waitForReceiptSubmission(threadId, messageId);
              }
              if (claim.alreadySubmitted && claim.submittedRunId) {
                clearPromotionClaimId(threadId, messageId);
                return {
                  runId: claim.submittedRunId,
                  alreadySubmitted: true as const,
                };
              }
              const reclaimedRow = claimedRowFromClaim(claim, messageId);
              if (!reclaimedRow) {
                throw new TypeError(
                  "Agent chat queue claim response is invalid.",
                );
              }
              claimedMessage = reclaimedRow;
              claimHeld = true;
            }
          }
          const thread = await snapshot(threadId);
          if (!thread)
            throw new Error(`Unknown agent chat thread: ${threadId}`);
          const run = await startRunTrackingRunningState(
            {
              threadId,
              messages: [
                ...thread.messages.filter(
                  (message) => message.id !== queued.id,
                ),
                {
                  id: claimedMessage.id,
                  role: "user",
                  parts: [
                    { type: "text", text: claimedMessage.text },
                    ...(claimedMessage.attachments ?? []),
                  ],
                  createdAt: claimedMessage.createdAt,
                  metadata: claimedMessage.metadata,
                },
              ],
              requestAttachments: claimedMessage.requestAttachments,
              references: claimedMessage.references,
              options: claimedMessage.options,
              metadata: claimedMessage.metadata,
              queuePromotion: {
                messageId,
                claimId,
                turnId: `queue-${messageId}`,
              },
            },
            undefined,
          );
          if (!run.runId) {
            throw new TypeError(
              "A queue promotion cannot be acknowledged as a new queued submission.",
            );
          }
          const latestThread = await snapshot(threadId);
          if (!latestThread) {
            throw new Error(`Unknown agent chat thread: ${threadId}`);
          }
          await persistThreadSnapshot({
            threadId,
            snapshot: {
              ...latestThread,
              messages: withQueuedMessageHistory(latestThread.messages, queued),
            },
          });
          clearPromotionClaimId(threadId, messageId);
          return run;
        } catch (error) {
          if (
            error instanceof AgentKitRunSlotBusyError &&
            typeof error.submittedRunId === "string" &&
            error.submittedRunId.length > 0
          ) {
            clearPromotionClaimId(threadId, messageId);
            return {
              runId: error.submittedRunId,
              alreadySubmitted: true,
            };
          }
          if (asRecord(error)?.code === "submission_expired") {
            try {
              await persistQueueMutation(threadId, {
                type: "remove",
                messageId,
              });
            } catch (removeError) {
              throw new AggregateError(
                [error, removeError],
                "An expired queued prompt could not be removed.",
              );
            }
            clearPromotionClaimId(threadId, messageId);
            return { alreadyRemoved: true as const };
          }
          if (claimHeld) {
            try {
              await persistQueueMutation(threadId, {
                type: "release",
                messageId,
                claimId,
              });
            } catch (releaseError) {
              throw new AggregateError(
                [error, releaseError],
                "Queue promotion failed and its lease could not be released.",
              );
            }
          }
          throw error;
        }
      },
      forkThread: async (input) => {
        const {
          threadId,
          fromMessageId,
          beforeMessageId,
          title,
          metadata,
          forkPurpose,
        } = parseForkThreadInput(input);
        const source = await fetchThread(threadId);
        if (!source) {
          throw new Error("Unknown agent chat thread: " + threadId);
        }
        const fallbackId =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : Date.now().toString(36) +
              "-" +
              Math.random().toString(36).slice(2, 10);
        const forkId =
          options.adapter?.createId?.("thread") ?? "thread-" + fallbackId;
        let forkSource: Record<string, unknown> | undefined;
        if (fromMessageId || beforeMessageId) {
          const repository = storedRepository(source);
          const agentKit = asRecord(repository.agentKit);
          const sourceMessages = agentKit
            ? projectThread(threadId, source).messages
            : repository.messages;
          if (!Array.isArray(sourceMessages)) {
            throw new Error(
              "The Agent-Native thread cannot be forked from a message without durable history.",
            );
          }
          const throughIndex = sourceMessages.findIndex(
            (message) =>
              storedMessageId(message) === (beforeMessageId ?? fromMessageId),
          );
          if (throughIndex < 0) {
            throw new Error(
              "Unknown message for fork: " + (beforeMessageId ?? fromMessageId),
            );
          }
          const messages = sourceMessages.slice(0, throughIndex + 1);
          const retainedMessageIds = new Set(
            messages
              .map(storedMessageId)
              .filter((id): id is string => Boolean(id)),
          );
          const legacyMessages = Array.isArray(repository.messages)
            ? repository.messages.filter((message) =>
                retainedMessageIds.has(storedMessageId(message) ?? ""),
              )
            : undefined;
          const retainedAgentKit =
            agentKit && Array.isArray(agentKit.messages)
              ? {
                  ...agentKit,
                  messages,
                  ...(Array.isArray(agentKit.widgets)
                    ? {
                        widgets: agentKit.widgets.filter((entry) => {
                          const widget = asRecord(entry);
                          return (
                            typeof widget?.messageId === "string" &&
                            retainedMessageIds.has(widget.messageId)
                          );
                        }),
                      }
                    : {}),
                  ...(Array.isArray(agentKit.toolCalls)
                    ? {
                        toolCalls: agentKit.toolCalls.filter((entry) => {
                          const toolCall = asRecord(entry);
                          return (
                            typeof toolCall?.messageId !== "string" ||
                            retainedMessageIds.has(toolCall.messageId)
                          );
                        }),
                      }
                    : {}),
                }
              : undefined;
          forkSource = {
            threadData: JSON.stringify({
              ...repository,
              ...(legacyMessages ? { messages: legacyMessages } : {}),
              ...(retainedAgentKit ? { agentKit: retainedAgentKit } : {}),
              queuedMessages: [],
            }),
            title:
              title ?? (typeof source.title === "string" ? source.title : ""),
            preview: "",
            messageCount: messages.length,
            fromMessageId,
          };
          if (beforeMessageId) {
            // The server must see the boundary even when the retained prefix is empty.
            forkSource = {
              threadData: JSON.stringify(repository),
              title:
                title ?? (typeof source.title === "string" ? source.title : ""),
              preview: "",
              messageCount: sourceMessages.length,
              beforeMessageId,
            };
          }
        }
        let safeForkSource: Record<string, unknown> | undefined;
        if (forkSource) {
          if (typeof forkSource.threadData !== "string") {
            throw new TypeError("Fork source thread_data must be JSON text.");
          }
          safeForkSource = {
            ...forkSource,
            threadData: persistedChatJson(
              JSON.parse(forkSource.threadData),
              "fork source thread_data",
            ),
          };
        }
        const requestHeaders = await headers({ sessionId: threadId });
        requestHeaders.set("content-type", "application/json");
        const response = await fetcher(
          apiUrl + "/threads/" + encodeURIComponent(threadId) + "/fork",
          {
            method: "POST",
            headers: requestHeaders,
            body: persistedChatJson(
              {
                id: forkId,
                ...(forkPurpose ? { forkPurpose } : {}),
                ...(safeForkSource ? { source: safeForkSource } : {}),
                ...(metadata ? { metadata } : {}),
              },
              "fork request",
            ),
          },
        );
        if (!response.ok) throw await responseError(response);
        const value = await response.json();
        if (!asRecord(value)) {
          throw new TypeError("Agent chat fork response must be an object.");
        }
        const stored = value as StoredThread;
        return projectThread(
          typeof stored.id === "string" ? stored.id : forkId,
          stored,
        );
      },
      submitFeedback: async ({
        threadId,
        messageId,
        runId,
        messageSeq,
        value,
        reason,
        metadata,
      }) => {
        const requestHeaders = await headers({ sessionId: threadId });
        requestHeaders.set("content-type", "application/json");
        const response = await fetcher(feedbackUrl, {
          method: "POST",
          headers: requestHeaders,
          body: persistedChatJson(
            {
              threadId,
              ...(runId ? { runId } : {}),
              ...(messageSeq !== undefined ? { messageSeq } : {}),
              feedbackType: value === "positive" ? "thumbs_up" : "thumbs_down",
              value: { messageId, value, reason, metadata },
            },
            "feedback request",
          ),
        });
        if (!response.ok) throw await responseError(response);
        trackRunFeedback({ runId, threadId, positive: value === "positive" });
      },
      ...hostOperations,
      // Disabling client snapshot writes omits only this transport operation;
      // the server's own thread history is unaffected.
      ...(options.persistThreadSnapshots === false
        ? {}
        : {
            persistThreadSnapshot:
              hostPersistThreadSnapshot ?? persistThreadSnapshot,
          }),
    },
  });
  const protocolStartRun = protocolTransport.startRun.bind(protocolTransport);
  // The adapter reports a run once it has started. A turn refused at its
  // start, such as a chat with no model connected, would go unreported.
  const reportStartFailure = (threadId: string, error: unknown) => {
    const record = asRecord(error);
    if (typeof record?.turnId !== "string" || record.name === "AbortError") {
      return;
    }
    const code = typeof record.code === "string" ? record.code : undefined;
    try {
      onRunOutcome({
        runId: record.turnId,
        threadId,
        ...(typeof record.requestTurnId === "string"
          ? { turnId: record.requestTurnId }
          : {}),
        outcome: runOutcomeForCode(code),
        ...(code ? { code } : {}),
        ...(error instanceof Error && error.message
          ? { message: error.message }
          : {}),
        ...(typeof record.retryable === "boolean"
          ? { retryable: record.retryable }
          : {}),
        terminalSource: "local",
        verifiedAfterPipeClosed: false,
        resumeAttempts: 0,
        quietReads: 0,
        drainAttempts: 0,
      });
    } catch {
      // coercion-ok: telemetry must never change how a start fails.
    }
  };
  const startRun = async (
    input: Parameters<AgentKitProtocolAdapter["startRun"]>[0],
    context: Parameters<AgentKitProtocolAdapter["startRun"]>[1],
    beforeSubmit?: () => Promise<void>,
  ): ReturnType<AgentKitProtocolAdapter["startRun"]> => {
    try {
      await flushClientAppStateBeforeAgentTurn(context?.signal);
      await beforeSubmit?.();
      return await protocolStartRun(input, context);
    } catch (error) {
      const record = asRecord(error);
      const serverActiveRunId =
        typeof record?.activeRunId === "string"
          ? record.activeRunId
          : undefined;
      const submittedRunId =
        typeof record?.submittedRunId === "string"
          ? record.submittedRunId
          : undefined;
      const hasSubmittedReceipt =
        typeof submittedRunId === "string" && submittedRunId.length > 0;
      const localRun =
        serverActiveRunId && !hasSubmittedReceipt
          ? await protocolTransport.getRun?.({
              threadId: input.threadId,
              runId: serverActiveRunId,
            })
          : null;
      const activeRunId = localRun?.id ?? serverActiveRunId;
      const explicitNonSlotCode =
        typeof record?.code === "string" &&
        record.code !== "run_slot_busy" &&
        record.code !== "queued_message_already_submitted" &&
        record.code !== "http_409";
      if (
        record?.status === 409 &&
        (error instanceof AgentKitRunSlotBusyError ||
          record.code === "run_slot_busy" ||
          (record.code === "queued_message_already_submitted" &&
            hasSubmittedReceipt) ||
          ((typeof activeRunId === "string" || hasSubmittedReceipt) &&
            !explicitNonSlotCode))
      ) {
        const busy = new AgentKitRunSlotBusyError(
          typeof activeRunId === "string" ? activeRunId : undefined,
          submittedRunId,
        );
        Object.assign(busy, { status: 409 });
        throw busy;
      }
      reportStartFailure(input.threadId, error);
      throw error;
    }
  };
  const subscribeToRun =
    protocolTransport.subscribeToRun.bind(protocolTransport);
  const discoverCapabilities =
    protocolTransport.discoverCapabilities?.bind(protocolTransport);
  const serverBackedCapabilities = isAgentNativeChatRuntime(runtime);
  const capabilitiesUrl = apiUrl.endsWith("/")
    ? `${apiUrl}capabilities`
    : `${apiUrl}/capabilities`;
  transport = {
    ...protocolTransport,
    ...(defaultUploads ? { upload: defaultUploads.upload } : {}),
    async dispose() {
      defaultUploads?.dispose();
      await protocolTransport.dispose();
    },
    assertAiSetupReady,
    startRun: (input, context) => startRunTrackingRunningState(input, context),
    async discoverCapabilities(
      input: DiscoverCapabilitiesInput,
      context?: AgentRequestContext,
    ): Promise<AgentCapabilitiesDiscovery> {
      const capability = AGENT_NATIVE_SUBMISSION_DEADLINES_CAPABILITY_ID;
      const discovery: AgentCapabilitiesDiscovery = discoverCapabilities
        ? await discoverCapabilities(input, context)
        : (() => {
            const legacy = protocolTransport.capabilities ?? {};
            return {
              protocol: negotiateAgentKitProtocolVersion(input.protocol, {
                correlationId: context?.correlationId,
              }),
              capabilities: Object.entries(legacy).reduce<
                AgentCapabilityDescriptor[]
              >((descriptors, [id, state]) => {
                if (typeof state !== "boolean") return descriptors;
                const capabilityId = id as AgentCapabilityId;
                descriptors.push(
                  state
                    ? { id: capabilityId, state: "available" }
                    : {
                        id: capabilityId,
                        state: "unsupported",
                        error: createCapabilityUnsupportedError(capabilityId),
                      },
                );
                return descriptors;
              }, []),
              discoveredAt: new Date().toISOString(),
              legacy,
            };
          })();
      let supported = false;
      let unavailableError:
        | ReturnType<typeof createCapabilityUnavailableError>
        | undefined;
      if (serverBackedCapabilities) {
        const createUnavailableError = () =>
          createCapabilityUnavailableError(capability, {
            message: CHAT_CAPABILITY_UNAVAILABLE_MESSAGE,
          });
        let response: Response | undefined = undefined;
        try {
          response = await fetcher(capabilitiesUrl, {
            method: "GET",
            headers: { Accept: "application/json" },
            credentials: "same-origin",
            cache: "no-store",
            ...(context?.signal ? { signal: context.signal } : {}),
          });
        } catch (error) {
          if (context?.signal?.aborted) throw error;
          unavailableError = createUnavailableError();
        }
        if (
          !unavailableError &&
          response &&
          !response.ok &&
          response.status !== 404 &&
          response.status !== 405
        ) {
          unavailableError = createUnavailableError();
        }
        if (!unavailableError && response?.ok) {
          try {
            const serverCapabilities = asRecord(await response.json());
            if (!serverCapabilities) {
              throw new TypeError("Capability response must be an object.");
            }
            supported = serverCapabilities?.[capability] === true;
          } catch (error) {
            if (context?.signal?.aborted) throw error;
            unavailableError = createUnavailableError();
          }
        }
      }
      const descriptor: AgentCapabilityDescriptor = supported
        ? { id: capability, state: "available" }
        : unavailableError
          ? { id: capability, state: "unavailable", error: unavailableError }
          : {
              id: capability,
              state: "unsupported",
              error: createCapabilityUnsupportedError(capability, {
                message: CHAT_CAPABILITY_UNSUPPORTED_MESSAGE,
              }),
            };
      const legacy = { ...discovery.legacy };
      if (unavailableError) {
        delete legacy[capability];
      } else {
        legacy[capability] = supported;
      }
      return {
        ...discovery,
        capabilities: [
          ...discovery.capabilities.filter(
            (candidate) => candidate.id !== capability,
          ),
          descriptor,
        ],
        legacy,
      };
    },
    async *subscribeToRun(input) {
      dispatchAgentChatRunning({
        isRunning: true,
        phase: "working",
        threadId: input.threadId,
        tabId: input.threadId,
        runId: input.runId,
      });
      const assistantMessageIds = new Set<string>();
      // Continuation runs keep the durable identity of their folded reply.
      let durableAssistantMessageId =
        durableAssistantMessageIdsByRun.get(input.runId) ?? undefined;
      let foldedAssistantSourceMessageId: string | undefined;
      const foldedMessageIdFor = (sourceMessageId?: string) => {
        if (!durableAssistantMessageId || !sourceMessageId) return undefined;
        foldedAssistantSourceMessageId ??= sourceMessageId;
        return foldedAssistantSourceMessageId === sourceMessageId
          ? durableAssistantMessageId
          : undefined;
      };
      let responseStarted = false;
      let turnId: string | undefined;
      for await (const sourceEvent of subscribeToRun(input)) {
        const interruptedRunId = protocolInterruptedRunId(sourceEvent.metadata);
        const inheritedMessageId = interruptedRunId
          ? (durableAssistantMessageIdsByRun.get(interruptedRunId) ??
            assistantHistoryMessageIdsByRun.get(interruptedRunId))
          : undefined;
        if (inheritedMessageId) {
          if (durableAssistantMessageId !== inheritedMessageId) {
            foldedAssistantSourceMessageId = undefined;
          }
          durableAssistantMessageId = inheritedMessageId;
          durableAssistantMessageIdsByRun.set(input.runId, inheritedMessageId);
        }
        let event = sourceEvent;
        if (isAgentNativeChatRuntime(runtime)) {
          switch (sourceEvent.type) {
            case "message.created":
            case "message.completed":
            case "message.replaced":
              if (sourceEvent.message.role === "assistant") {
                const messageId = foldedMessageIdFor(sourceEvent.message.id);
                if (messageId && messageId !== sourceEvent.message.id) {
                  event = {
                    ...sourceEvent,
                    message: { ...sourceEvent.message, id: messageId },
                  };
                }
              }
              break;
            case "message.delta":
            case "reasoning.delta": {
              const messageId = foldedMessageIdFor(sourceEvent.messageId);
              if (messageId && messageId !== sourceEvent.messageId) {
                event = { ...sourceEvent, messageId };
              }
              break;
            }
            case "tool.started":
            case "tool.updated": {
              if (sourceEvent.toolCall.messageId) {
                const messageId = foldedMessageIdFor(
                  sourceEvent.toolCall.messageId,
                );
                if (messageId && messageId !== sourceEvent.toolCall.messageId) {
                  event = {
                    ...sourceEvent,
                    toolCall: { ...sourceEvent.toolCall, messageId },
                  };
                }
              }
              break;
            }
            case "widget.created":
            case "widget.updated":
            case "annotation.created":
            case "annotation.updated": {
              if (sourceEvent.messageId) {
                const messageId = foldedMessageIdFor(sourceEvent.messageId);
                if (messageId && messageId !== sourceEvent.messageId) {
                  event = { ...sourceEvent, messageId };
                }
              }
              break;
            }
            case "action.started": {
              if (sourceEvent.invocation.messageId) {
                const messageId = foldedMessageIdFor(
                  sourceEvent.invocation.messageId,
                );
                if (
                  messageId &&
                  messageId !== sourceEvent.invocation.messageId
                ) {
                  event = {
                    ...sourceEvent,
                    invocation: { ...sourceEvent.invocation, messageId },
                  };
                }
              }
              break;
            }
          }
        }
        turnId ??= protocolTurnId(event.metadata);
        if (event.type === "run.started" && turnId) {
          dispatchAgentChatRunning({
            isRunning: true,
            phase: "working",
            threadId: input.threadId,
            tabId: input.threadId,
            runId: input.runId,
            turnId,
          });
        }
        if (
          event.type === "message.created" &&
          event.message.role === "assistant"
        ) {
          assistantMessageIds.add(event.message.id);
        }
        const startsVisibleResponse =
          (event.type === "message.created" &&
            event.message.role === "assistant" &&
            event.message.parts.some((part) => part.type !== "reasoning")) ||
          (event.type === "message.delta" &&
            assistantMessageIds.has(event.messageId) &&
            event.text.trim().length > 0) ||
          (event.type === "message.completed" &&
            event.message.role === "assistant");
        if (!responseStarted && startsVisibleResponse) {
          responseStarted = true;
          dispatchAgentChatRunning({
            isRunning: true,
            phase: "responding",
            threadId: input.threadId,
            tabId: input.threadId,
            runId: input.runId,
            ...(turnId ? { turnId } : {}),
            reason: "response_started",
          });
        }
        if (
          event.type === "run.completed" ||
          event.type === "run.failed" ||
          event.type === "run.cancelled"
        ) {
          dispatchAgentChatRunning({
            isRunning: false,
            phase: "idle",
            threadId: input.threadId,
            tabId: input.threadId,
            runId: input.runId,
            ...(turnId ? { turnId } : {}),
            reason: event.type,
          });
        }
        yield event;
      }
    },
  };
  if (defaultUploads)
    nativeUploadCleanups.set(transport, defaultUploads.dispose);
  return transport;
}
