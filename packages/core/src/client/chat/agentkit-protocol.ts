import {
  createAgentThreadState,
  reduceAgentEvent,
} from "@agent-native/agentkit/client";
import type {
  AgentActionInvocation,
  AgentActionResult,
  AgentActivity,
  AgentAnnotation,
  AgentApprovalRequest,
  AgentApprovalResponse,
  AgentConnectionRequest,
  AgentArtifactReference,
  AgentCapabilities,
  AgentCapabilityDescriptor,
  AgentCapabilityId,
  AgentError,
  AgentEvent,
  AgentInteraction,
  AgentMessage,
  AgentMessagePart,
  AgentObjectReference,
  AgentParticipant,
  AgentQueuedSubmissionReceipt,
  AgentRunStatus,
  AgentRequestAttachment,
  AgentTask,
  AgentTaskGroup,
  AgentToolCall,
  AgentTransport,
  AgentTransportThreadOperations,
  AgentUsage,
  AgentWidget,
  TextPart,
  DataPart,
  FilePart,
} from "@agent-native/agentkit/protocol";
import {
  AGENT_TOOL_CALL_HISTORY_MEDIA_TYPE,
  AGENT_TOOL_RESULT_HISTORY_MEDIA_TYPE,
  AGENTKIT_PROTOCOL_VERSION,
  AgentProtocolValidationError,
  approvalResponseFromResume,
  createCapabilityUnavailableError,
  createCapabilityUnsupportedError,
  inferAgentActivityKind,
  negotiateAgentKitProtocolVersion,
  resumeEntryFromApproval,
  parseForkThreadInput,
  resumeOptionId,
} from "@agent-native/agentkit/protocol";

import { EXECUTION_LEASE_LOST_ERROR } from "../../agent/abort-reasons.js";
import { approvalKeyForPrivateHistory } from "../../agent/approval-key.js";
import {
  AUTO_CONTINUE_OF_RUN_METADATA_KEY,
  AUTO_CONTINUE_PROMPT,
  AUTO_CONTINUE_REFUSAL_CODES,
  CONTINUE_OF_RUN_METADATA_KEY,
  CONTINUE_UNAVAILABLE_CODE,
  type AutoContinueRefusalCode,
} from "../../agent/auto-continue.js";
import type { AgentChatAttachment } from "../../agent/types.js";
import {
  RUN_CODE_TOOL_NAME,
  runCodeResultFailure,
} from "../../coding-tools/run-code-result.js";
import { isPersistableAttachmentUrl } from "../../shared/attachments.js";
import { parseBase64DataUrl } from "../../shared/data-url.js";
import {
  emitChatFirstOpenApp,
  emitChatFirstOpenAppStart,
  emitChatFirstOpenBrowser,
} from "../chat-first-state.js";
import { toolDisplayName } from "../tool-display.js";
import {
  decideAfterStreamClosed,
  runOutcomeForCode,
  transition,
  type RunPhase,
  type RunAuthorityRead,
  type RunOutcomeReport,
  type ServerRunState,
  type RunTerminalSource,
  type StreamClosedDecision,
  type TerminalDrain,
} from "./run-outcome.js";
import type {
  AgentChatRuntime,
  AgentChatRuntimeCapabilities,
  AgentChatRuntimeContentPart,
  AgentChatRuntimeEvent,
  AgentChatRuntimeKnownContentPart,
  AgentChatRuntimeMessage,
  AgentChatRuntimeObjectReference,
  AgentChatRuntimeSession,
  AgentChatRuntimeSessionSummary,
  AgentChatRuntimeToolStatus,
  AgentChatRuntimeToolCall,
  AgentChatRuntimeTurn,
  AgentChatRuntimeUsage,
} from "./runtime.js";

export interface CreateAgentKitProtocolAdapterOptions {
  /** Stable clock used for event timestamps and thread fallbacks. */
  readonly now?: () => string;
  /** Allows a host to use its own stable IDs when the runtime omits one. */
  readonly createId?: (prefix: string) => string;
  /** Optional capability overrides for host-owned protocol features. */
  readonly capabilities?: AgentCapabilities;
  /** Format for assistant text when the runtime omits an explicit format. */
  readonly textFormat?: TextPart["format"];
  /** Host-owned operations layered onto Core's run and thread runtime. */
  readonly operations?: Partial<
    AgentTransportThreadOperations &
      Pick<
        AgentTransport,
        | "invokeAction"
        | "createUpload"
        | "completeUpload"
        | "cancelUpload"
        | "submitFeedback"
      >
  >;
  /**
   * Called once when a run reaches its terminal event, with how it ended and
   * how that was established. Telemetry only: a throwing callback never
   * changes the run.
   */
  readonly onRunOutcome?: (report: RunOutcomeReport) => void;
  /**
   * The text of the reply the server saved for a finished run, or null when it
   * saved no settled reply for that run. Read only when the run's own events
   * could not be read to its terminal event, to finish a reply cut short.
   */
  readonly readSavedReplyText?: (input: {
    threadId: string;
    runId: string;
    signal: AbortSignal;
  }) => Promise<string | null>;
  /** Maximum replay events retained for each process-local run. */
  readonly maxRetainedEvents?: number;
  /**
   * Maximum completed runs retained for process-local replay. Active runs are
   * never evicted. Least-recently-accessed completed runs are removed first.
   */
  readonly maxRetainedRuns?: number;
  /**
   * Milliseconds a completed run remains eligible for process-local replay.
   * The count bound may evict it sooner when newer completed runs arrive.
   */
  readonly retainedRunTtlMs?: number;
  readonly metadata?: Record<string, unknown>;
  /**
   * Localized label of the status shown while a turn the server stopped at its
   * time limit is being continued. Read each time it is shown.
   */
  readonly autoContinueLabel?: string;
}

export interface AgentKitProtocolAdapter extends AgentTransport {
  replayTerminalRun(input: {
    threadId: string;
    runId: string;
    signal?: AbortSignal;
  }): Promise<AgentEvent[]>;
  dispose(): Promise<void>;
}

interface ProtocolEventInput {
  type: AgentEvent["type"];
  occurredAt?: string;
  metadata?: Record<string, unknown>;
  [key: string]: unknown;
}

interface ProtocolRun {
  readonly runId: string;
  readonly threadId: string;
  readonly session: AgentChatRuntimeSession;
  readonly startMessageId?: string;
  turn: AgentChatRuntimeTurn;
  events: AgentEvent[];
  firstRetainedSequence: number;
  sequence: number;
  status: AgentRunStatus;
  startedAt?: string;
  completedAt?: string;
  terminalAtMs?: number;
  lastAccessedAtMs: number;
  activeReaders: number;
  error?: AgentError;
  usage?: AgentUsage;
  metadata?: Record<string, unknown>;
  activeMessageId?: string;
  activeMessageRole?: AgentChatRuntimeMessage["role"];
  activeMessageCompleted: boolean;
  runtimeSequence?: number;
  resumeAttempts?: number;
  quietAuthorityReads?: number;
  subscribeFailures?: number;
  initialAuthorityRead?: RunAuthorityRead;
  restoredPendingConnectionRequestId?: string | null;
  restoredRunStatus?: ServerRunState["status"];
  terminalDrain?: TerminalDrain;
  successorWaitStartedAtMs?: number;
  /** Time-limit stops already sent for continuation, with any refusal. */
  autoContinueAsked?: Map<string, AutoContinueRefusalCode | null>;
  /** How the terminal event was established; absent means the stream's own. */
  terminalSource?: RunTerminalSource;
  /** A stream of this run closed with no terminal event at least once. */
  pipeClosedBeforeTerminal?: boolean;
  cancelStreamDrained?: boolean;
  pendingCancellation?: Promise<void>;
  readerCursors?: Set<{ through: number }>;
  awaitingReaders?: boolean;
  /** A restored decline must verify its request against the replayed stream. */
  requiresRestoredConnectionRequestReplay?: boolean;
  outcomeReported?: boolean;
  pendingWidgets: Map<string, AgentWidget>;
  actions: Map<string, AgentActionInvocation>;
  activeTools: Map<string, AgentToolCall>;
  pendingToolMessageAssociations: Map<string, AgentToolCall>;
  activeActivities: Map<string, AgentActivity>;
  terminalAppendDepth: number;
  pumpPromise: Promise<void> | null;
  continuationPromise: Promise<void> | null;
  phase: RunPhase;
  pendingApprovalId?: string;
  pendingConnectionRequestId?: string;
  pendingConnectionResponses?: number;
  listeners: Set<() => void>;
}

function isRunTerminal(run: ProtocolRun): boolean {
  return run.phase.type === "terminal" || run.phase.type === "disposed";
}

function isRunCancelling(run: ProtocolRun): boolean {
  return run.phase.type === "cancelling";
}

// The phase can change during awaits and event handling, despite local narrowing.
function isRunPhase(run: ProtocolRun, phase: RunPhase["type"]): boolean {
  return run.phase.type === phase;
}

function isTerminalRunStatus(
  status: AgentRunStatus,
): status is "completed" | "failed" | "cancelled" {
  return (
    status === "completed" || status === "failed" || status === "cancelled"
  );
}

const RUNTIME_PART_MEDIA_TYPE = "application/x-agent-native-runtime-part";
const RUNTIME_EVENT_TYPE = "x-core.runtime-event";
const RUNTIME_USAGE_EVENT_TYPE = "x-core.usage";
const DEFAULT_MAX_RETAINED_EVENTS = 1_000;
const DEFAULT_MAX_RETAINED_RUNS = 100;
const MAX_OMISSION_RANGE = 256;
const DEFAULT_RETAINED_RUN_TTL_MS = 30 * 60 * 1_000;
const MAX_DURABLE_RESUME_ATTEMPTS = 3;
const MAX_TIMER_DELAY_MS = 2_147_483_647;
const RESTORED_CONNECTION_REQUEST_REPLAY_TIMEOUT_MS = 5_000;
const CANCEL_STREAM_DRAIN_MS = 3_000;
const RUN_SETTLING_RUNTIME_EVENTS: ReadonlySet<string> = new Set([
  "done",
  "error",
  "approval-request",
  "connection-request",
]);
const RESTORED_CONNECTION_REQUEST_UNVERIFIED_MESSAGE =
  "Could not verify whether the restored connection request is still pending.";

function restoredConnectionRequestUnverifiedError() {
  return Object.assign(
    new Error(RESTORED_CONNECTION_REQUEST_UNVERIFIED_MESSAGE),
    {
      code: "connection_request_unverified" as const,
      retryable: true as const,
    },
  );
}

const DISCOVERABLE_CAPABILITIES = [
  "actions",
  "activities",
  "approvals",
  "artifacts",
  "attachments",
  "citations",
  "clientEffects",
  "codeExecution",
  "connectionRequests",
  "durableThreadSnapshots",
  "feedback",
  "messageQueue",
  "modelSelection",
  "multiAgentActivity",
  "reasoning",
  "resumableRuns",
  "smartObjects",
  "suggestions",
  "taskGroups",
  "threadForking",
  "threadHistory",
  "toolSelection",
  "uploads",
  "widgets",
] as const satisfies readonly AgentCapabilityId[];

export const AGENT_NATIVE_PROTOCOL_METADATA_KEY = "x-agent-native";

function attachmentMediaType(part: FilePart): string | undefined {
  const dataUrlMediaType = part.url
    ? parseBase64DataUrl(part.url)?.mediaType
    : undefined;
  const declaredMediaType = part.mediaType
    ?.split(";", 1)[0]
    ?.trim()
    .toLowerCase();
  return (
    dataUrlMediaType ??
    (declaredMediaType && declaredMediaType !== "image"
      ? declaredMediaType
      : undefined)
  );
}

function runtimeAttachmentFromFilePart(part: FilePart) {
  const mediaType = attachmentMediaType(part);
  const isImage =
    mediaType?.startsWith("image/") === true ||
    (!mediaType &&
      part.mediaType?.split(";", 1)[0]?.trim().toLowerCase() === "image");
  return {
    type: isImage ? "image" : "file",
    name: part.name,
    ...(part.fileId ? { id: part.fileId } : {}),
    ...(mediaType ? { mediaType, contentType: mediaType } : {}),
    ...(part.url ? { url: part.url } : {}),
    ...(part.omitted ? { omitted: part.omitted } : {}),
  };
}

function runtimeRequestAttachments(args: {
  message?: AgentMessage;
  requestAttachments?: AgentRequestAttachment[];
}): AgentChatAttachment[] {
  const attachments: AgentChatAttachment[] =
    args.message?.parts.flatMap((part) =>
      part.type === "file" ? [runtimeAttachmentFromFilePart(part)] : [],
    ) ?? [];
  for (const requestAttachment of args.requestAttachments ?? []) {
    const referenceUrl = requestAttachment.referenceUrl;
    const originalUrl = referenceUrl;
    const originalLookupUrl = originalUrl ?? requestAttachment.url;
    const originalIndex = originalLookupUrl
      ? attachments.findIndex(
          (attachment) => attachment.url === originalLookupUrl,
        )
      : -1;
    const addReferenceOnly = (replaceOriginal: boolean) => {
      const original = originalIndex >= 0 ? attachments[originalIndex] : null;
      const reference: AgentChatAttachment = {
        type: "file",
        name: original?.name || requestAttachment.name,
        contentType: original?.contentType || requestAttachment.contentType,
        ...(original?.id ? { id: original.id } : {}),
        ...(original?.mediaType ? { mediaType: original.mediaType } : {}),
        url: originalLookupUrl,
        referenceOnly: true,
      };
      if (replaceOriginal && originalIndex >= 0) {
        attachments.splice(originalIndex, 1, reference);
      } else {
        attachments.push(reference);
      }
    };
    if (typeof requestAttachment.data === "string") {
      // The image's identity is exactly what the client fingerprinted: its own
      // url, never one derived from referenceUrl. An original file part is kept
      // as a reference (even when the image shares its url), so the submitted
      // file fingerprint still matches the mapped attachments.
      const imageUrl = requestAttachment.url;
      const keepsOriginalReference =
        originalIndex >= 0 ||
        (originalUrl !== undefined &&
          imageUrl !== undefined &&
          originalUrl !== imageUrl);
      if (keepsOriginalReference) {
        addReferenceOnly(originalIndex >= 0);
      }
      attachments.push({
        type: "image",
        name: requestAttachment.name,
        contentType: requestAttachment.contentType,
        data: requestAttachment.data,
        ...(imageUrl ? { url: imageUrl } : {}),
        ...(referenceUrl ? { referenceUrl } : {}),
      });
      continue;
    }

    if (
      originalUrl &&
      (originalIndex < 0 || requestAttachment.url !== originalUrl)
    ) {
      addReferenceOnly(originalIndex >= 0);
    }
    if (typeof requestAttachment.url === "string") {
      attachments.push({
        type: "image",
        name: requestAttachment.name,
        contentType: requestAttachment.contentType,
        url: requestAttachment.url,
        ...(referenceUrl ? { referenceUrl } : {}),
      });
    }
  }
  return attachments;
}

/**
 * Structured Agent-Native references carried through the protocol's metadata
 * extension point. Values remain references and identifiers; credential or
 * large content bodies do not belong here. These fields describe the context
 * used by an authorized runtime; receiving them never replaces server-side
 * authentication, row scoping, or action authorization.
 */
export interface AgentNativeProtocolMetadata {
  context?: {
    route?: AgentObjectReference;
    screen?: AgentObjectReference;
    focusedObjects?: AgentObjectReference[];
    browserTabId?: string;
    [key: string]: unknown;
  };
  identity?: {
    actor?: AgentObjectReference;
    workspace?: AgentObjectReference;
    organization?: AgentObjectReference;
    [key: string]: unknown;
  };
  access?: Record<string, unknown>;
  audit?: Record<string, unknown>;
  trace?: Record<string, unknown>;
  delegation?: Record<string, unknown>;
  action?: {
    name: string;
    invocationId?: string;
    description?: string;
    inputSchema?: Record<string, unknown>;
    outputSchema?: Record<string, unknown>;
    readOnly?: boolean;
    destructive?: boolean;
    resultLinks?: AgentObjectReference[];
    [key: string]: unknown;
  };
  activity?: Record<string, unknown>;
  smartObjects?: AgentObjectReference[];
  observability?: Record<string, unknown>;
  [key: string]: unknown;
}

function defaultNow(): string {
  return new Date().toISOString();
}

function defaultCreateId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function mergeProtocolMetadata(
  ...sources: Array<Record<string, unknown> | undefined>
): Record<string, unknown> | undefined {
  let merged: Record<string, unknown> | undefined;
  for (const source of sources) {
    if (!source) continue;
    const previousNative = asRecord(
      merged?.[AGENT_NATIVE_PROTOCOL_METADATA_KEY],
    );
    const nextNative = asRecord(source[AGENT_NATIVE_PROTOCOL_METADATA_KEY]);
    merged = { ...merged, ...source };
    if (!nextNative) continue;
    const native: Record<string, unknown> = {
      ...previousNative,
      ...nextNative,
    };
    for (const key of [
      "context",
      "identity",
      "access",
      "audit",
      "trace",
      "delegation",
      "action",
      "activity",
      "observability",
    ]) {
      const previous = asRecord(previousNative?.[key]);
      const next = asRecord(nextNative[key]);
      if (previous && next) native[key] = { ...previous, ...next };
    }
    merged[AGENT_NATIVE_PROTOCOL_METADATA_KEY] = native;
  }
  return merged;
}

function withQueuedMessageIdMetadata(
  metadata: Record<string, unknown> | undefined,
  messageId: string | undefined,
): Record<string, unknown> | undefined {
  if (messageId === undefined) return metadata;
  return {
    ...metadata,
    custom: {
      ...asRecord(metadata?.custom),
      agentNativeQueuedMessageId: messageId,
    },
  };
}

const PROTECTED_PROTOCOL_METADATA_KEYS = [
  "actor",
  "workspace",
  "organization",
  "access",
  "audit",
  "trace",
] as const;

const PROTECTED_AGENT_NATIVE_METADATA_KEYS = [
  "access",
  "audit",
  "trace",
] as const;

const PROTECTED_AGENT_NATIVE_IDENTITY_KEYS = [
  "actor",
  "workspace",
  "organization",
] as const;

function hasDefinedOwnValue(
  value: Record<string, unknown>,
  key: string,
): boolean {
  return (
    Object.prototype.hasOwnProperty.call(value, key) && value[key] !== undefined
  );
}

/**
 * Merges caller-authored metadata over host defaults while restoring every
 * host-resolved trust field. Metadata is context, never authentication, but a
 * caller must still be unable to replace the identity and audit references the
 * authorized host attached to a session operation.
 */
function mergeTrustedProtocolMetadata(
  trusted: Record<string, unknown> | undefined,
  ...untrusted: Array<Record<string, unknown> | undefined>
): Record<string, unknown> | undefined {
  const merged = mergeProtocolMetadata(trusted, ...untrusted);
  if (!trusted || !merged) return merged;

  for (const key of PROTECTED_PROTOCOL_METADATA_KEYS) {
    if (hasDefinedOwnValue(trusted, key)) merged[key] = trusted[key];
  }

  const trustedNative = asRecord(trusted[AGENT_NATIVE_PROTOCOL_METADATA_KEY]);
  if (!trustedNative) return merged;
  const mergedNative = {
    ...asRecord(merged[AGENT_NATIVE_PROTOCOL_METADATA_KEY]),
  };
  for (const key of PROTECTED_AGENT_NATIVE_METADATA_KEYS) {
    if (hasDefinedOwnValue(trustedNative, key)) {
      mergedNative[key] = trustedNative[key];
    }
  }

  const trustedIdentity = asRecord(trustedNative.identity);
  if (trustedIdentity) {
    const mergedIdentity = { ...asRecord(mergedNative.identity) };
    for (const key of PROTECTED_AGENT_NATIVE_IDENTITY_KEYS) {
      if (hasDefinedOwnValue(trustedIdentity, key)) {
        mergedIdentity[key] = trustedIdentity[key];
      }
    }
    mergedNative.identity = mergedIdentity;
  }
  merged[AGENT_NATIVE_PROTOCOL_METADATA_KEY] = mergedNative;
  return merged;
}

function explicitApprovalDecision(
  response: AgentApprovalResponse | undefined,
): "approve" | "deny" {
  const decision = response?.decision;
  if (decision === "approve" || decision === "deny") return decision;
  throw new Error(
    'An approval response must include decision "approve" or "deny".',
  );
}

function agentNativeMetadata(
  metadata: Record<string, unknown> | undefined,
): AgentNativeProtocolMetadata | undefined {
  return asRecord(metadata?.[AGENT_NATIVE_PROTOCOL_METADATA_KEY]) as
    | AgentNativeProtocolMetadata
    | undefined;
}

function setRuntimeRunIdMetadata(
  metadata: Record<string, unknown> | undefined,
  runtimeRunId: string | undefined,
): void {
  const observability = agentNativeMetadata(metadata)?.observability;
  if (!observability) return;
  if (runtimeRunId === undefined) delete observability.runtimeRunId;
  else observability.runtimeRunId = runtimeRunId;
}

function setRuntimeTurnIdMetadata(
  metadata: Record<string, unknown> | undefined,
  runtimeTurnId: string | undefined,
): void {
  const observability = agentNativeMetadata(metadata)?.observability;
  if (!observability) return;
  if (runtimeTurnId === undefined) delete observability.turnId;
  else observability.turnId = runtimeTurnId;
}

function objectReference(value: unknown): AgentObjectReference | undefined {
  const object = asRecord(value);
  if (
    !object ||
    typeof object.id !== "string" ||
    typeof object.kind !== "string" ||
    typeof object.label !== "string"
  ) {
    return undefined;
  }
  return {
    id: object.id,
    kind: object.kind,
    label: object.label,
    ...(typeof object.uri === "string" ? { uri: object.uri } : {}),
    ...(asRecord(object.metadata)
      ? { metadata: asRecord(object.metadata) }
      : {}),
  };
}

function runtimeObjectReference(
  value: AgentChatRuntimeObjectReference | undefined,
): AgentObjectReference | undefined {
  if (!value) return undefined;
  return {
    id: value.id,
    kind: value.kind,
    label: value.label ?? value.id,
    ...(value.uri ? { uri: value.uri } : {}),
    ...(value.metadata ? { metadata: value.metadata } : {}),
  };
}

function metadataString(
  metadata: Record<string, unknown> | undefined,
  key: string,
): string | undefined {
  const value = metadata?.[key];
  return typeof value === "string" && value ? value : undefined;
}

function runtimeEventMessageId(
  run: ProtocolRun,
  ...metadata: Array<Record<string, unknown> | undefined>
): string | undefined {
  for (const value of metadata) {
    const messageId = metadataString(value, "messageId");
    if (messageId) return messageId;
  }
  return run.activeMessageCompleted ? undefined : run.activeMessageId;
}

function runtimeToolMessageId(
  run: ProtocolRun,
  ...metadata: Array<Record<string, unknown> | undefined>
): string | undefined {
  for (const value of metadata) {
    const messageId = metadataString(value, "messageId");
    if (messageId) return messageId;
  }
  return run.activeMessageRole === "assistant"
    ? runtimeEventMessageId(run)
    : undefined;
}

function runtimeAnnotationToProtocol(
  annotation: Extract<
    AgentChatRuntimeEvent,
    { type: "annotation" }
  >["annotation"],
): AgentAnnotation {
  return {
    id: annotation.id,
    kind: annotation.kind,
    label: annotation.label,
    ...(annotation.url ? { url: annotation.url } : {}),
    ...(annotation.start === undefined ? {} : { start: annotation.start }),
    ...(annotation.end === undefined ? {} : { end: annotation.end }),
    metadata: mergeProtocolMetadata(
      annotation.metadata,
      annotation.object
        ? {
            [AGENT_NATIVE_PROTOCOL_METADATA_KEY]: {
              smartObjects: [runtimeObjectReference(annotation.object)],
            },
          }
        : undefined,
    ),
  };
}

function runtimeWidgetToProtocol(
  widget: Extract<AgentChatRuntimeEvent, { type: "widget" }>["widget"],
): AgentWidget {
  return {
    id: widget.id,
    kind: widget.kind,
    data: widget.data,
    ...(widget.title ? { title: widget.title } : {}),
    metadata: mergeProtocolMetadata(
      widget.metadata,
      widget.state ? { runtimeState: widget.state } : undefined,
      widget.object
        ? {
            [AGENT_NATIVE_PROTOCOL_METADATA_KEY]: {
              smartObjects: [runtimeObjectReference(widget.object)],
            },
          }
        : undefined,
    ),
  };
}

function runtimeParticipantToProtocol(
  participant: Extract<
    AgentChatRuntimeEvent,
    { type: "participant" }
  >["participant"],
): AgentParticipant | undefined {
  if (!participant.status) return undefined;
  return {
    id: participant.id,
    name: participant.name,
    status: participant.status,
    ...(participant.kind ? { kind: participant.kind } : {}),
    ...(participant.parentParticipantId
      ? { parentAgentId: participant.parentParticipantId }
      : {}),
    ...(participant.activeTaskId
      ? { activeTaskId: participant.activeTaskId }
      : {}),
    ...(participant.description
      ? { description: participant.description }
      : {}),
    ...(participant.origin
      ? { origin: runtimeObjectReference(participant.origin) }
      : {}),
    ...(participant.startedAt ? { startedAt: participant.startedAt } : {}),
    ...(participant.updatedAt ? { updatedAt: participant.updatedAt } : {}),
    ...(participant.completedAt
      ? { completedAt: participant.completedAt }
      : {}),
    ...(participant.metadata ? { metadata: participant.metadata } : {}),
  };
}

function runtimeInteractionToProtocol(
  interaction: Extract<
    AgentChatRuntimeEvent,
    { type: "interaction" }
  >["interaction"],
): AgentInteraction | undefined {
  if (!interaction.participantId) return undefined;
  return {
    id: interaction.id,
    kind: interaction.kind,
    agentId: interaction.participantId,
    ...(interaction.targetParticipantId
      ? { targetAgentId: interaction.targetParticipantId }
      : {}),
    ...(interaction.label ? { label: interaction.label } : {}),
    ...(interaction.detail ? { detail: interaction.detail } : {}),
    ...(interaction.scope ? { scope: interaction.scope } : {}),
    ...(interaction.object
      ? { object: runtimeObjectReference(interaction.object) }
      : {}),
    ...(interaction.source
      ? { source: runtimeObjectReference(interaction.source) }
      : {}),
    ...(interaction.occurredAt ? { occurredAt: interaction.occurredAt } : {}),
    ...(interaction.metadata ? { metadata: interaction.metadata } : {}),
  };
}

const DELEGATED_ACTIVITY_KIND = "agent-native/agent-activity";
const MAX_DELEGATED_SUMMARY_STEPS = 12;
const MAX_DELEGATED_REPLY_CHARS = 600;

/** What a delegated agent's tool call touched: a file, path or command. */
function delegatedToolTarget(input: unknown): string {
  if (typeof input !== "string" || !input) return "";
  let target: unknown;
  try {
    const parsed = JSON.parse(input) as Record<string, unknown>;
    target =
      parsed.file ??
      parsed.file_path ??
      parsed.filePath ??
      parsed.path ??
      parsed.pattern ??
      parsed.command;
  } catch {
    // coercion-ok: tool input is free text when it is not JSON.
    return "";
  }
  if (typeof target !== "string" || !target.trim()) return "";
  const oneLine = target.replace(/\s+/g, " ").trim();
  return oneLine.length > 80 ? `${oneLine.slice(0, 79)}…` : oneLine;
}

/**
 * A delegated agent's run as readable steps (its tool calls and what each
 * touched, then its latest reply) for the expanded activity row. The raw
 * snapshot has no renderer, so without this the row opens onto nothing.
 */
function delegatedActivitySummary(data: unknown): AgentMessagePart[] | null {
  if (
    !data ||
    typeof data !== "object" ||
    (data as { kind?: unknown }).kind !== DELEGATED_ACTIVITY_KIND
  ) {
    return null;
  }
  const snapshot = data as {
    toolCalls?: Array<{ name?: unknown; status?: unknown; input?: unknown }>;
    responseText?: unknown;
    response?: unknown;
  };
  const tools = Array.isArray(snapshot.toolCalls) ? snapshot.toolCalls : [];
  const shown = tools.slice(-MAX_DELEGATED_SUMMARY_STEPS);
  const lines: string[] = [];
  if (tools.length > shown.length) {
    lines.push(`- ${tools.length - shown.length} earlier steps`);
  }
  for (const tool of shown) {
    const name =
      typeof tool.name === "string" && tool.name ? tool.name : "Step";
    const target = delegatedToolTarget(tool.input);
    const status =
      tool.status === "running"
        ? "running"
        : tool.status === "error" || tool.status === "failed"
          ? "failed"
          : "done";
    lines.push(`- **${name}**${target ? ` \`${target}\`` : ""} · ${status}`);
  }
  const reply =
    typeof snapshot.responseText === "string"
      ? snapshot.responseText
      : Array.isArray(snapshot.response)
        ? snapshot.response.filter((part) => typeof part === "string").join("")
        : "";
  const trimmedReply = reply.trim();
  const parts: AgentMessagePart[] = [];
  if (lines.length) {
    parts.push({ type: "text", text: lines.join("\n"), format: "markdown" });
  }
  if (trimmedReply) {
    parts.push({
      type: "text",
      text:
        trimmedReply.length > MAX_DELEGATED_REPLY_CHARS
          ? `${trimmedReply.slice(0, MAX_DELEGATED_REPLY_CHARS - 1)}…`
          : trimmedReply,
      format: "markdown",
    });
  }
  return parts.length ? parts : null;
}

function runtimeStructuredActivity(
  activity: Extract<AgentChatRuntimeEvent, { type: "activity" }>["activity"],
): AgentActivity {
  return {
    id: activity.id,
    kind: activity.kind,
    label: activity.label,
    status: activity.status,
    ...(activity.detail ? { detail: activity.detail } : {}),
    ...(activity.participantId ? { agentId: activity.participantId } : {}),
    ...(activity.scope ? { scope: activity.scope } : {}),
    ...(activity.object
      ? { object: runtimeObjectReference(activity.object) }
      : {}),
    ...(activity.source
      ? { source: runtimeObjectReference(activity.source) }
      : {}),
    ...(activity.data === undefined
      ? {}
      : {
          summary: delegatedActivitySummary(activity.data) ?? [
            {
              type: "data",
              data: activity.data,
              mediaType: "application/x-agent-native-activity",
            },
          ],
        }),
    ...(activity.metadata ? { metadata: activity.metadata } : {}),
  };
}

function runtimeTaskToProtocol(
  task: Extract<AgentChatRuntimeEvent, { type: "task" }>["task"],
): AgentTask {
  return {
    id: task.id,
    title: task.title,
    status: task.status === "awaiting-input" ? "awaiting_input" : task.status,
    ...(task.kind ? { kind: task.kind } : {}),
    ...(task.parentTaskId ? { parentTaskId: task.parentTaskId } : {}),
    ...(task.assignedParticipantId
      ? { assignedAgentId: task.assignedParticipantId }
      : {}),
    ...(task.runId ? { runId: task.runId } : {}),
    ...(task.detail ? { detail: task.detail } : {}),
    ...(task.object ? { object: runtimeObjectReference(task.object) } : {}),
    ...(task.source ? { source: runtimeObjectReference(task.source) } : {}),
    ...(task.summary
      ? { summary: [{ type: "text", text: task.summary, format: "plain" }] }
      : {}),
    ...(task.startedAt ? { createdAt: task.startedAt } : {}),
    ...(task.updatedAt ? { updatedAt: task.updatedAt } : {}),
    ...(task.completedAt ? { completedAt: task.completedAt } : {}),
    metadata: mergeProtocolMetadata(
      task.metadata,
      task.progress === undefined && !task.threadId
        ? undefined
        : {
            ...(task.progress === undefined
              ? {}
              : { runtimeProgress: task.progress }),
            ...(task.threadId ? { runtimeThreadId: task.threadId } : {}),
          },
    ),
  };
}

function runtimeTaskGroupToProtocol(
  taskGroup: Extract<
    AgentChatRuntimeEvent,
    { type: "task-group" }
  >["taskGroup"],
): AgentTaskGroup {
  return {
    id: taskGroup.id,
    taskIds: [...taskGroup.taskIds],
    ...(taskGroup.title ? { title: taskGroup.title } : {}),
    ...(taskGroup.status
      ? {
          status:
            taskGroup.status === "awaiting-input"
              ? "awaiting_input"
              : taskGroup.status,
        }
      : {}),
    ...(taskGroup.metadata ? { metadata: taskGroup.metadata } : {}),
  };
}

function extensionEventType(namespace: string, name: string): `x-${string}` {
  const segment = `${namespace}.${name}`
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `x-${segment || "core.extension"}`;
}

function serializeValue(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (value === undefined) return undefined;
  const serialized = JSON.stringify(value);
  if (serialized === undefined) {
    throw new TypeError("Approval input must be JSON-serializable.");
  }
  return serialized;
}

function runtimeFileUrl(
  part: Extract<AgentChatRuntimeContentPart, { type: "image" | "file" }>,
): string {
  if (part.url) return part.url;
  if (!part.data) {
    throw new AgentProtocolValidationError(
      "runtime.message.parts",
      `${part.type} content requires a URL or inline data`,
    );
  }
  return part.data.startsWith("data:")
    ? part.data
    : `data:${part.mediaType ?? "application/octet-stream"};base64,${part.data}`;
}

function runtimePartToProtocolPart(
  part: AgentChatRuntimeContentPart,
  fallbackTextFormat?: TextPart["format"],
  privateMessage = false,
): AgentMessage["parts"][number] {
  switch (part.type) {
    case "text":
      return {
        type: "text",
        text: part.text,
        ...((part.format ?? fallbackTextFormat)
          ? { format: part.format ?? fallbackTextFormat }
          : {}),
      };
    case "reasoning":
      return { type: "reasoning", text: part.text, visibility: "summary" };
    case "image":
      return {
        type: "file",
        name: part.alt ?? part.id ?? "image",
        mediaType: part.mediaType,
        url: runtimeFileUrl(part),
      } satisfies FilePart;
    case "file":
      return {
        type: "file",
        name: part.filename ?? part.id ?? "file",
        mediaType: part.mediaType,
        url: runtimeFileUrl(part),
      } satisfies FilePart;
    case "tool-call": {
      const approvalAskId = approvalKeyForPrivateHistory(part.approval?.askId);
      const approvalKey = part.approval?.askId
        ? approvalAskId
        : privateMessage || part.omitFromPersistedHistory === true
          ? undefined
          : part.approval?.approvalKey;
      const approvalLabel =
        privateMessage || part.omitFromPersistedHistory === true
          ? undefined
          : part.approval?.label;
      return {
        type: "data",
        mediaType: AGENT_TOOL_CALL_HISTORY_MEDIA_TYPE,
        data: {
          id: part.toolCallId,
          name: part.toolName,
          input: part.input,
          inputText: part.inputText,
          ...(approvalKey ? { approvalKey } : {}),
          ...(approvalKey && approvalAskId ? { approvalAskId } : {}),
          ...(approvalKey && approvalLabel ? { approvalLabel } : {}),
        },
      } satisfies DataPart;
    }
    case "tool-result":
      return {
        type: "data",
        mediaType: AGENT_TOOL_RESULT_HISTORY_MEDIA_TYPE,
        data: {
          id: part.toolCallId,
          name: part.toolName,
          result: part.result,
          resultText: part.resultText,
          isError: part.isError,
          ...(typeof part.approvalPause === "boolean"
            ? { approvalPause: part.approvalPause }
            : {}),
          ...(part.approvalAskId ? { approvalAskId: part.approvalAskId } : {}),
        },
      } satisfies DataPart;
    case "data":
      return {
        type: "data",
        data: part.data,
        mediaType: part.mediaType,
        title: part.title,
      } satisfies DataPart;
    default:
      return {
        type: "data",
        data: part,
        mediaType: RUNTIME_PART_MEDIA_TYPE,
      } satisfies DataPart;
  }
}

function runtimeMessageToProtocolMessage(
  message: AgentChatRuntimeMessage,
  fallbackTextFormat?: TextPart["format"],
): AgentMessage {
  const textFormat =
    message.role === "assistant" ? fallbackTextFormat : undefined;
  const privateMessage =
    asRecord(asRecord(message.metadata)?.custom)?.omitFromPersistedHistory ===
    true;
  return {
    id: message.id,
    role: message.role,
    parts: message.content.map((part) =>
      runtimePartToProtocolPart(part, textFormat, privateMessage),
    ),
    createdAt: message.createdAt,
    status: message.status,
    metadata: message.metadata,
  };
}

function protocolPartToRuntimePart(
  part: AgentMessage["parts"][number],
): AgentChatRuntimeKnownContentPart {
  switch (part.type) {
    case "text":
      return {
        type: "text",
        text: part.text,
        ...(part.format ? { format: part.format } : {}),
      };
    case "reasoning":
      return { type: "reasoning", text: part.text };
    case "file":
      return {
        type: "file",
        filename: part.name,
        mediaType: part.mediaType,
        url: part.url,
      };
    case "data": {
      const data = asRecord(part.data);
      if (part.mediaType === AGENT_TOOL_CALL_HISTORY_MEDIA_TYPE) {
        if (typeof data?.id !== "string" || typeof data.name !== "string") {
          throw new AgentProtocolValidationError(
            "message.parts.data",
            "tool call history requires a call id and name",
          );
        }
        return {
          type: "tool-call",
          toolCallId: data.id,
          toolName: data.name,
          ...(data.input === undefined ? {} : { input: data.input }),
          ...(typeof data.inputText === "string"
            ? { inputText: data.inputText }
            : {}),
          ...(typeof data.approvalKey === "string" &&
          data.approvalKey.length > 0
            ? {
                approval: {
                  approvalKey: data.approvalKey,
                  ...(typeof data.approvalAskId === "string" &&
                  data.approvalAskId.length > 0
                    ? { askId: data.approvalAskId }
                    : {}),
                  ...(typeof data.approvalLabel === "string" &&
                  data.approvalLabel.length > 0
                    ? { label: data.approvalLabel }
                    : {}),
                },
              }
            : {}),
        };
      }
      if (part.mediaType === AGENT_TOOL_RESULT_HISTORY_MEDIA_TYPE) {
        if (typeof data?.id !== "string") {
          throw new AgentProtocolValidationError(
            "message.parts.data",
            "tool result history requires a call id",
          );
        }
        return {
          type: "tool-result",
          toolCallId: data.id,
          ...(typeof data.name === "string" ? { toolName: data.name } : {}),
          ...(data.result === undefined ? {} : { result: data.result }),
          ...(typeof data.resultText === "string"
            ? { resultText: data.resultText }
            : {}),
          ...(data.isError === true ? { isError: true } : {}),
          ...(typeof data.approvalPause === "boolean"
            ? { approvalPause: data.approvalPause }
            : {}),
          ...(typeof data.approvalAskId === "string" &&
          data.approvalAskId.length > 0
            ? { approvalAskId: data.approvalAskId }
            : {}),
        };
      }
      return {
        type: "data",
        data: part,
        mediaType: "application/x-agentkit-protocol-part",
      };
    }
    default:
      return {
        type: "data",
        data: part,
        mediaType: "application/x-agentkit-protocol-part",
      };
  }
}

function protocolMessageToRuntimeMessage(
  message: AgentMessage,
): AgentChatRuntimeMessage {
  return {
    id: message.id,
    role: message.role,
    content: message.parts.map(protocolPartToRuntimePart),
    createdAt: message.createdAt,
    status: message.status,
    metadata: message.metadata,
  };
}

function latestUserPrompt(
  messages: readonly AgentMessage[],
): string | undefined {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role !== "user") continue;
    const text = message.parts
      .filter(
        (part): part is Extract<typeof part, { type: "text" }> =>
          part.type === "text",
      )
      .map((part) => part.text)
      .join("\n");
    return text || undefined;
  }
  return undefined;
}

function runtimeToolStatus(
  status: AgentChatRuntimeToolStatus,
): AgentToolCall["status"] {
  return status === "pending" ? "running" : status;
}

function runtimeActivityLabel(name: string): string {
  const label = (toolDisplayName(name) ?? name)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();
  return label ? label.charAt(0).toUpperCase() + label.slice(1) : "Use tool";
}

function runtimeActivity(input: {
  id: string;
  name: string;
  label?: string;
  status: AgentActivity["status"];
  detail?: string;
  metadata?: Record<string, unknown>;
}): AgentActivity {
  const structured = asRecord(agentNativeMetadata(input.metadata)?.activity);
  const kind =
    typeof structured?.kind === "string"
      ? structured.kind
      : inferAgentActivityKind(input.name);
  const scope =
    structured?.scope === "thread" ||
    structured?.scope === "workspace" ||
    structured?.scope === "external"
      ? structured.scope
      : undefined;
  const object = objectReference(structured?.object);
  const source = objectReference(structured?.source);
  return {
    id: typeof structured?.id === "string" ? structured.id : input.id,
    kind,
    label:
      typeof structured?.label === "string"
        ? structured.label
        : (input.label ?? runtimeActivityLabel(input.name)),
    status: input.status,
    ...(typeof structured?.agentId === "string"
      ? { agentId: structured.agentId }
      : {}),
    ...(scope ? { scope } : {}),
    ...(object ? { object } : {}),
    ...(source ? { source } : {}),
    ...(input.detail ? { detail: input.detail } : {}),
    ...(asRecord(structured?.metadata)
      ? { metadata: asRecord(structured?.metadata) }
      : {}),
  };
}

function actionInvocationFromTool(
  run: ProtocolRun,
  tool: AgentChatRuntimeToolCall,
  metadata: Record<string, unknown> | undefined,
): AgentActionInvocation | undefined {
  const action = asRecord(agentNativeMetadata(metadata)?.action);
  if (!action || typeof action.name !== "string" || !action.name.trim()) {
    return undefined;
  }
  return {
    id:
      typeof action.invocationId === "string" && action.invocationId
        ? action.invocationId
        : tool.id,
    action: action.name,
    threadId: run.threadId,
    runId: run.runId,
    ...(typeof action.messageId === "string"
      ? { messageId: action.messageId }
      : {}),
    ...(typeof action.widgetId === "string"
      ? { widgetId: action.widgetId }
      : {}),
    ...(typeof action.itemId === "string" ? { itemId: action.itemId } : {}),
    ...(tool.input === undefined ? {} : { payload: tool.input }),
    ...(metadata ? { metadata } : {}),
  };
}

function actionResultFromTool(input: {
  invocation: AgentActionInvocation;
  status: AgentToolCall["status"];
  result?: unknown;
  resultText?: string;
  error?: AgentError;
  metadata?: Record<string, unknown>;
}): AgentActionResult {
  const status =
    input.status === "completed"
      ? "completed"
      : input.status === "cancelled"
        ? "cancelled"
        : "failed";
  const error =
    status === "failed"
      ? (input.error ?? {
          code: "tool_error",
          message:
            input.resultText?.trim() ||
            `Action ${input.invocation.action} failed.`,
        })
      : input.error;
  return {
    invocationId: input.invocation.id,
    status,
    ...(input.result !== undefined
      ? { data: input.result }
      : input.resultText !== undefined
        ? { data: input.resultText }
        : {}),
    ...(error ? { error } : {}),
    ...(input.metadata ? { metadata: input.metadata } : {}),
  };
}

function runtimeToolToProtocolTool(
  tool: AgentChatRuntimeToolCall,
  status: AgentToolCall["status"] = "running",
  result?: unknown,
  error?: AgentError,
  messageId?: string,
): AgentToolCall {
  return {
    id: tool.id,
    name: tool.name,
    input: tool.input,
    status,
    output: result,
    error,
    ...(messageId ? { messageId } : {}),
    ...(tool.metadata ? { metadata: tool.metadata } : {}),
  };
}

function runtimeUsageToProtocolUsage(usage: AgentChatRuntimeUsage): AgentUsage {
  return {
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    totalTokens: usage.totalTokens,
    cost: usage.costCents === undefined ? undefined : usage.costCents / 100,
    currency: usage.costCents === undefined ? undefined : "USD",
  };
}

function runtimeCapabilitiesToProtocolCapabilities(
  capabilities: AgentChatRuntimeCapabilities,
): AgentCapabilities {
  const citations =
    capabilities.rich?.citations === true ||
    capabilities.rich?.annotations === true
      ? true
      : capabilities.rich?.citations === false &&
          capabilities.rich?.annotations === false
        ? false
        : undefined;
  const multiAgentActivity =
    capabilities.rich?.participants === true ||
    capabilities.rich?.interactions === true ||
    capabilities.rich?.tasks === true
      ? true
      : capabilities.rich?.participants === false &&
          capabilities.rich?.interactions === false &&
          capabilities.rich?.tasks === false
        ? false
        : undefined;
  return {
    protocolVersion: AGENTKIT_PROTOCOL_VERSION,
    activities: capabilities.tools?.events,
    attachments: capabilities.messages.attachments,
    widgets: capabilities.rich?.widgets,
    approvals: capabilities.tools?.approvals,
    connectionRequests: capabilities.rich?.connectionRequests,
    citations,
    clientEffects: capabilities.rich?.clientEffects,
    multiAgentActivity,
    taskGroups: capabilities.rich?.taskGroups,
    resumableRuns: capabilities.resumableRuns === true,
    threadHistory: capabilities.messages.history,
    threadForking: capabilities.sessions?.fork,
    modelSelection: capabilities.models?.selectable,
    toolSelection: capabilities.tools?.hostTools,
    codeExecution: capabilities.tools?.hostTools,
    artifacts: Boolean(capabilities.artifacts),
    smartObjects: Boolean(capabilities.artifacts),
  };
}

function capabilityDescriptor(
  id: AgentCapabilityId,
  state: "available" | "degraded" | "unavailable" | "unsupported",
  description?: string,
): AgentCapabilityDescriptor {
  if (state === "available") return { id, state, description };
  if (state === "unsupported") {
    return {
      id,
      state,
      description,
      error: createCapabilityUnsupportedError(id, {
        message: description ?? `The ${id} capability is unsupported.`,
      }),
    };
  }
  return {
    id,
    state,
    description,
    error: createCapabilityUnavailableError(id, {
      message: description ?? `The ${id} capability is currently unavailable.`,
      retryable: state === "unavailable",
    }),
  };
}

function runtimeBooleanCapabilityState(
  value: boolean | undefined,
): "available" | "unavailable" | "unsupported" {
  return value === true
    ? "available"
    : value === false
      ? "unsupported"
      : "unavailable";
}

function runtimeSessionToThread(
  session: AgentChatRuntimeSessionSummary,
  now: () => string,
): {
  id: string;
  createdAt: string;
  updatedAt: string;
  title?: string;
  status: "active";
  metadata?: Record<string, unknown>;
} {
  const createdAt = session.createdAt ?? now();
  return {
    id: session.threadId ?? session.id,
    createdAt,
    updatedAt: session.updatedAt ?? createdAt,
    title: session.title,
    status: "active",
    metadata: {
      ...session.metadata,
      runtimeId: session.runtimeId,
      ...(session.status ? { runtimeStatus: session.status } : {}),
    },
  };
}

function isTerminalReason(reason: string | undefined): boolean {
  return reason !== "tool-use";
}

function protocolError(error: unknown, code = "runtime_error"): AgentError {
  const value = asRecord(error);
  return {
    code: typeof value?.code === "string" ? value.code : code,
    message: error instanceof Error ? error.message : String(error),
    ...(value?.details === undefined ? {} : { details: value.details }),
    ...(typeof value?.retryable === "boolean"
      ? { retryable: value.retryable }
      : {}),
  };
}

/**
 * Adapts Core's session/turn runtime into the standalone AgentKit transport.
 * The event log is intentionally owned here: Core turns are one-shot streams,
 * while protocol subscribers may reconnect with an `afterSequence` cursor.
 */
export function createAgentKitProtocolAdapter(
  runtime: AgentChatRuntime,
  options: CreateAgentKitProtocolAdapterOptions = {},
): AgentKitProtocolAdapter {
  const now = options.now ?? defaultNow;
  const createId = options.createId ?? defaultCreateId;
  const textFormat = options.textFormat;
  const maxRetainedEvents =
    options.maxRetainedEvents ?? DEFAULT_MAX_RETAINED_EVENTS;
  if (!Number.isInteger(maxRetainedEvents) || maxRetainedEvents < 1) {
    throw new TypeError("maxRetainedEvents must be a positive integer.");
  }
  const maxRetainedRuns = options.maxRetainedRuns ?? DEFAULT_MAX_RETAINED_RUNS;
  if (!Number.isInteger(maxRetainedRuns) || maxRetainedRuns < 1) {
    throw new TypeError("maxRetainedRuns must be a positive integer.");
  }
  const retainedRunTtlMs =
    options.retainedRunTtlMs ?? DEFAULT_RETAINED_RUN_TTL_MS;
  if (!Number.isFinite(retainedRunTtlMs) || retainedRunTtlMs < 1) {
    throw new TypeError("retainedRunTtlMs must be a positive number.");
  }
  const sessions = new Map<string, Promise<AgentChatRuntimeSession>>();
  const runs = new Map<string, ProtocolRun>();
  const runtimeRunAliases = new Map<string, ProtocolRun>();
  const pendingQueuePromotionRuns = new Map<string, Promise<string>>();
  const disposedSessions = new WeakSet<AgentChatRuntimeSession>();
  let retentionTimer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;
  // Disposal closes this adapter's own readers. It never cancels a server
  // run: unmounting a view is not a request to stop the agent.
  const readers = new AbortController();
  const readRunState = runtime.readRunState?.bind(runtime);
  const subscribeToRuntimeRun = runtime.subscribe?.bind(runtime);
  const runAuthority =
    readRunState && subscribeToRuntimeRun
      ? { readRunState, subscribe: subscribeToRuntimeRun }
      : undefined;

  async function readAuthoritativeRunState(input: {
    sessionId: string;
    runId?: string;
    turnId?: string;
    includePendingConnectionRequest?: boolean;
    signal?: AbortSignal;
  }): Promise<RunAuthorityRead> {
    if (!runAuthority) {
      throw new Error("The runtime does not provide run authority.");
    }
    const { signal, ...request } = input;
    try {
      const state = await runAuthority.readRunState({
        ...request,
        abortSignal: signal
          ? AbortSignal.any([readers.signal, signal])
          : readers.signal,
      });
      signal?.throwIfAborted();
      return { kind: "read", state };
    } catch (error) {
      signal?.throwIfAborted();
      const failure = asRecord(error);
      return failure?.retryable === false
        ? {
            kind: "refused",
            ...(typeof failure.status === "number"
              ? { status: failure.status }
              : {}),
          }
        : { kind: "unreachable", error };
    }
  }

  function timeMs(value = now()): number {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : Date.now();
  }

  function runtimeRunAliasKey(threadId: string, runtimeRunId: string): string {
    return JSON.stringify([threadId, runtimeRunId]);
  }

  function findRun(threadId: string, runId: string): ProtocolRun | undefined {
    const run = runs.get(runId);
    if (run?.threadId === threadId) return run;
    const aliasKey = runtimeRunAliasKey(threadId, runId);
    const aliasedRun = runtimeRunAliases.get(aliasKey);
    if (!aliasedRun) return undefined;
    if (runs.get(aliasedRun.runId) !== aliasedRun) {
      runtimeRunAliases.delete(aliasKey);
      return undefined;
    }
    return aliasedRun;
  }

  function findRunByTurnId(
    threadId: string,
    turnId: string,
  ): ProtocolRun | undefined {
    const owners = [...runs.values()].filter(
      (run) => run.threadId === threadId && run.turn.id === turnId,
    );
    const activeOwners = owners.filter((run) => !isRunTerminal(run));
    if (activeOwners.length > 1) {
      throw new Error(
        `Turn ${turnId} is owned by multiple active AgentKit runs in thread ${threadId}.`,
      );
    }
    return activeOwners[0] ?? owners.at(-1);
  }

  function indexRun(
    run: ProtocolRun,
    runtimeRunId = run.turn.runId ?? run.runId,
    allowReplay = false,
  ): ProtocolRun {
    const existingRun = runs.get(run.runId);
    if (existingRun && existingRun !== run) {
      if (
        allowReplay &&
        existingRun.threadId === run.threadId &&
        existingRun.turn.id !== undefined &&
        existingRun.turn.id === run.turn.id
      ) {
        return existingRun;
      }
      throw new Error(`Duplicate AgentKit run id: ${run.runId}`);
    }
    if (runtimeRunId && runtimeRunId !== run.runId) {
      const conflictingRun = runs.get(runtimeRunId);
      if (conflictingRun?.threadId === run.threadId) {
        throw new Error(
          `Runtime run id ${runtimeRunId} conflicts with an AgentKit run id.`,
        );
      }
      const aliasKey = runtimeRunAliasKey(run.threadId, runtimeRunId);
      const previousRun = runtimeRunAliases.get(aliasKey);
      if (
        previousRun &&
        previousRun !== run &&
        runs.get(previousRun.runId) === previousRun &&
        !isRunTerminal(previousRun)
      ) {
        throw new Error(
          `Runtime run id ${runtimeRunId} is already owned by active AgentKit run ${previousRun.runId}.`,
        );
      }
      runtimeRunAliases.set(aliasKey, run);
    }
    runs.set(run.runId, run);
    return run;
  }

  async function resolveRuntimeRunOwner(
    threadId: string,
    runtimeRunId: string,
    sessionId?: string,
    authorityRead?: RunAuthorityRead,
    signal?: AbortSignal,
  ): Promise<{ owner?: ProtocolRun; read?: RunAuthorityRead }> {
    if (!runAuthority) return {};
    const candidates = [...runs.values()].filter(
      (run) =>
        run.threadId === threadId &&
        !isRunTerminal(run) &&
        Boolean(run.turn.id),
    );
    const candidate = candidates[0];
    const resolvedSessionId = sessionId ?? candidate?.session.id;
    if (!resolvedSessionId) return {};

    const read =
      authorityRead ??
      (await readAuthoritativeRunState({
        sessionId: resolvedSessionId,
        runId: runtimeRunId,
        signal,
      }));
    if (read.kind !== "read") return { read };
    const { state } = read;
    if (state.status === "missing" || !state.turnId) return { read };

    const current = findRun(threadId, runtimeRunId);
    if (current?.turn.id === state.turnId) return { owner: current, read };

    const pendingQueuePromotion = pendingQueuePromotionRuns.get(
      JSON.stringify([threadId, state.turnId]),
    );
    if (pendingQueuePromotion) {
      try {
        const runId = await pendingQueuePromotion;
        const owner = findRun(threadId, runId);
        if (owner?.turn.id === state.turnId) {
          const currentOwner = findRun(threadId, runtimeRunId);
          if (currentOwner) {
            return currentOwner.turn.id === state.turnId
              ? { owner: currentOwner, read }
              : { read };
          }
          indexRun(owner, runtimeRunId);
          return { owner, read };
        }
      } catch {
        // coercion-ok: startRun surfaces this rejection; restore from the separate authoritative read.
      }
    }

    const currentCandidates = [...runs.values()].filter(
      (run) =>
        run.threadId === threadId &&
        !isRunTerminal(run) &&
        Boolean(run.turn.id),
    );
    const owners = currentCandidates.filter(
      (run) => run.turn.id === state.turnId,
    );
    if (owners.length !== 1) return { read };
    const owner = owners[0];
    if (current) return { read, ...(current === owner ? { owner } : {}) };

    // The server can expose a successor before this run's stream follows it.
    indexRun(owner, runtimeRunId);
    return { owner, read };
  }

  function removeRun(run: ProtocolRun): void {
    if (runs.get(run.runId) === run) runs.delete(run.runId);
    for (const [aliasKey, aliasedRun] of runtimeRunAliases) {
      if (aliasedRun === run) runtimeRunAliases.delete(aliasKey);
    }
  }

  function touchRun(run: ProtocolRun): void {
    run.lastAccessedAtMs = timeMs();
  }

  function clearRetentionTimer(): void {
    if (retentionTimer === undefined) return;
    clearTimeout(retentionTimer);
    retentionTimer = undefined;
  }

  function scheduleRetentionSweep(referenceTimeMs: number): void {
    clearRetentionTimer();
    if (disposed) return;
    const nextExpiry = [...runs.values()]
      .filter(
        (run) =>
          isRunTerminal(run) &&
          run.activeReaders === 0 &&
          run.terminalAtMs !== undefined,
      )
      .reduce<number | undefined>((earliest, run) => {
        const expiry = run.terminalAtMs! + retainedRunTtlMs;
        return earliest === undefined || expiry < earliest ? expiry : earliest;
      }, undefined);
    if (nextExpiry === undefined) return;
    retentionTimer = setTimeout(
      () => {
        retentionTimer = undefined;
        pruneRetainedRuns();
      },
      Math.min(Math.max(0, nextExpiry - referenceTimeMs), MAX_TIMER_DELAY_MS),
    );
    const timer = retentionTimer as unknown as { unref?: () => void };
    timer.unref?.();
  }

  function pruneRetainedRuns(referenceTimeMs = timeMs()): void {
    const evictable = [...runs.values()].filter(
      (run) => isRunTerminal(run) && run.activeReaders === 0,
    );
    for (const run of evictable) {
      if (
        run.terminalAtMs !== undefined &&
        referenceTimeMs - run.terminalAtMs >= retainedRunTtlMs
      ) {
        removeRun(run);
      }
    }

    const retainedCompleted = [...runs.values()]
      .filter((run) => isRunTerminal(run) && run.activeReaders === 0)
      .sort((left, right) => left.lastAccessedAtMs - right.lastAccessedAtMs);
    while (retainedCompleted.length > maxRetainedRuns) {
      const run = retainedCompleted.shift();
      if (run) removeRun(run);
    }
    scheduleRetentionSweep(referenceTimeMs);
  }

  const derivedCapabilities: AgentCapabilities = {
    ...runtimeCapabilitiesToProtocolCapabilities(runtime.capabilities),
    resumableRuns:
      runtime.capabilities.resumableRuns === true &&
      (runtime.resume !== undefined || runtime.subscribe !== undefined),
  };
  const capabilities: AgentCapabilities = {
    ...derivedCapabilities,
    ...options.capabilities,
    actions: Boolean(
      options.operations?.invokeAction &&
      options.capabilities?.actions !== false,
    ),
    feedback: Boolean(
      options.operations?.submitFeedback &&
      options.capabilities?.feedback !== false,
    ),
    uploads: Boolean(
      options.operations?.createUpload &&
      options.operations.completeUpload &&
      options.capabilities?.uploads !== false,
    ),
    durableThreadSnapshots: Boolean(
      (options.operations?.getThreadSnapshot ||
        (runtime.getSession && runtime.capabilities.sessions?.persistent)) &&
      options.capabilities?.durableThreadSnapshots !== false,
    ),
    messageQueue: Boolean(
      options.operations?.listQueuedMessages &&
      options.operations.queueMessage &&
      options.operations.steerQueuedMessage &&
      options.operations.removeQueuedMessage &&
      options.capabilities?.messageQueue !== false,
    ),
    threadHistory: Boolean(
      (options.operations?.getThread ||
        options.operations?.getThreadSnapshot ||
        options.operations?.listThreads ||
        ((runtime.getSession || runtime.listSessions) &&
          derivedCapabilities.threadHistory)) &&
      options.capabilities?.threadHistory !== false,
    ),
    threadForking: Boolean(
      (options.operations?.forkThread ||
        (derivedCapabilities.threadForking && runtime.getSession)) &&
      options.capabilities?.threadForking !== false,
    ),
    approvals: Boolean(
      derivedCapabilities.approvals &&
      options.capabilities?.approvals !== false,
    ),
    connectionRequests: Boolean(
      derivedCapabilities.connectionRequests &&
      runtime.capabilities.rich?.connectionRequests !== false,
    ),
    resumableRuns: Boolean(
      derivedCapabilities.resumableRuns &&
      (runtime.resume || runtime.subscribe) &&
      options.capabilities?.resumableRuns !== false,
    ),
    "x-run-replay-retention": {
      maxEventsPerRun: maxRetainedEvents,
      maxCompletedRuns: maxRetainedRuns,
      completedRunTtlMs: retainedRunTtlMs,
      guarantee:
        "Active runs are never evicted. Completed runs remain replayable until their TTL expires unless the completed-run LRU bound is reached first.",
    },
    "x-extensions": runtime.capabilities.rich?.extensions,
    "x-upload-progress": runtime.capabilities.rich?.uploadProgress,
  };

  function descriptorForCapability(
    id: AgentCapabilityId,
  ): AgentCapabilityDescriptor {
    if (id === "resumableRuns") {
      return capabilityDescriptor(
        id,
        runtimeBooleanCapabilityState(capabilities.resumableRuns),
        capabilities.resumableRuns
          ? "The runtime can resume durable runs after a stream disconnect or process restart."
          : "Run replay is process-local because the runtime does not provide durable resumption.",
      );
    }
    if (id === "uploads" && capabilities.uploads !== true) {
      if (runtime.capabilities.rich?.uploadProgress === true) {
        return capabilityDescriptor(
          id,
          "degraded",
          "Upload progress events are available, but upload lifecycle operations are not wired.",
        );
      }
      return capabilityDescriptor(
        id,
        "unsupported",
        "Upload lifecycle operations are not wired.",
      );
    }
    if (id === "widgets") {
      return capabilityDescriptor(
        id,
        runtimeBooleanCapabilityState(runtime.capabilities.rich?.widgets),
      );
    }
    if (id === "citations") {
      return capabilityDescriptor(
        id,
        runtimeBooleanCapabilityState(derivedCapabilities.citations),
      );
    }
    if (id === "clientEffects") {
      return capabilityDescriptor(
        id,
        runtimeBooleanCapabilityState(runtime.capabilities.rich?.clientEffects),
      );
    }
    if (id === "multiAgentActivity") {
      return capabilityDescriptor(
        id,
        runtimeBooleanCapabilityState(derivedCapabilities.multiAgentActivity),
      );
    }
    if (id === "taskGroups") {
      return capabilityDescriptor(
        id,
        runtimeBooleanCapabilityState(runtime.capabilities.rich?.taskGroups),
      );
    }
    if (id.startsWith("x-")) {
      const value = capabilities[id];
      return capabilityDescriptor(
        id,
        runtimeBooleanCapabilityState(
          typeof value === "boolean" ? value : undefined,
        ),
      );
    }
    const value = capabilities[id as keyof AgentCapabilities];
    const available =
      id === "reasoning"
        ? value === "summary" || value === "full"
        : value === true;
    const unsupported = id === "reasoning" ? value === "none" : value === false;
    return capabilityDescriptor(
      id,
      available ? "available" : unsupported ? "unsupported" : "unavailable",
    );
  }

  function getSession(
    threadId: string,
    metadata?: Record<string, unknown>,
  ): Promise<AgentChatRuntimeSession> {
    if (disposed) {
      return Promise.reject(new Error("The AgentKit adapter is disposed."));
    }
    let session = sessions.get(threadId);
    if (!session) {
      session = (async () => {
        const existing = runtime.getSession
          ? await runtime.getSession({ sessionId: threadId })
          : null;
        const resolved =
          existing ??
          (await runtime.createSession({
            id: threadId,
            threadId,
            metadata: mergeTrustedProtocolMetadata(options.metadata, metadata),
          }));
        if (disposed) {
          await disposeSession(resolved);
          throw new Error(
            "The AgentKit adapter was disposed during session creation.",
          );
        }
        return resolved;
      })();
      sessions.set(threadId, session);
      void session.catch(() => {
        if (sessions.get(threadId) === session) sessions.delete(threadId);
      });
    }
    return session;
  }

  async function restoreRunFromRuntime(
    input: {
      threadId: string;
      runId: string;
      signal?: AbortSignal;
    },
    restoreOptions: { includePendingConnectionRequest?: boolean } = {},
  ): Promise<ProtocolRun> {
    const readPendingConnectionRequestState = async (
      sessionId: string,
      runId: string,
    ): Promise<ServerRunState> => {
      if (!runAuthority) {
        throw restoredConnectionRequestUnverifiedError();
      }
      const read = await readAuthoritativeRunState({
        sessionId,
        runId,
        includePendingConnectionRequest: true,
        signal: input.signal,
      });
      if (
        read.kind !== "read" ||
        !("pendingConnectionRequestId" in read.state) ||
        read.state.pendingConnectionRequestId === undefined
      ) {
        throw restoredConnectionRequestUnverifiedError();
      }
      return read.state;
    };
    if (
      capabilities.resumableRuns !== true ||
      (!runtime.resume && !runtime.subscribe)
    ) {
      throw new Error(`Unknown AgentKit run: ${input.runId}`);
    }
    const initialResolution = await resolveRuntimeRunOwner(
      input.threadId,
      input.runId,
      undefined,
      undefined,
      input.signal,
    );
    if (initialResolution.owner) {
      if (restoreOptions.includePendingConnectionRequest && runAuthority) {
        const state = await readPendingConnectionRequestState(
          initialResolution.owner.session.id,
          initialResolution.owner.turn.runId ?? input.runId,
        );
        initialResolution.owner.restoredPendingConnectionRequestId =
          state.pendingConnectionRequestId;
        initialResolution.owner.restoredRunStatus = state.status;
        initialResolution.owner.initialAuthorityRead = { kind: "read", state };
      }
      if (restoreOptions.includePendingConnectionRequest) {
        initialResolution.owner.requiresRestoredConnectionRequestReplay = true;
      }
      return initialResolution.owner;
    }
    const session = await getSession(input.threadId);
    input.signal?.throwIfAborted();
    const resolution = await resolveRuntimeRunOwner(
      input.threadId,
      input.runId,
      session.id,
      initialResolution.read,
      input.signal,
    );
    if (resolution.owner) {
      if (restoreOptions.includePendingConnectionRequest && runAuthority) {
        const state = await readPendingConnectionRequestState(
          resolution.owner.session.id,
          resolution.owner.turn.runId ?? input.runId,
        );
        resolution.owner.restoredPendingConnectionRequestId =
          state.pendingConnectionRequestId;
        resolution.owner.restoredRunStatus = state.status;
        resolution.owner.initialAuthorityRead = { kind: "read", state };
      }
      if (restoreOptions.includePendingConnectionRequest) {
        resolution.owner.requiresRestoredConnectionRequestReplay = true;
      }
      return resolution.owner;
    }
    const restoreRead =
      restoreOptions.includePendingConnectionRequest && runAuthority
        ? await readAuthoritativeRunState({
            sessionId: session.id,
            runId:
              resolution.read?.kind === "read" &&
              resolution.read.state.status !== "missing"
                ? resolution.read.state.runId
                : input.runId,
            includePendingConnectionRequest: true,
            signal: input.signal,
          })
        : resolution.read;
    if (
      restoreOptions.includePendingConnectionRequest &&
      runAuthority &&
      (restoreRead?.kind !== "read" ||
        !("pendingConnectionRequestId" in restoreRead.state) ||
        restoreRead.state.pendingConnectionRequestId === undefined)
    ) {
      throw restoredConnectionRequestUnverifiedError();
    }
    input.signal?.throwIfAborted();
    const state = restoreRead?.kind === "read" ? restoreRead.state : undefined;
    const resumeInput = {
      sessionId: session.id,
      runId: input.runId,
      after: 0,
      abortSignal: input.signal
        ? AbortSignal.any([readers.signal, input.signal])
        : readers.signal,
    };
    // With a run authority, a restored run starts as a closed stream so its
    // first read goes through the same server check as every reconnect.
    const turn: AgentChatRuntimeTurn = runAuthority
      ? {
          ...(state?.status !== "missing" && state?.turnId
            ? { id: state.turnId }
            : {}),
          sessionId: session.id,
          runId:
            state && state.status !== "missing" ? state.runId : input.runId,
          events: (async function* () {})(),
        }
      : runtime.resume
        ? await runtime.resume(resumeInput)
        : {
            id: input.runId,
            sessionId: session.id,
            runId: input.runId,
            events: await runtime.subscribe!(resumeInput),
          };
    if (input.signal?.aborted) {
      await closeDiscardedTurnEvents(turn);
      input.signal.throwIfAborted();
    }
    const metadata = mergeTrustedProtocolMetadata(options.metadata, {
      [AGENT_NATIVE_PROTOCOL_METADATA_KEY]: {
        observability: {
          protocolRunId: input.runId,
          runtimeRunId: turn.runId ?? input.runId,
          runtimeId: runtime.id,
          sessionId: session.id,
          ...(turn.id !== undefined ? { turnId: turn.id } : {}),
          threadId: input.threadId,
          resumed: true,
        } satisfies AgentNativeProtocolMetadata["observability"],
      } satisfies AgentNativeProtocolMetadata,
    });
    const run: ProtocolRun = {
      runId: input.runId,
      threadId: input.threadId,
      session,
      ...(state?.status !== "missing" && state?.startMessageId
        ? { startMessageId: state.startMessageId }
        : {}),
      turn: runAuthority
        ? turn
        : {
            ...turn,
            id: turn.id ?? input.runId,
            sessionId: session.id,
            runId: input.runId,
          },
      events: [],
      firstRetainedSequence: 1,
      sequence: 0,
      status: "running",
      lastAccessedAtMs: timeMs(),
      activeReaders: 0,
      metadata,
      activeMessageCompleted: false,
      pendingWidgets: new Map(),
      actions: new Map(),
      activeTools: new Map(),
      pendingToolMessageAssociations: new Map(),
      activeActivities: new Map(),
      terminalAppendDepth: 0,
      pumpPromise: null,
      continuationPromise: null,
      phase: { type: runAuthority ? "followingSuccessor" : "streaming" },
      ...(restoreOptions.includePendingConnectionRequest
        ? { requiresRestoredConnectionRequestReplay: true }
        : {}),
      listeners: new Set(),
    };
    const indexedRun = indexRun(run, turn.runId ?? input.runId, true);
    if (indexedRun !== run) {
      await closeDiscardedTurnEvents(turn);
      return indexedRun;
    }
    if (restoreRead) run.initialAuthorityRead = restoreRead;
    if (state && "pendingConnectionRequestId" in state) {
      run.restoredPendingConnectionRequestId = state.pendingConnectionRequestId;
      run.restoredRunStatus = state.status;
    }
    append(run, {
      type: "run.started",
      agentId: runtime.id,
      metadata,
    });
    append(run, { type: "run.status", status: "running" });
    ensurePump(run);
    return run;
  }

  /**
   * Registers a run the runtime just started and begins reading it. A disposed
   * adapter keeps no run it can no longer read.
   */
  async function openStartedRun(
    threadId: string,
    session: AgentChatRuntimeSession,
    turn: AgentChatRuntimeTurn,
    turnMetadata: Record<string, unknown> | undefined,
    observability?: Record<string, unknown>,
    start: {
      attachReplayedRun?: boolean;
      messageId?: string;
      queuedMessageId?: string;
    } = {},
  ): Promise<string> {
    const runId = turn.runId ?? turn.id ?? createId("run");
    const runMetadata = withQueuedMessageIdMetadata(
      mergeTrustedProtocolMetadata(
        options.metadata,
        turnMetadata,
        turn.metadata,
        {
          [AGENT_NATIVE_PROTOCOL_METADATA_KEY]: {
            observability: {
              protocolRunId: runId,
              ...(turn.runId === undefined ? {} : { runtimeRunId: turn.runId }),
              runtimeId: runtime.id,
              sessionId: session.id,
              ...(turn.id === undefined ? {} : { turnId: turn.id }),
              threadId,
              ...observability,
            },
          } satisfies AgentNativeProtocolMetadata,
        },
      ),
      start.queuedMessageId,
    );
    setRuntimeRunIdMetadata(runMetadata, turn.runId);
    setRuntimeTurnIdMetadata(runMetadata, turn.id);
    const run: ProtocolRun = {
      runId,
      threadId,
      session,
      ...(start.messageId === undefined
        ? {}
        : { startMessageId: start.messageId }),
      turn,
      events: [],
      firstRetainedSequence: 1,
      sequence: 0,
      status: "queued",
      lastAccessedAtMs: timeMs(),
      activeReaders: 0,
      metadata: runMetadata,
      activeMessageCompleted: false,
      pendingWidgets: new Map(),
      actions: new Map(),
      activeTools: new Map(),
      pendingToolMessageAssociations: new Map(),
      activeActivities: new Map(),
      terminalAppendDepth: 0,
      pumpPromise: null,
      continuationPromise: null,
      phase: { type: "streaming" },
      listeners: new Set(),
    };
    if (disposed) {
      await disposeSession(session).catch(() => undefined);
      throw new Error(
        "The AgentKit adapter was disposed during turn creation.",
      );
    }
    const existingRun = start.attachReplayedRun
      ? findRun(threadId, runId)
      : undefined;
    if (existingRun) {
      if (
        start.messageId === undefined ||
        existingRun.startMessageId !== start.messageId
      ) {
        await closeDiscardedTurnEvents(turn);
        throw new Error(`Duplicate AgentKit run id: ${runId}`);
      }
      const isRuntimeAlias = existingRun.runId !== runId;
      const isSameRuntimeTurn =
        existingRun.turn.id !== undefined && existingRun.turn.id === turn.id;
      if (isRuntimeAlias && !isSameRuntimeTurn && !isRunTerminal(existingRun)) {
        await closeDiscardedTurnEvents(turn);
        throw new Error(`Duplicate AgentKit run id: ${runId}`);
      }
      if (!isRuntimeAlias || isSameRuntimeTurn) {
        await closeDiscardedTurnEvents(turn);
        touchRun(existingRun);
        ensurePump(existingRun);
        // Protocol run IDs are authoritative. Runtime aliases only match the turn that
        // created them.
        return existingRun.runId;
      }
    }
    pruneRetainedRuns(run.lastAccessedAtMs);
    let indexedRun: ProtocolRun;
    try {
      indexedRun = indexRun(run, turn.runId, start.attachReplayedRun === true);
    } catch (error) {
      await closeDiscardedTurnEvents(turn);
      throw error;
    }
    if (indexedRun !== run) {
      await closeDiscardedTurnEvents(turn);
      return indexedRun.runId;
    }
    append(run, {
      type: "run.started",
      agentId: runtime.id,
      metadata: runMetadata,
    });
    append(run, { type: "run.status", status: "running" });
    ensurePump(run);
    return runId;
  }

  async function disposeSession(
    session: AgentChatRuntimeSession,
  ): Promise<void> {
    if (disposedSessions.has(session)) return;
    disposedSessions.add(session);
    await session.dispose?.();
  }

  function drainDiscardedTurnEventIterator(
    iterator: AsyncIterator<AgentChatRuntimeEvent>,
  ): void {
    void (async () => {
      try {
        while (!(await iterator.next()).done) {}
      } catch (error) {
        console.warn(
          "[agentkit] Could not drain a discarded runtime event stream",
          error,
        );
      }
    })();
  }

  async function closeDiscardedTurnEvents(
    turn: AgentChatRuntimeTurn,
  ): Promise<void> {
    const iterator = turn.events[Symbol.asyncIterator]();
    let drainStarted = false;
    const drain = () => {
      if (drainStarted) return;
      drainStarted = true;
      drainDiscardedTurnEventIterator(iterator);
    };
    if (!turn.closeEvents && !iterator.return) {
      drain();
      return;
    }

    const attemptCleanup = (cleanup: () => unknown) => {
      try {
        void Promise.resolve(cleanup()).catch((error) => {
          console.warn(
            "[agentkit] Could not close a discarded runtime event stream",
            error,
          );
          drain();
        });
      } catch (error) {
        console.warn(
          "[agentkit] Could not close a discarded runtime event stream",
          error,
        );
        drain();
      }
    };

    if (turn.closeEvents) attemptCleanup(() => turn.closeEvents?.());
    if (iterator.return) attemptCleanup(() => iterator.return?.());
  }

  function append(run: ProtocolRun, event: ProtocolEventInput): void {
    const lastType = run.events.at(-1)?.type;
    const terminalStatus =
      event.type === "run.completed" ||
      (event.type === "run.status" && event.status === "completed")
        ? "completed"
        : event.type === "run.failed" ||
            (event.type === "run.status" && event.status === "failed")
          ? "failed"
          : event.type === "run.cancelled" ||
              (event.type === "run.status" && event.status === "cancelled")
            ? "cancelled"
            : undefined;
    const terminalFollowup =
      isRunTerminal(run) &&
      lastType === "run.status" &&
      ((run.status === "completed" && event.type === "run.completed") ||
        (run.status === "failed" && event.type === "run.failed") ||
        (run.status === "cancelled" && event.type === "run.cancelled"));
    if (
      lastType === "run.completed" ||
      lastType === "run.failed" ||
      lastType === "run.cancelled"
    ) {
      return;
    }
    if (
      isRunTerminal(run) &&
      run.terminalAppendDepth === 0 &&
      !terminalFollowup &&
      !(terminalStatus && !isTerminalRunStatus(run.status))
    ) {
      return;
    }
    if (terminalStatus && run.terminalAppendDepth === 0) {
      run.terminalAppendDepth = 1;
      try {
        appendTerminalFollowups(run, event, terminalStatus);
        append(run, event);
      } finally {
        run.terminalAppendDepth = 0;
      }
      return;
    }
    const { occurredAt: eventTime, ...payload } = event;
    const sequence = run.sequence + 1;
    run.sequence = sequence;
    const protocolEvent = {
      ...payload,
      id: `${run.runId}:${sequence}`,
      threadId: run.threadId,
      runId: run.runId,
      sequence,
      occurredAt: eventTime ?? now(),
      metadata: mergeProtocolMetadata(
        run.metadata,
        event.metadata,
        // A resumed stream may start after run.started. Only the run owner can
        // associate the terminal event with the initiating AgentKit message.
        event.type === "run.failed" &&
          asRecord(event.error)?.code === EXECUTION_LEASE_LOST_ERROR.code
          ? { "x-agent-native.startMessageId": run.startMessageId ?? null }
          : undefined,
      ),
    } as AgentEvent;
    run.events.push(protocolEvent);
    if (
      protocolEvent.type === "message.completed" &&
      protocolEvent.message.id === run.activeMessageId
    ) {
      run.activeMessageCompleted = true;
    }
    if (
      protocolEvent.type === "activity.started" ||
      protocolEvent.type === "activity.updated" ||
      protocolEvent.type === "activity.completed"
    ) {
      if (protocolEvent.activity.status === "running") {
        run.activeActivities.set(
          protocolEvent.activity.id,
          protocolEvent.activity,
        );
      } else {
        run.activeActivities.delete(protocolEvent.activity.id);
      }
    }
    if (protocolEvent.type === "tool.started") {
      run.activeTools.set(protocolEvent.toolCall.id, protocolEvent.toolCall);
    } else if (protocolEvent.type === "tool.updated") {
      if (protocolEvent.toolCall.status === "running") {
        run.activeTools.set(protocolEvent.toolCall.id, protocolEvent.toolCall);
      } else {
        run.activeTools.delete(protocolEvent.toolCall.id);
      }
    }
    if (run.events.length > maxRetainedEvents) {
      run.events.splice(0, run.events.length - maxRetainedEvents);
      run.firstRetainedSequence = run.events[0]?.sequence ?? run.sequence + 1;
    }
    let becameTerminal = false;
    if (protocolEvent.type === "run.status") {
      run.status = protocolEvent.status;
      if (
        protocolEvent.status === "completed" ||
        protocolEvent.status === "failed" ||
        protocolEvent.status === "cancelled"
      ) {
        run.completedAt = protocolEvent.occurredAt;
        run.terminalAtMs = timeMs(protocolEvent.occurredAt);
        run.actions.clear();
        run.phase = transition(run.phase, { type: "terminal" });
        becameTerminal = true;
      }
    } else if (protocolEvent.type === "run.started") {
      run.startedAt = protocolEvent.occurredAt;
    } else if (protocolEvent.type === "run.completed") {
      run.status = "completed";
      run.completedAt = protocolEvent.occurredAt;
      run.terminalAtMs = timeMs(protocolEvent.occurredAt);
      if (protocolEvent.usage !== undefined) {
        run.usage = protocolEvent.usage;
      }
      run.actions.clear();
      run.phase = transition(run.phase, { type: "terminal" });
      becameTerminal = true;
    } else if (protocolEvent.type === "run.cancelled") {
      run.status = "cancelled";
      run.completedAt = protocolEvent.occurredAt;
      run.terminalAtMs = timeMs(protocolEvent.occurredAt);
      run.actions.clear();
      run.phase = transition(run.phase, { type: "terminal" });
      becameTerminal = true;
    } else if (protocolEvent.type === "run.failed") {
      run.status = "failed";
      run.completedAt = protocolEvent.occurredAt;
      run.terminalAtMs = timeMs(protocolEvent.occurredAt);
      run.error = protocolEvent.error;
      run.actions.clear();
      run.phase = transition(run.phase, { type: "terminal" });
      becameTerminal = true;
    }
    if (
      protocolEvent.type === "run.completed" ||
      protocolEvent.type === "run.failed" ||
      protocolEvent.type === "run.cancelled"
    ) {
      reportRunOutcome(run, protocolEvent);
    }
    for (const listener of run.listeners) listener();
    if (becameTerminal) pruneRetainedRuns(run.terminalAtMs);
  }

  function reportRunOutcome(run: ProtocolRun, event: AgentEvent): void {
    if (run.outcomeReported || !options.onRunOutcome) return;
    run.outcomeReported = true;
    const failure = event.type === "run.failed" ? event.error : undefined;
    const terminalSource = run.terminalSource ?? "stream";
    try {
      options.onRunOutcome({
        runId: run.turn.runId ?? run.runId,
        threadId: run.threadId,
        ...(run.turn.requestTurnId ? { turnId: run.turn.requestTurnId } : {}),
        outcome:
          event.type === "run.completed"
            ? "succeeded"
            : event.type === "run.cancelled"
              ? "stopped"
              : runOutcomeForCode(failure?.code),
        ...(failure?.code ? { code: failure.code } : {}),
        ...(failure?.message ? { message: failure.message } : {}),
        ...(failure?.retryable !== undefined
          ? { retryable: failure.retryable }
          : {}),
        terminalSource,
        // The server's own words, reached after a stream closed under us.
        verifiedAfterPipeClosed:
          run.pipeClosedBeforeTerminal === true &&
          (terminalSource === "authority" || terminalSource === "stream"),
        resumeAttempts: run.resumeAttempts ?? 0,
        quietReads: run.quietAuthorityReads ?? 0,
        drainAttempts: run.terminalDrain?.attempts ?? 0,
      });
    } catch {
      // coercion-ok: telemetry must never change how a run ends.
    }
  }

  function appendTerminalFollowups(
    run: ProtocolRun,
    event: ProtocolEventInput,
    terminalStatus: "completed" | "failed" | "cancelled",
  ): void {
    if (run.pendingWidgets.size > 0) {
      let messageId = run.activeMessageId;
      const occurredAt = event.occurredAt ?? now();
      if (!messageId) {
        messageId = createId("message");
        run.activeMessageId = messageId;
        run.activeMessageCompleted = false;
        append(run, {
          type: "message.created",
          occurredAt,
          metadata: event.metadata,
          message: { id: messageId, role: "assistant", parts: [] },
        });
      }
      for (const widget of run.pendingWidgets.values()) {
        append(run, {
          type: "widget.updated",
          occurredAt,
          metadata: event.metadata,
          messageId,
          widget,
        });
      }
      run.pendingWidgets.clear();
    }
    if (run.activeMessageId && !run.activeMessageCompleted) {
      append(run, {
        type: "message.completed",
        occurredAt: event.occurredAt ?? now(),
        metadata: event.metadata,
        message: {
          id: run.activeMessageId,
          role: "assistant",
          status: terminalStatus === "completed" ? "complete" : "error",
          parts: [],
        },
      });
    }
    const terminalActivityStatus = terminalStatus;
    const terminalToolStatus = terminalActivityStatus;
    if (terminalToolStatus && run.activeTools.size > 0) {
      const terminalError =
        terminalToolStatus === "failed" &&
        event.error &&
        typeof event.error === "object"
          ? (event.error as AgentError)
          : undefined;
      for (const tool of [...run.activeTools.values()]) {
        append(run, {
          type: "tool.updated",
          occurredAt: event.occurredAt ?? now(),
          metadata: event.metadata,
          toolCall: {
            ...tool,
            status: terminalToolStatus,
            ...(terminalError ? { error: terminalError } : {}),
          },
        });
      }
    }
    if (terminalToolStatus && run.actions.size > 0) {
      const actionStatus =
        terminalToolStatus === "completed"
          ? "completed"
          : terminalToolStatus === "cancelled"
            ? "cancelled"
            : "failed";
      const actionError =
        actionStatus === "failed"
          ? {
              code: "run_terminated",
              message: "The run ended before the action reported a result.",
            }
          : undefined;
      for (const invocation of [...run.actions.values()]) {
        append(run, {
          type:
            actionStatus === "completed" ? "action.completed" : "action.failed",
          occurredAt: event.occurredAt ?? now(),
          metadata: event.metadata,
          result: {
            invocationId: invocation.id,
            status: actionStatus,
            ...(actionError ? { error: actionError } : {}),
          },
        });
      }
    }
    if (terminalActivityStatus && run.activeActivities.size > 0) {
      const completedAt = event.occurredAt ?? now();
      for (const activity of [...run.activeActivities.values()]) {
        append(run, {
          type: "activity.completed",
          occurredAt: completedAt,
          metadata: event.metadata,
          activity: {
            ...activity,
            status: terminalActivityStatus,
            completedAt,
          },
        });
      }
    }
    run.pendingToolMessageAssociations.clear();
  }

  function runtimeEventToProtocolEvents(
    run: ProtocolRun,
    event: AgentChatRuntimeEvent,
  ): ProtocolEventInput[] {
    dispatchChatFirstOpenFromRuntimeEvent(event);
    const base = {
      occurredAt: event.timestamp,
      metadata: mergeProtocolMetadata(run.metadata, event.metadata),
    };
    const attachPendingWidgets = (messageId: string) => {
      const widgets = [...run.pendingWidgets.values()];
      run.pendingWidgets.clear();
      return widgets.map((widget) => ({
        type: "widget.updated" as const,
        ...base,
        messageId,
        widget,
      }));
    };
    const attachPendingToolMessageAssociations = (messageId: string) => {
      const tools = [...run.pendingToolMessageAssociations.values()];
      run.pendingToolMessageAssociations.clear();
      return tools.map((toolCall) => ({
        type: "tool.updated" as const,
        ...base,
        toolCall: { ...toolCall, messageId },
      }));
    };
    const retainPendingToolMessageAssociation = (toolCall: AgentToolCall) => {
      run.pendingToolMessageAssociations.delete(toolCall.id);
      run.pendingToolMessageAssociations.set(toolCall.id, toolCall);
      // Pending links use the same bound as the replay log they can be attached to.
      while (run.pendingToolMessageAssociations.size > maxRetainedEvents) {
        const oldestToolCallId = run.pendingToolMessageAssociations
          .keys()
          .next().value;
        if (oldestToolCallId === undefined) break;
        run.pendingToolMessageAssociations.delete(oldestToolCallId);
      }
    };
    switch (event.type) {
      case "message-start":
        run.activeMessageId = event.message.id;
        run.activeMessageRole = event.message.role;
        run.activeMessageCompleted = false;
        return [
          {
            type: "message.created",
            ...base,
            message: runtimeMessageToProtocolMessage(event.message, textFormat),
          },
          ...attachPendingWidgets(event.message.id),
          ...(event.message.role === "assistant"
            ? attachPendingToolMessageAssociations(event.message.id)
            : []),
        ];
      case "message-delta":
        if (run.activeMessageId !== event.messageId) {
          run.activeMessageRole = undefined;
        }
        run.activeMessageId = event.messageId;
        run.activeMessageCompleted = false;
        if (event.delta.type === "text") {
          return [
            {
              type: "message.delta",
              ...base,
              messageId: event.messageId,
              text: event.delta.text,
              ...((event.delta.format ?? textFormat)
                ? { format: event.delta.format ?? textFormat }
                : {}),
            },
            ...attachPendingWidgets(event.messageId),
          ];
        }
        if (event.delta.type === "reasoning") {
          return [
            {
              type: "reasoning.delta",
              ...base,
              messageId: event.messageId,
              text: event.delta.text,
            },
            ...attachPendingWidgets(event.messageId),
          ];
        }
        return [
          {
            type: "x-core.message-part",
            ...base,
            payload: {
              messageId: event.messageId,
              delta: event.delta,
            },
          },
          ...attachPendingWidgets(event.messageId),
        ];
      case "message-replace":
        run.activeMessageId = event.message.id;
        run.activeMessageRole = event.message.role;
        run.activeMessageCompleted = false;
        return [
          {
            type: "message.replaced",
            ...(base.occurredAt === undefined
              ? {}
              : { occurredAt: base.occurredAt }),
            ...(base.metadata === undefined ? {} : { metadata: base.metadata }),
            message: runtimeMessageToProtocolMessage(event.message, textFormat),
          },
        ];
      case "message-done":
        run.activeMessageId = event.message.id;
        run.activeMessageRole = event.message.role;
        run.activeMessageCompleted = true;
        return [
          {
            type: "message.completed",
            ...base,
            message: runtimeMessageToProtocolMessage(event.message, textFormat),
          },
          ...attachPendingWidgets(event.message.id),
          ...(event.message.role === "assistant"
            ? attachPendingToolMessageAssociations(event.message.id)
            : []),
        ];
      case "tool-start": {
        const metadata = mergeProtocolMetadata(
          base.metadata,
          event.toolCall.metadata,
        );
        const invocation = actionInvocationFromTool(
          run,
          event.toolCall,
          metadata,
        );
        if (invocation) run.actions.set(event.toolCall.id, invocation);
        const messageId = runtimeToolMessageId(run, event.toolCall.metadata);
        const toolCall = {
          ...runtimeToolToProtocolTool(
            event.toolCall,
            "running",
            undefined,
            undefined,
            messageId,
          ),
          runId: run.runId,
        };
        if (messageId) {
          run.pendingToolMessageAssociations.delete(toolCall.id);
        } else {
          retainPendingToolMessageAssociation(toolCall);
        }
        return [
          {
            type: "tool.started",
            ...base,
            metadata,
            toolCall,
          },
          ...(invocation
            ? [
                {
                  type: "action.started" as const,
                  ...base,
                  metadata,
                  invocation,
                },
              ]
            : []),
          {
            type: "activity.started",
            ...base,
            metadata,
            activity: runtimeActivity({
              id: event.toolCall.id,
              name: event.toolCall.name,
              status: "running",
              metadata,
            }),
          },
        ];
      }
      case "tool-delta":
        return [
          {
            type: "tool.delta",
            ...base,
            toolCallId: event.toolCallId,
            inputTextDelta: event.inputTextDelta,
            outputTextDelta: event.resultTextDelta,
            metadata: {
              ...event.metadata,
              ...(event.toolName ? { toolName: event.toolName } : {}),
            },
          },
        ];
      case "tool-done": {
        const exitFailure =
          event.status === "completed" && event.toolName === RUN_CODE_TOOL_NAME
            ? runCodeResultFailure(event.resultText ?? event.result)
            : undefined;
        const status = exitFailure ? "failed" : runtimeToolStatus(event.status);
        const error = event.error
          ? protocolError(event.error, "tool_error")
          : exitFailure
            ? { code: "program_failed", message: exitFailure }
            : undefined;
        const invocation = run.actions.get(event.toolCallId);
        const previousTool = run.activeTools.get(event.toolCallId);
        const metadata =
          mergeProtocolMetadata(
            previousTool?.metadata,
            invocation?.metadata,
            event.metadata,
            base.metadata,
            {
              ...(event.completedSideEffect
                ? { completedSideEffect: true }
                : {}),
              ...(event.chatUI ? { chatUI: event.chatUI } : {}),
              ...(event.mcpApp ? { mcpApp: event.mcpApp } : {}),
            },
          ) ?? {};
        if (event.approvalPause === true) {
          metadata.approvalPause = true;
          if (event.approvalAskId) {
            metadata.approvalAskId = event.approvalAskId;
          }
        } else {
          delete metadata.approvalPause;
          delete metadata.approvalAskId;
        }
        const protocolMetadata =
          Object.keys(metadata).length > 0 ? metadata : undefined;
        const actionResult = invocation
          ? actionResultFromTool({
              invocation,
              status,
              result: event.result,
              resultText: event.resultText,
              error,
              metadata: protocolMetadata,
            })
          : undefined;
        if (invocation) run.actions.delete(event.toolCallId);
        const activeTool = run.activeTools.get(event.toolCallId);
        const explicitMessageId = metadataString(event.metadata, "messageId");
        const messageId =
          activeTool?.messageId ??
          explicitMessageId ??
          (run.pendingToolMessageAssociations.has(event.toolCallId)
            ? undefined
            : runtimeToolMessageId(run, event.metadata));
        const toolCall: AgentToolCall = {
          ...activeTool,
          id: event.toolCallId,
          name: event.toolName,
          status,
          output: event.result !== undefined ? event.result : event.resultText,
          error,
          runId: run.runId,
          ...(messageId ? { messageId } : {}),
          ...(protocolMetadata ? { metadata: protocolMetadata } : {}),
        };
        if (messageId) {
          run.pendingToolMessageAssociations.delete(event.toolCallId);
        } else if (run.pendingToolMessageAssociations.has(event.toolCallId)) {
          retainPendingToolMessageAssociation(toolCall);
        }
        return [
          {
            type: "tool.updated",
            ...base,
            metadata,
            toolCall,
          },
          ...(actionResult
            ? [
                {
                  type:
                    actionResult.status === "completed"
                      ? ("action.completed" as const)
                      : ("action.failed" as const),
                  ...base,
                  metadata,
                  result: actionResult,
                },
              ]
            : []),
          {
            type: "activity.completed",
            ...base,
            metadata,
            activity: runtimeActivity({
              id: event.toolCallId,
              name: event.toolName,
              detail: event.resultText,
              status:
                status === "completed"
                  ? "completed"
                  : status === "cancelled"
                    ? "cancelled"
                    : "failed",
              metadata,
            }),
          },
        ];
      }
      case "approval-request": {
        if (
          run.pendingApprovalId !== undefined &&
          run.pendingApprovalId !== event.approvalId
        ) {
          throw new Error(
            `AgentKit run ${run.runId} received approval ${event.approvalId} while approval ${run.pendingApprovalId} is still pending.`,
          );
        }
        run.phase = transition(run.phase, {
          type: "awaitContinuation",
          streamClosed: true,
        });
        run.pendingApprovalId = event.approvalId;
        // AG-UI models an approval interrupt as RUN_FINISHED. Close the wire
        // stream while retaining ownership of the paused Core turn so it can
        // still be resumed, cancelled, or disposed.
        return [
          {
            type: "run.status",
            ...base,
            status: "awaiting_approval",
          },
          {
            type: "approval.requested",
            ...base,
            request: {
              id: event.approvalId,
              title: event.message,
              kind: "approval",
              description: event.toolName
                ? `${event.toolName}${event.toolCallId ? ` · ${event.toolCallId}` : ""}`
                : undefined,
              metadata: {
                ...(event.toolCallId ? { toolCallId: event.toolCallId } : {}),
                ...(event.toolName ? { toolName: event.toolName } : {}),
                ...(event.input === undefined ? {} : { input: event.input }),
                ...(event.allowPersistentApproval === false
                  ? { allowPersistentApproval: false }
                  : {}),
                ...(event.askId ? { approvalAskId: event.askId } : {}),
                ...(event.actionQuestion ? { actionQuestion: true } : {}),
              },
            } satisfies AgentApprovalRequest,
          },
        ];
      }
      case "approval-resolved":
        return [
          {
            type: "approval.resolved",
            ...base,
            approvalId: event.approvalId,
            response: {
              decision: event.approved ? "approve" : "deny",
              optionIds: [event.approved ? "approve" : "deny"],
              ...(event.message ? { input: { message: event.message } } : {}),
            },
          },
        ];
      case "connection-request": {
        if (
          run.pendingConnectionRequestId !== undefined &&
          run.pendingConnectionRequestId !== event.requestId
        ) {
          throw new Error(
            `AgentKit run ${run.runId} received connection request ${event.requestId} while ${run.pendingConnectionRequestId} is still pending.`,
          );
        }
        run.phase = transition(run.phase, {
          type: "awaitContinuation",
          streamClosed: true,
        });
        run.pendingConnectionRequestId = event.requestId;
        return [
          { type: "run.status", ...base, status: "awaiting_input" },
          {
            type: "connection.requested",
            ...base,
            request: {
              id: event.requestId,
              provider: event.provider,
              reason: event.reason,
              status: "requested",
              appId: event.appId,
              detail: event.detail,
              source: event.source
                ? {
                    id: event.source.id,
                    kind: event.source.kind,
                    label: event.source.label,
                    uri: event.source.uri,
                  }
                : undefined,
              createdAt: base.occurredAt,
            } satisfies AgentConnectionRequest,
          },
        ];
      }
      case "status":
        if (event.metadata?.compatibilityMirror === "activity") return [];
        return [
          {
            type: "activity.updated",
            ...base,
            activity: runtimeActivity({
              id: event.id ?? createId("activity"),
              name: event.message,
              label: event.message,
              status: event.level === "error" ? "failed" : "running",
              metadata: mergeProtocolMetadata(
                base.metadata,
                event.code ? { code: event.code } : undefined,
              ),
            }),
          },
        ];
      case "continuation":
        return [];
      case "suggestions":
        return [
          {
            type: "suggestions.updated",
            ...base,
            suggestions: event.suggestions.map((suggestion) => ({
              ...suggestion,
              runId: run.runId,
            })),
          },
        ];
      case "annotation": {
        const messageId =
          event.annotation.messageId ??
          runtimeEventMessageId(run, event.annotation.metadata, event.metadata);
        if (event.operation === "remove") {
          return [
            {
              type: "annotation.removed",
              ...base,
              annotationId: event.annotation.id,
            },
          ];
        }
        return [
          {
            type:
              event.operation === "create"
                ? "annotation.created"
                : "annotation.updated",
            ...base,
            ...(messageId ? { messageId } : {}),
            annotation: runtimeAnnotationToProtocol(event.annotation),
          },
        ];
      }
      case "widget": {
        const messageId = runtimeEventMessageId(
          run,
          event.widget.metadata,
          event.metadata,
        );
        if (event.operation === "remove") {
          run.pendingWidgets.delete(event.widget.id);
          return [
            {
              type: "widget.removed",
              ...base,
              widgetId: event.widget.id,
            },
          ];
        }
        const widget = runtimeWidgetToProtocol(event.widget);
        if (messageId) run.pendingWidgets.delete(widget.id);
        else run.pendingWidgets.set(widget.id, widget);
        return [
          {
            type:
              event.operation === "create"
                ? "widget.created"
                : "widget.updated",
            ...base,
            ...(messageId ? { messageId } : {}),
            widget,
          },
        ];
      }
      case "participant": {
        const participant = runtimeParticipantToProtocol(event.participant);
        if (!participant) {
          return [
            {
              type: `x-core.participant.${event.operation}`,
              ...base,
              payload: event,
            },
          ];
        }
        const type =
          event.operation === "register"
            ? "agent.registered"
            : event.operation === "unregister"
              ? "agent.unregistered"
              : "agent.updated";
        return [{ type, ...base, agent: participant }];
      }
      case "interaction": {
        const interaction = runtimeInteractionToProtocol(event.interaction);
        return interaction
          ? [{ type: "agent.interaction", ...base, interaction }]
          : [
              {
                type: "x-core.interaction",
                ...base,
                payload: event,
              },
            ];
      }
      case "activity": {
        const type =
          event.operation === "start"
            ? "activity.started"
            : event.operation === "complete"
              ? "activity.completed"
              : "activity.updated";
        return [
          {
            type,
            ...base,
            activity: runtimeStructuredActivity(event.activity),
          },
        ];
      }
      case "task": {
        const type =
          event.operation === "create"
            ? "task.created"
            : event.operation === "complete"
              ? "task.completed"
              : "task.updated";
        return [
          {
            type,
            ...base,
            task: runtimeTaskToProtocol(event.task),
          },
        ];
      }
      case "task-group": {
        const type =
          event.operation === "create"
            ? "task-group.created"
            : event.operation === "complete"
              ? "task-group.completed"
              : "task-group.updated";
        return [
          {
            type,
            ...base,
            taskGroup: runtimeTaskGroupToProtocol(event.taskGroup),
          },
        ];
      }
      case "upload-progress":
        if (event.bytesSent === undefined || event.bytesTotal === undefined) {
          return [
            {
              type: "x-core.upload-progress",
              ...base,
              payload: event,
            },
          ];
        }
        return [
          {
            type: "upload.progress",
            ...base,
            metadata: mergeProtocolMetadata(
              base.metadata,
              {
                runtimeStatus: event.status,
                ...(event.error ? { error: event.error } : {}),
              },
              event.object
                ? {
                    [AGENT_NATIVE_PROTOCOL_METADATA_KEY]: {
                      smartObjects: [runtimeObjectReference(event.object)],
                    },
                  }
                : undefined,
            ),
            progress: {
              uploadId: event.uploadId,
              loaded: event.bytesSent,
              total: event.bytesTotal,
            },
          },
        ];
      case "client-effect": {
        if (event.kind !== "effect" && event.kind !== "deeplink") {
          return [
            {
              type: "x-core.client-effect",
              ...base,
              payload: event,
            },
          ];
        }
        const data = asRecord(event.data);
        return [
          {
            type:
              event.kind === "deeplink" ? "client.deeplink" : "client.effect",
            ...base,
            metadata: mergeProtocolMetadata(
              base.metadata,
              event.object
                ? {
                    [AGENT_NATIVE_PROTOCOL_METADATA_KEY]: {
                      smartObjects: [runtimeObjectReference(event.object)],
                    },
                  }
                : undefined,
            ),
            name: event.name,
            ...(event.data === undefined
              ? {}
              : { data: data ?? { value: event.data } }),
          },
        ];
      }
      case "extension":
        return [
          {
            type: extensionEventType(event.namespace, event.name),
            ...base,
            payload: {
              namespace: event.namespace,
              name: event.name,
              ...(event.version === undefined
                ? {}
                : { version: event.version }),
              ...(event.data === undefined ? {} : { data: event.data }),
              ...(event.references
                ? {
                    references: event.references.map((reference) => ({
                      id: reference.id,
                      kind: reference.kind,
                      label: reference.label ?? reference.id,
                      ...(reference.uri ? { uri: reference.uri } : {}),
                    })),
                  }
                : {}),
            },
          },
        ];
      case "artifact": {
        const artifact: AgentArtifactReference = {
          id: event.artifact.id ?? createId("artifact"),
          kind: event.artifact.kind,
          title: event.artifact.title,
          url: event.artifact.url,
          metadata: {
            ...event.artifact.metadata,
            ...(event.artifact.path ? { path: event.artifact.path } : {}),
            ...(event.artifact.data === undefined
              ? {}
              : { hasInlineData: true }),
          },
        };
        return [{ type: "artifact.created", ...base, artifact }];
      }
      case "file":
        return [
          {
            type: "artifact.created",
            ...base,
            artifact: {
              id: createId("file"),
              kind: "file",
              title: event.path,
              metadata: {
                path: event.path,
                ...(event.operation ? { operation: event.operation } : {}),
                ...(event.summary ? { summary: event.summary } : {}),
              },
            },
          },
          {
            type: "activity.completed",
            ...base,
            activity: {
              id: event.id ?? createId("activity"),
              kind: event.operation === "unknown" ? "read" : "write",
              label:
                event.operation === "unknown"
                  ? "Read file"
                  : `${event.operation ?? "update"} file`,
              status: "completed",
              object: {
                id: event.path,
                kind: "file",
                label: event.path,
                uri: event.path,
              },
              detail: event.summary,
            },
          },
        ];
      case "usage":
        run.usage = runtimeUsageToProtocolUsage(event.usage);
        return [
          {
            type: RUNTIME_USAGE_EVENT_TYPE,
            ...base,
            payload: run.usage,
          },
        ];
      case "error": {
        const retryable = event.retryable ?? event.recoverable;
        const error: AgentError =
          event.code === EXECUTION_LEASE_LOST_ERROR.code
            ? { ...EXECUTION_LEASE_LOST_ERROR }
            : {
                code: event.code ?? "runtime_error",
                message: event.error,
                ...(retryable !== undefined ? { retryable } : {}),
                details: event.details ?? event.cause,
              };
        // An interruption ends this runtime run, not necessarily the turn.
        if (
          runAuthority &&
          capabilities.resumableRuns === true &&
          runOutcomeForCode(error.code) === "interrupted"
        ) {
          run.phase = transition(run.phase, { type: "interrupted", error });
          return [];
        }
        run.phase = transition(run.phase, { type: "terminal" });
        return [
          { type: "run.status", ...base, status: "failed" },
          { type: "run.failed", ...base, error },
        ];
      }
      case "done":
        if (!isTerminalReason(event.reason)) {
          run.phase = transition(run.phase, {
            type: "awaitContinuation",
            streamClosed: false,
          });
          return [
            {
              type: "run.status",
              ...base,
              status: run.pendingConnectionRequestId
                ? "awaiting_input"
                : "awaiting_approval",
            },
          ];
        }
        run.phase = transition(run.phase, { type: "terminal" });
        if (event.reason === "cancelled" || event.reason === "interrupted") {
          return [
            { type: "run.status", ...base, status: "cancelled" },
            { type: "run.cancelled", ...base },
          ];
        }
        if (event.reason === "error") {
          return [
            { type: "run.status", ...base, status: "failed" },
            {
              type: "run.failed",
              ...base,
              error: protocolError(
                "The runtime ended with an error.",
                "runtime_error",
              ),
            },
          ];
        }
        return [
          { type: "run.status", ...base, status: "completed" },
          { type: "run.completed", ...base, usage: run.usage },
        ];
      default:
        // Core runtimes can widen their event generic with namespaced events.
        // This branch is unreachable for the built-in union but remains the
        // lossless runtime boundary for those host-defined events.
        const customEvent = event as unknown as {
          type: string;
          [key: string]: unknown;
        };
        return [
          {
            type: customEvent.type.startsWith("x-")
              ? (customEvent.type as `x-${string}`)
              : RUNTIME_EVENT_TYPE,
            ...base,
            payload: customEvent,
          },
        ];
    }
  }

  function dispatchChatFirstOpenFromRuntimeEvent(
    event: AgentChatRuntimeEvent,
  ): void {
    const readString = (value: unknown) =>
      typeof value === "string" && value.trim() ? value.trim() : undefined;
    if (event.type === "tool-start" && event.toolCall.name === "open_app") {
      const input = asRecord(event.toolCall.input);
      if (!input) return;
      const app = readString(input.app ?? input.appId ?? input.application);
      const url = readString(input.url ?? input.href);
      if (!app && !url) return;
      const path = readString(input.path ?? input.targetPath);
      const view = readString(input.view);
      emitChatFirstOpenAppStart({
        ...(app ? { app } : {}),
        ...(path ? { path } : {}),
        ...(url ? { url } : {}),
        ...(view ? { view } : {}),
        ...(input.focus === true ? { focus: true } : {}),
        optimistic: true,
      });
      return;
    }
    if (
      event.type !== "tool-done" ||
      event.status !== "completed" ||
      (event.toolName !== "open_app" && event.toolName !== "open_browser")
    ) {
      return;
    }
    let result = asRecord(event.result);
    if (!result && event.resultText?.trim()) {
      try {
        result = asRecord(JSON.parse(event.resultText));
      } catch {
        result = undefined;
      }
    }
    if (!result) {
      console.warn(
        `[chat-first] ${event.toolName} completed without a readable result`,
      );
      return;
    }
    const delivery =
      event.toolName === "open_browser"
        ? emitChatFirstOpenBrowser({
            url: readString(result.url ?? result.href),
            title: readString(result.title ?? result.name),
          })
        : emitChatFirstOpenApp({
            app: readString(result.app ?? result.appId ?? result.application),
            path: readString(result.path ?? result.targetPath),
            url: readString(result.url ?? result.href),
            view: readString(result.view),
            ...(result.focus === true ? { focus: true } : {}),
          });
    if (!delivery.delivered) {
      console.warn(
        `[chat-first] ${event.toolName} was completed but not delivered (${delivery.reason ?? "unknown"})`,
      );
    }
  }

  function notifyWhenChanged(
    run: ProtocolRun,
    signal?: AbortSignal,
    timeoutMs?: number,
  ): Promise<void> {
    return new Promise((resolve) => {
      if (signal?.aborted) {
        resolve();
        return;
      }
      let timeout: ReturnType<typeof setTimeout> | undefined;
      const listener = () => {
        run.listeners.delete(listener);
        signal?.removeEventListener("abort", listener);
        if (timeout) clearTimeout(timeout);
        resolve();
      };
      run.listeners.add(listener);
      signal?.addEventListener("abort", listener, { once: true });
      if (timeoutMs !== undefined) timeout = setTimeout(listener, timeoutMs);
    });
  }

  async function waitForRestoredConnectionRequest(
    run: ProtocolRun,
    requestId: string,
  ): Promise<void> {
    const isPending = () =>
      run.pendingConnectionRequestId === requestId &&
      run.events.some(
        (event) =>
          event.type === "connection.requested" &&
          event.request.id === requestId,
      );
    const deadline = Date.now() + RESTORED_CONNECTION_REQUEST_REPLAY_TIMEOUT_MS;
    while (!isPending() && !isRunTerminal(run) && !readers.signal.aborted) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      await notifyWhenChanged(run, readers.signal, remaining);
    }
    if (!isPending() && !isRunTerminal(run)) {
      throw restoredConnectionRequestUnverifiedError();
    }
  }

  async function resumeRuntimeTurn(
    run: ProtocolRun,
    cause?: unknown,
  ): Promise<AgentChatRuntimeTurn | null> {
    if (
      capabilities.resumableRuns !== true ||
      (!runtime.resume && !runtime.subscribe) ||
      asRecord(cause)?.retryable === false ||
      (run.resumeAttempts ?? 0) >= MAX_DURABLE_RESUME_ATTEMPTS
    ) {
      return null;
    }
    const runtimeRunId = run.turn.runId ?? run.runId;
    const resumeInput = {
      sessionId: run.session.id,
      turnId: run.turn.id,
      runId: runtimeRunId,
      after: run.runtimeSequence === undefined ? 0 : run.runtimeSequence + 1,
      metadata: run.metadata,
      abortSignal: readers.signal,
    };
    let lastError: unknown;
    while ((run.resumeAttempts ?? 0) < MAX_DURABLE_RESUME_ATTEMPTS) {
      if (run.phase.type !== "followingSuccessor") return null;
      run.resumeAttempts = (run.resumeAttempts ?? 0) + 1;
      try {
        const resumed = runtime.resume
          ? await runtime.resume(resumeInput)
          : {
              id: run.turn.id,
              sessionId: run.session.id,
              runId: run.runId,
              events: await runtime.subscribe!(resumeInput),
            };
        return {
          ...resumed,
          id: resumed.id ?? run.turn.id,
          sessionId: run.session.id,
          runId: resumed.runId ?? runtimeRunId,
        };
      } catch (error) {
        lastError = error;
        if (asRecord(error)?.retryable === false) throw error;
      }
    }
    if (lastError !== undefined) throw lastError;
    return null;
  }

  /**
   * Without a run authority the runtime's own stream is the only record of
   * the run, so a stream that cannot be resumed is where the run ends.
   */
  async function resumeWithoutAuthority(
    run: ProtocolRun,
    stream: { failed: boolean; error?: unknown },
  ): Promise<AgentChatRuntimeTurn | null> {
    let failure = stream;
    try {
      const resumed = await resumeRuntimeTurn(
        run,
        stream.failed ? stream.error : undefined,
      );
      if (resumed || run.phase.type !== "followingSuccessor") return resumed;
    } catch (resumeError) {
      failure = { failed: true, error: resumeError };
    }
    if (run.phase.type !== "followingSuccessor") return null;
    run.phase = transition(run.phase, { type: "terminal" });
    run.terminalSource = "pipe";
    append(run, {
      type: "run.failed",
      error: failure.failed
        ? protocolError(failure.error)
        : {
            code: "stream_ended",
            message: "The runtime stream ended before it reported completion.",
            retryable: true,
          },
    });
    return null;
  }

  /**
   * After a stream closes without a terminal event, only the server's record
   * of the run decides what happens: keep reading it, follow its successor,
   * wait, or end with the server's own outcome. Returns the stream to read
   * next, or null once the run is terminal or this adapter stopped reading.
   */
  async function followRunAuthority(
    run: ProtocolRun,
    authority: NonNullable<typeof runAuthority>,
  ): Promise<AgentChatRuntimeTurn | null> {
    const stopped = () =>
      (run.phase.type !== "followingSuccessor" &&
        run.phase.type !== "holdingInterruption") ||
      readers.signal.aborted;
    while (!stopped()) {
      const runtimeRunId = run.turn.runId ?? run.runId;
      const read =
        run.initialAuthorityRead ??
        (await readAuthoritativeRunState({
          sessionId: run.session.id,
          ...(run.turn.id ? { turnId: run.turn.id } : {}),
          ...(run.turn.runId ? { runId: run.turn.runId } : {}),
        }));
      run.initialAuthorityRead = undefined;
      if (stopped()) return null;
      // An unreachable server says nothing about a successor; keep holding
      // through the usual backoff until it answers.
      if (
        run.phase.type === "holdingInterruption" &&
        read.kind !== "unreachable"
      ) {
        const successor =
          read.kind === "read" &&
          read.state.status !== "missing" &&
          read.state.runId !== runtimeRunId;
        if (!successor) {
          appendHeldInterruption(run);
          return null;
        }
        run.phase = transition(run.phase, { type: "followSuccessor" });
      }
      const decision = decideAfterStreamClosed(read, {
        runId: runtimeRunId,
        drain: run.terminalDrain,
        waitingSinceMs: run.successorWaitStartedAtMs,
        quietReads: run.quietAuthorityReads ?? 0,
        subscribeFailures: run.subscribeFailures ?? 0,
        nowMs: Date.now(),
        ...(run.session.continueTurn
          ? { autoContinue: { asked: (run.autoContinueAsked ??= new Map()) } }
          : {}),
      });
      run.quietAuthorityReads = (run.quietAuthorityReads ?? 0) + 1;
      if (decision.type === "terminal") {
        const settled = await completeFromSavedReply(run, decision);
        if (stopped()) return null;
        appendAuthorityTerminal(run, settled);
        return null;
      }
      if (decision.type === "continue") {
        const continued = await continueAfterTimeLimit(run, decision);
        if (continued || stopped()) return continued;
        continue;
      }
      if (decision.type === "wait") {
        if (read.kind === "read") run.successorWaitStartedAtMs ??= Date.now();
        await notifyWhenChanged(run, readers.signal, decision.delayMs);
        continue;
      }
      if (decision.delayMs > 0) {
        await notifyWhenChanged(run, readers.signal, decision.delayMs);
        if (stopped()) return null;
      }
      if (decision.drain) {
        const previous =
          run.terminalDrain?.runId === decision.runId
            ? run.terminalDrain.attempts
            : 0;
        run.terminalDrain = { runId: decision.runId, attempts: previous + 1 };
      }
      // Keep the turn identity this stream started with; the server's turn id
      // only fills in for a run restored without one.
      const turnId = run.turn.id ?? decision.turnId;
      const connection = new AbortController();
      const subscription = await Promise.resolve()
        .then(() =>
          authority.subscribe({
            sessionId: run.session.id,
            ...(turnId ? { turnId } : {}),
            runId: decision.runId,
            after:
              decision.runId === runtimeRunId &&
              run.runtimeSequence !== undefined
                ? run.runtimeSequence + 1
                : 0,
            metadata: run.metadata,
            abortSignal: AbortSignal.any([readers.signal, connection.signal]),
          }),
        )
        .then(
          (events) => ({ events }),
          (error: unknown) => ({ error }),
        );
      // A subscription that could not open is a connection fact like any
      // other closed stream; the next authority read decides, after backoff.
      if ("error" in subscription) {
        run.subscribeFailures = (run.subscribeFailures ?? 0) + 1;
        continue;
      }
      run.subscribeFailures = 0;
      // A Stop that landed while this stream was opening never reads it, so
      // close it here rather than leave the connection open.
      if (stopped()) {
        connection.abort();
        return null;
      }
      return {
        ...(turnId ? { id: turnId } : {}),
        sessionId: run.session.id,
        runId: decision.runId,
        events: subscription.events,
      };
    }
    return null;
  }

  /**
   * Asks the server to continue a turn it stopped at its time limit. The run
   * stays in the same turn, so the turn's journal of finished steps and its
   * cross-app idempotency keys keep applying. A refusal is recorded for the
   * next decision; any other failure falls back to waiting like before.
   */
  async function continueAfterTimeLimit(
    run: ProtocolRun,
    decision: Extract<StreamClosedDecision, { type: "continue" }>,
  ): Promise<AgentChatRuntimeTurn | null> {
    const asked = (run.autoContinueAsked ??= new Map());
    asked.set(decision.runId, null);
    const label = options.autoContinueLabel;
    const activity: AgentActivity | undefined = label
      ? {
          id: `auto-continue:${decision.runId}`,
          kind: "status",
          label,
          status: "running",
          startedAt: now(),
        }
      : undefined;
    if (activity) append(run, { type: "activity.started", activity });
    let next: AgentChatRuntimeTurn | null = null;
    try {
      next = await run.session.continueTurn!({
        turnId: decision.turnId,
        prompt: AUTO_CONTINUE_PROMPT,
        metadata: { [AUTO_CONTINUE_OF_RUN_METADATA_KEY]: decision.runId },
        abortSignal: readers.signal,
      });
    } catch (error) {
      const code = asRecord(error)?.code;
      const refusal = AUTO_CONTINUE_REFUSAL_CODES.find(
        (known) => known === code,
      );
      if (refusal) asked.set(decision.runId, refusal);
    }
    while (isRunCancelling(run)) await notifyWhenChanged(run, readers.signal);
    if (activity && !isRunTerminal(run)) {
      append(run, {
        type: "activity.completed",
        activity: {
          ...activity,
          status: next ? "completed" : "failed",
          completedAt: now(),
        },
      });
    }
    // A Stop that landed while the request was in flight stopped the whole
    // turn server-side, including the run this request started.
    if (isRunTerminal(run)) {
      if (next) await closeDiscardedTurnEvents(next);
      return null;
    }
    return next;
  }

  async function completeFromSavedReply(
    run: ProtocolRun,
    decision: Extract<StreamClosedDecision, { type: "terminal" }>,
  ): Promise<Extract<StreamClosedDecision, { type: "terminal" }>> {
    if (
      !("error" in decision) ||
      decision.error.code !== "run_events_incomplete" ||
      !options.readSavedReplyText ||
      run.firstRetainedSequence > 1
    ) {
      return decision;
    }
    let saved: string | null;
    try {
      saved = await options.readSavedReplyText({
        threadId: run.threadId,
        runId: savedReplyRunId(run, decision),
        signal: readers.signal,
      });
    } catch (error) {
      console.warn("[agentkit] Could not read a finished run's saved reply", {
        runId: run.runId,
        error,
      });
      return decision;
    }
    const state = run.events.reduce(
      reduceAgentEvent,
      createAgentThreadState(run.threadId),
    );
    const shown = (
      state.messages.filter((message) => message.role === "assistant").at(-1)
        ?.parts ?? []
    )
      .map((part) => (part.type === "text" ? part.text : ""))
      .join("");
    if (saved === null || !saved.startsWith(shown)) return decision;
    const suffix = saved.slice(shown.length);
    if (!suffix) return { type: "terminal", outcome: "succeeded" };
    const format = textFormat ? { format: textFormat } : {};
    let messageId = run.activeMessageId;
    if (
      !messageId ||
      run.activeMessageCompleted ||
      (run.activeMessageRole ?? "assistant") !== "assistant"
    ) {
      messageId = createId("message");
      run.activeMessageId = messageId;
      run.activeMessageRole = "assistant";
      run.activeMessageCompleted = false;
      append(run, {
        type: "message.created",
        message: { id: messageId, role: "assistant", parts: [] },
      });
    }
    append(run, { type: "message.delta", messageId, text: suffix, ...format });
    return { type: "terminal", outcome: "succeeded" };
  }

  function savedReplyRunId(
    run: ProtocolRun,
    decision: Extract<StreamClosedDecision, { type: "terminal" }>,
  ): string {
    const details =
      "error" in decision ? asRecord(decision.error.details) : undefined;
    const runId = details?.runId;
    return typeof runId === "string" && runId
      ? runId
      : (run.turn.runId ?? run.runId);
  }

  function appendAuthorityTerminal(
    run: ProtocolRun,
    decision: Extract<StreamClosedDecision, { type: "terminal" }>,
  ): void {
    run.phase = transition(run.phase, { type: "terminal" });
    run.terminalSource = "authority";
    if ("error" in decision) {
      append(run, { type: "run.status", status: "failed" });
      append(run, { type: "run.failed", error: decision.error });
    } else if (decision.outcome === "succeeded") {
      append(run, { type: "run.status", status: "completed" });
      append(run, { type: "run.completed", usage: run.usage });
    } else {
      append(run, { type: "run.status", status: "cancelled" });
      append(run, { type: "run.cancelled" });
    }
  }

  /** The runtime run's own interruption, once no newer run carries the turn. */
  function appendHeldInterruption(run: ProtocolRun): void {
    if (run.phase.type !== "holdingInterruption") return;
    const error = run.phase.error;
    run.phase = transition(run.phase, { type: "terminal" });
    append(run, { type: "run.status", status: "failed" });
    append(run, { type: "run.failed", error });
  }

  function setResumedRuntimeTurn(
    run: ProtocolRun,
    resumed: AgentChatRuntimeTurn,
  ): void {
    const runtimeRunId = run.turn.runId ?? run.runId;
    if (resumed.runId && resumed.runId !== runtimeRunId) {
      run.runtimeSequence = undefined;
      run.resumeAttempts = 0;
      run.quietAuthorityReads = 0;
      run.successorWaitStartedAtMs = undefined;
    }
    // A resumed stream is the same turn; only the response that started it
    // carries the turn the server stored the run under.
    run.turn =
      resumed.requestTurnId || !run.turn.requestTurnId
        ? resumed
        : { ...resumed, requestTurnId: run.turn.requestTurnId };
    indexRun(run, resumed.runId);
  }

  function appendRuntimeEvent(
    run: ProtocolRun,
    event: AgentChatRuntimeEvent,
  ): void {
    const sequence = event.metadata?.seq;
    if (
      typeof sequence === "number" &&
      (run.runtimeSequence === undefined || sequence > run.runtimeSequence)
    ) {
      run.runtimeSequence = sequence;
      run.resumeAttempts = 0;
      run.quietAuthorityReads = 0;
    }
    for (const protocolEvent of runtimeEventToProtocolEvents(run, event)) {
      append(run, protocolEvent);
    }
  }

  function markCancelStreamDrained(run: ProtocolRun): void {
    if (run.cancelStreamDrained) return;
    run.cancelStreamDrained = true;
    for (const listener of run.listeners) listener();
  }

  async function waitForCancelStreamDrain(run: ProtocolRun): Promise<void> {
    if (
      run.phase.type !== "cancelling" ||
      run.phase.previous.type !== "streaming"
    ) {
      return;
    }
    const deadline = Date.now() + CANCEL_STREAM_DRAIN_MS;
    while (
      run.pumpPromise &&
      !run.cancelStreamDrained &&
      !readers.signal.aborted &&
      isRunCancelling(run)
    ) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) return;
      await notifyWhenChanged(run, readers.signal, remaining);
    }
    const delivered = run.sequence;
    const readerBehind = () =>
      [...(run.readerCursors ?? [])].some(
        (cursor) => cursor.through < delivered,
      );
    run.awaitingReaders = true;
    try {
      while (
        readerBehind() &&
        !readers.signal.aborted &&
        isRunCancelling(run)
      ) {
        const remaining = deadline - Date.now();
        if (remaining <= 0) return;
        await notifyWhenChanged(run, readers.signal, remaining);
      }
    } finally {
      run.awaitingReaders = false;
    }
  }

  function ensurePump(run: ProtocolRun): void {
    if (
      run.pumpPromise ||
      (run.phase.type !== "streaming" &&
        run.phase.type !== "followingSuccessor") ||
      readers.signal.aborted
    )
      return;
    run.pumpPromise = (async () => {
      try {
        let stream: { failed: boolean; error?: unknown } = { failed: false };
        for (;;) {
          while (isRunCancelling(run))
            await notifyWhenChanged(run, readers.signal);
          if (run.phase.type === "streaming") {
            stream = { failed: false };
            try {
              for await (const event of run.turn.events) {
                if (
                  isRunCancelling(run) &&
                  !RUN_SETTLING_RUNTIME_EVENTS.has(event.type)
                ) {
                  appendRuntimeEvent(run, event);
                  continue;
                }
                if (isRunCancelling(run)) markCancelStreamDrained(run);
                while (isRunCancelling(run))
                  await notifyWhenChanged(run, readers.signal);
                if (!isRunPhase(run, "streaming")) break;
                appendRuntimeEvent(run, event);
                if (!isRunPhase(run, "streaming")) break;
              }
            } catch (error) {
              stream = { failed: true, error };
            }
            if (isRunCancelling(run)) markCancelStreamDrained(run);
            while (isRunCancelling(run))
              await notifyWhenChanged(run, readers.signal);
            if (isRunPhase(run, "streaming")) {
              run.pipeClosedBeforeTerminal = true;
              run.phase = transition(run.phase, {
                type: stream.failed ? "streamFailed" : "streamEnded",
              });
            }
          }
          if (
            run.phase.type !== "followingSuccessor" &&
            run.phase.type !== "holdingInterruption"
          )
            break;
          const resumed =
            runAuthority && capabilities.resumableRuns === true
              ? await followRunAuthority(run, runAuthority)
              : await resumeWithoutAuthority(run, stream);
          while (isRunCancelling(run))
            await notifyWhenChanged(run, readers.signal);
          if (!resumed) {
            if (
              isRunPhase(run, "followingSuccessor") ||
              isRunPhase(run, "holdingInterruption")
            )
              continue;
            break;
          }
          if (run.phase.type !== "followingSuccessor") {
            await closeDiscardedTurnEvents(resumed);
            break;
          }
          setResumedRuntimeTurn(run, resumed);
          run.phase = transition(run.phase, { type: "streamOpened" });
        }
      } finally {
        run.pumpPromise = null;
        for (const listener of run.listeners) listener();
      }
    })();
  }

  async function* readRun(
    run: ProtocolRun,
    afterSequence = 0,
    signal?: AbortSignal,
  ): AsyncGenerator<AgentEvent> {
    run.activeReaders += 1;
    touchRun(run);
    let nextSequence = Math.max(1, afterSequence + 1);
    const cursor = { through: nextSequence - 1 };
    const cursors = (run.readerCursors ??= new Set());
    cursors.add(cursor);
    const wakeWaitingStop = () => {
      if (!run.awaitingReaders) return;
      for (const listener of run.listeners) listener();
    };
    try {
      while (!signal?.aborted) {
        while (nextSequence <= run.sequence) {
          if (nextSequence < run.firstRetainedSequence) {
            const lastSequence = Math.min(
              run.firstRetainedSequence - 1,
              nextSequence + MAX_OMISSION_RANGE - 1,
            );
            yield {
              id: `retention-pruned:${run.runId}:${nextSequence}`,
              threadId: run.threadId,
              runId: run.runId,
              sequence: nextSequence,
              occurredAt: run.events[0]?.occurredAt ?? now(),
              type: "x-agent-native.persisted-event-omission-range",
              payload: { lastSequence, sourceType: "retention_pruned" },
            } as AgentEvent;
            nextSequence = lastSequence + 1;
            continue;
          }
          const event = run.events[nextSequence - run.firstRetainedSequence];
          nextSequence += 1;
          if (!event) {
            throw new Error(
              `AgentKit run ${run.runId} is missing retained sequence ${nextSequence - 1}.`,
            );
          }
          yield event;
          cursor.through = nextSequence - 1;
          wakeWaitingStop();
        }
        if (
          run.phase.type === "disposed" ||
          run.phase.type === "terminal" ||
          (run.phase.type === "awaitingContinuation" &&
            run.phase.streamClosed &&
            !run.pendingConnectionResponses)
        )
          return;
        await notifyWhenChanged(run, signal);
      }
    } finally {
      cursors.delete(cursor);
      wakeWaitingStop();
      run.activeReaders -= 1;
      touchRun(run);
      pruneRetainedRuns();
    }
  }

  async function cancelCoreTurn(
    run: ProtocolRun,
    reason: string,
  ): Promise<Awaited<ReturnType<NonNullable<AgentChatRuntime["cancel"]>>>> {
    if (run.turn.cancel) return run.turn.cancel({ reason });
    if (run.session.cancelTurn) {
      return run.session.cancelTurn({
        turnId: run.turn.id,
        runId: run.turn.runId,
        reason,
      });
    }
    if (runtime.cancel) {
      return runtime.cancel({
        sessionId: run.session.id,
        turnId: run.turn.id,
        runId: run.turn.runId,
        reason,
      });
    }
    return { status: "unsupported" };
  }

  const transport: AgentKitProtocolAdapter = {
    capabilities,
    async discoverCapabilities(input) {
      const requested = input.requested ?? [...DISCOVERABLE_CAPABILITIES];
      return {
        protocol: negotiateAgentKitProtocolVersion(input.protocol),
        capabilities: requested.map(descriptorForCapability),
        discoveredAt: now(),
        legacy: capabilities,
        metadata: mergeTrustedProtocolMetadata(
          options.metadata,
          input.metadata,
        ),
      };
    },
    async startRun(input) {
      if (disposed) throw new Error("The AgentKit adapter is disposed.");
      if (input.resume !== undefined) {
        throw new AgentProtocolValidationError(
          "startRun.resume",
          "Core requires approval continuations to use resumeRun",
        );
      }
      const latestUserMessage = [...input.messages]
        .reverse()
        .find((message) => message.role === "user");
      const latestUserMetadata = asRecord(latestUserMessage?.metadata);
      const recoveryMetadata = asRecord(latestUserMetadata?.custom);
      const isRecoveryRetry =
        recoveryMetadata?.agentNativeRecoveryAction === "retry";
      const turnMetadata = withQueuedMessageIdMetadata(
        mergeTrustedProtocolMetadata(
          options.metadata,
          input.metadata,
          input.options?.metadata,
          input.options?.agentId
            ? { agentId: input.options.agentId }
            : undefined,
          input.options?.locale ? { locale: input.options.locale } : undefined,
          input.options?.mode ? { mode: input.options.mode } : undefined,
          isRecoveryRetry
            ? { agentNativeInternalContinuation: true }
            : undefined,
        ),
        input.queuePromotion?.messageId,
      );
      const queuePromotionKey = input.queuePromotion
        ? JSON.stringify([input.threadId, input.queuePromotion.turnId])
        : undefined;
      if (input.queuePromotion) {
        const existingRun = findRunByTurnId(
          input.threadId,
          input.queuePromotion.turnId,
        );
        if (existingRun) {
          touchRun(existingRun);
          ensurePump(existingRun);
          return { runId: existingRun.runId, capabilities };
        }
        const pendingRun = pendingQueuePromotionRuns.get(queuePromotionKey!);
        if (pendingRun) {
          return { runId: await pendingRun, capabilities };
        }
      }
      const createRun = async (): Promise<
        string | AgentQueuedSubmissionReceipt
      > => {
        const session = await getSession(input.threadId, turnMetadata);
        const messages = input.messages.map(protocolMessageToRuntimeMessage);
        const attachments = runtimeRequestAttachments({
          message: latestUserMessage,
          requestAttachments: input.requestAttachments,
        });
        const turn = await session.startTurn({
          prompt: latestUserPrompt(input.messages),
          messages,
          ...(input.options ? { options: input.options } : {}),
          ...(input.submissionPayload
            ? { submissionPayload: input.submissionPayload }
            : {}),
          ...(input.references?.length ? { references: input.references } : {}),
          ...(input.queuePromotion
            ? { queuePromotion: input.queuePromotion }
            : {}),
          ...(attachments.length ? { attachments } : {}),
          model: input.options?.model,
          reasoningEffort: input.options?.reasoningEffort,
          temperature: input.options?.temperature,
          providerOptions: {
            ...(input.options?.toolChoice === undefined
              ? {}
              : { toolChoice: input.options.toolChoice }),
            ...(input.options?.parallelToolCalls === undefined
              ? {}
              : { parallelToolCalls: input.options.parallelToolCalls }),
          },
          metadata: turnMetadata,
          abortSignal: readers.signal,
        });
        if (turn.queuedSubmission) return turn.queuedSubmission;
        return openStartedRun(
          input.threadId,
          session,
          turn,
          turnMetadata,
          undefined,
          {
            attachReplayedRun: true,
            messageId: latestUserMessage?.id,
            ...(input.queuePromotion
              ? { queuedMessageId: input.queuePromotion.messageId }
              : {}),
          },
        );
      };
      if (!queuePromotionKey) {
        const started = await createRun();
        return typeof started === "string"
          ? { runId: started, capabilities }
          : { queuedSubmission: started, capabilities };
      }
      const pendingRun = Promise.resolve().then(async () => {
        const started = await createRun();
        if (typeof started !== "string") {
          throw new TypeError(
            "A queue promotion cannot be acknowledged as a new queued submission.",
          );
        }
        return started;
      });
      pendingQueuePromotionRuns.set(queuePromotionKey, pendingRun);
      try {
        return { runId: await pendingRun, capabilities };
      } finally {
        if (pendingQueuePromotionRuns.get(queuePromotionKey) === pendingRun) {
          pendingQueuePromotionRuns.delete(queuePromotionKey);
        }
      }
    },
    async replayTerminalRun(input) {
      const signal = input.signal;
      signal?.throwIfAborted();
      const collect = async () => {
        const retained = findRun(input.threadId, input.runId);
        if (
          retained &&
          isRunTerminal(retained) &&
          retained.firstRetainedSequence > 1 &&
          retained.activeReaders === 0
        ) {
          removeRun(retained);
        }
        const events: AgentEvent[] = [];
        for await (const event of transport.subscribeToRun({
          ...input,
          afterSequence: 0,
        })) {
          events.push(event);
        }
        const run = findRun(input.threadId, input.runId);
        if (
          signal?.aborted ||
          !run ||
          !isRunTerminal(run) ||
          run.terminalSource
        ) {
          throw new Error(
            `Could not replay durable events for run ${input.runId}.`,
          );
        }
        return events;
      };
      if (!signal) return collect();
      let onAbort: (() => void) | undefined;
      const aborted = new Promise<never>((_resolve, reject) => {
        onAbort = () => reject(signal.reason);
        signal.addEventListener("abort", onAbort, { once: true });
      });
      try {
        return await Promise.race([collect(), aborted]);
      } finally {
        if (onAbort) signal.removeEventListener("abort", onAbort);
      }
    },
    async *subscribeToRun(input) {
      pruneRetainedRuns();
      let run = findRun(input.threadId, input.runId);
      if (!run) {
        if (runs.has(input.runId)) {
          throw new Error(`Unknown AgentKit run: ${input.runId}`);
        }
        run = await restoreRunFromRuntime(input);
      }
      touchRun(run);
      ensurePump(run);
      yield* readRun(run, input.afterSequence, input.signal);
    },
    async getRun(input) {
      pruneRetainedRuns();
      const run =
        findRun(input.threadId, input.runId) ??
        (await resolveRuntimeRunOwner(input.threadId, input.runId)).owner;
      if (!run) return null;
      touchRun(run);
      return {
        id: run.runId,
        threadId: run.threadId,
        status: run.status,
        lastSequence: run.sequence,
        startedAt: run.startedAt,
        completedAt: run.completedAt,
        usage: run.usage,
        error: run.error,
        metadata: run.metadata,
        activeMessageId: run.activeMessageId,
      };
    },
    async cancelRun(input) {
      pruneRetainedRuns();
      let run = findRun(input.threadId, input.runId);
      if (!run && runs.has(input.runId)) {
        throw new Error(`Unknown AgentKit run: ${input.runId}`);
      }
      if (!run) {
        if (runtime.cancel) {
          const session = await getSession(input.threadId);
          const result = await runtime.cancel({
            sessionId: session.id,
            runId: input.runId,
            reason: "protocol-cancel",
          });
          if (result.status !== "unsupported") {
            return;
          }
        }
        run = await restoreRunFromRuntime(input);
      }
      touchRun(run);
      if (isRunTerminal(run)) return;
      if (run.pendingCancellation) return run.pendingCancellation;
      const stopping = run;
      // "user" is the server's turn-wide stop: it also stops any successor
      // run the turn would otherwise hand off to.
      const cancellation = cancelCoreTurn(stopping, "user");
      // Keep readers attached until the cancellation has produced its events.
      stopping.cancelStreamDrained = false;
      stopping.phase = transition(stopping.phase, { type: "cancelStarted" });
      const pending = (async () => {
        try {
          let result;
          try {
            result = await cancellation;
          } catch (error) {
            stopping.phase = transition(stopping.phase, {
              type: "cancelFailed",
            });
            throw error;
          }
          if (result.status === "unsupported") {
            stopping.phase = transition(stopping.phase, {
              type: "cancelFailed",
            });
            throw new Error(
              "The Core runtime does not support run cancellation.",
            );
          }
          if (stopping.phase.type === "disposed") return;
          await waitForCancelStreamDrain(stopping);
          if (isRunPhase(stopping, "disposed")) return;
          delete stopping.pendingApprovalId;
          stopping.terminalSource = "local";
          stopping.phase = transition(stopping.phase, {
            type: "cancelSucceeded",
          });
          append(stopping, { type: "run.status", status: "cancelled" });
          append(stopping, { type: "run.cancelled" });
        } finally {
          delete stopping.pendingCancellation;
          for (const listener of stopping.listeners) listener();
        }
      })();
      stopping.pendingCancellation = pending;
      return pending;
    },
    async dispose() {
      if (disposed) return;
      disposed = true;
      clearRetentionTimer();
      readers.abort();
      // Readers end without a terminal event: this adapter stopped watching,
      // and the server still owns how each run ends.
      for (const run of runs.values()) {
        run.phase = transition(run.phase, { type: "dispose" });
        run.pendingApprovalId = undefined;
        for (const listener of run.listeners) listener();
      }
      await Promise.allSettled(
        [...sessions.values()].map(async (session) => {
          const resolved = await session;
          await disposeSession(resolved);
        }),
      );
      pendingQueuePromotionRuns.clear();
      runs.clear();
      sessions.clear();
    },
  };

  const listSessions = runtime.listSessions;
  if (listSessions) {
    transport.listThreads = async (input) => {
      const sessionsResult = await listSessions({
        threadId: undefined,
        limit: input?.limit,
        cursor: input?.cursor,
        metadata: input?.metadata,
      });
      return {
        threads: sessionsResult.map((session) =>
          runtimeSessionToThread(session, now),
        ),
      };
    };
  }

  if (runtime.capabilities.sessions?.create !== false) {
    transport.createThread = async (input = {}) => {
      const threadId = input.id ?? createId("thread");
      const metadata = mergeTrustedProtocolMetadata(
        options.metadata,
        input.metadata,
      );
      const session = await runtime.createSession({
        id: threadId,
        threadId,
        title: input.title,
        metadata,
      });
      sessions.set(threadId, Promise.resolve(session));
      const snapshot = session.snapshot ? await session.snapshot() : undefined;
      return runtimeSessionToThread(
        snapshot ?? {
          id: session.id,
          runtimeId: session.runtimeId,
          threadId: session.threadId ?? threadId,
          title: input.title,
          metadata,
        },
        now,
      );
    };
  }

  const getRuntimeSession = runtime.getSession;
  if (getRuntimeSession) {
    transport.getThread = async ({ threadId }) => {
      const session = await getRuntimeSession({ sessionId: threadId });
      if (!session) return null;
      const snapshot = session.snapshot ? await session.snapshot() : undefined;
      return runtimeSessionToThread(
        snapshot ?? {
          id: session.id,
          runtimeId: session.runtimeId,
          threadId: session.threadId,
        },
        now,
      );
    };
    transport.getThreadSnapshot = async ({ threadId }) => {
      const session = await getRuntimeSession({ sessionId: threadId });
      if (!session) return null;
      const snapshot = session.snapshot ? await session.snapshot() : undefined;
      const thread = runtimeSessionToThread(
        snapshot ?? {
          id: session.id,
          runtimeId: session.runtimeId,
          threadId: session.threadId,
        },
        now,
      );
      return {
        ...thread,
        messages: (snapshot?.messages ?? []).map((message) =>
          runtimeMessageToProtocolMessage(message, textFormat),
        ),
      };
    };
    if (runtime.capabilities.sessions?.fork) {
      transport.forkThread = async (input) => {
        parseForkThreadInput(input);
        const boundaryId = input.beforeMessageId ?? input.fromMessageId;
        const source = await getRuntimeSession({ sessionId: input.threadId });
        if (!source?.snapshot) {
          throw new Error(
            "The Core session cannot be forked without a snapshot.",
          );
        }
        const snapshot = await source.snapshot();
        const sourceMessages = snapshot.messages;
        if (boundaryId && !sourceMessages) {
          throw new Error(
            "The Core session snapshot does not include messages.",
          );
        }
        const throughIndex = boundaryId
          ? sourceMessages?.findIndex((message) => message.id === boundaryId)
          : undefined;
        if (boundaryId && throughIndex === -1) {
          throw new Error(`Unknown message for fork: ${boundaryId}`);
        }
        const messages =
          throughIndex === undefined
            ? sourceMessages
            : sourceMessages?.slice(
                0,
                throughIndex + (input.beforeMessageId ? 0 : 1),
              );
        const threadId = createId("thread");
        const metadata = mergeTrustedProtocolMetadata(
          options.metadata,
          snapshot.metadata,
          input.metadata,
        );
        const fork = await runtime.createSession({
          id: threadId,
          threadId,
          title: input.title,
          messages,
          ...(input.beforeMessageId
            ? {}
            : { resumeState: snapshot.resumeState }),
          metadata,
        });
        sessions.set(threadId, Promise.resolve(fork));
        const forkSnapshot = fork.snapshot ? await fork.snapshot() : undefined;
        return runtimeSessionToThread(
          forkSnapshot ?? {
            id: fork.id,
            runtimeId: fork.runtimeId,
            threadId: fork.threadId ?? threadId,
            title: input.title,
            metadata,
          },
          now,
        );
      };
    }
  }

  if (runtime.capabilities.tools?.approvals) {
    const resumeRun: NonNullable<AgentTransport["resumeRun"]> = async (
      input,
    ) => {
      pruneRetainedRuns();
      const run = findRun(input.threadId, input.runId);
      if (!run) {
        throw new Error(`Unknown AgentKit run: ${input.runId}`);
      }
      touchRun(run);
      const entry = input.resume[0];
      if (input.resume.length !== 1 || !entry) {
        throw new Error(
          "The Core runtime resolves exactly one interrupt per resume.",
        );
      }
      const response = approvalResponseFromResume(entry);
      const optionId = resumeOptionId(entry);
      if (!run.session.continueTurn) {
        throw new Error(
          "The Core runtime does not support approval continuation.",
        );
      }
      if (run.continuationPromise) {
        throw new Error("An approval continuation is already in progress.");
      }
      let replacementRunId: string | undefined;
      const continuation = (async () => {
        const activePump = run.pumpPromise;
        if (activePump) await activePump;
        while (isRunCancelling(run))
          await notifyWhenChanged(run, readers.signal);
        if (isRunTerminal(run)) {
          throw new Error("The AgentKit run is already terminal.");
        }
        if (run.phase.type !== "awaitingContinuation") {
          throw new Error("The AgentKit run is not awaiting approval.");
        }
        if (run.pendingApprovalId !== entry.interruptId) {
          throw new Error(
            `Approval response ${entry.interruptId} does not match pending approval ${run.pendingApprovalId ?? "<none>"}.`,
          );
        }
        const decision = explicitApprovalDecision(response);
        const approvalInput =
          response.other !== undefined
            ? { ...response.input, other: response.other }
            : response.input;
        const nextRunId = createId("run");
        if (nextRunId === run.runId || runs.has(nextRunId)) {
          throw new Error(
            `The Core runtime generated duplicate AgentKit run id ${nextRunId}.`,
          );
        }
        const nextTurn = await run.session.continueTurn!({
          turnId: run.turn.id,
          approval: {
            id: entry.interruptId,
            approved: decision === "approve",
            message: serializeValue(approvalInput),
          },
          abortSignal: readers.signal,
        });
        while (isRunCancelling(run))
          await notifyWhenChanged(run, readers.signal);
        if (!isRunPhase(run, "awaitingContinuation")) {
          await closeDiscardedTurnEvents(nextTurn);
          throw new Error("The AgentKit run is already terminal.");
        }
        const replacementMetadata = mergeTrustedProtocolMetadata(
          run.metadata,
          nextTurn.metadata,
          {
            [AGENT_NATIVE_PROTOCOL_METADATA_KEY]: {
              observability: {
                protocolRunId: nextRunId,
                ...(nextTurn.runId === undefined
                  ? {}
                  : { runtimeRunId: nextTurn.runId }),
                runtimeId: runtime.id,
                sessionId: run.session.id,
                ...(nextTurn.id === undefined ? {} : { turnId: nextTurn.id }),
                threadId: input.threadId,
                interruptedRunId: run.runId,
              },
            } satisfies AgentNativeProtocolMetadata,
          },
        );
        setRuntimeRunIdMetadata(replacementMetadata, nextTurn.runId);
        setRuntimeTurnIdMetadata(replacementMetadata, nextTurn.id);
        const replacementRun: ProtocolRun = {
          runId: nextRunId,
          threadId: input.threadId,
          session: run.session,
          ...(run.startMessageId === undefined
            ? {}
            : { startMessageId: run.startMessageId }),
          turn: nextTurn,
          events: [],
          firstRetainedSequence: 1,
          sequence: 0,
          status: "queued",
          lastAccessedAtMs: timeMs(),
          activeReaders: 0,
          metadata: replacementMetadata,
          activeMessageId: run.activeMessageId,
          activeMessageRole: run.activeMessageRole,
          activeMessageCompleted: run.activeMessageCompleted,
          pendingWidgets: new Map(run.pendingWidgets),
          actions: new Map(run.actions),
          activeTools: new Map(
            [...run.activeTools].map(([id, tool]) => [
              id,
              { ...tool, runId: nextRunId },
            ]),
          ),
          pendingToolMessageAssociations: new Map(
            [...run.pendingToolMessageAssociations].map(([id, tool]) => [
              id,
              { ...tool, runId: nextRunId },
            ]),
          ),
          activeActivities: new Map(
            [...run.activeActivities].map(([id, activity]) => [
              id,
              { ...activity, runId: nextRunId },
            ]),
          ),
          terminalAppendDepth: 0,
          pumpPromise: null,
          continuationPromise: null,
          phase: { type: "streaming" },
          listeners: new Set(),
        };
        run.pendingApprovalId = undefined;
        run.phase = transition(run.phase, { type: "terminal" });
        run.terminalAtMs = timeMs();
        indexRun(replacementRun, nextTurn.runId);
        append(replacementRun, {
          type: "run.started",
          agentId: runtime.id,
          metadata: replacementMetadata,
        });
        append(replacementRun, {
          type: "approval.resolved",
          approvalId: entry.interruptId,
          optionId,
          response,
        });
        append(replacementRun, { type: "run.status", status: "running" });
        ensurePump(replacementRun);
        replacementRunId = nextRunId;
        pruneRetainedRuns(run.terminalAtMs);
      })();
      run.continuationPromise = continuation;
      try {
        await continuation;
      } finally {
        if (run.continuationPromise === continuation) {
          run.continuationPromise = null;
        }
      }
      if (!replacementRunId) {
        throw new Error("The Core runtime did not create a replacement run.");
      }
      return { runId: replacementRunId };
    };
    transport.resumeRun = resumeRun;
    transport.resolveApproval = async (input) => {
      await resumeRun({
        threadId: input.threadId,
        runId: input.runId,
        resume: [resumeEntryFromApproval(input)],
      });
    };
  }

  if (runAuthority) {
    const authority = runAuthority;
    // Continues the turn a stopped run belonged to rather than starting a new
    // one, so the turn's journal still blocks repeating a finished write. The
    // server reads which run ended the turn; this page may know only the one
    // it watched, or none after a reload.
    transport.continueRun = async (input) => {
      if (disposed) throw new Error("The AgentKit adapter is disposed.");
      pruneRetainedRuns();
      const local = runs.get(input.runId);
      if (local && local.threadId !== input.threadId) {
        throw new Error(`Unknown AgentKit run: ${input.runId}`);
      }
      const session = local?.session ?? (await getSession(input.threadId));
      if (!session.continueTurn) {
        throw new Error("The Core runtime does not support run continuation.");
      }
      const state = await authority.readRunState({
        sessionId: session.id,
        runId: local?.turn.runId ?? input.runId,
        abortSignal: readers.signal,
      });
      if (state.status === "missing" || !state.turnId) {
        throw Object.assign(
          new Error(`Agent run ${input.runId} cannot be continued.`),
          { code: CONTINUE_UNAVAILABLE_CODE, retryable: false },
        );
      }
      const attachments = (input.attachments ?? [])
        .filter(
          (part) =>
            !part.omitted &&
            (part.fileId !== undefined || isPersistableAttachmentUrl(part.url)),
        )
        .map(runtimeAttachmentFromFilePart);
      const turn = await session.continueTurn({
        turnId: state.turnId,
        prompt: AUTO_CONTINUE_PROMPT,
        metadata: { [CONTINUE_OF_RUN_METADATA_KEY]: state.runId },
        ...(attachments.length ? { attachments } : {}),
        abortSignal: readers.signal,
      });
      const startMessageId = local?.startMessageId ?? state.startMessageId;
      const runId = await openStartedRun(
        input.threadId,
        session,
        turn,
        undefined,
        { continuedRunId: input.runId },
        startMessageId === undefined ? {} : { messageId: startMessageId },
      );
      return { runId, capabilities };
    };
  }

  if (runtime.capabilities.rich?.connectionRequests) {
    transport.resolveConnectionRequest = async (input) => {
      pruneRetainedRuns();
      let run = findRun(input.threadId, input.runId);
      let restoredThisCall = false;
      if (!run) {
        if (runs.has(input.runId)) {
          throw new Error(`Unknown AgentKit run: ${input.runId}`);
        }
        run = await restoreRunFromRuntime(input, {
          includePendingConnectionRequest: input.response.status === "declined",
        });
        restoredThisCall = true;
      }
      if (
        input.response.status === "declined" &&
        run.requiresRestoredConnectionRequestReplay
      ) {
        if (
          run.restoredPendingConnectionRequestId !== undefined &&
          run.restoredPendingConnectionRequestId !== input.requestId
        ) {
          if (
            typeof run.restoredPendingConnectionRequestId === "string" ||
            (run.restoredPendingConnectionRequestId === null &&
              run.restoredRunStatus !== undefined &&
              run.restoredRunStatus !== "running")
          ) {
            return;
          }
          throw restoredConnectionRequestUnverifiedError();
        }
        await waitForRestoredConnectionRequest(run, input.requestId);
        run.requiresRestoredConnectionRequestReplay = false;
      } else if (restoredThisCall && run.pumpPromise) {
        await run.pumpPromise;
      }
      touchRun(run);
      run.pendingConnectionResponses =
        (run.pendingConnectionResponses ?? 0) + 1;
      try {
        while (isRunCancelling(run))
          await notifyWhenChanged(run, readers.signal);
        if (isRunTerminal(run)) {
          if (input.response.status === "declined") return;
          throw new Error("The AgentKit run is already terminal.");
        }
        if (run.pendingConnectionRequestId !== input.requestId) {
          const staleDecline =
            input.response.status === "declined" &&
            run.initialAuthorityRead?.kind === "read" &&
            run.initialAuthorityRead.state.status !== "running";
          if (staleDecline) return;
          throw new Error(
            `Connection response ${input.requestId} does not match pending request ${run.pendingConnectionRequestId ?? "<none>"}.`,
          );
        }
        const pendingEvent = [...run.events]
          .reverse()
          .find(
            (event) =>
              event.type === "connection.requested" &&
              event.request.id === input.requestId,
          );
        if (!pendingEvent || pendingEvent.type !== "connection.requested") {
          throw new Error(`Unknown connection request: ${input.requestId}`);
        }
        const update = (status: AgentConnectionRequest["status"]) =>
          append(run, {
            type: "connection.updated",
            request: {
              ...pendingEvent.request,
              status,
              updatedAt: now(),
            },
          });
        if (input.response.status === "failed") {
          update("failed");
          delete run.pendingConnectionRequestId;
          run.phase = transition(run.phase, { type: "terminal" });
          run.terminalSource = "local";
          append(run, { type: "run.status", status: "failed" });
          append(run, {
            type: "run.failed",
            error: {
              code: "connection_failed",
              message:
                input.response.message?.trim() ||
                `Failed to connect ${pendingEvent.request.provider}.`,
            },
          });
          pruneRetainedRuns(run.terminalAtMs);
          return;
        }
        const continueTurn = run.session.continueTurn?.bind(run.session);
        if (!continueTurn) {
          throw new Error(
            "The Core runtime does not support connection continuation.",
          );
        }
        if (run.continuationPromise) {
          throw new Error("A connection continuation is already in progress.");
        }
        update("connecting");
        const continuation = (async () => {
          const activePump = run.pumpPromise;
          if (activePump) await activePump;
          while (isRunCancelling(run))
            await notifyWhenChanged(run, readers.signal);
          if (isRunTerminal(run)) {
            throw new Error("The AgentKit run is already terminal.");
          }
          const nextTurn = await continueTurn({
            ...(run.turn.id === undefined ? {} : { turnId: run.turn.id }),
            connection: {
              id: pendingEvent.request.provider,
              status:
                input.response.status === "connected"
                  ? "connected"
                  : "declined",
              ...(input.response.connectionId === undefined
                ? {}
                : { connectionId: input.response.connectionId }),
              ...(input.response.message === undefined
                ? {}
                : { message: input.response.message }),
            },
            abortSignal: readers.signal,
          });
          while (isRunCancelling(run))
            await notifyWhenChanged(run, readers.signal);
          if (run.phase.type !== "awaitingContinuation") {
            await closeDiscardedTurnEvents(nextTurn);
            throw new Error("The AgentKit run is already terminal.");
          }
          delete run.pendingConnectionRequestId;
          run.turn = nextTurn;
          indexRun(run, nextTurn.runId);
          run.phase = transition(run.phase, { type: "continuationResumed" });
          update(input.response.status);
          append(run, { type: "run.status", status: "running" });
          ensurePump(run);
        })();
        run.continuationPromise = continuation;
        try {
          await continuation;
        } catch (error) {
          update("failed");
          throw error;
        } finally {
          if (run.continuationPromise === continuation) {
            run.continuationPromise = null;
          }
        }
      } finally {
        run.pendingConnectionResponses -= 1;
        for (const listener of run.listeners) listener();
      }
    };
  }

  const hostOperations = options.operations;
  if (hostOperations?.persistThreadSnapshot) {
    transport.persistThreadSnapshot = hostOperations.persistThreadSnapshot;
  }
  if (hostOperations?.createThread) {
    transport.createThread = (input = {}, context) => {
      const metadata = mergeTrustedProtocolMetadata(
        options.metadata,
        input.metadata,
      );
      const trustedInput = {
        ...input,
        ...(metadata ? { metadata } : {}),
      };
      return context
        ? hostOperations.createThread!(trustedInput, context)
        : hostOperations.createThread!(trustedInput);
    };
  }
  if (hostOperations?.listThreads) {
    transport.listThreads = (input, context) => {
      if (!input) {
        return context
          ? hostOperations.listThreads!(input, context)
          : hostOperations.listThreads!(input);
      }
      const metadata = mergeTrustedProtocolMetadata(
        options.metadata,
        input.metadata,
      );
      const trustedInput = {
        ...input,
        ...(metadata ? { metadata } : {}),
      };
      return context
        ? hostOperations.listThreads!(trustedInput, context)
        : hostOperations.listThreads!(trustedInput);
    };
  }
  if (hostOperations?.getThread) transport.getThread = hostOperations.getThread;
  if (hostOperations?.getThreadSnapshot)
    transport.getThreadSnapshot = hostOperations.getThreadSnapshot;
  if (hostOperations?.updateThread) {
    transport.updateThread = (input, context) => {
      const metadata = mergeTrustedProtocolMetadata(
        options.metadata,
        input.metadata,
      );
      const trustedInput = {
        ...input,
        ...(metadata ? { metadata } : {}),
      };
      return context
        ? hostOperations.updateThread!(trustedInput, context)
        : hostOperations.updateThread!(trustedInput);
    };
  }
  if (hostOperations?.deleteThread)
    transport.deleteThread = hostOperations.deleteThread;
  if (hostOperations?.invokeAction) {
    transport.invokeAction = (input, context) => {
      const metadata = mergeTrustedProtocolMetadata(
        options.metadata,
        input.invocation.metadata,
      );
      return hostOperations.invokeAction!(
        {
          ...input,
          invocation: {
            ...input.invocation,
            ...(metadata ? { metadata } : {}),
          },
        },
        context,
      );
    };
  }
  if (hostOperations?.createUpload) {
    transport.createUpload = (input, context) => {
      const metadata = mergeTrustedProtocolMetadata(
        options.metadata,
        input.descriptor.metadata,
      );
      return hostOperations.createUpload!(
        {
          ...input,
          descriptor: {
            ...input.descriptor,
            ...(metadata ? { metadata } : {}),
          },
        },
        context,
      );
    };
  }
  if (hostOperations?.completeUpload)
    transport.completeUpload = hostOperations.completeUpload;
  if (hostOperations?.cancelUpload)
    transport.cancelUpload = hostOperations.cancelUpload;
  if (hostOperations?.listQueuedMessages)
    transport.listQueuedMessages = hostOperations.listQueuedMessages;
  if (hostOperations?.getQueuedSubmissionStatus)
    transport.getQueuedSubmissionStatus =
      hostOperations.getQueuedSubmissionStatus;
  if (hostOperations?.queueMessage) {
    transport.queueMessage = (input, context) => {
      const metadata = mergeTrustedProtocolMetadata(
        options.metadata,
        input.metadata,
      );
      return hostOperations.queueMessage!(
        {
          ...input,
          ...(metadata ? { metadata } : {}),
        },
        context,
      );
    };
  }
  if (hostOperations?.steerQueuedMessage)
    transport.steerQueuedMessage = hostOperations.steerQueuedMessage;
  if (hostOperations?.removeQueuedMessage)
    transport.removeQueuedMessage = hostOperations.removeQueuedMessage;
  if (hostOperations?.moveQueuedMessageToTop)
    transport.moveQueuedMessageToTop = hostOperations.moveQueuedMessageToTop;
  if (hostOperations?.reorderQueuedMessages)
    transport.reorderQueuedMessages = hostOperations.reorderQueuedMessages;
  if (hostOperations?.submitFeedback) {
    transport.submitFeedback = (input, context) => {
      const metadata = mergeTrustedProtocolMetadata(
        options.metadata,
        input.metadata,
      );
      return hostOperations.submitFeedback!(
        {
          ...input,
          ...(metadata ? { metadata } : {}),
        },
        context,
      );
    };
  }
  if (hostOperations?.forkThread) {
    transport.forkThread = (input, context) => {
      const metadata = mergeTrustedProtocolMetadata(
        options.metadata,
        input.metadata,
      );
      const trustedInput = {
        ...input,
        ...(metadata ? { metadata } : {}),
      };
      return context
        ? hostOperations.forkThread!(trustedInput, context)
        : hostOperations.forkThread!(trustedInput);
    };
  }

  return transport;
}
